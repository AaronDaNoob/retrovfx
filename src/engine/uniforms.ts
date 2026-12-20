import type { Settings } from './params'
import type { Uniforms } from './renderer'

export interface FrameInfo {
  w: number
  h: number
  vw: number
  vh: number
  now: number
  osdOn: boolean
  split: number // 0 = off
}

/** Map settings + frame info to shader uniforms. Disabled effect groups are zeroed. */
export function buildUniforms(st: Settings, f: FrameInfo): Uniforms {
  const en = st.enabled
  const v = st.v
  const g = (id: keyof typeof en, k: string) => (en[id] ? v[k] : 0)
  return {
    uRes: [f.w, f.h],
    uSrcTexel: [1 / f.vw, 1 / f.vh],
    uScale: Math.max(1, Math.min(f.vw, f.vh) / Math.min(f.w, f.h)),
    uTime: f.now % 1000,
    uSplit: f.split,
    uBright: v.bright, uContrast: v.contrast, uSat: v.sat, uTemp: v.temp, uSharp: v.sharp,
     uCA: g('aberration', 'ca'), uBleed: g('aberration', 'bleed'), uRadialCA: g('aberration', 'radialCA'),
     uJitter: g('tape', 'jitter'), uBands: g('tape', 'bands'), uSnow: g('tape', 'snow'), uHead: g('tape', 'head'), uTapeStatic: g('tape', 'tapeStatic'),
     uScan: g('crt', 'scan'), uLines: v.lines, uCurve: g('crt', 'curve'), uMask: g('crt', 'mask'), uBarrelDist: g('crt', 'barrelDist'),
     uHal: g('halation', 'hal'), uHalR: v.halr,
     uGrain: g('grain', 'grain'), uCGrain: g('grain', 'cgrain'), uFlick: g('grain', 'flick'), uVig: g('grain', 'vig'),
     uBlock: g('degradation', 'block'), uPoster: g('degradation', 'poster'), uDropout: g('degradation', 'dropout'), uTear: g('degradation', 'tear'), uFreeze: g('degradation', 'freeze'),
     uAscii: g('ascii', 'ascii'), uAsciiSize: g('ascii', 'asciiSize'), uAsciiShape: g('ascii', 'asciiShape'), uAsciiPattern: g('ascii', 'asciiPattern'), uAsciiColor: g('ascii', 'asciiColor'), uAsciiMix: g('ascii', 'asciiMix'), uDither: g('ascii', 'dither'),
     uGlitch: g('glitch', 'glitch'), uGlitchBands: g('glitch', 'glitchBands'), uGlitchRGB: g('glitch', 'glitchRGB'), uGlitchRepeat: g('glitch', 'glitchRepeat'), uGlitchNoise: g('glitch', 'glitchNoise'),
     uPsy: g('psychedelic', 'psy'), uPsyWave: g('psychedelic', 'psyWave'), uPsyZoom: g('psychedelic', 'psyZoom'), uPsyPrism: g('psychedelic', 'psyPrism'), uPsyCycle: g('psychedelic', 'psyCycle'),
     uLutEnabled: en.lut ? 1 : 0, uLutMix: g('lut', 'lutMix'),
     uOsdOn: f.osdOn ? 1 : 0,
  }
}
