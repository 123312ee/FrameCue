import { asset } from './assets.ts'
import people from '../art/people.json' with { type: 'json' }
import { traits, type Portrait, type Trait } from './portrait.ts'
import type { Entry, Pack } from './packs.ts'
const pad = (n: number) => String(n + 1).padStart(3, '0')
type PortraitCard = Entry & { kind: 'face' | 'hair'; portrait: Portrait }
const records: PortraitCard[] = people.faces.flatMap((rows, shape) =>
  rows.map(([name, digits], j) => {
    // Digits index eyes, iris, brows, nose, lips and lip colour within each contour.
    const [eye, iris, brow, nose, lips, lip] = [...digits].map(Number)
    const portrait = { shape, eye, iris, brow, nose, lips, lip }
    const parts = Object.keys(portrait) as (keyof typeof portrait)[]
    const describe = (k: Trait, i: number, en: boolean) => traits[k][en ? 'translations' : 'words'][i]
    const zh = parts.map((k) => describe(k, portrait[k], false)).join('，')
    const en = parts.map((k) => describe(k, portrait[k], true)).join(', ')
    const code = 'FCF' + pad(shape * 12 + j)
    return {
      kind: 'face' as const,
      base: [0, 1, 2, 4, 3, 3, 5, 0][shape],
      group: traits.shape.words[shape].split('，')[0],
      source: 'studio' as const,
      context: [traits.eye.words[eye].split('，')[0], '五官可调', '原创造型'],
      portrait,
      data: { code, name, zh, en, keywords: en },
      visual: tile(code),
    }
  }),
)
export const castEntries = [...records]
for (const [groupIndex, { group, base: family, rows }] of people.hair.entries()) {
  for (const [i, [name, zh, en, style]] of rows.entries()) {
    const [shade, cut] = style.split('/')
    const tint = Number(shade.slice(0, -1)),
      bangs = Number(shade.slice(-1))
    const code = 'FCH' + pad(groupIndex * 12 + i)
    const base = cut == null ? family : Number(cut)
    castEntries.push({
      kind: 'hair',
      source: 'studio',
      group,
      base,
      portrait: { tint, bangs },
      data: { code, name, zh: zh.startsWith(name) ? zh : name + '，' + zh, en, keywords: en },
      context: [traits.tint.words[tint], traits.bangs.words[bangs], group, '原创造型'],
      visual: tile(code),
    })
  }
}
// Card codes are stable within a source group. A user-supplied card always
// keeps its identity and does not receive the traits of a matching catalogue id.
export function withCast(pack: Pack): Pack {
  const seen = new Set(pack.entries.map((e) => e.data.code))
  const additions = castEntries.filter((c) => !seen.has(c.data.code))
  return additions.length ? { ...pack, entries: [...pack.entries, ...additions] } : pack
}
function tile(id: string) {
  const i = Number(id.slice(3)) - 1
  const hair = id.startsWith('FCH')
  return {
    get url() {
      return asset(hair ? 'assets/hair-core-' + Math.floor(i / 72) + '.webp' : 'assets/faces-core.webp')
    },
    cols: 12,
    rows: hair ? 6 : 8,
    index: hair ? i % 72 : i,
    aspect: 3 / 4,
  }
}
