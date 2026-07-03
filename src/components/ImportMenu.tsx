import { useRef, useState } from 'react'
import { Upload, Link as LinkIcon, ClipboardPaste, ChevronDown } from 'lucide-react'
import { useEditor } from '@/store/editorStore'
import { loadFromFile, loadFromUrl } from '@/lib/imageLoad'

interface Props {
  variant?: 'button' | 'hero'
}

export function ImportMenu({ variant = 'button' }: Props) {
  const [open, setOpen] = useState(false)
  const [showUrl, setShowUrl] = useState(false)
  const [url, setUrl] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const loadImage = useEditor((s) => s.loadImage)
  const setLoading = useEditor((s) => s.setLoading)
  const setError = useEditor((s) => s.setError)

  const handleFile = async (file: File) => {
    setLoading(true)
    try {
      loadImage(await loadFromFile(file))
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const handleUrl = async () => {
    if (!url.trim()) return
    setLoading(true)
    setOpen(false)
    try {
      loadImage(await loadFromUrl(url))
      setUrl('')
      setShowUrl(false)
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const handlePaste = async () => {
    setOpen(false)
    try {
      const items = await navigator.clipboard.read()
      for (const item of items) {
        const type = item.types.find((t) => t.startsWith('image/'))
        if (type) {
          const blob = await item.getType(type)
          await handleFile(new File([blob], 'pasted.png', { type }))
          return
        }
      }
      setError('No image found on the clipboard. Try Ctrl/⌘+V instead.')
    } catch {
      setError('Clipboard access blocked. Press Ctrl/⌘+V to paste an image.')
    }
  }

  const menu = (
    <div className="absolute right-0 z-30 mt-2 w-64 origin-top-right animate-fade-in rounded-xl border border-border bg-surface p-1.5 shadow-2xl">
      <button
        onClick={() => fileRef.current?.click()}
        className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm hover:bg-surface-2"
      >
        <Upload size={16} className="text-muted" /> Upload from device
      </button>
      <button
        onClick={() => setShowUrl((v) => !v)}
        className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm hover:bg-surface-2"
      >
        <LinkIcon size={16} className="text-muted" /> From URL
      </button>
      {showUrl && (
        <div className="flex gap-1.5 px-2 py-1.5">
          <input
            autoFocus
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleUrl()}
            placeholder="https://…"
            className="min-w-0 flex-1 rounded-md border border-border bg-surface-2 px-2 py-1.5 text-xs outline-none focus:border-accent"
          />
          <button
            onClick={handleUrl}
            className="rounded-md bg-accent px-2.5 text-xs font-medium text-accent-fg"
          >
            Go
          </button>
        </div>
      )}
      <button
        onClick={handlePaste}
        className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm hover:bg-surface-2"
      >
        <ClipboardPaste size={16} className="text-muted" /> Paste from clipboard
      </button>
    </div>
  )

  return (
    <div className="relative">
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) handleFile(f)
          e.target.value = ''
          setOpen(false)
        }}
      />
      {variant === 'hero' ? (
        <button
          onClick={() => setOpen((v) => !v)}
          className="flex items-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-accent-fg shadow-lg transition hover:opacity-90"
        >
          <Upload size={18} /> Add an image
        </button>
      ) : (
        <button
          onClick={() => setOpen((v) => !v)}
          className="flex items-center gap-2 rounded-lg border border-border bg-surface-2/60 px-2.5 py-2 text-sm font-medium hover:border-muted sm:px-3"
        >
          <Upload size={15} />
          <span className="hidden sm:inline">Import</span>
          <ChevronDown size={14} className="hidden text-muted sm:inline" />
        </button>
      )}
      {open && (
        <>
          <div className="fixed inset-0 z-20" onClick={() => setOpen(false)} />
          {menu}
        </>
      )}
    </div>
  )
}
