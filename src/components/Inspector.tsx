import type { Dispatch, SetStateAction } from 'react'
import { PRESETS, applyPreset } from '../engine/presets'
import {
  BITRATE_STOPS, COLOR_SLIDERS, EFFECTS, FPS_OPTIONS, outputSize, type EffectId, type ExportSettings, type OsdSettings, type ResOption, type Settings,
} from '../engine/params'
import { pickMime } from '../engine/exporter'
import { Row, Section, Slider, Toggle } from './ui'

interface Props {
  s: Settings
  setS: Dispatch<SetStateAction<Settings>>
  activePreset: string | null
  setActivePreset: (id: string | null) => void
  src: { w: number; h: number } | null
  duration: number
}

export default function Inspector({ s, setS, activePreset, setActivePreset, src, duration }: Props) {
  const edit = (fn: (p: Settings) => Settings) => {
    setActivePreset(null)
    setS(fn)
  }
  const setV = (key: string, val: number, id?: EffectId) =>
    edit((p) => ({ ...p, v: { ...p.v, [key]: val }, enabled: id ? { ...p.enabled, [id]: true } : p.enabled }))
  const setOsd = <K extends keyof OsdSettings>(k: K, val: OsdSettings[K]) => edit((p) => ({ ...p, osd: { ...p.osd, [k]: val } }))
  const setExp = <K extends keyof ExportSettings>(k: K, val: ExportSettings[K]) => edit((p) => ({ ...p, exp: { ...p.exp, [k]: val } }))
  const o = s.osd
  const out = src ? outputSize(src.w, src.h, s.exp.res) : null
  const kbps = BITRATE_STOPS[s.exp.bitrateIdx]
  const mp4OK = !!pickMime('mp4')
  const webmOK = !!pickMime('webm')
  const estMB = duration > 0 ? (kbps * duration) / 8 / 1024 : 0

  return (
    <div className="slim-scroll h-full overflow-y-auto overflow-x-hidden">
      <Section title="Presets">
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
      </Section>

      <Section title="Analog & Tape">
        {EFFECTS.map((fx) => (
          <div key={fx.id} className="mb-2 border border-line bg-bg px-2 pb-1 pt-1 last:mb-0">
            <Toggle bold on={s.enabled[fx.id]} label={fx.label} onChange={(v) => edit((p) => ({ ...p, enabled: { ...p.enabled, [fx.id]: v } }))} />
            <div className={s.enabled[fx.id] ? '' : 'opacity-40'}>
              {fx.sliders.map((d) => (
                <Slider key={d.key} def={d} value={s.v[d.key]} onChange={(v) => setV(d.key, v, fx.id)} />
              ))}
            </div>
          </div>
        ))}
      </Section>

      <Section title="Color & Tone">
        {COLOR_SLIDERS.map((d) => (
          <Slider key={d.key} def={d} value={s.v[d.key]} onChange={(v) => setV(d.key, v)} />
        ))}
      </Section>

      <Section title="Camcorder OSD" defaultOpen={false}>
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

      <Section title="Export Settings">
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
