// Hand-built SVG botanicals for the scroll: a seamless vine tile, an ancient tree and a gold flourish.
const LEAVES = ['#7cf7ff', '#c7a4ff', '#8f7acb']
const LEAF = 'M0 0 C5 -7 15 -7 22 0 C15 7 5 7 0 0Z'

// One period of a winding vine. It repeats vertically without a visible seam.
function vineSvg() {
  const pt = (i) => [50 + Math.sin((i * Math.PI) / 4) * 16, 14 + i * 28]
  let d = ''
  for (let i = -1; i <= 9; i++) {
    const [x, y] = pt(i)
    if (i === -1) d += `M${x.toFixed(1)} ${y}`
    else {
      const [px, py] = pt(i - 1)
      d += ` C${px.toFixed(1)} ${py + 14} ${x.toFixed(1)} ${y - 14} ${x.toFixed(1)} ${y}`
    }
  }
  let parts = `<path d="${d}" fill="none" stroke="#c7a4ff" stroke-width="2.4" stroke-linecap="round"/>`
  for (let i = 0; i < 8; i++) {
    const [x, y] = pt(i)
    const side = i % 2 ? 1 : -1
    const angle = side > 0 ? -35 : 215
    const s = 0.9 + (i % 3) * 0.2
    parts += `<path d="${LEAF}" fill="${LEAVES[i % 3]}" stroke="#2e2854" stroke-width="0.6" transform="translate(${x.toFixed(1)} ${y}) rotate(${angle}) scale(${s})"/>`
    if (i % 4 === 1) parts += `<circle cx="${(x + side * 13).toFixed(1)}" cy="${y + 9}" r="4.2" fill="#c7a4ff"/><path d="M${(x + side * 13 - 4.6).toFixed(1)} ${y + 7.5} q4.6 -5 9.2 0Z" fill="#6a519e"/>`
    if (i % 4 === 3) parts += [0, 1, 2].map((k) => `<circle cx="${(x - side * (8 + k * 4)).toFixed(1)}" cy="${y - 6 + k * 4}" r="2.6" fill="#ff6ec7"/>`).join('')
    if (i % 4 === 0) parts += `<path d="M${x.toFixed(1)} ${y} q${side * 14} -10 ${side * 12} -20 q-${side * 8} 0 -${side * 6} 7" fill="none" stroke="#c7a4ff" stroke-width="1.2"/>`
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 224">${parts}</svg>`
}

export const vineTile = `url("data:image/svg+xml,${encodeURIComponent(vineSvg())}")`

export function Tree({ className = '' }) {
  const canopy = [[36, 42, 22, '#7cf7ff'], [58, 30, 24, '#a9d6ff'], [84, 36, 22, '#7cf7ff'], [104, 48, 20, '#c7a4ff'], [46, 58, 16, '#8f7acb'], [92, 60, 16, '#8f7acb'], [70, 46, 20, '#c7a4ff']]
  return (
    <svg className={`tree ${className}`} viewBox="0 0 140 170" aria-hidden="true">
      <g fill="none" stroke="#8f7acb" strokeLinecap="round">
        <path d="M70 150 C66 120 74 108 68 88 C64 70 52 62 40 50" strokeWidth="9" />
        <path d="M68 88 C74 74 88 66 100 52" strokeWidth="7" />
        <path d="M69 100 C60 90 50 90 38 84" strokeWidth="4" />
        <path d="M70 150 C56 152 44 150 28 160" strokeWidth="5" />
        <path d="M70 150 C84 154 98 150 114 160" strokeWidth="5" />
        <path d="M68 150 C66 158 62 162 54 168" strokeWidth="4" />
        <path d="M72 150 C76 158 82 162 90 168" strokeWidth="4" />
      </g>
      {canopy.map(([x, y, r, c]) => <circle key={x} cx={x} cy={y} r={r} fill={c} opacity="0.92" />)}
      {[[44, 36], [76, 24], [98, 44], [62, 54]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="2.6" fill="#ff6ec7" />)}
    </svg>
  )
}

export function Flourish() {
  return (
    <svg className="flourish" viewBox="0 0 220 24" aria-hidden="true">
      <g fill="none" stroke="#c7a4ff" strokeWidth="1.4" strokeLinecap="round">
        <path d="M6 12 H88 M132 12 H214" />
        <path d="M88 12 q8 -9 16 0 M132 12 q-8 -9 -16 0" />
      </g>
      <path d="M110 3 L118 12 L110 21 L102 12Z" fill="#c7a4ff" />
      <circle cx="110" cy="12" r="2.4" fill="#ff6ec7" />
      {[18, 36, 54, 72].map((x) => <path key={x} d={LEAF} fill="#7cf7ff" transform={`translate(${x} 12) rotate(${x % 36 ? -25 : 25}) scale(0.5)`} />)}
      {[148, 166, 184, 202].map((x) => <path key={x} d={LEAF} fill="#7cf7ff" transform={`translate(${x} 12) rotate(${x % 36 ? 155 : 205}) scale(0.5)`} />)}
    </svg>
  )
}
