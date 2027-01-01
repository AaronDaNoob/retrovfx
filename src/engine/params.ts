// Single source of truth for every effect, slider, default and setting shape.

export type EffectId = 'aberration' | 'tape' | 'crt' | 'halation' | 'grain' | 'degradation' | 'ascii' | 'glitch' | 'psychedelic' | 'optics' | 'thermal' | 'dither' | 'stylize' | 'synth' | 'screen' | 'lut'

export interface SliderDef {
  key: string
  label: string
  min: number
  max: number
  step: number
  def: number
}

export type EffectGroup = 'analog' | 'optics' | 'color' | 'stylize'

export interface EffectDef {
  id: EffectId
  label: string
  group: EffectGroup
  sliders: SliderDef[]
}

export const EFFECTS: EffectDef[] = [
  {
    id: 'aberration',
    label: 'Chromatic Aberration / RGB Shift',
    group: 'analog',
    sliders: [
      { key: 'ca', label: 'RGB Shift', min: 0, max: 1, step: 0.01, def: 0.35 },
      { key: 'bleed', label: 'Chroma Bleed', min: 0, max: 1, step: 0.01, def: 0.4 },
      { key: 'radialCA', label: 'Radial Corner CA', min: 0, max: 1, step: 0.01, def: 0.2 },
      { key: 'soft', label: 'Bandwidth Smear', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'chromaLag', label: 'Colour Lag', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'spectralCA', label: 'Spectral Lens CA', min: 0, max: 1, step: 0.01, def: 0 },
    ],
  },
  {
    id: 'tape',
    label: 'VHS Tracking & Tape Noise',
    group: 'analog',
    sliders: [
      { key: 'jitter', label: 'Line Jitter', min: 0, max: 1, step: 0.01, def: 0.35 },
      { key: 'bands', label: 'Tracking Error', min: 0, max: 1, step: 0.01, def: 0.3 },
      { key: 'snow', label: 'Static Snow', min: 0, max: 1, step: 0.01, def: 0.3 },
      { key: 'head', label: 'Head Switching', min: 0, max: 1, step: 0.01, def: 0.5 },
      { key: 'tapeStatic', label: 'Analog Burst Static', min: 0, max: 1, step: 0.01, def: 0.15 },
      { key: 'roll', label: 'Vertical-Hold Roll', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'rollFields', label: 'Interlaced Split Fields', min: 0, max: 1, step: 1, def: 0 },
      { key: 'hook', label: 'Top Hook Bend', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'emptyStatic', label: 'Empty-Channel Static', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'ghost', label: 'RF Ghost Echo', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'hSlip', label: 'Horizontal-Hold Slip', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'degauss', label: 'Degauss Coil Swim', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'tapeWear', label: 'Oxide Tape Wear', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'colorLock', label: 'Colour-Lock Bands', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'rollShutter', label: 'Rolling Shutter Skew', min: 0, max: 1, step: 0.01, def: 0 },
    ],
  },
  {
    id: 'optics',
    label: 'Fisheye, Mirror & Kaleidoscope',
    group: 'optics',
    sliders: [
      { key: 'fisheye', label: 'Fisheye Lens', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'kaleid', label: 'Kaleidoscope Segments', min: 0, max: 12, step: 1, def: 0 },
      { key: 'mirrorMode', label: 'Mirror Mode', min: 0, max: 3, step: 1, def: 0 },
    ],
  },
  {
    id: 'thermal',
    label: 'Thermal, Night Vision & Duotone',
    group: 'color',
    sliders: [
      { key: 'duoMix', label: 'Effect Mix', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'duoMode', label: 'Palette Mode', min: 0, max: 4, step: 1, def: 0 },
    ],
  },
  {
    id: 'dither',
    label: 'Dither / 1-Bit & Ordered Bayer',
    group: 'stylize',
    sliders: [
      { key: 'ditherMix', label: 'Dither Mix', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'ditherMode', label: 'Ordered / Bayer ↔ Atkinson', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'ditherPalette', label: 'Palette', min: 0, max: 3, step: 1, def: 0 },
      { key: 'ditherScale', label: 'Pixel Scale', min: 1, max: 12, step: 1, def: 3 },
      { key: 'ditherDepth', label: 'Depth', min: 0, max: 1, step: 0.01, def: 0.75 },
    ],
  },
  {
    id: 'stylize',
    label: 'Edge Glow, Pixelate & Negative',
    group: 'stylize',
    sliders: [
      { key: 'pixelate', label: '8-Bit Pixelate', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'edgeGlow', label: 'Neon Edge Glow', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'solarize', label: 'Solarize', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'invert', label: 'Film Negative', min: 0, max: 1, step: 0.01, def: 0 },
    ],
  },
  {
    id: 'crt',
    label: 'Scanlines & CRT Curvature',
    group: 'analog',
    sliders: [
      { key: 'scan', label: 'Scanline Opacity', min: 0, max: 1, step: 0.01, def: 0.4 },
      { key: 'lines', label: 'Scanline Density', min: 60, max: 720, step: 10, def: 240 },
      { key: 'curve', label: 'Curvature', min: 0, max: 1, step: 0.01, def: 0.3 },
      { key: 'mask', label: 'Phosphor Mask', min: 0, max: 1, step: 0.01, def: 0.0 },
      { key: 'barrelDist', label: 'Barrel Distortion', min: 0, max: 1, step: 0.01, def: 0.25 },
      { key: 'maskType', label: 'Mask (Stripe / Slot / Grille)', min: 0, max: 2, step: 1, def: 0 },
      { key: 'deepScan', label: 'Gaussian Beam Scan', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'monoPhos', label: 'Mono CRT (Off/Grn/Amb/Wht)', min: 0, max: 3, step: 1, def: 0 },
      { key: 'beamShutter', label: 'Beam Shutter Roll', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'bareRaster', label: 'Bare Raster Floor', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'tubeBezel', label: 'Portable CRT Bezel & Glare', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'switchOn', label: 'Switch-On Power Pulse', min: 0, max: 1, step: 0.01, def: 0 },
    ],
  },
  {
    id: 'halation',
    label: 'Halation & Bloom',
    group: 'optics',
    sliders: [
      { key: 'hal', label: 'Amount', min: 0, max: 1, step: 0.01, def: 0.4 },
      { key: 'halr', label: 'Radius', min: 0.1, max: 1, step: 0.01, def: 0.5 },
    ],
  },
  {
    id: 'grain',
    label: 'Grain, Flicker & Vignette',
    group: 'analog',
    sliders: [
      { key: 'grain', label: 'Luma Grain', min: 0, max: 1, step: 0.01, def: 0.3 },
      { key: 'cgrain', label: 'Chroma Grain', min: 0, max: 1, step: 0.01, def: 0.25 },
      { key: 'flick', label: 'Flicker', min: 0, max: 1, step: 0.01, def: 0.0 },
      { key: 'vig', label: 'Vignette', min: 0, max: 1, step: 0.01, def: 0.3 },
      { key: 'dust', label: 'Dust & Haze', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'scratches', label: 'Print Scratches', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'lightLeak', label: 'Film Light Leak', min: 0, max: 1, step: 0.01, def: 0 },
    ],
  },
  {
    id: 'degradation',
    label: 'Digital Degradation',
    group: 'stylize',
    sliders: [
      { key: 'block', label: 'Macroblocking', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'poster', label: 'Posterization', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'dropout', label: 'Pixel Dropout', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'tear', label: 'Signal Tear', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'freeze', label: 'Frame Freeze', min: 0, max: 1, step: 0.01, def: 0 },
    ],
  },
  {
    id: 'ascii',
    label: 'ASCII / Terminal Render',
    group: 'stylize',
    sliders: [
      { key: 'ascii', label: 'Character Mix', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'asciiSize', label: 'Character Size', min: 2, max: 16, step: 1, def: 5 },
      { key: 'asciiShape', label: 'Shape / Dot ↔ Glyph', min: 0, max: 1, step: 0.01, def: 1 },
      { key: 'asciiPattern', label: 'Pattern / Static ↔ Scan', min: 0, max: 1, step: 0.01, def: 0.5 },
      { key: 'asciiColor', label: 'Color wheel', min: 0, max: 360, step: 1, def: 0 },
      { key: 'asciiMix', label: 'Original ↔ ASCII', min: 0, max: 1, step: 0.01, def: 1 },
      { key: 'dither', label: 'Dither', min: 0, max: 1, step: 0.01, def: 0.3 },
    ],
  },
  {
    id: 'glitch',
    label: 'Glitch / Signal Breakup',
    group: 'stylize',
    sliders: [
      { key: 'glitch', label: 'Glitch Mix', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'glitchBands', label: 'Broken Bands', min: 0, max: 1, step: 0.01, def: 0.3 },
      { key: 'glitchRGB', label: 'RGB Offset', min: 0, max: 1, step: 0.01, def: 0.25 },
      { key: 'glitchRepeat', label: 'Frame Echo', min: 0, max: 1, step: 0.01, def: 0.15 },
      { key: 'glitchNoise', label: 'Digital Noise', min: 0, max: 1, step: 0.01, def: 0.2 },
    ],
  },
  {
    id: 'psychedelic',
    label: 'Psychedelic / Hallucination',
    group: 'optics',
    sliders: [
      { key: 'psy', label: 'Hallucination Mix', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'psyWave', label: 'Wave Distortion', min: 0, max: 1, step: 0.01, def: 0.35 },
      { key: 'psyZoom', label: 'Tunnel Zoom', min: 0, max: 1, step: 0.01, def: 0.25 },
      { key: 'psyPrism', label: 'Prism Split', min: 0, max: 1, step: 0.01, def: 0.3 },
      { key: 'psyCycle', label: 'Hue Cycling', min: 0, max: 1, step: 0.01, def: 0.45 },
    ],
  },
  {
    id: 'synth',
    label: 'Video Synth & Treatments',
    group: 'color',
    sliders: [
      { key: 'colorizerMix', label: 'Colourizer Mix', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'colorizerWheel', label: 'Colourizer Wheel', min: 0, max: 3, step: 1, def: 0 },
      { key: 'colorizerTurns', label: 'Wheel Turns', min: 0.2, max: 2.5, step: 0.05, def: 0.85 },
      { key: 'colorizerLevels', label: 'Comparator Steps', min: 0, max: 12, step: 1, def: 0 },
      { key: 'scanProc', label: 'Scan Processor (Rutt/Etra)', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'halftone', label: 'Tube Halftone', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'mosaic', label: 'Mosaic Columns', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'thermalCam', label: 'FLIR Thermal Camera', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'thermalNeg', label: 'Thermal Invert', min: 0, max: 1, step: 1, def: 0 },
      { key: 'hardThresh', label: 'Hard 1-Bit Threshold', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'stipple', label: 'Stochastic Stipple', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'thermalBars', label: 'Thermal Bars', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'timeSplit', label: 'Time Split Strips', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'echoAmt', label: 'Echo Ghost Taps', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'studioDrive', label: 'Studio Chain Overdrive', min: 0, max: 1, step: 0.01, def: 0 },
    ],
  },
  {
    id: 'screen',
    label: 'Screen Wall & Lens Focus',
    group: 'optics',
    sliders: [
      { key: 'wallGrid', label: 'Picture Wall Grid', min: 1, max: 4, step: 1, def: 1 },
      { key: 'wallBezel', label: 'Wall Screen Bezels', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'dofAmt', label: 'Tilt-Shift Bokeh DOF', min: 0, max: 1, step: 0.01, def: 0 },
      { key: 'dofFocus', label: 'Focus Plane', min: 0, max: 1, step: 0.01, def: 0.5 },
    ],
  },
  {
    id: 'lut',
    label: '3D LUT Color Grading',
    group: 'color',
    sliders: [
      { key: 'lutMix', label: 'LUT Intensity', min: 0, max: 1, step: 0.01, def: 1 },
    ],
  },
]

