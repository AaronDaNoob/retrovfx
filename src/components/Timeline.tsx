import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { fmtTime } from '../engine/params'
import {
  moveClip,
  trimClipEdge,
  type Keyframe,
  type KeyframeTarget,
  type SpeedMode,
  type TimelineClip,
  type TransitionType,
} from '../engine/timelineEngine'
import { IconCopy, IconFilm, IconFx, IconImport, IconMagnet, IconMinus, IconPlus, IconRedo, IconSplit, IconText, IconTrash, IconUndo, IconWave } from './icons'
import { Btn, IconBtn } from './ui'

export type { Keyframe, KeyframeTarget, SpeedMode, TimelineClip, TransitionType }

interface TimelineProps {
  clips: TimelineClip[]
  selectedClipId: string | null
  onSelectClip: (id: string | null) => void
  currentTime: number
  duration: number
  playing: boolean
  hasVideo: boolean
  thumbSrc: string | null
  filmstripSrc?: string | null
  onSeek: (time: number) => void
  onImport: () => void
  onReplaceClips: (clips: TimelineClip[], recordHistory: boolean) => void
  onDeleteClip: (id: string) => void
  onDeleteTrack?: (track: number) => void
  onRenameTrack?: (track: number, name: string) => void
  onDuplicateClip: (id: string) => void
  onSplitClip: (id: string, splitTime: number) => void
  onUndo: () => void
  onRedo: () => void
  canUndo: boolean
  canRedo: boolean
  snap: boolean
  onToggleSnap: () => void
}

const HEAD_W = 112
const TRACK_NAMES_KEY = 'retrovfx.track-names.v1'
const TRACK_COLORS = ['border-l-amber', 'border-l-cyan-400', 'border-l-fuchsia-400', 'border-l-green']
const BASE_TRACKS = [
  { idx: 0, label: 'V1', tag: 'Video', h: 46, Icon: IconFilm, accent: 'border-l-ink/70' },
  { idx: 1, label: 'FX', tag: 'Effects', h: 30, Icon: IconFx, accent: 'border-l-amber' },
  { idx: 2, label: 'T1', tag: 'Text', h: 30, Icon: IconText, accent: 'border-l-dim' },
  { idx: 3, label: 'A1', tag: 'Audio', h: 32, Icon: IconWave, accent: 'border-l-green' },
]
const STEPS = [0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600]

const WAVEFORM_SVG =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='48' height='24' viewBox='0 0 48 24'%3E%3Cg fill='%238ba987' fill-opacity='0.42'%3E%3Crect x='2' y='9' width='2' height='6' rx='1'/%3E%3Crect x='6' y='5' width='2' height='14' rx='1'/%3E%3Crect x='10' y='7' width='2' height='10' rx='1'/%3E%3Crect x='14' y='2' width='2' height='20' rx='1'/%3E%3Crect x='18' y='6' width='2' height='12' rx='1'/%3E%3Crect x='22' y='8' width='2' height='8' rx='1'/%3E%3Crect x='26' y='4' width='2' height='16' rx='1'/%3E%3Crect x='30' y='10' width='2' height='4' rx='1'/%3E%3Crect x='34' y='3' width='2' height='18' rx='1'/%3E%3Crect x='38' y='7' width='2' height='10' rx='1'/%3E%3Crect x='42' y='5' width='2' height='14' rx='1'/%3E%3Crect x='46' y='9' width='2' height='6' rx='1'/%3E%3C/g%3E%3C/svg%3E\")"

function rulerLabel(t: number, step: number, span: number) {
  if (span >= 60 && step >= 1) return `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, '0')}`
  return `${t.toFixed(step < 1 ? 1 : 0)}s`
}

function clipTone(type: TimelineClip['type'], sel: boolean) {
  switch (type) {
    case 'effect':
      return sel ? 'border-amber fx-stripe ' : 'border-transparent fx-stripe hover:border-amber'
    case 'text':
      return sel ? 'border-amber bg-ink/20 ' : 'border-transparent bg-[#3d4663] hover:border-[#8b9ad0]'
    case 'audio':
      return sel ? 'border-amber bg-green/25 ' : 'border-transparent bg-green/25 hover:border-green'
    default:
      return sel ? 'border-amber bg-raised ' : 'border-strong bg-raised hover:border-dim'
  }
}

