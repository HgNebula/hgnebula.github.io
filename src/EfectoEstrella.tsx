import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useAnimations, useGLTF } from '@react-three/drei'
import { clone as clonarConHuesos } from 'three/examples/jsm/utils/SkeletonUtils.js'
import * as THREE from 'three'

const RUTA = import.meta.env.BASE_URL + 'modelos/star_effect_low_poly_137kb.glb'
useGLTF.preload(RUTA)

// La caja medida incluye huesos/animación y sale ~12 veces mayor que la malla visible (medido en pantalla).
const CORRECCION = 12

/** Destello animado (modelo de Sketchfab) que se coloca sobre una estrella de proyecto y mira siempre a la cámara. */
export default function EfectoEstrella({ color, tamano, quieto }: { color: string; tamano: number; quieto: boolean }) {
  const { scene, animations } = useGLTF(RUTA)
  const { camera } = useThree()
  const grupo = useRef<THREE.Group>(null)
  const modelo = useMemo(() => clonarConHuesos(scene), [scene])
  const { actions, names } = useAnimations(animations, modelo)

  // El tamaño original depende de transformaciones internas: se normaliza a 1 unidad visible.
  const escala = useMemo(() => {
    const caja = new THREE.Box3().setFromObject(modelo)
    const t = caja.getSize(new THREE.Vector3())
    const mayor = Math.max(t.x, t.y, t.z)
    return mayor > 0 ? CORRECCION / mayor : 1
  }, [modelo])

  useEffect(() => {
    const tinte = new THREE.Color(color)
    modelo.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      m.frustumCulled = false
      const mat = (Array.isArray(m.material) ? m.material[0] : m.material).clone() as THREE.MeshStandardMaterial
      mat.blending = THREE.AdditiveBlending
      mat.depthWrite = false
      mat.toneMapped = false
      mat.emissive = tinte.clone()
      mat.emissiveIntensity = 0.8
      mat.color = tinte.clone().multiplyScalar(0.2)
      mat.needsUpdate = true
      m.material = mat
    })
  }, [modelo, color])

  useEffect(() => {
    const a = names.length ? actions[names[0]] : null
    if (!a) return
    a.reset().play()
    a.paused = quieto
    return () => {
      a.stop()
    }
  }, [actions, names, quieto])

  useFrame(() => {
    if (grupo.current) grupo.current.quaternion.copy(camera.quaternion)
  })

  return (
    <group ref={grupo} scale={tamano * escala}>
      <primitive object={modelo} />
    </group>
  )
}
