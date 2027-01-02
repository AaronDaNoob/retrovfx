import { useCallback, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type SetStateAction } from 'react'
import Inspector, { type InspectorTab } from './components/Inspector'
import LeftStudioDrawer, { type StudioTab } from './components/LeftStudioDrawer'
import {
  IconCamera,
  IconCompare,
  IconExport,
  IconFilm,
  IconHelp,
  IconImport,
  IconLoop,
  IconMute,
  IconPanel,
  IconPause,
  IconPlay,
  IconRedo,
  IconStepBack,
  IconStepFwd,
  IconUndo,
  IconVolume,
} from './components/icons'
import { Timeline, type TimelineClip } from './components/Timeline'
import { Btn, IconBtn, Seg } from './components/ui'
import { AudioRig } from './engine/audio'
import { downloadBlob, runExport, type ExportProgress } from './engine/exporter'
import {
  canRedo as canRedoHistory,
  canUndo as canUndoHistory,
  createHistory,
  pushHistory,
  redoHistory,
  replacePresent,
  undoHistory,
  type HistoryState,
} from './engine/history'
import { parseCubeLut } from './engine/lut'
import { renderDefaultLookThumbs, renderLookThumbs } from './engine/lookThumbs'
import { OsdPainter } from './engine/osd'
import { BITRATE_STOPS, defaultSettings, fmtTime, outputSize, type Settings } from './engine/params'
import { PRESETS, applyPreset } from './engine/presets'
import { Renderer } from './engine/renderer'
import {
  ASPECT_RATIOS,
  computeExportWindow,
  deleteClip as removeClipById,
  duplicateClip as duplicateClipById,
  evaluateTimelineAt,
  placeEffectClip,
  placeTextClip,
  getAspectDimensions,
  splitClipAt,
  type AspectRatio,
} from './engine/timelineEngine'
import { loadTitleFont } from './engine/titles'
import { buildUniforms } from './engine/uniforms'
import type { VhsPipeline } from './vhs/pipeline'
import { VisitorCount } from './Landing'

type ExportUi =
  | { status: 'idle' }
  | { status: 'running'; p: ExportProgress; info: string }
  | { status: 'done'; filename: string; size: number; blob: Blob }
  | { status: 'error'; message: string }

interface EditorDoc {
  s: Settings
  activePreset: string | null
  clips: TimelineClip[]
  aspect: AspectRatio
}

const fmtClock = (s: number) => {
  if (!isFinite(s) || s < 0) return '--:--'
  const t = Math.round(s)
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
}

const MAX_BYTES = 500 * 1024 * 1024
const fmtBytes = (n: number) =>
  n >= 1024 * 1024 ? (n / 1024 / 1024).toFixed(0) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'
type Zoom = 'fit' | 1 | 2

const SHORTCUTS: [string, string][] = [
  ['Space', 'Play / pause'],
  ['← / →', 'Step one frame'],
  ['Shift + ← / →', 'Jump one second'],
  ['S  or  Ctrl+B', 'Split clip at playhead'],
  ['Del', 'Delete selected clip'],
  ['Ctrl+Z / Ctrl+Y', 'Undo / redo'],
  ['Double-click slider', 'Reset to default'],
]

