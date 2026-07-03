import { useState } from 'react'
import { Bookmark, Plus, X, Check } from 'lucide-react'
import { PRESETS, cssFilter } from '@/lib/presets'
import { useEditor } from '@/store/editorStore'

export function PresetsPanel() {
  const thumbUrl = useEditor((s) => s.thumbUrl)
  const hasImage = useEditor((s) => s.hasImage)
  const applyPreset = useEditor((s) => s.applyPreset)
  const customLooks = useEditor((s) => s.customLooks)
  const lookThumbs = useEditor((s) => s.lookThumbs)
  const saveLook = useEditor((s) => s.saveLook)
  const applyLook = useEditor((s) => s.applyLook)
  const deleteLook = useEditor((s) => s.deleteLook)

  const [active, setActive] = useState('original')
  const [saving, setSaving] = useState(false)
  const [name, setName] = useState('')

  const commitSave = () => {
    saveLook(name)
    setName('')
    setSaving(false)
  }

  const Chip = ({
    id,
    label,
    filter,
    image,
    onClick,
    onDelete,
  }: {
    id: string
    label: string
    filter?: string
    /** Pre-rendered preview (data URL). When set, shown as-is with no CSS filter. */
    image?: string
    onClick: () => void
    onDelete?: () => void
  }) => {
    const src = image || thumbUrl
    return (
      <div className="group relative">
        <button
          onClick={onClick}
          className={`w-full overflow-hidden rounded-lg border text-left transition ${
            active === id ? 'border-accent ring-1 ring-accent' : 'border-border hover:border-muted'
          }`}
        >
          <div className="aspect-square w-full overflow-hidden bg-surface-2">
            {src ? (
              <img
                src={src}
                alt={label}
                className="h-full w-full object-cover"
                style={image ? undefined : { filter }}
                draggable={false}
              />
            ) : (
              <div className="h-full w-full" />
            )}
          </div>
          <div className="truncate px-1.5 py-1 text-[11px] font-medium">{label}</div>
        </button>
      {onDelete && (
        <button
          onClick={onDelete}
          className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/60 text-white opacity-0 transition group-hover:opacity-100"
          title="Delete look"
          aria-label={`Delete ${label}`}
        >
          <X size={12} />
        </button>
      )}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {/* My Looks */}
      <section>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
            <Bookmark size={13} /> My Looks
          </h3>
          {hasImage && !saving && (
            <button
              onClick={() => setSaving(true)}
              className="flex items-center gap-1 rounded-md border border-border px-2 py-1 text-[11px] font-medium text-text/90 hover:border-accent hover:text-accent"
            >
              <Plus size={12} /> Save current
            </button>
          )}
        </div>

        {saving && (
          <div className="mb-2 flex gap-1.5">
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitSave()
                if (e.key === 'Escape') setSaving(false)
              }}
              placeholder="Name this look…"
              className="min-w-0 flex-1 rounded-md border border-border bg-surface-2 px-2.5 py-1.5 text-xs outline-none focus:border-accent"
            />
            <button
              onClick={commitSave}
              className="flex items-center gap-1 rounded-md bg-accent px-2.5 text-xs font-semibold text-accent-fg"
            >
              <Check size={13} /> Save
            </button>
          </div>
        )}

        {customLooks.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border px-3 py-3 text-center text-[11px] leading-relaxed text-muted">
            Save your current adjustments as a reusable look, then apply it to similar photos.
          </p>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            {customLooks.map((look) => (
              <Chip
                key={look.id}
                id={look.id}
                label={look.name}
                image={lookThumbs[look.id]}
                filter={cssFilter(look.adj)}
                onClick={() => {
                  setActive(look.id)
                  applyLook(look.id)
                }}
                onDelete={() => deleteLook(look.id)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Built-in filters */}
      <section>
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Presets</h3>
        <div className="grid grid-cols-3 gap-2">
          {PRESETS.map((p) => (
            <Chip
              key={p.id}
              id={p.id}
              label={p.name}
              filter={cssFilter(p.adj)}
              onClick={() => {
                setActive(p.id)
                applyPreset(p)
              }}
            />
          ))}
        </div>
      </section>
    </div>
  )
}
