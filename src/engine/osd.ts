import type { OsdSettings } from './params.ts'
import { TEXT_COLORS, TEXT_FONTS, type TextColorId, type TextFontId, type TextStyleId } from './timelineEngine.ts'
import { loadTitleFont, titleFontWeight } from './titles.ts'

// 5x7 bitmap font, one string per glyph (7 rows of 5 columns).
const RAW: Record<string, string> = {
  A: '01110 10001 10001 11111 10001 10001 10001',
  B: '11110 10001 10001 11110 10001 10001 11110',
  C: '01110 10001 10000 10000 10000 10001 01110',
  D: '11110 10001 10001 10001 10001 10001 11110',
  E: '11111 10000 10000 11110 10000 10000 11111',
  F: '11111 10000 10000 11110 10000 10000 10000',
  G: '01110 10001 10000 10111 10001 10001 01111',
  H: '10001 10001 10001 11111 10001 10001 10001',
  I: '01110 00100 00100 00100 00100 00100 01110',
  J: '00111 00010 00010 00010 00010 10010 01100',
  K: '10001 10010 10100 11000 10100 10010 10001',
  L: '10000 10000 10000 10000 10000 10000 11111',
  M: '10001 11011 10101 10101 10001 10001 10001',
  N: '10001 11001 10101 10011 10001 10001 10001',
  O: '01110 10001 10001 10001 10001 10001 01110',
  P: '11110 10001 10001 11110 10000 10000 10000',
  Q: '01110 10001 10001 10001 10101 10010 01101',
  R: '11110 10001 10001 11110 10100 10010 10001',
  S: '01111 10000 10000 01110 00001 00001 11110',
  T: '11111 00100 00100 00100 00100 00100 00100',
  U: '10001 10001 10001 10001 10001 10001 01110',
  V: '10001 10001 10001 10001 10001 01010 00100',
  W: '10001 10001 10001 10101 10101 11011 10001',
  X: '10001 10001 01010 00100 01010 10001 10001',
  Y: '10001 10001 01010 00100 00100 00100 00100',
  Z: '11111 00001 00010 00100 01000 10000 11111',
  '0': '01110 10001 10011 10101 11001 10001 01110',
  '1': '00100 01100 00100 00100 00100 00100 01110',
  '2': '01110 10001 00001 00010 00100 01000 11111',
  '3': '11110 00001 00001 01110 00001 00001 11110',
  '4': '00010 00110 01010 10010 11111 00010 00010',
  '5': '11111 10000 11110 00001 00001 10001 01110',
  '6': '00110 01000 10000 11110 10001 10001 01110',
  '7': '11111 00001 00010 00100 01000 01000 01000',
  '8': '01110 10001 10001 01110 10001 10001 01110',
  '9': '01110 10001 10001 01111 00001 00010 01100',
  ':': '00000 00100 00100 00000 00100 00100 00000',
  '/': '00001 00001 00010 00100 01000 10000 10000',
  '-': '00000 00000 00000 11111 00000 00000 00000',
  '.': '00000 00000 00000 00000 00000 01100 01100',
  ',': '00000 00000 00000 00000 00110 00100 01000',
  '!': '00100 00100 00100 00100 00100 00000 00100',
  '?': '01110 10001 00010 00100 00100 00000 00100',
  '+': '00000 00100 00100 11111 00100 00100 00000',
  '_': '00000 00000 00000 00000 00000 00000 11111',
  ' ': '00000 00000 00000 00000 00000 00000 00000',
  '>': '10000 11000 11100 11110 11100 11000 10000', // play
  '=': '11011 11011 11011 11011 11011 11011 11011', // pause
  '*': '00000 01110 11111 11111 11111 01110 00000', // rec dot
}

const GLYPHS: Record<string, number[][]> = {}
for (const k in RAW) GLYPHS[k] = RAW[k].split(' ').map((row) => row.split('').map(Number))

const COLORS: Record<TextColorId, string> = Object.fromEntries(
  TEXT_COLORS.map((c) => [c.id, c.hex]),
) as Record<TextColorId, string>
const FONT_MAP: Record<TextFontId, string> = Object.fromEntries(
  TEXT_FONTS.map((f) => [f.id, f.family]),
) as Record<TextFontId, string>
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']

export interface OsdState {
  currentTime: number // seconds
  playing: boolean
  now: number // seconds, wall clock, for blinking
}

export class OsdPainter {
  readonly canvas = document.createElement('canvas')
  /** Where each title was last painted, in canvas pixels, for dragging on the preview. */
  titleBoxes: { id: string; cx: number; cy: number; w: number; h: number }[] = []
  private ctx = this.canvas.getContext('2d')!

  /** virtual resolution: short side is always 240 so the font looks the same at any export size */
  size(aspect: number): { w: number; h: number } {
    return aspect >= 1 ? { w: Math.round(240 * aspect), h: 240 } : { w: 240, h: Math.round(240 / aspect) }
  }

