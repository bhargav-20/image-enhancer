import { useRef } from 'react'
import { AdjustmentDef } from '@/lib/adjustments'
import { useEditor } from '@/store/editorStore'

interface Props {
  def: AdjustmentDef
}

export function Slider({ def }: Props) {
  const value = useEditor((s) => s.adjustments[def.key])
  const setAdjustment = useEditor((s) => s.setAdjustment)
  const beginEdit = useEditor((s) => s.beginEdit)
  const trackRef = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)

  const range = def.max - def.min
  const pct = ((value - def.min) / range) * 100
  const neutralPct = ((def.neutral - def.min) / range) * 100
  const lo = Math.min(pct, neutralPct)
  const w = Math.abs(pct - neutralPct)
  const changed = value !== def.neutral

  const valueFromX = (clientX: number) => {
    const el = trackRef.current
    if (!el) return value
    const r = el.getBoundingClientRect()
    const t = Math.max(0, Math.min(1, (clientX - r.left) / r.width))
    return Math.round(def.min + t * range)
  }

  const onDown = (e: React.PointerEvent) => {
    dragging.current = true
    beginEdit()
    setAdjustment(def.key, valueFromX(e.clientX))
    try {
      ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    } catch {
      /* capture not available */
    }
  }
  const onMove = (e: React.PointerEvent) => {
    if (dragging.current) setAdjustment(def.key, valueFromX(e.clientX))
  }
  const onUp = () => {
    dragging.current = false
  }
  const reset = () => {
    beginEdit()
    setAdjustment(def.key, def.neutral)
  }

  return (
    <div className="select-none">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[12.5px] font-medium text-text/90">{def.label}</span>
        <button
          onClick={reset}
          className={`min-w-[42px] rounded-md border px-2 py-0.5 text-center text-xs tabular-nums transition ${
            changed ? 'border-accent/50 text-accent' : 'border-border text-muted hover:text-text'
          }`}
          title="Reset"
        >
          {value > 0 && def.neutral === 0 ? '+' : ''}
          {Math.round(value)}
        </button>
      </div>
      <div
        ref={trackRef}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onDoubleClick={reset}
        className="group relative -my-2 cursor-ew-resize touch-none py-2"
      >
        <div className="relative h-[5px] rounded-full bg-surface-2">
          {def.neutral > def.min && (
            <span
              className="pointer-events-none absolute top-1/2 h-2.5 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded bg-muted/50"
              style={{ left: `${neutralPct}%` }}
            />
          )}
          <div
            className="pointer-events-none absolute top-0 h-full rounded-full"
            style={{
              left: `${lo}%`,
              width: `${w}%`,
              background:
                'linear-gradient(90deg, rgb(var(--accent) / 0.8), rgb(var(--accent)))',
            }}
          />
          <div
            className="pointer-events-none absolute top-1/2 h-[15px] w-[15px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-accent bg-white ring-accent/25 transition-all group-hover:ring-4 group-active:ring-4"
            style={{ left: `${pct}%`, boxShadow: '0 2px 6px rgb(0 0 0 / 0.4)' }}
          />
        </div>
      </div>
    </div>
  )
}
