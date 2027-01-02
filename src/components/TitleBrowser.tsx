import { useEffect, useState } from 'react'
import { TEXT_COLORS, TEXT_FONTS, TEXT_TEMPLATES, type TextTemplate } from '../engine/timelineEngine'
import { TITLE_CATEGORIES, TITLE_TEMPLATES, loadTitleFont } from '../engine/titles'
import { Group } from './ui'

const ALL = [...TEXT_TEMPLATES, ...TITLE_TEMPLATES]

export default function TitleBrowser({ onPick }: { onPick: (tpl: TextTemplate) => void }) {
  const [category, setCategory] = useState('Classic')
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const shown = q
    ? ALL.filter((t) => `${t.name} ${t.content} ${t.font} ${t.group}`.toLowerCase().includes(q)).slice(0, 40)
    : category === 'Classic'
      ? TEXT_TEMPLATES
      : TITLE_TEMPLATES.filter((t) => t.group === category)

  useEffect(() => {
    shown.forEach((t) => void loadTitleFont(t.font))
  }, [shown])

  return (
    <Group title={`Title styles (${ALL.length})`}>
      <select className="field mb-1.5 w-full" aria-label="Title category" value={category} onChange={(e) => { setCategory(e.target.value); setQuery('') }}>
        {['Classic', ...TITLE_CATEGORIES].map((c) => (
          <option key={c}>{c}</option>
        ))}
      </select>
      <input type="search" className="field mb-1.5 w-full" placeholder="Search all titles and fonts" aria-label="Search titles" value={query} onChange={(e) => setQuery(e.target.value)} />
      {shown.length === 0 && <p className="text-[12px] text-dim">No titles match. Try another word.</p>}
      <div className="grid grid-cols-2 gap-1">
        {shown.map((t) => (
          <button key={t.id} type="button" title={`${t.name} (${t.font})`} onClick={() => onPick(t)} className="flex h-14 min-w-0 items-center justify-center overflow-hidden border border-line bg-black px-1 text-center hover:border-amber">
            <span
              className="line-clamp-2 text-[15px] leading-5"
              style={{ fontFamily: TEXT_FONTS.find((f) => f.id === t.font)?.family, color: TEXT_COLORS.find((c) => c.id === t.color)?.hex }}
            >
              {t.content}
            </span>
          </button>
        ))}
      </div>
    </Group>
  )
}
