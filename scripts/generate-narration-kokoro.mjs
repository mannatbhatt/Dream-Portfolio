// Free, local narration with Kokoro (Apache-2.0). No API key.
//   npm install -D kokoro-js
//   node scripts/generate-narration-kokoro.mjs
// The first run downloads the model. Each sentence is generated on its own, so subtitle times are exact.
import { mkdir, writeFile } from 'node:fs/promises'
import { KokoroTTS } from 'kokoro-js'
import { chapters } from '../src/components/intro/chapters.js'

// Chapters take the voices in turn. Others to try: af_bella, bf_isabella.
const voices = (process.env.KOKORO_VOICES || 'bf_emma,af_heart').split(',')
const out = process.env.OUT_DIR || 'public/audio/narration'

function wav(samples, rate) {
  const b = Buffer.alloc(44 + samples.length * 2)
  b.write('RIFF', 0); b.writeUInt32LE(36 + samples.length * 2, 4); b.write('WAVEfmt ', 8)
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22)
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34)
  b.write('data', 36); b.writeUInt32LE(samples.length * 2, 40)
  samples.forEach((s, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s)) * 32767), 44 + i * 2))
  return b
}

const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'cpu' })
await mkdir(out, { recursive: true })

for (const [index, chapter] of chapters.entries()) {
  const sentences = (chapter.text.match(/[^.!?]+[.!?]+/g) || [chapter.text]).map((s) => s.trim())
  const samples = []
  const cues = []
  let rate = 24000
  for (const text of sentences) {
    const result = await tts.generate(text, { voice: voices[index % voices.length].trim(), speed: 0.9 })
    rate = result.sampling_rate
    cues.push({ text, start: Number((samples.length / rate).toFixed(2)) })
    for (const s of result.audio) samples.push(s)
    for (let i = 0; i < rate * 0.4; i++) samples.push(0) // pause between sentences
  }
  const name = `chapter-${index + 1}`
  await writeFile(`${out}/${name}.wav`, wav(samples, rate))
  await writeFile(`${out}/${name}.json`, JSON.stringify({ audio: `${name}.wav`, sentences: cues }, null, 2))
  console.log(`Chapter ${index + 1} done`)
}
