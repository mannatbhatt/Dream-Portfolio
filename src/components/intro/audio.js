// Audio engine for the introduction. One instance per Intro mount.
// Music and narration are loaded from /public/audio (see public/audio/README.txt).
// Sound effects are synthesised with the Web Audio API, so they need no files.
// Narration is recorded audio (see scripts/generate-narration.mjs); without it, only subtitles show.
const TRACKS = ['beginning', 'awakening', 'realms', 'invitation']
const MUSIC_LEVEL = 0.35

// A few milliseconds of silence, played on the first click so the browser lets the
// same <audio> element play each chapter later without another click (needed on iOS).
function silence() {
  const samples = 400
  const bytes = new Uint8Array(44 + samples).fill(128, 44)
  const view = new DataView(bytes.buffer)
  const tag = (at, text) => [...text].forEach((ch, i) => view.setUint8(at + i, ch.charCodeAt(0)))
  tag(0, 'RIFF'); view.setUint32(4, 36 + samples, true); tag(8, 'WAVEfmt ')
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true)
  view.setUint32(24, 8000, true); view.setUint32(28, 8000, true)
  view.setUint16(32, 1, true); view.setUint16(34, 8, true)
  tag(36, 'data'); view.setUint32(40, samples, true)
  return `data:audio/wav;base64,${btoa(String.fromCharCode(...bytes))}`
}

