import { Sun, Moon, Check } from 'lucide-react'
import { ACCENT_PRESETS } from '@/lib/theme'
import { useEditor } from '@/store/editorStore'

export function ThemePanel() {
  const theme = useEditor((s) => s.theme)
  const setTheme = useEditor((s) => s.setTheme)

  return (
    <div className="flex flex-col gap-5">
      <div>
        <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-muted">
          Appearance
        </label>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => setTheme({ mode: 'dark' })}
            className={`flex items-center justify-center gap-2 rounded-lg border py-2.5 text-sm font-medium transition ${
              theme.mode === 'dark' ? 'border-accent bg-accent/10 text-accent' : 'border-border hover:border-muted'
            }`}
          >
            <Moon size={16} /> Dark
          </button>
          <button
            onClick={() => setTheme({ mode: 'light' })}
            className={`flex items-center justify-center gap-2 rounded-lg border py-2.5 text-sm font-medium transition ${
              theme.mode === 'light' ? 'border-accent bg-accent/10 text-accent' : 'border-border hover:border-muted'
            }`}
          >
            <Sun size={16} /> Light
          </button>
        </div>
      </div>

      <div>
        <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-muted">
          Accent colour
        </label>
        <div className="grid grid-cols-8 gap-2">
          {ACCENT_PRESETS.map((c) => (
            <button
              key={c}
              onClick={() => setTheme({ accent: c })}
              className="flex aspect-square items-center justify-center rounded-full ring-2 ring-transparent transition hover:scale-110"
              style={{ background: c, ...(theme.accent === c ? { boxShadow: `0 0 0 2px rgb(var(--surface)), 0 0 0 4px ${c}` } : {}) }}
              aria-label={`Accent ${c}`}
            >
              {theme.accent === c && <Check size={14} color="#fff" />}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-muted">
          Custom accent
        </label>
        <div className="flex items-center gap-3">
          <input
            type="color"
            value={theme.accent}
            onChange={(e) => setTheme({ accent: e.target.value })}
            className="h-9 w-14 cursor-pointer rounded border border-border bg-transparent"
          />
          <input
            type="text"
            value={theme.accent}
            onChange={(e) => {
              const v = e.target.value
              if (/^#[0-9a-fA-F]{0,6}$/.test(v)) setTheme({ accent: v })
            }}
            className="flex-1 rounded-lg border border-border bg-surface-2/60 px-3 py-2 text-sm outline-none focus:border-accent"
          />
        </div>
      </div>
    </div>
  )
}
