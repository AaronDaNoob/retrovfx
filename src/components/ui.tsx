import { useState, type ReactNode } from 'react'
import { decimals, type SliderDef } from '../engine/params'

export function Section({ title, defaultOpen = true, children }: { title: string; defaultOpen?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <section className="border-b border-line">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex h-8 w-full items-center justify-between bg-panel px-3 text-left text-[11px] font-semibold uppercase tracking-[0.08em] text-ink hover:bg-raised"
      >
        <span>{title}</span>
        <span className="tnum w-3 text-center text-dim">{open ? '−' : '+'}</span>
      </button>
      {open && <div className="px-3 pb-3 pt-1">{children}</div>}
    </section>
  )
}

export function Slider({ def, value, onChange, format }: { def: SliderDef; value: number; onChange: (v: number) => void; format?: (v: number) => string }) {
  const dp = decimals(def.step)
  const pct = ((value - def.min) / (def.max - def.min)) * 100
  const changed = Math.abs(value - def.def) > 1e-9
  return (
    <div className="py-1" onDoubleClick={() => onChange(def.def)} title="Double-click to reset">
      <div className="flex h-4 items-baseline justify-between gap-2">
        <span className={'min-w-0 flex-1 truncate whitespace-nowrap text-[11px] ' + (changed ? 'text-ink' : 'text-dim')}>{def.label}</span>
        <span className="tnum w-[72px] shrink-0 text-right text-[11px] text-ink">{format ? format(value) : value.toFixed(dp)}</span>
      </div>
      <input
        type="range"
        className="rng w-full"
        min={def.min}
        max={def.max}
        step={def.step}
        value={value}
        style={{ ['--p' as string]: pct + '%' }}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        aria-label={def.label}
      />
    </div>
  )
}

function hueToHex(hue: number) {
  const h = ((hue % 360) + 360) % 360 / 60
  const x = 1 - Math.abs((h % 2) - 1)
  const rgb = h < 1 ? [1, h, 0] : h < 2 ? [x, 1, 0] : h < 3 ? [0, 1, h - 2] : h < 4 ? [0, x, 1] : h < 5 ? [h - 4, 0, 1] : [1, 0, x]
  return '#' + rgb.map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('')
}

function hexToHue(hex: string) {
  const match = hex.match(/^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i)
  if (!match) return 0
  const rgb = match.slice(1).map((v) => parseInt(v, 16) / 255)
  const [r, g, b] = rgb
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const d = max - min
  if (!d) return 0
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return Math.round(((h * 60) + 360) % 360)
}

export function ColorWheel({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="color-wheel-control">
      <input type="color" value={hueToHex(value)} onChange={(e) => onChange(hexToHue(e.target.value))} aria-label="ASCII color wheel" />
      <span className="tnum color-wheel-value">{Math.round(((value % 360) + 360) % 360)}°</span>
    </div>
  )
}

export function Toggle({ on, onChange, label, bold = false }: { on: boolean; onChange: (v: boolean) => void; label: string; bold?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="flex h-6 w-full items-center gap-2 text-left"
    >
      <span className={'flex h-3 w-3 shrink-0 items-center justify-center border ' + (on ? 'border-amber bg-amber' : 'border-faint bg-transparent')}>
        {on && <span className="h-1 w-1 bg-bg" />}
      </span>
        <span className={'min-w-0 flex-1 truncate whitespace-nowrap text-[11px] ' + (bold ? 'font-semibold uppercase tracking-[0.04em] ' : '') + (on ? 'text-ink' : 'text-dim')}>{label}</span>
    </button>
  )
}

export function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-[28px] items-center justify-between gap-2 py-0.5">
      <span className="shrink-0 whitespace-nowrap text-[11px] text-dim">{label}</span>
      <div className="flex min-w-0 flex-1 justify-end">{children}</div>
    </div>
  )
}

export function Btn({ children, onClick, primary = false, disabled = false, active, className = '', title }: {
  children: ReactNode
  onClick?: () => void
  primary?: boolean
  disabled?: boolean
  active?: boolean
  className?: string
  title?: string
}) {
  const base = 'inline-flex h-7 min-w-0 items-center justify-center gap-1 whitespace-nowrap border px-3 text-[11px] font-semibold uppercase tracking-[0.06em] '
  const tone = primary
    ? 'border-amber bg-amber text-bg hover:brightness-110 disabled:border-line disabled:bg-raised disabled:text-faint disabled:hover:brightness-100'
    : active
      ? 'border-amber bg-raised text-amber'
      : 'border-line bg-raised text-ink hover:border-faint disabled:text-faint disabled:hover:border-line'
  return (
    <button type="button" title={title} aria-pressed={active} disabled={disabled} onClick={onClick} className={base + tone + ' ' + className}>
      {children}
    </button>
  )
}
