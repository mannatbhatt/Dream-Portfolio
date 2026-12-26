import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Html, Lightformer, MeshReflectorMaterial, OrbitControls, Sparkles, Stars } from '@react-three/drei'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import gsap from 'gsap'
import { AdditiveBlending, CanvasTexture, Color, DoubleSide, IcosahedronGeometry, SRGBColorSpace, Vector2, Vector3 } from 'three'
import { explored, isNight, settings } from './settings.js'

const ISLANDS = [
  { id: 'About', at: [-13, 0, 0], tint: '#ff5fb0' },
  { id: 'Journey', at: [-8, 4, -9], tint: '#8f7bff' },
  { id: 'Skills', at: [8, 2.5, -9], tint: '#6fa8ff' },
  { id: 'Projects', at: [13, 0, 0], tint: '#ff4fa0' },
  { id: 'Contact', at: [9, -4.5, 8], tint: '#b45cff' },
]
const HOME = { camera: [0, 3, 26], target: [0, -0.5, -2] }
const time = { value: 0 }
const rand = (n) => Math.abs(Math.sin(n * 91.7) * 4375.5) % 1

function useRock(seed) {
  return useMemo(() => {
    const geometry = new IcosahedronGeometry(1, 4)
    const p = geometry.attributes.position
    const v = new Vector3()
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i)
      const bump = 1 + 0.16 * Math.sin(v.x * 7 + seed) * Math.sin(v.z * 6 + seed) + 0.1 * Math.sin(v.y * 13)
      const taper = v.y < 0 ? 1 + v.y * 0.55 : 1
      v.set(v.x * bump * taper, v.y > 0 ? v.y * 0.12 : v.y * 1.7 * bump, v.z * bump * taper)
      p.setXYZ(i, v.x, v.y, v.z)
    }
    geometry.computeVertexNormals()
    return geometry
  }, [seed])
}

const vertex = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }'
// the sheet leaves the edge, arcs outward, then drops
const fallVertex = `varying vec2 vUv; uniform float uTime;
void main(){
  vUv = uv; vec3 p = position; float d = 1. - uv.y;
  p.z += sqrt(d) * 1.1 + sin(d*14. - uTime*6. + p.x*5.) * .07 * d;
  p.x *= 1. + d * .7;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
}`
const water = `uniform float uTime; varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9,78.2))) * 43758.5); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+1.),f.x), f.y); }
void main(){
  float d = 1. - vUv.y;
  float streak = n(vec2(vUv.x*22., vUv.y*4. + uTime*4.)) * .65 + n(vec2(vUv.x*55., vUv.y*11. + uTime*7.)) * .35;
  float foam = smoothstep(.55, .85, streak + d*.15 + smoothstep(.12, 0., d)*.3);
  float edge = smoothstep(0., .25, vUv.x) * smoothstep(1., .75, vUv.x) * smoothstep(1., .55, d);
  gl_FragColor = vec4(mix(vec3(.4,.6,.95), vec3(1.), foam), (.25 + .75*streak) * edge);
}`
const swirl = `uniform float uTime; uniform vec3 uColor; varying vec2 vUv;
void main(){
  vec2 p = vUv - .5; float r = length(p); float a = atan(p.y, p.x);
  float w = .5 + .5*sin(a*3. + r*30. - uTime*3.);
  gl_FragColor = vec4(mix(uColor, vec3(1.), w*(.6-r)), .9);
}`

function Waterfall({ position, width = 0.9, height = 6 }) {
  return (
    <group position={position}>
      <mesh position={[0, -height / 2, 0]}>
        <planeGeometry args={[width, height, 12, 40]} />
        <shaderMaterial transparent depthWrite={false} side={DoubleSide} uniforms={{ uTime: time }} vertexShader={fallVertex} fragmentShader={water} />
      </mesh>
      <Sparkles count={45} position={[0, -height * 0.85, 1.2]} scale={[2, 1.4, 1.2]} size={7} speed={1.5} color="#eaf4ff" />
    </group>
  )
}

