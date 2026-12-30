import type { Entry, Pack } from './packs.ts'
import { asset } from './assets.ts'
import atlas from '../art/locations.json' with { type: 'json' }

export const places = atlas
export const placeEntries: Entry[] = places.map((s, i) => ({
  kind: 'scene',
  base: s.base,
  source: 'studio',
  group: s.group,
  context: [...s.tags, '原创插画', '环境构图', s.provides.includes('outside') ? '户外' : '室内'],
  data: {
    code: s.code,
    name: s.name,
    zh: s.placeZh + '。' + s.lightZh,
    en: s.placeEn + ', ' + s.lightEn,
    keywords: s.keywords,
    placeZh: s.placeZh,
    placeEn: s.placeEn,
    ambient: s.ambient,
    provides: s.provides,
  },
  visual: {
    get url() {
      return asset('assets/place-sheet-' + Math.floor(i / 30) + '.webp')
    },
    cols: 6,
    rows: 5,
    index: i % 30,
    aspect: 3 / 4,
  },
}))
const indexByCode = new Map(places.map((p, i) => [p.code, i]))

// Saved scenes already carry the bilingual description, but their short SD
// keywords omit the light. Imported cards can reuse a public location ID.
export function placeLightTag(scene: Entry['data']) {
  const i = indexByCode.get(scene.code)
  if (i === undefined) return ''
  const source = placeEntries[i].data
  return scene.zh === source.zh &&
    scene.en === source.en &&
    scene.keywords === source.keywords &&
    scene.ambient === source.ambient
    ? places[i].lightEn
    : ''
}

/** Include generated art without changing pack sizes, image-path checks,
 * preset numbers, or the identity of any existing recipe or add-on entry. */
export function withPlaces(pack: Pack): Pack {
  const used = new Set(pack.entries.filter((c) => c.kind === 'scene').map((c) => c.data.code))
  const additions = placeEntries.filter((e) => !used.has(e.data.code))
  return additions.length ? { ...pack, entries: [...pack.entries, ...additions] } : pack
}
