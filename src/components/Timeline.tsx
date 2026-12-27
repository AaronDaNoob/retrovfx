import React, { useEffect, useState } from 'react'
import {
  calculatePlaybackRate,
  interpolateKeyframes,
  type Keyframe,
  type KeyframeTarget,
  type SpeedMode,
  type TimelineClip,
  type TransitionType,
} from '../engine/timelineEngine'

export type { Keyframe, KeyframeTarget, SpeedMode, TimelineClip, TransitionType }

const KEYFRAME_TARGETS: { id: KeyframeTarget; label: string }[] = [
  { id: 'glitch', label: 'Glitch Intensity' },
  { id: 'sat', label: 'Saturation' },
  { id: 'bright', label: 'Brightness' },
  { id: 'contrast', label: 'Contrast' },
  { id: 'ca', label: 'RGB Shift (CA)' },
  { id: 'scan', label: 'Scanlines' },
]

const TRANSITIONS: { id: TransitionType; label: string; note: string }[] = [
  { id: 'none', label: 'NONE', note: 'Hard cut' },
  { id: 'dissolve', label: 'DISSOLVE', note: 'Cross fade' },
  { id: 'wipe', label: 'WIPE', note: 'Tape tear wipe' },
  { id: 'glitch', label: 'GLITCH', note: 'RGB signal cut' },
  { id: 'bloom', label: 'BLOOM', note: 'CRT flash' },
]

const SPEEDS: { id: SpeedMode; label: string; note: string }[] = [
  { id: '0.25x', label: '0.25x', note: 'Slow-Mo' },
  { id: '1.0x', label: '1.0x', note: 'Realtime' },
  { id: '4.0x', label: '4.0x', note: 'Fast Fwd' },
  { id: 'ramp', label: 'RAMP', note: '0.5x ↔ 2.5x' },
]

