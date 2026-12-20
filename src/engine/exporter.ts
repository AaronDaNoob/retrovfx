import type { ExportFormat } from './params'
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
 * at the chosen bitrate. Runs at 1x speed, so audio and picture are locked.
 */
export async function runExport(job: ExportJob): Promise<ExportResult> {
  const { canvas, video, audio, fps, bitrateKbps, format, signal, onProgress } = job
  const mime = pickMime(format) ?? pickMime(format === 'mp4' ? 'webm' : 'mp4')
  if (!mime) throw new Error('This browser cannot record video (MediaRecorder unsupported).')
  const ext: 'mp4' | 'webm' = mime.startsWith('video/mp4') ? 'mp4' : 'webm'

  audio.resume()
  const stream = canvas.captureStream(fps)
  audio.dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t))

  const audioBps = Math.round(Math.min(128_000, Math.max(32_000, bitrateKbps * 1000 * 0.15)))
  const rec = new MediaRecorder(stream, {
    mimeType: mime,
    videoBitsPerSecond: bitrateKbps * 1000,
    audioBitsPerSecond: audioBps,
  })
  const chunks: Blob[] = []
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data)
  const stopped = new Promise<void>((res) => (rec.onstop = () => res()))

  const wasLoop = video.loop
  video.loop = false
  video.pause()
  if (video.currentTime > 0.01) {
    video.currentTime = 0
    await once(video, 'seeked')
  }

  const t0 = performance.now()
  rec.start(500)
  try {
    await video.play()
  } catch (e) {
    // playback was refused (autoplay policy, decode error): don't leave the recorder running
    video.loop = wasLoop
    if (rec.state !== 'inactive') rec.stop()
    await stopped
    stream.getTracks().forEach((t) => t.stop())
    throw new Error('Playback could not start for export: ' + (e instanceof Error ? e.message : String(e)))
  }

  const duration = video.duration
  await new Promise<void>((resolve) => {
    const tick = () => {
      const fraction = isFinite(duration) && duration > 0 ? Math.min(1, video.currentTime / duration) : 0
      const elapsed = (performance.now() - t0) / 1000
      onProgress({ fraction, elapsed, eta: fraction > 0.02 ? (elapsed / fraction) * (1 - fraction) : NaN })
      if (video.ended || signal.aborted) return resolve()
      id = window.setTimeout(tick, 200)
    }
    let id = window.setTimeout(tick, 200)
    signal.addEventListener('abort', () => (clearTimeout(id), resolve()), { once: true })
    video.addEventListener('ended', () => (clearTimeout(id), resolve()), { once: true })
  })

  video.pause()
  video.loop = wasLoop
  // let the encoder see the final frame
  if (!signal.aborted) await new Promise((r) => setTimeout(r, 250))
  if (rec.state !== 'inactive') rec.stop()
  await stopped
  stream.getTracks().forEach((t) => t.stop())

  if (signal.aborted) throw new DOMException('Export cancelled', 'AbortError')
  onProgress({ fraction: 1, elapsed: (performance.now() - t0) / 1000, eta: 0 })
  return { blob: new Blob(chunks, { type: mime.split(';')[0] }), ext }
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
