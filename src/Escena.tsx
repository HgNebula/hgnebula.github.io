import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Nebulosa } from './Modelos'
import EfectoEstrella from './EfectoEstrella'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Html, Line, Stars } from '@react-three/drei'
import { Bloom, EffectComposer } from '@react-three/postprocessing'
import * as THREE from 'three'
import type { Constelacion, Estrella } from './tipos'

interface Props {
  estrellas: Estrella[]
  constelacion: Constelacion
  seleccion: string | null
  onSeleccion: (id: string | null) => void
  quieto: boolean
  rot: { current: THREE.Quaternion }
}

function texturaBrillo(): THREE.Texture {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  grad.addColorStop(0, 'rgba(255,255,255,1)')
  grad.addColorStop(0.25, 'rgba(255,255,255,0.45)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(c)
}

function Astrolabio({ quieto }: { quieto: boolean }) {
  const grupo = useRef<THREE.Group>(null)
  useFrame((_, dt) => {
    if (quieto || !grupo.current) return
    grupo.current.rotation.z += dt * 0.02
    grupo.current.rotation.x += dt * 0.008
  })
  return (
    <group ref={grupo} position={[0, 0, -6]}>
      {[9, 11.5, 14].map((r, i) => (
        <mesh key={r} rotation={[Math.PI / 2.6 + i * 0.25, i * 0.4, 0]}>
          <torusGeometry args={[r, 0.012, 8, 160]} />
          <meshBasicMaterial color="#6f8fd8" transparent opacity={0.22 - i * 0.04} />
        </mesh>
      ))}
    </group>
  )
}

interface PuntoProps {
  e: Estrella
  activa: boolean
  atenuada: boolean
  tex: THREE.Texture
  quieto: boolean
  onSeleccion: (id: string | null) => void
}

function Punto({ e, activa, atenuada, tex, quieto, onSeleccion }: PuntoProps) {
  const halo = useRef<THREE.Sprite>(null)
  const nucleo = useRef<THREE.Mesh>(null)
  const hover = useRef(false)
  const [hoverVis, setHoverVis] = useState(false)
  const base = e.proyecto ? 0.28 + 0.12 * e.proyecto.brillo : 0.12
  const colorNucleo = useMemo(
    () => new THREE.Color(e.color).multiplyScalar(e.proyecto ? 2.2 : 1.2),
    [e.color, e.proyecto],
  )

  useFrame(({ clock }) => {
    const pulso = e.proyecto && !quieto ? 1 + 0.12 * Math.sin(clock.elapsedTime * 1.6 + e.posicion[0]) : 1
    const k = (hover.current || activa ? 1.35 : 1) * pulso * e.tamano
    if (halo.current) {
      const s = base * 5 * k
      halo.current.scale.setScalar(THREE.MathUtils.lerp(halo.current.scale.x, s, 0.12))
      halo.current.material.opacity = atenuada ? 0.25 : e.proyecto ? 0.95 : 0.4
    }
    if (nucleo.current) nucleo.current.scale.setScalar(THREE.MathUtils.lerp(nucleo.current.scale.x, k, 0.12))
  })

  return (
    <group position={e.posicion}>
      <sprite ref={halo}>
        <spriteMaterial map={tex} color={e.color} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
      {e.proyecto && (
        <Suspense fallback={null}>
          <EfectoEstrella color={e.color} tamano={base * 2.2 * e.tamano} quieto={quieto} />
        </Suspense>
      )}
      <mesh
        ref={nucleo}
        onPointerOver={(ev) => {
          ev.stopPropagation()
          hover.current = true
          setHoverVis(true)
          document.body.style.cursor = e.proyecto ? 'pointer' : 'help'
        }}
        onPointerOut={() => {
          hover.current = false
          setHoverVis(false)
          document.body.style.cursor = ''
        }}
        onClick={(ev) => {
          ev.stopPropagation()
          if (e.proyecto) onSeleccion(e.id)
        }}
      >
        <sphereGeometry args={[base * 0.45 + 0.08, 24, 24]} />
        <meshBasicMaterial color={colorNucleo} toneMapped={false} />
      </mesh>
      {hoverVis && !activa && (
        <Html center distanceFactor={9} position={[0, -base * 2.2 - 0.3, 0]} style={{ pointerEvents: 'none' }}>
          <div className={'etiqueta' + (e.proyecto ? '' : ' libre')}>
            {e.proyecto ? e.proyecto.nombre : `${e.id[0].toUpperCase() + e.id.slice(1)} · sin proyecto aún`}
          </div>
        </Html>
      )}
    </group>
  )
}

/** Lleva la constelación hacia la orientación que marca el astrolabio interactivo. */
function Giro({ mundo, rot }: { mundo: React.RefObject<THREE.Group>; rot: { current: THREE.Quaternion } }) {
  useFrame(() => mundo.current?.quaternion.slerp(rot.current, 0.2))
  return null
}

function Camara({ destino: local, mundo, quieto }: { destino: THREE.Vector3 | null; mundo: React.RefObject<THREE.Group>; quieto: boolean }) {
  const { camera, pointer, size, gl } = useThree()
  const zoomObj = useRef(1) // factor de distancia: <1 acerca, >1 aleja
  const zoom = useRef(1)
  const mira = useRef(new THREE.Vector3(0, 0, 0))
  const pos = useRef(new THREE.Vector3(0, 0, 11))
  const objPos = useMemo(() => new THREE.Vector3(), [])
  const objMira = useMemo(() => new THREE.Vector3(), [])
  const destino = useMemo(() => new THREE.Vector3(), [])

  // Cada estrella nueva (o volver al cielo) parte de la distancia por defecto.
  useEffect(() => {
    zoomObj.current = 1
  }, [local])

  // Rueda del ratón y pellizco con dos dedos.
  useEffect(() => {
    const el = gl.domElement
    const cambiar = (f: number) => (zoomObj.current = THREE.MathUtils.clamp(zoomObj.current * f, 0.3, 2.5))
    const dedos = new Map<number, { x: number; y: number }>()
    const distancia = () => {
      const [a, b] = [...dedos.values()]
      return Math.hypot(a.x - b.x, a.y - b.y)
    }
    const rueda = (ev: WheelEvent) => {
      ev.preventDefault()
      cambiar(Math.exp(ev.deltaY * 0.001))
    }
    const abajo = (ev: PointerEvent) => dedos.set(ev.pointerId, { x: ev.clientX, y: ev.clientY })
    const mueve = (ev: PointerEvent) => {
      if (!dedos.has(ev.pointerId)) return
      if (dedos.size === 2) {
        const antes = distancia()
        dedos.set(ev.pointerId, { x: ev.clientX, y: ev.clientY })
        const ahora = distancia()
        if (antes > 0 && ahora > 0) cambiar(antes / ahora)
      } else dedos.set(ev.pointerId, { x: ev.clientX, y: ev.clientY })
    }
    const arriba = (ev: PointerEvent) => dedos.delete(ev.pointerId)
    el.style.touchAction = 'none'
    el.addEventListener('wheel', rueda, { passive: false })
    el.addEventListener('pointerdown', abajo)
    el.addEventListener('pointermove', mueve)
    el.addEventListener('pointerup', arriba)
    el.addEventListener('pointercancel', arriba)
    el.addEventListener('pointerleave', arriba)
    return () => {
      el.removeEventListener('wheel', rueda)
      el.removeEventListener('pointerdown', abajo)
      el.removeEventListener('pointermove', mueve)
      el.removeEventListener('pointerup', arriba)
      el.removeEventListener('pointercancel', arriba)
      el.removeEventListener('pointerleave', arriba)
    }
  }, [gl])

  useFrame(() => {
    if (local) {
      // La estrella se sigue donde está ahora, con el giro del astrolabio ya aplicado.
      destino.copy(local)
      mundo.current?.updateWorldMatrix(true, false) // sin esto usaría la matriz del cuadro anterior
      mundo.current?.localToWorld(destino)

      // En pantallas estrechas la ficha ocupa la parte baja: la estrella se sube en vez de moverla a la izquierda.
      const estrecha = size.width < 700
      const dx = estrecha ? 0 : -0.9
      const dy = estrecha ? -1.1 : 0
      objPos.set(destino.x + dx, destino.y + dy + 0.2, destino.z + (estrecha ? 5 : 3.6))
      objMira.set(destino.x + dx, destino.y + dy, destino.z)
    } else {
      const px = quieto ? 0 : pointer.x
      const py = quieto ? 0 : pointer.y
      objPos.set(px * 1.1, py * 0.7, 11)
      objMira.set(0, 0, 0)
    }
    zoom.current = THREE.MathUtils.lerp(zoom.current, zoomObj.current, 0.12)
    objPos.sub(objMira).multiplyScalar(zoom.current).add(objMira)

    // Con una estrella elegida la cámara sigue más rápido, para no quedarse atrás mientras se gira el astrolabio.
    pos.current.lerp(objPos, local ? 0.1 : 0.045)
    mira.current.lerp(objMira, local ? 0.14 : 0.06)
    camera.position.copy(pos.current)
    camera.lookAt(mira.current)
  })
  return null
}

export default function Escena({ estrellas, constelacion, seleccion, onSeleccion, quieto, rot }: Props) {
  const mundo = useRef<THREE.Group>(null)
  const tex = useMemo(texturaBrillo, [])
  const mapa = useMemo(() => new Map(estrellas.map((e) => [e.id, e])), [estrellas])
  const sel = seleccion ? mapa.get(seleccion) : null
  const destino = useMemo(() => (sel ? new THREE.Vector3(...sel.posicion) : null), [sel])

  return (
    <Canvas camera={{ position: [0, 0, 11], fov: 50 }} dpr={[1, 2]} onPointerMissed={() => onSeleccion(null)}>
      <color attach="background" args={['#04060f']} />
      <fog attach="fog" args={['#04060f', 18, 60]} />
      <Stars radius={60} depth={50} count={4500} factor={3.2} saturation={0.4} fade speed={quieto ? 0 : 0.6} />
      <Astrolabio quieto={quieto} />
      <Giro mundo={mundo} rot={rot} />
      <group ref={mundo}>
      {constelacion.enlaces.map(([a, b]) => {
        const ea = mapa.get(a)
        const eb = mapa.get(b)
        if (!ea || !eb) return null
        return (
          <Line
            key={a + b}
            points={[ea.posicion, eb.posicion]}
            color="#7f9de0"
            lineWidth={1}
            transparent
            opacity={seleccion ? 0.12 : 0.35}
          />
        )
      })}
      {estrellas.map((e) => (
        <Punto
          key={e.id}
          e={e}
          tex={tex}
          quieto={quieto}
          activa={seleccion === e.id}
          atenuada={!!seleccion && seleccion !== e.id}
          onSeleccion={onSeleccion}
        />
      ))}
      </group>
      <Camara destino={destino} mundo={mundo} quieto={quieto} />
      <ambientLight intensity={0.35} color="#8fa6ff" />
      <directionalLight position={[-4, 5, 6]} intensity={2.4} color="#ffd9a0" />
      <directionalLight position={[5, -2, 3]} intensity={0.8} color="#7ea2ff" />
      <Suspense fallback={null}>
        <Nebulosa quieto={quieto} />
      </Suspense>
      <EffectComposer>
        <Bloom intensity={0.9} luminanceThreshold={0.55} luminanceSmoothing={0.3} mipmapBlur />
      </EffectComposer>
    </Canvas>
  )
}
