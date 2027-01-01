import { OsdPainter } from './osd'
import { defaultSettings } from './params.ts'
import { PRESETS, applyPreset } from './presets.ts'
import { Renderer } from './renderer.ts'
import { buildUniforms } from './uniforms'

function renderPresetMap(source: HTMLVideoElement | HTMLCanvasElement, vw: number, vh: number, currentTime: number, w: number, h: number): Record<string, string> {
  const out: Record<string, string> = {}
  const canvas = document.createElement('canvas')
  let renderer: Renderer | null = null
  try {
    renderer = new Renderer(canvas)
    const osd = new OsdPainter()
    const now = 4.2
    for (const p of PRESETS) {
      const st = applyPreset(defaultSettings(), p)
      renderer.setSize(w, h)
      renderer.uploadSource(source)
      osd.resize(w / h)
      const osdOn = st.osd.on && osd.paint(st.osd, { currentTime, playing: false, now })
      if (osdOn) renderer.uploadOsd(osd.canvas)
      renderer.render(buildUniforms(st, { w, h, vw, vh, now, osdOn: !!osdOn, split: 0 }))
      out[p.id] = canvas.toDataURL('image/jpeg', 0.78)
    }
  } catch {
    /* cards fall back to a flat gradient placeholder */
  } finally {
    renderer?.canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext()
  }
  return out
}

function makeDefaultStill(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  if (!ctx) return c

  // Dusk horizon sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.68)
  sky.addColorStop(0, '#121928')
  sky.addColorStop(0.45, '#432844')
  sky.addColorStop(0.8, '#b84c47')
  sky.addColorStop(1, '#f3ad66')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, w, h)

  // Glowing sun highlight (reveals halation/bloom/CA clearly)
  const sx = w * 0.62
  const sy = h * 0.44
  const glow = ctx.createRadialGradient(sx, sy, 2, sx, sy, h * 0.42)
  glow.addColorStop(0, '#fff7dc')
  glow.addColorStop(0.28, 'rgba(255, 198, 128, 0.85)')
  glow.addColorStop(1, 'rgba(255, 120, 80, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, w, h)

  ctx.fillStyle = '#fff5d6'
  ctx.beginPath()
  ctx.arc(sx, sy, h * 0.13, 0, Math.PI * 2)
  ctx.fill()

  // Dark foreground ridge / horizon
  ctx.fillStyle = '#0e1116'
  ctx.beginPath()
  ctx.moveTo(0, h * 0.68)
  ctx.lineTo(w * 0.18, h * 0.56)
  ctx.lineTo(w * 0.36, h * 0.64)
  ctx.lineTo(w * 0.54, h * 0.59)
  ctx.lineTo(w * 0.78, h * 0.65)
  ctx.lineTo(w, h * 0.53)
  ctx.lineTo(w, h)
  ctx.lineTo(0, h)
  ctx.closePath()
  ctx.fill()

  // Subtle retro SMPTE-style color bar strip along bottom edge for color-grade comparison
  const bars = ['#d8d8d2', '#d7be3a', '#35b6c2', '#42ab5f', '#be4ca8', '#d63e3c', '#3858c8']
  const bw = w / bars.length
  const bh = Math.max(6, Math.round(h * 0.12))
  bars.forEach((col, i) => {
    ctx.fillStyle = col
    ctx.fillRect(i * bw, h - bh, bw + 1, bh)
  })

  // High-contrast vertical bars to expose chromatic aberration & jitter
  ctx.fillStyle = 'rgba(255,255,255,0.82)'
  ctx.fillRect(w * 0.12, h * 0.18, 2, h * 0.24)
  ctx.fillRect(w * 0.15, h * 0.24, 1, h * 0.18)

  return c
}

/**
 * Renders one small frame of the loaded video through the REAL shader pipeline
 * for every preset, so the Looks grid shows exactly what each look does to the
 * user's own footage. Uses a throw-away canvas + WebGL context.
 */
export function renderLookThumbs(video: HTMLVideoElement, w = 192, h = 108): Record<string, string> {
  if (!video.videoWidth || video.readyState < 2) return {}
  return renderPresetMap(video, video.videoWidth, video.videoHeight, video.currentTime, w, h)
}

/**
 * Renders every preset over a lightweight procedural studio still frame so all
 * look cards display their actual color grade, grain, CRT, and scanline feel
 * even before the user loads a clip.
 */
export function renderDefaultLookThumbs(w = 192, h = 108): Record<string, string> {
  const still = makeDefaultStill(w, h)
  return renderPresetMap(still, w, h, 4.2, w, h)
}
