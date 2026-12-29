import { closetPieces, slotNames, accessorySlots, type ClosetSlot } from './closet-catalog.ts'
import {
  currentCloset,
  designFor,
  readCloset,
  pieceFor,
  piecesFromCard,
  slotEdit,
  emptyCloset,
  type Closet,
  type Piece,
} from './closet.ts'
import { colorName, fabric, palette } from './closet-materials.ts'
import type { Pack, Visual } from './packs.ts'
import type { Recipe } from './engine.ts'

export type Selection = { title: string; data: Closet; slot?: ClosetSlot }
export type Shelf = { stars: string[]; items: Selection[] }
export type Card = {
  key: string
  name: string
  search: string
  group: string
  piece?: Piece
  slot?: ClosetSlot
  set?: Closet
  tile?: Visual
  saved?: number
  full?: boolean
}
const key = 'framecue.closet.v2'
export const freshShelf = (): Shelf => ({ stars: [], items: [] })
export const tidy = (v: string) =>
  v
    .trim()
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[_\-，。·、（）【】]/g, ' ')
    .replace(/\s+/g, ' ')
export function readShelf(raw: unknown): Shelf {
  if (!raw || typeof raw !== 'object') return freshShelf()
  const src = raw as Record<string, unknown>
  const result = freshShelf()
  if (Array.isArray(src.stars))
    result.stars = [
      ...new Set(
        src.stars
          .filter((s) => typeof s === 'string' && /^[a-zA-Z0-9:_-]{1,80}$/.test(s))
          .slice(0, 2000),
      ),
    ]
  if (Array.isArray(src.items))
    for (const record of src.items.slice(0, 100)) {
      if (
        !record ||
        typeof record !== 'object' ||
        typeof record.title !== 'string' ||
        !record.title.trim()
      )
        continue
      try {
        const c = readCloset(record.data)
        const item: Selection = { title: record.title.slice(0, 44), data: c }
        if (typeof record.slot === 'string' && Object.hasOwn(c.pieces, record.slot))
          item.slot = record.slot
        result.items.push(item)
      } catch {
        /* Other saves remain available if one old item is no longer understood. */
      }
    }
  return result
}
export function loadShelf(): Shelf {
  try {
    return readShelf(JSON.parse(localStorage.getItem(key) ?? 'null'))
  } catch {
    return freshShelf()
  }
}
export function storeShelf(data: Shelf) {
  try {
    localStorage.setItem(key, JSON.stringify(data))
    return true
  } catch {
    return false
  }
}
export function saveSelection(shelf: Shelf, data: Closet, title: string, slot?: ClosetSlot): Shelf {
  const snapshot = slot ? slotEdit(emptyCloset(), slot, data.pieces[slot]) : structuredClone(data)
  const item = { title: title.trim().slice(0, 44), data: snapshot, ...(slot ? { slot } : {}) }
  if (!item.title) return shelf
  const same = (v: Selection) =>
    v.slot === item.slot &&
    v.title === item.title &&
    JSON.stringify(v.data) === JSON.stringify(item.data)
  return { ...shelf, items: [item, ...shelf.items.filter((s) => !same(s))].slice(0, 100) }
}
export const pickGroup = (slot: ClosetSlot) => (accessorySlots.includes(slot) ? 'accessory' : slot)
function cardFromPiece(piece: Piece, key: string): Card {
  const d = designFor(piece)
  const m = fabric(piece.fabric)
  const swatch = palette.find((p) => p[0] === piece.color)
  const slotWords: Record<ClosetSlot, string> = {
    top: 'top 上装',
    bottom: 'bottom 下装',
    dress: '连身裙 连衣裙 dress',
    outer: '外套 outerwear',
    shoes: '鞋子 shoes',
    socks: '袜子 hosiery',
    accessory: '项链 围巾 颈饰',
    hat: '头饰 头巾 帽子',
    earrings: '耳环 耳饰 earrings',
    bag: '包 bag',
    belt: '腰带 belt',
  }
  const synonyms =
    d.slot === 'dress' && ['swim', 'romper', 'jumpsuit'].includes(d.form)
      ? '连体装 one piece'
      : d.slot === 'hat'
        ? /帽/.test(d.name)
          ? '帽子 hat'
          : '发饰'
        : d.slot === 'accessory'
          ? /围巾|领巾|披巾|披肩/.test(d.name)
            ? '围巾 scarf'
            : /链|项|坠/.test(d.name)
              ? '项链 necklace'
              : '颈饰'
          : slotWords[d.slot]
  const words = [
    d.slot === 'top' && d.form === 'strap' ? '吊带 camisole' : '',
    d.slot === 'bottom' && /mini|circle|midi|long|pleat|pencil|wrap/.test(d.form) ? '半裙 半身裙' : '',
    d.slot === 'bottom' && /(denim|selvedge)/.test(m.id) && /裤/.test(d.name) ? '牛仔裤' : '',
  ]
  const search = tidy(
    [
      slotNames[d.slot],
      d.id,
      d.name,
      d.en,
      d.detail,
      d.detailEn,
      d.group,
      m.name,
      m.en,
      colorName(piece.color),
      colorName(piece.color, 'en'),
      swatch?.[3],
      piece.note,
      piece.noteEn,
      synonyms,
      ...words,
    ].join(' '),
  )
  return { name: d.name, key, slot: d.slot, piece, group: d.group, search }
}
/** Tokens must all match the same candidate. The search corpus is strictly
 * local and consists only of descriptions and whitelisted catalog IDs. */
