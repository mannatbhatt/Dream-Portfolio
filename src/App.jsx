import { lazy, Suspense, useCallback, useState } from 'react'
import Intro from './components/intro/Intro.jsx'
import { startAudio } from './components/hero/sounds.js'
import { setVolume } from './components/hero/sounds.js'
import { settings } from './components/hero/settings.js'

// The 3D world is a separate chunk, downloaded only when the visitor enters it.
const Hero = lazy(() => import('./components/hero/Hero.jsx'))

// Session state lives in memory only: a refresh restarts at the landing screen.
export default function App() {
  const [introDone, setIntroDone] = useState(false)
  const [worldRequested, setWorldRequested] = useState(false)

  // Runs inside the visitor's click, so the world's audio is allowed to start.
  const enterWorld = useCallback((muted) => {
    startAudio()
    if (muted) setVolume(0)
    else setVolume(settings.volume)
    setWorldRequested(true)
  }, [])
  const finish = useCallback(() => setIntroDone(true), [])

  return (
    <>
      {worldRequested && (
        <Suspense fallback={<div style={{ position: 'fixed', inset: 0, background: '#1b0b3a' }} />}>
          <Hero skipStart />
        </Suspense>
      )}
      {!introDone && <Intro onPortal={enterWorld} onComplete={finish} />}
    </>
  )
}
