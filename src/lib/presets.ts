import { Adjustments } from '@/engine/types'

export interface Preset {
  id: string
  name: string
  adj: Partial<Adjustments>
}

/** Approximate a set of adjustments as a CSS filter string for lightweight preview chips. */
export function cssFilter(adj: Partial<Adjustments>): string {
  const a = adj as Adjustments
  const brightness = 1 + ((a.exposure || 0) * 0.006 + (a.brightness || 0) * 0.004)
  const contrast = 1 + (a.contrast || 0) / 120
  const saturate = Math.max(0, 1 + ((a.saturation || 0) + (a.vibrance || 0) * 0.6) / 100)
  const hue = (a.hue || 0) + (a.tint || 0) * 0.3
  const sepia = (a.temperature || 0) > 0 ? Math.min(0.6, (a.temperature || 0) / 160) : 0
  return [
    `brightness(${brightness.toFixed(3)})`,
    `contrast(${contrast.toFixed(3)})`,
    `saturate(${saturate.toFixed(3)})`,
    sepia > 0 ? `sepia(${sepia.toFixed(3)})` : '',
    hue ? `hue-rotate(${hue.toFixed(0)}deg)` : '',
  ]
    .filter(Boolean)
    .join(' ')
}

/** One-click creative looks. Applied as deltas layered on the current image. */
export const PRESETS: Preset[] = [
  { id: 'original', name: 'Original', adj: {} },
  { id: 'vivid', name: 'Vivid', adj: { saturation: 22, vibrance: 18, contrast: 14, clarity: 12 } },
  { id: 'punch', name: 'Punch', adj: { contrast: 26, clarity: 20, sharpness: 24, vibrance: 14 } },
  { id: 'mono', name: 'Mono', adj: { saturation: -100, contrast: 16, clarity: 10 } },
  { id: 'noir', name: 'Noir', adj: { saturation: -100, contrast: 34, blacks: -18, vignette: 40 } },
  { id: 'warm', name: 'Warm', adj: { temperature: 26, vibrance: 10, highlights: -8, saturation: 6 } },
  { id: 'cool', name: 'Cool', adj: { temperature: -26, tint: -6, vibrance: 12, contrast: 6 } },
  { id: 'fade', name: 'Faded', adj: { blacks: 22, contrast: -16, saturation: -14, gamma: 10 } },
  { id: 'film', name: 'Film', adj: { contrast: 10, saturation: -6, grain: 34, temperature: 8, vignette: 20 } },
  { id: 'cinema', name: 'Cinematic', adj: { contrast: 18, temperature: -8, tint: 6, shadows: 10, highlights: -14, vignette: 26 } },
  { id: 'sunset', name: 'Sunset', adj: { temperature: 34, tint: 10, saturation: 14, highlights: -10, vibrance: 12 } },
  { id: 'clarity', name: 'Crisp', adj: { clarity: 30, sharpness: 30, contrast: 8 } },
]
