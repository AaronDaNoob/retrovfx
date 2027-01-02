// Adds every Latin Google font listed by the Fontsource API to the font list.
import { TEXT_FONTS } from './timelineEngine'
import { CATALOG_WEIGHTS } from './titles'

interface Entry { family: string; subsets: string[]; weights: number[]; category: string; type: string }

export const CATALOG_CATEGORIES = ['display', 'handwriting', 'serif', 'sans-serif', 'monospace']
export const catalogCategory = new Map<string, string>()

let request: Promise<void> | null = null

export function loadCatalog(): Promise<void> {
  request ??= fetch('https://api.fontsource.org/v1/fonts')
    .then((res) => {
      if (!res.ok) throw new Error(`Font catalog: ${res.status}`)
      return res.json() as Promise<Entry[]>
    })
    .then((list) => {
      const known = new Set(TEXT_FONTS.map((f) => f.family.split('"')[1]))
      for (const f of list) {
        if (f.type !== 'google' || !f.subsets.includes('latin')) continue
        catalogCategory.set(f.family, f.category)
        if (known.has(f.family)) continue
        CATALOG_WEIGHTS.set(f.family, f.weights.includes(400) ? 400 : f.weights[0])
        TEXT_FONTS.push({ id: f.family, label: f.family, family: `"${f.family}", sans-serif`, category: 'More' })
      }
    })
    .catch((e) => {
      request = null // let the next visit try again
      throw e
    })
  return request
}