function Portal({ tint, scale = 1, id }) {
  const light = useRef(null)
  const uniforms = useMemo(() => ({ uTime: time, uColor: { value: new Color(tint) } }), [tint])
  useFrame(() => {
    const power = explored.has(id) ? 30 : 14
    light.current.intensity = power * (1 + 0.3 * Math.sin(time.value * 2))
  })
  return (
    <group scale={scale} position={[0, 1.5, 0]}>
      {[[1.2, 0.17, '#f4e9ff'], [0.98, 0.07, tint], [1.2, 0.36, tint]].map(([r, tube, color], i) => (
        <group key={i}>
          {[[0, 0, 0], [-r, -0.6, 1], [r, -0.6, 1]].map(([x, y, side]) => (
            <mesh key={x} position={[x, y, 0]} castShadow={i === 0}>
              {side ? <cylinderGeometry args={[tube, tube, 1.2, 12, 1, i === 2]} /> : <torusGeometry args={[r, tube, 12, 48, Math.PI]} />}
              {i === 0 ? <meshStandardMaterial color={color} metalness={1} roughness={0.12} />
                : <meshBasicMaterial color={color} toneMapped={false} transparent opacity={i === 2 ? 0.18 : 1} depthWrite={i !== 2} />}
            </mesh>
          ))}
        </group>
      ))}
      <mesh>
        <circleGeometry args={[0.95, 48, 0, Math.PI]} />
        <shaderMaterial transparent side={DoubleSide} uniforms={uniforms} vertexShader={vertex} fragmentShader={swirl} />
      </mesh>
      <mesh position={[0, -0.6, 0]}>
        <planeGeometry args={[1.9, 1.2]} />
        <meshBasicMaterial color={tint} transparent opacity={0.75} side={DoubleSide} />
      </mesh>
      <pointLight ref={light} color={tint} position={[0, 0, 0.8]} distance={10} />
    </group>
  )
}

function Tree({ position, color = '#ff69b4' }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.4, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.12, 0.8, 8]} />
        <meshStandardMaterial color="#6b4560" />
      </mesh>
      {[[0, 1.1, 0, 0.45], [-0.35, 0.9, 0.1, 0.32], [0.36, 0.95, -0.1, 0.34], [0.05, 1.45, 0.05, 0.28]].map(([x, y, z, r]) => (
        <mesh key={y} position={[x, y, z]} castShadow>
          <icosahedronGeometry args={[r, 1]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.15} flatShading />
        </mesh>
      ))}
    </group>
  )
}

function Island({ position, seed, radius = 3, label, children }) {
  const group = useRef(null)
  const rock = useRock(seed)
  // labels wait until the canvas is connected, or the first one goes missing
  const connected = useThree((state) => state.events.connected)
  useFrame(() => {
    group.current.position.y = position[1] + Math.sin(time.value * 0.6 + seed) * 0.2
  })
  const visit = (e) => {
    e.stopPropagation()
    if (label && e.delta < 5) window.dispatchEvent(new CustomEvent('visit', { detail: label }))
  }
  return (
    <group ref={group} position={position} onClick={visit}>
      <mesh geometry={rock} scale={[radius, radius, radius * 0.85]} castShadow receiveShadow>
        <meshStandardMaterial color="#a47fd0" roughness={0.9} flatShading />
      </mesh>
      <mesh position={[0, radius * 0.1, 0]} scale={[1, 1, 0.85]} receiveShadow>
        <cylinderGeometry args={[radius * 0.86, radius * 0.95, 0.25, 40]} />
        <meshStandardMaterial color="#86d87c" roughness={1} />
      </mesh>
      {children}
      {Array.from({ length: 24 }, (_, i) => {
        const a = rand(i + seed) * 6.28
        const d = radius * (0.35 + 0.45 * rand(i + seed + 40))
        return (
          <mesh key={i} position={[Math.cos(a) * d, radius * 0.1 + 0.22, Math.sin(a) * d * 0.8]}>
            <icosahedronGeometry args={[0.1, 0]} />
            <meshStandardMaterial color={['#ffb3d9', '#fff0f8', '#b9a5ff'][i % 3]} />
          </mesh>
        )
      })}
      {Array.from({ length: 6 }, (_, i) => (
        <mesh key={i} position={[Math.cos(i * 1.1 + seed) * radius * 1.25, -1 - rand(i + seed) * 4, Math.sin(i * 1.1 + seed) * radius]} rotation={[i, i * 2, 0]}>
          <dodecahedronGeometry args={[0.15 + rand(i) * 0.35, 0]} />
          <meshStandardMaterial color="#75618c" flatShading />
        </mesh>
      ))}
      <Tree position={[-radius * 0.6, radius * 0.12, 0.3]} />
      <Tree position={[radius * 0.55, radius * 0.12, -0.6]} color="#c99cf5" />
      <Waterfall position={[radius * 0.35, radius * 0.1, radius * 0.82]} />
      {label && connected && (
        <Html portal={{ current: connected }} position={[0, 4.2, 0]} center zIndexRange={[1, 0]}>
          <button className="pill" onClick={() => window.dispatchEvent(new CustomEvent('visit', { detail: label }))}>✦ {label === 'About' ? 'About Me' : label}</button>
        </Html>
      )}
    </group>
  )
}

