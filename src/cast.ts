import { facesByContour, hairFamilies } from './cast-album.ts'
import { traits, type Portrait, type Trait } from './portrait.ts'
import { fromPreset } from './engine.ts'
import type { Entry, Pack } from './packs.ts'
import { portrait } from './illustration-portrait.ts'

const links = new Map<string, string>()
const pad = (n: number) => String(n + 1).padStart(3, '0')
type PortraitCard = Entry & { kind: 'face' | 'hair'; portrait: Portrait }
function tile(id: string) {
  return {
    cols: 1,
    rows: 1,
    index: 0,
    aspect: 3 / 4,
    get url() {
      if (!links.has(id))
        links.set(id, URL.createObjectURL(new Blob([castSvg(id)], { type: 'image/svg+xml' })))
      return links.get(id)!
    },
  }
}
const records: PortraitCard[] = facesByContour.flatMap((s, shape) =>
  s.split(/(?<=\d) /).map((row, j) => {
    const [name, digits] = row.split(' ')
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
      context: [traits.eye.words[eye].split('，')[0], '五官可调', '原创插画'],
      portrait,
      data: { code, name, zh, en, keywords: en },
      visual: tile(code),
    }
  }),
)
export const castEntries = [...records]
for (const [groupIndex, [group, family, rows]] of hairFamilies.entries()) {
  for (const [i, line] of rows.trim().split('\n').entries()) {
    const [name, zh, en, style] = line.split('|')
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
      context: [traits.tint.words[tint], traits.bangs.words[bangs], group, '原创插画'],
      visual: tile(code),
    })
  }
}
const byCode = new Map(castEntries.map((c) => [c.data.code, c]))
const colors = [
  ['#d7e4de', '#799b9d'],
  ['#f3dfdd', '#bc727c'],
  ['#dfe9f1', '#778ba0'],
  ['#fbebd7', '#c0946a'],
  ['#ece4f1', '#857194'],
  ['#dae3ea', '#486679'],
]
export function castSvg(code: string) {
  const item = byCode.get(code)
  if (!item) throw Error('未找到人物卡')
  const face = item.kind === 'face'
  const r = fromPreset(0)
  r.parts.hair = 5
  r.parts.head = 0
  r.parts.mood = 1
  r.parts[item.kind] = item.base
  r.custom[item.kind] = item.data
  r.portrait = { ...item.portrait }
  const { defs, front, back } = portrait(r, 'fc')
  const x = item.portrait.shape ?? item.base
  const [bg, shirt] = colors[x % colors.length]
  const body =
    '<path d="M-11 28Q-10 45 -16 46C-49 55 -46 53 -52 85H52Q49 56 43 55L16 46Q10 45 11 28" fill="url(#fcskin)"/><path d="M-11 28L11 28L13 44Q0 40 -11 48Z" fill="url(#fcunderJaw)"/><path d="M-50 62L-32 52L-21 49Q-13 57 0 60Q12 57 21 49L37 54L50 59L58 91H-58Z" fill="' +
    shirt +
    '"/><path d="M-20 49Q-13 57 0 60Q12 57 20 49" fill="none" stroke="#fff8f1" stroke-width="1.4"/>'
  const scale = face ? 1.07 : 0.88
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="360" height="480" viewBox="-45 -60 90 120"><defs>' +
    defs +
    '<linearGradient id="bg" x2="0.9" y2="1"><stop stop-color="' +
    bg +
    '"/><stop offset="1" stop-color="#fff9f1"/></linearGradient></defs><rect x="-45" y="-60" width="90" height="120" fill="url(#bg)"/><g transform="translate(0 ' +
    (face ? -3 : 3) +
    ') scale(' +
    scale +
    ')">' +
    back +
    body +
    front +
    '</g></svg>'
  )
}
// Card codes are stable within a source group. A user-supplied card always
// keeps its identity and does not receive the traits of a matching catalogue id.
export function withCast(pack: Pack): Pack {
  const seen = new Set(pack.entries.map((e) => e.data.code))
  const additions = castEntries.filter((c) => !seen.has(c.data.code))
  return additions.length ? { ...pack, entries: [...pack.entries, ...additions] } : pack
}
