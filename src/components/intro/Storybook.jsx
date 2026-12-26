import { useEffect, useRef } from 'react'
import { Flourish, Tree, vineTile } from './Botanicals.jsx'
import { chapters } from './chapters.js'

const JEWELS = ['amethyst', 'emerald', 'citrine', 'pearl', 'amethyst', 'emerald', 'citrine']

function Roller({ side }) {
  return (
    <div className={`roller ${side}`} aria-hidden="true">
      {JEWELS.map((kind, i) => <i key={i} className={kind} style={{ top: `${10 + i * 13}%` }} />)}
    </div>
  )
}

function Scroll({ children }) {
  return (
    <div className="scroll">
      <div className="sheet">
        <span className="vine l" style={{ backgroundImage: vineTile }} aria-hidden="true" />
        <span className="vine r" style={{ backgroundImage: vineTile }} aria-hidden="true" />
        <Tree className="tree-l" />
        <Tree className="tree-r" />
        <div className="inside">{children}</div>
      </div>
      <Roller side="l" />
      <Roller side="r" />
    </div>
  )
}

const STARS = [[8, 20], [20, 8], [34, 26], [52, 12], [70, 28], [88, 10]]

function Constellation() {
  return (
    <svg className="constellation" viewBox="0 0 100 40" aria-hidden="true">
      <polyline points={STARS.map((s) => s.join(',')).join(' ')} fill="none" stroke="currentColor" strokeWidth="0.3" />
      {STARS.map(([x, y]) => <circle key={x} cx={x} cy={y} r="0.9" fill="currentColor" />)}
    </svg>
  )
}

// Each word fades in from ink, staggered
function Ink({ text, start = 0 }) {
  return text.split(' ').map((word, i) => (
    <span key={i} className="word" style={{ '--d': `${start + i * 0.045}s` }}>{word} </span>
  ))
}

export default function Storybook({ onActive, onEnter }) {
  const root = useRef(null)

  useEffect(() => {
    const items = root.current.querySelectorAll('.page')
    const seen = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && e.target.classList.add('seen')),
      { threshold: 0.35 },
    )
    items.forEach((el) => seen.observe(el))
    // tells the audio which page is in the middle of the screen
    const active = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && onActive(Number(e.target.dataset.index))),
      // a thin line across the middle, so pages taller than the screen still count
      { root: root.current, rootMargin: '-50% 0px -50% 0px' },
    )
    items.forEach((el) => active.observe(el))
    return () => { seen.disconnect(); active.disconnect() }
  }, [onActive])

  return (
    <div className="storybook" ref={root} tabIndex={-1}>
      <div className="manuscript">
        <header className="cover page" data-index="-1">
          <Constellation />
          <p className="eyebrow">The Chronicles of a Dreamer</p>
          <p className="hint">Scroll to turn the page ↓</p>
        </header>

        {chapters.map((c, i) => (
          <article key={c.no} data-index={i} className="page" aria-labelledby={`ch${c.no}`}>
            <Scroll>
            <p className="numeral">{c.no}</p>
            <h2 id={`ch${c.no}`}>{c.title}</h2>
            <p className="tagline">{c.tagline}</p>
            <Flourish />
            <p className="narration"><Ink text={`“${c.text}”`} start={1.3} /></p>
            {c.no === '03' && (
              <ul className="realms" aria-label="The seven realms">
                {['Curiosity', 'Logic', 'Intelligence', 'Design', 'Creation', 'Resilience', 'Possibility'].map((r) => <li key={r}>{r}</li>)}
              </ul>
            )}
            </Scroll>
          </article>
        ))}

        <section className="finale page" data-index="4" aria-labelledby="finale-title">
          <Constellation />
          <p className="eyebrow">The Chronicles of a Dreamer</p>
          <h2 id="finale-title">Mannat’s World</h2>
          <p className="finale-line">Some worlds are discovered. Others are created.</p>
          <p className="finale-line">Your story begins here.</p>
          <button className="enter" onClick={onEnter}>[ ENTER MANNAT’S WORLD → ]</button>
        </section>
      </div>
    </div>
  )
}
