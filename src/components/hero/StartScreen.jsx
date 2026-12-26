import { useState } from 'react'
import { sfx, startAudio } from './sounds.js'
import './start.css'

export default function StartScreen({ onStart }) {
  const [leaving, setLeaving] = useState(false)

  return (
    <div
      className={leaving ? 'start leaving' : 'start'}
      onTransitionEnd={(e) => {
        if (leaving && e.target === e.currentTarget) onStart()
      }}
    >
      <h1>Mannat’s World</h1>
      <p>Explore five islands to get to know me.</p>
      <button type="button" autoFocus onClick={() => {
        startAudio()
        sfx.start()
        setLeaving(true)
      }}>
        ▶ Enter my world
      </button>
    </div>
  )
}
