import { useCallback, useEffect, useRef, useState } from 'react'
import Inspector from './components/Inspector'
import { Btn } from './components/ui'
import { AudioRig } from './engine/audio'
import { downloadBlob, runExport, type ExportProgress } from './engine/exporter'
import { OsdPainter } from './engine/osd'
import { BITRATE_STOPS, defaultSettings, fmtTime, outputSize, type Settings } from './engine/params'
import { Renderer, type Uniforms } from './engine/renderer'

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

export default function App() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const audioRef = useRef<AudioRig | null>(null)
  const urlRef = useRef<string | null>(null)

  const [s, setS] = useState<Settings>(defaultSettings)
  const [activePreset, setActivePreset] = useState<string | null>('clean')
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
  const [split, setSplit] = useState({ on: false, pos: 0.5 })
  const splitRef = useRef(split)
  splitRef.current = split
  const [dragging, setDragging] = useState(false)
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
    } catch (e) {
      setGlError(e instanceof Error ? e.message : String(e))
      return
    }
    const osd = new OsdPainter()
    const t0 = performance.now()
    let raf = 0
    let lastW = 0
    let lastH = 0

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
      osd.resize(w / h)
      const osdOn = st.osd.on && osd.paint(st.osd, { currentTime: video.currentTime, playing: !video.paused && !video.ended, now })
      if (osdOn) renderer.uploadOsd(osd.canvas)

      const en = st.enabled
      const v = st.v
      const g = (id: keyof typeof en, k: string) => (en[id] ? v[k] : 0)
      const sp = splitRef.current
      const u: Uniforms = {
        uRes: [w, h],
        uSrcTexel: [1 / vw, 1 / vh],
        uScale: Math.max(1, Math.min(vw, vh) / Math.min(w, h)),
        uTime: now % 1000,
        uSplit: sp.on && !exportingRef.current ? sp.pos : 0,
        uBright: v.bright, uContrast: v.contrast, uSat: v.sat, uTemp: v.temp, uSharp: v.sharp,
        uCA: g('aberration', 'ca'), uBleed: g('aberration', 'bleed'),
        uJitter: g('tape', 'jitter'), uBands: g('tape', 'bands'), uSnow: g('tape', 'snow'), uHead: g('tape', 'head'),
        uScan: g('crt', 'scan'), uLines: v.lines, uCurve: g('crt', 'curve'), uMask: g('crt', 'mask'),
        uHal: g('halation', 'hal'), uHalR: v.halr,
        uGrain: g('grain', 'grain'), uCGrain: g('grain', 'cgrain'), uFlick: g('grain', 'flick'), uVig: g('grain', 'vig'),
        uOsdOn: osdOn ? 1 : 0,
      }
      renderer.render(u)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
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
      setMessage('This file could not be decoded by your browser (unsupported codec or corrupt file). Try an H.264 MP4 or a WebM.')
      setSrc(null)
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
      if (urlRef.current) URL.revokeObjectURL(urlRef.current)
      urlRef.current = revoke ? url : null
      setMessage(null)
      v.pause()
      v.src = url
      v.loop = true
      setLoop(true)
      const onMeta = () => {
        setSrc({ w: v.videoWidth, h: v.videoHeight })
        setDuration(v.duration)
        setFileName(name)
        setFps(null)
        applyGain()
      }
      v.addEventListener('loadedmetadata', onMeta, { once: true })
      v.load()
    },
    [applyGain],
  )

  const loadFile = useCallback(
    (f: File | undefined | null) => {
      if (!f) return
      if (!f.type.startsWith('video/') && !/\.(mp4|mov|webm|m4v|mkv)$/i.test(f.name)) {
        setMessage('That does not look like a video file. Use .mp4, .mov or .webm.')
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
      void v.play()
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
      if (t.tagName === 'SELECT' || t.tagName === 'TEXTAREA') return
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

  // ------------------------------------------------------------ export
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
      const filename = `${st.exp.name || 'retrocam-export'}.${res.ext}`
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

  return (
    <div className="flex h-full w-full flex-col bg-bg text-ink">
      <video ref={videoRef} className="hidden" playsInline preload="auto" />
      <input ref={fileRef} type="file" accept=".mp4,.mov,.webm,.m4v,video/*" className="hidden" onChange={(e) => { loadFile(e.target.files?.[0]); e.target.value = '' }} />

      {/* ------------------------------------------------ top bar */}
      <header className="flex h-11 shrink-0 items-center gap-3 border-b border-line bg-panel px-3">
        <div className="flex items-center gap-2">
          <span className="block h-3 w-3 bg-amber" />
          <span className="whitespace-nowrap text-[12px] font-bold tracking-[0.14em]">RETROCAM FX</span>
        </div>
        <div className="mx-1 h-5 w-px bg-line" />
        <Btn onClick={() => fileRef.current?.click()} disabled={exporting}>Import Video</Btn>
        <span className="tnum min-w-0 max-w-[260px] truncate text-[11px] text-dim" title={fileName}>{fileName || 'no file loaded'}</span>
        <div className="flex-1" />
        <span className="tnum hidden whitespace-nowrap border border-line bg-bg px-2 py-1 text-right text-[10px] text-dim md:inline-block md:min-w-[330px]">
          {src && out ? (
            <>
              SRC {src.w}×{src.h} <span className="text-faint">→</span> OUT <span className="text-ink">{out.w}×{out.h}</span> · {fps ?? '--'} FPS
            </>
          ) : (
            'NO SIGNAL'
          )}
        </span>
        <Btn primary onClick={startExport} disabled={!hasVideo || exporting}>Export</Btn>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* ------------------------------------------------ center stage */}
        <main className="flex min-w-0 flex-1 flex-col">
          <div ref={stageRef} className="relative min-h-0 flex-1 bg-[#090909]">
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="relative" style={{ width: hasVideo ? fitW : 0, height: hasVideo ? fitH : 0, visibility: hasVideo ? 'visible' : 'hidden' }}>
                <canvas
                  ref={canvasRef}
                  className="block h-full w-full border border-line"
                  style={{ imageRendering: out && src && out.h < Math.min(src.w, src.h) * 0.9 && fitH > out.h ? 'pixelated' : 'auto' }}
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
                  <div className="tnum text-[11px] text-dim">.mp4 &nbsp; .mov &nbsp; .webm</div>
                  <div className="flex gap-2">
                    <Btn primary onClick={() => fileRef.current?.click()}>Browse files</Btn>
                    <Btn onClick={loadSample}>Load Sample Clip</Btn>
                  </div>
                  <p className="max-w-[320px] text-[10px] leading-4 text-faint">Everything runs in your browser. Your video is never uploaded.</p>
                  {message && <p className="max-w-[360px] border border-line bg-bg px-2 py-1 text-[11px] leading-4 text-amber">{message}</p>}
                  {glError && <p className="max-w-[360px] border border-line bg-bg px-2 py-1 text-[11px] leading-4 text-amber">{glError}</p>}
                </div>
              </div>
            )}
            {hasVideo && message && <div className="absolute left-3 top-3 max-w-[420px] border border-line bg-bg px-2 py-1 text-[11px] text-amber">{message}</div>}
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
        </main>

        {/* ------------------------------------------------ inspector */}
        <aside className="h-full w-[320px] shrink-0 border-l border-line bg-panel">
          <Inspector s={s} setS={setS} activePreset={activePreset} setActivePreset={setActivePreset} src={src} duration={duration} />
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
    <div className="flex h-11 shrink-0 items-center gap-3 border-t border-line bg-panel px-3">
      <Btn onClick={props.onToggle} disabled={dis} className="w-[68px]" title="Space">
        {props.playing ? 'Pause' : 'Play'}
      </Btn>
      <span className="tnum w-[64px] shrink-0 text-right text-[12px] text-ink">{fmtTime(t.cur)}</span>
      <input
        type="range"
        className="rng min-w-0 flex-1"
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
      <span className="tnum w-[64px] shrink-0 text-[12px] text-dim">{fmtTime(t.dur)}</span>
      <Btn active={props.loop} onClick={props.onLoop} disabled={dis} title="Loop playback" className="w-[52px]">Loop</Btn>
      <Btn active={props.split} onClick={props.onSplit} disabled={dis} title="Before / after split" className="w-[88px]">Split A|B</Btn>
      <Btn onClick={props.onMute} className="w-[56px]" title="Mute preview (export keeps audio)">{props.muted || props.volume === 0 ? 'Muted' : 'Vol'}</Btn>
      <input
        type="range"
        className="rng w-[72px] shrink-0"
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
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-[420px] border border-line bg-panel p-4" role="dialog" aria-modal="true" aria-label="Export">
        {ui.status === 'running' && (
          <>
            <div className="flex items-baseline justify-between">
              <span className="text-[12px] font-bold uppercase tracking-[0.12em]">Exporting</span>
              <span className="tnum text-[12px] text-amber">{(ui.p.fraction * 100).toFixed(0).padStart(3, ' ')}%</span>
            </div>
            <div className="mt-3 h-2 border border-line bg-bg">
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
            <p className="mt-3 text-[10px] leading-4 text-faint">Recording in real time. Keep this tab in the foreground until it finishes. The file downloads automatically.</p>
            <div className="mt-3 flex justify-end">
              <Btn onClick={onCancel}>Cancel</Btn>
            </div>
          </>
        )}
        {ui.status === 'done' && (
          <>
            <span className="text-[12px] font-bold uppercase tracking-[0.12em]">Export complete</span>
            <div className="mt-3 h-2 border border-line bg-bg">
              <div className="h-full w-full bg-amber" />
            </div>
            <p className="tnum mt-3 break-all text-[11px] text-dim">
              {ui.filename} · {(ui.size / 1024 / 1024).toFixed(2)} MB
            </p>
            <p className="mt-1 text-[10px] leading-4 text-faint">Download started automatically.</p>
            <div className="mt-3 flex justify-end gap-2">
              <Btn onClick={onAgain}>Download again</Btn>
              <Btn primary onClick={onClose}>Close</Btn>
            </div>
          </>
        )}
        {ui.status === 'error' && (
          <>
            <span className="text-[12px] font-bold uppercase tracking-[0.12em]">Export failed</span>
            <p className="mt-3 text-[11px] leading-4 text-amber">{ui.message}</p>
            <div className="mt-3 flex justify-end">
              <Btn primary onClick={onClose}>Close</Btn>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
