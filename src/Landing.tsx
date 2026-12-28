import { useEffect, useMemo, useRef, useState } from 'react'
import { BrandMark, IconArrowOut } from './components/icons'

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

const CATEGORY: Record<string, string> = {
  vhs94: 'Tape',
  hi8: 'Camcorder',
  minidv: 'Camcorder',
  crt: 'Display',
  super8: 'Film',
  webcam05: 'Webcam',
  'cyberpunk-vhs': 'Glitch',
  'neo-tokyo-crt': 'Display',
  'vaporwave-haze': 'Analog',
}

const DESCRIPTION: Record<string, string> = {
  vhs94: 'Heavy chroma bleed, tracking bands, head-switching noise and static snow, with a date and time stamp.',
  hi8: 'Soft, warm picture with halation, light tape jitter and a REC overlay with battery icon.',
  minidv: 'Crisper image with slight chroma noise and a clean camcorder overlay.',
  crt: 'Curved glass, scanlines, phosphor mask and bloom. Overlay off by default.',
  super8: 'Heavy grain, warm cast, strong flicker and a deep vignette.',
  webcam05: 'Soft, cold and compressed. Exports at 240p and 300 kbps by default.',
  'cyberpunk-vhs': 'Neon aberration, heavy tracking bands and digital RGB glitch slices.',
  'neo-tokyo-crt': 'Dense phosphor scanlines, halation glow and curved broadcast glass.',
  'vaporwave-haze': 'Dreamy warm-cool analog bleed, soft bloom and lo-fi tape flutter.',
}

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
    <div className="relative aspect-video w-full overflow-hidden rounded border border-line bg-black grain">
      <video ref={videoRef} src={SAMPLE} className="hidden" muted loop playsInline preload="auto" />
      <canvas ref={canvasRef} className="block h-full w-full" aria-label="Live shader preview of the sample clip" role="img" />
      {state !== 'ready' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-bg text-[11px] text-dim">
          {state === 'loading' ? (
            <>
              <span className="tnum uppercase tracking-[0.14em]">Loading signal</span>
              <span className="tape-load block h-1 w-40" />
            </>
          ) : (
            <span className="max-w-[260px] text-center text-amber">The live preview needs WebGL2 and video playback, which this browser did not provide. The lab itself will show the same error if it cannot run.</span>
          )}
        </div>
      )}
      <span className="tnum absolute left-2 top-2 rounded-sm border border-line bg-bg/90 px-1.5 py-0.5 text-[10px] text-dim">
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
        for (const p of PRESETS.filter((x) => FEATURED_IDS.has(x.id))) {
          if (!alive) return
          drawFrame(renderer, osd, video, presetSettings(p.id), 480, 270, 4.2)
          out[p.id] = canvas.toDataURL('image/jpeg', 0.78)
        }
        if (alive) setThumbs(out)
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
const FAQ: { q: string; a: string }[] = [
  { q: 'Is my video uploaded anywhere?', a: 'No. There is no backend. The file is opened with a local object URL, processed on your GPU in the browser, and exported in the browser.' },
  { q: 'Why does export take as long as the clip?', a: 'Export records the processed canvas and your original audio in real time with MediaRecorder. A 30 second clip takes about 30 seconds. Keep the tab in the foreground, because browsers throttle hidden tabs.' },
  { q: 'Which output formats do I get?', a: 'MP4 when your browser can record it (Chrome 126 and newer), otherwise WebM. The lab tells you which one will be used before you export.' },
  { q: 'Which input files work?', a: 'Anything your browser can decode. That is usually H.264 MP4, MOV from phones, and WebM. If a file cannot be decoded the lab says so instead of loading it.' },
  { q: 'Does it work on a phone?', a: 'The preview and controls work on phones. Export depends on the browser, and long clips on a phone may be slow or throttled when the screen sleeps. A desktop Chromium browser is the most reliable.' },
  { q: 'Can I keep my own presets?', a: 'Yes. Save the current settings as a named preset in the lab. They are stored in your browser only and are not synced.' },
]

