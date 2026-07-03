import { useEffect, useRef } from 'react'
import { useEditor } from '@/store/editorStore'

const W = 256
const H = 76

export function Histogram() {
  const hist = useEditor((s) => s.histogram)
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const cv = ref.current
    if (!cv) return
    const ctx = cv.getContext('2d')!
    ctx.clearRect(0, 0, W, H)
    if (!hist) return

    // smooth + find max for normalisation (ignore the extreme 0/255 spikes)
    const chans: [number[], string][] = [
      [hist.histR, 'rgba(239,68,68,0.65)'],
      [hist.histG, 'rgba(34,197,94,0.65)'],
      [hist.histB, 'rgba(59,130,246,0.65)'],
    ]
    let max = 1
    for (const [data] of chans) {
      for (let i = 1; i < 255; i++) max = Math.max(max, data[i])
    }

    ctx.globalCompositeOperation = 'lighter'
    for (const [data, color] of chans) {
      ctx.beginPath()
      ctx.moveTo(0, H)
      for (let i = 0; i < 256; i++) {
        const v = Math.min(1, data[i] / max)
        ctx.lineTo((i / 255) * W, H - v * H)
      }
      ctx.lineTo(W, H)
      ctx.closePath()
      ctx.fillStyle = color
      ctx.fill()
    }
    ctx.globalCompositeOperation = 'source-over'
  }, [hist])

  return (
    <div className="rounded-xl border border-border bg-surface-2/40 p-2">
      <canvas
        ref={ref}
        width={W}
        height={H}
        className="h-[76px] w-full"
        style={{ imageRendering: 'auto' }}
      />
    </div>
  )
}
