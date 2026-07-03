import { Wand2, Undo2, Redo2, RefreshCw } from 'lucide-react'
import { useEditor } from '@/store/editorStore'
import { ImportMenu } from './ImportMenu'

/**
 * Compact floating controls shown over the canvas in white-label / chromeless
 * mode, where the top app header is hidden. Restores the essential actions.
 */
export function CanvasToolbar() {
  const undo = useEditor((s) => s.undo)
  const redo = useEditor((s) => s.redo)
  const resetAll = useEditor((s) => s.resetAll)
  const autoEnhance = useEditor((s) => s.autoEnhance)
  const canUndo = useEditor((s) => s.past.length > 0)
  const canRedo = useEditor((s) => s.future.length > 0)

  const IconBtn = ({
    onClick,
    disabled,
    title,
    children,
  }: {
    onClick: () => void
    disabled?: boolean
    title: string
    children: React.ReactNode
  }) => (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      className="flex h-8 w-8 items-center justify-center rounded-lg text-text/80 transition hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-30"
    >
      {children}
    </button>
  )

  return (
    <div className="absolute left-1/2 top-3 z-10 flex -translate-x-1/2 items-center gap-1 rounded-xl border border-border bg-surface/85 p-1 shadow-lg backdrop-blur">
      <button
        onClick={autoEnhance}
        className="flex items-center gap-1.5 rounded-lg bg-accent px-2.5 py-1.5 text-sm font-semibold text-accent-fg transition hover:opacity-90"
      >
        <Wand2 size={15} /> <span className="hidden sm:inline">Auto Enhance</span>
      </button>
      <div className="mx-0.5 h-5 w-px bg-border" />
      <IconBtn onClick={undo} disabled={!canUndo} title="Undo (⌘Z)">
        <Undo2 size={16} />
      </IconBtn>
      <IconBtn onClick={redo} disabled={!canRedo} title="Redo (⇧⌘Z)">
        <Redo2 size={16} />
      </IconBtn>
      <IconBtn onClick={resetAll} title="Reset all">
        <RefreshCw size={15} />
      </IconBtn>
      <div className="mx-0.5 h-5 w-px bg-border" />
      <ImportMenu />
    </div>
  )
}
