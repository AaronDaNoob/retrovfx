export interface Keyframe {
  id: string
  time: number
  value: number
}

export type AspectRatio = 'source' | '16:9' | '9:16' | '1:1' | '4:5'
export type TransitionType = 'none' | 'dissolve' | 'wipe' | 'glitch' | 'bloom'
export type SpeedMode = '0.25x' | '1.0x' | '4.0x' | 'ramp'
export type KeyframeTarget = 'glitch' | 'sat' | 'bright' | 'contrast' | 'ca' | 'scan'
export type ClipType = 'video' | 'effect' | 'text' | 'audio'

export interface TimelineClip {
  id: string
  name: string
  start: number
  duration: number
  type: ClipType
  track: number // 0: Video, 1: FX Layer, 2: Text, 3: Audio
  trimIn?: number
  trimOut?: number
  content?: string
  textColor?: 'white' | 'amber' | 'green'
  textSize?: 1 | 2 | 3
  textPosition?: 'top' | 'center' | 'bottom'
  effectPresetId?: string
  effectMix?: number
  scale?: number
  rotation?: number
  opacity?: number
  volume?: number
  fadeIn?: number
  fadeOut?: number
  keyframes?: Keyframe[]
  keyframeTarget?: KeyframeTarget
  transition?: TransitionType
  speedRate?: number
  speedMode?: SpeedMode
}

export interface TimelineEvaluation {
  activeVideoClip: TimelineClip | null
  activeEffectClip: TimelineClip | null
  activeTextClips: TimelineClip[]
  activeAudioClip: TimelineClip | null
  playbackRate: number
  transitionType: TransitionType
  transitionAlpha: number
  keyframeTarget: KeyframeTarget
  keyframeValue: number | null
  scale: number
  rotation: number
  opacity: number
  audioGain: number
}

export const TRANSITION_CODE: Record<TransitionType, number> = {
  none: 0,
  dissolve: 1,
  wipe: 2,
  glitch: 3,
  bloom: 4,
}

export const ASPECT_RATIOS: { id: AspectRatio; label: string; ratio: number | null }[] = [
  { id: 'source', label: 'Source', ratio: null },
  { id: '16:9', label: '16:9', ratio: 16 / 9 },
  { id: '9:16', label: '9:16', ratio: 9 / 16 },
  { id: '1:1', label: '1:1', ratio: 1 },
  { id: '4:5', label: '4:5', ratio: 4 / 5 },
]

export function getAspectDimensions(
  baseW: number,
  baseH: number,
  aspect: AspectRatio,
): { w: number; h: number } {
  const safeW = Math.max(2, Math.round(baseW / 2) * 2)
  const safeH = Math.max(2, Math.round(baseH / 2) * 2)
  const def = ASPECT_RATIOS.find((a) => a.id === aspect)
  if (!def || !def.ratio) return { w: safeW, h: safeH }

  const shortSide = Math.min(safeW, safeH)
  const even = (n: number) => Math.max(2, Math.round(n / 2) * 2)
  if (def.ratio >= 1) {
    return { w: even(shortSide * def.ratio), h: shortSide }
  }
  return { w: shortSide, h: even(shortSide / def.ratio) }
}

/**
 * Linearly interpolates keyframe values at time `t`.
 * Clamps `t` between [0, duration].
 * Returns defaultValue if no keyframes are provided.
 */
export function interpolateKeyframes(
  keyframes: Keyframe[] | undefined,
  t: number,
  duration: number,
  defaultValue = 0,
): number {
  if (!keyframes || keyframes.length === 0) return defaultValue
  const clampedT = Math.max(0, Math.min(duration > 0 ? duration : 0, t))

  const sorted = [...keyframes].sort((a, b) => a.time - b.time)
  if (sorted.length === 1) return sorted[0].value
  if (clampedT <= sorted[0].time) return sorted[0].value
  if (clampedT >= sorted[sorted.length - 1].time) return sorted[sorted.length - 1].value

  for (let i = 0; i < sorted.length - 1; i++) {
    const k0 = sorted[i]
    const k1 = sorted[i + 1]
    if (clampedT >= k0.time && clampedT <= k1.time) {
      const dt = k1.time - k0.time
      if (dt <= 0.0001) return k0.value
      const factor = (clampedT - k0.time) / dt
      return k0.value + (k1.value - k0.value) * factor
    }
  }

  return defaultValue
}