export const Timeline: React.FC<{
  clips: TimelineClip[]
  currentTime?: number
  duration?: number
  playing?: boolean
  onTogglePlay?: () => void
  onSeek?: (time: number) => void
  onAddClip: (clip: TimelineClip) => void
  onUpdateClip: (id: string, updates: Partial<TimelineClip>) => void
  onDeleteClip?: (id: string) => void
  onSplitClip?: (id: string, splitTime: number) => void
}> = ({
  clips,
  currentTime = 0,
  duration = 0,
  playing = false,
  onTogglePlay,
  onSeek,
  onAddClip,
  onUpdateClip,
  onDeleteClip,
  onSplitClip,
}) => {
  const [activeTab, setActiveTab] = useState<'timeline' | 'text' | 'keyframes' | 'transitions' | 'speed'>('timeline')
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null)
  const [customTitle, setCustomTitle] = useState('RETROVFX LAB')
  const [kfTime, setKfTime] = useState<number>(0)
  const [kfValue, setKfValue] = useState<number>(0.85)

  useEffect(() => {
    if (selectedClipId && !clips.some((c) => c.id === selectedClipId)) {
      setSelectedClipId(clips[0]?.id ?? null)
    } else if (!selectedClipId && clips.length > 0) {
      setSelectedClipId(clips[0].id)
    }
  }, [clips, selectedClipId])

  const selectedClip = clips.find((c) => c.id === selectedClipId) ?? null
  const timelineSpan = Math.max(
    duration || 0,
    ...clips.map((c) => c.start + c.duration),
    10,
  )

  useEffect(() => {
    if (!selectedClip) return
    const local = Math.max(0, Math.min(selectedClip.duration, currentTime - selectedClip.start))
    setKfTime(Number(local.toFixed(2)))
  }, [selectedClip?.id])

  const nextTrackStart = (track: number) => {
    const sameTrack = clips.filter((c) => c.track === track)
    if (sameTrack.length === 0) return 0
    return Number(Math.max(...sameTrack.map((c) => c.start + c.duration)).toFixed(2))
  }

  const createClip = (partial: Omit<TimelineClip, 'id'>) => {
    const id = `${partial.type}-${Date.now()}-${Math.floor(Math.random() * 1000)}`
    const clip: TimelineClip = { id, ...partial }
    onAddClip(clip)
    setSelectedClipId(id)
    return clip
  }

  const ensureTargetVideoClip = (): TimelineClip => {
    if (selectedClip && selectedClip.type !== 'text') return selectedClip
    const existingVideo = clips.find((c) => c.type === 'video')
    if (existingVideo) {
      setSelectedClipId(existingVideo.id)
      return existingVideo
    }
    const span = duration > 0 ? Number(duration.toFixed(2)) : 8
    return createClip({
      name: 'Main Video',
      start: 0,
      duration: span,
      type: 'video',
      track: 0,
      keyframes: [],
      keyframeTarget: 'glitch',
      transition: 'none',
      speedMode: '1.0x',
    })
  }

  const addKeyframe = (timeOverride?: number, valueOverride?: number) => {
    const target = ensureTargetVideoClip()
    const t = Math.max(0, Math.min(target.duration, timeOverride ?? kfTime))
    const val = Math.max(0, Math.min(1, valueOverride ?? kfValue))
    const newKf: Keyframe = {
      id: `kf-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      time: Number(t.toFixed(2)),
      value: Number(val.toFixed(2)),
    }
    const existing = (target.keyframes ?? []).filter((k) => Math.abs(k.time - newKf.time) > 0.05)
    onUpdateClip(target.id, {
      keyframes: [...existing, newKf].sort((a, b) => a.time - b.time),
      keyframeTarget: target.keyframeTarget ?? 'glitch',
    })
  }

  const applyEnvelopePreset = () => {
    const target = ensureTargetVideoClip()
    const mid = Number((target.duration / 2).toFixed(2))
    onUpdateClip(target.id, {
      keyframeTarget: target.keyframeTarget ?? 'glitch',
      keyframes: [
        { id: `kf-0-${Date.now()}`, time: 0, value: 0 },
        { id: `kf-1-${Date.now()}`, time: mid, value: 1 },
        { id: `kf-2-${Date.now()}`, time: target.duration, value: 0 },
      ],
    })
  }

  const handleTrackRulerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!onSeek) return
    const rect = e.currentTarget.getBoundingClientRect()
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)))
    onSeek(ratio * (duration > 0 ? duration : timelineSpan))
  }

  const playheadPct = Math.max(0, Math.min(100, (currentTime / timelineSpan) * 100))
  const canSplitSelected =
    !!selectedClip &&
    !!onSplitClip &&
    currentTime > selectedClip.start + 0.1 &&
    currentTime < selectedClip.start + selectedClip.duration - 0.1

  const activeLocalTime = selectedClip
    ? Math.max(0, Math.min(selectedClip.duration, currentTime - selectedClip.start))
    : 0
  const currentRate = selectedClip
    ? calculatePlaybackRate(selectedClip.speedMode, selectedClip.speedRate, activeLocalTime)
    : 1.0
  const currentKfVal =
    selectedClip && selectedClip.keyframes && selectedClip.keyframes.length > 0
      ? interpolateKeyframes(selectedClip.keyframes, activeLocalTime, selectedClip.duration)
      : null

  return (
    <div className="shrink-0 border-t border-line bg-panel px-3 py-2 text-ink select-none">
      <div className="mb-2 flex items-center gap-2 overflow-x-auto border-b border-line pb-2 text-[11px] font-medium">
        {(['timeline', 'text', 'keyframes', 'transitions', 'speed'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={
              'shrink-0 border px-2.5 py-1 text-[10px] uppercase tracking-[0.08em] transition ' +
              (activeTab === tab
                ? 'border-amber bg-raised text-amber'
                : 'border-line bg-bg text-dim hover:border-faint hover:text-ink')
            }
          >
            {tab === 'timeline'
              ? 'Timeline'
              : tab === 'text'
                ? 'Text & Titles'
                : tab === 'keyframes'
                  ? 'Keyframes'
                  : tab === 'transitions'
                    ? 'Transitions'
                    : 'Speed'}
          </button>
        ))}
        <div className="flex-1" />
        {onTogglePlay && (
          <button
            type="button"
            onClick={onTogglePlay}
            className="shrink-0 border border-line bg-bg px-2 py-0.5 text-[10px] uppercase tracking-[0.06em] text-ink hover:border-amber hover:text-amber"
          >
            {playing ? 'Pause' : 'Play'}
          </button>
        )}
        <span className="tnum shrink-0 text-[10px] text-dim">
          PLAYHEAD {currentTime.toFixed(2)}s
          {selectedClip ? ` · ${selectedClip.name}` : ''}
        </span>
      </div>

      {activeTab === 'timeline' && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  createClip({
                    name: `Video ${clips.filter((c) => c.type === 'video').length + 1}`,
                    start: nextTrackStart(0),
                    duration: duration > 0 ? Math.min(8, Number(duration.toFixed(2))) : 8,
                    type: 'video',
                    track: 0,
                    keyframes: [],
                    keyframeTarget: 'glitch',
                    transition: 'none',
                    speedMode: '1.0x',
                  })
                }
                className="border border-line bg-bg px-2 py-1 text-[10px] uppercase tracking-[0.06em] text-ink hover:border-amber hover:text-amber"
              >
                + Video
              </button>
              <button
                type="button"
                onClick={() =>
                  createClip({
                    name: `Audio ${clips.filter((c) => c.type === 'audio').length + 1}`,
                    start: nextTrackStart(1),
                    duration: 8,
                    type: 'audio',
                    track: 1,
                    keyframes: [],
                    transition: 'none',
                    speedMode: '1.0x',
                  })
                }
                className="border border-line bg-bg px-2 py-1 text-[10px] uppercase tracking-[0.06em] text-ink hover:border-amber hover:text-amber"
              >
                + Audio
              </button>
              <button
                type="button"
                onClick={() =>
                  createClip({
                    name: 'Title',
                    start: Number(currentTime.toFixed(2)),
                    duration: 4,
                    type: 'text',
                    content: customTitle || 'RETROVFX',
                    track: 2,
                    keyframes: [],
                    transition: 'none',
                    speedMode: '1.0x',
                  })
                }
                className="border border-line bg-bg px-2 py-1 text-[10px] uppercase tracking-[0.06em] text-ink hover:border-amber hover:text-amber"
              >
                + Title
              </button>
              {onSplitClip && (
                <button
                  type="button"
                  disabled={!canSplitSelected}
                  onClick={() => selectedClip && onSplitClip(selectedClip.id, currentTime)}
                  title="Split selected clip at current playhead"
                  className="border border-line bg-bg px-2 py-1 text-[10px] uppercase tracking-[0.06em] text-ink hover:border-amber hover:text-amber disabled:opacity-40"
                >
                  Split @ {currentTime.toFixed(1)}s
                </button>
              )}
            </div>

            {selectedClip && (
              <div className="tnum flex items-center gap-2 text-[10px] text-dim">
                <label className="flex items-center gap-1">
                  Start
                  <input
                    type="number"
                    min={0}
                    step={0.5}
                    value={selectedClip.start}
                    onChange={(e) =>
                      onUpdateClip(selectedClip.id, { start: Math.max(0, parseFloat(e.target.value) || 0) })
                    }
                    className="field w-14 px-1 py-0.5 text-[10px]"
                  />
                </label>
                <label className="flex items-center gap-1">
                  Dur
                  <input
                    type="number"
                    min={0.5}
                    step={0.5}
                    value={selectedClip.duration}
                    onChange={(e) =>
                      onUpdateClip(selectedClip.id, { duration: Math.max(0.5, parseFloat(e.target.value) || 0.5) })
                    }
                    className="field w-14 px-1 py-0.5 text-[10px]"
                  />
                </label>
                {onDeleteClip && (
                  <button
                    type="button"
                    onClick={() => onDeleteClip(selectedClip.id)}
                    className="border border-line px-1.5 py-0.5 text-[10px] text-dim hover:border-amber hover:text-amber"
                  >
                    Delete
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="border border-line bg-bg p-2">
            <div
              onClick={handleTrackRulerClick}
              title="Click ruler to scrub playhead"
              className="relative mb-1.5 ml-16 h-4 cursor-pointer border-b border-line text-[9px] text-faint tnum"
            >
              {[0, 0.25, 0.5, 0.75, 1].map((r) => (
                <span key={r} className="absolute top-0 -translate-x-1/2" style={{ left: `${r * 100}%` }}>
                  {(timelineSpan * r).toFixed(1)}s
                </span>
              ))}
              <div className="pointer-events-none absolute inset-y-0 w-px bg-amber" style={{ left: `${playheadPct}%` }} />
            </div>

            {['V1 Video', 'A1 Audio', 'T1 Titles'].map((trackName, tIdx) => (
              <div
                key={trackName}
                className="mb-1 flex items-center gap-2 border-b border-line/50 pb-1 last:mb-0 last:border-none last:pb-0"
              >
                <span className="tnum w-14 shrink-0 text-[10px] text-dim">{trackName}</span>
                <div className="relative h-9 flex-1 overflow-hidden bg-panel/60">
                  <div
                    className="pointer-events-none absolute inset-y-0 z-10 w-px bg-amber/80"
                    style={{ left: `${playheadPct}%` }}
                  />
                  {clips
                    .filter((c) => c.track === tIdx)
                    .map((clip) => {
                      const leftPct = Math.max(0, (clip.start / timelineSpan) * 100)
                      const widthPct = Math.max(6, Math.min(100 - leftPct, (clip.duration / timelineSpan) * 100))
                      const isSel = selectedClipId === clip.id
                      return (
                        <button
                          key={clip.id}
                          type="button"
                          onClick={() => setSelectedClipId(clip.id)}
                          style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                          className={
                            'absolute top-0.5 bottom-0.5 flex flex-col justify-center overflow-hidden border px-1.5 text-left transition ' +
                            (isSel
                              ? 'border-amber bg-raised text-amber'
                              : 'border-line bg-bg text-ink hover:border-faint')
                          }
                        >
                          <span className="truncate text-[10px] font-semibold leading-tight">{clip.name}</span>
                          <span className="tnum truncate text-[9px] text-dim">
                            {clip.duration}s
                            {clip.speedMode && clip.speedMode !== '1.0x' ? ` · ${clip.speedMode}` : ''}
                            {clip.transition && clip.transition !== 'none' ? ` · ${clip.transition}` : ''}
                            {clip.keyframes && clip.keyframes.length > 0 ? ` · ${clip.keyframes.length}kf` : ''}
                          </span>
                        </button>
                      )
                    })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'text' && (
        <div className="space-y-2 text-[11px]">
          <div className="flex gap-1.5">
            <input
              type="text"
              value={selectedClip?.type === 'text' ? selectedClip.content ?? '' : customTitle}
              onChange={(e) => {
                const val = e.target.value.toUpperCase()
                if (selectedClip?.type === 'text') {
                  onUpdateClip(selectedClip.id, { content: val })
                } else {
                  setCustomTitle(val)
                }
              }}
              placeholder="Title text overlay..."
              className="field min-w-0 flex-1"
            />
            <button
              type="button"
              onClick={() =>
                createClip({
                  name: 'Custom Title',
                  start: Number(currentTime.toFixed(2)),
                  duration: 4,
                  type: 'text',
                  content: customTitle || 'RETROVFX',
                  track: 2,
                  keyframes: [],
                  transition: 'none',
                  speedMode: '1.0x',
                })
              }
              className="border border-amber bg-raised px-2.5 py-1 text-[10px] uppercase tracking-[0.08em] text-amber hover:bg-amber hover:text-bg"
            >
              + Add Title
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[
              { name: 'Cyber Neon Title', content: 'CYBERPUNK 2077', desc: 'Neon title overlay' },
              { name: 'VHS Timestamp', content: 'JUL 14 1999', desc: 'VCR timecode overlay' },
              { name: 'Glitch Warning', content: 'SIGNAL FAILURE // 404', desc: 'Analog broadcast alert' },
            ].map((tpl) => (
              <button
                key={tpl.name}
                type="button"
                onClick={() =>
                  createClip({
                    name: tpl.name,
                    start: Number(currentTime.toFixed(2)),
                    duration: 4,
                    type: 'text',
                    content: tpl.content,
                    track: 2,
                    keyframes: [],
                    transition: 'none',
                    speedMode: '1.0x',
                  })
                }
                className="border border-line bg-bg p-2 text-left hover:border-amber"
              >
                <div className="font-semibold text-ink">{tpl.name}</div>
                <div className="text-[10px] text-dim">{tpl.desc}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'keyframes' && (
        <div className="space-y-2 text-[11px]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-dim">Target:</span>
              <select
                value={selectedClip?.keyframeTarget ?? 'glitch'}
                onChange={(e) => {
                  const clip = ensureTargetVideoClip()
                  onUpdateClip(clip.id, { keyframeTarget: e.target.value as KeyframeTarget })
                }}
                className="field py-0.5 text-[10px]"
              >
                {KEYFRAME_TARGETS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
              {currentKfVal !== null && (
                <span className="tnum text-[10px] text-amber">LIVE: {currentKfVal.toFixed(2)}</span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={applyEnvelopePreset}
                className="border border-line bg-bg px-2 py-0.5 text-[10px] text-dim hover:border-faint hover:text-ink"
              >
                0 → 1 → 0 Curve
              </button>
              <button
                type="button"
                onClick={() => addKeyframe(activeLocalTime, kfValue)}
                className="border border-amber bg-raised px-2 py-0.5 text-[10px] text-amber hover:bg-amber hover:text-bg"
              >
                + Add @ {activeLocalTime.toFixed(1)}s
              </button>
            </div>
          </div>

          <div className="relative h-16 border border-line bg-bg px-3 py-2">
            <svg className="h-full w-full overflow-visible" viewBox="0 0 100 40" preserveAspectRatio="none">
              {selectedClip?.keyframes && selectedClip.keyframes.length > 1 && (
                <polyline
                  fill="none"
                  stroke="#ffb000"
                  strokeWidth="1.5"
                  points={[...selectedClip.keyframes]
                    .sort((a, b) => a.time - b.time)
                    .map((k) => {
                      const x = selectedClip.duration > 0 ? (k.time / selectedClip.duration) * 100 : 0
                      const y = (1 - k.value) * 36 + 2
                      return `${x},${y}`
                    })
                    .join(' ')}
                />
              )}
            </svg>
            {selectedClip?.keyframes?.map((kf) => (
              <button
                key={kf.id}
                type="button"
                title={`t=${kf.time}s, val=${kf.value} (click to remove)`}
                onClick={() =>
                  onUpdateClip(selectedClip.id, {
                    keyframes: selectedClip.keyframes?.filter((k) => k.id !== kf.id),
                  })
                }
                style={{
                  left: `${selectedClip.duration > 0 ? (kf.time / selectedClip.duration) * 100 : 0}%`,
                  top: `${(1 - kf.value) * 75 + 10}%`,
                }}
                className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 border border-ink bg-amber hover:scale-125"
              />
            ))}
            {(!selectedClip?.keyframes || selectedClip.keyframes.length === 0) && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[10px] text-faint">
                Click "+ Add" or "0 → 1 → 0 Curve" to animate {selectedClip?.name ?? 'Main Video'}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[10px] text-dim">
            <label className="flex items-center gap-1.5">
              Time (s)
              <input
                type="number"
                min={0}
                max={selectedClip?.duration ?? 60}
                step={0.1}
                value={kfTime}
                onChange={(e) => setKfTime(Math.max(0, parseFloat(e.target.value) || 0))}
                className="field w-14 px-1 py-0.5 text-[10px]"
              />
            </label>
            <label className="flex flex-1 items-center gap-2">
              Value ({kfValue.toFixed(2)})
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={kfValue}
                onChange={(e) => setKfValue(parseFloat(e.target.value))}
                className="rng flex-1"
                style={{ ['--p' as string]: `${kfValue * 100}%` }}
              />
            </label>
            <button
              type="button"
              onClick={() => addKeyframe(kfTime, kfValue)}
              className="border border-line bg-bg px-2 py-0.5 text-[10px] text-ink hover:border-amber"
            >
              Set Keyframe
            </button>
          </div>
        </div>
      )}

      {activeTab === 'transitions' && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[10px] text-dim">
            <span>Clip In/Out Transition (applied to {selectedClip?.name ?? 'Main Video'})</span>
            <span className="tnum text-amber">{(selectedClip?.transition ?? 'none').toUpperCase()}</span>
          </div>
          <div className="grid grid-cols-5 gap-1.5 text-[11px]">
            {TRANSITIONS.map((t) => {
              const active = (selectedClip?.transition ?? 'none') === t.id
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    const clip = ensureTargetVideoClip()
                    onUpdateClip(clip.id, { transition: t.id })
                  }}
                  className={
                    'border p-2 text-center transition ' +
                    (active
                      ? 'border-amber bg-raised text-amber'
                      : 'border-line bg-bg text-ink hover:border-faint')
                  }
                >
                  <div className="text-[10px] font-semibold">{t.label}</div>
                  <div className="text-[9px] text-dim">{t.note}</div>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {activeTab === 'speed' && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[10px] text-dim">
            <span>Playback Speed Curve ({selectedClip?.name ?? 'Main Video'})</span>
            <span className="tnum text-amber">LIVE RATE: {currentRate.toFixed(2)}x</span>
          </div>
          <div className="grid grid-cols-4 gap-2 text-[11px]">
            {SPEEDS.map((m) => {
              const active = (selectedClip?.speedMode ?? '1.0x') === m.id
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    const clip = ensureTargetVideoClip()
                    onUpdateClip(clip.id, { speedMode: m.id })
                  }}
                  className={
                    'border p-2 text-center transition ' +
                    (active
                      ? 'border-amber bg-raised text-amber'
                      : 'border-line bg-bg text-ink hover:border-faint')
                  }
                >
                  <div className="text-[11px] font-semibold">{m.label}</div>
                  <div className="text-[9px] text-dim">{m.note}</div>
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
