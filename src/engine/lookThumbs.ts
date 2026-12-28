import { OsdPainter } from './osd'
import { defaultSettings } from './params'
import { PRESETS, applyPreset } from './presets'
import { Renderer } from './renderer'
import { buildUniforms } from './uniforms'

/**
 * Renders one small frame of the loaded video through the REAL shader pipeline
 * for every preset, so the Looks grid shows exactly what each look does to the
 * user's own footage. Uses a throw-away canvas + WebGL context.
 */
export function renderLookThumbs(video: HTMLVideoElement, w = 192, h = 108): Record<string, string> {
  const out: Record<string, string> = {}
  if (!video.videoWidth || video.readyState < 2) return out
  const canvas = document.createElement('canvas')
  let renderer: Renderer | null = null
  try {
    renderer = new Renderer(canvas)
    const osd = new OsdPainter()
    const now = 4.2
    for (const p of PRESETS) {
      const st = applyPreset(defaultSettings(), p)
      renderer.setSize(w, h)
      renderer.uploadSource(video)
      osd.resize(w / h)
      const osdOn = st.osd.on && osd.paint(st.osd, { currentTime: video.currentTime, playing: false, now })
      if (osdOn) renderer.uploadOsd(osd.canvas)
      renderer.render(buildUniforms(st, { w, h, vw: video.videoWidth, vh: video.videoHeight, now, osdOn: !!osdOn, split: 0 }))
      out[p.id] = canvas.toDataURL('image/jpeg', 0.78)
    }
  } catch {
    /* cards fall back to a flat placeholder */
  } finally {
    renderer?.canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext()
  }
  return out
}
