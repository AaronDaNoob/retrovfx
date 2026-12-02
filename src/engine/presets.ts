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
