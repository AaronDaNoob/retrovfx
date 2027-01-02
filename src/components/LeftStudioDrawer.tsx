import { lazy, Suspense, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react'
import { PRESETS, applyPreset } from '../engine/presets'
import { EFFECTS, defaultSettings, type Settings } from '../engine/params'
import { type TimelineClip, type TextFontId, TEXT_FONTS } from '../engine/timelineEngine'
import {
  IconChevLeft,
  IconChevRight,
  IconClose,
  IconExport,
  IconFilm,
  IconFx,
  IconImport,
  IconLooks,
  IconMute,
  IconPlus,
  IconSearch,
  IconSparkle,
  IconText,
  IconVolume,
  IconWave,
} from './icons'
import FontPicker from './FontPicker'
import TitleBrowser from './TitleBrowser'
import { Btn, Group, IconBtn, Slider, Toggle } from './ui'

const VhsPanel = lazy(() => import('../vhs/VhsPanel'))

export type StudioTab = 'media' | 'filters' | 'vhs' | 'effects' | 'text' | 'audio'
type LookCat = 'all' | 'vhs' | 'crt' | 'film' | 'glitch' | 'cam' | 'digicore' | 'cameras'

type EffectFilter = 'all' | 'analog' | 'optics' | 'color' | 'stylize'

const LOOK_CATS: { id: LookCat; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'vhs', label: 'VHS' },
  { id: 'crt', label: 'CRT' },
  { id: 'film', label: 'Film' },
  { id: 'glitch', label: 'Glitch' },
  { id: 'cam', label: 'Cam' },
  { id: 'digicore', label: 'Digicore' },
  { id: 'cameras', label: 'Cameras' },
]

const EFFECT_FILTERS: { id: EffectFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'analog', label: 'Analog' },
  { id: 'optics', label: 'Optics' },
  { id: 'color', label: 'Color' },
  { id: 'stylize', label: 'Stylize' },
]

function matchLookCat(p: (typeof PRESETS)[number], cat: LookCat): boolean {
  if (cat === 'all') return true
  const hay = `${p.id} ${p.label} ${p.note}`.toLowerCase()
  if (cat === 'vhs') return /vhs|tape|cassette|vcr|betamax|quadra/.test(hay)
  if (cat === 'crt') return /crt|ntsc|scanline|arcade|broadcast|monitor|space/.test(hay)
  if (cat === 'film') return /super8|super-8|16mm|film|noir|warm|mono|newsreel|velvet/.test(hay)
  if (cat === 'glitch') return /glitch|cyber|psychedelic|acid|prism|holographic|thermal|static|eclipse|solar/.test(hay)
  if (cat === 'cam') return /hi8|minidv|camcorder|webcam|surveillance|night|blue-hour/.test(hay)
  if (cat === 'digicore') return p.id.startsWith('digicore-') || p.id.startsWith('camera-') || /scenecore|angelcore|datamosh melt|evil pluggnb/.test(hay)
  if (cat === 'cameras') return p.id.startsWith('camera-') || /nintendo|3ds|dsi|iphone|smartphone|camcorder|webcam/.test(hay)
  return true
}

interface SavedPreset {
  id: string
  name: string
  s: Settings
}

const STORE_KEY = 'retrovfx.presets.v1'
function loadSaved(): SavedPreset[] {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_KEY) ?? '[]')
    if (!Array.isArray(raw)) return []
    return raw.filter((x) => x && typeof x.id === 'string' && typeof x.name === 'string' && x.s && x.s.v && x.s.enabled)
  } catch {
    return []
  }
}
function persist(list: SavedPreset[]): boolean {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(list))
    return true
  } catch {
    return false
  }
}
// merge a stored look over current defaults so older saves keep working when sliders are added
function fromSaved(prev: Settings, sp: SavedPreset): Settings {
  const base = defaultSettings()
  return {
    enabled: { ...base.enabled, ...sp.s.enabled },
    v: { ...base.v, ...sp.s.v },
    osd: { ...base.osd, ...sp.s.osd, date: prev.osd.date, time: prev.osd.time, label: prev.osd.label },
    exp: { ...base.exp, ...sp.s.exp, name: prev.exp.name, format: prev.exp.format },
  }
}

