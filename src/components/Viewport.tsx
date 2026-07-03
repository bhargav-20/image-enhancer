import { useEffect, useRef, useState } from 'react'
import { Columns2, ImageIcon, MoveHorizontal } from 'lucide-react'
import { useEditor } from '@/store/editorStore'
import { loadFromFile } from '@/lib/imageLoad'
import { ImportMenu } from './ImportMenu'
import { CanvasToolbar } from './CanvasToolbar'

export function Viewport() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const draggingDivider = useRef(false)

  const initRenderer = useEditor((s) => s.initRenderer)
  const hasImage = useEditor((s) => s.hasImage)
  const loading = useEditor((s) => s.loading)
  const error = useEditor((s) => s.error)
  const dims = useEditor((s) => s.dims)
  const showOriginal = useEditor((s) => s.showOriginal)
  const compareMode = useEditor((s) => s.compareMode)
  const comparePos = useEditor((s) => s.comparePos)
  const toggleCompare = useEditor((s) => s.toggleCompare)
  const setComparePos = useEditor((s) => s.setComparePos)
  const loadImage = useEditor((s) => s.loadImage)
  const setLoading = useEditor((s) => s.setLoading)
  const setError = useEditor((s) => s.setError)
  const whitelabel = useEditor((s) => s.whitelabel)
  const [dragOver, setDragOver] = useState(false)

  useEffect(() => {
    if (canvasRef.current) initRenderer(canvasRef.current)
  }, [initRenderer])

  const onDrop = async (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    const file = e.dataTransfer.files?.[0]
    if (file) {
      setLoading(true)
      try {
        loadImage(await loadFromFile(file))
      } catch (err) {
        setError((err as Error).message)
      }
    }
  }

  const moveDivider = (clientX: number) => {
    const r = wrapRef.current?.getBoundingClientRect()
    if (!r) return
    setComparePos((clientX - r.left) / r.width)
  }
  const onDividerDown = (e: React.PointerEvent) => {
    draggingDivider.current = true
    moveDivider(e.clientX)
    try {
      ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    } catch {
      /* capture not available */
    }
  }
  const onDividerMove = (e: React.PointerEvent) => {
    if (draggingDivider.current) moveDivider(e.clientX)
  }
  const onDividerUp = () => {
    draggingDivider.current = false
  }

  const sliderActive = compareMode === 'slider' && !showOriginal

  return (
    <div
      className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden p-3 sm:p-6 md:p-8"
      onDragOver={(e) => {
        e.preventDefault()
        setDragOver(true)
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={onDrop}
    >
      {/* Canvas + compare overlay (wrapper hugs the canvas box) */}
      <div
        ref={wrapRef}
        className={`checkerboard relative max-h-full max-w-full overflow-hidden rounded-lg ${
          hasImage ? 'shadow-2xl' : ''
        }`}
        style={hasImage && dims.h ? { aspectRatio: `${dims.w} / ${dims.h}` } : undefined}
      >
        <canvas
          ref={canvasRef}
          className="block h-full w-full rounded-lg"
          style={{ display: hasImage ? 'block' : 'none' }}
        />

        {hasImage && sliderActive && (
          <>
            <span className="pointer-events-none absolute left-3 top-3 rounded-md bg-black/60 px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-white backdrop-blur">
              Before
            </span>
            <span className="pointer-events-none absolute right-3 top-3 rounded-md bg-black/60 px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-white backdrop-blur">
              After
            </span>
            <div
              className="absolute top-0 bottom-0 -ml-3 w-6 cursor-ew-resize touch-none"
              style={{ left: `${comparePos * 100}%` }}
              onPointerDown={onDividerDown}
              onPointerMove={onDividerMove}
              onPointerUp={onDividerUp}
              onPointerCancel={onDividerUp}
            >
              <div className="absolute left-1/2 top-0 bottom-0 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_8px_rgba(0,0,0,0.7)]" />
              <div className="absolute left-1/2 top-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-black shadow-lg ring-1 ring-black/10">
                <MoveHorizontal size={18} />
              </div>
            </div>
          </>
        )}
      </div>

      {/* Empty state */}
      {!hasImage && !loading && (
        <div
          className={`absolute inset-3 flex flex-col items-center justify-center gap-5 rounded-2xl border-2 border-dashed transition sm:inset-6 ${
            dragOver ? 'border-accent bg-accent/5' : 'border-border'
          }`}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-surface-2 text-muted">
            <ImageIcon size={30} />
          </div>
          <div className="text-center">
            <h2 className="text-lg font-semibold">Drop an image to start</h2>
            <p className="mt-1 max-w-sm text-sm text-muted">
              Upload, paste (⌘/Ctrl+V), or paste a URL. You can also deep-link with{' '}
              <code className="rounded bg-surface-2 px-1 py-0.5 text-xs">?image=…</code>
            </p>
          </div>
          <ImportMenu variant="hero" />
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-bg/60 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-3">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-border border-t-accent" />
            <span className="text-sm text-muted">Loading image…</span>
          </div>
        </div>
      )}

      {/* Error toast */}
      {error && (
        <div className="absolute bottom-4 left-1/2 z-10 -translate-x-1/2 animate-fade-in rounded-lg border border-red-500/40 bg-red-500/15 px-4 py-2 text-sm text-red-300">
          {error}
          <button className="ml-3 text-red-200/70 hover:text-red-100" onClick={() => setError(null)}>
            ✕
          </button>
        </div>
      )}

      {/* Full-original label (spacebar hold) */}
      {hasImage && showOriginal && (
        <div className="pointer-events-none absolute left-1/2 top-6 -translate-x-1/2 rounded-full bg-black/70 px-3 py-1 text-xs font-medium text-white">
          Original
        </div>
      )}

      {/* Floating actions when the header is hidden (white-label / embedded) */}
      {hasImage && whitelabel && <CanvasToolbar />}

      {/* Bottom controls */}
      {hasImage && (
        <div className="absolute bottom-4 left-4 flex items-center gap-2">
          <button
            onClick={toggleCompare}
            title="Before / after compare (hold Space for a full preview)"
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium backdrop-blur transition ${
              compareMode === 'slider'
                ? 'border-accent bg-accent/15 text-accent'
                : 'border-border bg-surface/80 hover:border-muted'
            }`}
          >
            <Columns2 size={14} /> Compare
          </button>
          <span className="rounded-lg border border-border bg-surface/80 px-3 py-1.5 text-xs tabular-nums text-muted backdrop-blur">
            {dims.w} × {dims.h}
          </span>
        </div>
      )}
    </div>
  )
}
