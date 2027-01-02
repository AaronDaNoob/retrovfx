import { defaultParams, effectById, type ParamDef, type VhsRef } from './catalog'
import { Btn, Row, Seg, Slider } from '../components/ui'

/** The settings of one VHS filter layer. */
export default function VhsParams({ vhs, onChange }: { vhs: VhsRef; onChange: (next: VhsRef) => void }) {
  const effect = effectById(vhs.id)
  if (!effect) return <p className="text-[12px]">This filter is not available.</p>
  const set = (key: string, value: number | string | boolean) => onChange({ ...vhs, params: { ...vhs.params, [key]: value } })
  const value = (p: ParamDef) => vhs.params[p.key] ?? p.value

  return (
    <>
      <p className="mb-2 text-[12px] leading-4 opacity-80">{effect.about}</p>
      {effect.params.map((p) =>
        p.type === 'range' ? (
          <Slider key={p.key} def={{ key: p.key, label: p.label, min: p.min, max: p.max, step: p.step ?? (p.max - p.min) / 100, def: p.value }} value={Number(value(p))} onChange={(v) => set(p.key, v)} />
        ) : p.type === 'toggle' ? (
          <Row key={p.key} label={p.label}>
            <Seg label={p.label} className="w-[120px]" value={value(p) ? 'on' : 'off'} options={[{ id: 'off', label: 'Off' }, { id: 'on', label: 'On' }]} onChange={(v) => set(p.key, v === 'on')} />
          </Row>
        ) : (
          <Row key={p.key} label={p.label}>
            <select className="field w-40" aria-label={p.label} value={String(value(p))} onChange={(e) => set(p.key, e.target.value)}>
              {p.options.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </Row>
        ),
      )}
      {effect.params.length > 0 && <Btn onClick={() => onChange({ ...vhs, params: defaultParams(vhs.id) })}>Reset settings</Btn>}
    </>
  )
}