function Box({ at, size, color, glow = 0, turn = [0, 0, 0] }) {
  return (
    <mesh position={at} rotation={turn} castShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={glow} />
    </mesh>
  )
}

function Ring({ at, radius, color = '#ffd9f0', turn = [1.45, 0, 0] }) {
  return (
    <mesh position={at} rotation={turn}>
      <torusGeometry args={[radius, 0.07, 8, 96]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.35} metalness={0.8} roughness={0.15} />
    </mesh>
  )
}

function Landmark({ id, tint }) {
  if (id === 'About')
    return (
      <group position={[0.7, 1.1, 1.5]} rotation={[0.45, -0.2, 0]}>
        {[-1, 1].map((side) => (
          <group key={side} rotation={[0, 0, side * 0.18]}>
            <Box at={[side * 0.55, 0, 0]} size={[1.1, 0.12, 1.3]} color="#7a3f74" />
            <Box at={[side * 0.53, 0.11, 0]} size={[1, 0.1, 1.2]} color="#fff6ea" glow={0.3} />
          </group>
        ))}
      </group>
    )
  if (id === 'Journey')
    return Array.from({ length: 7 }, (_, i) => (
      <Box key={i} at={[0, 1 - i * 0.13, 0.4 + i * 0.3]} size={[1.5, 0.1, 0.3]} color="#ff8fd0" glow={0.5} />
    ))
  if (id === 'Skills')
    return (
      <>
        <mesh position={[0, 1.9, 0]}>
          <sphereGeometry args={[2, 48, 32]} />
          <meshPhysicalMaterial color="#bfe4ff" transparent opacity={0.2} roughness={0} clearcoat={1} depthWrite={false} />
        </mesh>
        {[-1.15, 1.15].map((x) => (
          <group key={x} position={[x, 1.5, 0.9]}>
            <Box at={[0, 0, 0]} size={[0.8, 0.6, 0.08]} color="#3346a8" glow={0.6} />
            <Box at={[0, -0.6, 0]} size={[0.08, 0.6, 0.08]} color="#d9c8f5" />
          </group>
        ))}
        <Ring at={[0, 1.2, 0]} radius={2.7} />
      </>
    )
  if (id === 'Projects')
    return (
      <>
        <Box at={[0, 1.8, -0.9]} size={[3.6, 3.2, 0.2]} color={tint} glow={0.3} />
        <Box at={[0, 3.45, -0.1]} size={[3.8, 0.25, 1.8]} color="#f4e9ff" />
        {[-1.8, 1.8].map((x) => <Box key={x} at={[x, 1.8, -0.1]} size={[0.2, 3.2, 1.8]} color="#ffb3dc" glow={0.3} />)}
        {[-1.2, 1.2].map((x) => <Box key={x} at={[x, 2.2, -0.75]} size={[0.7, 0.9, 0.06]} color="#2a1760" glow={0.5} />)}
      </>
    )
  return (
    <>
      <group position={[0, 1.5, 0.3]} scale={0.45}>
        {[[-0.42, 0.25], [0.42, 0.25]].map(([x, y]) => (
          <mesh key={x} position={[x, y, 0]}>
            <sphereGeometry args={[0.52, 24, 16]} />
            <meshBasicMaterial color="#ff6fc4" toneMapped={false} />
          </mesh>
        ))}
        <mesh position={[0, -0.28, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.9, 1.1, 32]} />
          <meshBasicMaterial color="#ff6fc4" toneMapped={false} />
        </mesh>
      </group>
      <Ring at={[0, 1.2, 0]} radius={3} turn={[1.35, 0.2, 0]} />
    </>
  )
}