/**
 * Calculates transition progress/alpha (0..1) during the in/out window.
 * Returns 1.0 outside transitions or when type is 'none'.
 */
export function getTransitionAlpha(
  type: TransitionType | undefined,
  localTime: number,
  clipDuration: number,
  transitionDuration = 0.5,
): number {
  if (!type || type === 'none') return 1.0
  if (clipDuration <= 0) return 1.0
  const td = Math.min(transitionDuration, clipDuration / 2)
  if (td <= 0) return 1.0

  if (localTime < td) {
    return Math.max(0, Math.min(1, localTime / td))
  }
  if (localTime > clipDuration - td) {
    return Math.max(0, Math.min(1, (clipDuration - localTime) / td))
  }
  return 1.0
}

/**
 * Computes audio gain multiplier with fade-in and fade-out ramps.
 */
export function calculateAudioGain(
  volume: number | undefined,
  fadeIn: number | undefined,
  fadeOut: number | undefined,
  localTime: number,
  clipDuration: number,
): number {
  const base = volume !== undefined && isFinite(volume) ? Math.max(0, Math.min(2, volume)) : 1
  if (clipDuration <= 0) return base
  const t = Math.max(0, Math.min(clipDuration, localTime))
  let env = 1
  const fi = fadeIn && fadeIn > 0 ? Math.min(fadeIn, clipDuration) : 0
  const fo = fadeOut && fadeOut > 0 ? Math.min(fadeOut, clipDuration) : 0
  if (fi > 0 && t < fi) env *= Math.max(0, Math.min(1, t / fi))
  if (fo > 0 && t > clipDuration - fo) env *= Math.max(0, Math.min(1, (clipDuration - t) / fo))
  return base * env
}

/**
 * Computes playback rate for a given speed mode and local time.
 * Variable ramp smoothly oscillates between 0.5x and 2.5x.
 */
export function calculatePlaybackRate(
  speedMode: SpeedMode | undefined,
  explicitRate: number | undefined,
  localTime: number,
): number {
  if (speedMode === '0.25x') return 0.25
  if (speedMode === '1.0x') return 1.0
  if (speedMode === '4.0x') return 4.0
  if (speedMode === 'ramp') {
    const t = isFinite(localTime) ? localTime : 0
    const wave = 0.5 + 0.5 * Math.sin(t * Math.PI)
    return Math.max(0.5, Math.min(2.5, 0.5 + wave * 2.0))
  }
  if (explicitRate !== undefined && isFinite(explicitRate)) {
    return Math.max(0.25, Math.min(4.0, explicitRate))
  }
  return 1.0
}

/**
 * Evaluates all active timeline clips at `currentTime` (seconds).
 */