export default function Landing({ onOpenLab }: { onOpenLab: (presetId?: string) => void }) {
  const [heroPreset, setHeroPreset] = useState('vhs94')
  const thumbs = useThumbs()
  const heroList = PRESETS.filter((p) => FEATURED_IDS.has(p.id))
  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: prefersReduced() ? 'auto' : 'smooth', block: 'start' })

  useEffect(() => {
    document.documentElement.classList.add('scroll-page')
    return () => document.documentElement.classList.remove('scroll-page')
  }, [])

  return (
    <div className="min-h-full bg-bg text-ink fade-in">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:bg-amber focus:px-3 focus:py-2 focus:text-bg">Skip to content</a>

      <header className="site-header sticky top-0 z-40 border-b border-line bg-panel/95 backdrop-blur-sm">
        <div className="mx-auto flex h-full max-w-[1200px] items-center gap-6 px-5">
          <div className="flex items-center gap-2">
            <BrandMark className="h-[18px] w-[18px] shrink-0 text-ink" />
            <span className="site-wordmark whitespace-nowrap">RetroVFX</span>
          </div>
          <nav className="ml-4 hidden items-center gap-5 text-[12px] text-dim md:flex" aria-label="Sections">
            {[['effects', 'Looks'], ['how', 'How it works'], ['formats', 'Formats'], ['faq', 'FAQ']].map(([id, label]) => (
              <button key={id} type="button" onClick={() => go(id)} className="nav-link hover:text-ink">{label}</button>
            ))}
            <button type="button" onClick={() => onOpenLab()} className="nav-link nav-labs inline-flex items-center gap-1 text-amber">Labs <IconArrowOut className="h-3.5 w-3.5" /></button>
          </nav>
          <div className="flex-1" />
          <button type="button" onClick={() => onOpenLab()} className="inline-flex h-8 items-center rounded border border-amber bg-amber px-4 text-[11px] font-bold uppercase tracking-[0.08em] text-bg shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] hover:brightness-110">
            Open the lab
          </button>
        </div>
      </header>

      <main id="main">
        {/* hero */}
        <section className="border-b border-line">
          <div className="mx-auto grid max-w-[1200px] items-center gap-8 px-4 py-10 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:py-16">
            <div>
               <p className="tnum text-[11px] uppercase tracking-[0.18em] text-amber">A small video lab for big tape energy</p>
               <h1 className="display mt-3 text-[56px] leading-[0.95] sm:text-[72px]">Give clean footage a past.</h1>
               <p className="mt-5 max-w-[460px] text-[14px] leading-6 text-dim">
                 Pick a look, push it too far, pull it back. RetroVFX runs the picture locally in your browser, so you can make something that feels found instead of factory-fresh.
               </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <button type="button" onClick={() => onOpenLab(heroPreset)} className="inline-flex h-10 items-center rounded border border-amber bg-amber px-5 text-[12px] font-bold uppercase tracking-[0.08em] text-bg shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] hover:brightness-110">
                  Open the lab
                </button>
                <button type="button" onClick={() => go('effects')} className="inline-flex h-10 items-center rounded border border-line bg-raised px-5 text-[12px] font-semibold uppercase tracking-[0.08em] hover:border-strong">
                   See the looks
                </button>
              </div>
               <p className="tnum mt-6 text-[10px] text-faint">This is the real preview, not a screenshot. Pick a button and watch the signal change.</p>
            </div>
            <div>
              <HeroPreview presetId={heroPreset} />
              <div className="mt-2.5 flex flex-wrap gap-1.5" role="group" aria-label="Preview look">
                {heroList.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={heroPreset === p.id}
                    onClick={() => setHeroPreset(p.id)}
                    className={'h-7 rounded border px-2.5 text-[11px] transition-colors ' + (heroPreset === p.id ? 'border-amber bg-raised text-amber' : 'border-line text-dim hover:border-strong hover:text-ink')}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* looks */}
        <section id="effects" className="scroll-mt-14 border-b border-line">
          <div className="mx-auto max-w-[1200px] px-4 py-14">
             <SectionHead kicker="01" title="Looks" sub="A few starting points. There are more inside the lab, plus the controls to make your own." />
            <ul className="mt-8 grid gap-px rounded border border-line bg-line overflow-hidden sm:grid-cols-2 lg:grid-cols-3">
              {heroList.map((p) => (
                <li key={p.id} className="group flex flex-col bg-panel">
                  <div className="relative aspect-video overflow-hidden bg-black grain">
                    {thumbs[p.id] ? (
                      <img src={thumbs[p.id]} alt={`${p.label} applied to the sample clip`} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" width={480} height={270} />
                    ) : (
                      <div className="flex h-full items-center justify-center"><span className="tape-load block h-1 w-24" /></div>
                    )}
                    <span className="tnum absolute left-2 top-2 rounded-sm border border-line bg-bg/90 px-1.5 py-0.5 text-[10px] uppercase tracking-[0.08em] text-dim">{CATEGORY[p.id] ?? 'Look'}</span>
                  </div>
                  <div className="flex flex-1 flex-col gap-2 p-4">
                    <h3 className="text-[13px] font-semibold">{p.label}</h3>
                    <p className="flex-1 text-[12px] leading-5 text-dim">{DESCRIPTION[p.id] ?? p.note}</p>
                     <button type="button" onClick={() => onOpenLab(p.id)} className="mt-1 inline-flex h-8 w-fit items-center gap-1.5 rounded border border-line bg-raised px-3 text-[11px] font-semibold uppercase tracking-[0.06em] transition-colors hover:border-amber hover:text-amber">
                       Try it in the lab <IconArrowOut className="h-3 w-3" />
                     </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* how */}
        <section id="how" className="scroll-mt-14 border-b border-line">
          <div className="mx-auto max-w-[1200px] px-4 py-14">
             <SectionHead kicker="02" title="The short version" />
            <ol className="mt-8 grid gap-8 md:grid-cols-3">
               {[
                 ['Bring a clip', 'Drop one in, pick the sample, or use the file picker. Nothing leaves your machine.'],
                 ['Mess with it', 'Start with a preset, then nudge the signal until it feels right. The before/after split is useful when your eyes stop trusting you.'],
                 ['Take it out', 'Choose the size and bitrate, then let the browser record the finished picture and its audio in real time.'],
               ].map(([t, d], i) => (
                <li key={t} className="border-t border-amber pt-3">
                  <span className="tnum text-[11px] text-amber">STEP {i + 1}</span>
                  <h3 className="mt-1 text-[14px] font-semibold">{t}</h3>
                  <p className="mt-2 text-[12px] leading-5 text-dim">{d}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* formats */}
        <section id="formats" className="scroll-mt-14 border-b border-line">
          <div className="mx-auto max-w-[1200px] px-4 py-14">
             <SectionHead kicker="03" title="The boring but useful bits" sub="Browser limits, output choices, and what to expect before you hit export." />
            <dl className="tnum mt-8 grid border border-line text-[12px] md:grid-cols-2">
              {[
                ['Input', '.mp4, .mov, .m4v, .webm, limited by what your browser can decode'],
                ['Output', 'MP4 (Chrome 126+) or WebM, chosen by browser support'],
                ['Resolution', 'Source (capped at 1080p short side), 480p, 360p, 240p, 144p'],
                ['Bitrate', '150 kbps to 8 Mbps'],
                ['Frame rate', '15, 24, 30 or 60 fps'],
                ['Audio', 'Original audio is carried over; muting the preview does not mute the export'],
                ['Export speed', 'Real time (1×)'],
                ['Privacy', 'Processed locally; no uploads'],
              ].map(([k, v]) => (
                <div key={k} className="grid grid-cols-[110px_1fr] gap-3 border-b border-line p-3 md:odd:border-r">
                  <dt className="text-dim">{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* faq */}
        <section id="faq" className="scroll-mt-14 border-b border-line">
          <div className="mx-auto max-w-[800px] px-4 py-14">
             <SectionHead kicker="04" title="A few things people ask" />
            <div className="mt-8 border-t border-line">
              {FAQ.map((f) => (
                <details key={f.q} className="group border-b border-line py-3">
                  <summary className="flex cursor-pointer list-none items-center justify-between text-[13px] font-medium hover:text-amber">
                    {f.q}
                    <span className="tnum text-dim group-open:hidden" aria-hidden>+</span>
                    <span className="tnum hidden text-dim group-open:inline" aria-hidden>−</span>
                  </summary>
                  <p className="mt-2 max-w-[640px] text-[12px] leading-5 text-dim">{f.a}</p>
                </details>
              ))}
            </div>
            <div className="mt-10">
              <button type="button" onClick={() => onOpenLab()} className="inline-flex h-10 items-center border border-amber bg-amber px-5 text-[12px] font-bold uppercase tracking-[0.08em] text-bg hover:brightness-110">Open the lab</button>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-panel">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-6 gap-y-2 px-4 py-6 text-[11px] text-dim">
          <span className="inline-flex items-center gap-2 font-bold tracking-[0.14em] text-ink">
            <BrandMark className="h-4 w-4 shrink-0" />
            RetroVFX
          </span>
          <button type="button" onClick={() => go('effects')} className="hover:text-ink">Looks</button>
          <button type="button" onClick={() => go('how')} className="hover:text-ink">How it works</button>
          <button type="button" onClick={() => go('formats')} className="hover:text-ink">Formats</button>
          <button type="button" onClick={() => go('faq')} className="hover:text-ink">FAQ</button>
          <button type="button" onClick={() => onOpenLab()} className="hover:text-ink">Lab</button>
          <span className="tnum ml-auto text-faint">Client-side only. No uploads.</span>
          <VisitorCount />
        </div>
      </footer>
    </div>
  )
}

function SectionHead({ kicker, title, sub }: { kicker: string; title: string; sub?: string }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="tnum text-[11px] text-amber">{kicker} /</span>
      <h2 className="display text-[40px] leading-none">{title}</h2>
      {sub && <p className="mt-2 max-w-[560px] text-[12px] leading-5 text-dim">{sub}</p>}
    </div>
  )
}
