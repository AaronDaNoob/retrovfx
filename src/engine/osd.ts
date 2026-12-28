import type { OsdSettings } from './params'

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

const COLORS = { white: '#f2f2f2', amber: '#ffb000', green: '#5dff7a' } as const
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']

export interface OsdState {
  currentTime: number // seconds
  playing: boolean
  now: number // seconds, wall clock, for blinking
}

export class OsdPainter {
  readonly canvas = document.createElement('canvas')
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

  /** Paints the overlay. Returns false when nothing is drawn. */
  paint(
    o: OsdSettings,
    st: OsdState,
    clips?: {
      start: number
      duration: number
      type: string
      content?: string
      name: string
      textColor?: 'white' | 'amber' | 'green'
      textSize?: 1 | 2 | 3
      textPosition?: 'top' | 'center' | 'bottom'
    }[],
  ): boolean {
    const ctx = this.ctx
    const W = this.canvas.width
    const H = this.canvas.height
    ctx.clearRect(0, 0, W, H)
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
          const px = clip.textSize ?? 2
          const col = clip.textColor ? COLORS[clip.textColor] : '#f2f2f2'
          const baseY =
            clip.textPosition === 'top'
              ? Math.round(H * 0.16)
              : clip.textPosition === 'bottom'
                ? Math.round(H * 0.78)
                : Math.round(H * 0.45)
          const ty = Math.min(H - 12 * px, baseY + idx * 12 * px)
          const tw = this.width(txt, px)
          const tx = Math.round((W - tw) / 2)
          this.text(txt, tx, ty, px, col, true)
        })
      }
    }
    return drawn
  }
}
