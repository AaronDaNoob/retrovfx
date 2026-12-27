import { useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { PRESETS, applyPreset } from '../engine/presets'
import {
  BITRATE_STOPS, COLOR_SLIDERS, EFFECTS, FPS_OPTIONS, defaultSettings, defaultValues, outputSize, type EffectId, type ExportSettings, type OsdSettings, type ResOption, type Settings,
} from '../engine/params'
import { pickMime } from '../engine/exporter'
import { Btn, ColorWheel, Row, Section, Slider, Toggle } from './ui'

// ---- user presets, stored only in this browser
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
// merge a stored preset over current defaults so older saves still work if sliders are added later
function fromSaved(prev: Settings, sp: SavedPreset): Settings {
  const base = defaultSettings()
  return {
    enabled: { ...base.enabled, ...sp.s.enabled },
    v: { ...base.v, ...sp.s.v },
    osd: { ...base.osd, ...sp.s.osd, date: prev.osd.date, time: prev.osd.time, label: prev.osd.label },
    exp: { ...base.exp, ...sp.s.exp, name: prev.exp.name, format: prev.exp.format },
  }
}

interface Props {
  s: Settings
  setS: Dispatch<SetStateAction<Settings>>
  activePreset: string | null
  setActivePreset: (id: string | null) => void
  src: { w: number; h: number } | null
  duration: number
  onLoadLut?: (file: File) => void
  onClearLut?: () => void
  lutInfo?: string | null
}

export default function Inspector({ s, setS, activePreset, setActivePreset, src, duration, onLoadLut, onClearLut, lutInfo }: Props) {
  const edit = (fn: (p: Settings) => Settings) => {
    setActivePreset(null)
    setS(fn)
  }
  const setV = (key: string, val: number, id?: EffectId) =>
    edit((p) => ({ ...p, v: { ...p.v, [key]: val }, enabled: id ? { ...p.enabled, [id]: true } : p.enabled }))
  const setOsd = <K extends keyof OsdSettings>(k: K, val: OsdSettings[K]) => edit((p) => ({ ...p, osd: { ...p.osd, [k]: val } }))
  const setExp = <K extends keyof ExportSettings>(k: K, val: ExportSettings[K]) => edit((p) => ({ ...p, exp: { ...p.exp, [k]: val } }))
  const [saved, setSaved] = useState<SavedPreset[]>(loadSaved)
  const [saveName, setSaveName] = useState('')
  const [saveNote, setSaveNote] = useState<string | null>(null)
  const importRef = useRef<HTMLInputElement>(null)
  const lutInputRef = useRef<HTMLInputElement>(null)
  const savePreset = () => {
    const name = saveName.trim().slice(0, 28)
    if (!name) {
      setSaveNote('Give the preset a name first.')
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
    a.click()
    URL.revokeObjectURL(url)
  }
  const importPreset = (file: File | undefined) => {
    if (!file) return
    void file.text().then((text) => {
      try {
        const parsed = JSON.parse(text) as { format?: string; name?: string; settings?: Settings }
        if (parsed.format !== 'retrovfx-preset' || !parsed.settings?.v || !parsed.settings.enabled) throw new Error('Invalid preset file')
        const base = defaultSettings()
        const imported: SavedPreset = { id: 'u' + Date.now(), name: (parsed.name || file.name.replace(/\.retrovfx\.json$/i, '')).slice(0, 28), s: { ...base, ...parsed.settings, enabled: { ...base.enabled, ...parsed.settings.enabled }, v: { ...base.v, ...parsed.settings.v }, osd: { ...base.osd, ...parsed.settings.osd }, exp: { ...base.exp, ...parsed.settings.exp } } }
        const next = [...saved.filter((x) => x.name !== imported.name), imported]
        if (!persist(next)) throw new Error('Browser storage is unavailable or full')
        setSaved(next)
        setS((prev) => fromSaved(prev, imported))
        setActivePreset(imported.id)
        setSaveNote(`Imported "${imported.name}".`)
      } catch {
        setSaveNote('That file is not a valid RetroVFX preset.')
      } finally {
        if (importRef.current) importRef.current.value = ''
      }
    })
  }
  const resetAll = () => {
    setActivePreset('clean')
    setS((p) => {
      const b = defaultSettings()
      return { ...b, osd: { ...b.osd, date: p.osd.date, time: p.osd.time, label: p.osd.label }, exp: { ...b.exp, name: p.exp.name, format: p.exp.format } }
    })
  }
  const resetEffect = (id: EffectId) => {
    const fx = EFFECTS.find((e) => e.id === id)!
    const dv = defaultValues()
    edit((p) => ({ ...p, enabled: { ...p.enabled, [id]: false }, v: { ...p.v, ...Object.fromEntries(fx.sliders.map((d) => [d.key, dv[d.key]])) } }))
  }
  const resetColor = () => {
    const dv = defaultValues()
    edit((p) => ({ ...p, v: { ...p.v, ...Object.fromEntries(COLOR_SLIDERS.map((d) => [d.key, dv[d.key]])) } }))
  }
  const o = s.osd
  const out = src ? outputSize(src.w, src.h, s.exp.res) : null
  const kbps = BITRATE_STOPS[s.exp.bitrateIdx]
  const mp4OK = !!pickMime('mp4')
  const webmOK = !!pickMime('webm')
  const estMB = duration > 0 ? (kbps * duration) / 8 / 1024 : 0

  return (
    <div className="inspector-shell slim-scroll h-full overflow-y-auto overflow-x-hidden">
      <div className="inspector-summary border-b border-line px-3 py-3">
        <div className="tnum text-[10px] uppercase tracking-[0.14em] text-dim">Properties</div>
        <div className="mt-1 flex items-end justify-between gap-3">
          <strong className="min-w-0 truncate text-[13px] font-semibold text-ink">{activePreset ? (PRESETS.find((p) => p.id === activePreset)?.label || saved.find((p) => p.id === activePreset)?.name || 'Custom setup') : 'Custom setup'}</strong>
          <span className="tnum shrink-0 text-[10px] text-faint">{Object.values(s.enabled).filter(Boolean).length} FX</span>
        </div>
        <div className="mt-2 flex gap-3 tnum text-[10px] text-faint"><span>{out ? `${out.w}×${out.h}` : 'NO OUTPUT'}</span><span>{s.exp.format.toUpperCase()}</span></div>
      </div>
      <Section title="Looks / Presets">
        <div className="flex flex-col gap-1">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setS((prev) => applyPreset(prev, p))
                setActivePreset(p.id)
              }}
              className={
                'flex h-10 flex-col items-start justify-center border border-l-2 px-2 text-left ' +
                (activePreset === p.id ? 'border-line border-l-amber bg-raised' : 'border-line border-l-line bg-transparent hover:bg-raised')
              }
            >
              <span className={'text-[11px] font-semibold leading-4 ' + (activePreset === p.id ? 'text-amber' : 'text-ink')}>{p.label}</span>
              <span className="text-[10px] leading-3 text-dim">{p.note}</span>
            </button>
          ))}
        </div>
        <p className="mt-2 text-[10px] leading-4 text-faint">Presets also set export resolution, frame rate and bitrate.</p>

        <div className="mt-3 border-t border-line pt-2">
          <div className="text-[10px] uppercase tracking-[0.08em] text-dim">My presets</div>
          {saved.length === 0 && <p className="mt-1 text-[10px] leading-4 text-faint">None yet. Save the current settings below.</p>}
          <ul className="mt-1 flex flex-col gap-1">
            {saved.map((sp) => (
              <li key={sp.id} className="flex gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setS((prev) => fromSaved(prev, sp))
                    setActivePreset(sp.id)
                  }}
                  className={'h-8 min-w-0 flex-1 truncate border border-l-2 px-2 text-left text-[11px] ' + (activePreset === sp.id ? 'border-line border-l-amber bg-raised text-amber' : 'border-line border-l-line hover:bg-raised')}
                >
                  {sp.name}
                </button>
                <button type="button" onClick={() => exportPreset(sp)} aria-label={`Export preset ${sp.name}`} title="Export preset file" className="h-8 w-8 shrink-0 border border-line text-dim hover:border-faint hover:text-ink">↓</button>
                <button type="button" onClick={() => removeSaved(sp.id)} aria-label={`Delete preset ${sp.name}`} title="Delete" className="h-8 w-8 shrink-0 border border-line text-dim hover:border-faint hover:text-ink">×</button>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex gap-1">
            <input ref={importRef} type="file" accept=".json,.retrovfx.json,application/json" className="hidden" onChange={(e) => importPreset(e.target.files?.[0])} />
            <input
              className="field min-w-0 flex-1"
              aria-label="Name for the new preset"
              placeholder="Preset name"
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
          {saveNote && <p className="mt-1 text-[10px] leading-4 text-dim" role="status">{saveNote}</p>}
        </div>
        <div className="mt-3 border-t border-line pt-2">
          <div className="text-[10px] uppercase tracking-[0.08em] text-dim">Custom 3D LUT (.cube)</div>
          <input ref={lutInputRef} type="file" accept=".cube,text/plain" className="hidden" onChange={(e) => { if (onLoadLut && e.target.files?.[0]) onLoadLut(e.target.files[0]); e.target.value = '' }} />
          <div className="mt-1 flex gap-1">
            <Btn onClick={() => lutInputRef.current?.click()} className="flex-1">Load .cube file</Btn>
            {(lutInfo || s.enabled.lut) && onClearLut && <Btn onClick={onClearLut}>Clear</Btn>}
          </div>
          {lutInfo && <p className="mt-1 text-[10px] leading-4 text-amber truncate" title={lutInfo}>{lutInfo}</p>}
        </div>
        <div className="mt-3 border-t border-line pt-2">
          <Btn onClick={resetAll} className="w-full" title="Turn all effects off and restore every slider to its default">Reset all settings</Btn>
        </div>
      </Section>

      <Section title="Image / Analog & Tape">
        {EFFECTS.map((fx) => (
          <div key={fx.id} className="mb-2 border border-line bg-bg px-2 pb-1 pt-1 last:mb-0">
            <div className="flex items-center gap-1">
              <div className="min-w-0 flex-1">
                <Toggle bold on={s.enabled[fx.id]} label={fx.label} onChange={(v) => edit((p) => ({ ...p, enabled: { ...p.enabled, [fx.id]: v } }))} />
              </div>
              <button type="button" onClick={() => resetEffect(fx.id)} className="h-6 shrink-0 px-1.5 text-[10px] uppercase tracking-[0.06em] text-dim hover:text-amber" aria-label={`Reset ${fx.label}`} title="Turn off and reset this group's sliders">Reset</button>
            </div>
            <div className={s.enabled[fx.id] ? '' : 'opacity-40'}>
              {fx.sliders.map((d) => d.key === 'asciiColor' ? (
                <div key={d.key} className="py-1"><div className="flex h-4 items-baseline justify-between"><span className="text-[11px] text-ink">{d.label}</span><ColorWheel value={s.v[d.key]} onChange={(v) => setV(d.key, v, fx.id)} /></div></div>
              ) : (
                <Slider key={d.key} def={d} value={s.v[d.key]} onChange={(v) => setV(d.key, v, fx.id)} />
              ))}
            </div>
          </div>
        ))}
      </Section>

      <Section title="Image / Color & Tone">
        <div className="flex justify-end">
          <button type="button" onClick={resetColor} className="h-5 px-1.5 text-[10px] uppercase tracking-[0.06em] text-dim hover:text-amber" aria-label="Reset color and tone">Reset</button>
        </div>
        {COLOR_SLIDERS.map((d) => (
          <Slider key={d.key} def={d} value={s.v[d.key]} onChange={(v) => setV(d.key, v)} />
        ))}
      </Section>

      <Section title="Overlay / Camcorder OSD" defaultOpen={false}>
        <Toggle bold on={o.on} label="Show overlay" onChange={(v) => setOsd('on', v)} />
        <div className={o.on ? '' : 'opacity-40'}>
          <Toggle on={o.showMode} label="Transport mode (PLAY ▶ / REC ●)" onChange={(v) => setOsd('showMode', v)} />
          <Row label="Mode">
            <select className="field w-28" value={o.mode} onChange={(e) => setOsd('mode', e.target.value as OsdSettings['mode'])}>
              <option value="auto">Follow playback</option>
              <option value="play">PLAY</option>
              <option value="rec">REC</option>
              <option value="pause">PAUSE</option>
              <option value="stop">STOP</option>
            </select>
          </Row>
          <Row label="Label">
            <input className="field w-28" maxLength={18} placeholder="CAM 01" value={o.label} onChange={(e) => setOsd('label', e.target.value)} />
          </Row>
          <Toggle on={o.showBattery} label="Battery icon" onChange={(v) => setOsd('showBattery', v)} />
          <Row label="Battery level">
            <select className="field w-28" value={o.battery} onChange={(e) => setOsd('battery', parseInt(e.target.value, 10))}>
              <option value={3}>Full</option>
              <option value={2}>Two bars</option>
              <option value={1}>One bar</option>
              <option value={0}>Empty (blink)</option>
            </select>
          </Row>
          <Toggle on={o.showDate} label="Date stamp" onChange={(v) => setOsd('showDate', v)} />
          <Row label="Date">
            <input type="date" className="field w-36" value={o.date} onChange={(e) => e.target.value && setOsd('date', e.target.value)} />
          </Row>
          <Row label="Date format">
            <select className="field w-28" value={o.dateFmt} onChange={(e) => setOsd('dateFmt', e.target.value as OsdSettings['dateFmt'])}>
              <option value="mon">JUL 14 1999</option>
              <option value="us">07/14/1999</option>
              <option value="iso">1999.07.14</option>
            </select>
          </Row>
          <Toggle on={o.showTime} label="Time stamp" onChange={(v) => setOsd('showTime', v)} />
          <Row label="Start time">
            <input type="time" step={1} className="field w-36" value={o.time} onChange={(e) => e.target.value && setOsd('time', e.target.value.length === 5 ? e.target.value + ':00' : e.target.value)} />
          </Row>
          <Toggle on={o.runClock} label="Clock runs with playback" onChange={(v) => setOsd('runClock', v)} />
          <Toggle on={o.showCounter} label="Tape counter" onChange={(v) => setOsd('showCounter', v)} />
          <Row label="Color">
            <select className="field w-28" value={o.color} onChange={(e) => setOsd('color', e.target.value as OsdSettings['color'])}>
              <option value="white">White</option>
              <option value="amber">Amber</option>
              <option value="green">Phosphor green</option>
            </select>
          </Row>
          <Row label="Size">
            <select className="field w-28" value={o.size} onChange={(e) => setOsd('size', parseInt(e.target.value, 10) as OsdSettings['size'])}>
              <option value={1}>Small</option>
              <option value={2}>Medium</option>
              <option value={3}>Large</option>
            </select>
          </Row>
        </div>
      </Section>

      <Section title="Output / Export Settings">
        <Row label="Resolution">
          <select className="field w-36" value={s.exp.res} onChange={(e) => setExp('res', e.target.value as ResOption)}>
            <option value="source">Source (max 1080p)</option>
            <option value="480">480p</option>
            <option value="360">360p</option>
            <option value="240">240p</option>
            <option value="144">144p</option>
          </select>
        </Row>
        <Row label="Output size">
          <span className="tnum text-[11px] text-ink">{out ? `${out.w}×${out.h}` : '—'}</span>
        </Row>
        <Slider
          def={{ key: 'bitrate', label: 'Video bitrate', min: 0, max: BITRATE_STOPS.length - 1, step: 1, def: BITRATE_STOPS.length - 1 }}
          value={s.exp.bitrateIdx}
          format={(i) => (BITRATE_STOPS[i] >= 1000 ? `${BITRATE_STOPS[i] / 1000} Mbps` : `${BITRATE_STOPS[i]} kbps`)}
          onChange={(i) => setExp('bitrateIdx', i)}
        />
        <Row label="Frame rate">
          <select className="field w-36" value={s.exp.fps} onChange={(e) => setExp('fps', parseInt(e.target.value, 10))}>
            {FPS_OPTIONS.map((f) => (
              <option key={f} value={f}>{f} fps</option>
            ))}
          </select>
        </Row>
        <Row label="Container">
          <select className="field w-36" value={s.exp.format} onChange={(e) => setExp('format', e.target.value as ExportSettings['format'])}>
            <option value="mp4">MP4{mp4OK ? '' : ' (unsupported)'}</option>
            <option value="webm">WebM{webmOK ? '' : ' (unsupported)'}</option>
          </select>
        </Row>
        <Row label="File name">
          <input className="field w-36" value={s.exp.name} onChange={(e) => setExp('name', e.target.value.replace(/[\\/:*?"<>|]/g, '_'))} />
        </Row>
        <Row label="Est. size">
          <span className="tnum text-[11px] text-ink">{estMB > 0 ? `≈ ${estMB.toFixed(1)} MB` : '—'}</span>
        </Row>
        <p className="mt-1 text-[10px] leading-4 text-faint">
          Export records the processed canvas plus the original audio in real time (1× speed), so a 30 s clip takes about 30 s. Keep this tab in the foreground.
          {!mp4OK && s.exp.format === 'mp4' ? ' MP4 recording is not supported by this browser; WebM will be used instead.' : ''}
        </p>
      </Section>
    </div>
  )
}
