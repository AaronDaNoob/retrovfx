import { useEffect, useState, type Dispatch, type SetStateAction, lazy, Suspense } from 'react'
import { PRESETS } from '../engine/presets'
import { TEXT_COLORS, TEXT_FONTS, TEXT_STYLES } from '../engine/timelineEngine'
import {
  BITRATE_STOPS,
  COLOR_SLIDERS,
  EFFECTS,
  FPS_OPTIONS,
  defaultSettings,
  defaultValues,
  outputSize,
  type EffectId,
  type ExportSettings,
  type OsdSettings,
  type ResOption,
  type Settings,
} from '../engine/params'
import { pickMime } from '../engine/exporter'
import {
  ASPECT_RATIOS,
  getAspectDimensions,
  interpolateKeyframes,
  type AspectRatio,
  type KeyframeTarget,
  type SpeedMode,
  type TimelineClip,
  type TransitionType,
} from '../engine/timelineEngine'
import { IconCopy, IconExport, IconSplit, IconTrash } from './icons'
import { Btn, Group, IconBtn, NumField, ResetBtn, Row, Seg, Slider, Toggle } from './ui'

const VhsParams = lazy(() => import('../vhs/VhsParams'))

export type InspectorTab = 'clip' | 'adjust' | 'osd' | 'export'

interface Props {
  tab: InspectorTab
  onTab: (t: InspectorTab) => void
  s: Settings
  setS: Dispatch<SetStateAction<Settings>>
  activePreset: string | null
  setActivePreset: (id: string | null) => void
  aspect: AspectRatio
  setAspect: (a: AspectRatio) => void
  src: { w: number; h: number } | null
  duration: number
  currentTime: number
  selectedClip: TimelineClip | null
  activeLayerCount: number
  onUpdateClip: (id: string, updates: Partial<TimelineClip>) => void
  onDeleteClip: (id: string) => void
  onDuplicateClip: (id: string) => void
  onSplitClip: (id: string, time: number) => void
  onBrowseEffects: () => void
  onExport: () => void
  canExport: boolean
}

const KEYFRAME_TARGETS: { id: KeyframeTarget; label: string }[] = [
  { id: 'glitch', label: 'Glitch Mix' },
  { id: 'sat', label: 'Saturation' },
  { id: 'bright', label: 'Brightness' },
  { id: 'contrast', label: 'Contrast' },
  { id: 'ca', label: 'RGB Shift' },
  { id: 'scan', label: 'Scanlines' },
]

const TRANSITIONS: { id: TransitionType; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'dissolve', label: 'Dissolve' },
  { id: 'wipe', label: 'Tape Wipe' },
  { id: 'glitch', label: 'Glitch Cut' },
  { id: 'bloom', label: 'CRT Bloom' },
]

const SPEEDS: { id: SpeedMode; label: string }[] = [
  { id: '0.25x', label: '¼×' },
  { id: '1.0x', label: '1×' },
  { id: '4.0x', label: '4×' },
  { id: 'ramp', label: 'Ramp' },
]

const TABS: { id: InspectorTab; label: string }[] = [
  { id: 'clip', label: 'Clip' },
  { id: 'adjust', label: 'Adjust' },
  { id: 'osd', label: 'Stamp' },
  { id: 'export', label: 'Output' },
]

const fmtKbps = (i: number) => (BITRATE_STOPS[i] >= 1000 ? `${BITRATE_STOPS[i] / 1000} Mbps` : `${BITRATE_STOPS[i]} kbps`)

