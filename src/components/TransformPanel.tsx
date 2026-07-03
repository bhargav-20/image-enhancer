import { RotateCw, RotateCcw, FlipHorizontal, FlipVertical } from 'lucide-react'
import { useEditor } from '@/store/editorStore'

export function TransformPanel() {
  const rotate = useEditor((s) => s.rotate)
  const flip = useEditor((s) => s.flip)
  const geometry = useEditor((s) => s.geometry)
  const dims = useEditor((s) => s.dims)

  const Btn = ({
    onClick,
    active,
    children,
  }: {
    onClick: () => void
    active?: boolean
    children: React.ReactNode
  }) => (
    <button
      onClick={onClick}
      className={`flex flex-col items-center gap-1.5 rounded-xl border py-3 text-xs font-medium transition ${
        active
          ? 'border-accent bg-accent/10 text-accent'
          : 'border-border bg-surface-2/40 hover:border-muted'
      }`}
    >
      {children}
    </button>
  )

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2">
        <Btn onClick={() => rotate(-1)}>
          <RotateCcw size={18} /> Rotate left
        </Btn>
        <Btn onClick={() => rotate(1)}>
          <RotateCw size={18} /> Rotate right
        </Btn>
        <Btn onClick={() => flip('h')} active={geometry.flipH}>
          <FlipHorizontal size={18} /> Flip H
        </Btn>
        <Btn onClick={() => flip('v')} active={geometry.flipV}>
          <FlipVertical size={18} /> Flip V
        </Btn>
      </div>
      <div className="rounded-lg border border-border bg-surface-2/40 px-3 py-2 text-xs text-muted">
        Output size:{' '}
        <span className="font-medium text-text">
          {dims.w} × {dims.h}px
        </span>
        <br />
        Rotation: <span className="font-medium text-text">{geometry.rotate}°</span>
      </div>
    </div>
  )
}
