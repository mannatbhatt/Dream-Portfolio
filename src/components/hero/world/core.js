import { BufferGeometry, CanvasTexture, Float32BufferAttribute, RepeatWrapping, SRGBColorSpace, Color } from 'three'

export const time = { value: 0 }
export const rand = (n) => Math.abs(Math.sin(n * 91.7) * 4375.5) % 1
export const small = window.matchMedia('(max-width: 720px)').matches

// smooth value noise, shared by terrain and textures
const hash = (x, y) => Math.abs(Math.sin(x * 127.1 + y * 311.7) * 43758.5453) % 1
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y)
  const u = (x - i) ** 2 * (3 - 2 * (x - i)), v = (y - j) ** 2 * (3 - 2 * (y - j))
  const a = hash(i, j) + (hash(i + 1, j) - hash(i, j)) * u
  const b = hash(i, j + 1) + (hash(i + 1, j + 1) - hash(i, j + 1)) * u
  return a + (b - a) * v
}
export const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3) * 0.15

const cache = new Map()
// pixel(u, v) returns [r, g, b, a]
export function texture(key, size, pixel) {
  if (cache.has(key)) return cache.get(key)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  const image = ctx.createImageData(size, size)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) image.data.set(pixel(x / size, y / size), (y * size + x) * 4)
  ctx.putImageData(image, 0, 0)
  const map = new CanvasTexture(canvas)
  map.wrapS = map.wrapT = RepeatWrapping
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  cache.set(key, map)
  return map
}
const grey = (v, a = 255) => [v, v, v, a]
export const grassMap = () => texture('grass', 128, (u, v) => grey(190 + 45 * fbm(u * 18, v * 18) + 20 * noise(u * 64, v * 64)))
export const rockMap = () => texture('rock', 256, (u, v) => grey(150 + 90 * fbm(u * 9, v * 24) + 15 * noise(u * 90, v * 90)))
export const leafMap = () =>
  texture('leaf', 64, (u, v) => {
    const x = u - 0.5, y = v - 0.5
    const petal = Math.hypot(x, y) < 0.3 + 0.18 * Math.abs(Math.cos(Math.atan2(y, x) * 2.5))
    return grey(210 + 45 * noise(u * 9, v * 9), petal ? 255 : 0)
  })

export const edge = (a, seed) => 0.9 + 0.2 * fbm(Math.cos(a) * 2.3 + seed * 7, Math.sin(a) * 2.3)

// Organic floating island. The plateau stays flat at yTop so portals and landmarks sit exactly as before.
export function terrain(seed, radius) {
  const yTop = radius * 0.1 + 0.125
  const S = 72
  // [radius factor, height below the plateau (in radii), colour]
  const rows = [
    [0, 0, '#62b98f'], [0.3, 0, '#79c98d'], [0.55, 0, '#5fb59a'], [0.75, 0, '#8ad39a'], [0.9, 0, '#62b98f'], [1, -0.02, '#b4e6b0'],
    [1, -0.02, '#4d8f83'], [1.04, -0.09, '#3f7474'], [0.93, -0.17, '#8d74a8'], [0.99, -0.3, '#b59ac4'], [0.86, -0.36, '#6c588f'],
    [0.83, -0.62, '#9a80b4'], [0.64, -0.75, '#5d4a80'], [0.58, -1.02, '#83699f'], [0.34, -1.3, '#4b3c70'], [0.2, -1.62, '#66528a'], [0, -1.95, '#c7a4ff'],
  ]
  const position = [], color = [], uv = [], index = []
  const c = new Color()
  rows.forEach(([rf, depth, tint], r) => {
    for (let s = 0; s <= S; s++) {
      const a = ((s % S) / S) * Math.PI * 2
      const cos = Math.cos(a), sin = Math.sin(a)
      const rough = r > 6 ? 0.78 + 0.45 * fbm(cos * 5 + r, sin * 5 + seed) : 1
      const d = rf * edge(a, seed) * radius * rough
      const x = cos * d, z = sin * d * 0.85
      const drop = r > 6 ? (fbm(cos * 4 + seed, sin * 4 + r) - 0.5) * 0.18 : 0
      position.push(x, yTop + (depth + drop) * radius, z)
      c.set(tint).multiplyScalar(0.82 + 0.36 * fbm(x * 1.3 + seed, z * 1.3 + r * 0.4))
      color.push(c.r, c.g, c.b)
      uv.push(r < 6 ? x / 2 : (s / S) * 8, r < 6 ? z / 2 : (depth * radius) / 4)
    }
  })
  for (let r = 0; r < rows.length - 1; r++) {
    if (r === 5) continue // the doubled rim keeps a crisp grass edge
    for (let s = 0; s < S; s++) {
      const a = r * (S + 1) + s, b = a + S + 1
      index.push(a, a + 1, b, a + 1, b + 1, b)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(color, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geometry.setIndex(index)
  geometry.addGroup(0, 5 * S * 6, 0)
  geometry.addGroup(5 * S * 6, index.length - 5 * S * 6, 1)
  geometry.computeVertexNormals()
  return geometry
}

// sway instanced plants in the breeze
export const wind = (strength) => (shader) => {
  shader.uniforms.uTime = time
  shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    transformed.x += sin(uTime * 1.8 + instanceMatrix[3].x * 2.3 + instanceMatrix[3].z * 1.7) * ${strength.toFixed(3)} * (position.y + .5);`)
}