export default function Inspector(props: Props) {
  const {
    tab, onTab, s, setS, activePreset, setActivePreset, aspect, setAspect, src, duration, currentTime, selectedClip, activeLayerCount, onUpdateClip,
    onDeleteClip, onDuplicateClip, onSplitClip, onBrowseEffects, onExport, canExport,
  } = props

  const edit = (fn: (p: Settings) => Settings) => {
    setS(fn)
    setActivePreset(null)
  }
  const setV = (key: string, val: number, id?: EffectId) =>
    edit((p) => ({ ...p, v: { ...p.v, [key]: val }, enabled: id ? { ...p.enabled, [id]: true } : p.enabled }))
  const setOsd = <K extends keyof OsdSettings>(k: K, val: OsdSettings[K]) => edit((p) => ({ ...p, osd: { ...p.osd, [k]: val } }))
  const setExp = <K extends keyof ExportSettings>(k: K, val: ExportSettings[K]) => edit((p) => ({ ...p, exp: { ...p.exp, [k]: val } }))

  const resetColor = () => {
    const def = defaultValues()
    edit((p) => {
      const v = { ...p.v }
      for (const c of COLOR_SLIDERS) v[c.key] = def[c.key]
      return { ...p, v }
    })
  }
  const resetEffect = (id: EffectId) => {
    const def = defaultValues()
    const fx = EFFECTS.find((e) => e.id === id)!
    edit((p) => {
      const v = { ...p.v }
      for (const sl of fx.sliders) v[sl.key] = def[sl.key]
      return { ...p, enabled: { ...p.enabled, [id]: false }, v }
    })
  }

  // never leave the user on a tab that has nothing to show
  const active: InspectorTab = tab === 'clip' && !selectedClip ? 'adjust' : tab
  useEffect(() => {
    if (tab === 'clip' && !selectedClip) onTab('adjust')
  }, [tab, selectedClip, onTab])

  const [resetDone, setResetDone] = useState(false)
  useEffect(() => {
    if (!resetDone) return
    const id = window.setTimeout(() => setResetDone(false), 1400)
    return () => window.clearTimeout(id)
  }, [resetDone])

  const presetLabel = activePreset ? PRESETS.find((p) => p.id === activePreset)?.label ?? 'Custom look' : 'Custom look'
  const activeFx = EFFECTS.filter((e) => s.enabled[e.id])

  return (
    <div className="flex h-full min-h-0 flex-col bg-panel">
      {/* tab bar */}
      <div role="tablist" aria-label="Properties" className="flex h-9 shrink-0 border-b border-line">
        {TABS.map((t) => {
          const disabled = t.id === 'clip' && !selectedClip
          const on = active === t.id
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={on}
              disabled={disabled}
              onClick={() => onTab(t.id)}
              className={
                'flex-1 border-b-2 text-[12px] font-semibold ' +
                (on ? 'border-amber text-ink' : 'border-transparent text-dim hover:text-ink disabled:text-faint disabled:opacity-60 disabled:hover:text-faint')
              }
            >
              {t.label}
            </button>
          )
        })}
      </div>

      <div className="slim-scroll min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
        {/* ============================================================ CLIP */}
        {active === 'clip' && selectedClip && (
          <ClipTab
            clip={selectedClip}
            currentTime={currentTime}
            onUpdateClip={onUpdateClip}
            onDeleteClip={onDeleteClip}
            onDuplicateClip={onDuplicateClip}
            onSplitClip={onSplitClip}
          />
        )}

        {/* ============================================================ ADJUST */}
        {active === 'adjust' && (
          <>
            <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
              <span className="min-w-0 break-words text-[12px] font-semibold">{presetLabel}</span>
              <span className="tnum shrink-0 text-[12px] text-dim">{activeFx.length} FX</span>
            </div>

            <Group title={`Active effects (${activeFx.length})`} action={<button type="button" onClick={onBrowseEffects} className="text-[12px] text-dim hover:text-amber">+ Add</button>}>
              {activeLayerCount > 0 && (
                <p className="mb-2 text-[12px] leading-4 text-amber">
                  {activeLayerCount} FX layer{activeLayerCount > 1 ? 's are' : ' is'} playing at the playhead. Select one on the timeline to edit it.
                </p>
              )}
              {activeFx.length === 0 && (
                <p className="text-[12px] leading-4 text-dim">
                  No whole-video effects. Pick a look in the Looks tab, or turn on shader modules in the{' '}
                  <button
                    type="button"
                    onClick={onBrowseEffects}
                    className="font-medium text-ink underline decoration-line underline-offset-2 hover:text-amber hover:decoration-amber"
                  >
                    Tweak
                  </button>{' '}
                  tab.
                </p>
              )}
              {activeFx.map((fx, i) => (
                <details key={fx.id} open={i === 0} className="border-b border-line last:border-0">
                  <summary className="cursor-pointer py-2 text-[13px] text-ink">{fx.label}</summary>
                  <div className="pb-2 pl-3">
                    <div className="flex items-center gap-1">
                      <div className="min-w-0 flex-1">
                        <Toggle on label="Enabled" onChange={(v) => edit((p) => ({ ...p, enabled: { ...p.enabled, [fx.id]: v } }))} />
                      </div>
                      <ResetBtn onClick={() => resetEffect(fx.id)} label={`Reset ${fx.label}`} title="Turn off and reset this module's sliders" />
                    </div>
                    {fx.sliders.map((d) => (
                      <Slider key={d.key} def={d} value={s.v[d.key]} onChange={(v) => setV(d.key, v, fx.id)} />
                    ))}
                  </div>
                </details>
              ))}
            </Group>

            <Group title="Color & tone" action={<ResetBtn onClick={resetColor} label="Reset colour and tone" />}>
              {COLOR_SLIDERS.map((d) => (
                <Slider key={d.key} def={d} value={s.v[d.key]} onChange={(v) => setV(d.key, v)} />
              ))}
            </Group>

            <Group>
              <Btn
                className="w-full"
                title="Reset all active effects and color controls (Ctrl+Z to undo)"
                onClick={() => {
                  setS((p) => ({ ...defaultSettings(), exp: { ...p.exp } }))
                  setActivePreset('clean')
                  setResetDone(true)
                }}
              >
                {resetDone ? 'All effects reset' : 'Reset everything'}
              </Btn>
              {resetDone && (
                <p className="mt-1.5 text-center text-[12px] text-faint" role="status">
                  Cleared look &amp; active effects. Press Ctrl+Z to undo.
                </p>
              )}
            </Group>
          </>
        )}

        {/* ============================================================ STAMP */}
        {active === 'osd' && <OsdPanel o={s.osd} setOsd={setOsd} />}

        {/* ============================================================ EXPORT */}
        {active === 'export' && (
          <ExportPanel s={s} setExp={setExp} aspect={aspect} setAspect={setAspect} src={src} duration={duration} onExport={onExport} canExport={canExport} />
        )}
      </div>
    </div>
  )
}