export function evaluateTimelineAt(clips: TimelineClip[], currentTime: number): TimelineEvaluation {
  const t = isFinite(currentTime) && currentTime >= 0 ? currentTime : 0
  const activeTextClips = clips.filter(
    (c) => c.type === 'text' && t >= c.start && t <= c.start + c.duration,
  )
  const activeVideoClips = clips.filter(
    (c) => c.type === 'video' && t >= c.start && t <= c.start + c.duration,
  )
  const activeEffectClips = clips.filter(
    (c) => c.type === 'effect' && t >= c.start && t <= c.start + c.duration,
  )
  const activeAudioClips = clips.filter(
    (c) => c.type === 'audio' && t >= c.start && t <= c.start + c.duration,
  )

  const activeVideoClip = activeVideoClips.length > 0 ? activeVideoClips[activeVideoClips.length - 1] : null
  const activeEffectClip = activeEffectClips.length > 0 ? activeEffectClips[activeEffectClips.length - 1] : null
  const activeAudioClip = activeAudioClips.length > 0 ? activeAudioClips[activeAudioClips.length - 1] : null

  const primary = activeVideoClip ?? activeEffectClip
  const keyframedClip =
    primary?.keyframes && primary.keyframes.length > 0
      ? primary
      : clips.find((c) => c.keyframes && c.keyframes.length > 0 && t >= c.start && t <= c.start + c.duration) ?? null

  const localVideoTime = activeVideoClip
    ? Math.max(0, Math.min(activeVideoClip.duration, t - activeVideoClip.start))
    : 0
  const playbackRate = activeVideoClip
    ? calculatePlaybackRate(activeVideoClip.speedMode, activeVideoClip.speedRate, localVideoTime)
    : 1.0
  const transitionSource = activeVideoClip ?? activeEffectClip
  const localTransTime = transitionSource
    ? Math.max(0, Math.min(transitionSource.duration, t - transitionSource.start))
    : 0
  const transitionType = transitionSource?.transition ?? 'none'
  const transitionAlpha = transitionSource
    ? getTransitionAlpha(transitionType, localTransTime, transitionSource.duration)
    : 1.0

  const keyframeTarget = keyframedClip?.keyframeTarget ?? 'glitch'
  const keyframeValue =
    keyframedClip && keyframedClip.keyframes && keyframedClip.keyframes.length > 0
      ? interpolateKeyframes(keyframedClip.keyframes, t - keyframedClip.start, keyframedClip.duration)
      : null

  const scale =
    activeVideoClip?.scale !== undefined && isFinite(activeVideoClip.scale)
      ? Math.max(0.25, Math.min(2.5, activeVideoClip.scale))
      : 1
  const rotation =
    activeVideoClip?.rotation !== undefined && isFinite(activeVideoClip.rotation)
      ? activeVideoClip.rotation
      : 0
  const opacity =
    activeVideoClip?.opacity !== undefined && isFinite(activeVideoClip.opacity)
      ? Math.max(0, Math.min(1, activeVideoClip.opacity))
      : 1

  const audioTarget = activeAudioClip ?? activeVideoClip
  const audioGain = audioTarget
    ? calculateAudioGain(
        audioTarget.volume,
        audioTarget.fadeIn,
        audioTarget.fadeOut,
        t - audioTarget.start,
        audioTarget.duration,
      )
    : 1

  return {
    activeVideoClip,
    activeEffectClip,
    activeTextClips,
    activeAudioClip,
    playbackRate,
    transitionType,
    transitionAlpha,
    keyframeTarget,
    keyframeValue,
    scale,
    rotation,
    opacity,
    audioGain,
  }
}

export function snapTime(
  targetTime: number,
  clips: TimelineClip[],
  excludeId: string,
  playhead: number,
  thresholdSec = 0.25,
): number {
  const candidates = [0, playhead]
  for (const c of clips) {
    if (c.id === excludeId) continue
    candidates.push(c.start, c.start + c.duration)
  }
  let best = targetTime
  let bestDist = thresholdSec
  for (const pt of candidates) {
    const d = Math.abs(targetTime - pt)
    if (d < bestDist) {
      bestDist = d
      best = pt
    }
  }
  return Number(Math.max(0, best).toFixed(2))
}

export function moveClip(
  clips: TimelineClip[],
  clipId: string,
  newStart: number,
  opts?: { snap?: boolean; playhead?: number; thresholdSec?: number },
): TimelineClip[] {
  const target = clips.find((c) => c.id === clipId)
  if (!target) return clips
  let start = isFinite(newStart) ? Math.max(0, newStart) : 0
  if (opts?.snap) {
    start = snapTime(start, clips, clipId, opts.playhead ?? 0, opts.thresholdSec ?? 0.25)
  }
  start = Number(Math.max(0, start).toFixed(2))
  return clips.map((c) => (c.id === clipId ? { ...c, start } : c))
}

export function trimClipEdge(
  clips: TimelineClip[],
  clipId: string,
  edge: 'start' | 'end',
  newTime: number,
  opts?: { snap?: boolean; playhead?: number; minDuration?: number; maxDuration?: number },
): TimelineClip[] {
  const minDur = opts?.minDuration ?? 0.25
  const clip = clips.find((c) => c.id === clipId)
  if (!clip || !isFinite(newTime)) return clips

  let t = Math.max(0, newTime)
  if (opts?.snap) {
    t = snapTime(t, clips, clipId, opts.playhead ?? 0)
  }

  const clipEnd = clip.start + clip.duration
  if (edge === 'start') {
    const clampedStart = Math.min(t, clipEnd - minDur)
    const nextStart = Number(Math.max(0, clampedStart).toFixed(2))
    const nextDur = Number(Math.max(minDur, clipEnd - nextStart).toFixed(2))
    const delta = nextStart - clip.start
    const nextTrimIn = Number(Math.max(0, (clip.trimIn ?? 0) + delta).toFixed(2))
    return clips.map((c) =>
      c.id === clipId ? { ...c, start: nextStart, duration: nextDur, trimIn: nextTrimIn } : c,
    )
  }

  let nextEnd = Math.max(clip.start + minDur, t)
  if (opts?.maxDuration && isFinite(opts.maxDuration)) {
    nextEnd = Math.min(nextEnd, clip.start + opts.maxDuration)
  }
  const nextDur = Number(Math.max(minDur, nextEnd - clip.start).toFixed(2))
  const nextTrimOut = Number(((clip.trimIn ?? 0) + nextDur).toFixed(2))
  return clips.map((c) =>
    c.id === clipId ? { ...c, duration: nextDur, trimOut: nextTrimOut } : c,
  )
}

