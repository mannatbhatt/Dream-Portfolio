const saved = () => {
  try {
    return JSON.parse(localStorage.getItem('world-settings'))
  } catch {
    return null
  }
}
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

export const settings = { theme: 'auto', motion: reduced ? 0 : 1, volume: 0.8, drag: 1, ...saved() }
export const explored = new Set()

export function saveSettings(change) {
  Object.assign(settings, change)
  try {
    localStorage.setItem('world-settings', JSON.stringify(settings))
  } catch {
    /* storage blocked: settings last for this visit only */
  }
}

export function isNight() {
  const hour = new Date().getHours()
  return settings.theme === 'auto' ? hour < 6 || hour >= 18 : settings.theme === 'dark'
}
