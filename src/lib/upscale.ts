export interface UpscaleResult {
  data: Uint8ClampedArray
  width: number
  height: number
}

let worker: Worker | null = null
let reqId = 0
const pending = new Map<
  number,
  { resolve: (r: UpscaleResult) => void; reject: (e: Error) => void; onProgress?: (p: number) => void }
>()

function getWorker(): Worker {
  if (worker) return worker
  worker = new Worker(new URL('../workers/upscaleWorker.ts', import.meta.url), { type: 'module' })
  worker.onmessage = (e: MessageEvent) => {
    const m = e.data
    const p = pending.get(m.id)
    if (!p) return
    if (m.type === 'progress') p.onProgress?.(m.value)
    else if (m.type === 'done') {
      pending.delete(m.id)
      p.resolve(m.result)
    } else if (m.type === 'error') {
      pending.delete(m.id)
      p.reject(new Error(m.message))
    }
  }
  worker.onerror = (e) => {
    for (const [, p] of pending) p.reject(new Error(e.message || 'Worker error'))
    pending.clear()
  }
  return worker
}

export function isUpscaleSupported(): boolean {
  return typeof Worker !== 'undefined' && typeof WebAssembly !== 'undefined'
}

/** Resolve the model URL, respecting the app base path and a ?upscaleModel override. */
export function upscaleModelUrl(): string {
  const override = new URLSearchParams(window.location.search).get('upscaleModel')
  if (override) return override
  return `${import.meta.env.BASE_URL}models/realesr-general-x4v3.onnx`
}

/** Downscale ImageData so the long edge is <= cap (keeps output within GPU limits). */
export function capImageData(img: ImageData, cap: number): ImageData {
  const long = Math.max(img.width, img.height)
  if (long <= cap) return img
  const scale = cap / long
  const w = Math.round(img.width * scale)
  const h = Math.round(img.height * scale)
  const src = document.createElement('canvas')
  src.width = img.width
  src.height = img.height
  src.getContext('2d')!.putImageData(img, 0, 0)
  const dst = document.createElement('canvas')
  dst.width = w
  dst.height = h
  const ctx = dst.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(src, 0, 0, w, h)
  return ctx.getImageData(0, 0, w, h)
}

export function upscaleImage(
  imageData: ImageData,
  scale: number,
  modelUrl: string,
  onProgress?: (p: number) => void,
): Promise<UpscaleResult> {
  const w = getWorker()
  const id = ++reqId
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject, onProgress })
    // Transfer the pixel buffer to avoid a copy (imageData must not be reused after).
    w.postMessage(
      { type: 'run', id, scale, modelUrl, width: imageData.width, height: imageData.height, data: imageData.data },
      [imageData.data.buffer],
    )
  })
}

export function cancelUpscale() {
  worker?.postMessage({ type: 'cancel' })
}