const TABS: { id: StudioTab; label: string; Icon: (p: { className?: string }) => ReactNode }[] = [
  { id: 'media', label: 'Clips', Icon: IconFilm },
  { id: 'filters', label: 'Looks', Icon: IconLooks },
  { id: 'vhs', label: 'VHS', Icon: IconSparkle },
  { id: 'effects', label: 'Tweak', Icon: IconFx },
  { id: 'text', label: 'Titles', Icon: IconText },
  { id: 'audio', label: 'Sound', Icon: IconWave },
]

interface Props {
  activeTab: StudioTab
  open: boolean
  onSelectTab: (tab: StudioTab) => void
  onToggleOpen: () => void
  s: Settings
  setS: Dispatch<SetStateAction<Settings>>
  activePreset: string | null
  setActivePreset: (id: string | null) => void
  hasVideo: boolean
  fileName: string
  src: { w: number; h: number } | null
  out: { w: number; h: number } | null
  duration: number
  currentTime: number
  exporting: boolean
  onPickMedia: () => void
  onLoadSample: () => void
  onRemoveMedia: () => void
  onLoadLut: (file: File) => void
  onClearLut: () => void
  lutInfo: string | null
  muted: boolean
  onToggleMute: () => void
  volume: number
  onVolume: (v: number) => void
  onAddClip: (clip: TimelineClip) => void
  selectedClip: TimelineClip | null
  onUpdateClip: (id: string, updates: Partial<TimelineClip>) => void
  thumbSrc: string | null
  lookThumbs: Record<string, string>
  onEditOsd: () => void
  onEditParams: () => void
}

