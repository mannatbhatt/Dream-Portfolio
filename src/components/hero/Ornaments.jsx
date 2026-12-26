import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Float } from '@react-three/drei'
import { palette } from './palette.js'

function Chrome({ color = palette.chrome, roughness = 0.07 }) {
  return <meshPhysicalMaterial color={color} metalness={1} roughness={roughness} clearcoat={1} />
}

export default function Ornaments({ motion = true }) {
  const ring = useRef(null)
  const moon = useRef(null)

  useFrame(({ clock }) => {
    if (!motion) return
    const t = clock.elapsedTime
    if (ring.current) ring.current.rotation.z = t * 0.12
    if (moon.current) moon.current.rotation.y = Math.sin(t * 0.3) * 0.25
  })

  return (
    <group>
      <group ref={ring} position={[0.2, 0.85, -0.2]} rotation={[1.15, 0.35, 0.15]}>
        <mesh>
          <torusGeometry args={[2.35, 0.028, 24, 120]} />
          <Chrome color="#ffe4f2" />
        </mesh>
        <mesh rotation={[0.4, 0.8, 0.2]}>
          <torusGeometry args={[1.55, 0.016, 16, 90]} />
          <Chrome color={palette.aqua} roughness={0.12} />
        </mesh>
      </group>

      <Float enabled={motion} speed={1.4} rotationIntensity={0.35} floatIntensity={1.2} floatingRange={[-0.18, 0.22]}>
        <mesh position={[-2.15, 1.45, -0.35]}>
          <sphereGeometry args={[0.24, 48, 32]} />
          <Chrome />
        </mesh>
      </Float>

      <Float enabled={motion} speed={1.1} rotationIntensity={0.5} floatIntensity={0.9} floatingRange={[-0.12, 0.2]}>
        <mesh position={[2.25, 0.55, 0.7]}>
          <sphereGeometry args={[0.32, 48, 32]} />
          <meshPhysicalMaterial
            color="#ffc9b8"
            roughness={0.05}
            transmission={0.86}
            thickness={0.6}
            ior={1.4}
            clearcoat={1}
          />
        </mesh>
      </Float>

      <Float enabled={motion} speed={1.6} rotationIntensity={0.8} floatIntensity={1} floatingRange={[-0.16, 0.16]}>
        <mesh position={[1.7, 1.95, -0.8]} rotation={[0.4, 0.2, 0.6]}>
          <octahedronGeometry args={[0.22, 0]} />
          <meshPhysicalMaterial
            color={palette.lavender}
            roughness={0.02}
            transmission={0.75}
            thickness={0.4}
            ior={1.45}
            clearcoat={1}
          />
        </mesh>
      </Float>

      <group ref={moon} position={[-1.35, 2.15, -1.1]} rotation={[0.3, 0.6, 0.4]}>
        <mesh>
          <torusGeometry args={[0.46, 0.07, 20, 48, Math.PI * 1.25]} />
          <meshPhysicalMaterial color="#ffe7c8" metalness={0.35} roughness={0.18} clearcoat={1} />
        </mesh>
      </group>

      <Float enabled={motion} speed={0.8} floatIntensity={0.6} rotationIntensity={0.15}>
        <group position={[-2.4, 0.35, 0.4]}>
          <mesh position={[0, 0.05, 0]}>
            <sphereGeometry args={[0.28, 24, 16]} />
            <meshBasicMaterial color="#fff7fb" transparent opacity={0.55} depthWrite={false} />
          </mesh>
          <mesh position={[0.28, -0.02, 0.05]}>
            <sphereGeometry args={[0.2, 24, 16]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={0.45} depthWrite={false} />
          </mesh>
          <mesh position={[-0.22, -0.04, 0.02]}>
            <sphereGeometry args={[0.16, 20, 14]} />
            <meshBasicMaterial color="#ffe4f4" transparent opacity={0.4} depthWrite={false} />
          </mesh>
        </group>
      </Float>
    </group>
  )
}
