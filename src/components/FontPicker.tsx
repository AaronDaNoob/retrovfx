import { useEffect, useRef, useState } from 'react'
import { TEXT_FONTS, type TextFontId } from '../engine/timelineEngine'
import { FONT_GROUPS, loadTitleFont } from '../engine/titles'
import { CATALOG_CATEGORIES, catalogCategory, loadCatalog } from '../engine/fontCatalog'
import { Group } from './ui'

/** A font button that downloads its font only once it scrolls into view. */
function Tile({ font, sample, active, onPick }: { font: (typeof TEXT_FONTS)[number]; sample: string; active: boolean; onPick: () => void }) {
  const ref = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const seen = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      void loadTitleFont(font.id)
      seen.disconnect()
    })
    seen.observe(ref.current!)
    return () => seen.disconnect()
  }, [font.id])

  return (
    <button ref={ref} type="button" aria-pressed={active} onClick={onPick} className={'min-w-0 overflow-hidden border bg-black px-1.5 py-1 text-left hover:border-amber ' + (active ? 'border-amber' : 'border-line')}>
      <span className="block truncate text-[18px] leading-7 text-ink" style={{ fontFamily: font.family }}>{sample}</span>
      <span className="block truncate text-[12px] text-dim">{font.label}</span>
    </button>
  )
}

export default function FontPicker({ sample, current, onPick }: { sample: string; current?: TextFontId; onPick: (font: TextFontId) => void }) {
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState('All fonts')
  const q = query.trim().toLowerCase()
  const [limit, setLimit] = useState(60)
  const [status, setStatus] = useState('Loading more fonts…')
  useEffect(() => {
    loadCatalog().then(
      () => setStatus(''),
      () => setStatus('The full font library could not be loaded. Check your connection and reopen this tab.'),
    )
  }, [])
  useEffect(() => setLimit(60), [q, group])
  // a search looks through every font, whichever category is picked
  const shown = TEXT_FONTS.filter((f) =>
    q
      ? f.label.toLowerCase().includes(q)
      : group === 'All fonts' || (FONT_GROUPS[group]?.includes(f.family.split('"')[1]) ?? catalogCategory.get(f.family.split('"')[1]) === group),
  )

  return (
    <Group title={`Fonts (${TEXT_FONTS.length})`}>
      <p className="mb-1.5 text-[12px] text-dim">{current ? 'Click a font to change the selected title. To add another in that font, press Add title.' : 'Click a font to add your title in it.'}</p>
      <select className="field mb-1.5 w-full" aria-label="Font category" value={group} onChange={(e) => { setGroup(e.target.value); setQuery('') }}>
        {['All fonts', ...Object.keys(FONT_GROUPS), ...CATALOG_CATEGORIES].map((g) => (
          <option key={g}>{g}</option>
        ))}
      </select>
      <input type="search" className="field mb-1.5 w-full" placeholder="Search fonts" aria-label="Search fonts" value={query} onChange={(e) => setQuery(e.target.value)} />
      {status && <p className="mb-1.5 text-[12px] text-dim" role="status">{status}</p>}
      {shown.length === 0 && <p className="text-[12px] text-dim">No fonts match. Try another name.</p>}
      <div className="grid max-h-96 grid-cols-2 gap-1 overflow-y-auto">
        {shown.slice(0, limit).map((f) => (
          <Tile key={f.id} font={f} sample={sample} active={f.id === current} onPick={() => onPick(f.id)} />
        ))}
        {shown.length > limit && (
          <button type="button" onClick={() => setLimit((n) => n + 60)} className="col-span-2 border border-line py-1.5 text-[12px] font-semibold text-ink hover:border-amber">
            Show more ({shown.length - limit} left)
          </button>
        )}
      </div>
    </Group>
  )
}
