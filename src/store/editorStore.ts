import { create } from 'zustand'
import { Adjustments, DEFAULT_ADJUSTMENTS, DEFAULT_GEOMETRY, Geometry } from '@/engine/types'
import { Renderer, ChannelStats } from '@/engine/renderer'
import { LoadedImage } from '@/lib/imageLoad'
import { computeAuto, getScene } from '@/lib/scenes'
import { Preset } from '@/lib/presets'
import { ThemeState, applyTheme, loadTheme, saveTheme, DEFAULT_THEME } from '@/lib/theme'
import { SavedLook, loadLooks, persistLooks, newLookId } from '@/lib/customLooks'
import { getUrlConfig } from '@/lib/urlConfig'
import { upscaleImage, cancelUpscale, upscaleModelUrl, capImageData } from '@/lib/upscale'

interface Snapshot {
  adjustments: Adjustments
  geometry: Geometry
  sceneId: string | null
}

export type Panel = 'adjust' | 'presets' | 'scene' | 'ai' | 'crop' | 'export' | 'theme'

export interface UpscaleState {
  status: 'idle' | 'processing' | 'done' | 'error'
  progress: number
  error: string | null
  scale: number
}

interface EditorState {
  // engine
  renderer: Renderer | null
  hasImage: boolean
  imageName: string
  thumbUrl: string
  dims: { w: number; h: number }

  // edit state
  adjustments: Adjustments
  geometry: Geometry
  sceneId: string | null
  histogram: ChannelStats | null

  // saved looks
  customLooks: SavedLook[]
  /** in-memory previews of each look rendered on the CURRENT image, keyed by look id */
  lookThumbs: Record<string, string>

  // history
  past: Snapshot[]
  future: Snapshot[]

  // ui
  panel: Panel
  showOriginal: boolean
  compareMode: 'off' | 'slider'
  comparePos: number // 0..1 divider position
  loading: boolean
  error: string | null
  theme: ThemeState
  whitelabel: boolean
  brand: string
  upscale: UpscaleState

  // actions
  initRenderer: (canvas: HTMLCanvasElement) => void
  loadImage: (img: LoadedImage) => void
  setLoading: (v: boolean) => void
  setError: (msg: string | null) => void

  beginEdit: () => void // snapshot before a continuous edit
  setAdjustment: (key: keyof Adjustments, value: number) => void
  setAdjustments: (partial: Partial<Adjustments>, commit?: boolean) => void
  applyPreset: (preset: Preset) => void
  applyScene: (id: string) => void
  saveLook: (name: string) => void
  applyLook: (id: string) => void
  deleteLook: (id: string) => void
  regenerateLookThumbs: () => void
  aiUpscale: (scale: number) => Promise<void>
  cancelUpscale: () => void
  autoEnhance: () => void
  resetAll: () => void

  rotate: (dir: 1 | -1) => void
  flip: (axis: 'h' | 'v') => void

  undo: () => void
  redo: () => void

  setPanel: (p: Panel) => void
  setShowOriginal: (v: boolean) => void
  setCompareMode: (m: 'off' | 'slider') => void
  toggleCompare: () => void
  setComparePos: (p: number) => void
  setTheme: (t: Partial<ThemeState>) => void
  render: () => void
}

let rafId = 0
let histTimer = 0

/** Small downscaled dataURL of the source, used for preset/scene preview chips. */
function makeThumb(el: HTMLImageElement): string {
  try {
    const iw = el.naturalWidth || el.width
    const ih = el.naturalHeight || el.height
    const s = Math.min(1, 200 / Math.max(iw, ih))
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(iw * s))
    c.height = Math.max(1, Math.round(ih * s))
    c.getContext('2d')!.drawImage(el, 0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg', 0.7)
  } catch {
    return ''
  }
}

function snapshot(s: EditorState): Snapshot {
  return {
    adjustments: { ...s.adjustments },
    geometry: { ...s.geometry },
    sceneId: s.sceneId,
  }
}

