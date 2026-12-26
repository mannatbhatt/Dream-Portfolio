import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Sparkles } from '@react-three/drei'
import { CatmullRomCurve3, Color, DoubleSide, Object3D, PlaneGeometry, TubeGeometry, Vector3 } from 'three'
import { edge, grassMap, leafMap, rand, rockMap, terrain, time, wind } from './core.js'

const noRaycast = () => null

// many copies of one shape in a single draw call
function Scatter({ count, place, children, ...props }) {
  const mesh = useRef(null)
  useLayoutEffect(() => {
    const item = new Object3D()
    const color = new Color()
    for (let i = 0; i < count; i++) {
      item.position.set(0, 0, 0)
      item.rotation.set(0, 0, 0)
      item.scale.set(1, 1, 1)
      mesh.current.setColorAt(i, color.set(place(item, i)))
      item.updateMatrix()
      mesh.current.setMatrixAt(i, item.matrix)
    }
    mesh.current.instanceMatrix.needsUpdate = mesh.current.instanceColor.needsUpdate = true
    mesh.current.computeBoundingSphere()
  }, [count, place])
  return <instancedMesh ref={mesh} args={[undefined, undefined, count]} raycast={noRaycast} {...props}>{children}</instancedMesh>
}

// a point on the plateau, away from the middle where landmarks stand
function spot(i, seed, radius, inner = 0.45) {
  const a = rand(i + seed) * Math.PI * 2
  const d = radius * edge(a, seed) * (inner + (0.93 - inner) * rand(i + seed + 40))
  return [Math.cos(a) * d, radius * 0.1 + 0.125, Math.sin(a) * d * 0.85]
}

export function Ground({ seed, radius }) {
  const geometry = useMemo(() => terrain(seed, radius), [seed, radius])
  const grass = useMemo(() => (item, i) => {
    const [x, y, z] = spot(i, seed, radius, 0.3)
    item.position.set(x, y + 0.09, z)
    item.rotation.y = i
    item.scale.setScalar(0.6 + rand(i + 3) * 0.8)
    return ['#8fdc9a', '#5fbf9c', '#b8f0b0', '#7cf7ff'][i % 11 === 0 ? 3 : i % 3]
  }, [seed, radius])
  const flowers = useMemo(() => (item, i) => {
    const [x, y, z] = spot(i + 500, seed, radius)
    item.position.set(x, y + 0.12, z)
    item.scale.set(1, 0.55, 1)
    return ['#ff6ec7', '#f8f4ff', '#c7a4ff', '#7cf7ff'][i % 4]
  }, [seed, radius])
  const boulders = useMemo(() => (item, i) => {
    const [x, y, z] = spot(i + 900, seed, radius, 0.82)
    item.position.set(x, y + 0.05, z)
    item.rotation.set(i, i * 2, 0)
    item.scale.set(0.1 + rand(i) * 0.22, 0.08 + rand(i + 1) * 0.2, 0.12 + rand(i + 2) * 0.18)
    return i % 2 ? '#9d88bd' : '#7b689f'
  }, [seed, radius])
  return (
    <>
      <mesh geometry={geometry} castShadow receiveShadow>
        <meshStandardMaterial attach="material-0" vertexColors map={grassMap()} roughness={1} />
        <meshStandardMaterial attach="material-1" vertexColors map={rockMap()} bumpMap={rockMap()} bumpScale={2} roughness={0.92} />
      </mesh>
      <Scatter count={Math.round(radius * 90)} place={grass}>
        <coneGeometry args={[0.045, 0.22, 3]} />
        <meshLambertMaterial onBeforeCompile={wind(0.16)} customProgramCacheKey={() => 'grass'} />
      </Scatter>
      <Scatter count={Math.round(radius * 16)} place={flowers}>
        <icosahedronGeometry args={[0.085, 0]} />
        <meshLambertMaterial emissive="#3a2455" />
      </Scatter>
      <Scatter count={14} place={boulders} castShadow>
        <dodecahedronGeometry args={[1, 1]} />
        <meshStandardMaterial map={rockMap()} flatShading roughness={0.95} />
      </Scatter>
    </>
  )
}

const card = new PlaneGeometry(0.24, 0.24)
const trunk = [
  [[0, 0, 0], [0.08, 0.35, 0.03], [-0.04, 0.7, 0], [0.03, 1.05, 0.02], 0.085],
  [[0.04, 0.45, 0.02], [-0.18, 0.68, 0.06], [-0.32, 0.86, 0.1], [-0.38, 0.98, 0.1], 0.04],
  [[-0.02, 0.6, 0], [0.18, 0.76, -0.05], [0.3, 0.9, -0.1], [0.38, 1.04, -0.1], 0.035],
].map((points) => {
  const radius = points.pop()
  return new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p))), 10, radius, 7)
})
const clumps = [[0, 1.25, 0, 0.45], [-0.4, 1, 0.1, 0.3], [0.4, 1.05, -0.1, 0.32], [0.05, 1.6, 0.05, 0.26]]

