import { defaultValues, type EffectId, type Settings } from './params.ts'
import { PRESETS, applyPreset } from './presets.ts'
import type { Renderer, Uniforms } from './renderer.ts'
import { TRANSITION_CODE, type TimelineEvaluation } from './timelineEngine.ts'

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

function mergeFxLayers(st: Settings, tl: TimelineEvaluation | undefined): Settings {
  const layers = tl?.activeEffectClips?.length ? tl.activeEffectClips : tl?.activeEffectClip ? [tl.activeEffectClip] : []
  if (layers.length === 0) return st

  const baseDefs = defaultValues()
  const enabled = { ...st.enabled }
  const v = { ...st.v }
  let osd = { ...st.osd }
  let changed = false

  for (const clip of layers) {
    if (!clip.effectPresetId) continue
    const fxPreset = PRESETS.find((p) => p.id === clip.effectPresetId)
    if (!fxPreset) continue
    changed = true
    const mix = clip.effectMix !== undefined && isFinite(clip.effectMix) ? Math.max(0, Math.min(1, clip.effectMix)) : 1
    if (layers.length === 1 && mix >= 0.999) {
      return applyPreset(st, fxPreset)
    }
    const nextEnabledSet = new Set<EffectId>(fxPreset.on)
    for (const id of nextEnabledSet) {
      enabled[id] = true
    }
    for (const [key, targetVal] of Object.entries(fxPreset.v)) {
      const prevVal = v[key] ?? baseDefs[key] ?? 0
      v[key] = prevVal * (1 - mix) + targetVal * mix
    }
    if (fxPreset.osd) osd = { ...osd, ...fxPreset.osd }
  }

  return changed ? { ...st, enabled, v, osd } : st
}

/** Map settings + frame info to shader uniforms. Disabled effect groups are zeroed. */
export function buildUniforms(st: Settings, f: FrameInfo): Uniforms {
  const tl = f.timeline
  const effective = mergeFxLayers(st, tl)

  const en = effective.enabled
  const v = effective.v
  const g = (id: keyof typeof en, k: string) => (en[id] ? (v[k] ?? 0) : 0)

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

  let transCode = 0
  let transAmt = 0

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
      transCode = TRANSITION_CODE[tl.transitionType] ?? 0
      transAmt = amt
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
    uTransCode: transCode,
    uTransAmt: transAmt,

    uBright: bright,
    uContrast: contrast,
    uSat: sat,
    uTemp: v.temp,
    uSharp: v.sharp,

    uCA: ca,
    uBleed: g('aberration', 'bleed'),
    uRadialCA: g('aberration', 'radialCA'),
    uSoft: g('aberration', 'soft'),
    uChromaLag: g('aberration', 'chromaLag'),
    uSpectralCA: g('aberration', 'spectralCA'),

    uJitter: jitter,
    uBands: g('tape', 'bands'),
    uSnow: g('tape', 'snow'),
    uHead: g('tape', 'head'),
    uTapeStatic: g('tape', 'tapeStatic'),
    uRoll: g('tape', 'roll'),
    uRollFields: g('tape', 'rollFields'),
    uHook: g('tape', 'hook'),
    uEmptyStatic: g('tape', 'emptyStatic'),
    uGhost: g('tape', 'ghost'),
    uHSlip: g('tape', 'hSlip'),
    uDegauss: g('tape', 'degauss'),
    uTapeWear: g('tape', 'tapeWear'),
    uColorLock: g('tape', 'colorLock'),
    uRollShutter: g('tape', 'rollShutter'),

    uScan: scan,
    uLines: v.lines,
    uCurve: g('crt', 'curve'),
    uMask: g('crt', 'mask'),
    uBarrelDist: g('crt', 'barrelDist'),
    uMaskType: g('crt', 'maskType'),
    uDeepScan: g('crt', 'deepScan'),
    uMonoPhos: g('crt', 'monoPhos'),
    uBeamShutter: g('crt', 'beamShutter'),
    uBareRaster: g('crt', 'bareRaster'),
    uTubeBezel: g('crt', 'tubeBezel'),
    uSwitchOn: g('crt', 'switchOn'),

    uHal: hal,
    uHalR: halR,

    uGrain: g('grain', 'grain'),
    uCGrain: g('grain', 'cgrain'),
    uFlick: g('grain', 'flick'),
    uVig: vig,
    uDust: g('grain', 'dust'),
    uScratches: g('grain', 'scratches'),
    uLightLeak: g('grain', 'lightLeak'),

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

    uColorizerMix: g('synth', 'colorizerMix'),
    uColorizerWheel: g('synth', 'colorizerWheel'),
    uColorizerTurns: en.synth ? (v.colorizerTurns ?? 0.85) : 0.85,
    uColorizerLevels: g('synth', 'colorizerLevels'),
    uScanProc: g('synth', 'scanProc'),
    uHalftone: g('synth', 'halftone'),
    uMosaic: g('synth', 'mosaic'),
    uThermalCam: g('synth', 'thermalCam'),
    uThermalNeg: g('synth', 'thermalNeg'),
    uHardThresh: g('synth', 'hardThresh'),
    uStipple: g('synth', 'stipple'),
    uThermalBars: g('synth', 'thermalBars'),
    uTimeSplit: g('synth', 'timeSplit'),
    uEchoAmt: g('synth', 'echoAmt'),
    uStudioDrive: g('synth', 'studioDrive'),

    uWallGrid: en.screen ? Math.max(1, v.wallGrid ?? 1) : 1,
    uWallBezel: g('screen', 'wallBezel'),
    uDofAmt: g('screen', 'dofAmt'),
    uDofFocus: en.screen ? (v.dofFocus ?? 0.5) : 0.5,

    uLutEnabled: en.lut ? 1 : 0,
    uLutMix: g('lut', 'lutMix'),
    uLutSize: v.lutSize || 32,
    uOsdOn: f.osdOn ? 1 : 0,
  }
}
