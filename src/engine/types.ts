export interface Adjustments {
  exposure: number // -100..100
  brightness: number // -100..100
  contrast: number // -100..100
  highlights: number // -100..100
  shadows: number // -100..100
  whites: number // -100..100
  blacks: number // -100..100
  saturation: number // -100..100
  vibrance: number // -100..100
  temperature: number // -100..100 (cool -> warm)
  tint: number // -100..100 (green -> magenta)
  hue: number // -180..180
  gamma: number // -100..100
  clarity: number // -100..100
  sharpness: number // 0..100
  vignette: number // -100..100
  grain: number // 0..100
}

export const DEFAULT_ADJUSTMENTS: Adjustments = {
  exposure: 0,
  brightness: 0,
  contrast: 0,
  highlights: 0,
  shadows: 0,
  whites: 0,
  blacks: 0,
  saturation: 0,
  vibrance: 0,
  temperature: 0,
  tint: 0,
  hue: 0,
  gamma: 0,
  clarity: 0,
  sharpness: 0,
  vignette: 0,
  grain: 0,
}

export interface Geometry {
  rotate: number // degrees, multiples of 90
  flipH: boolean
  flipV: boolean
}

export const DEFAULT_GEOMETRY: Geometry = {
  rotate: 0,
  flipH: false,
  flipV: false,
}
