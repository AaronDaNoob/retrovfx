import { useState, type ReactNode } from 'react'
import { decimals, type SliderDef } from '../engine/params'
import { IconReset } from './icons'

// ------------------------------------------------------------------ layout
export function Section({ title, defaultOpen = true, children }: { title: string; defaultOpen?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <section className="border-b border-line">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex h-8 w-full items-center justify-between bg-panel px-3 text-left text-[10px] font-semibold uppercase tracking-[0.12em] text-ink hover:bg-raised"
      >
        <span>{title}</span>
        <span className="tnum w-3 text-center text-dim">{open ? '−' : '+'}</span>
      </button>
      {open && <div className="px-3 pb-3 pt-1">{children}</div>}
    </section>
  )
}

/** Flat, always-open property group (CapCut-style right panel). */
export function Group({ title, action, children, className = '' }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={'border-b border-line px-3 py-3 ' + className}>
      {(title || action) && (
        <div className="mb-2 flex min-h-[20px] items-center justify-between gap-2">
          <h3 className="text-[10px] font-semibold uppercase tracking-[0.12em] text-dim">{title}</h3>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

export function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-[28px] items-center justify-between gap-2 py-0.5">
      <span className="shrink-0 text-[11px] text-dim">{label}</span>
      <div className="flex min-w-0 flex-1 justify-end">{children}</div>
    </div>
  )
}

// ------------------------------------------------------------------ inputs
export function Slider({ def, value, onChange, format }: { def: SliderDef; value: number; onChange: (v: number) => void; format?: (v: number) => string }) {
  const dp = decimals(def.step)
  const hue = def.key === 'asciiColor'
  const temp = def.key === 'temp'
  const pct = Math.max(0, Math.min(100, ((value - def.min) / (def.max - def.min)) * 100))
  const changed = Math.abs(value - def.def) > 1e-9
  const shown = format ? format(value) : hue ? `${Math.round(value)}°` : value.toFixed(dp)
  const isBipolar = !hue && def.min < 0 && def.max > 0
  const zeroPct = isBipolar ? ((0 - def.min) / (def.max - def.min)) * 100 : null
  const resetHint = `Double-click to reset (${def.label} → ${format ? format(def.def) : hue ? `${Math.round(def.def)}°` : def.def.toFixed(dp)})`
  return (
    <div className="group/sl py-1" onDoubleClick={() => onChange(def.def)} title={resetHint}>
      <div className="flex min-h-[18px] items-center justify-between gap-1.5">
        <span
          className={'min-w-0 flex-1 truncate text-[11px] leading-4 transition-colors ' + (changed ? 'text-ink' : 'text-dim group-hover/sl:text-ink')}
          title={resetHint}
        >
          {def.label}
        </span>
        {/* always rendered so the row never shifts when the value changes */}
        <button
          type="button"
          tabIndex={changed ? 0 : -1}
          disabled={!changed}
          onClick={(e) => {
            e.stopPropagation()
            onChange(def.def)
          }}
          className={'inline-flex h-4 w-4 shrink-0 items-center justify-center rounded text-dim transition-colors hover:bg-raised hover:text-amber ' + (changed ? '' : 'invisible')}
          title={`Reset ${def.label}`}
          aria-label={`Reset ${def.label}`}
        >
          <IconReset className="h-2.5 w-2.5" />
        </button>
        <span className={'tnum shrink-0 rounded px-1 py-px text-right text-[11px] leading-4 ' + (changed ? 'bg-amber/15 text-amber' : 'text-ink/70')}>{shown}</span>
      </div>
      <div className="relative mt-0.5 flex items-center">
        {zeroPct !== null && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 h-2.5 w-px -translate-x-1/2 -translate-y-1/2 bg-ink/40"
            style={{ left: `${zeroPct}%` }}
          />
        )}
        <input
          type="range"
          className={'rng relative z-10 w-full' + (hue ? ' hue-wheel' : temp ? ' temp-track' : '')}
          min={def.min}
          max={def.max}
          step={def.step}
          value={value}
          style={{ ['--p' as string]: pct + '%' }}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          aria-label={def.label}
          title={resetHint}
        />
      </div>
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
      className="flex min-h-[26px] w-full items-center justify-between gap-2.5 py-0.5 text-left"
    >
      <span className={'min-w-0 flex-1 text-[11px] leading-4 transition-colors ' + (bold ? 'font-semibold uppercase tracking-[0.04em] ' : '') + (on ? 'text-ink' : 'text-dim hover:text-ink')}>{label}</span>
      <span className={'relative inline-flex h-[15px] w-[26px] shrink-0 items-center rounded-full border transition-colors ' + (on ? 'border-amber bg-amber' : 'border-strong bg-bg')}>
        <span className={'h-[9px] w-[9px] rounded-full transition-transform ' + (on ? 'translate-x-[13px] bg-bg' : 'translate-x-[2px] bg-dim')} />
      </span>
    </button>
  )
}

