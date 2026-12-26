import { useState } from 'react'
import GameUI from './GameUI.jsx'
import HeroScene from './HeroScene.jsx'
import StartScreen from './StartScreen.jsx'
import './hero.css'

export default function Hero({ skipStart = false }) {
  const [started, setStarted] = useState(skipStart)
  return (
    <section className="hero" aria-label="Mannat Bhatt, Computer Engineering Student">
      <HeroScene />
      <GameUI />
      {!started && <StartScreen onStart={() => setStarted(true)} />}
    </section>
  )
}
