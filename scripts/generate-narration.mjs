// Generates the four chapter narrations with ElevenLabs Eleven v4, plus subtitle timing files.
//   Put ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID in .env.local (see .env.example), then: npm run narration
//   Chapters that already have audio are skipped; add `-- --force` to regenerate them.
// Output: public/audio/narration/chapter-1..4.mp3 and chapter-1..4.json
import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { chapters } from '../src/components/intro/chapters.js'

// Read locally by this script only. Never prefix these with VITE_, which would ship them to the browser.
for (const file of ['.env.local', '.env']) if (existsSync(file)) process.loadEnvFile(file)

const force = process.argv.includes('--force')
const model = process.env.ELEVENLABS_MODEL_ID || 'eleven_v4'
const key = process.env.ELEVENLABS_API_KEY
// One ID, or several separated by commas: chapters take them in turn.
const voices = (process.env.ELEVENLABS_VOICE_ID || '').split(',').map((id) => id.trim()).filter(Boolean)
const out = process.env.OUT_DIR || 'public/audio/narration'
if (!key || !voices.length) {
  console.error('Set ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID (a warm, mature female storyteller voice from your ElevenLabs library).')
  process.exit(1)
}

// Eleven v4 takes delivery direction from audio tags. One optional tag per sentence; edit freely.
// Gentle pauses come from ellipses between sentences (v4 does not support <break> tags).
const TAGS = [
  ['[softly]', '[warmly]', '[thoughtfully]'],
  ['[curious]', '[warmly]', '[with quiet awe]'],
  ['[slowly]', '', '', '', '', '', '', '', '[with quiet wonder]'],
  ['[gently]', '', '[hopeful]', '[softly]'],
]
const PAUSE = ' … '

await mkdir(out, { recursive: true })

for (const [index, chapter] of chapters.entries()) {
  const base = `${out}/chapter-${index + 1}`
  if (!force && existsSync(`${base}.mp3`) && existsSync(`${base}.json`)) {
    console.log(`Chapter ${index + 1} already exists, skipped`)
    continue
  }
  const sentences = (chapter.text.match(/[^.!?]+[.!?]+/g) || [chapter.text]).map((s) => s.trim())
  let tagged = ''
  sentences.forEach((sentence, i) => {
    if (i) tagged += PAUSE
    const tag = TAGS[index]?.[i] || ''
    if (tag) tagged += `${tag} `
    tagged += sentence
  })

  const voice = voices[index % voices.length]
  const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}/with-timestamps`, {
    method: 'POST',
    headers: { 'xi-api-key': key, 'content-type': 'application/json' },
    body: JSON.stringify({ text: tagged, model_id: model }),
  })
  if (!response.ok) {
    console.error(`Chapter ${index + 1} failed: ${response.status} ${await response.text()}`)
    process.exit(1)
  }
  const data = await response.json()
  // Find each sentence in the returned characters. This works whether or not
  // the alignment includes the audio tags.
  const spoken = data.alignment?.characters?.join('')
  const starts = data.alignment?.character_start_times_seconds
  let from = 0
  const cues = sentences.map((text) => {
    const at = spoken ? spoken.indexOf(text, from) : -1
    if (at < 0 || !data.audio_base64) {
      console.error(`Chapter ${index + 1}: ElevenLabs response has no audio or no timing for "${text}"`)
      process.exit(1)
    }
    from = at + text.length
    return { text, start: Number(starts[at].toFixed(2)) }
  })

  await writeFile(`${base}.mp3`, Buffer.from(data.audio_base64, 'base64'))
  await writeFile(`${base}.json`, JSON.stringify({ sentences: cues }, null, 2))
  console.log(`Chapter ${index + 1} done`)
}
