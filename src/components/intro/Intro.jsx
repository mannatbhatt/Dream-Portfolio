import { useCallback, useEffect, useRef, useState } from 'react'
import { createAudio } from './audio.js'
import { chapters } from './chapters.js'
import Particles from './Particles.jsx'
import Storybook from './Storybook.jsx'
import './intro.css'

// stages: landing -> opening -> book -> portal -> leaving
// onPortal(muted) starts loading the 3D world; onComplete() removes the intro.
export default function Intro({ onPortal, onComplete }) {
  const [stage, setStage] = useState('landing')
  const [muted, setMuted] = useState(false)
  const [caption, setCaption] = useState('')
  const [paused, setPaused] = useState(false)
  const [run, setRun] = useState(0)
  const audio = useRef(null)
  if (!audio.current) audio.current = createAudio()
  const cue = useRef(0)
  const active = useRef(null) // page in the middle of the screen: -1 cover, 0-3 chapters, 4 finale
  const narrated = useRef(false)
  const advance = useRef(0)
  const pending = useRef(null) // page waiting to be turned to
  const root = useRef(null)

  useEffect(() => {
    if (stage === 'opening') {
      const t = setTimeout(() => setStage('book'), 2200)
      return () => clearTimeout(t)
    }
    if (stage === 'portal') {
      const t = setTimeout(() => setStage('leaving'), 2200)
      return () => clearTimeout(t)
    }
    if (stage === 'leaving') {
      const t = setTimeout(onComplete, 1200)
      return () => clearTimeout(t)
    }
  }, [stage, onComplete])

  useEffect(() => () => {
    clearTimeout(cue.current)
    clearTimeout(advance.current)
    audio.current.dispose()
  }, [])

  const enter = () => {
    const a = audio.current
    a.unlock()
    a.sfx.shimmer()
    a.playMusic(0)
    setStage('opening')
  }

  const stopTimers = () => {
    clearTimeout(cue.current)
    clearTimeout(advance.current)
    pending.current = null
  }

  // Automatic playback: turn to the next page, unless paused.
  const turnPage = useCallback((delay) => {
    clearTimeout(advance.current)
    advance.current = setTimeout(() => {
      const next = root.current?.querySelector(`.page[data-index="${pending.current}"]`)
      pending.current = null
      const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      next?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' })
    }, delay)
  }, [])

  const narrateChapter = useCallback((index) => {
    narrated.current = true
    audio.current.narrate(index, chapters[index].text, {
      onCaption: setCaption,
      onEnd: () => {
        setCaption('')
        if (active.current !== index) return // the reader has already moved on
        pending.current = index + 1
        turnPage(900)
      },
      onBlocked: () => setPaused(true),
    })
  }, [turnPage])

  // A page reached the middle of the screen: switch music, turn the page, narrate.
  const onActive = useCallback((index) => {
    if (index === active.current) return
    active.current = index
    clearTimeout(cue.current)
    clearTimeout(advance.current)
    pending.current = null
    cue.current = setTimeout(() => {
      const a = audio.current
      setCaption('')
      if (index < 0) {
        a.stopNarration()
        if (!narrated.current) { pending.current = 0; if (!a.isPaused()) turnPage(2500) }
        return
      }
      a.playMusic(index)
      if (narrated.current && !a.isPaused()) a.sfx.pageTurn()
      if (index < chapters.length) {
        if (!a.isPaused()) a.sfx.quill()
        narrateChapter(index)
      } else {
        a.stopNarration()
        if (!a.isPaused()) a.sfx.shimmer()
      }
    }, 500)
  }, [narrateChapter, turnPage])

  const togglePlay = () => {
    const a = audio.current
    if (paused) {
      a.resume()
      if (pending.current !== null) turnPage(600)
    } else {
      a.pause()
      clearTimeout(advance.current)
    }
    setPaused(!paused)
  }

  const openPortal = () => {
    const a = audio.current
    stopTimers()
    a.stopNarration()
    a.resume()
    setPaused(false)
    setCaption('')
    a.sfx.portal()
    a.fadeOutMusic(2600)
    onPortal(muted)
    setStage('portal')
  }

  const skip = () => {
    stopTimers()
    audio.current.dispose()
    onPortal(muted)
    onComplete()
  }

  // On a chapter: hear it again. Anywhere else: start the introduction over.
  const replay = () => {
    stopTimers()
    setCaption('')
    setPaused(false)
    const index = active.current
    if (stage === 'book' && index >= 0 && index < chapters.length) {
      audio.current.resume()
      narrateChapter(index)
      return
    }
    audio.current.dispose()
    active.current = null
    narrated.current = false
    setRun((n) => n + 1)
    setStage('landing')
  }

  const toggleMute = () => {
    audio.current.setMuted(!muted)
    setMuted(!muted)
  }

  const showLanding = stage === 'landing' || stage === 'opening'

  return (
    <div className={`intro stage-${stage}`} ref={root}>
      <Particles count={stage === 'book' ? 40 : 70} />

      {stage !== 'leaving' && (
        <div className="intro-controls" role="group" aria-label="Introduction controls">
          {stage === 'book' && <button onClick={togglePlay}>{paused ? '▶ Play' : '❚❚ Pause'}</button>}
          <button onClick={replay}>↺ Replay</button>
          <button onClick={toggleMute} aria-pressed={muted}>{muted ? 'Sound: off' : 'Sound: on'}</button>
          <button onClick={skip}>Skip intro »</button>
        </div>
      )}

      {showLanding && (
        <main className="landing" key={run}>
          <p className="eyebrow">The Chronicles of a Dreamer</p>
          <h1>MANNAT’S WORLD</h1>
          <button className="enter" onClick={enter} autoFocus disabled={stage === 'opening'}>ENTER MY WORLD</button>
          <div className="scroll-seal" aria-hidden="true"><span /><span /></div>
        </main>
      )}

      {!showLanding && <Storybook key={run} onActive={onActive} onEnter={openPortal} />}

      {caption && <p className="caption" aria-live="polite">{caption}</p>}

      {(stage === 'portal' || stage === 'leaving') && <div className="portal" aria-hidden="true" />}
    </div>
  )
}
