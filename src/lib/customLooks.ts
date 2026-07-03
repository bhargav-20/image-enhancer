import { Adjustments } from '@/engine/types'

export interface SavedLook {
  id: string
  name: string
  adj: Adjustments
  createdAt: number
}

const KEY = 'lumen.looks'

export function loadLooks(): SavedLook[] {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw)
  } catch {
    /* ignore */
  }
  return []
}

export function persistLooks(looks: SavedLook[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(looks))
  } catch {
    /* ignore */
  }
}

export function newLookId(): string {
  try {
    return crypto.randomUUID()
  } catch {
    return 'look-' + Date.now().toString(36) + Math.floor(performance.now()).toString(36)
  }
}