export function Tree({ position, color = '#ff6ec7' }) {
  const blossoms = useMemo(() => (item, i) => {
    const [x, y, z, r] = clumps[i % 4]
    const a = rand(i) * 6.28, h = rand(i + 7) * 2 - 1, d = r * (0.65 + 0.4 * rand(i + 13))
    const flat = Math.sqrt(1 - h * h) * d
    item.position.set(x + Math.cos(a) * flat, y + h * d * 0.75, z + Math.sin(a) * flat)
    item.rotation.set(rand(i + 2) * 2 - 1, a, rand(i + 4) * 3)
    // lighter on top, deeper underneath
    return new Color(color).offsetHSL(0, 0, h * 0.14)
  }, [color])
  return (
    <group position={position}>
      {trunk.map((geometry, i) => (
        <mesh key={i} geometry={geometry} castShadow>
          <meshStandardMaterial color="#8a5a78" map={rockMap()} roughness={1} />
        </mesh>
      ))}
      <Scatter count={320} place={blossoms} geometry={card} castShadow>
        <meshLambertMaterial map={leafMap()} alphaTest={0.5} side={DoubleSide} emissive={color} emissiveIntensity={0.18} onBeforeCompile={wind(0.035)} customProgramCacheKey={() => 'leaf'} />
      </Scatter>
    </group>
  )
}

const flow = `uniform float uTime; varying vec2 vUv;
void main(){
  float wave = sin(vUv.x * 55. - uTime * 4. + sin(vUv.y * 9.) * 2.) * sin(vUv.x * 23. - uTime * 2.3 + vUv.y * 14.);
  float bank = smoothstep(.3, .5, abs(vUv.y - .5));
  vec3 color = mix(vec3(.07, .22, .55), vec3(.2, .85, .95), .35 + .3 * wave + bank * .4);
  color = mix(color, vec3(1.), smoothstep(.65, .95, wave) * .6 + bank * .25);
  gl_FragColor = vec4(color, .92);
}`
const uvVertex = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }'

// a spring-fed stream that runs to the lip of the waterfall
export function river(seed, radius) {
  const y = radius * 0.1 + 0.145
  const a = 1.22
  const end = [Math.cos(a) * edge(a, seed) * radius, y, Math.sin(a) * edge(a, seed) * radius * 0.85]
  const curve = new CatmullRomCurve3([
    new Vector3(radius * 0.52, y, radius * 0.28), new Vector3(radius * 0.36, y, radius * 0.46),
    new Vector3(radius * 0.44, y, radius * 0.63), new Vector3(...end),
  ])
  const geometry = new PlaneGeometry(1, 1, 32, 1)
  const p = geometry.attributes.position
  const uv = geometry.attributes.uv
  for (let i = 0; i < p.count; i++) {
    const t = uv.getX(i)
    const point = curve.getPoint(t), along = curve.getTangent(t)
    const half = (uv.getY(i) - 0.5) * (0.28 + t * 0.55)
    p.setXYZ(i, point.x + along.z * half, y, point.z - along.x * half)
  }
  return { geometry, end }
}

export function Stream({ geometry, end }) {
  return (
    <>
      <mesh geometry={geometry}>
        <shaderMaterial transparent side={DoubleSide} uniforms={{ uTime: time }} vertexShader={uvVertex} fragmentShader={flow} />
      </mesh>
      <Sparkles count={12} position={end} scale={[0.9, 0.3, 0.4]} size={4} speed={1} color="#d8fdff" />
    </>
  )
}

// drifting shards under each island, with a few glowing crystals
export function Debris({ seed, radius }) {
  const group = useRef(null)
  const rocks = useMemo(() => (item, i) => {
    const a = i * 0.9 + seed
    item.position.set(Math.cos(a) * radius * 1.25, -1 - rand(i + seed) * 4, Math.sin(a) * radius)
    item.rotation.set(i, i * 2, 0)
    item.scale.set(0.15 + rand(i) * 0.3, 0.25 + rand(i + 5) * 0.45, 0.15 + rand(i + 2) * 0.3)
    return i % 2 ? '#8b74ad' : '#655287'
  }, [seed, radius])
  useFrame(() => {
    group.current.position.y = Math.sin(time.value * 0.4 + seed * 2) * 0.25
    group.current.rotation.y = Math.sin(time.value * 0.08 + seed) * 0.12
  })
  return (
    <group ref={group}>
      <Scatter count={9} place={rocks}>
        <dodecahedronGeometry args={[1, 1]} />
        <meshStandardMaterial map={rockMap()} flatShading />
      </Scatter>
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[(i - 1) * radius * 0.35, -radius * (1 + 0.18 * (i % 2)), radius * 0.35]} rotation={[0.3, i, (i - 1) * 0.4]} scale={[0.16, 0.6, 0.16]}>
          <octahedronGeometry />
          <meshBasicMaterial color={i % 2 ? '#ff6ec7' : '#7cf7ff'} toneMapped={false} />
        </mesh>
      ))}
    </group>
  )
}
