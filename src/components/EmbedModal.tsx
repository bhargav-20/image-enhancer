import { useEffect, useState } from 'react'
import { Code2, X, Copy, Check, ExternalLink } from 'lucide-react'
import { useEditor } from '@/store/editorStore'
import { ACCENT_PRESETS } from '@/lib/theme'
import { SCENES } from '@/lib/scenes'

export function EmbedModal() {
  const theme = useEditor((s) => s.theme)
  const currentBrand = useEditor((s) => s.brand)

  const [open, setOpen] = useState(false)
  const [whitelabel, setWhitelabel] = useState(false)
  const [brand, setBrand] = useState('')
  const [mode, setMode] = useState(theme.mode)
  const [accent, setAccent] = useState(theme.accent)
  const [image, setImage] = useState('')
  const [scene, setScene] = useState('')
  const [copied, setCopied] = useState<'link' | 'embed' | null>(null)

  // Prefill from the current app state each time the modal opens.
  const openModal = () => {
    setMode(theme.mode)
    setAccent(theme.accent)
    setBrand(currentBrand === 'Lumen' ? '' : currentBrand)
    setOpen(true)
  }

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const buildUrl = () => {
    const base = window.location.origin + window.location.pathname
    const p = new URLSearchParams()
    if (image.trim()) p.set('image', image.trim())
    if (scene) p.set('scene', scene)
    if (whitelabel) p.set('wl', '1')
    else if (brand.trim()) p.set('brand', brand.trim())
    p.set('theme', mode)
    p.set('accent', accent.replace(/^#/, ''))
    return `${base}?${p.toString()}`
  }

  const url = buildUrl()
  const embed = `<iframe src="${url}" width="100%" height="640" style="border:0;border-radius:12px" allow="clipboard-write; fullscreen"></iframe>`

  const copy = async (text: string, which: 'link' | 'embed') => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(which)
      setTimeout(() => setCopied(null), 1600)
    } catch {
      /* ignore */
    }
  }

  const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
    <div>
      <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted">
        {label}
      </label>
      {children}
    </div>
  )

  return (
    <>
      <button
        onClick={openModal}
        title="Embed & integrate"
        className="flex items-center gap-2 rounded-lg border border-border bg-surface-2/60 px-2.5 py-2 text-sm font-medium hover:border-muted sm:px-3"
      >
        <Code2 size={15} />
        <span className="hidden sm:inline">Embed</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          onClick={() => setOpen(false)}
        >
          <div className="absolute inset-0 bg-black/55 backdrop-blur-sm" />
          <div
            className="animate-fade-in relative flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
              <div>
                <h2 className="text-sm font-semibold">Embed &amp; integrate</h2>
                <p className="text-[11px] text-muted">
                  Configure branding &amp; theme, then copy a link or iframe.
                </p>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-text"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <div className="flex flex-col gap-4 overflow-y-auto p-5">
              {/* White-label toggle */}
              <button
                onClick={() => setWhitelabel((v) => !v)}
                className="flex items-center justify-between rounded-lg border border-border bg-surface-2/40 px-3 py-2.5 text-left"
              >
                <span>
                  <span className="block text-sm font-medium">White-label</span>
                  <span className="block text-[11px] text-muted">Hide the logo &amp; product name</span>
                </span>
                <span
                  className={`relative h-5 w-9 shrink-0 rounded-full transition ${
                    whitelabel ? 'bg-accent' : 'bg-surface-2 ring-1 ring-border'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${
                      whitelabel ? 'left-[18px]' : 'left-0.5'
                    }`}
                  />
                </span>
              </button>

              <Field label="Brand name">
                <input
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  disabled={whitelabel}
                  placeholder={whitelabel ? 'Hidden while white-labelled' : 'e.g. Acme Studio'}
                  className="w-full rounded-lg border border-border bg-surface-2/60 px-3 py-2 text-sm outline-none focus:border-accent disabled:opacity-50"
                />
              </Field>

              <div className="grid grid-cols-2 gap-4">
                <Field label="Theme">
                  <div className="grid grid-cols-2 gap-2">
                    {(['dark', 'light'] as const).map((m) => (
                      <button
                        key={m}
                        onClick={() => setMode(m)}
                        className={`rounded-lg border py-2 text-xs font-medium capitalize transition ${
                          mode === m ? 'border-accent bg-accent/10 text-accent' : 'border-border hover:border-muted'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </Field>
                <Field label="Scene (optional)">
                  <select
                    value={scene}
                    onChange={(e) => setScene(e.target.value)}
                    className="w-full rounded-lg border border-border bg-surface-2/60 px-2.5 py-2 text-sm outline-none focus:border-accent"
                  >
                    <option value="">None</option>
                    {SCENES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>

              <Field label="Accent colour">
                <div className="flex items-center gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {ACCENT_PRESETS.map((c) => (
                      <button
                        key={c}
                        onClick={() => setAccent(c)}
                        className="h-6 w-6 rounded-full ring-2 ring-transparent transition hover:scale-110"
                        style={accent.toLowerCase() === c ? { boxShadow: `0 0 0 2px rgb(var(--surface)), 0 0 0 4px ${c}` } : { background: c }}
                        aria-label={c}
                      >
                        <span className="block h-full w-full rounded-full" style={{ background: c }} />
                      </button>
                    ))}
                  </div>
                  <input
                    type="color"
                    value={accent}
                    onChange={(e) => setAccent(e.target.value)}
                    className="h-8 w-9 cursor-pointer rounded border border-border bg-transparent"
                    aria-label="Custom accent"
                  />
                </div>
              </Field>

              <Field label="Image URL (optional)">
                <input
                  value={image}
                  onChange={(e) => setImage(e.target.value)}
                  placeholder="https://…  — opens with this image loaded"
                  className="w-full rounded-lg border border-border bg-surface-2/60 px-3 py-2 text-sm outline-none focus:border-accent"
                />
              </Field>

              {/* Generated link */}
              <Field label="Shareable link">
                <div className="flex gap-2">
                  <input
                    readOnly
                    value={url}
                    onFocus={(e) => e.target.select()}
                    className="min-w-0 flex-1 rounded-lg border border-border bg-surface-2/60 px-3 py-2 text-xs outline-none"
                  />
                  <button
                    onClick={() => copy(url, 'link')}
                    className="flex shrink-0 items-center gap-1.5 rounded-lg bg-accent px-3 text-xs font-semibold text-accent-fg"
                  >
                    {copied === 'link' ? <Check size={14} /> : <Copy size={14} />}
                    {copied === 'link' ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </Field>

              {/* Embed snippet */}
              <Field label="Embed (iframe)">
                <div className="flex gap-2">
                  <textarea
                    readOnly
                    value={embed}
                    rows={3}
                    onFocus={(e) => e.target.select()}
                    className="min-w-0 flex-1 resize-none rounded-lg border border-border bg-surface-2/60 px-3 py-2 font-mono text-[11px] leading-relaxed outline-none"
                  />
                  <button
                    onClick={() => copy(embed, 'embed')}
                    className="flex h-min shrink-0 items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-medium hover:border-muted"
                  >
                    {copied === 'embed' ? <Check size={14} /> : <Copy size={14} />}
                    {copied === 'embed' ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </Field>
            </div>

            {/* Footer */}
            <div className="flex justify-end gap-2 border-t border-border px-5 py-3">
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:border-muted"
              >
                <ExternalLink size={15} /> Open preview
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
