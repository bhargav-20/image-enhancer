import { Wand2 } from 'lucide-react'
import { SCENES, getScene } from '@/lib/scenes'
import { useEditor } from '@/store/editorStore'

export function ScenePanel() {
  const sceneId = useEditor((s) => s.sceneId)
  const applyScene = useEditor((s) => s.applyScene)

  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs leading-relaxed text-muted">
        Pick the kind of photo and Lumen analyses its histogram to auto-tune exposure, contrast,
        white balance and a scene-specific recipe.
      </p>
      <div className="grid grid-cols-2 gap-2">
        {SCENES.map((scene) => {
          const active = sceneId === scene.id
          return (
            <button
              key={scene.id}
              onClick={() => applyScene(scene.id)}
              className={`flex flex-col gap-1 rounded-xl border p-3 text-left transition ${
                active
                  ? 'border-accent bg-accent/10 ring-1 ring-accent'
                  : 'border-border bg-surface-2/40 hover:border-muted'
              }`}
            >
              <span className="text-xl leading-none">{scene.emoji}</span>
              <span className="mt-1 text-sm font-semibold">{scene.name}</span>
              <span className="text-[11px] leading-snug text-muted">{scene.description}</span>
            </button>
          )
        })}
      </div>
      {sceneId && (
        <button
          onClick={() => applyScene(sceneId)}
          className="mt-1 flex items-center justify-center gap-2 rounded-lg border border-border bg-surface-2/60 py-2 text-xs font-medium hover:border-muted"
        >
          <Wand2 size={14} /> Re-run “{getScene(sceneId).name}” optimisation
        </button>
      )}
    </div>
  )
}