export const COLOR_SLIDERS: SliderDef[] = [
  { key: 'bright', label: 'Brightness', min: -0.5, max: 0.5, step: 0.01, def: 0 },
  { key: 'contrast', label: 'Contrast', min: 0.5, max: 1.5, step: 0.01, def: 1 },
  { key: 'sat', label: 'Saturation', min: 0, max: 2, step: 0.01, def: 1 },
  { key: 'temp', label: 'Temperature (Cool ↔ Warm)', min: -1, max: 1, step: 0.01, def: 0 },
  { key: 'sharp', label: 'Blur ↔ Sharpen', min: -1, max: 1, step: 0.01, def: 0 },
]

// ---------------------------------------------------------------- OSD
export type OsdMode = 'auto' | 'play' | 'rec' | 'pause' | 'stop'
export type OsdColor = 'white' | 'amber' | 'green'
export type OsdDateFmt = 'mon' | 'us' | 'iso'

export interface OsdSettings {
  on: boolean
  showMode: boolean
  mode: OsdMode
  showBattery: boolean
  battery: number // 0..3
  showDate: boolean
  dateFmt: OsdDateFmt
  date: string // YYYY-MM-DD
  showTime: boolean
  time: string // HH:MM:SS (24h input, shown 12h)
  runClock: boolean
  showCounter: boolean
  label: string
  color: OsdColor
  size: 1 | 2 | 3
}