function Cat() {
  const chrome = <meshStandardMaterial color="#e8dcff" metalness={1} roughness={0.08} />
  return (
    <group
      position={[-5.2, -3.6, 9]}
      rotation={[0, 0.4, 0]}
      onClick={(e) => {
        e.stopPropagation()
        if (e.delta < 5) window.dispatchEvent(new Event('cat'))
      }}
      onPointerOver={() => (document.body.style.cursor = 'pointer')}
      onPointerOut={() => (document.body.style.cursor = '')}
    >
      <mesh>
        <sphereGeometry args={[1.1, 40, 28]} />{chrome}
      </mesh>
      {[-0.65, 0.65].map((x) => (
        <mesh key={x} position={[x, 1, 0]} rotation={[0, 0, -x * 0.6]}>
          <coneGeometry args={[0.35, 0.8, 4]} />{chrome}
        </mesh>
      ))}
      <mesh position={[0, -1.4, 0]}>
        <sphereGeometry args={[0.75, 32, 24]} />{chrome}
      </mesh>
      {[-0.38, 0.38].map((x) => (
        <mesh key={x} position={[x, 0.1, 1.03]}>
          <sphereGeometry args={[0.11, 16, 12]} />
          <meshBasicMaterial color="#2a1738" />
        </mesh>
      ))}
    </group>
  )
}

function Castle() {
  const towers = [[0, 7, -1.4], [-1.2, 5, -1], [1.2, 5, -1], [-2.1, 3.8, -0.3], [2.1, 3.8, -0.3], [-3, 2.6, 0.4], [3, 2.6, 0.4], [-0.7, 4, -2.2], [0.7, 4, -2.2], [-2, 2.6, -1.8], [2, 2.6, -1.8]]
  return (
    <Island position={[0, -0.8, -3]} seed={9} radius={5}>
      {towers.map(([x, h, z], i) => (
        <group key={i} position={[x, 0.5, z]}>
          <mesh position={[0, h / 2, 0]} castShadow>
            <cylinderGeometry args={[0.3, 0.42, h, 8]} />
            <meshStandardMaterial color="#f0d4ee" emissive="#8a5fb0" emissiveIntensity={0.25} metalness={0.4} roughness={0.25} />
          </mesh>
          <mesh position={[0, h + 0.6, 0]} castShadow>
            <coneGeometry args={[0.45, 1.4, 8]} />
            <meshStandardMaterial color="#d59ce8" metalness={0.8} roughness={0.15} />
          </mesh>
          <Box at={[0, h * 0.7, 0.38]} size={[0.12, 0.35, 0.05]} color="#ffe2a8" glow={1} />
        </group>
      ))}
      <group position={[0, 0.3, 1.2]} scale={1.1}>
        <Portal tint="#8f6bff" />
      </group>
      <Ring at={[0, 1, 0]} radius={5.2} color="#ff9ee0" turn={[1.57, 0, 0]} />
      <Ring at={[0, 2.2, 0]} radius={4.4} />
    </Island>
  )
}

function Clouds() {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 128
    const ctx = canvas.getContext('2d')
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, 'rgba(255,255,255,0.8)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
    return new CanvasTexture(canvas)
  }, [])
  const group = useRef(null)
  useFrame(() => {
    group.current.position.x = Math.sin(time.value * 0.04) * 6
    group.current.children.forEach((cloud) => cloud.material.color.set(isNight() ? '#f3b4e6' : '#ffffff'))
  })
  return (
    <group ref={group}>
      {Array.from({ length: 90 }, (_, i) => (
        <sprite key={i} position={[rand(i) * 70 - 35, -8 - rand(i + 1) * 4, rand(i + 2) * 60 - 40]} scale={[12, 6, 1]}>
          <spriteMaterial map={texture} color={isNight() ? '#f3b4e6' : '#ffffff'} transparent opacity={0.65} depthWrite={false} />
        </sprite>
      ))}
    </group>
  )
}

