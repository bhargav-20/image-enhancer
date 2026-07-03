import { useState } from 'react'
import { X } from 'lucide-react'
import { useEditor } from '@/store/editorStore'
import { TABS, TITLES, PanelBody } from './panelConfig'

export function MobileControls() {
  const panel = useEditor((s) => s.panel)
  const setPanel = useEditor((s) => s.setPanel)
  const [open, setOpen] = useState(false)

  const onTab = (id: (typeof TABS)[number]['id']) => {
    if (open && panel === id) {
      setOpen(false)
    } else {
      setPanel(id)
      setOpen(true)
    }
  }

  return (
    <div className="z-20 shrink-0 border-t border-border bg-surface md:hidden">
      {/* Slide-up sheet */}
      <div
        className="overflow-hidden transition-[max-height] duration-200 ease-out"
        style={{ maxHeight: open ? '54vh' : 0 }}
      >
        <div className="flex items-center justify-between border-b border-border px-3.5 py-2">
          <span className="text-[13px] font-semibold">{TITLES[panel]}</span>
          <button
            onClick={() => setOpen(false)}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-text"
            aria-label="Close panel"
          >
            <X size={17} />
          </button>
        </div>
        <div className="max-h-[calc(54vh-40px)] overflow-y-auto p-3">
          <PanelBody panel={panel} />
        </div>
      </div>

      {/* Bottom tab bar */}
      <nav className="flex items-stretch" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        {TABS.map((t) => {
          const Icon = t.icon
          const active = open && panel === t.id
          return (
            <button
              key={t.id}
              onClick={() => onTab(t.id)}
              className={`flex flex-1 flex-col items-center justify-center gap-0.5 py-1.5 text-[9.5px] font-medium transition ${
                active ? 'text-accent' : 'text-muted'
              }`}
            >
              <span
                className={`flex h-6 w-10 items-center justify-center rounded-full transition ${
                  active ? 'bg-accent/15' : ''
                }`}
              >
                <Icon size={18} />
              </span>
              {t.label}
            </button>
          )
        })}
      </nav>
    </div>
  )
}
