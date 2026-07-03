import { ThemeMode } from './theme'

export interface UrlConfig {
  /** Hide all Lumen branding (logo + name) for embedding in another product. */
  whitelabel: boolean
  /** Optional custom brand name shown in place of "Lumen". */
  brand: string | null
  /** Force a theme mode from the host app. */
  themeMode: ThemeMode | null
  /** Force an accent colour (hex) to match the host app. */
  accent: string | null
}

function truthy(v: string | null): boolean {
  return v != null && (v === '' || /^(1|true|yes|on)$/i.test(v))
}

/** Accepts `#rrggbb`, `rrggbb`, `#rgb`, `rgb`; returns a normalised `#rrggbb` or null. */
export function normalizeHex(v: string | null): string | null {
  if (!v) return null
  let h = v.trim().replace(/^#/, '')
  if (/^[0-9a-fA-F]{3}$/.test(h)) h = h.split('').map((c) => c + c).join('')
  return /^[0-9a-fA-F]{6}$/.test(h) ? '#' + h.toLowerCase() : null
}

export function getUrlConfig(): UrlConfig {
  const p = new URLSearchParams(window.location.search)
  const theme = p.get('theme')
  const brand = p.get('brand')?.trim() || null
  return {
    whitelabel: truthy(p.get('whitelabel') ?? p.get('wl')),
    brand,
    themeMode: theme === 'dark' || theme === 'light' ? theme : null,
    accent: normalizeHex(p.get('accent')),
  }
}
