import { useEditor } from '@/store/editorStore'
import { TABS, TITLES, PanelBody } from './panelConfig'

export function Sidebar() {
  const panel = useEditor((s) => s.panel)
  const setPanel = useEditor((s) => s.setPanel)

  return (
    <div className="hidden h-full shrink-0 border-l border-border bg-surface md:flex">
      {/* Panel content */}
      <div className="flex w-[300px] flex-col lg:w-[330px]">
        <div className="flex h-12 shrink-0 items-center border-b border-border px-4 text-sm font-semibold">
          {TITLES[panel]}
        </div>
        <div className="flex-1 overflow-y-auto p-3">
          <PanelBody panel={panel} />
        </div>
      </div>

      {/* Icon rail */}
      <div className="flex w-14 shrink-0 flex-col items-center gap-1 border-l border-border py-3">
        {TABS.map((t) => {
          const Icon = t.icon
          const active = panel === t.id
          return (
            <button
              key={t.id}
              onClick={() => setPanel(t.id)}
              title={t.label}
              className={`flex h-11 w-11 flex-col items-center justify-center gap-0.5 rounded-lg transition ${
                active ? 'bg-accent/15 text-accent' : 'text-muted hover:bg-surface-2 hover:text-text'
              }`}
            >
              <Icon size={19} />
              <span className="text-[9px] font-medium">{t.label}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
