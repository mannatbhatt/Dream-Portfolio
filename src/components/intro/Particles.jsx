import { useEffect, useRef } from 'react'

// drifting pink and cyan motes; skipped entirely for reduced motion
export default function Particles({ count = 60 }) {
  const ref = useRef(null)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const canvas = ref.current
    const ctx = canvas.getContext('2d')
    let w, h, frame
    const size = () => { w = canvas.width = innerWidth; h = canvas.height = innerHeight }
    size()
    addEventListener('resize', size)
    const dots = Array.from({ length: count }, () => ({
      x: Math.random() * innerWidth, y: Math.random() * innerHeight, r: 0.6 + Math.random() * 1.8,
      v: 0.15 + Math.random() * 0.4, p: Math.random() * 6.3, c: Math.random() > 0.3 ? '255,110,199' : '124,247,255',
    }))
    const tick = (t) => {
      ctx.clearRect(0, 0, w, h)
      for (const d of dots) {
        d.y -= d.v
        if (d.y < -5) { d.y = h + 5; d.x = Math.random() * w }
        const a = 0.25 + 0.5 * Math.abs(Math.sin(t / 900 + d.p))
        ctx.fillStyle = `rgba(${d.c},${a})`
        ctx.shadowColor = `rgb(${d.c})`
        ctx.shadowBlur = 8
        ctx.beginPath(); ctx.arc(d.x + Math.sin(t / 1500 + d.p) * 12, d.y, d.r, 0, 6.3); ctx.fill()
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(frame); removeEventListener('resize', size) }
  }, [count])
  return <canvas ref={ref} className="intro-particles" aria-hidden="true" />
}
