import { useState } from 'react'
import { Sparkles, X, AlertCircle, Check } from 'lucide-react'
import { useEditor } from '@/store/editorStore'
import { isUpscaleSupported } from '@/lib/upscale'

export function AiEnhancePanel() {
  const hasImage = useEditor((s) => s.hasImage)
  const dims = useEditor((s) => s.dims)
  const upscale = useEditor((s) => s.upscale)
  const aiUpscale = useEditor((s) => s.aiUpscale)
  const cancelUpscale = useEditor((s) => s.cancelUpscale)
  const [scale, setScale] = useState(2)

  const supported = isUpscaleSupported()
  const processing = upscale.status === 'processing'
  const cap = Math.floor(4096 / scale)
  const inLong = Math.max(dims.w, dims.h)
  const effIn = Math.min(inLong, cap)
  const outLong = effIn * scale

  if (!supported) {
    return (
      <div className="rounded-lg border border-border bg-surface-2/40 p-4 text-sm text-muted">
        AI upscaling isn’t supported in this browser.
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-xs leading-relaxed text-muted">
        Real-ESRGAN super-resolution reconstructs detail while removing noise &amp; compression
        artefacts — running entirely on your device. Great for small or low-quality photos.
      </p>

      <div>
        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted">
          Scale
        </label>
        <div className="grid grid-cols-2 gap-2">
          {[2, 4].map((s) => (
            <button
              key={s}
              onClick={() => setScale(s)}
              disabled={processing}
              className={`rounded-lg border py-2 text-sm font-medium transition disabled:opacity-50 ${
                scale === s ? 'border-accent bg-accent/10 text-accent' : 'border-border hover:border-muted'
              }`}
            >
              {s}×
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-lg border border-border bg-surface-2/40 px-3 py-2 text-xs text-muted">
        Output:{' '}
        <span className="font-medium text-text tabular-nums">
          {Math.round(dims.w * (effIn / (inLong || 1)) * scale)} ×{' '}
          {Math.round(dims.h * (effIn / (inLong || 1)) * scale)}px
        </span>
        {inLong > cap && (
          <span className="mt-1 block text-[11px]">
            Capped to {outLong}px on the long edge for on-device limits.
          </span>
        )}
      </div>

      {processing ? (
        <div className="flex flex-col gap-2">
          <div className="h-2 overflow-hidden rounded-full bg-surface-2">
            <div
              className="h-full rounded-full bg-accent transition-[width]"
              style={{ width: `${Math.round(upscale.progress * 100)}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Enhancing… {Math.round(upscale.progress * 100)}%</span>
            <button onClick={cancelUpscale} className="flex items-center gap-1 hover:text-text">
              <X size={13} /> Cancel
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => aiUpscale(scale)}
          disabled={!hasImage}
          className="flex items-center justify-center gap-2 rounded-lg bg-accent py-2.5 text-sm font-semibold text-accent-fg transition hover:opacity-90 disabled:opacity-50"
        >
          <Sparkles size={16} /> Enhance {scale}×
        </button>
      )}

      {upscale.status === 'done' && !processing && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-400">
          <Check size={14} /> Enhanced — your adjustments still apply on top.
        </div>
      )}
      {upscale.status === 'error' && (
        <div className="flex items-start gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-400">
          <AlertCircle size={14} className="mt-0.5 shrink-0" />
          <span>{upscale.error || 'Enhancement failed.'}</span>
        </div>
      )}

      <p className="text-[11px] leading-relaxed text-muted">
        First run downloads a ~5&nbsp;MB model. Uses WebGPU when available, otherwise WebAssembly.
      </p>
    </div>
  )
}