export function createAudio() {
  let ctx = null
  let master = null
  let muted = false
  let music = null
  let voice = null
  let player = null // the single narration element, reused for every chapter
  let paused = false
  const playing = new Set() // music elements, including one still fading out
  const missing = new Set() // music files that failed to load: do not request again
  const fades = new Map()

  const fade = (el, target, ms, done) => {
    cancelAnimationFrame(fades.get(el))
    const from = el.volume
    const t0 = performance.now()
    const step = (t) => {
      const k = Math.min((t - t0) / ms, 1)
      el.volume = Math.max(0, Math.min(1, from + (target - from) * k))
      if (k < 1) fades.set(el, requestAnimationFrame(step))
      else { fades.delete(el); done?.() }
    }
    fades.set(el, requestAnimationFrame(step))
  }

  const release = (el) => {
    cancelAnimationFrame(fades.get(el))
    fades.delete(el)
    playing.delete(el)
    el.onerror = el.onended = el.ontimeupdate = null
    el.pause()
    el.removeAttribute('src')
    el.load()
  }

  const context = () => {
    if (!ctx) {
      ctx = new AudioContext()
      master = ctx.createGain()
      master.gain.value = muted ? 0 : 1
      master.connect(ctx.destination)
    }
    return ctx
  }

  const noise = (c, seconds) => {
    const buffer = c.createBuffer(1, Math.ceil(c.sampleRate * seconds), c.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    const source = c.createBufferSource()
    source.buffer = buffer
    return source
  }

  const envelope = (c, node, t, peak, length) => {
    const gain = c.createGain()
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(peak, t + Math.min(0.05, length / 3))
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length)
    node.connect(gain).connect(master)
    return gain
  }

  const sfx = {
    pageTurn() {
      const c = context(), t = c.currentTime
      const source = noise(c, 0.6)
      const filter = c.createBiquadFilter()
      filter.type = 'bandpass'
      filter.Q.value = 0.8
      filter.frequency.setValueAtTime(700, t)
      filter.frequency.exponentialRampToValueAtTime(3200, t + 0.5)
      source.connect(filter)
      envelope(c, filter, t, 0.22, 0.55)
      source.start(t)
    },
    quill() {
      const c = context(), t = c.currentTime
      for (let i = 0; i < 6; i++) {
        const source = noise(c, 0.06)
        const filter = c.createBiquadFilter()
        filter.type = 'highpass'
        filter.frequency.value = 2500 + Math.random() * 2000
        source.connect(filter)
        const at = t + i * 0.1 + Math.random() * 0.04
        envelope(c, filter, at, 0.1, 0.06)
        source.start(at)
      }
    },
    shimmer() {
      const c = context(), t = c.currentTime
      ;[1319, 1568, 1976, 2349, 2637, 3136].forEach((freq, i) => {
        const osc = c.createOscillator()
        osc.type = 'sine'
        osc.frequency.value = freq
        const at = t + i * 0.07
        envelope(c, osc, at, 0.05, 1.4)
        osc.start(at)
        osc.stop(at + 1.5)
      })
    },
    portal() {
      const c = context(), t = c.currentTime
      const osc = c.createOscillator()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(70, t)
      osc.frequency.exponentialRampToValueAtTime(900, t + 2.1)
      envelope(c, osc, t, 0.22, 2.3)
      osc.start(t)
      osc.stop(t + 2.4)
      const source = noise(c, 2.3)
      const filter = c.createBiquadFilter()
      filter.type = 'bandpass'
      filter.frequency.setValueAtTime(300, t)
      filter.frequency.exponentialRampToValueAtTime(5000, t + 2.1)
      source.connect(filter)
      envelope(c, filter, t, 0.12, 2.3)
      source.start(t)
      sfx.shimmer()
    },
  }

  const narrator = () => {
    if (!player) {
      player = new Audio()
      player.preload = 'auto'
    }
    player.muted = muted
    return player
  }

  const unload = () => {
    if (!player) return
    player.onerror = player.onended = null
    player.pause()
    player.removeAttribute('src')
    player.load()
  }

  const stopNarration = () => {
    if (!voice) return
    clearInterval(voice.timer)
    voice = null
    unload()
  }

  // Subtitle text: uses the timing file made by the generator script when present,
  // otherwise splits the chapter into sentences by playback position.
  const sentenceAt = (text, p) => {
    const sentences = text.match(/[^.!?]+[.!?]+/g) || [text]
    const at = p * text.length
    let used = 0
    for (const s of sentences) {
      used += s.length
      if (at <= used) return s.trim()
    }
    return sentences[sentences.length - 1].trim()
  }
  const cueAt = (cues, t) => {
    let found = cues[0]
    for (const cue of cues) if (cue.start <= t + 0.05) found = cue
    return found.text
  }

  const startVoice = () => {
    const rec = voice
    if (!rec || !rec.ready || rec.silent || paused) return
    player.play().catch((error) => {
      // AbortError only means a pause or a chapter change interrupted play()
      if (voice !== rec || error.name === 'AbortError') return
      if (error.name === 'NotAllowedError') { pause(); rec.onBlocked?.() }
      else rec.fail()
    })
  }

  // Plays the recorded chapter narration and reports the current subtitle.
  // If the recording is missing, subtitles run silently at reading pace.
  const narrate = (index, text, { onCaption, onEnd, onBlocked }) => {
    stopNarration()
    const url = `/audio/narration/chapter-${index + 1}`
    // cues: undefined while loading, null if there is no timing file
    const rec = { timer: 0, silent: false, elapsed: 0, last: performance.now(), cues: undefined, onBlocked }
    voice = rec

    const finish = () => {
      if (voice !== rec) return
      stopNarration()
      onEnd?.()
    }
    rec.fail = () => {
      if (voice !== rec || rec.silent) return
      console.warn(`Narration ${url} could not be played; showing subtitles only.`)
      rec.silent = true
      unload()
    }

    fetch(`${url}.json`)
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null) // missing file, or the dev server answered with index.html
      .then((data) => {
        if (voice !== rec) return
        rec.cues = data?.sentences?.length ? data.sentences : null
        // the timing file may name a different audio file (Kokoro makes .wav)
        el.src = data?.audio ? `/audio/narration/${data.audio}` : `${url}.mp3`
        rec.ready = true
        startVoice()
      })

    const total = text.split(/\s+/).length * 450 + 800
    rec.timer = setInterval(() => {
      const now = performance.now()
      const delta = now - rec.last
      rec.last = now
      if (paused || rec.cues === undefined) return
      if (rec.silent) {
        rec.elapsed += delta
        if (rec.elapsed >= total) finish()
        else onCaption(sentenceAt(text, rec.elapsed / total))
      } else if (player.duration && player.currentTime > 0) {
        const t = player.currentTime
        onCaption(rec.cues ? cueAt(rec.cues, t) : sentenceAt(text, t / player.duration))
      }
    }, 100)

    const el = narrator()
    el.onerror = rec.fail
    el.onended = finish
  }

  const pause = () => {
    paused = true
    player?.pause()
    playing.forEach((el) => el.pause())
    ctx?.suspend()
  }

  const resume = () => {
    paused = false
    ctx?.resume()
    playing.forEach((el) => el.play().catch(() => {}))
    startVoice()
  }

  const playMusic = (index) => {
    const name = TRACKS[Math.min(index, TRACKS.length - 1)]
    if (music?.name === name) return
    const old = music
    music = null
    if (old) fade(old.el, 0, 2500, () => release(old.el))
    if (missing.has(name)) return
    const el = new Audio(`/audio/music/${name}.mp3`)
    el.loop = true
    el.volume = 0
    el.muted = muted
    el.onerror = () => {
      missing.add(name)
      playing.delete(el)
      if (music?.el === el) music = null
    }
    playing.add(el)
    if (!paused) el.play().catch(() => {})
    fade(el, MUSIC_LEVEL, 2500)
    music = { el, name }
  }

  return {
    // Call from a click handler.
    unlock() {
      paused = false
      const c = context()
      if (c.state === 'suspended') c.resume()
      if (voice) return
      const el = narrator()
      el.src = silence()
      el.play().catch(() => {})
    },
    pause,
    resume,
    isPaused: () => paused,
    setMuted(value) {
      muted = value
      if (master) master.gain.value = value ? 0 : 1
      if (music) music.el.muted = value
      if (player) player.muted = value
    },
    playMusic,
    narrate,
    stopNarration,
    fadeOutMusic(ms = 2000) {
      if (!music) return
      const old = music
      music = null
      fade(old.el, 0, ms, () => release(old.el))
    },
    sfx,
    dispose() {
      paused = false
      stopNarration()
      unload()
      playing.forEach(release)
      music = null
      fades.forEach((id) => cancelAnimationFrame(id))
      fades.clear()
      if (ctx) ctx.close().catch(() => {})
      ctx = master = null
    },
  }
}