export default function LeftStudioDrawer(props: Props) {
  const {
    activeTab, open, onSelectTab, onToggleOpen, s, setS, activePreset, setActivePreset, hasVideo, fileName, src, out, duration, currentTime,
    exporting, onPickMedia, onLoadSample, onRemoveMedia, onLoadLut, onClearLut, lutInfo, muted, onToggleMute, volume, onVolume, onAddClip, selectedClip, onUpdateClip,
    thumbSrc, lookThumbs, onEditOsd, onEditParams,
  } = props

  const [presetQuery, setPresetQuery] = useState('')
  const [lookCat, setLookCat] = useState<LookCat>('all')
  const [effectFilter, setEffectFilter] = useState<EffectFilter>('all')
  const [showAllModules, setShowAllModules] = useState(true)
  const [saved, setSaved] = useState<SavedPreset[]>(loadSaved)
  const [saveName, setSaveName] = useState('')
  const [saveNote, setSaveNote] = useState<string | null>(null)
  const [customTitle, setCustomTitle] = useState('RETROVFX LAB')
  const [pickedFont, setPickedFont] = useState<TextFontId>('bitmap')
  // with a title selected, the text box edits that title
  const editing = selectedClip?.type === 'text' ? selectedClip : null
  const titleText = editing ? (editing.content ?? '') : customTitle
  const importRef = useRef<HTMLInputElement>(null)
  const lutInputRef = useRef<HTMLInputElement>(null)

  const edit = (fn: (p: Settings) => Settings) => {
    setActivePreset(null)
    setS(fn)
  }
  // floor (not round) so a clip added at the playhead is always active on that exact frame
  const at = () => Math.floor(currentTime * 100) / 100

  const savePreset = () => {
    const name = saveName.trim().slice(0, 28)
    if (!name) {
      setSaveNote('Give the look a name first.')
      return
    }
    const next = [...saved.filter((x) => x.name !== name), { id: 'u' + Date.now(), name, s: { ...s, exp: { ...s.exp } } }]
    if (persist(next)) {
      setSaved(next)
      setSaveName('')
      setSaveNote(`Saved "${name}" in this browser.`)
    } else setSaveNote('Could not save: browser storage is unavailable or full.')
  }

  const removeSaved = (id: string) => {
    const next = saved.filter((x) => x.id !== id)
    persist(next)
    setSaved(next)
  }

  const exportPreset = (sp: SavedPreset) => {
    const blob = new Blob([JSON.stringify({ format: 'retrovfx-preset', version: 1, name: sp.name, settings: sp.s }, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${sp.name.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'retrovfx-preset'}.retrovfx.json`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
  }

  const importPreset = (file: File | undefined) => {
    if (!file) return
    void file.text().then((text) => {
      try {
        const parsed = JSON.parse(text) as { format?: string; name?: string; settings?: Settings }
        const raw = parsed.format === 'retrovfx-preset' && parsed.settings ? parsed.settings : (parsed as unknown as Settings)
        if (!raw || !raw.v || !raw.enabled) throw new Error('bad')
        const name = (parsed.name || file.name.replace(/\.retrovfx\.json$|\.json$/i, '')).trim().slice(0, 28) || 'Imported'
        const sp: SavedPreset = { id: 'u' + Date.now(), name, s: raw }
        const next = [...saved.filter((x) => x.name !== name), sp]
        const ok = persist(next)
        setSaved(next)
        setActivePreset(null)
        setS((p) => fromSaved(p, sp))
        setSaveNote(ok ? `Imported "${name}".` : `Imported "${name}" (could not store it in this browser).`)
      } catch {
        setSaveNote('Could not read that look file.')
      }
    })
  }

  const q = presetQuery.trim().toLowerCase()
  const filteredPresets = PRESETS.filter((p) => {
    if (!matchLookCat(p, lookCat)) return false
    return !q || p.label.toLowerCase().includes(q) || p.note.toLowerCase().includes(q) || p.id.toLowerCase().includes(q)
  })
  const o = s.osd
  const activeTabDef = TABS.find((t) => t.id === activeTab)!

  return (
    <div className="relative flex h-full shrink-0 border-r border-line bg-panel">
      {/* ---------------------------------------------- tool rail */}
      <nav aria-label="Studio tools" className="flex w-14 shrink-0 flex-col items-stretch border-r border-line bg-panel py-1">
        {TABS.map((t) => {
          const isAct = activeTab === t.id && open
          return (
            <button
              key={t.id}
              type="button"
              aria-pressed={isAct}
              onClick={() => {
                if (activeTab === t.id) onToggleOpen()
                else {
                  onSelectTab(t.id)
                  if (!open) onToggleOpen()
                }
              }}
              className={
                'flex flex-col items-center justify-center gap-1 border-l-2 py-2.5 text-[12px] font-semibold ' +
                (isAct ? 'border-amber bg-raised text-amber' : 'border-transparent text-dim hover:bg-raised hover:text-ink')
              }
            >
              <t.Icon className="h-[18px] w-[18px]" />
              <span>{t.label}</span>
            </button>
          )
        })}
        <div className="flex-1" />
        <IconBtn title={open ? 'Collapse panel' : 'Expand panel'} onClick={onToggleOpen} className="mx-auto mb-1">
          {open ? <IconChevLeft /> : <IconChevRight />}
        </IconBtn>
      </nav>

      {/* ---------------------------------------------- panel (overlay on small screens, docked on lg) */}
      {open && (
        <div className="absolute inset-y-0 left-14 z-30 flex w-[300px] flex-col border-r border-line bg-panel lg:static lg:z-auto">
          <div className="flex h-9 shrink-0 items-center justify-between border-b border-line px-3">
            <span className="flex items-center gap-2 text-[12px] font-semibold text-ink">
              <activeTabDef.Icon className="h-3.5 w-3.5 text-amber" />
              {activeTabDef.label}
            </span>
            <IconBtn title="Hide panel" onClick={onToggleOpen}>
              <IconChevLeft />
            </IconBtn>
          </div>

          <div className="slim-scroll min-h-0 flex-1 overflow-y-auto">
            {/* ------------------------------------------ MEDIA */}
            {activeTab === 'media' && (
              <div>
                <Group>
                  <button
                    type="button"
                    onClick={onPickMedia}
                    disabled={exporting}
                    className="flex w-full items-center gap-3 border border-dashed border-strong p-3 text-left hover:border-amber hover:bg-amber/10 disabled:opacity-50"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center border border-line text-amber">
                      <IconImport className="h-[18px] w-[18px]" />
                    </span>
                    <span className="min-w-0">
                      <b className="block text-[12px] font-semibold">{hasVideo ? 'Replace media' : 'Import media'}</b>
                      <small className="tnum block text-[12px] text-faint">MP4 · MOV · M4V · WEBM · or drop a file</small>
                    </span>
                  </button>
                  <div className="mt-2 flex gap-1.5">
                    <Btn onClick={onLoadSample} disabled={exporting} className="flex-1">Sample clip</Btn>
                    {hasVideo && <Btn onClick={onRemoveMedia} disabled={exporting}>Remove</Btn>}
                  </div>
                </Group>

                <Group title="Project media">
                  {hasVideo ? (
                    <div className="flex items-stretch gap-2 border border-line bg-bg p-2">
                      <div className="relative h-[54px] w-[72px] shrink-0 overflow-hidden border border-line bg-stage">
                        {thumbSrc && <img src={thumbSrc} alt="" className="h-full w-full object-cover" />}
                      </div>
                      <div className="flex min-w-0 flex-1 flex-col justify-between">
                        <div className="truncate text-[12px] font-medium" title={fileName}>{fileName || 'Untitled'}</div>
                        <div className="tnum text-[12px] text-dim">
                          {src ? `${src.w}×${src.h}` : '—'} · {duration > 0 ? `${duration.toFixed(1)}s` : '—'}
                        </div>
                      </div>
                      <IconBtn
                        title="Add another copy to the timeline at the playhead"
                        disabled={exporting}
                        className="self-center"
                        onClick={() =>
                          onAddClip({
                            id: `video-${Date.now()}`,
                            name: 'Video Segment',
                            start: at(),
                            duration: duration > 0 ? Math.min(8, Math.floor(duration * 100) / 100) : 6,
                            type: 'video',
                            track: 0,
                            keyframes: [],
                            keyframeTarget: 'glitch',
                            transition: 'none',
                            speedMode: '1.0x',
                          })
                        }
                      >
                        <IconPlus />
                      </IconBtn>
                    </div>
                  ) : (
                    <p className="border border-line bg-bg p-3 text-[12px] leading-4 text-dim">Nothing imported yet. Import a clip or load the sample to start.</p>
                  )}
                  <dl className="tnum mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[12px]">
                    <dt className="text-dim">Source</dt>
                    <dd className="text-right">{src ? `${src.w}×${src.h}` : '—'}</dd>
                    <dt className="text-dim">Output</dt>
                    <dd className="text-right">{out ? `${out.w}×${out.h}` : '—'}</dd>
                    <dt className="text-dim">Processing</dt>
                    <dd className="text-right text-green">Local, no upload</dd>
                  </dl>
                </Group>
              </div>
            )}

            {/* ------------------------------------------ LOOKS */}
            {activeTab === 'filters' && (
              <div>
                <Group>
                  <label className="relative block">
                    <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-dim"><IconSearch className="h-3.5 w-3.5" /></span>
                    <input
                      type="search"
                      value={presetQuery}
                      onChange={(e) => setPresetQuery(e.target.value)}
                      placeholder={`Search ${PRESETS.length} looks`}
                      className="field w-full pl-9"
                      aria-label="Search looks"
                    />
                  </label>
                  <div className="mt-2 flex flex-wrap gap-1" role="group" aria-label="Filter looks by category">
                    {LOOK_CATS.map((cat) => {
                      const activeCat = lookCat === cat.id
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          aria-pressed={activeCat}
                          onClick={() => setLookCat(cat.id)}
                          className={
                            'tnum rounded-md border px-1.5 py-0.5 text-[12px] font-semibold transition-colors ' +
                            (activeCat
                              ? 'border-amber bg-amber/15 text-amber'
                              : 'border-line bg-bg text-dim hover:border-strong hover:text-ink')
                          }
                        >
                          {cat.label}
                        </button>
                      )
                    })}
                  </div>
                  {!hasVideo && <p className="mt-2 text-[12px] leading-4 text-faint">Sample previews shown. Drop a video to preview on your footage.</p>}
                </Group>

                <Group title={`Looks (${filteredPresets.length})`}>
                  {filteredPresets.length === 0 && <p className="text-[12px] text-dim">No look matches “{presetQuery}”.</p>}
                  <div className="grid grid-cols-2 gap-x-2 gap-y-3">
                    {filteredPresets.map((p) => {
                      const sel = activePreset === p.id
                      const thumb = lookThumbs[p.id]
                      return (
                        <div key={p.id} title={p.note} className={'group relative overflow-hidden rounded-sm border-2 ' + (sel ? 'border-amber' : 'border-transparent hover:border-strong')}>
                          <button
                            type="button"
                            aria-pressed={sel}
                            onClick={() => {
                              setS((prev) => applyPreset(prev, p))
                              setActivePreset(p.id)
                            }}
                            className="block w-full text-left"
                          >
                            <span className="relative block aspect-video w-full overflow-hidden bg-stage">
                              {thumb ? (
                                <img src={thumb} alt="" className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.04]" />
                              ) : (
                                <span
                                  className="block h-full w-full"
                                  style={{
                                    background: 'linear-gradient(135deg, #1b2230 0%, #6d3a55 48%, #c98657 100%)',
                                  }}
                                />
                              )}
                            </span>
                            <span className="block px-1.5 pb-1.5 pt-1">
                              <span className={'block truncate text-[12px] font-medium ' + (sel ? 'text-amber' : 'text-ink')}>{p.label}</span>
                            </span>
                          </button>
                          {p.id !== 'clean' && (
                            <button
                              type="button"
                              title={`Add “${p.label}” as an FX layer at the playhead`}
                              aria-label={`Add ${p.label} as an FX layer`}
                              onClick={() =>
                                onAddClip({
                                  id: `fx-${p.id}-${Date.now()}`,
                                  name: p.label,
                                  start: at(),
                                  duration: duration || 4,
                                  type: 'effect',
                                  track: 1, // App picks the real row
                                  effectPresetId: p.id,
                                  transition: 'none',
                                })
                              }
                              className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-md border border-line bg-bg/90 text-ink transition-colors hover:border-amber hover:text-amber"
                            >
                              <IconPlus className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      )
                    })}
                  </div>
                  <p className="mt-2 text-[12px] leading-4 text-faint">Click to apply to the whole video. Use + to drop it onto the FX track.</p>
                </Group>

                <Group title="My looks">
                  {saved.length === 0 && <p className="mb-2 text-[12px] leading-4 text-faint">None yet. Tweak the sliders, then save the current look.</p>}
                  {saved.length > 0 && (
                    <ul className="mb-2 space-y-1">
                      {saved.map((sp) => (
                        <li key={sp.id} className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setActivePreset(null)
                              setS((p) => fromSaved(p, sp))
                            }}
                            className="min-h-7 min-w-0 flex-1 break-words border border-line bg-bg px-2 py-1 text-left text-[12px] hover:border-amber"
                          >
                            {sp.name}
                          </button>
                          <IconBtn title={`Export ${sp.name}`} onClick={() => exportPreset(sp)} className="border-line"><IconExport className="h-3.5 w-3.5" /></IconBtn>
                          <IconBtn title={`Delete ${sp.name}`} onClick={() => removeSaved(sp.id)} className="border-line"><IconClose className="h-3.5 w-3.5" /></IconBtn>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="flex gap-1">
                    <input ref={importRef} type="file" accept=".json,.retrovfx.json,application/json" className="hidden" onChange={(e) => { importPreset(e.target.files?.[0]); e.target.value = '' }} />
                    <input
                      className="field min-w-0 flex-1"
                      aria-label="Name for the new look"
                      placeholder="Look name"
                      maxLength={28}
                      value={saveName}
                      onChange={(e) => setSaveName(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && savePreset()}
                    />
                    <Btn onClick={savePreset}>Save</Btn>
                  </div>
                  <div className="mt-1 flex gap-1">
                    <Btn onClick={() => saved.length > 0 && exportPreset(saved[saved.length - 1])} disabled={saved.length === 0} className="flex-1">Export last</Btn>
                    <Btn onClick={() => importRef.current?.click()} className="flex-1">Import file</Btn>
                  </div>
                  {saveNote && <p className="mt-1.5 text-[12px] leading-4 text-dim" role="status">{saveNote}</p>}
                </Group>
              </div>
            )}

            {/* ------------------------------------------ EFFECTS */}
            {activeTab === 'vhs' && (
              <Suspense fallback={<p className="p-2 text-[12px]">Loading filters…</p>}>
                <VhsPanel
                  onAdd={(vhs, name, isTransition) => {
                    if (!hasVideo) return
                    // a transition starts at the playhead and is short; anything else covers the video
                    const start = isTransition ? Math.min(Math.floor(currentTime * 100) / 100, Math.max(0, duration - 0.25)) : 0
                    const length = isTransition ? Math.min(2, duration - start) : duration
                    onAddClip({
                      id: `vhs-${vhs.id}-${Date.now()}`,
                      name,
                      type: 'effect',
                      track: 1,
                      start,
                      duration: Math.floor(length * 100) / 100,
                      transition: 'none',
                      vhs,
                    })
                  }}
                />
              </Suspense>
            )}

            {activeTab === 'effects' && (
              <div>
                <Group
                  title="Shader modules"
                  action={
                    <button
                      type="button"
                      onClick={() => {
                        setS((p) => ({ ...defaultSettings(), exp: { ...p.exp } }))
                        setActivePreset('clean')
                      }}
                      className="text-[12px] text-dim hover:text-amber"
                    >
                      Reset all
                    </button>
                  }
                >
                  <div className="mb-2 flex flex-wrap gap-1">
                    {EFFECT_FILTERS.map((filter) => (
                      <button
                        key={filter.id}
                        type="button"
                        aria-pressed={effectFilter === filter.id}
                        onClick={() => setEffectFilter(filter.id)}
                        className={'rounded-md border px-1.5 py-0.5 text-[12px] ' + (effectFilter === filter.id ? 'border-amber bg-amber/15 text-amber' : 'border-line bg-bg text-dim hover:border-strong hover:text-ink')}
                      >
                        {filter.label}
                      </button>
                    ))}
                  </div>
                  <ul className="space-y-1.5">
                    {EFFECTS.filter((fx) => effectFilter === 'all' || fx.group === effectFilter).slice(0, showAllModules ? undefined : 6).map((fx) => {
                      const on = s.enabled[fx.id]
                      return (
                        <li key={fx.id} className={'rounded-md border transition-colors ' + (on ? 'border-amber/60 bg-raised' : 'border-line bg-bg hover:border-strong')}>
                          <div className="px-2.5 py-1.5">
                            <Toggle bold on={on} label={fx.label} onChange={(v) => edit((p) => ({ ...p, enabled: { ...p.enabled, [fx.id]: v } }))} />
                            <div className="mt-0.5 flex items-center justify-between text-[12px] text-faint">
                              <span className="tnum">{fx.sliders.length} {fx.sliders.length === 1 ? 'control' : 'controls'}</span>
                              {on && (
                                <button type="button" onClick={onEditParams} className="inline-flex items-center gap-0.5 font-semibold text-amber hover:underline">
                                  <IconSparkle className="h-2.5 w-2.5" /> Tune
                                </button>
                              )}
                            </div>
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                  {EFFECTS.filter((fx) => effectFilter === 'all' || fx.group === effectFilter).length > 6 && (
                    <Btn onClick={() => setShowAllModules((v) => !v)} className="mt-2 w-full">
                      {showAllModules ? 'Show fewer modules' : `Show all ${EFFECTS.filter((fx) => effectFilter === 'all' || fx.group === effectFilter).length} modules`}
                    </Btn>
                  )}
                  <p className="mt-2 border-t border-line pt-2 text-[12px] leading-4 text-faint">Every module is live in the shader pipeline. Toggle a row to turn it on, then use Tweak in the inspector for its controls.</p>
                  <Btn onClick={onEditParams} className="mt-2 w-full">Edit parameters</Btn>
                </Group>

                <Group title="Colour LUT (.cube)">
                  <input
                    ref={lutInputRef}
                    type="file"
                    accept=".cube,text/plain"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files?.[0]) onLoadLut(e.target.files[0])
                      e.target.value = ''
                    }}
                  />
                  <div className="flex gap-1">
                    <Btn onClick={() => lutInputRef.current?.click()} className="flex-1">Load .cube</Btn>
                    {(lutInfo || s.enabled.lut) && <Btn onClick={onClearLut}>Clear</Btn>}
                  </div>
                  {lutInfo && <p className="mt-1.5 break-words text-[12px] leading-4 text-amber">{lutInfo}</p>}
                </Group>
              </div>
            )}

            {/* ------------------------------------------ TEXT */}
            {activeTab === 'text' && (
              <div>
                <Group title="Title overlay">
                  <input type="text" value={titleText} onChange={(e) => {
                    const text = e.target.value.toUpperCase()
                    setCustomTitle(text)
                    if (editing) onUpdateClip(editing.id, { content: text, name: text.slice(0, 14) || 'Title' })
                  }} placeholder="Title text" aria-label="Title text" className="field mb-1.5 w-full" />
                  <Btn
                    primary
                    className="w-full"
                    onClick={() =>
                      onAddClip({
                        id: `text-${Date.now()}`,
                        name: titleText.slice(0, 14) || 'Title',
                        start: at(),
                        duration: 4,
                        type: 'text',
                        content: titleText || 'RETROVFX',
                        textFont: pickedFont,
                        textColor: 'white',
                        textSize: 2,
                        textPosition: 'center',
                        track: 2,
                      })
                    }
                  >
                    <IconPlus /> Add title @ {currentTime.toFixed(1)}s
                  </Btn>
                  <p className="mt-1.5 text-[12px] text-dim">Drag a title on the preview to move it. New titles use: {TEXT_FONTS.find((f) => f.id === pickedFont)?.label ?? pickedFont}</p>
                </Group>

                <FontPicker
                  sample={titleText || 'RETROVFX'}
                  current={selectedClip?.type === 'text' ? (selectedClip.textFont ?? 'bitmap') : undefined}
                  onPick={(font) => {
                    setPickedFont(font)
                    if (selectedClip?.type === 'text') return onUpdateClip(selectedClip.id, { textFont: font })
                    onAddClip({
                      id: `text-${Date.now()}`,
                      name: titleText.slice(0, 14) || 'Title',
                      start: at(),
                      duration: 4,
                      type: 'text',
                      content: titleText || 'RETROVFX',
                      textFont: font,
                      textColor: 'white',
                      textSize: 2,
                      textPosition: 'center',
                      track: 2,
                    })
                  }}
                />

                <TitleBrowser
                  onPick={(tpl) =>
                    onAddClip({
                      id: `text-${Date.now()}`,
                      name: tpl.name.slice(0, 24),
                      start: at(),
                      duration: 4,
                      type: 'text',
                      content: tpl.content,
                      textFont: tpl.font,
                      textStyle: tpl.style,
                      textColor: tpl.color,
                      textSize: tpl.size,
                      textPosition: tpl.pos,
                      track: 2,
                    })
                  }
                />

                <Group title="Camcorder OSD stamp">
                  <Toggle bold on={o.on} label="Show date / time / REC overlay" onChange={(v) => edit((p) => ({ ...p, osd: { ...p.osd, on: v } }))} />
                  <Btn onClick={onEditOsd} className="mt-2 w-full">Edit stamp details</Btn>
                </Group>
              </div>
            )}

            {/* ------------------------------------------ AUDIO */}
            {activeTab === 'audio' && (
              <div>
                <Group title="Preview monitor">
                  <div className="mb-2 rounded-md border border-line bg-bg p-2">
                    <div className="mb-1.5 flex items-center justify-between text-[12px] text-dim">
                      <span>Output bus</span>
                      <span className="tnum text-ink">{muted || volume === 0 ? 'SILENT' : `${Math.round(volume * 100)}%`}</span>
                    </div>
                    <div className="grid grid-cols-16 gap-0.5" style={{ gridTemplateColumns: 'repeat(16, minmax(0, 1fr))' }} aria-hidden="true">
                      {Array.from({ length: 16 }, (_, i) => {
                        const lvl = muted ? 0 : Math.round(volume * 16)
                        const lit = i < lvl
                        const hot = i >= 13
                        return (
                          <span
                            key={i}
                            className={
                              'h-2 rounded-[1px] transition-colors ' +
                              (lit ? (hot ? 'bg-amber' : 'bg-green') : 'bg-raised')
                            }
                          />
                        )
                      })}
                    </div>
                  </div>
                  <Slider
                    def={{ key: 'masterVol', label: 'Preview volume', min: 0, max: 1, step: 0.01, def: 1 }}
                    value={muted ? 0 : volume}
                    format={(v) => `${Math.round(v * 100)}%`}
                    onChange={onVolume}
                  />
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <span className="text-[12px] leading-4 text-dim">Muting only silences your speakers. The export keeps the audio.</span>
                    <Btn active={muted} onClick={onToggleMute}>
                      {muted ? <IconMute /> : <IconVolume />}
                      {muted ? 'Muted' : 'Mute'}
                    </Btn>
                  </div>
                </Group>

                <Group title="Audio cue">
                  <Btn
                    className="w-full"
                    onClick={() =>
                      onAddClip({
                        id: `audio-${Date.now()}`,
                        name: 'Audio Duck / Fade',
                        start: at(),
                        duration: 4,
                        type: 'audio',
                        track: 3,
                        volume: 1,
                        fadeIn: 0.5,
                        fadeOut: 0.5,
                      })
                    }
                  >
                    <IconPlus /> Add cue @ {currentTime.toFixed(1)}s
                  </Btn>
                  <p className="mt-2 text-[12px] leading-4 text-faint">Select a video or audio clip on the timeline, then use the Clip tab on the right for its gain and fades.</p>
                </Group>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
