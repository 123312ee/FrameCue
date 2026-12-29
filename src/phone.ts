import rooms from '../art/study-rooms.json' with { type: 'json' }
import cues from '../art/phone-cues.json' with { type: 'json' }
import { type Recipe, change } from './engine.ts'
import { castEntries } from './cast.ts'
import { styleCards, useStyle } from './styling.ts'
import { selectEntry } from './packs.ts'

export const isStudy = (id: string) => Object.hasOwn(cues, id)
const roomById = new Map(rooms.flatMap((row) => row[0].split(' ').map((key) => [key, row] as const)))
export const studySetting = (id: string) => roomById.get(id)?.[1]
export function studyScene(r: Recipe, id: string) {
  const room = roomById.get(id)
  const old = r.custom.scene
  if (!room || !old) return r
  const [, name, placeZh, placeEn, lightZh, lightEn] = room
  const scene = {
    ...old,
    name,
    placeZh,
    placeEn,
    zh: placeZh + '。' + lightZh,
    en: placeEn + ', ' + lightEn,
    ambient: r.parts.light,
  }
  return { ...r, custom: { ...r.custom, scene } }
}
export function studyDescription(id: string) {
  return isStudy(id) ? cues[id as keyof typeof cues].join(' ') : ''
}
export const casts = [
  '长直发 · 薄刘海',
  '栗棕高髻 · 碎发',
  '齐颌短发 · 侧分',
  '短发 · 空气刘海',
  '奶茶色盘发',
  '齐耳短切',
  '深棕长卷',
]
// The first two sheets have three looks per row. Later chapters keep one
// distinct design in each column, always in the same order.
export function castFor(id: string) {
  if (!isStudy(id)) return -1
  const n = Number(id.slice(2)) - 1
  return id.startsWith('EN') ? 3 : id.startsWith('EO') ? 4 + Math.floor(n / 3) : n % 3
}
export function studyFrame(id: string) {
  if (id.startsWith('E2')) return 0
  if (/^(EP01|EP03|EP06|EP11|EO0[12379]|EN0[34])$/.test(id)) return 4
  return 1
}
const profiles = [
  [1, 38, 0, 0, 8, 3],
  [14, 98, 3, 1, 9, 4],
  [2, 13, 0, 3, 7, 3],
  [38, 14, 4, 0, 3, 5],
  [18, 98, 3, 0, 9, 3],
  [41, 16, 0, 3, 7, 4],
  [22, 50, 4, 1, 12, 4],
]
const styling = new Map(styleCards.map((c) => [c.id, c]))
const card = (prefix: string, id: number) => styling.get(prefix + String(id).padStart(3, '0'))!
const cast = new Map(castEntries.map((e) => [e.data.code, e]))
export function dressCast(
  r: Recipe,
  face: number,
  hair: number,
  makeup: number,
  mood: number,
  build: number,
) {
  let c = change(r, { build })
  c.portrait = {}
  c.subject = ''
  for (const [prefix, id] of [
    ['FCF', face],
    ['FCH', hair],
  ] as const)
    c = selectEntry(c, cast.get(prefix + String(id).padStart(3, '0'))!)
  c = useStyle(c, card('MU', makeup))
  return useStyle(c, card('FCM', mood))
}
export function useCast(r: Recipe, id: string) {
  const [face, hair, tint, bangs, makeup, build] = profiles[castFor(id)]
  const mood = ['ES02', 'ES08', 'EM12', 'E102', 'E104', 'E108', 'E112', 'EM05'].includes(id)
    ? 38
    : /^(EP0[3489]|ER0[389]|EO06|EQ08|ET0[578]|ET11|E50[257]|E511|EM0[38]|EM10|ES0[349]|ES12)$/.test(id)
      ? 33
      : [1, 2, 3, 4, 6, 10][Number(id.slice(2)) % 6]
  const next = dressCast(r, face, hair, makeup, mood, build)
  next.portrait = { ...next.portrait, tint, bangs }
  return next
}