export default function App({ initialPreset, onHome }: { initialPreset?: string; onHome: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const osdRef = useRef<OsdPainter | null>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const audioRef = useRef<AudioRig | null>(null)
  const urlRef = useRef<string | null>(null)
  const rendererRef = useRef<Renderer | null>(null)
  const pendingRef = useRef<(() => void) | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const exportingRef = useRef(false)
  const playingRef = useRef(false)
  const lastSettingsPushRef = useRef(0)

  const startPreset = PRESETS.find((p) => p.id === initialPreset)
  const [history, setHistory] = useState<HistoryState<EditorDoc>>(() =>
    createHistory<EditorDoc>({
      s: startPreset ? applyPreset(defaultSettings(), startPreset) : defaultSettings(),
      activePreset: startPreset ? startPreset.id : 'clean',
      clips: [],
      aspect: 'source',
    }),
  )

  const doc = history.present
  const s = doc.s
  const activePreset = doc.activePreset
  const clips = doc.clips
  const aspectRatio = doc.aspect

  const settingsRef = useRef(s)
  settingsRef.current = s
  const clipsRef = useRef(clips)
  clipsRef.current = clips
  const aspectRef = useRef(aspectRatio)
  aspectRef.current = aspectRatio

  const setS = useCallback((action: SetStateAction<Settings>) => {
    const now = performance.now()
    const withinWindow = now - lastSettingsPushRef.current < 350
    lastSettingsPushRef.current = now
    setHistory((h) => {
      const nextS = typeof action === 'function' ? action(h.present.s) : action
      if (Object.is(nextS, h.present.s)) return h
      const enabledChanged = Object.keys(nextS.enabled).some(
        (k) => nextS.enabled[k as keyof typeof nextS.enabled] !== h.present.s.enabled[k as keyof typeof nextS.enabled],
      )
      const changedValues = Object.keys(nextS.v).filter((k) => nextS.v[k] !== h.present.s.v[k]).length
      const coalesce = withinWindow && !enabledChanged && changedValues <= 1
      const nextDoc = { ...h.present, s: nextS }
      return coalesce ? replacePresent(h, nextDoc) : pushHistory(h, nextDoc)
    })
  }, [])

  const setActivePreset = useCallback((id: string | null) => {
    if (id !== null) lastSettingsPushRef.current = 0
    setHistory((h) => {
      if (h.present.activePreset === id) return h
      return replacePresent(h, { ...h.present, activePreset: id })
    })
  }, [])

  const setAspectRatio = useCallback((aspect: AspectRatio) => {
    setHistory((h) => {
      if (h.present.aspect === aspect) return h
      return pushHistory(h, { ...h.present, aspect })
    })
  }, [])

  const undo = useCallback(() => setHistory((h) => undoHistory(h)), [])
  const redo = useCallback(() => setHistory((h) => redoHistory(h)), [])

  const isDesktop = () => typeof window === 'undefined' || window.innerWidth >= 1024
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null)
  const [snap, setSnap] = useState(true)
  const [drawerTab, setDrawerTab] = useState<StudioTab>('filters')
  const [drawerOpen, setDrawerOpen] = useState(isDesktop)
  const [inspectorOpen, setInspectorOpen] = useState(isDesktop)
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('adjust')
  const [helpOpen, setHelpOpen] = useState(false)

  const [fileName, setFileName] = useState('')
  const [src, setSrc] = useState<{ w: number; h: number } | null>(null)
  const [duration, setDuration] = useState(0)
  const [out, setOut] = useState<{ w: number; h: number } | null>(null)
  const [fps, setFps] = useState<number | null>(null)
  const [playing, setPlaying] = useState(false)
  const [loop, setLoop] = useState(true)
  const [volume, setVolume] = useState(1)
  const [muted, setMuted] = useState(false)
  const [lutInfo, setLutInfo] = useState<string | null>(null)
  const [thumbSrc, setThumbSrc] = useState<string | null>(null)
  const [filmstripSrc, setFilmstripSrc] = useState<string | null>(null)
  const [lookThumbs, setLookThumbs] = useState<Record<string, string>>({})
  const defaultThumbsRef = useRef<Record<string, string> | null>(null)
  const stripGenRef = useRef(0)
  const [timelineTime, setTimelineTime] = useState(0)
  const [split, setSplit] = useState({ on: false, pos: 0.5 })
  const splitRef = useRef(split)
  splitRef.current = split
  const [dragging, setDragging] = useState(false)
  const [loading, setLoading] = useState<{ name: string; pct: number | null } | null>(null)
  const [zoom, setZoom] = useState<Zoom>('fit')
  const [message, setMessage] = useState<string | null>(null)
  // a shared link such as #/lab?stack=01+07 rebuilds those layers once media loads
  const sharedStack = useRef(window.location.hash.match(/stack=([\d+]+)/)?.[1]?.split('+') ?? [])
  const [glError, setGlError] = useState<string | null>(null)
  const [stageBox, setStageBox] = useState({ w: 0, h: 0 })
  const [exportUi, setExportUi] = useState<ExportUi>({ status: 'idle' })
  const [exportVisibility, setExportVisibility] = useState<'visible' | 'background'>('visible')

  const hasVideo = !!src
  const selectedClip = clips.find((c) => c.id === selectedClipId) ?? null

  const updateClips = useCallback((fn: (prev: TimelineClip[]) => TimelineClip[], record = true) => {
    setHistory((h) => {
      const nextClips = fn(h.present.clips)
      if (Object.is(nextClips, h.present.clips)) return h
      const nextDoc = { ...h.present, clips: nextClips }
      return record ? pushHistory(h, nextDoc) : replacePresent(h, nextDoc)
    })
  }, [])

  const handleAddClip = useCallback(
    (clip: TimelineClip) => {
      updateClips((prev) => [...prev, clip.type === 'effect' ? placeEffectClip(prev, clip) : clip.type === 'text' ? placeTextClip(prev, clip) : clip], true)
      setSelectedClipId(clip.id)
      setInspectorTab('clip')
    },
    [updateClips],
  )

  useEffect(() => {
    if (!duration || !sharedStack.current.length) return
    sharedStack.current.splice(0).slice(0, 8).forEach((code, i) => {
      const p = PRESETS[Number(code)]
      if (p) handleAddClip({ id: `fx-${p.id}-${i}`, name: p.label, start: 0, duration, type: 'effect', track: 1, effectPresetId: p.id, transition: 'none' })
    })
  }, [duration, handleAddClip])

  const shareStack = () => {
    const codes = clips
      .filter((c) => c.type === 'effect')
      .sort((a, b) => (a.layer ?? 0) - (b.layer ?? 0))
      .map((c) => PRESETS.findIndex((p) => p.id === c.effectPresetId))
      .filter((i) => i > 0)
      .map((i) => String(i).padStart(2, '0'))
    const url = `${location.origin}${location.pathname}#/lab?stack=${codes.join('+')}`
    navigator.clipboard.writeText(url).then(
      () => setMessage('Stack link copied'),
      () => setMessage(url),
    )
    window.setTimeout(() => setMessage(null), 4000)
  }

  const handleUpdateClip = useCallback((id: string, updates: Partial<TimelineClip>) => {
    const now = performance.now()
    const coalesce = now - lastSettingsPushRef.current < 300
    lastSettingsPushRef.current = now
    setHistory((h) => {
      const nextClips = h.present.clips.map((c) => (c.id === id ? { ...c, ...updates } : c))
      const nextDoc = { ...h.present, clips: nextClips }
      return coalesce ? replacePresent(h, nextDoc) : pushHistory(h, nextDoc)
    })
  }, [])

  const handleDeleteClip = useCallback(
    (id: string) => {
      updateClips((prev) => removeClipById(prev, id), true)
      setSelectedClipId((cur) => (cur === id ? null : cur))
    },
    [updateClips],
  )

  const handleDuplicateClip = useCallback(
    (id: string) => {
      updateClips((prev) => duplicateClipById(prev, id), true)
    },
    [updateClips],
  )

  const handleDeleteTrack = useCallback((track: number) => {
    updateClips((prev) => prev.filter((c) => c.track !== track), true)
  }, [updateClips])

  const handleRenameTrack = useCallback((track: number, name: string) => {
    updateClips((prev) => prev.map((c) => c.track === track ? { ...c, name: c.type === 'effect' ? `${name} · ${c.name.split(' · ').pop()}` : c.name } : c), true)
  }, [updateClips])

  const handleSplitClip = useCallback(
    (id: string, splitTime: number) => {
      updateClips((prev) => splitClipAt(prev, id, splitTime), true)
    },
    [updateClips],
  )

  // selecting on the timeline opens that clip's properties
  const selectClip = useCallback((id: string | null) => {
    setSelectedClipId(id)
    if (id) setInspectorTab('clip')
  }, [])

  useEffect(() => {
    if (selectedClipId && !clips.some((c) => c.id === selectedClipId)) {
      setSelectedClipId(clips[0]?.id ?? null)
    }
  }, [clips, selectedClipId])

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
    osdRef.current = osd
    // the VHS filters are a large separate download, fetched when the first one is used
    let vhs: VhsPipeline | null = null
    let vhsLoading = false
    let vhsError: string | null = null
    let gone = false
    const t0 = performance.now()
    let raf = 0
    let lastW = 0
    let lastH = 0
    let lastUiTime = -1

    const tick = () => {
      raf = requestAnimationFrame(tick)
      if (!video.videoWidth || video.readyState < 2) return
      const st = settingsRef.current
      const clps = clipsRef.current
      const at = video.currentTime
      const vhsClips = clps
        .filter((c) => c.type === 'effect' && c.vhs && at >= c.start && at <= c.start + c.duration)
        .sort((a, b) => (a.layer ?? 0) - (b.layer ?? 0))
      if (vhsClips.length && !vhs && !vhsLoading) {
        vhsLoading = true
        import('./vhs/pipeline').then(
          (m) => {
            if (!gone) vhs = new m.VhsPipeline()
          },
          () => setMessage('The VHS filters could not be loaded. Check your connection and reload.'),
        )
      }
      const filtered = vhs?.render(video, at, vhsClips.map((c) => c.vhs!), Math.max(0, ...vhsClips.map((c) => c.start))) ?? null
      const picture = (filtered ?? video) as HTMLVideoElement & HTMLCanvasElement
      if (vhs && vhs.error !== vhsError) {
        vhsError = vhs.error
        setMessage(vhsError)
      }
      const vw = picture.videoWidth || picture.width
      const vh = picture.videoHeight || picture.height
      const base = outputSize(vw, vh, st.exp.res)
      const { w, h } = getAspectDimensions(base.w, base.h, aspectRef.current)
      if (w !== lastW || h !== lastH) {
        renderer.setSize(w, h)
        lastW = w
        lastH = h
        setOut({ w, h })
      }
      renderer.uploadSource(picture)

      const now = (performance.now() - t0) / 1000
      const tl = evaluateTimelineAt(clps, video.currentTime)
      const desiredRate = exportingRef.current ? 1 : tl.playbackRate
      if (Math.abs(video.playbackRate - desiredRate) > 0.01) {
        try {
          video.playbackRate = desiredRate
        } catch {
          /* ignore unsupported rate */
        }
      }
      audioRef.current?.setClipGain(tl.audioGain)
      if (Math.abs(video.currentTime - lastUiTime) >= 0.05) {
        lastUiTime = video.currentTime
        setTimelineTime(video.currentTime)
      }

      osd.resize(w / h)
      const osdOn =
        (st.osd.on || tl.activeTextClips.length > 0) &&
        osd.paint(st.osd, { currentTime: video.currentTime, playing: !video.paused && !video.ended, now }, clps)
      if (osdOn) renderer.uploadOsd(osd.canvas)

      const sp = splitRef.current
      const u = buildUniforms(st, {
        w,
        h,
        vw,
        vh,
        now,
        osdOn: !!osdOn,
        split: sp.on && !exportingRef.current ? sp.pos : 0,
        timeline: tl,
      })
      renderer.render(u)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      gone = true
      vhs?.dispose()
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
      if (!v.getAttribute('src')) return
      setMessage('This file could not be decoded by your browser (unsupported codec or corrupt file). Try an H.264 MP4 or a WebM.')
      setSrc(null)
      setFileName('')
    }
    v.addEventListener('play', onPlay)
    v.addEventListener('pause', onPause)
    v.addEventListener('ended', onPause)
    v.addEventListener('error', onErr)

    let last = -1
    let ema = 0
    let handle = 0
    const rvfc = (
      v as HTMLVideoElement & {
        requestVideoFrameCallback?: (cb: (n: number, m: { mediaTime: number }) => void) => number
      }
    ).requestVideoFrameCallback?.bind(v)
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
          /* audio routing unavailable: preview still works */
        }
      }
      audioRef.current?.resume()
      pendingRef.current?.()
      if (urlRef.current) URL.revokeObjectURL(urlRef.current)
      urlRef.current = revoke ? url : null
      setMessage(null)
      setLoading({ name, pct: null })
      setThumbSrc(null)
      setLookThumbs({})
      setSelectedClipId(null)
      setHistory((h) => createHistory({ ...h.present, clips: [] }))
      setTimelineTime(0)
      v.pause()
      v.playbackRate = 1
      v.src = url
      v.loop = true
      setLoop(true)

      const cleanup = () => {
        v.removeEventListener('loadedmetadata', onMeta)
        v.removeEventListener('loadeddata', onThumb)
        v.removeEventListener('progress', onProgress)
        v.removeEventListener('error', onFail)
        pendingRef.current = null
      }
      const onProgress = () => {
        if (!v.duration || !v.buffered.length) return
        setLoading({ name, pct: Math.min(100, Math.round((v.buffered.end(v.buffered.length - 1) / v.duration) * 100)) })
      }
      const onThumb = () => {
        if (!v.videoWidth || !v.videoHeight) return
        try {
          const tc = document.createElement('canvas')
          tc.width = 144
          tc.height = 96
          const ctx = tc.getContext('2d')
          if (ctx) {
            ctx.drawImage(v, 0, 0, tc.width, tc.height)
            setThumbSrc(tc.toDataURL('image/jpeg', 0.7))
          }
        } catch {
          /* ignore */
        }
        // every look rendered through the real shader on this footage
        setLookThumbs(renderLookThumbs(v))

        // sample 6 evenly spaced frames on a detached element for a real V1 filmstrip
        const genId = ++stripGenRef.current
        if (isFinite(v.duration) && v.duration > 0.5 && v.currentSrc) {
          const probe = document.createElement('video')
          probe.muted = true
          probe.playsInline = true
          probe.preload = 'auto'
          probe.src = v.currentSrc
          const fw = 84
          const fh = 48
          const frames = 6
          const fc = document.createElement('canvas')
          fc.width = fw * frames
          fc.height = fh
          const fctx = fc.getContext('2d')
          const runStrip = async () => {
            if (!fctx) return
            await new Promise<void>((res) => {
              if (probe.readyState >= 2) res()
              else probe.addEventListener('loadeddata', () => res(), { once: true })
            })
            for (let i = 0; i < frames; i++) {
              if (stripGenRef.current !== genId) break
              const t = (v.duration * (i + 0.5)) / frames
              await new Promise<void>((res) => {
                const timer = window.setTimeout(res, 600)
                probe.addEventListener('seeked', () => { window.clearTimeout(timer); res() }, { once: true })
                try { probe.currentTime = t } catch { window.clearTimeout(timer); res() }
              })
              if (stripGenRef.current !== genId) break
              try { fctx.drawImage(probe, i * fw, 0, fw, fh) } catch { /* ignore */ }
            }
            if (stripGenRef.current === genId) {
              try { setFilmstripSrc(fc.toDataURL('image/jpeg', 0.72)) } catch { /* ignore */ }
            }
            probe.removeAttribute('src')
            probe.load()
          }
          void runStrip()
        }
      }
      const onMeta = () => {
        v.removeEventListener('loadedmetadata', onMeta)
        v.removeEventListener('progress', onProgress)
        v.removeEventListener('error', onFail)
        setLoading(null)
        if (!v.videoWidth || !v.videoHeight) {
          setMessage('This file has no video track, so there is nothing to process.')
          setSrc(null)
          setFileName('')
          return
        }
        setThumbSrc(null)
        setFilmstripSrc(null)
        setSrc({ w: v.videoWidth, h: v.videoHeight })
        setDuration(v.duration)
        setFileName(name)
        setFps(null)
        setZoom('fit')
        setTimelineTime(0)
        if (isFinite(v.duration) && v.duration > 0) {
          const mainClip: TimelineClip = {
            id: `video-main-${Date.now()}`,
            name: name.replace(/\.[^.]+$/, '') || 'Main Video',
            start: 0,
            duration: Math.floor(v.duration * 100) / 100, // floor: rounding up made the clip outlast the media
            type: 'video',
            track: 0,
            trimIn: 0,
            trimOut: Math.floor(v.duration * 100) / 100,
            scale: 1,
            rotation: 0,
            opacity: 1,
            volume: 1,
            fadeIn: 0,
            fadeOut: 0,
            keyframes: [],
            keyframeTarget: 'glitch',
            transition: 'none',
            speedMode: '1.0x',
          }
          setHistory((h) => createHistory({ ...h.present, clips: [mainClip] }))
          setSelectedClipId(mainClip.id)
        }
        applyGain()
      }
      const onFail = () => {
        cleanup()
        setLoading(null)
      }
      pendingRef.current = cleanup
      v.addEventListener('loadedmetadata', onMeta)
      v.addEventListener('loadeddata', onThumb, { once: true })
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
    stripGenRef.current++
    setThumbSrc(null)
    setFilmstripSrc(null)
    setLookThumbs(defaultThumbsRef.current ?? {})
    setSelectedClipId(null)
    setHistory((h) => createHistory({ ...h.present, clips: [] }))
    setFps(null)
    setLoading(null)
    setMessage(null)
  }, [])

  useEffect(() => {
    const v = videoRef.current!
    const raf = window.requestAnimationFrame(() => {
      if (!defaultThumbsRef.current) defaultThumbsRef.current = renderDefaultLookThumbs()
      setLookThumbs((prev) => (Object.keys(prev).length === 0 ? defaultThumbsRef.current ?? prev : prev))
    })
    return () => {
      window.cancelAnimationFrame(raf)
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
      if (!f || exportingRef.current) return
      if (!f.type.startsWith('video/') && !/\.(mp4|mov|webm|m4v|mkv)$/i.test(f.name)) {
        setMessage(`"${f.name}" is not a video file. Use .mp4, .mov, .m4v or .webm.`)
        return
      }
      if (f.size === 0) {
        setMessage(`"${f.name}" is empty (0 bytes).`)
        return
      }
      if (f.size > MAX_BYTES) {
        setMessage(
          `"${f.name}" is ${fmtBytes(f.size)}. The limit is ${fmtBytes(MAX_BYTES)}, because the whole clip is decoded in your browser.`,
        )
        return
      }
      loadUrl(URL.createObjectURL(f), f.name, true)
      setS((p) => ({ ...p, exp: { ...p.exp, name: f.name.replace(/\.[^.]+$/, '') + '-retro' } }))
    },
    [loadUrl, setS],
  )

  const loadSample = useCallback(() => {
    loadUrl(import.meta.env.BASE_URL + 'sample.webm', 'sample-clip.webm', false)
  }, [loadUrl])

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

  // ------------------------------------------------------------ transport + shortcuts
  const togglePlay = useCallback(() => {
    const v = videoRef.current!
    if (!hasVideo || exportingRef.current) return
    audioRef.current?.resume()
    if (v.paused || v.ended) {
      if (v.ended || v.currentTime >= v.duration - 0.05) v.currentTime = 0
      void v.play().catch(() => undefined)
    } else v.pause()
  }, [hasVideo])

  const seekTo = useCallback((time: number) => {
    const v = videoRef.current
    if (!v || exportingRef.current) return
    const next = Math.min(Math.max(0, time), v.duration || time)
    v.currentTime = next
    setTimelineTime(next)
  }, [])

  const seekBy = useCallback(
    (d: number) => {
      const v = videoRef.current
      if (!v || exportingRef.current) return
      seekTo(v.currentTime + d)
    },
    [seekTo],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t.tagName === 'INPUT' && (t as HTMLInputElement).type !== 'range') return
      if (t.tagName === 'SELECT' || t.tagName === 'TEXTAREA' || t.tagName === 'SUMMARY') return
      if (e.key === 'Escape') setHelpOpen(false)

      const mod = e.ctrlKey || e.metaKey
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) redo()
        else undo()
        return
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        redo()
        return
      }
      if ((mod && e.key.toLowerCase() === 'b') || (!mod && e.key.toLowerCase() === 's' && t.tagName !== 'INPUT')) {
        const curClips = clipsRef.current
        const vTime = timelineTime
        const target =
          (selectedClipId ? curClips.find((c) => c.id === selectedClipId) : null) ??
          curClips.find((c) => vTime > c.start + 0.1 && vTime < c.start + c.duration - 0.1)
        if (target && vTime > target.start + 0.1 && vTime < target.start + target.duration - 0.1) {
          e.preventDefault()
          handleSplitClip(target.id, vTime)
        }
        return
      }
      if ((e.code === 'Delete' || e.code === 'Backspace') && selectedClipId && t.tagName !== 'INPUT') {
        e.preventDefault()
        handleDeleteClip(selectedClipId)
        return
      }

      if (e.code === 'Space') {
        if (t.tagName === 'BUTTON' || t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA') return
        e.preventDefault()
        togglePlay()
        return
      }
      if (e.code === 'ArrowLeft' && t.tagName !== 'INPUT') {
        e.preventDefault()
        seekBy(e.shiftKey ? -1 : -1 / 30)
      } else if (e.code === 'ArrowRight' && t.tagName !== 'INPUT') {
        e.preventDefault()
        seekBy(e.shiftKey ? 1 : 1 / 30)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [togglePlay, seekBy, undo, redo, selectedClipId, timelineTime, handleSplitClip, handleDeleteClip])

  // After a real mouse click, hand keyboard focus back to the page so Space plays/pauses
  // (a focused button would otherwise swallow it). Keyboard-triggered clicks (detail 0) keep focus.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.detail === 0) return
      const btn = (e.target as HTMLElement | null)?.closest?.('button')
      if (!btn || btn.closest('[role="dialog"]')) return
      window.setTimeout(() => btn.blur(), 0)
    }
    window.addEventListener('click', onClick)
    return () => window.removeEventListener('click', onClick)
  }, [])

  // ------------------------------------------------------------ stage fit
  useEffect(() => {
    const el = stageRef.current!
    const ro = new ResizeObserver(() => setStageBox({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    setStageBox({ w: el.clientWidth, h: el.clientHeight })
    return () => ro.disconnect()
  }, [])

  const previewAspect = out ? out.w / out.h : 16 / 9
  const pad = 20
  const availW = Math.max(0, stageBox.w - pad * 2)
  const availH = Math.max(0, stageBox.h - pad * 2)
  const fitW = Math.floor(Math.min(availW, availH * previewAspect))
  const fitH = Math.floor(fitW / previewAspect)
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
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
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
    const win = computeExportWindow(clipsRef.current, video.duration)
    const ac = new AbortController()
    abortRef.current = ac
    exportingRef.current = true
    applyGain()
    const info = `${out?.w}×${out?.h} · ${st.exp.fps} fps · ${kbps >= 1000 ? kbps / 1000 + ' Mbps' : kbps + ' kbps'}`
    setExportUi({ status: 'running', p: { fraction: 0, elapsed: 0, eta: NaN }, info })
    try {
      // title fonts must be ready before the first recorded frame
      await Promise.all(clipsRef.current.map((c) => loadTitleFont(c.textFont ?? '')))
      const res = await runExport({
        canvas,
        video,
        audio: rig,
        fps: st.exp.fps,
        bitrateKbps: kbps,
        format: st.exp.format,
        startTime: win.startTime,
        endTime: win.endTime,
        signal: ac.signal,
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
      video.currentTime = win.startTime
      video.loop = true
    }
  }

  useEffect(() => {
    const onVisibility = () => setExportVisibility(document.visibilityState === 'visible' ? 'visible' : 'background')
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  // ------------------------------------------------------------ title drag
  /** The topmost title under the pointer, plus the pointer in overlay pixels. */
  const titleAt = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const osd = osdRef.current
    if (!osd) return null
    const r = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - r.left) / r.width) * osd.canvas.width
    const y = ((e.clientY - r.top) / r.height) * osd.canvas.height
    const t = videoRef.current?.currentTime ?? 0
    const box = [...osd.titleBoxes].reverse().find((b) => {
      const c = clipsRef.current.find((k) => k.id === b.id)
      return c && t >= c.start && t <= c.start + c.duration && Math.abs(x - b.cx) <= b.w / 2 + 8 && Math.abs(y - b.cy) <= b.h / 2 + 8
    })
    return box ? { box, dx: x - box.cx, dy: y - box.cy, W: osd.canvas.width, H: osd.canvas.height, r } : null
  }

  const onTitleDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const hit = titleAt(e)
    if (!hit || exportingRef.current) return
    e.preventDefault()
    const el = e.currentTarget
    el.setPointerCapture(e.pointerId)
    setSelectedClipId(hit.box.id)
    setInspectorTab('clip')
    const clamp = (v: number) => Math.min(1, Math.max(0, v))
    const move = (ev: PointerEvent) => {
      // a plain click (or a shaky finger) selects without moving
      if (Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 3) return
      handleUpdateClip(hit.box.id, {
        textX: clamp((((ev.clientX - hit.r.left) / hit.r.width) * hit.W - hit.dx) / hit.W),
        textY: clamp((((ev.clientY - hit.r.top) / hit.r.height) * hit.H - hit.dy) / hit.H),
      })
    }
    const up = () => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
  }

  // ------------------------------------------------------------ split drag
  const onSplitDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = e.currentTarget
    el.setPointerCapture(e.pointerId)
    const rect = el.parentElement!.getBoundingClientRect()
    const move = (ev: PointerEvent) =>
      setSplit((p) => ({ ...p, pos: Math.min(0.98, Math.max(0.02, (ev.clientX - rect.left) / rect.width)) }))
    const up = () => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
  }

  const exporting = exportUi.status === 'running'
  const activeEffectCount = Object.values(s.enabled).filter(Boolean).length
  const activeLayerCount = evaluateTimelineAt(clips, timelineTime).activeEffectClips.length +
    clips.filter((c) => c.vhs && timelineTime >= c.start && timelineTime <= c.start + c.duration).length

  return (
    <div className="lab-shell flex h-dvh w-full flex-col overflow-hidden bg-bg text-ink">
      <video ref={videoRef} className="hidden" playsInline preload="auto" />
      <input
        ref={fileRef}
        type="file"
        accept=".mp4,.mov,.webm,.m4v,video/*"
        className="hidden"
        onChange={(e) => {
          loadFile(e.target.files?.[0])
          e.target.value = ''
        }}
      />

      {/* ================================================ top bar */}
      <header className="lab-header relative z-40 flex h-12 shrink-0 items-center gap-2 border-b border-line bg-panel px-3">
        <button
          type="button"
          onClick={onHome}
          disabled={exporting}
          className="lab-brand flex items-center gap-2 disabled:opacity-50"
          aria-label="Back to home page"
          title="Back to home"
        >
          <img src={`${import.meta.env.BASE_URL}logo-full.png`} alt="RetroVFX" className="h-11 w-auto" />
        </button>
        <span className="hidden h-5 w-px bg-line sm:block" />
        <div className="hidden items-center gap-0.5 sm:flex">
          <IconBtn title="Undo (Ctrl+Z)" onClick={undo} disabled={!canUndoHistory(history)}><IconUndo /></IconBtn>
          <IconBtn title="Redo (Ctrl+Y)" onClick={redo} disabled={!canRedoHistory(history)}><IconRedo /></IconBtn>
        </div>
        <span className="hidden h-5 w-px bg-line sm:block" />
        <span className="tnum hidden min-w-0 max-w-[220px] truncate rounded-md border border-line/60 bg-bg/70 px-2 py-0.5 text-[12px] text-dim sm:block" title={fileName}>
          {hasVideo ? fileName || 'Project' : 'Untitled project'}
        </span>

        <div className="flex-1" />

        <div className="flex items-center gap-2.5 pr-1">
          <div className="editor-metrics hidden xl:flex">
            <VisitorCount />
          </div>
          <span className="lab-status hidden items-center gap-1.5 rounded-md border border-line/60 bg-bg/70 px-2 py-0.5 md:flex">
            <i className="status-dot" />
            {hasVideo ? `${activeEffectCount} FX${activeLayerCount ? ` · ${activeLayerCount} layer${activeLayerCount > 1 ? 's' : ''}` : ''}` : 'Ready'}
          </span>
        </div>
        <span className="hidden h-5 w-px bg-line md:block" />

        <IconBtn title="Keyboard shortcuts" active={helpOpen} onClick={() => setHelpOpen((v) => !v)}>
          <IconHelp />
        </IconBtn>
        <IconBtn title="Save a PNG of the current frame" onClick={captureSnapshot} disabled={!hasVideo || exporting} className="hidden sm:inline-flex">
          <IconCamera />
        </IconBtn>
        <IconBtn title={inspectorOpen ? 'Hide properties' : 'Show properties'} active={inspectorOpen} onClick={() => setInspectorOpen((v) => !v)}>
          <IconPanel />
        </IconBtn>
        {clips.some((c) => c.type === 'effect') && (
          <Btn onClick={shareStack} className="hidden md:inline-flex">Share stack</Btn>
        )}
        <Btn onClick={() => fileRef.current?.click()} disabled={exporting} className="hidden sm:inline-flex">
          <IconImport /> {hasVideo ? 'Replace' : 'Import'}
        </Btn>
        <Btn primary onClick={startExport} disabled={!hasVideo || exporting} className="">
          <IconExport /> Export
        </Btn>

        {helpOpen && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setHelpOpen(false)} aria-hidden="true" />
            <div className="absolute right-3 top-[calc(100%+4px)] z-50 w-[280px] border border-line bg-panel p-3" role="dialog" aria-label="Keyboard shortcuts">
              <div className="mb-2 text-[12px] font-semibold text-dim">Shortcuts</div>
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-[12px]">
                {SHORTCUTS.map(([k, d]) => (
                  <div key={k} className="contents">
                    <dt className="tnum text-amber">{k}</dt>
                    <dd className="text-dim">{d}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </>
        )}
      </header>

      {/* ================================================ workspace */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        <LeftStudioDrawer
          activeTab={drawerTab}
          open={drawerOpen}
          onSelectTab={setDrawerTab}
          onToggleOpen={() => setDrawerOpen((o) => !o)}
          s={s}
          setS={setS}
          activePreset={activePreset}
          setActivePreset={setActivePreset}
          hasVideo={hasVideo}
          fileName={fileName}
          src={src}
          out={out}
          duration={duration}
          currentTime={timelineTime}
          exporting={exporting}
          onPickMedia={() => fileRef.current?.click()}
          onLoadSample={loadSample}
          selectedClip={selectedClip}
          onUpdateClip={handleUpdateClip}
          onRemoveMedia={removeMedia}
          onLoadLut={loadLutFile}
          onClearLut={clearLutFile}
          lutInfo={lutInfo}
          muted={muted}
          onToggleMute={() => setMuted((m) => !m)}
          volume={volume}
          onVolume={(x) => {
            setVolume(x)
            if (x > 0) setMuted(false)
          }}
          onAddClip={handleAddClip}
          thumbSrc={thumbSrc}
          lookThumbs={lookThumbs}
          onEditOsd={() => {
            setInspectorTab('osd')
            setInspectorOpen(true)
          }}
          onEditParams={() => {
            setInspectorTab('adjust')
            setInspectorOpen(true)
          }}
        />

        {/* ---------------------------------------------- player */}
        <main className="lab-main flex min-w-0 flex-1 flex-col overflow-hidden bg-bg">
          <div className="flex h-9 shrink-0 items-center justify-between gap-3 border-b border-line px-3">
            <span className="min-w-0 truncate text-[12px] font-semibold text-dim">
              Player <span className="font-normal text-faint">/</span> <span className="font-normal normal-case tracking-normal text-ink">{hasVideo ? fileName || 'Untitled clip' : 'No media'}</span>
            </span>
            <div className="flex shrink-0 items-center gap-3">
              <span className="tnum cq-hide-sm hidden whitespace-nowrap text-[12px] text-faint md:inline">
                {out ? `${out.w}×${out.h}` : '—'} · {fps ?? '--'} FPS
              </span>
              <label className="flex items-center gap-1.5 text-[12px] text-dim">
                <span className="cq-hide-sm hidden sm:inline">Ratio</span>
                <select aria-label="Aspect ratio" value={aspectRatio} onChange={(e) => setAspectRatio(e.target.value as AspectRatio)} className="field h-6 w-[92px] text-[12px]">
                  {ASPECT_RATIOS.map((a) => (
                    <option key={a.id} value={a.id}>{a.label}</option>
                  ))}
                </select>
              </label>
              <Seg<Zoom>
                label="Preview zoom"
                className="cq-hide-sm hidden w-[132px] sm:flex"
                value={zoom}
                options={[{ id: 'fit', label: 'Fit' }, { id: 1, label: '100%' }, { id: 2, label: '200%' }]}
                onChange={setZoom}
              />
            </div>
          </div>

          <div ref={stageRef} className="relative min-h-0 flex-1 bg-stage">
            <div className="slim-scroll absolute inset-0 flex overflow-auto">
              <div
                className="relative m-auto shrink-0"
                style={{
                  width: hasVideo ? shownW : 0,
                  height: hasVideo ? shownH : 0,
                  visibility: hasVideo ? 'visible' : 'hidden',
                }}
              >
                <canvas
                  ref={canvasRef}
                  className={'block h-full w-full border border-line ' + (clips.some((c) => c.type === 'text') ? 'touch-none' : '')}
                  onPointerDown={onTitleDown}
                  onPointerMove={(e) => (e.currentTarget.style.cursor = titleAt(e) ? 'move' : '')}
                  style={{
                    imageRendering: out && src && out.h < Math.min(src.w, src.h) * 0.9 && shownH > out.h ? 'pixelated' : 'auto',
                  }}
                />
                {split.on && !exporting && (
                  <>
                    <span className="tnum absolute left-1 top-1 border border-line bg-bg px-1 text-[12px] text-dim">SOURCE</span>
                    <span className="tnum absolute right-1 top-1 border border-line bg-bg px-1 text-[12px] text-amber">FX</span>
                    <div
                      className="absolute inset-y-0 w-4 -translate-x-1/2 cursor-col-resize touch-none"
                      style={{ left: split.pos * 100 + '%' }}
                      onPointerDown={onSplitDown}
                    >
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
              <div className="relative flex h-full w-full items-center justify-center p-4">
                {/* subtle viewfinder corners */}
                <span aria-hidden="true" className="pointer-events-none absolute left-4 top-4 h-4 w-4 border-l border-t border-line/70" />
                <span aria-hidden="true" className="pointer-events-none absolute right-4 top-4 h-4 w-4 border-r border-t border-line/70" />
                <span aria-hidden="true" className="pointer-events-none absolute bottom-4 left-4 h-4 w-4 border-b border-l border-line/70" />
                <span aria-hidden="true" className="pointer-events-none absolute bottom-4 right-4 h-4 w-4 border-b border-r border-line/70" />

                <div
                  className={
                    'flex w-full max-w-[420px] flex-col items-center gap-3.5 rounded-lg border border-dashed px-6 py-9 text-center transition-colors ' +
                    (dragging ? 'border-amber bg-raised' : 'border-strong bg-panel/90')
                  }
                >
                  <span className="flex h-12 w-12 items-center justify-center rounded-lg border border-line bg-bg text-amber shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
                    <IconFilm className="h-6 w-6" />
                  </span>
                  <div className="text-[13px] font-semibold">Drop a video here</div>
                  <div className="tnum text-[12px] text-dim">.mp4 · .mov · .m4v · .webm · up to {fmtBytes(MAX_BYTES)}</div>
                  <div className="flex flex-wrap justify-center gap-2">
                    <Btn primary onClick={() => fileRef.current?.click()}>Browse files</Btn>
                    <Btn onClick={loadSample}>Load sample clip</Btn>
                  </div>
                  <p className="max-w-[320px] text-[12px] leading-4 text-faint">Processed locally in WebGL2. Nothing is uploaded.</p>
                  {message && <p role="alert" className="max-w-[360px] rounded-md border border-line bg-bg px-2.5 py-1 text-[12px] leading-4 text-amber">{message}</p>}
                  {glError && <p className="max-w-[360px] rounded-md border border-line bg-bg px-2.5 py-1 text-[12px] leading-4 text-amber">{glError}</p>}
                </div>
              </div>
            )}
            {hasVideo && message && (
              <div role="alert" className="absolute left-3 top-3 max-w-[420px] border border-line bg-bg px-2 py-1 text-[12px] text-amber">{message}</div>
            )}
            {loading && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-bg/90" role="status" aria-live="polite">
                <span className="tnum max-w-[80%] truncate text-[12px] text-dim">Reading {loading.name}</span>
                <span className="tape-load block h-1 w-44" />
                <span className="tnum text-[12px] text-faint">{loading.pct === null ? 'waiting for the first frame…' : loading.pct + '% buffered'}</span>
              </div>
            )}
            {dragging && (
              <div
                className={
                  'pointer-events-none absolute inset-2 z-20 flex items-center justify-center border border-dashed border-amber text-[12px] font-semibold text-amber ' +
                  (hasVideo ? 'bg-bg/80' : 'bg-amber/5')
                }
              >
                {hasVideo ? 'Drop to replace video' : ''}
              </div>
            )}
          </div>

          <Transport
            enabled={hasVideo && !exporting}
            playing={playing}
            time={timelineTime}
            duration={duration}
            onToggle={togglePlay}
            onStep={(dt) => seekBy(dt)}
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

        {/* ---------------------------------------------- properties */}
        {inspectorOpen && (
          <aside className="absolute inset-y-0 right-0 z-30 h-full w-[300px] shrink-0 border-l border-line bg-panel lg:static lg:z-auto xl:w-[316px]">
            <Inspector
              tab={inspectorTab}
              onTab={setInspectorTab}
              s={s}
              setS={setS}
              activePreset={activePreset}
              setActivePreset={setActivePreset}
              aspect={aspectRatio}
              setAspect={setAspectRatio}
              src={src}
              duration={duration}
              currentTime={timelineTime}
              selectedClip={selectedClip}
              activeLayerCount={activeLayerCount}
              onUpdateClip={handleUpdateClip}
              onDeleteClip={handleDeleteClip}
              onDuplicateClip={handleDuplicateClip}
              onSplitClip={handleSplitClip}
              onBrowseEffects={() => {
                setDrawerTab('effects')
                setDrawerOpen(true)
              }}
              onExport={startExport}
              canExport={hasVideo && !exporting}
            />
          </aside>
        )}
      </div>

      {/* ================================================ timeline */}
      <Timeline
        clips={clips}
        selectedClipId={selectedClipId}
        onSelectClip={selectClip}
        currentTime={timelineTime}
        duration={duration}
        playing={playing}
        hasVideo={hasVideo}
        thumbSrc={thumbSrc}
        filmstripSrc={filmstripSrc}
        onSeek={seekTo}
        onImport={() => fileRef.current?.click()}
        onReplaceClips={(next, record) => updateClips(() => next, record)}
        onDeleteClip={handleDeleteClip}
        onDeleteTrack={handleDeleteTrack}
        onRenameTrack={handleRenameTrack}
        onDuplicateClip={handleDuplicateClip}
        onSplitClip={handleSplitClip}
        onUndo={undo}
        onRedo={redo}
        canUndo={canUndoHistory(history)}
        canRedo={canRedoHistory(history)}
        snap={snap}
        onToggleSnap={() => setSnap((v) => !v)}
      />

      {exportUi.status !== 'idle' && (
        <ExportDialog
          ui={exportUi}
          onCancel={() => abortRef.current?.abort()}
          onClose={() => setExportUi({ status: 'idle' })}
           onAgain={() => exportUi.status === 'done' && downloadBlob(exportUi.blob, exportUi.filename)}
           visibility={exportVisibility}
         />
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
function Transport(props: {
  enabled: boolean
  playing: boolean
  time: number
  duration: number
  onToggle: () => void
  onStep: (dt: number) => void
  loop: boolean
  onLoop: () => void
  split: boolean
  onSplit: () => void
  muted: boolean
  onMute: () => void
  volume: number
  onVolume: (v: number) => void
}) {
  const dis = !props.enabled
  const silent = props.muted || props.volume === 0
  const vpct = (props.muted ? 0 : props.volume) * 100

  return (
    <div className="grid h-11 shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 border-t border-line bg-panel px-3">
      <div className="tnum min-w-0 overflow-hidden whitespace-nowrap text-[12px]">
        <span className="text-ink">{fmtTime(props.time)}</span><span className="cq-hide-xs"> <span className="text-faint">/</span> <span className="text-dim">{fmtTime(props.duration)}</span></span>
      </div>

      <div className="flex items-center gap-1.5">
        <IconBtn title="Previous frame (←)" onClick={() => props.onStep(-1 / 30)} disabled={dis}><IconStepBack /></IconBtn>
        <IconBtn title="Play / pause (Space)" primary onClick={props.onToggle} disabled={dis} className="h-8 w-11 rounded-lg">
          {props.playing ? <IconPause className="h-4 w-4" /> : <IconPlay className="h-4 w-4" />}
        </IconBtn>
        <IconBtn title="Next frame (→)" onClick={() => props.onStep(1 / 30)} disabled={dis}><IconStepFwd /></IconBtn>
      </div>

      <div className="flex min-w-0 items-center justify-end gap-1.5">
        <IconBtn title="Loop playback" active={props.loop} onClick={props.onLoop} disabled={dis}><IconLoop /></IconBtn>
        <Btn title="Before / after compare" active={props.split} onClick={props.onSplit} disabled={dis} className="h-7 px-2 text-[12px]">
          <IconCompare className="h-3.5 w-3.5 shrink-0" />
          <span className="cq-hide-sm hidden md:inline">Compare</span>
        </Btn>
        <span className="cq-hide-sm mx-1 hidden h-4 w-px bg-line sm:block" />
        <IconBtn title={silent ? 'Unmute preview' : 'Mute preview (export keeps audio)'} onClick={props.onMute}>
          {silent ? <IconMute /> : <IconVolume />}
        </IconBtn>
        <input
          type="range"
          className="rng cq-hide-sm hidden w-[72px] shrink-0 sm:block"
          min={0}
          max={1}
          step={0.01}
          value={props.muted ? 0 : props.volume}
          style={{ ['--p' as string]: vpct + '%' }}
          aria-label="Preview volume"
          onChange={(e) => props.onVolume(parseFloat(e.target.value))}
        />
      </div>
    </div>
  )
}

function ExportDialog({
  ui,
  onCancel,
  onClose,
  onAgain,
  visibility,
}: {
  ui: ExportUi
  onCancel: () => void
  onClose: () => void
  onAgain: () => void
  visibility: 'visible' | 'background'
}) {
  const boxRef = useRef<HTMLDivElement>(null)
  const returnTo = useRef<Element | null>(document.activeElement)

  useEffect(() => {
    const prev = returnTo.current as HTMLElement | null
    return () => prev?.focus?.()
  }, [])
  useEffect(() => {
    boxRef.current?.querySelector<HTMLElement>('button')?.focus()
  }, [ui.status])

  const onKeyDown = (e: ReactKeyboardEvent) => {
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
              <span id="export-title" className="text-[12px] font-bold">Exporting</span>
              <span className="tnum text-[12px] text-amber">{(ui.p.fraction * 100).toFixed(0).padStart(3, ' ')}%</span>
            </div>
            <div
              className="mt-3 h-2 border border-line bg-bg"
              role="progressbar"
              aria-label="Export progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(ui.p.fraction * 100)}
            >
              <div className="h-full bg-amber" style={{ width: ui.p.fraction * 100 + '%' }} />
            </div>
            <div className="tnum mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[12px]">
              <span className="text-dim">Elapsed</span>
              <span className="text-right">{fmtClock(ui.p.elapsed)}</span>
              <span className="text-dim">Remaining</span>
              <span className="text-right">{isFinite(ui.p.eta) ? fmtClock(ui.p.eta) : 'estimating…'}</span>
              <span className="text-dim">Output</span>
              <span className="text-right">{ui.info}</span>
            </div>
            <p className="mt-3 text-[12px] leading-4 text-faint">
              Recording in real time. Browsers throttle background tabs, so keep this tab focused until export finishes. If you switch tabs, progress may pause or the output may be incomplete. Press Escape to cancel.
              {visibility === 'background' && <span className="mt-2 block border border-amber/40 bg-amber/10 px-2 py-1.5 text-amber" role="alert">This tab is in the background. Return here to keep export frames advancing.</span>}
            </p>
            <div className="mt-3 flex justify-end">
              <Btn onClick={onCancel}>Cancel</Btn>
            </div>
          </>
        )}
        {ui.status === 'done' && (
          <>
            <span id="export-title" className="text-[12px] font-bold">Export complete</span>
            <div className="mt-3 h-2 border border-line bg-bg">
              <div className="h-full w-full bg-amber" />
            </div>
            <p className="tnum mt-3 break-all text-[12px] text-dim" role="status">
              {ui.filename} · {(ui.size / 1024 / 1024).toFixed(2)} MB
            </p>
            <p className="mt-1 text-[12px] leading-4 text-faint">Download started automatically. If your browser blocked it, use Download again.</p>
            <div className="mt-3 flex justify-end gap-2">
              <Btn onClick={onAgain}>Download again</Btn>
              <Btn primary onClick={onClose}>Close</Btn>
            </div>
          </>
        )}
        {ui.status === 'error' && (
          <>
            <span id="export-title" className="text-[12px] font-bold">Export failed</span>
            <p className="mt-3 text-[12px] leading-4 text-amber" role="alert">{ui.message}</p>
            <div className="mt-3 flex justify-end">
              <Btn primary onClick={onClose}>Close</Btn>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
