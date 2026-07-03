// Downloads the Real-ESRGAN ONNX model into public/models/ at build/dev time.
// The binary is gitignored (kept out of the repo) but bundled into the deploy.
import { createWriteStream, existsSync, mkdirSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { pipeline } from 'node:stream/promises'
import { Readable } from 'node:stream'

const __dirname = dirname(fileURLToPath(import.meta.url))
const OUT = resolve(__dirname, '../public/models/realesr-general-x4v3.onnx')
const URL =
  'https://huggingface.co/Samo629/real-esrgan-onnx/resolve/main/realesr-general-x4v3.onnx'
const MIN_BYTES = 1_000_000 // sanity floor (model is ~4.6MB)

if (existsSync(OUT)) {
  console.log('[fetch-model] model already present, skipping')
  process.exit(0)
}

mkdirSync(dirname(OUT), { recursive: true })
console.log('[fetch-model] downloading Real-ESRGAN model…')

try {
  const res = await fetch(URL)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  await pipeline(Readable.fromWeb(res.body), createWriteStream(OUT))
  const { size } = await import('node:fs').then((fs) => fs.promises.stat(OUT))
  if (size < MIN_BYTES) throw new Error(`file too small (${size} bytes)`)
  console.log(`[fetch-model] saved ${(size / 1e6).toFixed(1)} MB -> ${OUT}`)
} catch (e) {
  await rm(OUT, { force: true })
  console.error('[fetch-model] FAILED:', e.message)
  console.error('[fetch-model] The AI Enhance feature needs this file. Re-run `npm run fetch:model`.')
  // Do not hard-fail the build — the app degrades gracefully without the model.
  process.exit(0)
}