/** Segmented control. */
export function Seg<T extends string | number>({
  value,
  options,
  onChange,
  label,
  className = '',
}: {
  value: T
  options: { id: T; label: string; title?: string }[]
  onChange: (v: T) => void
  label: string
  className?: string
}) {
  return (
    <div role="group" aria-label={label} className={'flex overflow-hidden rounded border border-line bg-bg ' + className}>
      {options.map((o, i) => (
        <button
          key={String(o.id)}
          type="button"
          title={o.title}
          aria-pressed={o.id === value}
          onClick={() => onChange(o.id)}
          className={
            'tnum h-6 min-w-0 flex-1 px-2 text-[10px] uppercase transition-colors ' +
            (i > 0 ? 'border-l border-line ' : '') +
            (o.id === value ? 'bg-amber/15 font-semibold text-amber' : 'text-dim hover:bg-raised/60 hover:text-ink')
          }
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** Number input that lets you type freely ("1.", empty) and commits valid values live. */
export function NumField({ label, value, onCommit, min = 0, suffix }: { label: string; value: number; onCommit: (v: number) => void; min?: number; suffix?: string }) {
  const [draft, setDraft] = useState<string | null>(null)
  const shown = draft ?? String(Number(value.toFixed(2)))
  return (
    <label className="flex h-7 items-center justify-between gap-1.5 rounded border border-line bg-bg px-2 text-[10px] text-dim transition-colors hover:border-strong focus-within:border-amber">
      <span className="shrink-0">{label}</span>
      <input
        inputMode="decimal"
        className="tnum w-full min-w-0 bg-transparent text-right text-[11px] text-ink outline-none"
        value={shown}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => {
          setDraft(e.target.value)
          const n = parseFloat(e.target.value)
          if (isFinite(n)) onCommit(Math.max(min, n))
        }}
        onBlur={() => setDraft(null)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
        }}
      />
      {suffix && <span className="shrink-0">{suffix}</span>}
    </label>
  )
}

// ------------------------------------------------------------------ buttons
export function Btn({ children, onClick, primary = false, disabled = false, active, className = '', title }: {
  children: ReactNode
  onClick?: () => void
  primary?: boolean
  disabled?: boolean
  active?: boolean
  className?: string
  title?: string
}) {
  const base = 'inline-flex h-7 min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded border px-3 text-[11px] font-semibold uppercase tracking-[0.06em] transition-all '
  const tone = primary
    ? 'border-amber bg-amber text-bg shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] hover:brightness-110 disabled:border-line disabled:bg-raised disabled:text-faint disabled:shadow-none disabled:hover:brightness-100'
    : active
      ? 'border-amber bg-raised text-amber'
      : 'border-line bg-raised text-ink hover:border-strong hover:bg-raised/90 disabled:text-faint disabled:hover:border-line'
  return (
    <button type="button" title={title} aria-pressed={active} disabled={disabled} onClick={onClick} className={base + tone + ' ' + className}>
      {children}
    </button>
  )
}

/** Square toolbar button. Borderless until hovered, like an NLE toolbar. */
export function IconBtn({ children, onClick, title, active, disabled = false, primary = false, className = '' }: {
  children: ReactNode
  onClick?: () => void
  title: string
  active?: boolean
  disabled?: boolean
  primary?: boolean
  className?: string
}) {
  const tone = primary
    ? 'border-amber bg-amber text-bg shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] hover:brightness-110 disabled:border-line disabled:bg-raised disabled:text-faint disabled:shadow-none'
    : active
      ? 'border-amber bg-raised text-amber'
      : 'border-transparent text-dim hover:border-line hover:bg-raised hover:text-ink disabled:text-faint disabled:hover:border-transparent disabled:hover:bg-transparent'
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={'inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border transition-colors ' + tone + ' ' + className}
    >
      {children}
    </button>
  )
}

export function ResetBtn({ onClick, label, title }: { onClick: () => void; label: string; title?: string }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={title ?? label} className="h-6 shrink-0 px-1.5 text-[10px] uppercase tracking-[0.06em] text-dim hover:text-amber">
      Reset
    </button>
  )
}
