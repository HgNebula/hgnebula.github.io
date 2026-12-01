import { useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Line } from '@react-three/drei'
import * as THREE from 'three'
import type { Constelacion, Estrella } from './tipos'

interface Props {
  estrellas: Estrella[]
  constelacion: Constelacion
  seleccion: string | null
  rot: { current: THREE.Quaternion }
}

const ESCALA = 0.3 // las posiciones del cielo se reducen para caber dentro de la esfera
const RADIO = 1.5

function Esfera({ estrellas, constelacion, seleccion, rot }: Props) {
  const grupo = useRef<THREE.Group>(null)
  const mapa = useMemo(() => new Map(estrellas.map((e) => [e.id, e])), [estrellas])
  const p = (e: Estrella) => e.posicion.map((v) => v * ESCALA) as [number, number, number]

  useFrame(() => grupo.current?.quaternion.copy(rot.current))

  return (
    <group ref={grupo}>
      {/* ecuador y dos meridianos: el armazón del astrolabio */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[RADIO, 0.012, 8, 96]} />
        <meshBasicMaterial color="#e0b86a" />
      </mesh>
      <mesh>
        <torusGeometry args={[RADIO, 0.008, 8, 96]} />
        <meshBasicMaterial color="#6f8fd8" />
      </mesh>
      <mesh rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[RADIO, 0.008, 8, 96]} />
        <meshBasicMaterial color="#6f8fd8" />
      </mesh>
      <mesh>
        <sphereGeometry args={[RADIO, 24, 16]} />
        <meshBasicMaterial color="#1a2a5c" transparent opacity={0.18} depthWrite={false} />
      </mesh>
      {constelacion.enlaces.map(([a, b]) => {
        const ea = mapa.get(a)
        const eb = mapa.get(b)
        return ea && eb ? <Line key={a + b} points={[p(ea), p(eb)]} color="#9db6f0" lineWidth={1} transparent opacity={0.6} /> : null
      })}
      {estrellas.map((e) => (
        <mesh key={e.id} position={p(e)}>
          <sphereGeometry args={[seleccion === e.id ? 0.15 : e.proyecto ? 0.1 : 0.06, 12, 12]} />
          <meshBasicMaterial color={seleccion === e.id ? '#ffffff' : e.color} />
        </mesh>
      ))}
    </group>
  )
}

/** Esfera armilar interactiva (esquina inferior derecha): arrastrar la gira y la constelación principal gira con ella. */
export default function AstrolabioMini(props: Props) {
  const { rot } = props
  const arrastre = useRef<{ x: number; y: number } | null>(null)
  const eje = useMemo(() => new THREE.Vector3(), [])
  const dq = useMemo(() => new THREE.Quaternion(), [])

  const girar = (ax: number, ay: number, az: number, ang: number) => {
    // Rotación respecto a los ejes de la pantalla, por eso se premultiplica.
    dq.setFromAxisAngle(eje.set(ax, ay, az), ang)
    rot.current.premultiply(dq).normalize()
  }

  return (
    <div
      className="astrolabio-mini"
      title="Arrastra para girar · Mayús + arrastrar o rueda para rotar de lado · doble clic para reiniciar"
      onPointerDown={(ev) => {
        ev.currentTarget.setPointerCapture(ev.pointerId)
        arrastre.current = { x: ev.clientX, y: ev.clientY }
      }}
      onPointerMove={(ev) => {
        const a = arrastre.current
        if (!a) return
        const dx = ev.clientX - a.x
        const dy = ev.clientY - a.y
        arrastre.current = { x: ev.clientX, y: ev.clientY }
        if (ev.shiftKey) girar(0, 0, 1, dx * 0.012)
        else {
          girar(0, 1, 0, dx * 0.012)
          girar(1, 0, 0, dy * 0.012)
        }
      }}
      onPointerUp={() => (arrastre.current = null)}
      onPointerCancel={() => (arrastre.current = null)}
      onWheel={(ev) => girar(0, 0, 1, ev.deltaY * 0.002)}
      onDoubleClick={() => rot.current.identity()}
    >
      <Canvas camera={{ position: [0, 0, 5], fov: 40 }} dpr={[1, 2]} gl={{ alpha: true }}>
        <Esfera {...props} />
      </Canvas>
    </div>
  )
}
