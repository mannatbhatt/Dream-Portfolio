import { useState } from 'react'
import { saveSettings, settings } from './settings.js'
import { setVolume } from './sounds.js'

export default function Settings() {
  const [open, setOpen] = useState(false)
  const [values, setValues] = useState({ ...settings })

  const change = (key, value) => {
    saveSettings({ [key]: value })
    setValues({ ...settings })
    if (key === 'volume') setVolume(value)
  }

  return (
    <div className="settings">
      <button className="pill" aria-expanded={open} onClick={() => setOpen(!open)}>⚙ Settings</button>
      {open && (
        <div className="card drawer">
          <label>
            Theme
            <select value={values.theme} onChange={(e) => change('theme', e.target.value)}>
              <option value="auto">Auto</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </label>
          <label>
            Animation
            <select value={values.motion} onChange={(e) => change('motion', Number(e.target.value))}>
              <option value={1}>Full</option>
              <option value={0.4}>Calm</option>
              <option value={0}>Off</option>
            </select>
          </label>
          <label>
            Drag speed
            <input type="range" min="0.2" max="2" step="0.1" value={values.drag}
              onChange={(e) => change('drag', Number(e.target.value))} />
          </label>
          <label>
            Sound
            <input type="range" min="0" max="1" step="0.1" value={values.volume}
              onChange={(e) => change('volume', Number(e.target.value))} />
          </label>
        </div>
      )}
    </div>
  )
}