function Sky() {
  const scene = useThree((state) => state.scene)
  const sun = useRef(null)
  const fill = useRef(null)
  const stars = useRef(null)
  const mix = useRef(isNight() ? 1 : 0)
  const day = useMemo(() => new Color('#86d0ff'), [])
  const night = useMemo(() => new Color('#57449a'), [])
  useFrame((_, delta) => {
    time.value += delta * (settings.motion ? 0.5 + settings.motion / 2 : 0)
    mix.current += ((isNight() ? 1 : 0) - mix.current) * Math.min(delta * 2, 1)
    scene.background.lerpColors(day, night, mix.current)
    scene.fog.color.copy(scene.background)
    document.documentElement.dataset.sky = isNight() ? 'night' : 'day'
    stars.current.visible = mix.current > 0.5
    sun.current.intensity = 2.5 - mix.current
    fill.current.intensity = 1.8 - mix.current * 0.7
  })
  return (
    <>
      <color attach="background" args={['#c9a6e4']} />
      <fog attach="fog" args={['#c9a6e4', 32, 90]} />
      <hemisphereLight ref={fill} args={['#ffe9f6', '#4b3670']} />
      <directionalLight ref={sun} position={[10, 18, 12]} color="#ffe0c4" castShadow shadow-mapSize={[1024, 1024]}>
        <orthographicCamera attach="shadow-camera" args={[-22, 22, 22, -22, 1, 60]} />
      </directionalLight>
      <group ref={stars}>
        <Stars radius={80} count={1500} factor={3} fade />
      </group>
      <Sparkles count={160} scale={[34, 14, 30]} size={5} speed={0.3} color="#ffd6f2" />
    </>
  )
}

const PLANETS = [[-24, 10, -32, 2.2, '#c78ad0'], [5, 13, -36, 3.4, '#b7a0e8'], [27, 9, -30, 1.8, '#ffc7b8']]

// soft bands make the spin visible
function Planet({ at: [x, y, z], radius, color, index }) {
  const group = useRef(null)
  const globe = useRef(null)
  const moon = useRef(null)
  const bands = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 256
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = color
    ctx.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.18)' : 'rgba(60,20,90,0.2)'
      ctx.beginPath()
      ctx.ellipse(rand(i + index) * 256, rand(i + 70) * 256, 15 + rand(i + 9) * 50, 3 + rand(i + 5) * 8, 0, 0, 6.3)
      ctx.fill()
    }
    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    return texture
  }, [color, index])
  useFrame(() => {
    const t = time.value * 0.45 + index * 2
    group.current.position.set(x + Math.sin(t) * 5, y + Math.cos(t) * 2, z)
    globe.current.rotation.y = time.value * 0.6
    moon.current.position.set(Math.cos(t * 2) * radius * 2.2, Math.sin(t * 2) * radius * 0.7, Math.sin(t * 2) * radius * 2)
  })
  return (
    <group ref={group} position={[x, y, z]}>
      <mesh ref={globe}>
        <sphereGeometry args={[radius, 48, 32]} />
        <meshStandardMaterial map={bands} roughness={0.8} fog={false} />
      </mesh>
      <mesh ref={moon}>
        <sphereGeometry args={[radius * 0.22, 24, 16]} />
        <meshStandardMaterial color="#fff2d8" emissive="#ffd9a0" emissiveIntensity={0.3} fog={false} />
      </mesh>
      <Ring at={[0, 0, 0]} radius={radius * 1.6} turn={[1.3, 0.3, 0]} />
    </group>
  )
}

function Planets() {
  return PLANETS.map(([x, y, z, radius, color], i) => <Planet key={x} index={i} at={[x, y, z]} radius={radius} color={color} />)
}

// rose-gold bridges from the castle, and a ring of distant mountains
function Scenery() {
  return (
    <>
      {ISLANDS.map(({ id, at: [x, y, z] }) => (
        <group key={id}>
          {Array.from({ length: 14 }, (_, i) => {
            const d = Math.hypot(x, z)
            const t = 4.3 / d + (i / 13) * (1 - 7.3 / d)
            return (
              <mesh key={i} position={[x * t, y * t + 0.4 + Math.sin((i / 13) * Math.PI) * 0.9, z * t]} rotation={[0, Math.atan2(x, z), 0]} castShadow>
                <boxGeometry args={[1, 0.12, 0.45]} />
                <meshStandardMaterial color="#f0b9a8" metalness={0.8} roughness={0.25} />
              </mesh>
            )
          })}
        </group>
      ))}
      {Array.from({ length: 18 }, (_, i) => (
        <mesh key={i} position={[Math.cos(i * 0.35) * 60, -10, Math.sin(i * 0.35) * 60]}>
          <coneGeometry args={[8 + rand(i) * 5, 12 + rand(i + 3) * 12, 6]} />
          <meshStandardMaterial color="#8d79c4" flatShading />
        </mesh>
      ))}
    </>
  )
}

