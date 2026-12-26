import { useEffect, useMemo } from 'react'
import { BackSide, Color, ShaderMaterial } from 'three'
import { Environment, Lightformer, Sparkles } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { palette } from './palette.js'

function SkyDome() {
  const material = useMemo(
    () =>
      new ShaderMaterial({
        side: BackSide,
        depthWrite: false,
        uniforms: {
          uTop: { value: new Color(palette.skyTop) },
          uMid: { value: new Color(palette.skyMid) },
          uBot: { value: new Color(palette.skyBottom) },
        },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          varying vec3 vDir;
          uniform vec3 uTop;
          uniform vec3 uMid;
          uniform vec3 uBot;
          void main() {
            float h = normalize(vDir).y;
            vec3 color = mix(uBot, uMid, smoothstep(-0.45, 0.12, h));
            color = mix(color, uTop, smoothstep(0.05, 0.8, h));
            gl_FragColor = vec4(color, 1.0);
          }
        `,
      }),
    [],
  )

  useEffect(() => () => material.dispose(), [material])

  return (
    <mesh scale={40} frustumCulled={false}>
      <sphereGeometry args={[1, 32, 24]} />
      <primitive object={material} attach="material" />
    </mesh>
  )
}

export default function Atmosphere() {
  const width = useThree((state) => state.size.width)
  const sparkleCount = width < 720 ? 40 : 90

  return (
    <>
      <color attach="background" args={[palette.fog]} />
      <fog attach="fog" args={[palette.fog, 9, 24]} />
      <SkyDome />

      <ambientLight intensity={0.62} color="#fff4fb" />
      <directionalLight position={[5, 7, 4]} intensity={2.4} color="#ffe8d6" />
      <directionalLight position={[-6, 3, -3]} intensity={1.35} color="#d7c6ff" />
      <pointLight position={[0.2, 1.4, 2.2]} intensity={12} distance={9} color="#ffb7d8" />
      <pointLight position={[-2.4, 2.2, -1]} intensity={8} distance={10} color="#9ef6ff" />

      <Environment resolution={256} environmentIntensity={1.15}>
        <Lightformer form="rect" intensity={4} color="#ffd4ea" position={[0, 4, -5]} scale={[10, 5, 1]} />
        <Lightformer form="rect" intensity={3} color="#b8fff4" position={[-6, 1.5, 2]} scale={[4, 7, 1]} />
        <Lightformer form="circle" intensity={3.2} color="#ffe4cc" position={[5, 2.5, 3]} scale={[4, 4, 1]} />
        <Lightformer form="ring" intensity={2} color="#ffffff" position={[0, 3.2, 4]} scale={[3, 3, 1]} />
      </Environment>

      <Sparkles
        count={sparkleCount}
        scale={[12, 6, 8]}
        size={5}
        speed={0.35}
        opacity={0.7}
        color="#fff6fb"
        position={[0, 1.2, 0]}
      />
    </>
  )
}