  resize(aspect: number) {
    const { w, h } = this.size(aspect)
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w
      this.canvas.height = h
    }
  }

  private text(s: string, x: number, y: number, px: number, color: string, shadow = true) {
    const ctx = this.ctx
    let cx = x
    for (const ch of s.toUpperCase()) {
      const g = GLYPHS[ch] ?? GLYPHS[' ']
      for (let pass = shadow ? 0 : 1; pass < 2; pass++) {
        ctx.fillStyle = pass === 0 ? '#000' : color
        const off = pass === 0 ? px : 0
        for (let r = 0; r < 7; r++)
          for (let c = 0; c < 5; c++) if (g[r][c]) ctx.fillRect(cx + c * px + off, y + r * px + off, px, px)
      }
      cx += 6 * px
    }
    return cx
  }

  private width(s: string, px: number) {
    return s.length * 6 * px - px
  }

  private battery(x: number, y: number, px: number, level: number, color: string, blinkOff: boolean) {
    const ctx = this.ctx
    for (const pass of [0, 1]) {
      const col = pass === 0 ? '#000' : color
      const o = pass === 0 ? 1 : 0
      const r = (rx: number, ry: number, rw: number, rh: number) => {
        ctx.fillStyle = col
        ctx.fillRect(x + (rx + o) * px, y + (ry + o) * px, rw * px, rh * px)
      }
      // body outline 15x7, nub 1x3
      r(0, 0, 15, 1)
      r(0, 6, 15, 1)
      r(0, 0, 1, 7)
      r(14, 0, 1, 7)
      r(15, 2, 1, 3)
      if (pass === 1 && !blinkOff) for (let i = 0; i < level; i++) r(2 + i * 4, 2, 3, 3)
    }
  }

  private richText(
    s: string,
    cx: number,
    cy: number,
    fontId: TextFontId,
    size: 1 | 2 | 3,
    color: string,
    style: TextStyleId,
    maxW: number,
  ) {
    const ctx = this.ctx
    // catalog fonts are added after FONT_MAP is built, so fall back to the family name
    const family = FONT_MAP[fontId] ?? `"${fontId}", sans-serif`
    const px = fontId === 'arcade' ? (size === 1 ? 8 : size === 2 ? 11 : 15) : size === 1 ? 12 : size === 2 ? 18 : 26
    ctx.save()
    void loadTitleFont(fontId)
    // added fonts ship one weight; asking for bold would smear them
    ctx.font = `${titleFontWeight(fontId) ?? 700} ${px}px ${family}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const text = s
    const measured = Math.min(maxW - 12, Math.max(20, ctx.measureText(text).width))

    if (style === 'box') {
      ctx.fillStyle = 'rgba(11, 13, 12, 0.82)'
      const padX = 8
      const padY = 4
      ctx.fillRect(Math.round(cx - measured / 2 - padX), Math.round(cy - px / 2 - padY), Math.round(measured + padX * 2), Math.round(px + padY * 2))
      ctx.strokeStyle = color
      ctx.lineWidth = 1
      ctx.strokeRect(Math.round(cx - measured / 2 - padX) + 0.5, Math.round(cy - px / 2 - padY) + 0.5, Math.round(measured + padX * 2) - 1, Math.round(px + padY * 2) - 1)
    } else if (style === 'glow') {
      ctx.shadowColor = color
      ctx.shadowBlur = Math.max(4, px * 0.45)
    } else if (style === 'outline') {
      ctx.lineJoin = 'round'
      ctx.lineWidth = Math.max(2, Math.round(px * 0.18))
      ctx.strokeStyle = '#090a0a'
      ctx.strokeText(text, cx, cy, maxW - 16)
    } else {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.9)'
      const off = Math.max(1, Math.round(px * 0.1))
      ctx.fillText(text, cx + off, cy + off, maxW - 16)
    }

    ctx.fillStyle = color
    ctx.fillText(text, cx, cy, maxW - 16)
    ctx.restore()
    return { cx, cy, w: measured, h: px }
  }

  /** Paints the overlay. Returns false when nothing is drawn. */
  paint(
    o: OsdSettings,
    st: OsdState,
    clips?: {
      id?: string
      textX?: number
      textY?: number
      start: number
      duration: number
      type: string
      content?: string
      name: string
      textColor?: TextColorId
      textSize?: 1 | 2 | 3
      textPosition?: 'top' | 'center' | 'bottom'
      textFont?: TextFontId
      textStyle?: TextStyleId
    }[],
  ): boolean {
    const ctx = this.ctx
    const W = this.canvas.width
    const H = this.canvas.height
    ctx.clearRect(0, 0, W, H)
    this.titleBoxes = []
    let drawn = false

    if (o.on) {
      const px = o.size
      const m = Math.round(Math.min(W, H) * 0.055)
      const lineH = 9 * px
      const color = COLORS[o.color]
      const blink = Math.floor(st.now * 1.2) % 2 === 0

      // ---- top-left: mode + label
      let y = m
      if (o.showMode) {
        let mode = o.mode
        if (mode === 'auto') mode = st.playing ? 'play' : 'pause'
        if (mode === 'rec') {
          if (blink) this.text('*', m, y, px, '#ff2a2a')
          this.text(' REC', m, y, px, color)
          // keep dot position stable when blinking
        } else if (mode === 'play') this.text('PLAY >', m, y, px, color)
        else if (mode === 'pause') this.text('PAUSE =', m, y, px, color)
        else this.text('STOP', m, y, px, color)
        y += lineH
      }
      if (o.label.trim()) this.text(o.label.trim().slice(0, 18), m, y, px, color)

      // ---- top-right: battery
      if (o.showBattery) {
        const bw = 16 * px
        this.battery(W - m - bw, m, px, o.battery, color, o.battery === 0 && blink)
      }

      // ---- bottom-left: date + time
      const lines: string[] = []
      if (o.showTime) {
        const [hh, mm, ss] = o.time.split(':').map((n) => parseInt(n, 10) || 0)
        let total = hh * 3600 + mm * 60 + ss + (o.runClock ? Math.floor(st.currentTime) : 0)
        total = ((total % 86400) + 86400) % 86400
        const h24 = Math.floor(total / 3600)
        const h12 = h24 % 12 === 0 ? 12 : h24 % 12
        const p2 = (n: number) => String(n).padStart(2, '0')
        lines.push(`${p2(h12)}:${p2(Math.floor((total % 3600) / 60))}:${p2(total % 60)} ${h24 < 12 ? 'AM' : 'PM'}`)
      }
      if (o.showDate) {
        const [yy, mo, dd] = o.date.split('-').map((n) => parseInt(n, 10))
        const p2 = (n: number) => String(n || 0).padStart(2, '0')
        if (o.dateFmt === 'mon') lines.unshift(`${MONTHS[(mo || 1) - 1] ?? 'JAN'} ${p2(dd)} ${yy || 1999}`)
        else if (o.dateFmt === 'us') lines.unshift(`${p2(mo)}/${p2(dd)}/${yy || 1999}`)
        else lines.unshift(`${yy || 1999}.${p2(mo)}.${p2(dd)}`)
      }
      let by = H - m - (lines.length * lineH - 2 * px)
      for (const l of lines) {
        this.text(l, m, by, px, color)
        by += lineH
      }

      // ---- bottom-right: tape counter
      if (o.showCounter) {
        const t = Math.floor(st.currentTime)
        const p2 = (n: number) => String(n).padStart(2, '0')
        const s = `${Math.floor(t / 3600)}:${p2(Math.floor((t % 3600) / 60))}:${p2(t % 60)}`
        this.text(s, W - m - this.width(s, px), H - m - 7 * px, px, color)
      }
      drawn = true
    }

    if (clips && clips.length > 0) {
      const activeTextClips = clips.filter((c) => c.type === 'text' && st.currentTime >= c.start && st.currentTime <= c.start + c.duration)
      if (activeTextClips.length > 0) {
        drawn = true
        activeTextClips.forEach((clip, idx) => {
          const txt = clip.content || clip.name
          const sz = clip.textSize ?? 2
          const col = (clip.textColor && COLORS[clip.textColor]) || COLORS.white
          const fontId = clip.textFont ?? 'bitmap'
          const styleId = clip.textStyle ?? 'shadow'
          const baseY =
            clip.textPosition === 'top'
              ? Math.round(H * 0.16)
              : clip.textPosition === 'bottom'
                ? Math.round(H * 0.78)
                : Math.round(H * 0.48)

          const id = clip.id ?? ''
          if (fontId === 'bitmap') {
            const ty = clip.textY !== undefined ? Math.round(clip.textY * H - 3.5 * sz) : Math.min(H - 12 * sz, baseY + idx * 12 * sz)
            const tw = this.width(txt, sz)
            const tx = Math.round((clip.textX ?? 0.5) * W - tw / 2)
            this.titleBoxes.push({ id, cx: tx + tw / 2, cy: ty + 3.5 * sz, w: tw, h: 7 * sz })
            if (styleId === 'box') {
              ctx.fillStyle = 'rgba(11, 13, 12, 0.82)'
              ctx.fillRect(tx - 4 * sz, ty - 2 * sz, tw + 8 * sz, 11 * sz)
            }
            this.text(txt, tx, ty, sz, col, styleId !== 'outline' || true)
          } else {
            const stepY = sz === 1 ? 16 : sz === 2 ? 24 : 32
            const cy = clip.textY !== undefined ? clip.textY * H : Math.min(H - 16, baseY + idx * stepY)
            this.titleBoxes.push({ id, ...this.richText(txt, (clip.textX ?? 0.5) * W, cy, fontId, sz, col, styleId, W) })
          }
        })
      }
    }
    return drawn
  }
}
