export interface Keyframe {
  id: string
  time: number
  value: number
}

export type TransitionType = 'none' | 'dissolve' | 'wipe' | 'glitch' | 'bloom'
export type SpeedMode = '0.25x' | '1.0x' | '4.0x' | 'ramp'
export type KeyframeTarget = 'glitch' | 'sat' | 'bright' | 'contrast' | 'ca' | 'scan'

export interface TimelineClip {
  id: string
  name: string
  start: number
  duration: number
  type: 'video' | 'audio' | 'text'
  content?: string
  track: number // 0: Video, 1: Audio, 2: Text
  keyframes?: Keyframe[]
  keyframeTarget?: KeyframeTarget
  transition?: TransitionType
  speedRate?: number
  speedMode?: SpeedMode
}

export interface TimelineEvaluation {
  activeVideoClip: TimelineClip | null
  activeTextClips: TimelineClip[]
  playbackRate: number
  transitionType: TransitionType
  transitionAlpha: number
  keyframeTarget: KeyframeTarget
  keyframeValue: number | null
}

export const TRANSITION_CODE: Record<TransitionType, number> = {
  none: 0,
  dissolve: 1,
  wipe: 2,
  glitch: 3,
  bloom: 4,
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

  // Transition In (start of clip)
  if (localTime < td) {
    return Math.max(0, Math.min(1, localTime / td))
  }

  // Transition Out (end of clip)
  if (localTime > clipDuration - td) {
    return Math.max(0, Math.min(1, (clipDuration - localTime) / td))
  }

  return 1.0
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
    return Math.max(0.1, Math.min(16.0, explicitRate))
  }
  return 1.0
}

/**
 * Evaluates all active timeline clips at `currentTime` (seconds) into
 * playback rate, transition state, keyframe modulation, and active text clips.
 */
export function evaluateTimelineAt(clips: TimelineClip[], currentTime: number): TimelineEvaluation {
  const t = isFinite(currentTime) && currentTime >= 0 ? currentTime : 0
  const activeTextClips = clips.filter(
    (c) => c.type === 'text' && t >= c.start && t <= c.start + c.duration,
  )
  const activeVideoClips = clips.filter(
    (c) => c.type === 'video' && t >= c.start && t <= c.start + c.duration,
  )
  const activeVideoClip = activeVideoClips.length > 0 ? activeVideoClips[activeVideoClips.length - 1] : null

  if (!activeVideoClip) {
    // Allow keyframe/transition/speed fallback if user selected/added only non-video clips with keyframes
    const keyframedClip = clips.find(
      (c) => c.keyframes && c.keyframes.length > 0 && t >= c.start && t <= c.start + c.duration,
    )
    return {
      activeVideoClip: null,
      activeTextClips,
      playbackRate: 1.0,
      transitionType: 'none',
      transitionAlpha: 1.0,
      keyframeTarget: keyframedClip?.keyframeTarget ?? 'glitch',
      keyframeValue: keyframedClip
        ? interpolateKeyframes(keyframedClip.keyframes, t - keyframedClip.start, keyframedClip.duration)
        : null,
    }
  }

  const localTime = Math.max(0, Math.min(activeVideoClip.duration, t - activeVideoClip.start))
  const playbackRate = calculatePlaybackRate(activeVideoClip.speedMode, activeVideoClip.speedRate, localTime)
  const transitionType = activeVideoClip.transition ?? 'none'
  const transitionAlpha = getTransitionAlpha(transitionType, localTime, activeVideoClip.duration)
  const keyframeTarget = activeVideoClip.keyframeTarget ?? 'glitch'
  const keyframeValue =
    activeVideoClip.keyframes && activeVideoClip.keyframes.length > 0
      ? interpolateKeyframes(activeVideoClip.keyframes, localTime, activeVideoClip.duration)
      : null

  return {
    activeVideoClip,
    activeTextClips,
    playbackRate,
    transitionType,
    transitionAlpha,
    keyframeTarget,
    keyframeValue,
  }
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

  const left: TimelineClip = { ...clip, duration: leftDur, keyframes: leftKfs }
  const right: TimelineClip = {
    ...clip,
    id: `${clip.id}-split-${Math.round(splitTime * 100)}`,
    name: `${clip.name} (2)`,
    start: Number((clip.start + leftDur).toFixed(2)),
    duration: rightDur,
    keyframes: rightKfs,
  }

  return [...clips.slice(0, idx), left, right, ...clips.slice(idx + 1)]
}