function Glow() {
  const { gl, scene, camera, size } = useThree()
  const composer = useMemo(() => {
    const chain = new EffectComposer(gl)
    chain.addPass(new RenderPass(scene, camera))
    chain.addPass(new UnrealBloomPass(new Vector2(256, 256), 0.35, 0.5, 0.9))
    chain.addPass(new OutputPass())
    return chain
  }, [gl, scene, camera])
  useEffect(() => {
    composer.setPixelRatio(gl.getPixelRatio())
    composer.setSize(size.width, size.height)
  }, [composer, gl, size])
  useFrame(() => {
    composer.passes[1].strength = isNight() ? 0.35 : 0.08
    composer.render()
  }, 1)
  return null
}

function CameraRig() {
  const camera = useThree((state) => state.camera)
  const controls = useThree((state) => state.controls)
  const keys = useRef(new Set())

  useEffect(() => {
    if (!controls) return
    const fly = ({ detail }) => {
      const island = ISLANDS.find((item) => item.id === detail)
      const [x, y, z] = island ? island.at : HOME.target
      const to = island ? [x * 1.05, y + 4, z + 11] : HOME.camera
      const duration = settings.motion ? 1.8 : 0
      gsap.to(camera.position, { x: to[0], y: to[1], z: to[2], duration, ease: 'power3.inOut', overwrite: true })
      gsap.to(controls.target, { x, y: island ? y + 1 : y, z, duration, ease: 'power3.inOut', overwrite: true })
    }
    const down = (e) => e.target.tagName !== 'INPUT' && keys.current.add(e.key.toLowerCase())
    const up = (e) => keys.current.delete(e.key.toLowerCase())
    const clear = () => keys.current.clear()
    const events = { fly, keydown: down, keyup: up, blur: clear }
    Object.entries(events).forEach(([name, fn]) => window.addEventListener(name, fn))
    return () => Object.entries(events).forEach(([name, fn]) => window.removeEventListener(name, fn))
  }, [camera, controls])

  useFrame((_, delta) => {
    if (!controls) return
    controls.rotateSpeed = controls.panSpeed = Number(settings.drag) || 1
    const k = keys.current
    const forward = new Vector3().subVectors(controls.target, camera.position).setY(0).normalize()
    const side = new Vector3(-forward.z, 0, forward.x)
    const move = forward
      .multiplyScalar(k.has('w') - k.has('s'))
      .addScaledVector(side, k.has('d') - k.has('a'))
    move.y = k.has('e') - k.has('q')
    move.multiplyScalar(delta * 10)
    camera.position.add(move)
    controls.target.add(move)
  })

  return <OrbitControls makeDefault enableDamping target={HOME.target} minDistance={5} maxDistance={45} maxPolarAngle={1.75} />
}

export default function HeroScene() {
  return (
    <Canvas flat className="hero-canvas" shadows dpr={[1, 1.5]} camera={{ position: HOME.camera, fov: 50 }}>
      <Sky />
      <Environment resolution={128}>
        <Lightformer intensity={2} color="#ffd4ea" position={[0, 6, -8]} scale={[12, 6, 1]} />
        <Lightformer intensity={2} color="#b8e8ff" position={[-8, 2, 4]} scale={[4, 8, 1]} />
      </Environment>
      <Castle />
      {ISLANDS.map((island, i) => (
        <Island key={island.id} position={island.at} seed={i + 1} label={island.id}>
          <Portal tint={island.tint} id={island.id} />
          <Landmark id={island.id} tint={island.tint} />
        </Island>
      ))}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -10, 0]} receiveShadow>
        <circleGeometry args={[4.5, 6]} />
        <MeshReflectorMaterial resolution={512} mirror={0.6} mixStrength={1.5} blur={[200, 60]} mixBlur={0.7} color="#cbb0e8" metalness={0.5} roughness={0.4} />
      </mesh>
      <Planets />
      <Cat />
      <Scenery />
      <Glow />
      <Clouds />
      <CameraRig />
    </Canvas>
  )
}
