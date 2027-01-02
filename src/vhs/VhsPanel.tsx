import { useState } from 'react'
import { EFFECTS, defaultParams, type VhsRef } from './catalog'

/** The list of the VHS filters. Clicking one adds it to the timeline as a layer. */
export default function VhsPanel({ onAdd }: { onAdd: (ref: VhsRef, name: string, isTransition: boolean) => void }) {
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const shown = EFFECTS.filter((e) => !q || `${e.id} ${e.name} ${e.group} ${e.about}`.toLowerCase().includes(q))
  const groups = [...new Set(shown.map((e) => e.group))]

  return (
    <div className="flex flex-col gap-2 p-2">
      <input className="field w-full" placeholder={`Search ${EFFECTS.length} filters`} aria-label="Search VHS filters" value={query} onChange={(e) => setQuery(e.target.value)} />
      {groups.map((group) => (
        <section key={group}>
          <h3 className="mb-1 text-[12px] font-semibold text-amber">{group}</h3>
          <div className="grid grid-cols-2 gap-1">
            {shown
              .filter((e) => e.group === group)
              .map((e) => (
                <button
                  key={e.id}
                  type="button"
                  title={e.note ? `${e.about} ${e.note}` : e.about}
                  className="border border-line bg-bg px-2 py-1.5 text-left text-[12px] leading-4 hover:border-amber"
                  onClick={() => onAdd({ id: e.id, params: defaultParams(e.id) }, e.name, e.id.startsWith('D'))}
                >
                  {e.name}
                  {e.renderer === 'reel' && <span className="block text-[10px] opacity-60">slow · choppy export</span>}
                </button>
              ))}
          </div>
        </section>
      ))}
      {!shown.length && <p className="text-[12px]">No filter matches "{query}".</p>}
      <p className="text-[11px] opacity-70">Filters from vhs-productions by Dmitry Kurash (MIT).</p>
    </div>
  )
}

