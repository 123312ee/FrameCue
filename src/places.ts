import type { Entry, Pack } from './packs.ts'
import { atlas } from './places-atlas.ts'
import { picture, paletteLight } from './places-art.ts'

type Sheet = (typeof atlas)[number]
export type LocationCard = {
  code: string
  name: string
  group: string
  base: number
  palette: string
  layout: string
  provides: string[]
  tags: string[]
  keywords: string
  placeZh: string
  placeEn: string
  lightZh: string
  lightEn: string
  objects: string
}

// This data lives with the application, never in the user-pack parser. IDs
// are fixed in the atlas so adding a location cannot renumber saved recipes.
function locations({ group, base, rows }: Sheet): LocationCard[] {
  return rows
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [
        id,
        name,
        palette,
        layout,
        contacts,
        tags,
        keywords,
        placeZh,
        placeEn,
        lightZh,
        lightEn,
        objects,
      ] = line.trim().split('|')
      return {
        code: 'PL' + id,
        name,
        group,
        base,
        palette,
        layout,
        provides: contacts.split(' '),
        tags: tags.split(' '),
        keywords,
        placeZh,
        placeEn,
        lightZh,
        lightEn,
        objects,
      }
    })
}
export const places = atlas.flatMap(locations)
const available = new Map(places.map((scene) => [scene.code, scene]))
const images = new Map<string, string>()
export function placeSvg(code: string) {
  const scene = available.get(code)
  if (!scene) throw Error('没有这张场景卡。')
  return picture(scene)
}
function pictureURL(code: string) {
  let url = images.get(code)
  if (!url) {
    url = URL.createObjectURL(new Blob([placeSvg(code)], { type: 'image/svg+xml' }))
    // Browser-lifetime cache just like other built-ins. Never emit a supplied URL.
    images.set(code, url)
  }
  return url
}
export const placeEntries: Entry[] = places.map((s) => ({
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
    ambient: paletteLight(s.palette),
    provides: s.provides,
  },
  visual: {
    get url() {
      return pictureURL(s.code)
    },
    cols: 1,
    rows: 1,
    index: 0,
    aspect: 3 / 4,
  },
}))
/** Include generated art without changing pack sizes, image-path checks,
 * preset numbers, or the identity of any existing recipe or add-on entry. */
export function withPlaces(pack: Pack): Pack {
  const used = new Set(pack.entries.filter((c) => c.kind === 'scene').map((c) => c.data.code))
  const additions = placeEntries.filter((e) => !used.has(e.data.code))
  return additions.length ? { ...pack, entries: [...pack.entries, ...additions] } : pack
}