export const useEditor = create<EditorState>((set, get) => {
  // Coalesced render loop
  const scheduleRender = () => {
    if (rafId) return
    rafId = requestAnimationFrame(() => {
      rafId = 0
      const s = get()
      if (!s.renderer || !s.hasImage) return
      if (s.showOriginal) s.renderer.render(s.adjustments, true)
      else if (s.compareMode === 'slider') s.renderer.renderCompare(s.adjustments, s.comparePos)
      else s.renderer.render(s.adjustments, false)
      // Debounced histogram update (avoids per-frame GPU readback stalls)
      if (histTimer) clearTimeout(histTimer)
      histTimer = window.setTimeout(() => {
        const st = get()
        if (st.renderer && st.hasImage && !st.showOriginal) {
          set({ histogram: st.renderer.getHistogram(st.adjustments) })
        }
      }, 90)
    })
  }

  return {
    renderer: null,
    hasImage: false,
    imageName: '',
    thumbUrl: '',
    dims: { w: 0, h: 0 },
    adjustments: { ...DEFAULT_ADJUSTMENTS },
    geometry: { ...DEFAULT_GEOMETRY },
    sceneId: null,
    histogram: null,
    customLooks: loadLooks(),
    lookThumbs: {},
    past: [],
    future: [],
    panel: 'adjust',
    showOriginal: false,
    compareMode: 'off',
    comparePos: 0.5,
    loading: false,
    error: null,
    theme: DEFAULT_THEME,
    whitelabel: false,
    brand: 'Lumen',
    upscale: { status: 'idle', progress: 0, error: null, scale: 2 },

    initRenderer: (canvas) => {
      if (get().renderer) return
      // URL overrides let a host app control branding + theme for embedding.
      const cfg = getUrlConfig()
      const stored = loadTheme()
      const theme: ThemeState = {
        mode: cfg.themeMode ?? stored.mode,
        accent: cfg.accent ?? stored.accent,
      }
      applyTheme(theme)
      const brand = cfg.brand ?? 'Lumen'
      document.title = cfg.whitelabel && !cfg.brand ? 'Image Editor' : `${brand} — Image Editor`
      const branding = { whitelabel: cfg.whitelabel, brand }
      try {
        const renderer = new Renderer(canvas)
        set({ renderer, theme, ...branding })
      } catch (e) {
        set({ error: (e as Error).message, theme, ...branding })
      }
    },

    loadImage: (img) => {
      const { renderer } = get()
      if (!renderer) return
      const geometry = { ...DEFAULT_GEOMETRY }
      const adjustments = { ...DEFAULT_ADJUSTMENTS }
      renderer.setImage(img.el, geometry)
      set({
        hasImage: true,
        imageName: img.name,
        thumbUrl: makeThumb(img.el),
        dims: { w: renderer.width, h: renderer.height },
        adjustments,
        geometry,
        sceneId: null,
        past: [],
        future: [],
        showOriginal: false,
        compareMode: 'off',
        comparePos: 0.5,
        error: null,
        loading: false,
      })
      renderer.render(adjustments, false)
      set({ histogram: renderer.getHistogram(adjustments) })
      get().regenerateLookThumbs()
    },

    setLoading: (v) => set({ loading: v }),
    setError: (msg) => set({ error: msg, loading: false }),

    beginEdit: () => {
      const s = get()
      set({ past: [...s.past.slice(-49), snapshot(s)], future: [] })
    },

    setAdjustment: (key, value) => {
      set((s) => ({ adjustments: { ...s.adjustments, [key]: value } }))
      scheduleRender()
    },

    setAdjustments: (partial, commit = true) => {
      if (commit) get().beginEdit()
      set((s) => ({ adjustments: { ...s.adjustments, ...partial } }))
      scheduleRender()
    },

    applyPreset: (preset) => {
      get().beginEdit()
      set({ adjustments: { ...DEFAULT_ADJUSTMENTS, ...preset.adj } })
      scheduleRender()
    },

    applyScene: (id) => {
      const { renderer } = get()
      if (!renderer) return
      get().beginEdit()
      const stats = renderer.getSourceStats()
      const profile = getScene(id)
      const adjustments = stats ? computeAuto(stats, profile) : { ...DEFAULT_ADJUSTMENTS }
      set({ adjustments, sceneId: id })
      scheduleRender()
    },

    autoEnhance: () => get().applyScene(get().sceneId ?? 'auto'),

    saveLook: (name) => {
      const look: SavedLook = {
        id: newLookId(),
        name: name.trim() || `Look ${get().customLooks.length + 1}`,
        adj: { ...get().adjustments },
        createdAt: Date.now(),
      }
      const customLooks = [look, ...get().customLooks].slice(0, 50)
      persistLooks(customLooks)
      set({ customLooks })
      get().regenerateLookThumbs()
    },

    applyLook: (id) => {
      const look = get().customLooks.find((l) => l.id === id)
      if (!look) return
      get().beginEdit()
      set({ adjustments: { ...DEFAULT_ADJUSTMENTS, ...look.adj }, sceneId: null })
      scheduleRender()
    },

    deleteLook: (id) => {
      const customLooks = get().customLooks.filter((l) => l.id !== id)
      const lookThumbs = { ...get().lookThumbs }
      delete lookThumbs[id]
      persistLooks(customLooks)
      set({ customLooks, lookThumbs })
    },

    // Render every saved look on the CURRENT image so previews always match the
    // photo you're editing (and reflect every adjustment, not a CSS approximation).
    regenerateLookThumbs: () => {
      const { renderer, hasImage, customLooks } = get()
      if (!renderer || !hasImage) {
        set({ lookThumbs: {} })
        return
      }
      const lookThumbs: Record<string, string> = {}
      for (const l of customLooks) lookThumbs[l.id] = renderer.makeLookThumb(l.adj)
      set({ lookThumbs })
      scheduleRender() // restore the current view (makeLookThumb drew to the canvas)
    },

    aiUpscale: async (scale) => {
      const { renderer } = get()
      if (!renderer || !renderer.hasImage()) return
      const src = renderer.getSourceImageData()
      if (!src) return
      set({ upscale: { status: 'processing', progress: 0, error: null, scale } })
      try {
        // Keep the result within the 4096px working-texture cap.
        const input = capImageData(src, Math.floor(4096 / scale))
        const result = await upscaleImage(input, scale, upscaleModelUrl(), (p) =>
          set({ upscale: { ...get().upscale, progress: p } }),
        )
        const pixels = new Uint8ClampedArray(result.data)
        const bitmap = await createImageBitmap(new ImageData(pixels, result.width, result.height))
        const geometry = { ...DEFAULT_GEOMETRY }
        renderer.setImage(bitmap, geometry)
        set({
          geometry,
          dims: { w: renderer.width, h: renderer.height },
          past: [],
          future: [],
          upscale: { status: 'done', progress: 1, error: null, scale },
        })
        renderer.render(get().adjustments, false)
        set({ histogram: renderer.getHistogram(get().adjustments) })
        get().regenerateLookThumbs()
      } catch (e) {
        const msg = (e as Error)?.message || String(e)
        set({
          upscale: {
            status: msg === 'cancelled' ? 'idle' : 'error',
            progress: 0,
            error: msg === 'cancelled' ? null : msg,
            scale,
          },
        })
      }
    },

    cancelUpscale: () => {
      cancelUpscale()
      set({ upscale: { ...get().upscale, status: 'idle', progress: 0 } })
    },

    resetAll: () => {
      get().beginEdit()
      set({ adjustments: { ...DEFAULT_ADJUSTMENTS }, sceneId: null })
      scheduleRender()
    },

    rotate: (dir) => {
      const { renderer } = get()
      if (!renderer) return
      get().beginEdit()
      const geometry = { ...get().geometry, rotate: (get().geometry.rotate + dir * 90 + 360) % 360 }
      renderer.applyGeometry(geometry)
      set({ geometry, dims: { w: renderer.width, h: renderer.height } })
      scheduleRender()
    },

    flip: (axis) => {
      const { renderer } = get()
      if (!renderer) return
      get().beginEdit()
      const geometry = {
        ...get().geometry,
        flipH: axis === 'h' ? !get().geometry.flipH : get().geometry.flipH,
        flipV: axis === 'v' ? !get().geometry.flipV : get().geometry.flipV,
      }
      renderer.applyGeometry(geometry)
      set({ geometry })
      scheduleRender()
    },

    undo: () => {
      const s = get()
      if (!s.past.length || !s.renderer) return
      const prev = s.past[s.past.length - 1]
      set({
        past: s.past.slice(0, -1),
        future: [snapshot(s), ...s.future].slice(0, 50),
        adjustments: { ...prev.adjustments },
        geometry: { ...prev.geometry },
        sceneId: prev.sceneId,
      })
      s.renderer.applyGeometry(prev.geometry)
      set({ dims: { w: s.renderer.width, h: s.renderer.height } })
      scheduleRender()
    },

    redo: () => {
      const s = get()
      if (!s.future.length || !s.renderer) return
      const next = s.future[0]
      set({
        future: s.future.slice(1),
        past: [...s.past, snapshot(s)].slice(-50),
        adjustments: { ...next.adjustments },
        geometry: { ...next.geometry },
        sceneId: next.sceneId,
      })
      s.renderer.applyGeometry(next.geometry)
      set({ dims: { w: s.renderer.width, h: s.renderer.height } })
      scheduleRender()
    },

    setPanel: (p) => set({ panel: p }),
    setShowOriginal: (v) => {
      set({ showOriginal: v })
      scheduleRender()
    },
    setCompareMode: (m) => {
      set({ compareMode: m })
      scheduleRender()
    },
    toggleCompare: () => {
      set({ compareMode: get().compareMode === 'slider' ? 'off' : 'slider' })
      scheduleRender()
    },
    setComparePos: (p) => {
      set({ comparePos: Math.max(0, Math.min(1, p)) })
      scheduleRender()
    },

    setTheme: (t) => {
      const theme = { ...get().theme, ...t }
      applyTheme(theme)
      saveTheme(theme)
      set({ theme })
    },

    render: () => scheduleRender(),
  }
})
