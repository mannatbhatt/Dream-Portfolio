// Runs on Vercel's server, so the API key never reaches the browser.
const SYSTEM = `You are Nova, a friendly chrome cat in Mannat Bhatt's portfolio game world.
Answer any question helpfully and honestly, in under 120 words, in plain text. Add a light cat touch.
When asked about the planets or islands, answer as a short story. The planets are Rosaria (pink, first cherry blossom),
Lumen (violet, keeper of unbuilt ideas) and Amber (gold, a tinkerer's lanterns).
Facts about Mannat: Computer Engineering student at Bharati Vidyapeeth College of Engineering for Women, Pune,
graduating 2029. Skills: C, C++, Python, SQL, Flask, MySQL, React, Git. Projects include FormAI and FinGuard.
Don't invent other facts about her; say you don't know and point to the Contact island.`

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end()
  const messages = (Array.isArray(req.body?.messages) ? req.body.messages : [])
    .slice(-9)
    .filter((m) => ['user', 'assistant'].includes(m?.role) && typeof m.content === 'string')
    .map((m) => ({ role: m.role, content: m.content.slice(0, 600) }))
  while (messages[0]?.role === 'assistant') messages.shift()
  if (!messages.length) return res.status(400).json({ error: 'No message' })

  const url = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent'
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY || '' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM }] },
      contents: messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
      generationConfig: { maxOutputTokens: 800 },
    }),
  })
  if (!response.ok) {
    console.error(response.status, await response.text())
    return res.status(502).json({ error: 'Nova is unavailable' })
  }
  const data = await response.json()
  const reply = (data.candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || '').join('')
  if (!reply) return res.status(502).json({ error: 'Empty reply' })
  return res.status(200).json({ reply })
}