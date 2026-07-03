import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { ADJUSTMENT_GROUPS } from '@/lib/adjustments'
import { Slider } from './Slider'

export function AdjustmentsPanel() {
  const [open, setOpen] = useState<Record<string, boolean>>({
    light: true,
    color: true,
    detail: true,
  })

  return (
    <div className="flex flex-col gap-3">
      {ADJUSTMENT_GROUPS.map((group) => (
        <section key={group.id} className="rounded-xl border border-border bg-surface-2/40">
          <button
            onClick={() => setOpen((o) => ({ ...o, [group.id]: !o[group.id] }))}
            className="flex w-full items-center justify-between px-3 py-2.5 text-xs font-semibold uppercase tracking-wide text-muted"
          >
            {group.label}
            <ChevronDown
              size={15}
              className={`transition-transform ${open[group.id] ? '' : '-rotate-90'}`}
            />
          </button>
          {open[group.id] && (
            <div className="flex flex-col gap-4 px-3 pb-4 pt-1">
              {group.items.map((def) => (
                <Slider key={def.key} def={def} />
              ))}
            </div>
          )}
        </section>
      ))}
    </div>
  )
}
