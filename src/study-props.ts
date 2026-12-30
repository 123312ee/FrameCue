import type { Recipe } from './engine.ts'
import poses from '../art/evening-stances.json' with { type: 'json' }

// Only the book and the short-handled bag have a slot in older recipe files.
// The remaining objects belong to the action, not to the wardrobe or room.
const items = {
  EP08: ['展开的书本', 'open book', 5],
  ES04: ['展开的书本', 'open book', 5],
  E111: ['腰间的摊开书本', 'open book at the waist', 5],
  E505: ['绿色精装书本', 'green hardcover book', 5],
  E511: ['黑色手提小包', 'small black handbag', 7],
  EQ10: ['木衣架和黑色细带裙', 'black slip dress on a wooden hanger', 0],
  ER10: ['浅色针织靠垫', 'light knit cushion', 0],
  EM03: ['浅色折叠上衣和打开的旅行箱', 'folded light top and open suitcase', 0],
  E106: ['小兔绒枕', 'plush rabbit cushion', 0],
  E204: ['浅粉色发梳', 'pale pink hairbrush', 0],
  E206: ['细管口红', 'slim lipstick', 0],
  E211: ['象牙白抓夹', 'ivory claw clip', 0],
  E312: ['白毛巾', 'white towel', 0],
  E410: ['浅色肩背小包', 'light shoulder bag', 0],
} as const
export type StudyItem = { id: keyof typeof items; name: string; en: string; prop: number }
export function studyItem(id: string): StudyItem | undefined {
  if (!Object.hasOwn(items, id)) return
  const key = id as keyof typeof items
  const [name, en, prop] = items[key]
  return { id: key, name, en, prop }
}

export function studyProp(r: Recipe) {
  const pose = r.custom.pose
  if (!r.rig || !pose?.code.startsWith('FC2-E') || r.propName) return
  const id = pose.code.slice(4)
  const item = studyItem(id)
  if (!item) return
  const rows = poses.find(([k]) => k === id.slice(0, -2))?.[2]
  if (rows?.[Number(id.slice(-2)) - 1]?.[0] !== pose.name) return
  // EP08 used to omit the book. Explicit changes release the FC2 code.
  if (r.parts.prop !== item.prop && !(id === 'EP08' && !r.parts.prop)) return
  if (
    id === 'E410' &&
    (r.closet?.pieces.bag || /^XC4(?:4[5-8]|5[23567]|6[124])$/.test(r.accents?.accessory || ''))
  )
    return
  return item
}
