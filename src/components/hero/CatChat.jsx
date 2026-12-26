import { useEffect, useRef, useState } from 'react'

// Backup answers, used only if the AI can't be reached.
const stories = [
  [/rose|pink/i, 'Rosaria is the pink planet. Long ago its sky was grey, until one seed bloomed. Now every cherry blossom on these islands remembers that first petal.'],
  [/lumen|violet|purple|big|middle/i, 'Lumen, the great violet planet, is the night-keeper. Its ring is a road of lost ideas, circling until someone brave enough builds them.'],
  [/amber|peach|gold|orange/i, 'Amber is the small golden world. A tinkerer lived there who failed a hundred times, and kept every failure as a lantern. That is why it glows.'],
  [/planet|sky|story/i, 'Three planets watch over us: Rosaria, Lumen and Amber. Which story would you like?'],
  [/project|formai/i, 'On Projects Island, Mannat turns ideas into things that work. Ask the pink arch about FormAI!'],
  [/skill/i, 'Under the glass dome live her tools: C++, Python, SQL, Flask, React and more.'],
  [/about|mannat|who/i, 'Mannat is a Computer Engineering student in Pune who likes building things. About Me Island knows more.'],
  [/contact|hire|email/i, 'Fly to Contact Island, where the heart glows. She would love to hear from you.'],
]

const INTRO = [
  'cat',
  'Mrrp! I am Nova. Type any question and press Enter. Try “Tell me a story about Lumen” or “What has Mannat built?” Type “clear” to start over, or press Esc to close me.',
]

export default function CatChat() {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [log, setLog] = useState([INTRO])
  const [busy, setBusy] = useState(false)
  const chat = useRef(0) // changes on clear, so late replies are ignored
  const end = useRef(null)

  useEffect(() => {
    const show = () => !document.querySelector('.start') && setOpen(true)
    window.addEventListener('cat', show)
    return () => window.removeEventListener('cat', show)
  }, [])
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' })
  }, [log, open, busy])

  const send = async (e) => {
    e.preventDefault()
    const question = text.trim()
    if (!question) return
    setText('')
    if (question.toLowerCase() === 'clear') {
      chat.current++
      setBusy(false)
      return setLog([INTRO])
    }
    if (busy) return setText(question)

    const id = chat.current
    const history = [...log.slice(1), ['you', question]]
    setLog([INTRO, ...history])
    setBusy(true)
    let reply
    try {
      const response = await fetch('/api/nova', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          messages: history.map(([who, content]) => ({ role: who === 'you' ? 'user' : 'assistant', content })),
        }),
      })
      if (!response.ok) throw new Error()
      reply = (await response.json()).reply
    } catch {
      const found = stories.find(([words]) => words.test(question))
      reply = `(My AI brain is offline.) ${found ? found[1] : 'Ask me about planets, projects or skills.'}`
    }
    if (id !== chat.current) return
    setBusy(false)
    setLog((old) => [...old, ['cat', reply]])
  }

  if (!open)
    return <button className="pill catbutton" onClick={() => setOpen(true)}>🐱 Talk to Nova</button>

  return (
    <div className="card chat" role="dialog" aria-label="Chat with Nova the cat" onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
      <button className="pill close" onClick={() => setOpen(false)}>Close</button>
      <strong>🐱 Nova</strong>
      <div className="log" aria-live="polite">
        {log.map(([who, line], i) => <p key={i} className={who}>{line}</p>)}
        {busy && <p>Nova is thinking…</p>}
        <span ref={end} />
      </div>
      <form onSubmit={send}>
        <input autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask me anything…" maxLength={600} aria-label="Message Nova" />
        <button className="pill">Send</button>
      </form>
    </div>
  )
}