export function duplicateClip(clips: TimelineClip[], clipId: string): TimelineClip[] {
  const clip = clips.find((c) => c.id === clipId)
  if (!clip) return clips
  const copy: TimelineClip = {
    ...clip,
    id: `${clip.type}-dup-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    name: `${clip.name} (Copy)`,
    start: Number((clip.start + clip.duration).toFixed(2)),
    keyframes: clip.keyframes ? clip.keyframes.map((k, idx) => ({ ...k, id: `${k.id}-c${idx}` })) : [],
  }
  return [...clips, copy]
}

export function deleteClip(clips: TimelineClip[], clipId: string): TimelineClip[] {
  return clips.filter((c) => c.id !== clipId)
}

/**
 * Splits a clip at global `splitTime` if strictly inside `(clip.start, clip.start + clip.duration)`.
 * Partitions keyframes cleanly across the two resulting clips.
 */
export function splitClipAt(clips: TimelineClip[], clipId: string, splitTime: number): TimelineClip[] {
  const idx = clips.findIndex((c) => c.id === clipId)
  if (idx < 0) return clips
  const clip = clips[idx]
  const offset = splitTime - clip.start
  if (!isFinite(offset) || offset <= 0.1 || offset >= clip.duration - 0.1) return clips

  const leftDur = Number(offset.toFixed(2))
  const rightDur = Number((clip.duration - leftDur).toFixed(2))
  const kfs = clip.keyframes ?? []
  const leftKfs = kfs.filter((k) => k.time <= leftDur)
  const rightKfs = kfs
    .filter((k) => k.time >= leftDur)
    .map((k) => ({ ...k, id: `${k.id}-r`, time: Number((k.time - leftDur).toFixed(2)) }))

  const baseTrimIn = clip.trimIn ?? 0
  const left: TimelineClip = {
    ...clip,
    duration: leftDur,
    trimIn: baseTrimIn,
    trimOut: Number((baseTrimIn + leftDur).toFixed(2)),
    keyframes: leftKfs,
  }
  const right: TimelineClip = {
    ...clip,
    id: `${clip.id}-split-${Math.round(splitTime * 100)}`,
    name: `${clip.name} (2)`,
    start: Number((clip.start + leftDur).toFixed(2)),
    duration: rightDur,
    trimIn: Number((baseTrimIn + leftDur).toFixed(2)),
    trimOut: Number((baseTrimIn + clip.duration).toFixed(2)),
    keyframes: rightKfs,
  }

  return [...clips.slice(0, idx), left, right, ...clips.slice(idx + 1)]
}

/**
 * Computes export start/end window from active video track trims, clamped to media duration.
 */
export function computeExportWindow(
  clips: TimelineClip[],
  mediaDuration: number,
): { startTime: number; endTime: number } {
  const safeDur = isFinite(mediaDuration) && mediaDuration > 0 ? mediaDuration : 0
  if (safeDur <= 0) return { startTime: 0, endTime: 0 }
  const videoClips = clips.filter((c) => c.type === 'video' && c.duration > 0)
  if (videoClips.length === 0) return { startTime: 0, endTime: safeDur }

  // A single seeded main clip represents the source media. Do not accidentally
  // shorten a full export because a later overlay/segment was added to the timeline.
  const main = videoClips.find((c) => c.start <= 0.001 && c.duration >= safeDur - 0.25)
  if (main) return { startTime: 0, endTime: safeDur }

  const minStart = Math.min(...videoClips.map((c) => Math.max(0, c.start)))
  const maxEnd = Math.max(...videoClips.map((c) => Math.min(safeDur, c.start + c.duration)))
  const startTime = Math.max(0, Math.min(safeDur - 0.1, minStart))
  const endTime = Math.max(startTime + 0.1, Math.min(safeDur, maxEnd))
  return { startTime, endTime }
}
