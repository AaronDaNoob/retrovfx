import type { ExportFormat } from './params.ts'
import type { AudioRig } from './audio'

const CANDIDATES: Record<ExportFormat, string[]> = {
  mp4: ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4'],
  webm: ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'],
}

export function isWebCodecsSupported(): boolean {
  return typeof window !== 'undefined' && typeof window.VideoEncoder !== 'undefined'
}

export function pickMime(fmt: ExportFormat): string | null {
  if (typeof MediaRecorder === 'undefined') return null
  return CANDIDATES[fmt].find((m) => MediaRecorder.isTypeSupported(m)) ?? null
}

export interface ExportProgress {
  fraction: number
  elapsed: number // s
  eta: number // s
}

export interface ExportJob {
  canvas: HTMLCanvasElement
  video: HTMLVideoElement
  audio: AudioRig
  fps: number
  bitrateKbps: number
  format: ExportFormat
  startTime?: number
  endTime?: number
  signal: AbortSignal
  onProgress: (p: ExportProgress) => void
}

export interface ExportResult {
  blob: Blob
  ext: 'mp4' | 'webm'
}

function once(el: HTMLMediaElement, ev: string) {
  return new Promise<void>((res) => el.addEventListener(ev, () => res(), { once: true }))
}

/**
 * Real-time export: the processed canvas is captured as a video track, the
 * original audio is routed in through Web Audio, and MediaRecorder encodes both
 * at the chosen bitrate. Honors timeline trim bounds [startTime, endTime].
 */
export async function runExport(job: ExportJob): Promise<ExportResult> {
  const { canvas, video, audio, fps, bitrateKbps, format, signal, onProgress } = job
  const mime = pickMime(format) ?? pickMime(format === 'mp4' ? 'webm' : 'mp4')
  if (!mime) throw new Error('This browser cannot record video (MediaRecorder unsupported).')
  const ext: 'mp4' | 'webm' = mime.startsWith('video/mp4') ? 'mp4' : 'webm'

  const mediaDur = isFinite(video.duration) && video.duration > 0 ? video.duration : 0
  const startTime = Math.max(0, Math.min(mediaDur > 0.2 ? mediaDur - 0.1 : 0, job.startTime ?? 0))
  const endTime =
    mediaDur > 0
      ? Math.max(startTime + 0.1, Math.min(mediaDur, job.endTime ?? mediaDur))
      : 0
  const span = Math.max(0.1, endTime - startTime)

  audio.resume()
  const stream = canvas.captureStream(fps)
  // Ask the canvas track for a frame before recording and keep the source
  // video playing at 1x; the render loop will continue uploading every frame.
  const canvasTrack = stream.getVideoTracks()[0] as (MediaStreamTrack & { requestFrame?: () => void }) | undefined
  canvasTrack?.requestFrame?.()
  audio.dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t))

  const audioBps = Math.round(Math.min(128_000, Math.max(32_000, bitrateKbps * 1000 * 0.15)))
  const rec = new MediaRecorder(stream, {
    mimeType: mime,
    videoBitsPerSecond: bitrateKbps * 1000,
    audioBitsPerSecond: audioBps,
  })
  const chunks: Blob[] = []
  let recorderError: Error | null = null
  rec.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data)
  }
  const stopped = new Promise<void>((resolve, reject) => {
    rec.onstop = () => (recorderError ? reject(recorderError) : resolve())
    rec.onerror = (event) => {
      const detail = (event as ErrorEvent).error
      recorderError = new Error(detail?.message || 'MediaRecorder failed during export.')
      if (rec.state !== 'inactive') rec.stop()
    }
  })

  const wasLoop = video.loop
  const wasRate = video.playbackRate
  const wasMuted = video.muted
  const wasVolume = video.volume
  video.loop = false
  video.muted = false
  video.volume = 1
  video.playbackRate = 1
  video.pause()
  if (Math.abs(video.currentTime - startTime) > 0.02) {
    video.currentTime = startTime
    await once(video, 'seeked')
  }

  const t0 = performance.now()
  rec.start(250)
  try {
    await video.play()
  } catch (e) {
    video.loop = wasLoop
    video.muted = wasMuted
    video.volume = wasVolume
    if (rec.state !== 'inactive') rec.stop()
    await stopped
    stream.getTracks().forEach((t) => t.stop())
    throw new Error('Playback could not start for export: ' + (e instanceof Error ? e.message : String(e)))
  }

  const fullSourceExport = endTime >= mediaDur - 0.02
  await new Promise<void>((resolve) => {
    let id = 0
    let settled = false
    const finish = () => {
      if (settled) return
      settled = true
      clearTimeout(id)
      video.removeEventListener('ended', onEnded)
      resolve()
    }
    const onEnded = () => finish()
    const tick = () => {
      const elapsed = (performance.now() - t0) / 1000
      const covered = Math.max(0, video.currentTime - startTime)
      const fraction = Math.min(1, covered / span)
      onProgress({ fraction, elapsed, eta: fraction > 0.02 ? (elapsed / fraction) * (1 - fraction) : NaN })
      // For a full-source export, wait for the media element's ended event so
      // the final frame is recorded. For a trimmed range, stop only at the
      // requested boundary, not an early 30ms heuristic.
      if (signal.aborted) return finish()
      if (!fullSourceExport && video.currentTime >= endTime - 0.005) return finish()
      canvasTrack?.requestFrame?.()
      id = window.setTimeout(tick, 50)
    }
    video.addEventListener('ended', onEnded, { once: true })
    signal.addEventListener('abort', finish, { once: true })
    id = window.setTimeout(tick, 50)
  })

  video.pause()
  video.loop = wasLoop
  video.muted = wasMuted
  video.volume = wasVolume
  if (!signal.aborted) {
    // Give MediaRecorder one complete timeslice after the final frame.
    await new Promise((r) => setTimeout(r, 650))
  }
  if (rec.state !== 'inactive') {
    rec.requestData()
    rec.stop()
  }
  await stopped
  stream.getTracks().forEach((t) => t.stop())

  video.playbackRate = wasRate
  if (signal.aborted) throw new DOMException('Export cancelled', 'AbortError')
  if (recorderError) throw recorderError
  onProgress({ fraction: 1, elapsed: (performance.now() - t0) / 1000, eta: 0 })
  const blob = new Blob(chunks, { type: mime.split(';')[0] })
  if (blob.size === 0) throw new Error('Export produced an empty file. Please try again with a different format.')
  return { blob, ext }
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