export function Timeline({
  clips,
  selectedClipId,
  onSelectClip,
  currentTime,
  duration,
  playing,
  hasVideo,
  thumbSrc,
  filmstripSrc,
  onSeek,
  onImport,
  onReplaceClips,
  onDeleteClip,
  onDeleteTrack,
  onRenameTrack,
  onDuplicateClip,
  onSplitClip,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  snap,
  onToggleSnap,
}: TimelineProps) {
  const [zoom, setZoom] = useState(1)
  const [trackNames, setTrackNames] = useState<Record<number, string>>(() => {
    try { return JSON.parse(localStorage.getItem(TRACK_NAMES_KEY) ?? '{}') } catch { return {} }
  })
  const [renamingTrack, setRenamingTrack] = useState<number | null>(null)
  const [renameDraft, setRenameDraft] = useState('')
  const [laneW, setLaneW] = useState(0)
  const [scrubbing, setScrubbing] = useState(false)
  const lanesRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const clipsLatestRef = useRef(clips)
  clipsLatestRef.current = clips

  const layerOf = (track: number) => clips.find((c) => c.type === 'effect' && c.track === track)?.layer ?? 0
  // swap a row with the one above it; later layers render on top
  const moveUp = (track: number) => {
    const i = effectLayers.indexOf(track)
    if (i < 1) return
    const above = effectLayers[i - 1]
    const a = layerOf(track)
    const b = layerOf(above)
    onReplaceClips(clips.map((c) => (c.type !== 'effect' ? c : c.track === track ? { ...c, layer: b } : c.track === above ? { ...c, layer: a } : c)), true)
  }
  const effectLayers = Array.from(new Set(clips.filter((c) => c.type === 'effect').map((c) => c.track))).sort((a, b) => layerOf(a) - layerOf(b))
  const textTracks = Array.from(new Set([2, ...clips.filter((c) => c.type === 'text').map((c) => c.track)])).sort((a, b) => a - b)
  const trackRows = [
    { ...BASE_TRACKS[0], removable: false },
    ...effectLayers.map((track, index) => ({ idx: track, label: trackNames[track] || `FX ${index + 1}`, tag: trackNames[track] ? 'Custom layer' : `Effect ${index + 1}`, h: 30, Icon: IconFx, accent: TRACK_COLORS[index % TRACK_COLORS.length], removable: true })),
    ...textTracks.map((track, i) => ({ ...BASE_TRACKS[2], idx: track, label: `T${i + 1}`, removable: false })),
    { ...BASE_TRACKS[3], removable: false },
  ]
  const selectedClip = clips.find((c) => c.id === selectedClipId) ?? null
  const maxEnd = Math.max(0, ...clips.map((c) => c.start + c.duration))
  const timelineSpan = Math.max(duration || 0, maxEnd, 4) * 1.05
  const seekMax = duration > 0 ? duration : timelineSpan

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.isComposing) return
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
      event.preventDefault()
      const step = event.shiftKey ? 1 : event.altKey ? 0.01 : 0.1
      const direction = event.key === 'ArrowRight' ? 1 : -1
      onSeek(Math.max(0, Math.min(seekMax, currentTime + direction * step)))
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [currentTime, onSeek, seekMax])

  useEffect(() => {
    const el = lanesRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setLaneW(el.clientWidth))
    ro.observe(el)
    setLaneW(el.clientWidth)
    return () => ro.disconnect()
  }, [])

  // keep the playhead in view while playing a zoomed-in timeline
  useEffect(() => {
    if (!playing || zoom <= 1) return
    const sc = scrollRef.current
    const lanes = lanesRef.current
    if (!sc || !lanes) return
    const x = HEAD_W + (currentTime / timelineSpan) * lanes.clientWidth
    if (x > sc.scrollLeft + sc.clientWidth - 24 || x < sc.scrollLeft + HEAD_W) sc.scrollLeft = x - sc.clientWidth / 2
  }, [currentTime, playing, zoom, timelineSpan])

  // scroll a newly selected clip's row into view
  useEffect(() => {
    const sc = scrollRef.current
    const row = sc?.querySelector('[aria-pressed="true"]')
    if (!sc || !row) return
    const box = sc.getBoundingClientRect()
    const r = row.getBoundingClientRect()
    if (r.top < box.top + 22) sc.scrollTop -= box.top + 22 - r.top
    else if (r.bottom > box.top + sc.clientHeight) sc.scrollTop += r.bottom - box.top - sc.clientHeight
  }, [selectedClipId])

  const seekFromX = (clientX: number) => {
    const el = lanesRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const ratio = Math.max(0, Math.min(1, (clientX - r.left) / Math.max(1, r.width)))
    onSeek(Math.min(seekMax, ratio * timelineSpan))
  }

  const startScrub = (e: ReactPointerEvent) => {
    e.preventDefault()
    setScrubbing(true)
    seekFromX(e.clientX)
    const onMove = (ev: PointerEvent) => seekFromX(ev.clientX)
    const onUp = () => {
      setScrubbing(false)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  const startClipDrag = (e: ReactPointerEvent, clip: TimelineClip, mode: 'move' | 'trim-start' | 'trim-end') => {
    e.stopPropagation()
    e.preventDefault()
    onSelectClip(clip.id)
    const laneEl = lanesRef.current
    if (!laneEl) return
    const pxPerSec = laneEl.getBoundingClientRect().width / Math.max(0.1, timelineSpan)
    const startX = e.clientX
    const baseClips = clipsLatestRef.current
    const origStart = clip.start
    const origEnd = clip.start + clip.duration
    let changed = false

    const applyAt = (clientX: number, commit: boolean) => {
      const dxSec = (clientX - startX) / Math.max(1, pxPerSec)
      let next = baseClips
      if (mode === 'move') {
        next = moveClip(baseClips, clip.id, origStart + dxSec, { snap, playhead: currentTime })
      } else if (mode === 'trim-start') {
        next = trimClipEdge(baseClips, clip.id, 'start', origStart + dxSec, { snap, playhead: currentTime })
      } else {
        next = trimClipEdge(baseClips, clip.id, 'end', origEnd + dxSec, {
          snap,
          playhead: currentTime,
          maxDuration: clip.type === 'video' && duration > 0 ? duration : undefined,
        })
      }
      onReplaceClips(next, commit)
    }

    const onMove = (ev: PointerEvent) => {
      if (Math.abs(ev.clientX - startX) > 2) changed = true
      if (changed) applyAt(ev.clientX, false)
    }
    const onUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      if (changed) {
        onReplaceClips(baseClips, false)
        applyAt(ev.clientX, true)
      }
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  const playheadPct = Math.max(0, Math.min(100, (currentTime / timelineSpan) * 100))
  const splitTarget =
    selectedClip && currentTime > selectedClip.start + 0.1 && currentTime < selectedClip.start + selectedClip.duration - 0.1
      ? selectedClip
      : clips.find((c) => currentTime > c.start + 0.1 && currentTime < c.start + c.duration - 0.1) ?? null

  // ruler ticks: pick the smallest step that leaves >= 72px between labels
  const pxPerSec = laneW > 0 ? laneW / timelineSpan : 40
  const step = STEPS.find((s) => s * pxPerSec >= 72) ?? STEPS[STEPS.length - 1]
  const ticks: number[] = []
  for (let t = 0; t <= timelineSpan && ticks.length < 400; t += step) ticks.push(Number(t.toFixed(3)))

  return (
    <section aria-label="Multi-track timeline" className="flex shrink-0 flex-col border-t border-line bg-panel text-ink select-none">
      {/* ---------------------------------------------------- toolbar */}
      <div className="flex h-9 items-center gap-0.5 overflow-hidden border-b border-line px-2">
        <IconBtn title="Undo (Ctrl+Z)" onClick={onUndo} disabled={!canUndo}><IconUndo /></IconBtn>
        <IconBtn title="Redo (Ctrl+Y)" onClick={onRedo} disabled={!canRedo}><IconRedo /></IconBtn>
        <span className="mx-1.5 h-4 w-px bg-line" />
        <IconBtn title="Split at playhead (S)" onClick={() => splitTarget && onSplitClip(splitTarget.id, currentTime)} disabled={!splitTarget}><IconSplit /></IconBtn>
        <IconBtn title="Duplicate clip" onClick={() => selectedClip && onDuplicateClip(selectedClip.id)} disabled={!selectedClip}><IconCopy /></IconBtn>
        <IconBtn title="Delete clip (Del)" onClick={() => selectedClip && onDeleteClip(selectedClip.id)} disabled={!selectedClip}><IconTrash /></IconBtn>
        <span className="mx-1.5 h-4 w-px bg-line" />
        <IconBtn title={snap ? 'Snapping on' : 'Snapping off'} active={snap} onClick={onToggleSnap}><IconMagnet /></IconBtn>

        <div className="flex-1" />

        <span className="tnum hidden truncate pr-3 text-[12px] text-dim md:inline">
          {selectedClip ? selectedClip.name : 'No clip selected'}
        </span>
        <span className="tnum shrink-0 whitespace-nowrap pr-3 text-[12px]">
          <span className="text-amber">{fmtTime(currentTime)}</span> <span className="hidden sm:inline"><span className="text-faint">/</span> <span className="text-dim">{fmtTime(duration)}</span></span>
        </span>

        <IconBtn title="Zoom out" onClick={() => setZoom((z) => Math.max(1, Number((z / 1.5).toFixed(2))))} disabled={zoom <= 1}><IconMinus /></IconBtn>
        <input
          type="range"
          className="rng hidden w-[84px] sm:block"
          min={1}
          max={8}
          step={0.05}
          value={zoom}
          style={{ ['--p' as string]: ((zoom - 1) / 7) * 100 + '%' }}
          aria-label="Timeline zoom"
          onChange={(e) => setZoom(parseFloat(e.target.value))}
        />
        <IconBtn title="Zoom in" onClick={() => setZoom((z) => Math.min(8, Number((z * 1.5).toFixed(2))))} disabled={zoom >= 8}><IconPlus /></IconBtn>
      </div>

      {/* ---------------------------------------------------- tracks */}
      <div className="relative">
        <div ref={scrollRef} className="slim-scroll flex max-h-[min(36dvh,300px)] items-start overflow-auto bg-bg">
          {/* headers */}
          <div className="sticky left-0 z-30 shrink-0 border-r border-line bg-panel" style={{ width: HEAD_W }}>
            <div className="tnum sticky top-0 z-10 h-[22px] bg-panel border-b border-line px-2 text-[12px] font-medium leading-[22px] text-dim">TIME</div>
            {trackRows.map((tr) => (
              <div key={tr.idx} className={'flex items-center gap-1.5 border-b border-l-2 border-line px-2 text-dim last:border-b-0 ' + tr.accent} style={{ height: tr.h }}>
                <tr.Icon className="h-3.5 w-3.5 shrink-0" />
                {renamingTrack === tr.idx ? (
                  <input
                    autoFocus
                    value={renameDraft}
                    onChange={(e) => setRenameDraft(e.target.value)}
                    onBlur={() => {
                      const name = renameDraft.trim().slice(0, 18)
                      if (name && onRenameTrack) onRenameTrack(tr.idx, name)
                      setTrackNames((prev) => { const next = { ...prev, [tr.idx]: name || prev[tr.idx] || tr.label }; localStorage.setItem(TRACK_NAMES_KEY, JSON.stringify(next)); return next })
                      setRenamingTrack(null)
                    }}
                    onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') setRenamingTrack(null) }}
                    className="field w-full px-1 py-0 text-[12px]"
                    aria-label={`Rename ${tr.label} track`}
                  />
                ) : (
                  <button type="button" onDoubleClick={() => { setRenamingTrack(tr.idx); setRenameDraft(tr.label) }} className="tnum truncate text-[12px] font-semibold text-ink hover:text-amber" title="Double-click to rename layer">{tr.label}</button>
                )}
                {tr.removable && effectLayers.indexOf(tr.idx) > 0 && (
                  <button type="button" onClick={() => moveUp(tr.idx)} className="ml-auto text-dim hover:text-amber" title={`Move ${tr.label} up`} aria-label={`Move ${tr.label} up`}>↑</button>
                )}
                {tr.removable && (
                  <button
                    type="button"
                    onClick={() => onDeleteTrack?.(tr.idx)}
                    className={(effectLayers.indexOf(tr.idx) > 0 ? '' : 'ml-auto ') + "inline-flex h-5 w-5 items-center justify-center rounded-md border border-transparent text-dim hover:border-line hover:bg-raised hover:text-amber"}
                    title={`Delete ${tr.label} layer`}
                    aria-label={`Delete ${tr.label} layer`}
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>

          {/* lanes */}
          <div className="relative min-w-0 flex-1">
            <div ref={lanesRef} style={{ width: `${zoom * 100}%` }} className="relative">
              {/* ruler */}
              <div
                onPointerDown={startScrub}
                role="slider"
                aria-label="Timeline playhead"
                aria-valuemin={0}
                aria-valuemax={Number(seekMax.toFixed(2))}
                aria-valuenow={Number(currentTime.toFixed(2))}
                tabIndex={0}
                title="Click or drag to move the playhead"
                className="tnum sticky top-0 z-[25] h-[22px] cursor-ew-resize touch-none overflow-hidden border-b border-line bg-panel text-[12px] text-dim"
              >
                {ticks.map((t) => {
                  const isMajor = Math.abs(t - Math.round(t)) < 0.001
                  return (
                    <span
                      key={t}
                      className={
                        'pointer-events-none absolute top-0 h-full border-l pl-1 leading-[22px] ' +
                        (isMajor ? 'border-strong font-medium text-ink' : 'border-line text-dim')
                      }
                      style={{ left: `${(t / timelineSpan) * 100}%` }}
                    >
                      {rulerLabel(t, step, timelineSpan)}
                    </span>
                  )
                })}
                {ticks.map((t) => (
                  <span key={'m' + t} className="pointer-events-none absolute bottom-0 h-1.5 border-l border-strong/70" style={{ left: `${((t + step / 2) / timelineSpan) * 100}%` }} />
                ))}
                <span className="pointer-events-none absolute top-0 h-[11px] w-[11px] -translate-x-[5px] bg-amber [clip-path:polygon(0_0,100%_0,100%_55%,50%_100%,0_55%)]" style={{ left: `${playheadPct}%` }} />
              </div>

              {/* track lanes */}
                  {trackRows.map((tr) => {
                const trackClips = clips.filter((c) => c.track === tr.idx)
                return (
                  <div
                    key={tr.idx}
                    onPointerDown={(e) => {
                      onSelectClip(null)
                      startScrub(e)
                    }}
                    className="relative cursor-default touch-none border-b border-line last:border-b-0"
                    style={{ height: tr.h }}
                  >
                    {trackClips.map((clip) => {
                      const leftPct = Math.max(0, (clip.start / timelineSpan) * 100)
                      const widthPct = Math.max(0.8, Math.min(100 - leftPct, (clip.duration / timelineSpan) * 100))
                      const sel = selectedClipId === clip.id
                      const isVideo = clip.type === 'video'
                      const isAudio = clip.type === 'audio'
                      const strip = filmstripSrc || thumbSrc
                      const layerName = clip.type === 'effect' ? (clip.layer !== undefined ? `L${(clip.layer ?? 0) + 1}` : 'FX') : ''
                      const meta = [
                        isAudio ? `vol ${Math.round((clip.volume ?? 1) * 100)}%` : '',
                        clip.speedMode && clip.speedMode !== '1.0x' ? clip.speedMode : '',
                        clip.transition && clip.transition !== 'none' ? clip.transition : '',
                        clip.keyframes && clip.keyframes.length > 0 ? `${clip.keyframes.length}kf` : '',
                      ]
                        .filter(Boolean)
                        .join(' · ')
                      return (
                        <div
                          key={clip.id}
                          role="button"
                          tabIndex={0}
                          aria-pressed={sel}
                          aria-label={`${clip.type} clip ${clip.name}`}
                          onKeyDown={(e) => e.key === 'Enter' && onSelectClip(clip.id)}
                          onPointerDown={(e) => startClipDrag(e, clip, 'move')}
                          style={{
                            left: `${leftPct}%`,
                            width: `${widthPct}%`,
                            ...(isVideo && strip ? { backgroundImage: `url(${strip})`, backgroundSize: 'auto 100%', backgroundRepeat: 'repeat-x' } : null),
                            ...(isAudio ? { backgroundImage: WAVEFORM_SVG, backgroundPosition: 'left center', backgroundRepeat: 'repeat-x' } : null),
                          }}
                          className={'group absolute inset-y-[3px] cursor-grab touch-none overflow-hidden rounded-[3px] border active:cursor-grabbing ' + clipTone(clip.type, sel)}
                        >
                          {isVideo && <span className="pointer-events-none absolute inset-x-0 bottom-0 h-1.5 bg-green/35" aria-hidden="true" />}
                          <div className={'relative z-10 flex max-w-[calc(100%-10px)] items-center gap-1.5 rounded-md px-1.5 ' + (isVideo ? 'ml-1 mt-0.5 w-fit bg-bg/90' : 'ml-1 top-1/2 -translate-y-1/2 bg-bg/75 w-fit')}>
                            {layerName && <span className="tnum shrink-0 rounded-md bg-amber/20 px-1 text-[12px] leading-4 text-amber">{layerName}</span>}
                            <span className="truncate text-[12px] font-semibold leading-4">{clip.name}</span>
                            <span className="tnum shrink-0 text-[12px] leading-4 text-dim">{clip.duration.toFixed(1)}s</span>
                            {meta && <span className="tnum hidden shrink-0 text-[12px] leading-4 text-amber sm:inline">{meta}</span>}
                          </div>
                          <div
                            role="separator"
                            aria-label={`Trim start of ${clip.name}`}
                            onPointerDown={(e) => startClipDrag(e, clip, 'trim-start')}
                            title="Drag to trim start"
                            className={'absolute inset-y-0 left-0 z-20 flex w-2 cursor-ew-resize items-center justify-center transition-colors hover:bg-amber ' + (sel ? 'bg-amber' : 'bg-transparent group-hover:bg-amber/50')}
                          >
                            <span className={'h-3 w-px ' + (sel ? 'bg-bg' : 'bg-transparent group-hover:bg-bg')} />
                          </div>
                          <div
                            role="separator"
                            aria-label={`Trim end of ${clip.name}`}
                            onPointerDown={(e) => startClipDrag(e, clip, 'trim-end')}
                            title="Drag to trim end"
                            className={'absolute inset-y-0 right-0 z-20 flex w-2 cursor-ew-resize items-center justify-center transition-colors hover:bg-amber ' + (sel ? 'bg-amber' : 'bg-transparent group-hover:bg-amber/50')}
                          >
                            <span className={'h-3 w-px ' + (sel ? 'bg-bg' : 'bg-transparent group-hover:bg-bg')} />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )
              })}

              {/* one playhead across ruler + every track */}
              <div className="pointer-events-none absolute inset-y-0 z-20" style={{ left: `${playheadPct}%` }}>
                <div className="absolute inset-y-0 left-0 w-px bg-amber" />
                {scrubbing && (
                  <span className="tnum absolute -top-5 left-0 -translate-x-1/2 rounded-md bg-amber px-1.5 py-px text-[12px] font-bold text-bg shadow">
                    {fmtTime(currentTime)}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {clips.length === 0 && (
          <div className="absolute bottom-0 right-0 top-[22px] z-40 flex items-center justify-center gap-3 bg-bg/85" style={{ left: HEAD_W }}>
            <span className="text-[12px] text-dim">{hasVideo ? 'Loading clip…' : 'Your timeline is empty.'}</span>
            {!hasVideo && (
              <Btn onClick={onImport}>
                <IconImport /> Import media
              </Btn>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
