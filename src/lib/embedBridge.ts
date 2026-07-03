// Lightweight postMessage bridge so a host application embedding the editor
// (typically white-labelled, inside a modal) can integrate cleanly.

export function isEmbedded(): boolean {
  try {
    return window.self !== window.top
  } catch {
    return true // cross-origin access throws => we are framed
  }
}

/** Send a message to the parent/host window. No-op when not embedded. */
export function postToHost(message: Record<string, unknown>) {
  if (!isEmbedded()) return
  try {
    window.parent.postMessage({ source: 'lumen', ...message }, '*')
  } catch {
    /* ignore */
  }
}

export function blobToDataURL(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result as string)
    r.onerror = () => reject(r.error)
    r.readAsDataURL(blob)
  })
}
