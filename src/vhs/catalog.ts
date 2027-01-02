// Must stay the first import: it tells Remotion where the reel's textures are before they load.
import './app/src/reel/media'
import { ENGINE_EFFECTS } from './app/src/engine/effects'
import { FOOTAGE } from './app/src/footage'
import { EFFECTS as REEL } from './app/src/reel/meta'
import * as S from './app/src/stack'
import type { EffectMeta, Layer, Params } from './app/src/types'

export type { EffectMeta, Layer, ParamDef, Params } from './app/src/types'
export type VhsRef = { id: string; params: Params }

export const EFFECTS: EffectMeta[] = [...ENGINE_EFFECTS.map(({ build: _b, recipe: _r, transition: _t, ...meta }) => meta), ...REEL]
const catalog = S.makeCatalog(EFFECTS, FOOTAGE)
export const effectById = (id: string) => catalog.byId.get(id)
export const defaultParams = (id: string): Params => S.defaultsOf(catalog.byId.get(id)!)

/** The filters of the active clips in an order the two renderers can draw, and why any was left out. */
export function stackFor(refs: VhsRef[]): { engine: Layer[]; reel: Layer[]; notes: string[] } {
  const { ids, whys } = S.arrange(catalog, refs.map((r) => r.id))
  const layer = (id: string): Layer => {
    const effect = catalog.byId.get(id)!
    return { effect, params: S.settingsOf(effect, refs.find((r) => r.id === id)!.params) }
  }
  return {
    engine: S.sideIds(catalog, ids, 'engine').map(layer),
    reel: S.sideIds(catalog, ids, 'reel').map(layer),
    notes: whys.filter((w) => S.REFUSALS.has(w.code)).map((w) => S.explain(catalog, w, ids)),
  }
}
