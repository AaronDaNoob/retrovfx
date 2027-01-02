import { useEffect, useMemo, useRef, useState } from 'react'
import './landing.css'

const SUPABASE_URL = 'https://bhjmpdzuhlzacrnebbwr.supabase.co'
const SUPABASE_KEY = 'sb_publishable_YP6a0URy0mEM5Mo9GPEC8g_D0lA3LF-'

export function VisitorCount() {
  const [count, setCount] = useState<string>('—')
  const [active, setActive] = useState<string>('—')
  useEffect(() => {
    const storageKey = 'retrovfx-visitor-id'
    let visitorId = localStorage.getItem(storageKey)
    if (!visitorId) {
      visitorId = typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`
      localStorage.setItem(storageKey, visitorId)
    }
    const headers = { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json' }
    const readCount = async (query: string, table = 'site_visits') => {
      const response = await fetch(`${SUPABASE_URL}/rest/v1/${table}?select=id${query}`, { headers: { ...headers, Prefer: 'count=exact' } })
      if (!response.ok) throw new Error('Visitor metrics unavailable')
      const range = response.headers.get('content-range') ?? ''
      const match = range.match(/\/(\d+)$/)
      return match ? Number(match[1]) : (await response.json() as unknown[]).length
    }
    const touch = async () => {
      const now = new Date().toISOString()
      const write = await fetch(`${SUPABASE_URL}/rest/v1/site_visits?on_conflict=visitor_id`, { method: 'POST', headers: { ...headers, Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ visitor_id: visitorId, last_seen: now }) })
      if (!write.ok) throw new Error('Visitor heartbeat unavailable')
      if (!localStorage.getItem('retrovfx-visit-recorded')) {
        const event = await fetch(`${SUPABASE_URL}/rest/v1/visit_events`, { method: 'POST', headers: { ...headers, Prefer: 'return=minimal' }, body: JSON.stringify({ visitor_id: visitorId, visited_at: now }) })
        if (!event.ok) throw new Error('Visit event unavailable')
        localStorage.setItem('retrovfx-visit-recorded', '1')
      }
      const cutoff = new Date(Date.now() - 5 * 60_000).toISOString()
      const [total, live] = await Promise.all([
        readCount('', 'visit_events'),
        readCount(`&last_seen=gte.${encodeURIComponent(cutoff)}`, 'site_visits'),
      ])
      setCount(total.toLocaleString())
      setActive(live.toLocaleString())
    }
    const refresh = () => void touch().catch(() => {
      setCount('—')
      setActive('—')
    })
    refresh()
    const interval = window.setInterval(refresh, 15_000)
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', refresh)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', refresh)
    }
  }, [])
  return <span className="visitor-metrics"><span className="tnum visitor-count" title="Unique browser sessions">VISITS {count}</span><span className="tnum visitor-count" title="Visitors active in the last five minutes">ONLINE {active}</span></span>
}
import { OsdPainter } from './engine/osd'
import { defaultSettings, type Settings } from './engine/params'
import { PRESETS, applyPreset } from './engine/presets'
import { Renderer } from './engine/renderer'
import { buildUniforms } from './engine/uniforms'

const SAMPLE = import.meta.env.BASE_URL + 'sample.webm'

const FEATURED_IDS = new Set([
  'vhs94',
  'hi8',
  'minidv',
  'crt',
  'super8',
  'webcam05',
  'cyberpunk-vhs',
  'neo-tokyo-crt',
  'vaporwave-haze',
])

const prefersReduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

function presetSettings(id: string): Settings {
  const p = PRESETS.find((x) => x.id === id)
  return p ? applyPreset(defaultSettings(), p) : defaultSettings()
}

/** Draws one frame of the real shader pipeline for a settings object. */
function drawFrame(r: Renderer, osd: OsdPainter, video: HTMLVideoElement, st: Settings, w: number, h: number, now: number) {
  r.setSize(w, h)
  r.uploadSource(video)
  osd.resize(w / h)
  const osdOn = st.osd.on && osd.paint(st.osd, { currentTime: video.currentTime, playing: !video.paused, now })
  if (osdOn) r.uploadOsd(osd.canvas)
  r.render(buildUniforms(st, { w, h, vw: video.videoWidth, vh: video.videoHeight, now, osdOn: !!osdOn, split: 0 }))
}

function once(el: HTMLMediaElement, ev: string) {
  return new Promise<void>((res) => el.addEventListener(ev, () => res(), { once: true }))
}

// -------------------------------------------------------------------- hero
function HeroPreview({ presetId }: { presetId: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const stRef = useRef<Settings>(presetSettings(presetId))
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  stRef.current = useMemo(() => presetSettings(presetId), [presetId])

  useEffect(() => {
    const canvas = canvasRef.current!
    const video = videoRef.current!
    let renderer: Renderer
    try {
      renderer = new Renderer(canvas)
    } catch {
      setState('error')
      return
    }
    const osd = new OsdPainter()
    const reduce = prefersReduced()
    const t0 = performance.now()
    let raf = 0
    let alive = true
    let ready = false
    const draw = () => drawFrame(renderer, osd, video, stRef.current, 640, 360, reduce ? 3 : (performance.now() - t0) / 1000)
    const loop = () => {
      raf = requestAnimationFrame(loop)
      if (ready && video.readyState >= 2) draw()
    }
    const onReady = async () => {
      if (!alive) return
      ready = true
      setState('ready')
      if (reduce) {
        video.pause()
        video.currentTime = 1
        await once(video, 'seeked')
      } else void video.play().catch(() => undefined)
    }
    video.addEventListener('loadeddata', onReady, { once: true })
    video.addEventListener('error', () => setState('error'), { once: true })
    video.load()
    raf = requestAnimationFrame(loop)
    // reduced motion: redraw the still frame when the preset changes
    const unwatch = reduce ? setInterval(() => ready && video.readyState >= 2 && draw(), 250) : 0
    return () => {
      alive = false
      cancelAnimationFrame(raf)
      if (unwatch) clearInterval(unwatch)
      video.pause()
    }
  }, [])

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-md border border-line bg-black grain">
      <video ref={videoRef} src={SAMPLE} className="hidden" muted loop playsInline preload="auto" />
      <canvas ref={canvasRef} className="block h-full w-full" aria-label="Live shader preview of the sample clip" role="img" />
      {state !== 'ready' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-bg text-[12px] text-dim">
          {state === 'loading' ? (
            <>
              <span className="tnum">Loading signal</span>
              <span className="tape-load block h-1 w-40" />
            </>
          ) : (
            <span className="max-w-[260px] text-center text-amber">The live preview needs WebGL2 and video playback, which this browser did not provide. The lab itself will show the same error if it cannot run.</span>
          )}
        </div>
      )}
      <span className="tnum absolute left-2 top-2 rounded-md border border-line bg-bg/90 px-1.5 py-0.5 text-[12px] text-dim">
        <span className="blink mr-1 text-amber">●</span>LIVE · WEBGL2
      </span>
    </div>
  )
}

// -------------------------------------------------------- thumbnails (real frames)
function useThumbs(): Record<string, string> {
  const [thumbs, setThumbs] = useState<Record<string, string>>({})
  useEffect(() => {
    let alive = true
    const video = document.createElement('video')
    video.muted = true
    video.playsInline = true
    video.preload = 'auto'
    video.src = SAMPLE
    const canvas = document.createElement('canvas')
    let renderer: Renderer | null = null
    ;(async () => {
      try {
        renderer = new Renderer(canvas)
        const osd = new OsdPainter()
        await new Promise<void>((res, rej) => {
          video.addEventListener('loadeddata', () => res(), { once: true })
          video.addEventListener('error', () => rej(new Error('video')), { once: true })
          video.load()
        })
        video.currentTime = Math.min(2, (video.duration || 2) / 2)
        await once(video, 'seeked')
        const out: Record<string, string> = {}
        for (const p of PRESETS.filter((x) => x.id !== 'clean')) {
          if (!alive) return
          try {
            drawFrame(renderer, osd, video, presetSettings(p.id), 480, 270, 4.2)
          out[p.id] = canvas.toDataURL('image/jpeg', 0.72)
          if (alive) setThumbs({ ...out })
          } catch (e) {
            console.warn('Preview failed:', p.id, e)
          }
          await new Promise((r) => setTimeout(r, 0))
        }
      } catch {
        /* cards fall back to a flat placeholder */
      }
    })()
    return () => {
      alive = false
      renderer?.canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext()
      video.removeAttribute('src')
      video.load()
    }
  }, [])
  return thumbs
}

// -------------------------------------------------------------------- page

export default function Landing({ onOpenLab }: { onOpenLab: (presetId?: string) => void }) {
  const [heroPreset, setHeroPreset] = useState('vhs94')
  const thumbs = useThumbs()
  const heroList = PRESETS.filter((p) => FEATURED_IDS.has(p.id))
  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: prefersReduced() ? 'auto' : 'smooth', block: 'start' })

  useEffect(() => {
    document.documentElement.classList.add('scroll-page')
    return () => document.documentElement.classList.remove('scroll-page')
  }, [])

  const looks = PRESETS.filter((p) => p.id !== 'clean')

  return (
    <div className="lp">
      <header>
        <img src={`${import.meta.env.BASE_URL}logo-full.png`} alt="RetroVFX" />
        <button type="button" className="lp-link" onClick={() => go('effects')}>Looks</button>
        <button type="button" className="lp-cta" onClick={() => onOpenLab()}>Open the lab</button>
      </header>
      <main id="main">
        <section className="lp-hero">
          <h1>Make new video look old.</h1>
          <p>{looks.length} tape, film and screen looks, processed on your own device.</p>
          <div className="lp-screen"><HeroPreview presetId={heroPreset} /></div>
          <div className="lp-tabs" role="group" aria-label="Preview look">
            {heroList.map((p) => (
              <button key={p.id} type="button" aria-pressed={heroPreset === p.id} onClick={() => setHeroPreset(p.id)}>{p.label}</button>
            ))}
          </div>
        </section>
        <section id="effects" className="lp-looks">
          <h2>All looks</h2>
          <ul>
            {looks.map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => onOpenLab(p.id)} title={p.note}>
                  <span className="lp-thumb">{thumbs[p.id] && <img src={thumbs[p.id]} alt="" />}</span>
                  <span>{p.label}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <footer><span>RetroVFX</span><VisitorCount /></footer>
    </div>
  )
}
