/// <reference lib="webworker" />
import * as ort from 'onnxruntime-web'

// Load the ORT wasm binaries from a CDN (avoids bundling / path issues).
ort.env.wasm.wasmPaths = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/'
ort.env.wasm.numThreads = 1

const TILE = 128 // input tile size (px)
const OVERLAP = 8 // context padding to avoid seams
const MODEL_SCALE = 4 // realesr-general-x4v3 upscales 4x

let session: ort.InferenceSession | null = null
let sessionUrl = ''
let cancelled = false

async function getSession(url: string) {
  if (session && sessionUrl === url) return session
  const buf = await (await fetch(url)).arrayBuffer()
  try {
    session = await ort.InferenceSession.create(buf, { executionProviders: ['webgpu', 'wasm'] })
  } catch {
    session = await ort.InferenceSession.create(buf, { executionProviders: ['wasm'] })
  }
  sessionUrl = url
  return session
}

interface RunMsg {
  type: 'run'
  id: number
  data: Uint8ClampedArray
  width: number
  height: number
  scale: number // final scale: 2 or 4
  modelUrl: string
}

async function run(m: RunMsg) {
  const { width: IW, height: IH, scale, data } = m
  const s = scale
  const outW = IW * s
  const outH = IH * s
  const out = new Uint8ClampedArray(outW * outH * 4)
  const f = MODEL_SCALE / s // downsample factor from model output (2 for 2x, 1 for 4x)

  const sess = await getSession(m.modelUrl)
  const inName = sess.inputNames[0]
  const outName = sess.outputNames[0]

  const cols = Math.ceil(IW / TILE)
  const rows = Math.ceil(IH / TILE)
  const total = cols * rows
  let done = 0

  for (let ty = 0; ty < rows; ty++) {
    for (let tx = 0; tx < cols; tx++) {
      if (cancelled) throw new Error('cancelled')

      const x0 = tx * TILE
      const y0 = ty * TILE
      const cw = Math.min(TILE, IW - x0)
      const ch = Math.min(TILE, IH - y0)

      // padded input region (clamped to image bounds)
      const ix0 = Math.max(0, x0 - OVERLAP)
      const iy0 = Math.max(0, y0 - OVERLAP)
      const ix1 = Math.min(IW, x0 + cw + OVERLAP)
      const iy1 = Math.min(IH, y0 + ch + OVERLAP)
      const iw = ix1 - ix0
      const ih = iy1 - iy0

      // pack RGB into planar NCHW float32 (0..1)
      const inp = new Float32Array(3 * iw * ih)
      const plane = iw * ih
      for (let yy = 0; yy < ih; yy++) {
        for (let xx = 0; xx < iw; xx++) {
          const si = ((iy0 + yy) * IW + (ix0 + xx)) * 4
          const di = yy * iw + xx
          inp[di] = data[si] / 255
          inp[plane + di] = data[si + 1] / 255
          inp[2 * plane + di] = data[si + 2] / 255
        }
      }

      const tensor = new ort.Tensor('float32', inp, [1, 3, ih, iw])
      const res = await sess.run({ [inName]: tensor })
      const o = res[outName].data as Float32Array
      const ow = iw * MODEL_SCALE
      const oh = ih * MODEL_SCALE
      const oplane = ow * oh

      // core offset (input px) of this tile within the padded region
      const coreDx = x0 - ix0
      const coreDy = y0 - iy0

      for (let cy = 0; cy < ch * s; cy++) {
        for (let cx = 0; cx < cw * s; cx++) {
          const sx4 = coreDx * MODEL_SCALE + cx * f
          const sy4 = coreDy * MODEL_SCALE + cy * f
          let r = 0
          let g = 0
          let b = 0
          for (let by = 0; by < f; by++) {
            const oy = Math.min(oh - 1, sy4 + by)
            for (let bx = 0; bx < f; bx++) {
              const ox = Math.min(ow - 1, sx4 + bx)
              const oi = oy * ow + ox
              r += o[oi]
              g += o[oplane + oi]
              b += o[2 * oplane + oi]
            }
          }
          const n = f * f
          const outX = x0 * s + cx
          const outY = y0 * s + cy
          const oidx = (outY * outW + outX) * 4
          out[oidx] = (r / n) * 255
          out[oidx + 1] = (g / n) * 255
          out[oidx + 2] = (b / n) * 255
          out[oidx + 3] = 255
        }
      }

      done++
      self.postMessage({ type: 'progress', id: m.id, value: done / total })
    }
  }

  return { data: out, width: outW, height: outH }
}

self.onmessage = async (e: MessageEvent) => {
  const m = e.data
  if (m.type === 'cancel') {
    cancelled = true
    return
  }
  if (m.type !== 'run') return
  cancelled = false
  try {
    const result = await run(m as RunMsg)
    self.postMessage({ type: 'done', id: m.id, result }, [result.data.buffer])
  } catch (err) {
    self.postMessage({ type: 'error', id: m.id, message: (err as Error)?.message || String(err) })
  }
}
