import { defaultSettings, type EffectId, type OsdSettings, type ExportSettings, type Settings } from './params'

export interface Preset {
  id: string
  label: string
  note: string
  on: EffectId[]
  v: Record<string, number>
  osd?: Partial<OsdSettings>
  exp?: Partial<ExportSettings>
}

export const PRESETS: Preset[] = [
  { id: 'clean', label: 'Clean / Raw', note: 'No processing', on: [], v: {}, exp: { res: 'source', bitrateIdx: 8, fps: 30 } },
  {
    id: 'vhs94',
    label: '1994 VHS Tape',
    note: 'Bleed, tracking, snow',
    on: ['aberration', 'tape', 'crt', 'halation', 'grain'],
    v: {
      ca: 0.45, bleed: 0.8,
      jitter: 0.5, bands: 0.45, snow: 0.35, head: 0.7,
      scan: 0.2, lines: 240, curve: 0, mask: 0,
      hal: 0.35, halr: 0.5,
      grain: 0.45, cgrain: 0.4, flick: 0.05, vig: 0.25,
      bright: 0, contrast: 1.05, sat: 0.85, temp: 0.15, sharp: -0.35,
    },
    osd: { on: true, mode: 'auto', showMode: true, showBattery: false, showDate: true, showTime: true, color: 'white' },
    exp: { res: '480', bitrateIdx: 4, fps: 30 },
  },
  {
    id: 'hi8',
    label: 'Hi8 Camcorder',
    note: 'Soft, warm, REC overlay',
    on: ['aberration', 'tape', 'halation', 'grain'],
    v: {
      ca: 0.3, bleed: 0.5,
      jitter: 0.25, bands: 0.15, snow: 0.15, head: 0.4,
      hal: 0.4, halr: 0.55,
      grain: 0.3, cgrain: 0.25, flick: 0, vig: 0.3,
      bright: 0.01, contrast: 1.05, sat: 1.1, temp: 0.1, sharp: -0.15,
    },
    osd: { on: true, mode: 'rec', showMode: true, showBattery: true, battery: 2, showDate: true, showTime: true, color: 'white' },
    exp: { res: '480', bitrateIdx: 5, fps: 30 },
  },
  {
    id: 'minidv',
    label: 'MiniDV',
    note: 'Crisp, light chroma noise',
    on: ['aberration', 'halation', 'grain'],
    v: {
      ca: 0.1, bleed: 0.15,
      hal: 0.15, halr: 0.35,
      grain: 0.12, cgrain: 0.2, flick: 0, vig: 0.15,
      bright: 0, contrast: 1.1, sat: 1.05, temp: 0.03, sharp: 0.2,
    },
    osd: { on: true, mode: 'auto', showMode: true, showBattery: true, battery: 3, showDate: true, showTime: true, color: 'white' },
    exp: { res: '480', bitrateIdx: 6, fps: 30 },
  },
  {
    id: 'crt',
    label: 'CRT Trinitron',
    note: 'Curved glass, phosphor mask',
    on: ['aberration', 'crt', 'halation', 'grain'],
    v: {
      ca: 0.25, bleed: 0.2,
      scan: 0.45, lines: 360, curve: 0.4, mask: 0.5,
      hal: 0.6, halr: 0.5,
      grain: 0.1, cgrain: 0.05, flick: 0.03, vig: 0.45,
      bright: 0.02, contrast: 1.1, sat: 1.15, temp: 0, sharp: 0,
    },
    osd: { on: false },
    exp: { res: '480', bitrateIdx: 7, fps: 30 },
  },
  {
    id: 'super8',
    label: 'Super 8 Film',
    note: 'Heavy grain, warm, flicker',
    on: ['aberration', 'tape', 'halation', 'grain'],
    v: {
      ca: 0.15, bleed: 0.3,
      jitter: 0.15, bands: 0, snow: 0, head: 0,
      hal: 0.7, halr: 0.7,
      grain: 0.75, cgrain: 0.3, flick: 0.5, vig: 0.55,
      bright: 0.02, contrast: 1.15, sat: 0.8, temp: 0.55, sharp: -0.3,
    },
    osd: { on: false },
    exp: { res: '480', bitrateIdx: 6, fps: 24 },
  },
  {
    id: 'webcam05',
    label: 'Low-Res 2005 Webcam',
    note: '240p, 300 kbps, cold cast',
    on: ['aberration', 'halation', 'grain'],
    v: {
      ca: 0.1, bleed: 0.35,
      hal: 0.25, halr: 0.4,
      grain: 0.35, cgrain: 0.5, flick: 0, vig: 0.1,
      bright: 0.05, contrast: 0.95, sat: 0.9, temp: -0.25, sharp: -0.4,
    },
    osd: { on: false },
    exp: { res: '240', bitrateIdx: 1, fps: 15 },
  },
  {
    id: 'vhs80',
    label: '1987 Rental VHS',
    note: 'Soft, noisy, heavy tracking',
    on: ['aberration', 'tape', 'crt', 'grain'],
    v: { ca: 0.65, bleed: 0.95, jitter: 0.72, bands: 0.68, snow: 0.58, head: 0.82, scan: 0.12, lines: 240, curve: 0.08, mask: 0, grain: 0.62, cgrain: 0.55, flick: 0.12, vig: 0.34, bright: -0.03, contrast: 0.9, sat: 0.72, temp: 0.08, sharp: -0.55 },
    osd: { on: true, mode: 'auto', showMode: true, showDate: true, showTime: true, color: 'amber' },
    exp: { res: '360', bitrateIdx: 3, fps: 30 },
  },
  {
    id: 'nightvision',
    label: 'Night Vision Camcorder',
    note: 'Green cast, bloom, low light noise',
    on: ['aberration', 'tape', 'halation', 'grain'],
    v: { ca: 0.28, bleed: 0.45, jitter: 0.2, bands: 0.08, snow: 0.42, head: 0.2, hal: 0.72, halr: 0.82, grain: 0.58, cgrain: 0.18, flick: 0.08, vig: 0.48, bright: 0.06, contrast: 1.08, sat: 0.72, temp: -0.12, sharp: -0.25 },
    osd: { on: true, mode: 'rec', showMode: true, showBattery: true, battery: 1, showDate: false, showTime: true, color: 'green' },
    exp: { res: '480', bitrateIdx: 4, fps: 30 },
  },
  {
    id: 'pal60',
    label: 'PAL Broadcast 1999',
    note: 'Clean interlace-era color and scanlines',
    on: ['aberration', 'crt', 'halation', 'grain'],
    v: { ca: 0.16, bleed: 0.3, scan: 0.3, lines: 288, curve: 0.18, mask: 0.2, hal: 0.28, halr: 0.4, grain: 0.16, cgrain: 0.12, flick: 0.02, vig: 0.2, bright: 0.01, contrast: 1.08, sat: 1.12, temp: 0.04, sharp: -0.08 },
    osd: { on: true, mode: 'auto', showMode: true, showDate: false, showTime: false, color: 'white' },
    exp: { res: '480', bitrateIdx: 6, fps: 30 },
  },
  {
    id: 'polaroid',
    label: 'Instant Film Scan',
    note: 'Warm bloom, faded color, soft edges',
    on: ['aberration', 'halation', 'grain'],
    v: { ca: 0.08, bleed: 0.18, hal: 0.62, halr: 0.72, grain: 0.48, cgrain: 0.2, flick: 0.16, vig: 0.5, bright: 0.04, contrast: 0.92, sat: 0.78, temp: 0.48, sharp: -0.48 },
    osd: { on: false },
    exp: { res: '480', bitrateIdx: 5, fps: 24 },
  },
  {
    id: 'pirated-vcd',
    label: 'Pirated VCD Rip',
    note: 'Macroblocks, posterized color, tearing',
    on: ['aberration', 'degradation', 'grain'],
    v: { ca: 0.18, bleed: 0.44, block: 0.9, poster: 0.42, dropout: 0.28, tear: 0.46, freeze: 0.25, grain: 0.28, cgrain: 0.42, flick: 0.04, vig: 0.1, bright: -0.02, contrast: 0.92, sat: 0.86, temp: -0.08, sharp: -0.55 },
    osd: { on: false },
    exp: { res: '360', bitrateIdx: 1, fps: 24 },
  },
  {
    id: 'broken-dv',
    label: 'Broken DV Transfer',
    note: 'Dropped pixels, frozen bands, chroma noise',
    on: ['aberration', 'degradation', 'grain'],
    v: { ca: 0.4, bleed: 0.32, block: 0.5, poster: 0.16, dropout: 0.72, tear: 0.28, freeze: 0.72, grain: 0.38, cgrain: 0.6, flick: 0.1, vig: 0.18, bright: 0, contrast: 1.02, sat: 0.9, temp: -0.04, sharp: -0.28 },
    osd: { on: true, mode: 'auto', showMode: true, showDate: false, showTime: true, color: 'green' },
    exp: { res: '480', bitrateIdx: 3, fps: 30 },
  },
  {
    id: 'datamosh-lite',
    label: 'Datamosh Lite',
    note: 'Soft blocks, crushed tones, signal tears',
    on: ['degradation', 'halation'],
    v: { block: 0.66, poster: 0.22, dropout: 0.12, tear: 0.82, freeze: 0.58, hal: 0.18, halr: 0.35, bright: -0.03, contrast: 1.12, sat: 1.12, temp: 0, sharp: -0.18 },
    osd: { on: false },
    exp: { res: '480', bitrateIdx: 4, fps: 30 },
  },
  {
    id: 'ascii-terminal',
    label: 'ASCII Terminal',
    note: 'Live character render with red phosphor tint',
    on: ['ascii', 'crt', 'grain'],
    v: { ascii: 0.92, asciiSize: 5, asciiShape: 1, asciiPattern: 0.5, asciiColor: 0.18, asciiMix: 1, dither: 0.35, scan: 0.2, lines: 240, curve: 0.08, mask: 0, grain: 0.18, cgrain: 0.05, flick: 0.12, vig: 0.38, bright: 0.02, contrast: 1.12, sat: 0.2, temp: -0.1, sharp: 0.1 },
    osd: { on: false },
    exp: { res: '480', bitrateIdx: 4, fps: 30 },
  },
  {
    id: 'ascii-dots',
    label: 'ASCII Dot Matrix',
    note: 'Round dot pattern with red display glow',
    on: ['ascii', 'crt', 'halation'],
    v: { ascii: 0.95, asciiSize: 7, asciiShape: 0, asciiPattern: 0.18, asciiColor: 0.05, asciiMix: 1, dither: 0.15, scan: 0.12, lines: 180, curve: 0.04, mask: 0.18, hal: 0.45, halr: 0.55, bright: 0.01, contrast: 1.16, sat: 0.12, temp: -0.1, sharp: 0.05 },
    osd: { on: false },
    exp: { res: '480', bitrateIdx: 4, fps: 30 },
  },
  {
    id: 'early-iphone',
    label: 'Early Smartphone 2008',
    note: 'Tiny sensor, crushed shadows, digital smear',
    on: ['aberration', 'degradation', 'grain'],
    v: { ca: 0.16, bleed: 0.2, block: 0.18, poster: 0.12, dropout: 0.06, tear: 0.02, freeze: 0, grain: 0.24, cgrain: 0.18, flick: 0.02, vig: 0.1, bright: 0.03, contrast: 1.16, sat: 0.78, temp: -0.18, sharp: -0.55 },
    osd: { on: false },
    exp: { res: '360', bitrateIdx: 2, fps: 30 },
  },
  {
    id: 'iphone4',
    label: 'iPhone 4 Video',
    note: 'Cool daylight, clipped highlights, clean digital grain',
    on: ['aberration', 'halation', 'grain'],
    v: { ca: 0.09, bleed: 0.12, hal: 0.14, halr: 0.32, grain: 0.14, cgrain: 0.14, flick: 0.01, vig: 0.08, bright: 0.02, contrast: 1.12, sat: 0.92, temp: -0.08, sharp: 0.08 },
    osd: { on: false },
    exp: { res: '480', bitrateIdx: 5, fps: 30 },
  },
  {
    id: 'vintage-dslr',
    label: 'First-Gen DSLR Video',
    note: 'Shallow contrast, moiré-prone detail, warm grade',
    on: ['aberration', 'crt', 'grain'],
    v: { ca: 0.12, bleed: 0.08, scan: 0.08, lines: 420, curve: 0, mask: 0, grain: 0.22, cgrain: 0.1, flick: 0.01, vig: 0.2, bright: 0.02, contrast: 1.05, sat: 1.08, temp: 0.2, sharp: 0.12 },
    osd: { on: false },
    exp: { res: '480', bitrateIdx: 6, fps: 24 },
  },
  {
    id: 'security-cam',
    label: 'Security Camera 2003',
    note: 'Monochrome noise, low light and interlaced scan',
    on: ['crt', 'tape', 'degradation', 'grain'],
    v: { scan: 0.38, lines: 240, curve: 0.06, mask: 0, jitter: 0.12, bands: 0.08, snow: 0.5, head: 0, block: 0.3, poster: 0.5, dropout: 0.22, tear: 0.08, freeze: 0.2, grain: 0.62, cgrain: 0, flick: 0.18, vig: 0.5, bright: 0.03, contrast: 1.18, sat: 0.05, temp: -0.2, sharp: -0.2 },
    osd: { on: true, mode: 'auto', showMode: false, showDate: true, showTime: true, color: 'green', size: 1 },
    exp: { res: '360', bitrateIdx: 2, fps: 15 },
  },
  {
    id: 'compact-camera',
    label: '2004 Compact Camera',
    note: 'Flashy point-and-shoot color and soft detail',
    on: ['aberration', 'halation', 'grain'],
    v: { ca: 0.14, bleed: 0.2, hal: 0.34, halr: 0.55, grain: 0.28, cgrain: 0.2, flick: 0.03, vig: 0.18, bright: 0.04, contrast: 1.08, sat: 1.18, temp: 0.12, sharp: -0.42 },
    osd: { on: false },
    exp: { res: '480', bitrateIdx: 4, fps: 30 },
  },
]

export function applyPreset(prev: Settings, p: Preset): Settings {
  const base = defaultSettings()
  const enabled = { ...base.enabled }
  for (const id of p.on) enabled[id] = true
  return {
    enabled,
    v: { ...base.v, ...p.v },
    // keep the user's custom OSD text / date / time; reset visibility toggles
    osd: { ...base.osd, date: prev.osd.date, time: prev.osd.time, label: prev.osd.label, ...(p.osd ?? {}) },
    // keep user's filename and container choice
    exp: { ...base.exp, name: prev.exp.name, format: prev.exp.format, ...(p.exp ?? {}) },
  }
}
