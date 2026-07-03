import { Sliders, Layers, Sparkles, Zap, Crop, Download, Palette } from 'lucide-react'
import { useEditor, Panel } from '@/store/editorStore'
import { Histogram } from './Histogram'
import { AdjustmentsPanel } from './AdjustmentsPanel'
import { PresetsPanel } from './PresetsPanel'
import { ScenePanel } from './ScenePanel'
import { TransformPanel } from './TransformPanel'
import { ExportPanel } from './ExportPanel'
import { ThemePanel } from './ThemePanel'
import { AiEnhancePanel } from './AiEnhancePanel'

export const TABS: { id: Panel; icon: typeof Sliders; label: string }[] = [
  { id: 'adjust', icon: Sliders, label: 'Adjust' },
  { id: 'presets', icon: Layers, label: 'Filters' },
  { id: 'scene', icon: Sparkles, label: 'Scene' },
  { id: 'ai', icon: Zap, label: 'Enhance' },
  { id: 'crop', icon: Crop, label: 'Transform' },
  { id: 'export', icon: Download, label: 'Export' },
  { id: 'theme', icon: Palette, label: 'Theme' },
]

export const TITLES: Record<Panel, string> = {
  adjust: 'Adjustments',
  presets: 'Filters',
  scene: 'Scene Optimiser',
  ai: 'AI Enhance',
  crop: 'Transform',
  export: 'Export',
  theme: 'Theme',
}

export function PanelBody({ panel }: { panel: Panel }) {
  const hasImage = useEditor((s) => s.hasImage)

  if (!hasImage && panel !== 'theme') {
    return (
      <div className="px-1 py-10 text-center text-sm text-muted">
        Add an image to start editing.
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      {(panel === 'adjust' || panel === 'scene') && hasImage && <Histogram />}
      {panel === 'adjust' && <AdjustmentsPanel />}
      {panel === 'presets' && <PresetsPanel />}
      {panel === 'scene' && <ScenePanel />}
      {panel === 'ai' && <AiEnhancePanel />}
      {panel === 'crop' && <TransformPanel />}
      {panel === 'export' && <ExportPanel />}
      {panel === 'theme' && <ThemePanel />}
    </div>
  )
}
