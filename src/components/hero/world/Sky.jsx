import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { BackSide, Color, ConeGeometry, Float32BufferAttribute, Vector3 } from 'three'
import { fbm, rand, small, texture, time } from './core.js'
import { isNight } from '../settings.js'

const dome = {
  vertex: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragment: `uniform vec3 uTop, uHorizon, uLow, uSun; uniform float uNight, uTime; varying vec3 vDir;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5); }
  float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
    return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+1.),f.x), f.y); }
  void main(){
    vec3 d = normalize(vDir);
    vec3 c = mix(uLow, uHorizon, smoothstep(-.5, .02, d.y));
    c = mix(c, uTop, smoothstep(.02, .65, d.y));
    vec2 p = d.xz / (abs(d.y) + .35) * 2.2 + uTime * .012;
    float veil = smoothstep(.45, .85, n(p) * .6 + n(p * 2.7) * .4) * smoothstep(0., .25, d.y);
    c = mix(c, mix(vec3(1.), vec3(.25,.6,.75), uNight), veil * .4);
    float s = max(dot(d, uSun), 0.);
    c += mix(vec3(1.,.75,.5), vec3(.55,.45,1.), uNight) * (pow(s, 12.) * .35 + pow(s, 900.) * 1.2);
    gl_FragColor = vec4(c, 1.);
  }`,
}

// gradient sky that blends between day and night, following the camera
export function SkyDome({ mix }) {
  const mesh = useRef(null)
  const { uniforms, palettes } = useMemo(() => {
    const make = (...hex) => hex.map((value) => new Color(value))
    return {
      palettes: [make('#6f8fe8', '#f3cdf0', '#9fd9f2'), make('#0f0c24', '#5a3f8c', '#1e1b3a')],
      uniforms: {
        uTop: { value: new Color() }, uHorizon: { value: new Color() }, uLow: { value: new Color() },
        uSun: { value: new Vector3(-0.45, 0.28, -0.85).normalize() }, uNight: { value: 0 }, uTime: time,
      },
    }
  }, [])
  useFrame(({ camera, scene }) => {
    const [day, night] = palettes
    ;[uniforms.uTop, uniforms.uHorizon, uniforms.uLow].forEach((u, i) => u.value.lerpColors(day[i], night[i], mix.current))
    uniforms.uNight.value = mix.current
    scene.fog?.color.copy(uniforms.uHorizon.value)
    mesh.current.position.copy(camera.position)
  })
  return (
    <mesh ref={mesh} renderOrder={-1} frustumCulled={false}>
      <sphereGeometry args={[150, 32, 20]} />
      <shaderMaterial side={BackSide} depthWrite={false} uniforms={uniforms} vertexShader={dome.vertex} fragmentShader={dome.fragment} />
    </mesh>
  )
}

export function Clouds() {
  const group = useRef(null)
  const maps = useMemo(() => [0, 1, 2].map((k) => texture(`cloud${k}`, 128, (u, v) => {
    const fall = Math.max(0, 1 - Math.hypot((u - 0.5) * 2, (v - 0.5) * 2.6))
    const puff = Math.min(1, Math.max(0, fall * 2.4 * fbm(u * 6 + k * 9, v * 8) - 0.12))
    const shade = 255 - 70 * v
    return [shade, shade - 8, 255, puff * 235]
  })), [])
  useFrame(() => {
    group.current.position.x = Math.sin(time.value * 0.04) * 6
    group.current.children.forEach((cloud, i) => {
      cloud.material.color.set(isNight() ? '#b99ae8' : '#ffffff')
      cloud.position.x = cloud.userData.x + Math.sin(time.value * 0.05 + i) * 2.5
    })
  })
  return (
    <group ref={group}>
      {Array.from({ length: small ? 40 : 75 }, (_, i) => {
        const x = rand(i) * 80 - 40, s = 9 + rand(i + 4) * 12
        return (
          <sprite key={i} userData={{ x }} position={[x, -8.5 - rand(i + 1) * 5, rand(i + 2) * 70 - 45]} scale={[s, s * 0.55, 1]}>
            <spriteMaterial map={maps[i % 3]} transparent opacity={0.75} depthWrite={false} />
          </sprite>
        )
      })}
    </group>
  )
}

// layered, ridged peaks fading into the haze
export function Mountains() {
  const shapes = useMemo(() => [0, 1, 2].map((k) => {
    const geometry = new ConeGeometry(1, 1, 24, 10)
    const p = geometry.attributes.position
    const colors = []
    const c = new Color()
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
      const ridge = 0.65 + 0.75 * fbm(x * 4 + k * 5, z * 4 + y * 2)
      p.setXYZ(i, x * ridge, y + (y < 0.49 ? (fbm(x * 6, z * 6 + k) - 0.5) * 0.14 : 0), z * ridge)
      c.set(y > 0.22 + 0.1 * fbm(x * 9, z * 9) ? '#e6dcff' : y > -0.15 ? '#8d79c4' : '#514684')
      colors.push(c.r, c.g, c.b)
    }
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
    geometry.computeVertexNormals()
    return geometry
  }), [])
  return Array.from({ length: 30 }, (_, i) => {
    const far = i % 2, a = i * 0.21, d = far ? 74 : 58, w = 7 + rand(i) * 6, h = 11 + rand(i + 3) * 13 + far * 5
    return (
      <mesh key={i} geometry={shapes[i % 3]} position={[Math.cos(a) * d, -16 + h / 2, Math.sin(a) * d]} scale={[w, h, w]} rotation={[0, i, 0]}>
        <meshStandardMaterial vertexColors flatShading roughness={1} />
      </mesh>
    )
  })
}

export function usePlanetMap(color, index) {
  return useMemo(() => {
    const base = new Color(color).convertLinearToSRGB()
    return texture(`planet${index}`, 256, (u, v) => {
      // sample around a circle so the map has no seam
      const a = u * Math.PI * 2
      const swirl = fbm(Math.cos(a) * 2 + index * 11, Math.sin(a) * 2 + v * 3)
      const band = 0.65 + 0.7 * fbm(v * 11 + swirl * 2.5 + index, swirl * 3)
      return [base.r, base.g, base.b].map((value) => value * 255 * band).concat(255)
    })
  }, [color, index])
}

export function Halo({ radius, color }) {
  const uniforms = useMemo(() => ({ uColor: { value: new Color(color) } }), [color])
  const segments = useThree((state) => (state.size.width < 720 ? 24 : 40))
  return (
    <mesh scale={1.18}>
      <sphereGeometry args={[radius, segments, segments]} />
      <shaderMaterial transparent depthWrite={false} side={BackSide} uniforms={uniforms}
        vertexShader="varying vec3 vN; varying vec3 vV; void main(){ vec4 p = modelViewMatrix * vec4(position,1.); vN = normalize(normalMatrix * normal); vV = -p.xyz; gl_Position = projectionMatrix * p; }"
        fragmentShader="uniform vec3 uColor; varying vec3 vN; varying vec3 vV; void main(){ float f = clamp(-dot(normalize(vN), normalize(vV)) * 1.9, 0., 1.); gl_FragColor = vec4(uColor, f * f * .7); }" />
    </mesh>
  )
}
