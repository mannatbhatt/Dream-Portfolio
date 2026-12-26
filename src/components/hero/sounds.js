import { settings } from './settings.js'

// All sounds are generated in the browser, so no audio files are needed.
let ctx, master

export function startAudio() {
  if (ctx) return ctx.resume()
  ctx = new AudioContext()
  master = ctx.createGain()
  master.gain.value = settings.volume
  master.connect(ctx.destination)

  // soft waterfall: looping filtered noise
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const noise = ctx.createBufferSource()
  noise.buffer = buffer
  noise.loop = true
  const filter = ctx.createBiquadFilter()
  filter.frequency.value = 700
  const volume = ctx.createGain()
  volume.gain.value = 0.035
  noise.connect(filter).connect(volume).connect(master)
  noise.start()
}

function notes(list, gap, level) {
  if (!ctx) return
  list.forEach((freq, i) => {
    const t = ctx.currentTime + i * gap
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.value = freq
    gain.gain.setValueAtTime(level, t)
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25)
    osc.connect(gain).connect(master)
    osc.start(t)
    osc.stop(t + 0.25)
  })
}

export const sfx = {
  start: () => notes([523, 659, 784, 1047], 0.09, 0.12),
  hover: () => notes([1200], 0, 0.04),
  open: () => notes([660, 990], 0.07, 0.1),
  close: () => notes([660, 440], 0.07, 0.08),
}

export function setVolume(volume) {
  if (master) master.gain.value = volume
}
