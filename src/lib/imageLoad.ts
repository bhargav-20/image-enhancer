export interface LoadedImage {
  el: HTMLImageElement
  name: string
}

/** Load an <img> with CORS enabled so the result can be exported (not tainted). */
function loadElement(src: string, name: string, crossOrigin = true): Promise<LoadedImage> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    if (crossOrigin) img.crossOrigin = 'anonymous'
    img.onload = () => resolve({ el: img, name })
    img.onerror = () => reject(new Error('Could not load image.'))
    img.src = src
  })
}

export async function loadFromFile(file: File): Promise<LoadedImage> {
  if (!file.type.startsWith('image/')) throw new Error('That file is not an image.')
  const url = URL.createObjectURL(file)
  const res = await loadElement(url, file.name, false)
  return res
}

export async function loadFromUrl(url: string): Promise<LoadedImage> {
  const trimmed = url.trim()
  if (!trimmed) throw new Error('Enter an image URL.')
  const name = trimmed.split('/').pop()?.split('?')[0] || 'image'
  try {
    return await loadElement(trimmed, name, true)
  } catch {
    // Retry without CORS — image will display but export may be blocked.
    return loadElement(trimmed, name, false)
  }
}

/** Extract an image source from a paste/drop DataTransfer or ClipboardEvent. */
export function fileFromClipboard(items: DataTransferItemList | null): File | null {
  if (!items) return null
  for (let i = 0; i < items.length; i++) {
    const it = items[i]
    if (it.kind === 'file' && it.type.startsWith('image/')) {
      const f = it.getAsFile()
      if (f) return f
    }
  }
  return null
}

/** Read an image URL from ?image= / ?src= / ?url= query params. */
export function imageUrlFromParams(): string | null {
  const p = new URLSearchParams(window.location.search)
  const raw = p.get('image') || p.get('src') || p.get('url')
  if (!raw) return null
  try {
    return decodeURIComponent(raw)
  } catch {
    return raw
  }
}

/** Read an optional scene hint from ?scene= param. */
export function sceneFromParams(): string | null {
  return new URLSearchParams(window.location.search).get('scene')
}
