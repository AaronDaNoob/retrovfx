import type { Settings } from './params'
import { PRESETS, applyPreset } from './presets.ts'
import type { Renderer, Uniforms } from './renderer'
import type { TimelineEvaluation } from './timelineEngine'

export type { Renderer }

export interface FrameInfo {
  w: number
  h: number
  vw: number
  vh: number
  now: number
  osdOn: boolean
  split: number // 0 = off
  timeline?: TimelineEvaluation
}

/** Map settings + frame info to shader uniforms. Disabled effect groups are zeroed. */
export function buildUniforms(st: Settings, f: FrameInfo): Uniforms {
  let effective = st
  const tl = f.timeline
  if (tl?.activeEffectClip?.effectPresetId) {
    const fxPreset = PRESETS.find((p) => p.id === tl.activeEffectClip!.effectPresetId)
    if (fxPreset) {
      effective = applyPreset(st, fxPreset)
    }
  }

  const en = effective.enabled
  const v = effective.v
  const g = (id: keyof typeof en, k: string) => (en[id] ? v[k] : 0)

  let bright = v.bright
  let contrast = v.contrast
  let sat = v.sat
  let ca = g('aberration', 'ca')
  let jitter = g('tape', 'jitter')
  let scan = g('crt', 'scan')
  let hal = g('halation', 'hal')
  let halR = v.halr
  let vig = g('grain', 'vig')
  let tear = g('degradation', 'tear')
  let glitch = g('glitch', 'glitch')
  let glitchBands = g('glitch', 'glitchBands')
  let glitchRGB = g('glitch', 'glitchRGB')
  let glitchNoise = g('glitch', 'glitchNoise')

  if (tl) {
    if (tl.keyframeValue !== null) {
      const kv = Math.max(0, Math.min(1, tl.keyframeValue))
      switch (tl.keyframeTarget) {
        case 'glitch':
          glitch = Math.max(glitch, kv)
          glitchBands = Math.max(glitchBands, kv * 0.8)
          glitchRGB = Math.max(glitchRGB, kv * 0.7)
          break
        case 'sat':
          sat = kv * 2.0
          break
        case 'bright':
          bright += (kv - 0.5) * 0.8
          break
        case 'contrast':
          contrast = 0.5 + kv
          break
        case 'ca':
          ca = Math.max(ca, kv)
          break
        case 'scan':
          scan = Math.max(scan, kv)
          break
      }
    }

    if (tl.transitionType !== 'none' && tl.transitionAlpha < 0.999) {
      const amt = Math.max(0, Math.min(1, 1 - tl.transitionAlpha))
      switch (tl.transitionType) {
        case 'dissolve':
          bright -= amt
          vig = Math.max(vig, amt * 1.4)
          break
        case 'wipe':
          tear = Math.max(tear, amt)
          jitter = Math.max(jitter, amt * 0.85)
          bright -= amt * 0.65
          break
        case 'glitch':
          glitch = Math.max(glitch, amt)
          glitchBands = Math.max(glitchBands, amt)
          glitchRGB = Math.max(glitchRGB, amt)
          glitchNoise = Math.max(glitchNoise, amt * 0.9)
          break
        case 'bloom':
          hal = Math.max(hal, amt * 1.4)
          halR = Math.max(halR, 0.85)
          bright += amt * 0.85
          break
      }
    }
  }

  const srcAsp = f.vw / Math.max(1, f.vh)
  const outAsp = f.w / Math.max(1, f.h)
  const aspectFit: [number, number] =
    Math.abs(srcAsp - outAsp) < 0.005
      ? [1, 1]
      : srcAsp > outAsp
        ? [1, outAsp / srcAsp]
        : [srcAsp / outAsp, 1]

  return {
    uRes: [f.w, f.h],
    uSrcTexel: [1 / f.vw, 1 / f.vh],
    uScale: Math.max(1, Math.min(f.vw, f.vh) / Math.min(f.w, f.h)),
    uTime: f.now % 1000,
    uSplit: f.split,
    uAspectFit: aspectFit,
    uTransformScale: tl?.scale ?? 1,
    uTransformRot: ((tl?.rotation ?? 0) * Math.PI) / 180,
    uClipOpacity: tl?.opacity ?? 1,
    uBright: bright,
    uContrast: contrast,
    uSat: sat,
    uTemp: v.temp,
    uSharp: v.sharp,
    uCA: ca,
    uBleed: g('aberration', 'bleed'),
    uRadialCA: g('aberration', 'radialCA'),
    uJitter: jitter,
    uBands: g('tape', 'bands'),
    uSnow: g('tape', 'snow'),
    uHead: g('tape', 'head'),
    uTapeStatic: g('tape', 'tapeStatic'),
    uScan: scan,
    uLines: v.lines,
    uCurve: g('crt', 'curve'),
    uMask: g('crt', 'mask'),
    uBarrelDist: g('crt', 'barrelDist'),
    uHal: hal,
    uHalR: halR,
    uGrain: g('grain', 'grain'),
    uCGrain: g('grain', 'cgrain'),
    uFlick: g('grain', 'flick'),
    uVig: vig,
    uBlock: g('degradation', 'block'),
    uPoster: g('degradation', 'poster'),
    uDropout: g('degradation', 'dropout'),
    uTear: tear,
    uFreeze: g('degradation', 'freeze'),
    uAscii: g('ascii', 'ascii'),
    uAsciiSize: g('ascii', 'asciiSize'),
    uAsciiShape: g('ascii', 'asciiShape'),
    uAsciiPattern: g('ascii', 'asciiPattern'),
    uAsciiColor: g('ascii', 'asciiColor'),
    uAsciiMix: g('ascii', 'asciiMix'),
    uDither: g('ascii', 'dither'),
    uGlitch: glitch,
    uGlitchBands: glitchBands,
    uGlitchRGB: glitchRGB,
    uGlitchRepeat: g('glitch', 'glitchRepeat'),
    uGlitchNoise: glitchNoise,
    uPsy: g('psychedelic', 'psy'),
    uPsyWave: g('psychedelic', 'psyWave'),
    uPsyZoom: g('psychedelic', 'psyZoom'),
    uPsyPrism: g('psychedelic', 'psyPrism'),
    uPsyCycle: g('psychedelic', 'psyCycle'),
    uFisheye: g('optics', 'fisheye'),
    uKaleid: g('optics', 'kaleid'),
    uMirrorMode: g('optics', 'mirrorMode'),
    uDuoMix: g('thermal', 'duoMix'),
    uDuoMode: g('thermal', 'duoMode'),
    uPixelate: g('stylize', 'pixelate'),
    uEdgeGlow: g('stylize', 'edgeGlow'),
    uSolarize: g('stylize', 'solarize'),
    uInvert: g('stylize', 'invert'),
    uDitherMix: g('dither', 'ditherMix'),
    uDitherMode: g('dither', 'ditherMode'),
    uDitherPalette: g('dither', 'ditherPalette'),
    uDitherScale: g('dither', 'ditherScale'),
    uDitherDepth: g('dither', 'ditherDepth'),
    uLutEnabled: en.lut ? 1 : 0,
    uLutMix: g('lut', 'lutMix'),
    uLutSize: v.lutSize || 32,
    uOsdOn: f.osdOn ? 1 : 0,
  }
}