export function findCards(all: Card[], query: string, group = '') {
  const alias: Record<string, string> = {
    吊带衫: '吊带',
    高跟鞋: '高跟',
    西服: '西装',
    项圈: '颈圈',
    靴子: '靴',
    衣服: '衣',
    衬衣: '衬衫',
    耳坠子: '耳坠',
    tee: 't恤',
    丝袜裤: '裤袜',
    丝质: '丝',
    丝袜长筒: '长筒袜',
    tshirt: 't恤',
  }
  const source = tidy(query)
    .replace(/(?:t shirt|t 恤)/g, 't恤')
    .replace(/^([白黑红绿蓝紫棕金银灰粉黄橙]|酒红|奶白|米白|象牙白|藏蓝|深蓝|浅蓝|雾蓝|浅紫)色/, '$1 ')
  const terms = source
    .split(' ')
    .filter(Boolean)
    .map((t) =>
      Object.hasOwn(alias, t) ? alias[t] : t.replace(/^([白黑红绿蓝紫棕金银灰粉黄橙])色$/, '$1'),
    )
  // Tiny English tokens need word boundaries. "red" inside "tailored" would
  // otherwise turn an ordinary color query into hundreds of false matches.
  const checks = terms.map((t) =>
    /^[a-z]{1,5}$/.test(t) ? new RegExp('\\b' + t + 's?\\b', 'i') : undefined,
  )
  return all.filter(
    (item) =>
      (!group || item.group === group) &&
      terms.every((t, i) => checks[i]?.test(item.search) ?? item.search.includes(t)),
  )
}
export function shelfCards(shelf: Shelf, all: Card[]): Card[] {
  const cards = shelf.items.map((record, i) => {
    const piece = record.slot && record.data.pieces[record.slot]
    const contents = () =>
      Object.values(record.data.pieces)
        .map((p) => cardFromPiece(p, '').search)
        .join(' ')
    const item: Card = piece
      ? cardFromPiece(piece, 'saved:' + i)
      : {
          key: 'saved:' + i,
          name: record.title,
          set: record.data,
          search: contents(),
          group: '保存的穿搭',
        }
    return {
      ...item,
      saved: i,
      name: record.title,
      group: piece ? '保存的单品' : '保存的穿搭',
      search: tidy(record.title + ' ' + item.search),
    }
  })
  return [...cards, ...all.filter((d) => shelf.stars.includes(d.key))]
}
export function importClosetPack(pack?: Pack) {
  const cards: Card[] = closetPieces.map((item) => cardFromPiece(pieceFor(item.id), item.id))
  const seen = new Set<string>()
  for (const e of pack?.entries ?? []) {
    if (e.kind !== 'outfit') continue
    const card = e.data
    const name = card.name
    const data: Closet = {
      ...emptyCloset(),
      pieces: piecesFromCard(e.base, e.builtin ? undefined : card),
    }
    const k = 'look:' + card.code
    cards.push({
      key: k,
      name,
      set: data,
      search: tidy([name, e.group, card.code, card.zh, card.en].join(' ')),
      tile: e.visual,
      group: e.source === 'import' ? '导入图卡' : e.group,
      full: true,
    })
    if (e.builtin) continue
    for (const p of Object.values(data.pieces)) {
      if (!p?.source || seen.has(p.source.detail)) continue
      seen.add(p.source.detail)
      const d = cardFromPiece(p, k + ':' + p.source.slot)
      d.group = e.source === 'import' ? '导入图卡' : '来自图卡'
      d.search += ' ' + tidy(e.group + ' ' + card.code + ' ' + d.group)
      cards.push(d)
    }
  }
  return cards
}
export function closetFromSet(current: Closet, card: Card): Closet {
  if (!card.set) return current
  const n = structuredClone(card.set)
  if (card.full) {
    n.locks = [...current.locks]
    n.order = [...current.order]
    for (const slot of [...accessorySlots, 'socks', 'shoes'] as ClosetSlot[]) {
      if (current.pieces[slot]) n.pieces[slot] = structuredClone(current.pieces[slot]!)
    }
  }
  // Explicit locks have priority even over a saved whole look. This protects
  // locked empty slots too, e.g. a user who does not want a jacket.
  for (const slot of current.locks) {
    if (!n.locks.includes(slot)) n.locks.push(slot)
    if (current.pieces[slot]) n.pieces[slot] = structuredClone(current.pieces[slot]!)
    else delete n.pieces[slot]
  }
  return n
}
export function inspectChanges(recipe: Recipe, data: Closet) {
  const base = currentCloset(recipe)
  return data.order.filter((k) => JSON.stringify(base.pieces[k]) !== JSON.stringify(data.pieces[k]))
}
