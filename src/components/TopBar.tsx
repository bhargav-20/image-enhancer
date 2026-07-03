import { Wand2, Undo2, Redo2, RefreshCw } from 'lucide-react'
import { useEditor } from '@/store/editorStore'
import { ImportMenu } from './ImportMenu'
import { EmbedModal } from './EmbedModal'

export function TopBar() {
  const hasImage = useEditor((s) => s.hasImage)
  const imageName = useEditor((s) => s.imageName)
  const whitelabel = useEditor((s) => s.whitelabel)
  const brand = useEditor((s) => s.brand)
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
      className="flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-text/80 transition hover:border-border hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-30 sm:h-9 sm:w-9"
    >
      {children}
    </button>
  )

  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-border bg-surface px-3 sm:h-14 sm:px-4">
      {whitelabel ? (
        // White-label: no logo/name. Keep an element so controls stay right-aligned.
        <div className="flex items-center">
          {hasImage && (
            <span className="hidden max-w-[200px] truncate text-[13px] font-medium text-text/90 sm:block">
              {imageName}
            </span>
          )}
        </div>
      ) : (
        <div className="flex items-center gap-2.5">
          <div
            className={`flex h-8 w-8 items-center justify-center rounded-lg ${
              brand === 'Lumen'
                ? 'bg-gradient-to-br from-violet-500 to-cyan-400'
                : 'bg-accent'
            }`}
          >
            <span
              className={`text-sm font-bold ${brand === 'Lumen' ? 'text-white' : 'text-accent-fg'}`}
            >
              {brand.charAt(0).toUpperCase()}
            </span>
          </div>
          <div className="leading-tight">
            <div className="text-sm font-semibold">{brand}</div>
            {hasImage && (
              <div className="hidden max-w-[160px] truncate text-[11px] text-muted sm:block">
                {imageName}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="flex items-center gap-1.5">
        {hasImage && (
          <>
            <button
              onClick={autoEnhance}
              className="flex items-center gap-2 rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-accent-fg transition hover:opacity-90"
            >
              <Wand2 size={15} /> <span className="hidden sm:inline">Auto Enhance</span>
            </button>
            <div className="mx-0.5 h-6 w-px bg-border sm:mx-1" />
            <IconBtn onClick={undo} disabled={!canUndo} title="Undo (⌘Z)">
              <Undo2 size={17} />
            </IconBtn>
            <IconBtn onClick={redo} disabled={!canRedo} title="Redo (⇧⌘Z)">
              <Redo2 size={17} />
            </IconBtn>
            <IconBtn onClick={resetAll} title="Reset all">
              <RefreshCw size={16} />
            </IconBtn>
            <div className="mx-0.5 h-6 w-px bg-border sm:mx-1" />
          </>
        )}
        {!whitelabel && <EmbedModal />}
        <ImportMenu />
      </div>
    </header>
  )
}
