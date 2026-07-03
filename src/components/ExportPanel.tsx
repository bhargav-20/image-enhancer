import { useState } from 'react'
import { Download, Copy, Check, Send } from 'lucide-react'
import { useEditor } from '@/store/editorStore'
import { isEmbedded, postToHost, blobToDataURL } from '@/lib/embedBridge'

type Fmt = 'image/png' | 'image/jpeg' | 'image/webp'

const FORMATS: { id: Fmt; label: string; ext: string }[] = [
  { id: 'image/png', label: 'PNG', ext: 'png' },
  { id: 'image/jpeg', label: 'JPEG', ext: 'jpg' },
  { id: 'image/webp', label: 'WebP', ext: 'webp' },
]

const SIZES: { label: string; value: number | null }[] = [
  { label: 'Full', value: null },
  { label: '2048', value: 2048 },
  { label: '1600', value: 1600 },
  { label: '1024', value: 1024 },
]

export function ExportPanel() {
  const renderer = useEditor((s) => s.renderer)
  const adjustments = useEditor((s) => s.adjustments)
  const imageName = useEditor((s) => s.imageName)
  const dims = useEditor((s) => s.dims)

  const [fmt, setFmt] = useState<Fmt>('image/jpeg')
  const [quality, setQuality] = useState(92)
  const [maxDim, setMaxDim] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)

  const lossy = fmt !== 'image/png'
  const baseName = imageName.replace(/\.[^.]+$/, '') || 'lumen'
  const ext = FORMATS.find((f) => f.id === fmt)!.ext

  const doExport = async (): Promise<Blob | null> => {
    if (!renderer) return null
    return renderer.export(adjustments, fmt, quality / 100, maxDim)
  }

  const download = async () => {
    setBusy(true)
    try {
      const blob = await doExport()
      if (!blob) return
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${baseName}-edited.${ext}`
      a.click()
      URL.revokeObjectURL(url)
    } finally {
      setBusy(false)
    }
  }

  const copy = async () => {
    setBusy(true)
    try {
      const blob = await doExport()
      if (!blob) return
      // Clipboard image write only reliably supports PNG
      const png = fmt === 'image/png' ? blob : await renderer!.export(adjustments, 'image/png', 1, maxDim)
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })])
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      /* clipboard may be blocked */
    } finally {
      setBusy(false)
    }
  }

  const embedded = isEmbedded()
  const [sent, setSent] = useState(false)
  const sendToHost = async () => {
    setBusy(true)
    try {
      const blob = await doExport()
      if (!blob) return
      const dataUrl = await blobToDataURL(blob)
      postToHost({ type: 'export', format: fmt, name: `${baseName}-edited.${ext}`, dataUrl })
      setSent(true)
      setTimeout(() => setSent(false), 1600)
    } finally {
      setBusy(false)
    }
  }

  const outW = maxDim && Math.max(dims.w, dims.h) > maxDim ? Math.round(dims.w * (maxDim / Math.max(dims.w, dims.h))) : dims.w
  const outH = maxDim && Math.max(dims.w, dims.h) > maxDim ? Math.round(dims.h * (maxDim / Math.max(dims.w, dims.h))) : dims.h

  return (
    <div className="flex flex-col gap-4">
      <div>
        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted">
          Format
        </label>
        <div className="grid grid-cols-3 gap-2">
          {FORMATS.map((f) => (
            <button
              key={f.id}
              onClick={() => setFmt(f.id)}
              className={`rounded-lg border py-2 text-xs font-medium transition ${
                fmt === f.id ? 'border-accent bg-accent/10 text-accent' : 'border-border hover:border-muted'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {lossy && (
        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="font-semibold uppercase tracking-wide text-muted">Quality</span>
            <span className="tabular-nums text-text">{quality}%</span>
          </div>
          <input
            type="range"
            min={40}
            max={100}
            value={quality}
            onChange={(e) => setQuality(Number(e.target.value))}
          />
        </div>
      )}

      <div>
        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted">
          Max size (long edge)
        </label>
        <div className="grid grid-cols-4 gap-2">
          {SIZES.map((s) => (
            <button
              key={s.label}
              onClick={() => setMaxDim(s.value)}
              className={`rounded-lg border py-2 text-xs font-medium transition ${
                maxDim === s.value ? 'border-accent bg-accent/10 text-accent' : 'border-border hover:border-muted'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-lg border border-border bg-surface-2/40 px-3 py-2 text-xs text-muted">
        Exports at{' '}
        <span className="font-medium text-text">
          {outW} × {outH}px
        </span>
      </div>

      <div className="flex flex-col gap-2">
        {embedded && (
          <button
            onClick={sendToHost}
            disabled={busy}
            className="flex items-center justify-center gap-2 rounded-lg bg-accent py-2.5 text-sm font-semibold text-accent-fg transition hover:opacity-90 disabled:opacity-50"
          >
            {sent ? <Check size={16} /> : <Send size={16} />}
            {sent ? 'Sent to app' : 'Use image'}
          </button>
        )}
        <button
          onClick={download}
          disabled={busy}
          className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition hover:opacity-90 disabled:opacity-50 ${
            embedded
              ? 'border border-border text-text hover:border-muted'
              : 'bg-accent text-accent-fg'
          }`}
        >
          <Download size={16} /> {busy ? 'Rendering…' : 'Download'}
        </button>
        <button
          onClick={copy}
          disabled={busy}
          className="flex items-center justify-center gap-2 rounded-lg border border-border py-2 text-sm font-medium hover:border-muted disabled:opacity-50"
        >
          {copied ? <Check size={16} /> : <Copy size={16} />}
          {copied ? 'Copied' : 'Copy to clipboard'}
        </button>
      </div>
    </div>
  )
}
