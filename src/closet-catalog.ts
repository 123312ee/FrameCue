import day from '../art/day.json' with { type: 'json' }
import night from '../art/night.json' with { type: 'json' }
import inventory from '../art/closet.json' with { type: 'json' }
import { resolveColor } from './closet-materials.ts'

export const closetSlots = [
  'top',
  'bottom',
  'dress',
  'outer',
  'socks',
  'shoes',
  'accessory',
  'earrings',
  'bag',
  'hat',
  'belt',
] as const
export type ClosetSlot = (typeof closetSlots)[number]
export const slotNames: Record<ClosetSlot, string> = {
  top: '上衣',
  bottom: '下装',
  dress: '连身',
  outer: '外搭',
  socks: '袜装',
  shoes: '鞋履',
  accessory: '颈饰',
  earrings: '耳饰',
  bag: '包袋',
  hat: '头饰',
  belt: '腰饰',
}
export const accessorySlots: ClosetSlot[] = ['accessory', 'earrings', 'bag', 'hat', 'belt']
export const stackOrder: ClosetSlot[] = [
  'socks',
  'dress',
  'top',
  'bottom',
  'belt',
  'outer',
  'shoes',
  'accessory',
  'earrings',
  'bag',
  'hat',
]
export type Design = {
  id: string
  slot: ClosetSlot
  name: string
  en: string
  detail: string
  detailEn: string
  color: string
  fabric: string
  /** Drawing subtype for clothes, pose-renderer ID for shoes/hosiery. */
  form: string
  group: string
}
/** Each id is permanent once issued, including after later sorting/filtering.
 * The material, fit and color live outside the cut so they can be overridden. */
function line(slot: ClosetSlot, group: string, source: string): Design[] {
  return source
    .trim()
    .split('\n')
    .map((row) => {
      const [id, form, name, en, c, fabric, detail, detailEn] = row.split('|')
      const color = resolveColor(c)
      if (!color) throw Error('未知单品颜色 ' + c + ' / ' + id)
      return { id, slot, group, form, name, en, color, fabric, detail, detailEn }
    })
}
export function parseShelf(groups: (string | string[])[][]): Design[] {
  return groups.flatMap(([slot, group, rows]) => {
    if (!closetSlots.includes(slot as ClosetSlot) || typeof group !== 'string' || !Array.isArray(rows))
      throw Error('衣橱分组错误')
    return line(slot as ClosetSlot, group, rows.join('\n'))
  })
}
/** The two shelves share a stable ID registry, never a random pool. */
export const dayPieces = parseShelf(day)
export const eveningPieces = parseShelf(night)
export const closetPieces: readonly Design[] = [...parseShelf(inventory), ...dayPieces]
export const allPieces = [...closetPieces, ...eveningPieces]
export const isEveningId = (id?: string) => !!id?.startsWith('eve')
// The legacy bare-leg option is a valid setting but never a counted garment.
const legacyBareLegs = line(
  'socks',
  '不穿袜装',
  's11|11|不穿袜装|bare legs|银灰|cotton|腿部保留自然肤色|natural leg tone, no hosiery',
)
export const designsById = new Map([...allPieces, ...legacyBareLegs].map((a) => [a.id, a]))