export const DEFAULT_OSD: OsdSettings = {
  on: false,
  showMode: true,
  mode: 'auto',
  showBattery: true,
  battery: 3,
  showDate: true,
  dateFmt: 'mon',
  date: '1999-07-14',
  showTime: true,
  time: '16:42:07',
  runClock: true,
  showCounter: false,
  label: '',
  color: 'white',
  size: 2,
}

// ---------------------------------------------------------------- export
export type ResOption = 'source' | '480' | '360' | '240' | '144'
export type ExportFormat = 'mp4' | 'webm'

export const BITRATE_STOPS = [150, 300, 500, 800, 1200, 2000, 3000, 5000, 8000] // kbps
export const FPS_OPTIONS = [15, 24, 30, 60] as const

export interface ExportSettings {
  res: ResOption
  bitrateIdx: number
  fps: number
  format: ExportFormat
  name: string
}

export const DEFAULT_EXPORT: ExportSettings = {
  res: 'source',
  bitrateIdx: 8,
  fps: 30,
  format: 'mp4',
  name: 'retrovfx-export',
}

// ---------------------------------------------------------------- settings
export interface Settings {
  enabled: Record<EffectId, boolean>
  v: Record<string, number>
  osd: OsdSettings
  exp: ExportSettings
}

export function defaultValues(): Record<string, number> {
  const v: Record<string, number> = {}
  for (const e of EFFECTS) for (const s of e.sliders) v[s.key] = s.def
  for (const s of COLOR_SLIDERS) v[s.key] = s.def
  return v
}

