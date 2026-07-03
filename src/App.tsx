import { useEffect } from 'react'
import { TopBar } from './components/TopBar'
import { Viewport } from './components/Viewport'
import { Sidebar } from './components/Sidebar'
import { MobileControls } from './components/MobileControls'
import { useEditor } from './store/editorStore'
import {
  loadFromFile,
  loadFromUrl,
  fileFromClipboard,
  imageUrlFromParams,
  sceneFromParams,
} from './lib/imageLoad'
import { postToHost } from './lib/embedBridge'

export default function App() {
  const loadImage = useEditor((s) => s.loadImage)
  const setLoading = useEditor((s) => s.setLoading)
  const setError = useEditor((s) => s.setError)
  const applyScene = useEditor((s) => s.applyScene)
  const undo = useEditor((s) => s.undo)
  const redo = useEditor((s) => s.redo)
  const setShowOriginal = useEditor((s) => s.setShowOriginal)
  const whitelabel = useEditor((s) => s.whitelabel)

  // Let a host app know the editor is ready to receive/return images.
  useEffect(() => {
    postToHost({ type: 'ready' })
  }, [])

  // Deep-link: ?image=… (&scene=…)
  useEffect(() => {
    const url = imageUrlFromParams()
    if (!url) return
    const scene = sceneFromParams()
    setLoading(true)
    ;(async () => {
      try {
        loadImage(await loadFromUrl(url))
        if (scene) requestAnimationFrame(() => applyScene(scene))
      } catch (e) {
        setError((e as Error).message)
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Global paste
  useEffect(() => {
    const onPaste = async (e: ClipboardEvent) => {
      const file = fileFromClipboard(e.clipboardData?.items ?? null)
      if (!file) return
      e.preventDefault()
      setLoading(true)
      try {
        loadImage(await loadFromFile(file))
      } catch (err) {
        setError((err as Error).message)
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [loadImage, setLoading, setError])

  // Keyboard shortcuts
  useEffect(() => {
    const isTyping = (t: EventTarget | null) =>
      t instanceof HTMLElement && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return
      const mod = e.metaKey || e.ctrlKey
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        e.shiftKey ? redo() : undo()
      } else if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        redo()
      } else if (e.code === 'Space' && !e.repeat) {
        e.preventDefault()
        setShowOriginal(true)
      }
    }
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setShowOriginal(false)
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [undo, redo, setShowOriginal])

  return (
    <div className="flex h-full flex-col">
      {!whitelabel && <TopBar />}
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <Viewport />
        <Sidebar />
        <MobileControls />
      </div>
    </div>
  )
}
