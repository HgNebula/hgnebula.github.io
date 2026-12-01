import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'

const base = import.meta.env.BASE_URL + 'modelos/'
const RUTA_NEBULOSA = base + 'alien_space_nebula_1_skybox.glb'

useGLTF.preload(RUTA_NEBULOSA)

const RADIO_CIELO = 48
const INTENSIDAD_CIELO = 0.14 // atenúa la nebulosa para que las estrellas sigan siendo las protagonistas

/** Cielo envolvente: esfera vista desde dentro. */
export function Nebulosa({ quieto }: { quieto: boolean }) {
  const { scene } = useGLTF(RUTA_NEBULOSA)
  const grupo = useRef<THREE.Group>(null)
  const modelo = useMemo(() => scene.clone(true), [scene])
  // Los nodos internos del archivo cambian su tamaño: se mide y se normaliza a un radio fijo.
  const escala = useMemo(() => {
    const caja = new THREE.Box3().setFromObject(modelo)
    const tam = caja.getSize(new THREE.Vector3())
    return RADIO_CIELO / (Math.max(tam.x, tam.y, tam.z) / 2)
  }, [modelo])

  useEffect(() => {
    modelo.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      m.renderOrder = -10
      m.frustumCulled = false
      const mats = Array.isArray(m.material) ? m.material : [m.material]
      mats.forEach((mat) => {
        const s = mat as THREE.MeshStandardMaterial
        s.side = THREE.BackSide
        s.fog = false
        s.depthWrite = false
        s.toneMapped = false
        if (s.emissiveIntensity !== undefined) s.emissiveIntensity = INTENSIDAD_CIELO
        if (s.color) s.color.multiplyScalar(INTENSIDAD_CIELO)
        s.needsUpdate = true
      })
    })
  }, [modelo])

  useFrame((_, dt) => {
    if (!quieto && grupo.current) grupo.current.rotation.y += dt * 0.004
  })

  return (
    <group ref={grupo} scale={escala} rotation={[0.15, 1.2, 0]}>
      <primitive object={modelo} />
    </group>
  )
}