export function defaultSettings(): Settings {
  return {
    enabled: { aberration: false, tape: false, crt: false, halation: false, grain: false, degradation: false, ascii: false, glitch: false, psychedelic: false, optics: false, thermal: false, dither: false, stylize: false, synth: false, screen: false, lut: false },
    v: defaultValues(),
    osd: { ...DEFAULT_OSD },
    exp: { ...DEFAULT_EXPORT },
  }
}

export const ALL_SLIDERS: SliderDef[] = [...EFFECTS.flatMap((e) => e.sliders), ...COLOR_SLIDERS]
export const SLIDER_BY_KEY: Record<string, SliderDef> = Object.fromEntries(ALL_SLIDERS.map((s) => [s.key, s]))

export function decimals(step: number): number {
  const s = String(step)
  const i = s.indexOf('.')
  return i < 0 ? 0 : s.length - i - 1
}

// Output size for a source size and resolution option. Short side is the
// "p" value so portrait / square clips follow the same ladder. Never upscales.
export function outputSize(srcW: number, srcH: number, res: ResOption): { w: number; h: number } {
  const short = Math.min(srcW, srcH)
  const cap = res === 'source' ? Math.min(short, 1080) : Math.min(short, parseInt(res, 10))
  const k = cap / short
  const even = (n: number) => Math.max(2, Math.round(n / 2) * 2)
  return { w: even(srcW * k), h: even(srcH * k) }
}

export function fmtTime(t: number): string {
  if (!isFinite(t) || t < 0) t = 0
  const m = Math.floor(t / 60)
  const s = Math.floor(t % 60)
  const cs = Math.floor((t * 100) % 100)
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`
}