// ====================================================================== clip
function ClipTab({
  clip,
  currentTime,
  onUpdateClip,
  onDeleteClip,
  onDuplicateClip,
  onSplitClip,
}: {
  clip: TimelineClip
  currentTime: number
  onUpdateClip: (id: string, updates: Partial<TimelineClip>) => void
  onDeleteClip: (id: string) => void
  onDuplicateClip: (id: string) => void
  onSplitClip: (id: string, time: number) => void
}) {
  const up = (u: Partial<TimelineClip>) => onUpdateClip(clip.id, u)
  const localTime = Math.max(0, Math.min(clip.duration, Number((currentTime - clip.start).toFixed(2))))
  const kfs = [...(clip.keyframes ?? [])].sort((a, b) => a.time - b.time)
  const liveKf = kfs.length > 0 ? interpolateKeyframes(kfs, localTime, clip.duration) : null
  const dur = clip.duration > 0 ? clip.duration : 1
  const [kfNew, setKfNew] = useState(0.8)

  return (
    <>
      <Group>
        <div className="mb-2 flex items-center gap-2">
          <input className="field min-w-0 flex-1" value={clip.name} maxLength={28} aria-label="Clip name" onChange={(e) => up({ name: e.target.value })} />
          <span className="tnum shrink-0 border border-line bg-bg px-1.5 text-[12px] leading-5 text-amber">{clip.type}</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <NumField label="Start" suffix="s" value={clip.start} onCommit={(v) => up({ start: v })} />
          <NumField label="Length" suffix="s" min={0.25} value={clip.duration} onCommit={(v) => up({ duration: v })} />
        </div>
        <div className="mt-2 flex gap-1">
          <IconBtn title="Split at playhead (S)" onClick={() => onSplitClip(clip.id, currentTime)} className="border-line"><IconSplit /></IconBtn>
          <IconBtn title="Duplicate" onClick={() => onDuplicateClip(clip.id)} className="border-line"><IconCopy /></IconBtn>
          <IconBtn title="Delete (Del)" onClick={() => onDeleteClip(clip.id)} className="border-line"><IconTrash /></IconBtn>
        </div>
      </Group>

      {clip.type === 'video' && (
        <Group title="Transform & speed">
          <Slider def={{ key: 'scale', label: 'Scale', min: 0.25, max: 2.5, step: 0.01, def: 1 }} value={clip.scale ?? 1} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => up({ scale: v })} />
          <Slider def={{ key: 'rotation', label: 'Rotation', min: -180, max: 180, step: 1, def: 0 }} value={clip.rotation ?? 0} format={(v) => `${Math.round(v)}°`} onChange={(v) => up({ rotation: v })} />
          <Slider def={{ key: 'opacity', label: 'Opacity', min: 0, max: 1, step: 0.01, def: 1 }} value={clip.opacity ?? 1} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => up({ opacity: v })} />
          <Row label="Speed">
            <Seg label="Speed" className="w-[168px]" value={clip.speedMode ?? '1.0x'} options={SPEEDS} onChange={(v) => up({ speedMode: v })} />
          </Row>
        </Group>
      )}

      {clip.vhs && (
        <Group title="Filter settings">
          <Suspense fallback={<p className="text-[12px]">Loading…</p>}>
            <VhsParams vhs={clip.vhs} onChange={(vhs) => up({ vhs })} />
          </Suspense>
        </Group>
      )}

      {clip.type === 'effect' && !clip.vhs && (
        <Group title="Look">
          <Row label="Preset">
            <select
              className="field w-40"
              aria-label="Preset look"
              value={clip.effectPresetId ?? 'vhs94'}
              onChange={(e) => {
                const p = PRESETS.find((x) => x.id === e.target.value)
                up({ effectPresetId: e.target.value, name: p ? p.label : clip.name })
              }}
            >
              {PRESETS.filter((p) => p.id !== 'clean').map((p) => (
                <option key={p.id} value={p.id}>{p.label}</option>
              ))}
            </select>
          </Row>
        </Group>
      )}

      {(clip.type === 'video' || (clip.type === 'effect' && !clip.vhs)) && (
        <Group title="Transition in">
          <Row label="Style">
            <select className="field w-40" aria-label="Transition" value={clip.transition ?? 'none'} onChange={(e) => up({ transition: e.target.value as TransitionType })}>
              {TRANSITIONS.map((t) => (
                <option key={t.id} value={t.id}>{t.label}</option>
              ))}
            </select>
          </Row>
        </Group>
      )}

      {clip.type === 'text' && (
        <Group title="Title">
          <Row label="Text">
            <input className="field w-40" aria-label="Title text" value={clip.content ?? ''} onChange={(e) => up({ content: e.target.value.toUpperCase() })} />
          </Row>
          <Row label="Font">
            <select className="field w-40" aria-label="Text font" value={clip.textFont ?? 'bitmap'} onChange={(e) => up({ textFont: e.target.value as NonNullable<typeof clip.textFont> })}>
              {TEXT_FONTS.map((x) => (
                <option key={x.id} value={x.id}>{x.label}</option>
              ))}
            </select>
          </Row>
          <Row label="Style">
            <select className="field w-40" aria-label="Text style" value={clip.textStyle ?? 'shadow'} onChange={(e) => up({ textStyle: e.target.value as NonNullable<typeof clip.textStyle> })}>
              {TEXT_STYLES.map((x) => (
                <option key={x.id} value={x.id}>{x.label}</option>
              ))}
            </select>
          </Row>
          <Row label="Colour">
            <select className="field w-40" aria-label="Text colour" value={clip.textColor ?? 'white'} onChange={(e) => up({ textColor: e.target.value as NonNullable<typeof clip.textColor> })}>
              {TEXT_COLORS.map((x) => (
                <option key={x.id} value={x.id}>{x.label}</option>
              ))}
            </select>
          </Row>
          <Row label="Size">
            <Seg label="Text size" className="w-40" value={clip.textSize ?? 2} options={[{ id: 1, label: 'S' }, { id: 2, label: 'M' }, { id: 3, label: 'L' }]} onChange={(v) => up({ textSize: v as 1 | 2 | 3 })} />
          </Row>
          <Row label="Position">
            <Seg
              label="Text position"
              className="w-40"
              value={clip.textPosition ?? 'center'}
              options={[{ id: 'top', label: 'Top' }, { id: 'center', label: 'Mid' }, { id: 'bottom', label: 'Bot' }]}
              onChange={(v) => up({ textPosition: v, textX: undefined, textY: undefined })}
            />
          </Row>
        </Group>
      )}

      {(clip.type === 'video' || clip.type === 'audio') && (
        <Group title="Audio & fades">
          <Slider def={{ key: 'volume', label: 'Clip volume', min: 0, max: 2, step: 0.05, def: 1 }} value={clip.volume ?? 1} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => up({ volume: v })} />
          <Slider def={{ key: 'fadeIn', label: 'Fade in', min: 0, max: 3, step: 0.1, def: 0 }} value={clip.fadeIn ?? 0} format={(v) => `${v.toFixed(1)}s`} onChange={(v) => up({ fadeIn: v })} />
          <Slider def={{ key: 'fadeOut', label: 'Fade out', min: 0, max: 3, step: 0.1, def: 0 }} value={clip.fadeOut ?? 0} format={(v) => `${v.toFixed(1)}s`} onChange={(v) => up({ fadeOut: v })} />
        </Group>
      )}

      {(clip.type === 'video' || clip.type === 'effect') && !clip.vhs && (
          <Group title="Keyframes" action={liveKf !== null ? <span className="tnum text-[12px] text-amber">LIVE {liveKf.toFixed(2)}</span> : undefined}>
            <Row label="Property">
              <select className="field w-40" aria-label="Keyframe property" value={clip.keyframeTarget ?? 'glitch'} onChange={(e) => up({ keyframeTarget: e.target.value as KeyframeTarget })}>
                {KEYFRAME_TARGETS.map((t) => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
              </select>
            </Row>

            {/* graph: line and dots share one coordinate system */}
            <div className="relative mt-1 h-16 overflow-hidden rounded-md border border-line bg-bg">
              <div className="absolute inset-2">
                <svg className="h-full w-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                  <defs>
                    <linearGradient id="kfFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="rgb(var(--c-amber))" stopOpacity="0.28" />
                      <stop offset="100%" stopColor="rgb(var(--c-amber))" stopOpacity="0.02" />
                    </linearGradient>
                  </defs>
                  {[0, 50, 100].map((y) => (
                    <line key={y} x1="0" x2="100" y1={y} y2={y} strokeWidth="1" vectorEffect="non-scaling-stroke" style={{ stroke: 'var(--border)' }} />
                  ))}
                  <line x1={(localTime / dur) * 100} x2={(localTime / dur) * 100} y1="0" y2="100" strokeWidth="1" vectorEffect="non-scaling-stroke" style={{ stroke: 'var(--text)', opacity: 0.45 }} />
                  {kfs.length > 1 && (
                    <>
                      <polygon
                        fill="url(#kfFill)"
                        points={`${(kfs[0].time / dur) * 100},100 ${kfs.map((k) => `${(k.time / dur) * 100},${(1 - k.value) * 100}`).join(' ')} ${(kfs[kfs.length - 1].time / dur) * 100},100`}
                      />
                      <polyline
                        fill="none"
                        strokeWidth="1.75"
                        vectorEffect="non-scaling-stroke"
                        style={{ stroke: 'var(--amber)' }}
                        points={kfs.map((k) => `${(k.time / dur) * 100},${(1 - k.value) * 100}`).join(' ')}
                      />
                    </>
                  )}
                </svg>
                {kfs.map((kf) => (
                  <button
                    key={kf.id}
                    type="button"
                    title={`t=${kf.time}s value=${kf.value} (click to remove)`}
                    aria-label={`Remove keyframe at ${kf.time} seconds`}
                    onClick={() => up({ keyframes: (clip.keyframes ?? []).filter((k) => k.id !== kf.id) })}
                    style={{ left: `${(kf.time / dur) * 100}%`, top: `${(1 - kf.value) * 100}%` }}
                    className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[1px] border border-ink bg-amber shadow-sm transition-transform hover:scale-125"
                  />
                ))}
              </div>
              {kfs.length === 0 && <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-[12px] text-faint">No keyframes</span>}
            </div>

            <Slider def={{ key: 'kfValue', label: 'Value for new keyframe', min: 0, max: 1, step: 0.01, def: 0.8 }} value={kfNew} onChange={setKfNew} />
            <div className="flex gap-1">
              <Btn
                className="flex-1"
                onClick={() => {
                  const next = [
                    ...(clip.keyframes ?? []).filter((k) => Math.abs(k.time - localTime) > 0.05),
                    { id: `kf-${Date.now()}`, time: localTime, value: Number(kfNew.toFixed(2)) },
                  ].sort((a, b) => a.time - b.time)
                  up({ keyframes: next })
                }}
              >
                + Key @ {localTime.toFixed(1)}s
              </Btn>
              <Btn
                title="Ramp up then down over the clip"
                onClick={() => {
                  const d = clip.duration || 4
                  up({
                    keyframes: [
                      { id: `kf-a-${Date.now()}`, time: 0, value: 0 },
                      { id: `kf-b-${Date.now()}`, time: Number((d * 0.5).toFixed(2)), value: 1 },
                      { id: `kf-c-${Date.now()}`, time: Number(d.toFixed(2)), value: 0 },
                    ],
                  })
                }}
              >
                0→1→0
              </Btn>
              {kfs.length > 0 && <Btn onClick={() => up({ keyframes: [] })}>Clear</Btn>}
            </div>
          </Group>
      )}
    </>
  )
}

// ====================================================================== stamp
function OsdPanel({ o, setOsd }: { o: OsdSettings; setOsd: <K extends keyof OsdSettings>(k: K, v: OsdSettings[K]) => void }) {
  return (
    <>
      <Group>
        <Toggle bold on={o.on} label="Camcorder overlay" onChange={(v) => setOsd('on', v)} />
        <p className="mt-1 text-[12px] leading-4 text-faint">Burns a PLAY / REC mark, battery, date and time into the picture.</p>
      </Group>
      <div className={o.on ? '' : 'pointer-events-none opacity-40'} aria-disabled={!o.on}>
        <Group title="Transport">
          <Toggle on={o.showMode} label="Show mode (PLAY ▶ / REC ●)" onChange={(v) => setOsd('showMode', v)} />
          <Row label="Mode">
            <select className="field w-36" aria-label="Mode" value={o.mode} onChange={(e) => setOsd('mode', e.target.value as OsdSettings['mode'])}>
              <option value="auto">Follow playback</option>
              <option value="play">PLAY</option>
              <option value="rec">REC</option>
              <option value="pause">PAUSE</option>
              <option value="stop">STOP</option>
            </select>
          </Row>
          <Row label="Label">
            <input className="field w-36" aria-label="Label" maxLength={18} placeholder="CAM 01" value={o.label} onChange={(e) => setOsd('label', e.target.value)} />
          </Row>
          <Toggle on={o.showCounter} label="Tape counter" onChange={(v) => setOsd('showCounter', v)} />
        </Group>
        <Group title="Battery">
          <Toggle on={o.showBattery} label="Battery icon" onChange={(v) => setOsd('showBattery', v)} />
          <Row label="Level">
            <select className="field w-36" aria-label="Battery level" value={o.battery} onChange={(e) => setOsd('battery', parseInt(e.target.value, 10))}>
              <option value={3}>Full</option>
              <option value={2}>Two bars</option>
              <option value={1}>One bar</option>
              <option value={0}>Empty (blinks)</option>
            </select>
          </Row>
        </Group>
        <Group title="Date & time">
          <Toggle on={o.showDate} label="Date stamp" onChange={(v) => setOsd('showDate', v)} />
          <Row label="Date">
            <input type="date" className="field w-36" aria-label="Date" value={o.date} onChange={(e) => e.target.value && setOsd('date', e.target.value)} />
          </Row>
          <Row label="Format">
            <select className="field w-36" aria-label="Date format" value={o.dateFmt} onChange={(e) => setOsd('dateFmt', e.target.value as OsdSettings['dateFmt'])}>
              <option value="mon">JUL 14 1999</option>
              <option value="us">07/14/1999</option>
              <option value="iso">1999.07.14</option>
            </select>
          </Row>
          <Toggle on={o.showTime} label="Time stamp" onChange={(v) => setOsd('showTime', v)} />
          <Row label="Start time">
            <input
              type="time"
              step={1}
              className="field w-36"
              aria-label="Start time"
              value={o.time}
              onChange={(e) => e.target.value && setOsd('time', e.target.value.length === 5 ? e.target.value + ':00' : e.target.value)}
            />
          </Row>
          <Toggle on={o.runClock} label="Clock runs with playback" onChange={(v) => setOsd('runClock', v)} />
        </Group>
        <Group title="Style">
          <Row label="Colour">
            <Seg
              label="Overlay colour"
              className="w-36"
              value={o.color}
              options={[{ id: 'white', label: 'White' }, { id: 'amber', label: 'Red' }, { id: 'green', label: 'Green' }]}
              onChange={(v) => setOsd('color', v)}
            />
          </Row>
          <Row label="Size">
            <Seg label="Overlay size" className="w-36" value={o.size} options={[{ id: 1, label: 'S' }, { id: 2, label: 'M' }, { id: 3, label: 'L' }]} onChange={(v) => setOsd('size', v as OsdSettings['size'])} />
          </Row>
        </Group>
      </div>
    </>
  )
}

// ====================================================================== export
function ExportPanel({
  s,
  setExp,
  aspect,
  setAspect,
  src,
  duration,
  onExport,
  canExport,
}: {
  s: Settings
  setExp: <K extends keyof ExportSettings>(k: K, v: ExportSettings[K]) => void
  aspect: AspectRatio
  setAspect: (a: AspectRatio) => void
  src: { w: number; h: number } | null
  duration: number
  onExport: () => void
  canExport: boolean
}) {
  const baseOut = src ? outputSize(src.w, src.h, s.exp.res) : null
  const out = baseOut ? getAspectDimensions(baseOut.w, baseOut.h, aspect) : null
  const estMB = duration > 0 ? (BITRATE_STOPS[s.exp.bitrateIdx] * 1000 * duration) / 8 / 1024 / 1024 : 0
  const mp4OK = pickMime('mp4') !== null
  const webmOK = pickMime('webm') !== null

  return (
    <>
      <Group title="Picture">
        <Row label="Aspect ratio">
          <select className="field w-36" aria-label="Aspect ratio" value={aspect} onChange={(e) => setAspect(e.target.value as AspectRatio)}>
            {ASPECT_RATIOS.map((a) => (
              <option key={a.id} value={a.id}>{a.label}</option>
            ))}
          </select>
        </Row>
        <Row label="Resolution">
          <select className="field w-36" aria-label="Resolution" value={s.exp.res} onChange={(e) => setExp('res', e.target.value as ResOption)}>
            <option value="source">Source (max 1080p)</option>
            <option value="480">480p</option>
            <option value="360">360p</option>
            <option value="240">240p</option>
            <option value="144">144p</option>
          </select>
        </Row>
        <Row label="Output size">
          <span className="tnum text-[12px] text-ink">{out ? `${out.w}×${out.h}` : '—'}</span>
        </Row>
        <Row label="Frame rate">
          <select className="field w-36" aria-label="Frame rate" value={s.exp.fps} onChange={(e) => setExp('fps', parseInt(e.target.value, 10))}>
            {FPS_OPTIONS.map((f) => (
              <option key={f} value={f}>{f} fps</option>
            ))}
          </select>
        </Row>
      </Group>

      <Group title="Compression">
        <Slider
          def={{ key: 'bitrate', label: 'Video bitrate', min: 0, max: BITRATE_STOPS.length - 1, step: 1, def: BITRATE_STOPS.length - 1 }}
          value={s.exp.bitrateIdx}
          format={fmtKbps}
          onChange={(i) => setExp('bitrateIdx', i)}
        />
        <p className="text-[12px] leading-4 text-faint">Drop the bitrate and resolution for authentic low-bitrate web-rip artifacts.</p>
      </Group>

      <Group title="File">
        <Row label="Container">
          <select className="field w-36" aria-label="Container" value={s.exp.format} onChange={(e) => setExp('format', e.target.value as ExportSettings['format'])}>
            <option value="mp4">MP4{mp4OK ? '' : ' (will use WebM)'}</option>
            <option value="webm">WebM{webmOK ? '' : ' (unsupported)'}</option>
          </select>
        </Row>
        <Row label="File name">
          <input className="field w-36" aria-label="File name" value={s.exp.name} onChange={(e) => setExp('name', e.target.value.replace(/[\\/:*?"<>|]/g, '_'))} />
        </Row>
        <Row label="Est. size">
          <span className="tnum text-[12px] text-ink">{estMB > 0 ? `≈ ${estMB.toFixed(1)} MB` : '—'}</span>
        </Row>
      </Group>

      <Group>
        <Btn primary className="h-9 w-full" onClick={onExport} disabled={!canExport}>
          <IconExport /> Export video
        </Btn>
        <p className="mt-2 text-[12px] leading-4 text-faint">
          Records the processed picture and original audio in real time, so a 30 s clip takes about 30 s. Keep this tab in the foreground.
        </p>
      </Group>
    </>
  )
}
