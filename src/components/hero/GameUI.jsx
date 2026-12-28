import { useEffect, useState } from 'react'
import CatChat from './CatChat.jsx'
import Settings from './Settings.jsx'
import { explored, settings } from './settings.js'
import { levels } from './content.js'
import { sfx } from './sounds.js'
import './game.css'


export default function GameUI() {
  const [open, setOpen] = useState(null)
  const [seen, setSeen] = useState([])

  useEffect(() => {
    const escape = (e) => e.key === 'Escape' && setOpen(null)
    window.addEventListener('keydown', escape)
    return () => {
      window.removeEventListener('keydown', escape)
    }
  }, [])

  // tell the 3D camera where to fly
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('fly', { detail: open?.id }))
  }, [open])

  // islands and labels in the 3D world report clicks here
  useEffect(() => {
    const visit = ({ detail }) => {
      if (!document.querySelector('.start')) enter(levels.find((level) => level.id === detail))
    }
    window.addEventListener('visit', visit)
    return () => window.removeEventListener('visit', visit)
  })

  // tilt the HUD with the mouse
  useEffect(() => {
    const move = (e) => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
      const style = document.documentElement.style
      style.setProperty('--mx', (e.clientX / window.innerWidth - 0.5).toFixed(3))
      style.setProperty('--my', (e.clientY / window.innerHeight - 0.5).toFixed(3))
    }
    window.addEventListener('pointermove', move)
    return () => window.removeEventListener('pointermove', move)
  }, [])

  const [target, setTarget] = useState(0)
  const next = levels.find((level) => !seen.includes(level.id))

  // keyboard controls: arrows pick an island, Enter or 1-5 opens it
  useEffect(() => {
    const press = (e) => {
      if (open || e.target.tagName === 'INPUT' || document.querySelector('.start')) return
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
      if (step) {
        sfx.hover()
        setTarget((i) => (i + step + levels.length) % levels.length)
      }
      const number = levels[Number(e.key) - 1]
      if (number) enter(number)
      if (e.key === 'Enter' && e.target === document.body) enter(levels[target])
    }
    window.addEventListener('keydown', press)
    return () => window.removeEventListener('keydown', press)
  })

  const enter = (level) => {
    sfx.open()
    explored.add(level.id)
    setOpen(level)
    setSeen((list) => (list.includes(level.id) ? list : [...list, level.id]))
  }

  return (
    <div className={open ? 'game exploring' : 'game'} onPointerOver={(e) => e.target.matches('.pill') && sfx.hover()}>
      {Array.from({ length: 24 }, (_, i) => (
        <span
          key={i}
          className="sparkle"
          aria-hidden="true"
          style={{ left: `${(i * 37) % 100}%`, top: `${(i * 53) % 90}%`, animationDelay: `${(i % 8) * -0.6}s` }}
        >
          ✦
        </span>
      ))}
      <Settings />
      <CatChat />
      <div className="card player">
        <h1>Mannat Bhatt</h1>
        <p>Computer Engineering Student</p>
        <progress max={levels.length} value={seen.length} />
        <small>
          LVL {seen.length + 1} · {seen.length * 100} XP · {seen.length}/{levels.length} islands
        </small>
      </div>
      <a className="pill resume" href="/resume.pdf" download>Resume</a>

      <div className="pill quest">
        {next ? `Quest: visit ${next.id} Island` : 'Quest complete! World unlocked ★'}
      </div>
      <p className="keys">Drag to look · Scroll to zoom · WASD move · Q/E down, up</p>

      <nav className="menu">
        {levels.map((level) => (
          <button key={level.id} className={level === levels[target] ? 'pill chosen' : 'pill'} onClick={() => enter(level)}>{level.id}</button>
        ))}
      </nav>

      {seen.length > 0 && (
        <div key={seen.length} className="toast" role="status">
          ★ {seen[seen.length - 1]} unlocked · +100 XP
        </div>
      )}

      {open && (
        <div key={open.id} className={open.x > 0.5 ? 'card panel left' : 'card panel'} role="dialog" aria-label={open.id}>
          <button className="pill close" autoFocus onClick={() => {
            sfx.close()
            setOpen(null)
          }}>Close</button>
          <div className="panel-content">
          <small>LEVEL {levels.indexOf(open) + 1} · +100 XP</small>
          <h2>{open.id}</h2>

          <ul>
            {open.items?.map((item, index) => (
              <li key={item.label || `${open.id}-${index}`}>
                {item.href ? (
                  <a href={item.href} target="_blank" rel="noreferrer">
                    {item.label}
                  </a>
                ) : (
                  item
                )}
              </li>
            ))}
          </ul>
</div>
        </div>
      )}
    </div>
  )
}
