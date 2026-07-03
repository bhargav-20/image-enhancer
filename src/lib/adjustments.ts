import { Adjustments } from '@/engine/types'

export interface AdjustmentDef {
  key: keyof Adjustments
  label: string
  min: number
  max: number
  /** value that represents "no change" (slider center or origin) */
  neutral: number
}

export interface AdjustmentGroup {
  id: string
  label: string
  items: AdjustmentDef[]
}

export const ADJUSTMENT_GROUPS: AdjustmentGroup[] = [
  {
    id: 'light',
    label: 'Light',
    items: [
      { key: 'exposure', label: 'Exposure', min: -100, max: 100, neutral: 0 },
      { key: 'brightness', label: 'Brightness', min: -100, max: 100, neutral: 0 },
      { key: 'contrast', label: 'Contrast', min: -100, max: 100, neutral: 0 },
      { key: 'highlights', label: 'Highlights', min: -100, max: 100, neutral: 0 },
      { key: 'shadows', label: 'Shadows', min: -100, max: 100, neutral: 0 },
      { key: 'whites', label: 'Whites', min: -100, max: 100, neutral: 0 },
      { key: 'blacks', label: 'Blacks', min: -100, max: 100, neutral: 0 },
      { key: 'gamma', label: 'Gamma', min: -100, max: 100, neutral: 0 },
    ],
  },
  {
    id: 'color',
    label: 'Color',
    items: [
      { key: 'temperature', label: 'Temperature', min: -100, max: 100, neutral: 0 },
      { key: 'tint', label: 'Tint', min: -100, max: 100, neutral: 0 },
      { key: 'vibrance', label: 'Vibrance', min: -100, max: 100, neutral: 0 },
      { key: 'saturation', label: 'Saturation', min: -100, max: 100, neutral: 0 },
      { key: 'hue', label: 'Hue', min: -180, max: 180, neutral: 0 },
    ],
  },
  {
    id: 'detail',
    label: 'Detail & Effects',
    items: [
      { key: 'clarity', label: 'Clarity', min: -100, max: 100, neutral: 0 },
      { key: 'sharpness', label: 'Sharpness', min: 0, max: 100, neutral: 0 },
      { key: 'vignette', label: 'Vignette', min: -100, max: 100, neutral: 0 },
      { key: 'grain', label: 'Grain', min: 0, max: 100, neutral: 0 },
    ],
  },
]
