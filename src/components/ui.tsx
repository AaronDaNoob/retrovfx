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

export function ColorWheel({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="color-wheel-control">
      <input type="color" value={`hsl(${value} 82% 52%)`} onChange={(e) => { const match = e.target.value.match(/^#(..)(..)(..)$/); if (!match) return; const r = parseInt(match[1], 16) / 255; const g = parseInt(match[2], 16) / 255; const b = parseInt(match[3], 16) / 255; const max = Math.max(r, g, b); const min = Math.min(r, g, b); const d = max - min; let h = 0; if (d) h = max === r ? 60 * (((g - b) / d) % 6) : max === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4); onChange(Math.round((h + 360) % 360)) }} aria-label="ASCII color wheel" />
      <span className="tnum color-wheel-value">{Math.round(value)}°</span>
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
