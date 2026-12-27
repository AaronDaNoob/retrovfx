import { useCallback, useEffect, useRef, useState } from 'react'
import Inspector from './components/Inspector'
import { Timeline, type TimelineClip } from './components/Timeline'
import { evaluateTimelineAt, splitClipAt } from './engine/timelineEngine'
import { Btn } from './components/ui'
import { AudioRig } from './engine/audio'
import { downloadBlob, runExport, type ExportProgress } from './engine/exporter'
import { OsdPainter } from './engine/osd'
import { BITRATE_STOPS, defaultSettings, fmtTime, outputSize, EFFECTS, type Settings } from './engine/params'
import { PRESETS, applyPreset } from './engine/presets'
import { parseCubeLut } from './engine/lut'
import { Renderer } from './engine/renderer'
import { buildUniforms } from './engine/uniforms'
import { VisitorCount } from './Landing'

type ExportUi =
  | { status: 'idle' }
  | { status: 'running'; p: ExportProgress; info: string }
  | { status: 'done'; filename: string; size: number; blob: Blob }
  | { status: 'error'; message: string }

const fmtClock = (s: number) => {
  if (!isFinite(s) || s < 0) return '--:--'
  const t = Math.round(s)
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
}

const MAX_BYTES = 500 * 1024 * 1024
const fmtBytes = (n: number) => (n >= 1024 * 1024 ? (n / 1024 / 1024).toFixed(0) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB')
type Zoom = 'fit' | 1 | 2

export default function App({ initialPreset, onHome }: { initialPreset?: string; onHome: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const audioRef = useRef<AudioRig | null>(null)
  const urlRef = useRef<string | null>(null)

  const startPreset = PRESETS.find((p) => p.id === initialPreset)
  const [s, setS] = useState<Settings>(() => (startPreset ? applyPreset(defaultSettings(), startPreset) : defaultSettings()))
  const [activePreset, setActivePreset] = useState<string | null>(startPreset ? startPreset.id : 'clean')
  const settingsRef = useRef(s)
  settingsRef.current = s

  const [fileName, setFileName] = useState('')
  const [src, setSrc] = useState<{ w: number; h: number } | null>(null)
  const [duration, setDuration] = useState(0)
  const [out, setOut] = useState<{ w: number; h: number } | null>(null)
  const [fps, setFps] = useState<number | null>(null)
  const [playing, setPlaying] = useState(false)
  const [loop, setLoop] = useState(true)
  const [volume, setVolume] = useState(1)
  const [muted, setMuted] = useState(false)
  const rendererRef = useRef<Renderer | null>(null)
  const [lutInfo, setLutInfo] = useState<string | null>(null)
  const [clips, setClips] = useState<TimelineClip[]>([])
  const clipsRef = useRef(clips)
  clipsRef.current = clips
  const [timelineTime, setTimelineTime] = useState(0)

  const loadLutFile = async (file: File) => {
    try {
      const text = await file.text()
      const lut = parseCubeLut(text)
      if (rendererRef.current) {
        rendererRef.current.uploadLut(lut.size, lut.data)
      }
      setS((prev) => ({
        ...prev,
        enabled: { ...prev.enabled, lut: true },
        v: { ...prev.v, lutMix: 1, lutSize: lut.size },
      }))
      setLutInfo(`${file.name} (${lut.size}³ LUT)`)
    } catch (e) {
      setLutInfo(e instanceof Error ? e.message : 'Failed to parse .cube file')
    }
  }

  const clearLutFile = () => {
    rendererRef.current?.clearLut()
    setS((prev) => ({
      ...prev,
      enabled: { ...prev.enabled, lut: false },
    }))
    setLutInfo(null)
  }
  const [split, setSplit] = useState({ on: false, pos: 0.5 })
  const splitRef = useRef(split)
  splitRef.current = split
  const [dragging, setDragging] = useState(false)
  const [loading, setLoading] = useState<{ name: string; pct: number | null } | null>(null)
  const [zoom, setZoom] = useState<Zoom>('fit')
  const pendingRef = useRef<(() => void) | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [glError, setGlError] = useState<string | null>(null)
  const [stageBox, setStageBox] = useState({ w: 0, h: 0 })
  const [exportUi, setExportUi] = useState<ExportUi>({ status: 'idle' })
  const exportingRef = useRef(false)
  const abortRef = useRef<AbortController | null>(null)
  const playingRef = useRef(false)

  const hasVideo = !!src

  // ------------------------------------------------------------ render loop
  useEffect(() => {
    const canvas = canvasRef.current!
    const video = videoRef.current!
    let renderer: Renderer
    try {
      renderer = new Renderer(canvas)
      rendererRef.current = renderer
    } catch (e) {
      setGlError(e instanceof Error ? e.message : String(e))
      return
    }
    const osd = new OsdPainter()
    const t0 = performance.now()
    let raf = 0
    let lastW = 0
    let lastH = 0
    let lastUiTime = -1

    const tick = () => {
      raf = requestAnimationFrame(tick)
      if (!video.videoWidth || video.readyState < 2) return
      const st = settingsRef.current
      const vw = video.videoWidth
      const vh = video.videoHeight
      const { w, h } = outputSize(vw, vh, st.exp.res)
      if (w !== lastW || h !== lastH) {
        renderer.setSize(w, h)
        lastW = w
        lastH = h
        setOut({ w, h })
      }
      renderer.uploadSource(video)

      const now = (performance.now() - t0) / 1000
      const clps = clipsRef.current
      const tl = evaluateTimelineAt(clps, video.currentTime)
      if (Math.abs(video.playbackRate - tl.playbackRate) > 0.01) {
        try {
          video.playbackRate = tl.playbackRate
        } catch {
          /* ignore unsupported rate */
        }
      }
      if (Math.abs(video.currentTime - lastUiTime) >= 0.05) {
        lastUiTime = video.currentTime
        setTimelineTime(video.currentTime)
      }

      osd.resize(w / h)
      const osdOn = (st.osd.on || tl.activeTextClips.length > 0) && osd.paint(st.osd, { currentTime: video.currentTime, playing: !video.paused && !video.ended, now }, clps)
      if (osdOn) renderer.uploadOsd(osd.canvas)

      const sp = splitRef.current
      const u = buildUniforms(st, { w, h, vw, vh, now, osdOn: !!osdOn, split: sp.on && !exportingRef.current ? sp.pos : 0, timeline: tl })
      renderer.render(u)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      rendererRef.current = null
    }
  }, [])

  // ------------------------------------------------------------ video events
  useEffect(() => {
    const v = videoRef.current!
    const onPlay = () => {
      playingRef.current = true
      setPlaying(true)
    }
    const onPause = () => {
      playingRef.current = false
      setPlaying(false)
    }
    const onErr = () => {
      if (!v.getAttribute('src')) return // fired by removing the source, not a real failure
      setMessage('This file could not be decoded by your browser (unsupported codec or corrupt file). Try an H.264 MP4 or a WebM.')
      setSrc(null)
      setFileName('')
    }
    v.addEventListener('play', onPlay)
    v.addEventListener('pause', onPause)
    v.addEventListener('ended', onPause)
    v.addEventListener('error', onErr)

    // frame-rate estimate
    let last = -1
    let ema = 0
    let handle = 0
    const rvfc = (v as HTMLVideoElement & { requestVideoFrameCallback?: (cb: (n: number, m: { mediaTime: number }) => void) => number }).requestVideoFrameCallback?.bind(v)
    const cb = (_n: number, m: { mediaTime: number }) => {
      const d = m.mediaTime - last
      if (last >= 0 && d > 0.004 && d < 0.2) {
        ema = ema ? ema * 0.9 + (1 / d) * 0.1 : 1 / d
        setFps((prev) => (prev === Math.round(ema) ? prev : Math.round(ema)))
      }
      last = m.mediaTime
      handle = rvfc!(cb)
    }
    if (rvfc) handle = rvfc(cb)
    return () => {
      v.removeEventListener('play', onPlay)
      v.removeEventListener('pause', onPause)
      v.removeEventListener('ended', onPause)
      v.removeEventListener('error', onErr)
      void handle
    }
  }, [])

  // ------------------------------------------------------------ audio gain
  const applyGain = useCallback(() => {
    audioRef.current?.setMonitor(exportingRef.current || muted ? 0 : volume)
  }, [muted, volume])
  useEffect(applyGain, [applyGain])

  // ------------------------------------------------------------ loading
  const loadUrl = useCallback(
    (url: string, name: string, revoke: boolean) => {
      const v = videoRef.current!
      if (!audioRef.current) {
        try {
          audioRef.current = new AudioRig(v)
        } catch {
          /* audio routing unavailable: preview still works, export will be silent */
        }
      }
      audioRef.current?.resume()
      // drop listeners of any load that has not finished, so a stale one cannot fire for the new file
      pendingRef.current?.()
      if (urlRef.current) URL.revokeObjectURL(urlRef.current)
      urlRef.current = revoke ? url : null
      setMessage(null)
      setLoading({ name, pct: null })
      setClips([])
      setTimelineTime(0)
      v.pause()
      v.playbackRate = 1
      v.src = url
      v.loop = true
      setLoop(true)

      const cleanup = () => {
        v.removeEventListener('loadedmetadata', onMeta)
        v.removeEventListener('progress', onProgress)
        v.removeEventListener('error', onFail)
        pendingRef.current = null
      }
      const onProgress = () => {
        if (!v.duration || !v.buffered.length) return
        setLoading({ name, pct: Math.min(100, Math.round((v.buffered.end(v.buffered.length - 1) / v.duration) * 100)) })
      }
      const onMeta = () => {
        cleanup()
        setLoading(null)
        if (!v.videoWidth || !v.videoHeight) {
          setMessage('This file has no video track, so there is nothing to process.')
          setSrc(null)
          setFileName('')
          return
        }
        setSrc({ w: v.videoWidth, h: v.videoHeight })
        setDuration(v.duration)
        setFileName(name)
        setFps(null)
        setZoom('fit')
        setTimelineTime(0)
        if (clipsRef.current.length === 0 && isFinite(v.duration) && v.duration > 0) {
          setClips([
            {
              id: `video-main-${Date.now()}`,
              name: name.replace(/\.[^.]+$/, '') || 'Main Video',
              start: 0,
              duration: Number(v.duration.toFixed(2)),
              type: 'video',
              track: 0,
              keyframes: [],
              keyframeTarget: 'glitch',
              transition: 'none',
              speedMode: '1.0x',
            },
          ])
        }
        applyGain()
      }
      const onFail = () => {
        cleanup()
        setLoading(null)
      }
      pendingRef.current = cleanup
      v.addEventListener('loadedmetadata', onMeta)
      v.addEventListener('progress', onProgress)
      v.addEventListener('error', onFail)
      v.load()
    },
    [applyGain],
  )

  const removeMedia = useCallback(() => {
    const v = videoRef.current!
    if (exportingRef.current) return
    pendingRef.current?.()
    v.pause()
    v.playbackRate = 1
    v.removeAttribute('src')
    v.load()
    if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    urlRef.current = null
    setSrc(null)
    setOut(null)
    setFileName('')
    setDuration(0)
    setTimelineTime(0)
    setClips([])
    setFps(null)
    setLoading(null)
    setMessage(null)
  }, [])

  // release everything when leaving the lab
  useEffect(() => {
    const v = videoRef.current!
    return () => {
      pendingRef.current?.()
      v.pause()
      v.removeAttribute('src')
      v.load()
      if (urlRef.current) URL.revokeObjectURL(urlRef.current)
      void audioRef.current?.ctx.close().catch(() => undefined)
      audioRef.current = null
    }
  }, [])

  const loadFile = useCallback(
    (f: File | undefined | null) => {
      if (!f) return
      if (exportingRef.current) return
      if (!f.type.startsWith('video/') && !/\.(mp4|mov|webm|m4v|mkv)$/i.test(f.name)) {
        setMessage(`"${f.name}" is not a video file. Use .mp4, .mov, .m4v or .webm.`)
        return
      }
      if (f.size === 0) {
        setMessage(`"${f.name}" is empty (0 bytes).`)
        return
      }
      if (f.size > MAX_BYTES) {
        setMessage(`"${f.name}" is ${fmtBytes(f.size)}. The limit is ${fmtBytes(MAX_BYTES)}, because the whole clip is decoded in your browser.`)
        return
      }
      loadUrl(URL.createObjectURL(f), f.name, true)
      setS((p) => ({ ...p, exp: { ...p.exp, name: f.name.replace(/\.[^.]+$/, '') + '-retro' } }))
    },
    [loadUrl],
  )

  const loadSample = () => loadUrl(import.meta.env.BASE_URL + 'sample.webm', 'sample-clip.webm', false)

  // window-level drag & drop
  useEffect(() => {
    const over = (e: DragEvent) => {
      e.preventDefault()
      setDragging(true)
    }
    const leave = (e: DragEvent) => {
      if (e.relatedTarget === null) setDragging(false)
    }
    const drop = (e: DragEvent) => {
      e.preventDefault()
      setDragging(false)
      loadFile(e.dataTransfer?.files?.[0])
    }
    window.addEventListener('dragover', over)
    window.addEventListener('dragleave', leave)
    window.addEventListener('drop', drop)
    return () => {
      window.removeEventListener('dragover', over)
      window.removeEventListener('dragleave', leave)
      window.removeEventListener('drop', drop)
    }
  }, [loadFile])

  // ------------------------------------------------------------ transport
  const togglePlay = useCallback(() => {
    const v = videoRef.current!
    if (!hasVideo || exportingRef.current) return
    audioRef.current?.resume()
    if (v.paused || v.ended) {
      if (v.ended || v.currentTime >= v.duration - 0.05) v.currentTime = 0
      void v.play().catch(() => undefined)
    } else v.pause()
  }, [hasVideo])

  const seekBy = useCallback((d: number) => {
    const v = videoRef.current!
    if (exportingRef.current) return
    v.currentTime = Math.min(Math.max(0, v.currentTime + d), v.duration || 0)
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t.tagName === 'INPUT' && (t as HTMLInputElement).type !== 'range') return
      if (t.tagName === 'SELECT' || t.tagName === 'TEXTAREA' || t.tagName === 'SUMMARY') return
      // a focused button handles Space itself; do not also toggle playback
      if (e.code === 'Space' && t.tagName === 'BUTTON') return
      if (e.code === 'Space') {
        e.preventDefault()
        togglePlay()
      } else if (e.code === 'ArrowLeft' && t.tagName !== 'INPUT') seekBy(-1)
      else if (e.code === 'ArrowRight' && t.tagName !== 'INPUT') seekBy(1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [togglePlay, seekBy])

  // ------------------------------------------------------------ stage fit
  useEffect(() => {
    const el = stageRef.current!
    const ro = new ResizeObserver(() => setStageBox({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    setStageBox({ w: el.clientWidth, h: el.clientHeight })
    return () => ro.disconnect()
  }, [])

  const aspect = out ? out.w / out.h : 16 / 9
  const pad = 24
  const availW = Math.max(0, stageBox.w - pad * 2)
  const availH = Math.max(0, stageBox.h - pad * 2)
  const fitW = Math.floor(Math.min(availW, availH * aspect))
  const fitH = Math.floor(fitW / aspect)
  const shownW = zoom === 'fit' || !out ? fitW : out.w * zoom
  const shownH = zoom === 'fit' || !out ? fitH : out.h * zoom

  // ------------------------------------------------------------ export
  const captureSnapshot = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas || !hasVideo) return
    canvas.toBlob((blob) => {
      if (!blob) return
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${s.exp.name || 'retrovfx-snapshot'}-${Math.round(videoRef.current?.currentTime || 0)}s.png`
      a.click()
      URL.revokeObjectURL(url)
    }, 'image/png')
  }, [hasVideo, s.exp.name])

  const startExport = async () => {
    const video = videoRef.current!
    const canvas = canvasRef.current!
    const rig = audioRef.current
    if (!hasVideo || exportingRef.current) return
    if (!rig) {
      setMessage('Audio routing is unavailable in this browser; cannot export with sound.')
      return
    }
    const st = settingsRef.current
    const kbps = BITRATE_STOPS[st.exp.bitrateIdx]
    const ac = new AbortController()
    abortRef.current = ac
    exportingRef.current = true
    applyGain()
    const info = `${out?.w}×${out?.h} · ${st.exp.fps} fps · ${kbps >= 1000 ? kbps / 1000 + ' Mbps' : kbps + ' kbps'}`
    setExportUi({ status: 'running', p: { fraction: 0, elapsed: 0, eta: NaN }, info })
    try {
      const res = await runExport({
        canvas, video, audio: rig, fps: st.exp.fps, bitrateKbps: kbps, format: st.exp.format, signal: ac.signal,
        onProgress: (p) => setExportUi({ status: 'running', p, info }),
      })
      const filename = `${st.exp.name || 'retrovfx-export'}.${res.ext}`
      downloadBlob(res.blob, filename)
      setExportUi({ status: 'done', filename, size: res.blob.size, blob: res.blob })
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') setExportUi({ status: 'idle' })
      else setExportUi({ status: 'error', message: e instanceof Error ? e.message : String(e) })
    } finally {
      exportingRef.current = false
      applyGain()
      video.currentTime = 0
      video.loop = true
    }
  }

  // ------------------------------------------------------------ split drag
  const onSplitDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = e.currentTarget
    el.setPointerCapture(e.pointerId)
    const rect = el.parentElement!.getBoundingClientRect()
    const move = (ev: PointerEvent) => setSplit((p) => ({ ...p, pos: Math.min(0.98, Math.max(0.02, (ev.clientX - rect.left) / rect.width)) }))
    const up = () => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
  }

  const exporting = exportUi.status === 'running'
  const activeEffectCount = Object.values(s.enabled).filter(Boolean).length

  return (
    <div className="lab-shell flex h-full w-full flex-col bg-bg text-ink">
      <video ref={videoRef} className="hidden" playsInline preload="auto" />
      <input ref={fileRef} type="file" accept=".mp4,.mov,.webm,.m4v,video/*" className="hidden" onChange={(e) => { loadFile(e.target.files?.[0]); e.target.value = '' }} />

      {/* ------------------------------------------------ top bar */}
      <header className="lab-header flex shrink-0 items-center gap-2 border-b border-line bg-panel px-3 sm:gap-4">
        <button type="button" onClick={onHome} disabled={exporting} className="lab-brand flex items-center gap-2 disabled:opacity-50" aria-label="Back to home page" title="Back to home">
          <span className="lab-wordmark hidden whitespace-nowrap sm:inline">RetroVFX</span>
        </button>
        <span className="hidden border-l border-line pl-4 text-[10px] uppercase tracking-[0.16em] text-dim md:inline">Labs / Edit</span>
        <div className="editor-metrics"><VisitorCount /></div>
        <div className="flex-1" />
        <span className="lab-status hidden items-center gap-2 text-[10px] text-dim lg:flex"><i className="status-dot" /> {hasVideo ? 'SIGNAL LOCKED' : 'AWAITING MEDIA'} <b className="font-normal text-faint">·</b> {activeEffectCount} FX ACTIVE</span>
        <Btn onClick={() => fileRef.current?.click()} disabled={exporting} className="lab-action lab-import-action">{hasVideo ? 'Replace media' : 'Import media'}</Btn>
        {hasVideo && <Btn onClick={removeMedia} disabled={exporting} title="Remove the loaded video" className="lab-action lab-remove-action">Remove</Btn>}
        {hasVideo && <Btn onClick={captureSnapshot} disabled={exporting} title="Capture current frame as PNG snapshot" className="lab-action">Snapshot</Btn>}
        <Btn primary onClick={startExport} disabled={!hasVideo || exporting} className="lab-action">Export</Btn>
      </header>

      <div className="lab-workspace flex min-h-0 flex-1 flex-col lg:flex-row">
        <aside className="lab-sidebar hidden w-[228px] shrink-0 border-r border-line bg-panel lg:flex lg:flex-col">
          <div className="sidebar-heading"><span>Workspace</span><span className="tnum text-faint">01</span></div>
          <button type="button" onClick={() => fileRef.current?.click()} disabled={exporting} className="media-import"><span className="import-glyph">+</span><span><b>Import media</b><small>MP4 · MOV · WEBM</small></span></button>
          <div className="sidebar-heading mt-2"><span>Effect library</span><span className="tnum text-faint">{EFFECTS.length}</span></div>
          <div className="effect-library slim-scroll max-h-[34%] shrink-0">
            {EFFECTS.map((fx) => (
              <button
                key={fx.id}
                type="button"
                onClick={() => {
                  setActivePreset(null)
                  setS((prev) => ({ ...prev, enabled: { ...prev.enabled, [fx.id]: !prev.enabled[fx.id] } }))
                }}
                className={'effect-library-item ' + (s.enabled[fx.id] ? 'is-active' : '')}
              >
                <span className="effect-swatch" />
                <span className="truncate">{fx.label.split(' / ')[0].replace(' & ', ' + ')}</span>
                <span className="tnum ml-auto text-faint">{s.enabled[fx.id] ? 'ON' : '—'}</span>
              </button>
            ))}
          </div>
          <div className="sidebar-heading"><span>Presets ({PRESETS.length})</span></div>
          <div className="quick-presets slim-scroll min-h-0 flex-1 overflow-y-auto">
            {PRESETS.map((p, idx) => <button key={p.id} type="button" onClick={() => { setS((prev) => applyPreset(prev, p)); setActivePreset(p.id) }} className={'quick-preset ' + (activePreset === p.id ? 'is-selected' : '')}><span className="preset-index tnum">{String(idx).padStart(2, '0')}</span><span className="truncate">{p.label}</span></button>)}
          </div>
          <div className="sidebar-foot tnum">LOCAL PROCESSING<br /><span>NO MEDIA UPLOADS</span></div>
        </aside>

        {/* ------------------------------------------------ center stage */}
        <main className="lab-main flex min-w-0 shrink-0 flex-col lg:flex-1 lg:shrink">
          <div className="stage-toolbar flex items-center justify-between border-b border-line bg-bg px-3 py-2">
            <span className="tnum text-[10px] uppercase tracking-[0.14em] text-dim">Preview / <b className="font-normal text-ink">{hasVideo ? fileName || 'Untitled clip' : 'No media loaded'}</b></span>
            <span className="tnum text-[10px] text-faint">{out ? `${out.w} × ${out.h}` : '—'} <span className="mx-2 text-line">|</span> {zoom === 'fit' ? 'FIT' : `${zoom}×`} <span className="mx-2 text-line">|</span> {fps ?? '--'} FPS</span>
          </div>
          <div ref={stageRef} className="relative h-[40vh] min-h-0 bg-[#090909] lg:h-auto lg:flex-1">
            <div className="slim-scroll absolute inset-0 flex overflow-auto">
              <div className="relative m-auto shrink-0" style={{ width: hasVideo ? shownW : 0, height: hasVideo ? shownH : 0, visibility: hasVideo ? 'visible' : 'hidden' }}>
                <canvas
                  ref={canvasRef}
                  className="block h-full w-full border border-line"
                  style={{ imageRendering: out && src && out.h < Math.min(src.w, src.h) * 0.9 && shownH > out.h ? 'pixelated' : 'auto' }}
                />
                {split.on && !exporting && (
                  <>
                    <span className="tnum absolute left-1 top-1 border border-line bg-bg px-1 text-[9px] text-dim">SOURCE</span>
                    <span className="tnum absolute right-1 top-1 border border-line bg-bg px-1 text-[9px] text-amber">FX</span>
                    <div className="absolute inset-y-0 w-4 -translate-x-1/2 cursor-col-resize touch-none" style={{ left: split.pos * 100 + '%' }} onPointerDown={onSplitDown}>
                      <div className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-amber" />
                      <div className="absolute left-1/2 top-1/2 flex h-6 w-3 -translate-x-1/2 -translate-y-1/2 items-center justify-center border border-amber bg-bg">
                        <span className="h-3 w-px bg-amber" />
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>

            {!hasVideo && (
              <div className="absolute inset-0 flex items-center justify-center p-6">
                <div
                  className={'flex w-full max-w-[460px] flex-col items-center gap-4 border border-dashed px-8 py-12 text-center ' + (dragging ? 'border-amber bg-raised' : 'border-faint')}
                >
                  <div className="text-[13px] font-semibold uppercase tracking-[0.12em]">Drop a video here</div>
                  <div className="tnum text-[11px] text-dim">.mp4 &nbsp; .mov &nbsp; .m4v &nbsp; .webm · up to {fmtBytes(MAX_BYTES)}</div>
                  <div className="flex gap-2">
                    <Btn primary onClick={() => fileRef.current?.click()}>Browse files</Btn>
                    <Btn onClick={loadSample}>Load Sample Clip</Btn>
                  </div>
                  <p className="max-w-[320px] text-[10px] leading-4 text-faint">Everything runs in your browser. Your video is never uploaded.</p>
                  {message && <p role="alert" className="max-w-[360px] border border-line bg-bg px-2 py-1 text-[11px] leading-4 text-amber">{message}</p>}
                  {glError && <p className="max-w-[360px] border border-line bg-bg px-2 py-1 text-[11px] leading-4 text-amber">{glError}</p>}
                </div>
              </div>
            )}
            {hasVideo && message && <div role="alert" className="absolute left-3 top-3 max-w-[420px] border border-line bg-bg px-2 py-1 text-[11px] text-amber">{message}</div>}
            {loading && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-bg/90" role="status" aria-live="polite">
                <span className="tnum max-w-[80%] truncate text-[11px] uppercase tracking-[0.14em] text-dim">Reading {loading.name}</span>
                <span className="tape-load block h-1 w-44" />
                <span className="tnum text-[10px] text-faint">{loading.pct === null ? 'waiting for the first frame…' : loading.pct + '% buffered'}</span>
              </div>
            )}
            {dragging && hasVideo && (
              <div className="pointer-events-none absolute inset-2 flex items-center justify-center border border-dashed border-amber bg-bg/80 text-[12px] font-semibold uppercase tracking-[0.12em] text-amber">
                Drop to replace video
              </div>
            )}
          </div>

          {/* ------------------------------------------------ transport */}
          <Transport
            video={videoRef}
            enabled={hasVideo && !exporting}
            playing={playing}
            onToggle={togglePlay}
            loop={loop}
            onLoop={() => {
              const v = videoRef.current!
              v.loop = !loop
              setLoop(!loop)
            }}
            zoom={zoom}
            onZoom={setZoom}
            split={split.on}
            onSplit={() => setSplit((p) => ({ ...p, on: !p.on }))}
            muted={muted}
            onMute={() => setMuted((m) => !m)}
            volume={volume}
            onVolume={(x) => {
              setVolume(x)
              if (x > 0) setMuted(false)
            }}
          />

          {/* ------------------------------------------------ timeline / editing suite */}
          <Timeline
            clips={clips}
            currentTime={timelineTime}
            duration={duration}
            playing={playing}
            onTogglePlay={togglePlay}
            onSeek={(t) => {
              const v = videoRef.current
              if (!v || exportingRef.current) return
              v.currentTime = Math.min(Math.max(0, t), v.duration || t)
              setTimelineTime(v.currentTime)
            }}
            onAddClip={(clip) => setClips((prev) => [...prev, clip])}
            onUpdateClip={(id, updates) =>
              setClips((prev) => prev.map((c) => (c.id === id ? { ...c, ...updates } : c)))
            }
            onDeleteClip={(id) => setClips((prev) => prev.filter((c) => c.id !== id))}
            onSplitClip={(id, splitTime) => setClips((prev) => splitClipAt(prev, id, splitTime))}
          />
        </main>

        {/* ------------------------------------------------ inspector */}
        <aside className="min-h-0 w-full flex-1 border-t border-line bg-panel lg:h-full lg:w-[320px] lg:flex-none lg:shrink-0 lg:border-l lg:border-t-0">
          <Inspector s={s} setS={setS} activePreset={activePreset} setActivePreset={setActivePreset} src={src} duration={duration} onLoadLut={loadLutFile} onClearLut={clearLutFile} lutInfo={lutInfo} />
        </aside>
      </div>

      {exportUi.status !== 'idle' && (
        <ExportDialog
          ui={exportUi}
          onCancel={() => abortRef.current?.abort()}
          onClose={() => setExportUi({ status: 'idle' })}
          onAgain={() => exportUi.status === 'done' && downloadBlob(exportUi.blob, exportUi.filename)}
        />
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
function Transport(props: {
  video: React.RefObject<HTMLVideoElement>
  enabled: boolean
  playing: boolean
  onToggle: () => void
  loop: boolean
  onLoop: () => void
  zoom: Zoom
  onZoom: (z: Zoom) => void
  split: boolean
  onSplit: () => void
  muted: boolean
  onMute: () => void
  volume: number
  onVolume: (v: number) => void
}) {
  const [t, setT] = useState({ cur: 0, dur: 0 })
  const scrubbing = useRef(false)
  useEffect(() => {
    const id = window.setInterval(() => {
      const v = props.video.current
      if (v && !scrubbing.current) setT((p) => (p.cur === v.currentTime && p.dur === v.duration ? p : { cur: v.currentTime, dur: v.duration || 0 }))
    }, 50)
    return () => clearInterval(id)
  }, [props.video])

  const pct = t.dur ? (t.cur / t.dur) * 100 : 0
  const vpct = (props.muted ? 0 : props.volume) * 100
  const dis = !props.enabled

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-line bg-panel px-3 py-1.5 lg:h-11 lg:flex-nowrap lg:gap-3 lg:py-0">
      <Btn onClick={props.onToggle} disabled={dis} className="w-[68px]" title="Space">
        {props.playing ? 'Pause' : 'Play'}
      </Btn>
      <span className="tnum w-[64px] shrink-0 text-right text-[12px] text-ink">{fmtTime(t.cur)}</span>
      <input
        type="range"
        className="rng order-last min-w-[120px] basis-full lg:order-none lg:basis-auto lg:flex-1"
        min={0}
        max={1000}
        step={1}
        disabled={dis}
        value={t.dur ? Math.round((t.cur / t.dur) * 1000) : 0}
        style={{ ['--p' as string]: pct + '%' }}
        aria-label="Scrub"
        onPointerDown={() => (scrubbing.current = true)}
        onPointerUp={() => (scrubbing.current = false)}
        onChange={(e) => {
          const v = props.video.current!
          const time = (parseInt(e.target.value, 10) / 1000) * (v.duration || 0)
          v.currentTime = time
          setT({ cur: time, dur: v.duration || 0 })
        }}
      />
      <span className="tnum hidden w-[64px] shrink-0 text-[12px] text-dim sm:inline">{fmtTime(t.dur)}</span>
      <Btn active={props.loop} onClick={props.onLoop} disabled={dis} title="Loop playback" className="w-[52px]">Loop</Btn>
      <Btn active={props.split} onClick={props.onSplit} disabled={dis} title="Before / after split" className="w-[88px]">Split A|B</Btn>
      <div className="flex" role="group" aria-label="Zoom">
        {(['fit', 1, 2] as const).map((z) => (
          <Btn key={String(z)} active={props.zoom === z} onClick={() => props.onZoom(z)} disabled={dis} title={z === 'fit' ? 'Fit to window' : `${z * 100}% of output pixels`} className="px-2">
            {z === 'fit' ? 'Fit' : z * 100 + '%'}
          </Btn>
        ))}
      </div>
      <Btn onClick={props.onMute} className="w-[56px]" title="Mute preview (export keeps audio)">{props.muted || props.volume === 0 ? 'Muted' : 'Vol'}</Btn>
      <input
        type="range"
        className="rng hidden w-[72px] shrink-0 sm:block"
        min={0}
        max={1}
        step={0.01}
        value={props.muted ? 0 : props.volume}
        style={{ ['--p' as string]: vpct + '%' }}
        aria-label="Volume"
        onChange={(e) => props.onVolume(parseFloat(e.target.value))}
      />
    </div>
  )
}

function ExportDialog({ ui, onCancel, onClose, onAgain }: { ui: ExportUi; onCancel: () => void; onClose: () => void; onAgain: () => void }) {
  const boxRef = useRef<HTMLDivElement>(null)
  const returnTo = useRef<Element | null>(document.activeElement)

  // move focus into the dialog, restore it on close
  useEffect(() => {
    const prev = returnTo.current as HTMLElement | null
    return () => prev?.focus?.()
  }, [])
  useEffect(() => {
    boxRef.current?.querySelector<HTMLElement>('button')?.focus()
  }, [ui.status])

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      if (ui.status === 'running') onCancel()
      else onClose()
    } else if (e.key === 'Tab') {
      const items = boxRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled)')
      if (!items?.length) return
      const first = items[0]
      const last = items[items.length - 1]
      if (e.shiftKey && document.activeElement === first) (e.preventDefault(), last.focus())
      else if (!e.shiftKey && document.activeElement === last) (e.preventDefault(), first.focus())
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 fade-in" onKeyDown={onKeyDown}>
      <div ref={boxRef} className="w-full max-w-[420px] border border-line bg-panel p-4" role="dialog" aria-modal="true" aria-labelledby="export-title">
        {ui.status === 'running' && (
          <>
            <div className="flex items-baseline justify-between">
              <span id="export-title" className="text-[12px] font-bold uppercase tracking-[0.12em]">Exporting</span>
              <span className="tnum text-[12px] text-amber">{(ui.p.fraction * 100).toFixed(0).padStart(3, ' ')}%</span>
            </div>
            <div className="mt-3 h-2 border border-line bg-bg" role="progressbar" aria-label="Export progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(ui.p.fraction * 100)}>
              <div className="h-full bg-amber" style={{ width: ui.p.fraction * 100 + '%' }} />
            </div>
            <div className="tnum mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[11px]">
              <span className="text-dim">Elapsed</span>
              <span className="text-right">{fmtClock(ui.p.elapsed)}</span>
              <span className="text-dim">Remaining</span>
              <span className="text-right">{isFinite(ui.p.eta) ? fmtClock(ui.p.eta) : 'estimating…'}</span>
              <span className="text-dim">Output</span>
              <span className="text-right">{ui.info}</span>
            </div>
            <p className="mt-3 text-[10px] leading-4 text-faint">Recording in real time. Keep this tab in the foreground until it finishes. The file downloads automatically. Press Escape to cancel.</p>
            <div className="mt-3 flex justify-end">
              <Btn onClick={onCancel}>Cancel</Btn>
            </div>
          </>
        )}
        {ui.status === 'done' && (
          <>
            <span id="export-title" className="text-[12px] font-bold uppercase tracking-[0.12em]">Export complete</span>
            <div className="mt-3 h-2 border border-line bg-bg">
              <div className="h-full w-full bg-amber" />
            </div>
            <p className="tnum mt-3 break-all text-[11px] text-dim" role="status">
              {ui.filename} · {(ui.size / 1024 / 1024).toFixed(2)} MB
            </p>
            <p className="mt-1 text-[10px] leading-4 text-faint">Download started automatically. If your browser blocked it, use Download again.</p>
            <div className="mt-3 flex justify-end gap-2">
              <Btn onClick={onAgain}>Download again</Btn>
              <Btn primary onClick={onClose}>Close</Btn>
            </div>
          </>
        )}
        {ui.status === 'error' && (
          <>
            <span id="export-title" className="text-[12px] font-bold uppercase tracking-[0.12em]">Export failed</span>
            <p className="mt-3 text-[11px] leading-4 text-amber" role="alert">{ui.message}</p>
            <div className="mt-3 flex justify-end">
              <Btn primary onClick={onClose}>Close</Btn>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
