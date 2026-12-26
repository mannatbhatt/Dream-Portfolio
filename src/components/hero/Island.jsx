import { useEffect, useMemo, useRef } from 'react'
import { ShaderMaterial } from 'three'
import { useFrame } from '@react-three/fiber'
import { palette } from './palette.js'

function Gloss({ color, roughness = 0.22, metalness = 0.08, clearcoat = 0.85 }) {
  return (
    <meshPhysicalMaterial
      color={color}
      roughness={roughness}
      metalness={metalness}
      clearcoat={clearcoat}
      clearcoatRoughness={0.18}
      sheen={0.4}
      sheenColor="#fff1f8"
    />
  )
}

function Glass({ color }) {
  return (
    <meshPhysicalMaterial
      color={color}
      roughness={0.04}
      metalness={0}
      transmission={0.92}
      thickness={0.7}
      ior={1.35}
      clearcoat={1}
      clearcoatRoughness={0.05}
      attenuationColor={color}
      attenuationDistance={1.2}
    />
  )
}

function GroundMist() {
  const material = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            float d = distance(vUv, vec2(0.5));
            float alpha = smoothstep(0.5, 0.12, d) * 0.42;
            gl_FragColor = vec4(0.85, 0.48, 0.68, alpha);
          }
        `,
      }),
    [],
  )

  useEffect(() => () => material.dispose(), [material])

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.62, 0]}>
      <circleGeometry args={[2.6, 48]} />
      <primitive object={material} attach="material" />
    </mesh>
  )
}

export default function Island({ motion = true }) {
  const group = useRef(null)

  useFrame(({ clock }) => {
    if (!motion || !group.current) return
    const t = clock.elapsedTime
    group.current.position.y = Math.sin(t * 0.55) * 0.09
    group.current.rotation.y = Math.sin(t * 0.18) * 0.08
    group.current.rotation.z = Math.sin(t * 0.27) * 0.015
  })

  return (
    <group ref={group} position={[0.45, 0.15, 0]}>
      <GroundMist />

      <mesh scale={[1.7, 0.46, 1.35]} position={[0, -0.05, 0]}>
        <sphereGeometry args={[1, 64, 48]} />
        <Gloss color={palette.peach} roughness={0.28} />
      </mesh>

      <mesh scale={[1.28, 0.28, 1.05]} position={[0.02, 0.42, 0.02]}>
        <sphereGeometry args={[1, 48, 32]} />
        <Gloss color={palette.blush} roughness={0.38} clearcoat={0.45} />
      </mesh>

      <mesh scale={[0.72, 0.42, 0.62]} position={[-0.62, 0.52, 0.12]}>
        <sphereGeometry args={[1, 40, 28]} />
        <Gloss color="#f7c4ea" roughness={0.32} />
      </mesh>

      <mesh scale={[0.48, 0.3, 0.46]} position={[0.78, 0.48, -0.18]}>
        <sphereGeometry args={[1, 32, 24]} />
        <Gloss color={palette.aqua} roughness={0.26} />
      </mesh>

      <mesh position={[0.28, 0.62, 0.38]} rotation={[-0.08, 0.2, 0]}>
        <cylinderGeometry args={[0.42, 0.46, 0.08, 48]} />
        <Glass color="#d8fff8" />
      </mesh>

      <mesh position={[-0.15, 1.12, -0.08]} rotation={[0.15, 0.4, 0.2]}>
        <octahedronGeometry args={[0.34, 0]} />
        <Glass color={palette.lavender} />
      </mesh>

      <mesh position={[0.72, 0.95, -0.22]} rotation={[0.2, 0.5, 0]}>
        <torusGeometry args={[0.42, 0.028, 20, 64]} />
        <meshPhysicalMaterial color={palette.chrome} metalness={1} roughness={0.08} clearcoat={1} />
      </mesh>

      {[
        [-0.95, 0.72, 0.42],
        [-1.18, 0.98, 0.12],
        [-1.32, 1.26, -0.22],
      ].map((position) => (
        <mesh key={position.join('-')} position={position} rotation={[0.4, 0.2, -0.5]}>
          <cylinderGeometry args={[0.16, 0.18, 0.045, 24]} />
          <meshPhysicalMaterial color="#fff0fa" metalness={0.85} roughness={0.12} />
        </mesh>
      ))}

      {[
        [0.95, 0.58, 0.45],
        [-0.2, 0.64, -0.55],
        [0.35, 0.7, 0.72],
      ].map((position, index) => (
        <mesh key={position.join('-')} position={position}>
          <icosahedronGeometry args={[0.09 + index * 0.02, 0]} />
          <Gloss color={index === 1 ? palette.lavender : palette.chrome} metalness={0.7} roughness={0.12} />
        </mesh>
      ))}
    </group>
  )
}
