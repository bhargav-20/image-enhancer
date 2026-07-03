export type ThemeMode = 'dark' | 'light'

export interface ThemeState {
  mode: ThemeMode
  accent: string // hex
}

const KEY = 'lumen.theme'

export const ACCENT_PRESETS = [
  '#7c3aed', // violet
  '#2563eb', // blue
  '#06b6d4', // cyan
  '#10b981', // emerald
  '#f59e0b', // amber
  '#ef4444', // red
  '#ec4899', // pink
  '#f97316', // orange
]

export const DEFAULT_THEME: ThemeState = { mode: 'dark', accent: '#7c3aed' }

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.replace(/(.)/g, '$1$1') : h, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** Pick black or white foreground for good contrast on the accent. */
function accentForeground(hex: string): [number, number, number] {
  const [r, g, b] = hexToRgb(hex)
  const luma = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
  return luma > 0.6 ? [17, 20, 27] : [255, 255, 255]
}

export function applyTheme(t: ThemeState) {
  const root = document.documentElement
  root.setAttribute('data-theme', t.mode)
  const [ar, ag, ab] = hexToRgb(t.accent)
  const [fr, fg, fb] = accentForeground(t.accent)
  root.style.setProperty('--accent', `${ar} ${ag} ${ab}`)
  root.style.setProperty('--accent-fg', `${fr} ${fg} ${fb}`)
}

export function loadTheme(): ThemeState {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return { ...DEFAULT_THEME, ...JSON.parse(raw) }
  } catch {
    /* ignore */
  }
  return DEFAULT_THEME
}

export function saveTheme(t: ThemeState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(t))
  } catch {
    /* ignore */
  }
}
