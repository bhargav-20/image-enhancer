import { Adjustments, DEFAULT_ADJUSTMENTS } from '@/engine/types'
import { ChannelStats } from '@/engine/renderer'

export interface SceneProfile {
  id: string
  name: string
  emoji: string
  description: string
  /** target average luminance 0..255 the auto exposure aims for */
  targetMean: number
  /** 0..1 strength of gray-world auto white balance */
  wbStrength: number
  /** multiplier applied to auto-computed contrast stretch */
  contrastScale: number
  /** flat contrast boost added regardless of histogram */
  contrastBoost: number
  /** scene-specific creative deltas layered on top of the auto baseline */
  base: Partial<Adjustments>
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

export const SCENES: SceneProfile[] = [
  {
    id: 'auto',
    name: 'Auto',
    emoji: '✨',
    description: 'General-purpose balance for any photo.',
    targetMean: 128,
    wbStrength: 0.5,
    contrastScale: 1,
    contrastBoost: 4,
    base: { vibrance: 8, sharpness: 10 },
  },
  {
    id: 'nature',
    name: 'Nature',
    emoji: '🌲',
    description: 'Lush greens, punchy foliage and crisp detail.',
    targetMean: 122,
    wbStrength: 0.3,
    contrastScale: 1,
    contrastBoost: 8,
    base: { saturation: 12, vibrance: 18, clarity: 15, sharpness: 22, temperature: 3 },
  },
  {
    id: 'beach',
    name: 'Beach',
    emoji: '🏖️',
    description: 'Clean bright whites, vivid blue sky & water.',
    targetMean: 136,
    wbStrength: 0.4,
    contrastScale: 0.8,
    contrastBoost: 8,
    base: { highlights: -14, whites: 6, vibrance: 15, temperature: -5, clarity: 8, sharpness: 14 },
  },
  {
    id: 'interior',
    name: 'Interior',
    emoji: '🛋️',
    description: 'Neutralises indoor colour casts and lifts shadows.',
    targetMean: 130,
    wbStrength: 0.9,
    contrastScale: 0.7,
    contrastBoost: 4,
    base: { shadows: 18, brightness: 6, saturation: 4, clarity: 6, sharpness: 16 },
  },
  {
    id: 'portrait',
    name: 'Portrait',
    emoji: '🙂',
    description: 'Softer skin, gentle contrast, warm tone.',
    targetMean: 132,
    wbStrength: 0.5,
    contrastScale: 0.6,
    contrastBoost: -2,
    base: { clarity: -8, vibrance: 8, saturation: 2, highlights: -6, shadows: 8, temperature: 3, sharpness: 8 },
  },
  {
    id: 'food',
    name: 'Food',
    emoji: '🍽️',
    description: 'Warm, appetising, saturated with crisp texture.',
    targetMean: 132,
    wbStrength: 0.3,
    contrastScale: 0.9,
    contrastBoost: 8,
    base: { saturation: 14, vibrance: 12, clarity: 12, sharpness: 24, temperature: 5, whites: 4 },
  },
  {
    id: 'night',
    name: 'Night',
    emoji: '🌙',
    description: 'Lifts shadows and preserves mood in low light.',
    targetMean: 104,
    wbStrength: 0.35,
    contrastScale: 0.7,
    contrastBoost: 6,
    base: { shadows: 30, blacks: 6, vibrance: 8, temperature: 4, sharpness: 6 },
  },
]

export const getScene = (id: string) => SCENES.find((s) => s.id === id) ?? SCENES[0]

/**
 * Computes an adjustment set from image statistics for a given scene profile.
 * Combines histogram-driven auto-levels + gray-world white balance with the
 * scene's creative recipe.
 */
export function computeAuto(stats: ChannelStats, profile: SceneProfile): Adjustments {
  const a: Adjustments = { ...DEFAULT_ADJUSTMENTS, ...profile.base }

  // 1. Auto exposure toward the scene's target mean luminance
  const exp = clamp(((profile.targetMean - stats.meanL) / 128) * 55, -45, 45)
  a.exposure = clamp(a.exposure + exp, -100, 100)

  // 2. Auto contrast from dynamic range (stretch flat/hazy images)
  const range = stats.p99 - stats.p1
  const stretch = range < 210 ? ((210 - range) / 210) * 34 : 0
  a.contrast = clamp(a.contrast + stretch * profile.contrastScale + profile.contrastBoost, -100, 100)

  // 3. Black / white point recovery
  if (stats.p1 > 10) a.blacks = clamp(a.blacks - Math.min((stats.p1 - 10) / 2, 22), -100, 100)
  if (stats.p99 < 245) a.whites = clamp(a.whites + Math.min((245 - stats.p99) / 2, 22), -100, 100)

  // 4. Gray-world auto white balance
  const warmth = stats.meanR - stats.meanB // >0 means image skews warm
  a.temperature = clamp(a.temperature - warmth * 0.45 * profile.wbStrength, -100, 100)
  const gray = (stats.meanR + stats.meanG + stats.meanB) / 3
  const greenExcess = stats.meanG - gray
  a.tint = clamp(a.tint + greenExcess * 0.5 * profile.wbStrength, -100, 100)

  return a
}
