import pictures from '../art/portrait-picks.json' with { type: 'json' }
import catalog from '../tools/portraits/packs.json' with { type: 'json' }
import {
  matchesPhoto,
  numberedId,
  pickEdit,
  pickReview,
  pickCategory,
  splitTerms,
  type PackCard,
  type PickScope,
} from './portrait-search.mjs'

export type AlbumChoice = Omit<PackCard, 'terms'> & {
  asset_id: string
  sha256?: string
  limbs?: number
  guide?: string
  files: { original: string }
  width: number
  height: number
  title: string
  tags?: string[]
  details?: string[]
}
export type Choice = {
  id: string
  card: PackCard
  category: string
  credit?: (typeof pictures)[number]
  local?: AlbumChoice
  countBytes?: number
  pack?: string
  limbs?: number
  guide?: string
}

const reviewed = new Map(pictures.map((tile, i) => [tile.id, { tile, i }]))
const directory = new Map<string, Choice>()
for (const pack of catalog) {
  pack.ids.forEach((id, i) => {
    const credit = reviewed.get(id)?.tile
    directory.set(id, {
      id,
      card: pack.cards[i],
      credit,
      category: credit?.category ?? '',
      countBytes: pack.shotBytes[i],
      pack: pack.tag.slice(-3),
      limbs: pack.limbs[i],
      guide: pack.guides[i],
    })
  })
}

export const themes = [...new Set(pictures.map((p) => p.category))]
// Keep legacy digests outside the user's index. Rows without a published
// digest may still match the wall after a local byte-for-byte check.
export const verifiedOriginal = new WeakMap<object, string>()
export function openingId(rows: AlbumChoice[], prefs: Picks, local = false) {
  let rank = Infinity
  let selected: string | undefined
  for (const row of rows) {
    const id = choiceId(row)
    const mark = prefs.get(id || row.asset_id)
    if (mark === 'hide' || pickReview(id || row.asset_id)?.pending) continue
    const edit = pickEdit(id || row.asset_id)
    // Don't silently open a retired photo when its neighbour is hidden or
    // unavailable. A deliberate click in the full list still opens any row.
    const score =
      mark === 'heart' && id
        ? -1
        : edit
          ? id && edit.scope === 'focus'
            ? edit.rank
            : Infinity
          : local
            ? Number.MAX_SAFE_INTEGER
            : Infinity
    if (score < rank) {
      selected = row.asset_id
      rank = score
    }
  }
  return selected
}

// A local album stays in memory. Only the short content ID of an explicitly
// liked or hidden photo is saved. A private path is never a network target.
export function choiceId(row: Pick<AlbumChoice, 'asset_id' | 'sha256'>) {
  const digest = verifiedOriginal.get(row) ?? row.sha256
  if (!digest || !/^[\da-f]{64}$/i.test(digest)) return ''
  const id = 'FC' + digest.slice(0, 16).toUpperCase()
  return id === row.asset_id ? id : ''
}
export function portraitChoices(rows: AlbumChoice[] = []) {
  const map = new Map(directory)
  for (const row of rows) {
    const id = choiceId(row)
    if (!id) continue
    const known = map.get(id)
    if (known) {
      if (row.series_id === known.card.series_id)
        map.set(id, {
          ...known,
          local: row,
          limbs: row.limbs ?? known.limbs,
          guide: row.limbs === undefined ? known.guide : row.guide,
        })
      continue
    }
    const category = pickCategory(row)
    map.set(id, {
      id,
      category,
      local: row,
      limbs: row.limbs,
      guide: row.guide,
      card: { ...row, terms: [row.title, ...(row.tags ?? []), ...(row.details ?? [])].join(' ') },
    })
  }
  const order = (id: string) => pickEdit(id)?.rank ?? 1000 + (reviewed.get(id)?.i ?? reviewed.size)
  return [...map.values()].sort((a, b) => order(a.id) - order(b.id))
}

const prefKey = 'framecue.2.portraitPicks'
const idPattern = /^FC[A-F0-9]{16}$/
// Only the two *exact* historical exports used a negative list as a
// slideshow filter. An arbitrary backup of personal hides stays a backup.
const legacyViews = [
  [841, 29, 368, 836, 835, 133, 129, 131],
  [29, 97, 122, 129, 131, 133, 368, 828, 835, 836, 839, 841, 848],
].map((ns) => ns.map((n) => numberedId('#' + n)!))

function legacyView(marks: Map<string, unknown>) {
  return legacyViews.find(
    (ids) =>
      marks.size + ids.length === 32 &&
      [...marks].every(([k, v]) => v === 'hide' && pickEdit(k) && !ids.includes(k)),
  )
}

export function readPickView(raw: string): string[] | undefined {
  const fail = () => Error('请选择镜语导出的选片清单或偏好 JSON。')
  if (raw.length > 1024 * 1024) throw fail()
  let data
  try {
    data = JSON.parse(raw)
  } catch {
    throw fail()
  }
  if (data?.format === 'framecue-picks/1') {
    if (data.marks && typeof data.marks === 'object' && !Array.isArray(data.marks))
      return legacyView(new Map(Object.entries(data.marks)))
    throw fail()
  }
  const ids = data?.ids
  if (
    data?.format !== 'framecue-view/1' ||
    !Array.isArray(ids) ||
    !ids.length ||
    ids.length > 20000 ||
    ids.some((id) => typeof id !== 'string' || !idPattern.test(id))
  )
    throw fail()
  return [...new Set<string>(ids)]
}

export type Mark = 'heart' | 'hide'
export type Wall = 'picks' | 'heart' | 'hide' | 'review'
export type Picks = ReturnType<typeof portraitMarks>
type Store = Pick<Storage, 'getItem' | 'setItem'>
export function portraitMarks(cache?: Store) {
  type State = Mark | 'hiddenHeart'
  const valid = (id: string, mark: unknown): mark is State =>
    idPattern.test(id) && (mark === 'heart' || mark === 'hide' || mark === 'hiddenHeart')
  let marks = new Map<string, State>()
  // Another tab can change this album while the wall is open. Overlay only
  // this window's unsaved changes (including removals) on the latest snapshot.
  const dirty = new Set<string>()
  let snapshot = ''
  let storage: Store | undefined
  try {
    storage = cache ?? globalThis.localStorage
  } catch {
    /* Storage may be unavailable in a local file or private tab. */
  }
  function refresh(key?: string | null) {
    if (key != null && key !== prefKey) return false
    if (!storage) return
    try {
      const raw = storage.getItem(prefKey) ?? ''
      if (raw === snapshot) return false
      if (raw.length >= 1024 * 1024) return
      const latest = new Map<string, State>()
      for (const [id, mark] of Object.entries(JSON.parse(raw || '{}'))) {
        if (valid(id, mark)) latest.set(id, mark)
      }
      for (const id of dirty) {
        const value = marks.get(id)
        if (value) latest.set(id, value)
        else latest.delete(id)
      }
      marks = latest
      snapshot = raw
      return true
    } catch {
      // Do not overwrite other windows' preferences if we cannot read them.
      return
    }
  }
  refresh()
  const write = (changed: Iterable<string>) => {
    for (const id of changed) dirty.add(id)
    try {
      if (!storage || refresh() === undefined) return false
      const raw = JSON.stringify(Object.fromEntries(marks))
      if (raw !== snapshot) storage.setItem(prefKey, raw)
      snapshot = raw
      dirty.clear()
      return true
    } catch {
      return false
    }
  }
  return {
    refresh,
    oldFilter: () => legacyView(marks),
    restoreFilter() {
      refresh()
      const view = legacyView(marks)
      if (!view) return
      const removed = [...marks.keys()]
      marks.clear()
      return { view, stored: write(removed) }
    },
    backup() {
      refresh()
      return JSON.stringify({ format: 'framecue-picks/1', marks: Object.fromEntries(marks) }, null, 2)
    },
    merge(raw: string) {
      const fail = () => new Error('请使用镜语导出的选片偏好 JSON。')
      if (raw.length > 1024 * 1024) throw fail()
      let parsed
      try {
        parsed = JSON.parse(raw)
      } catch {
        throw fail()
      }
      const obj = parsed?.marks
      if (parsed?.format !== 'framecue-picks/1' || !obj || typeof obj !== 'object' || Array.isArray(obj))
        throw fail()
      refresh()
      const fresh = new Map<string, State>()
      for (const [id, mark] of Object.entries(obj)) {
        if (!valid(id, mark)) throw fail()
        if (!marks.has(id)) fresh.set(id, mark)
      }
      if (marks.size + fresh.size > 20000) throw fail()
      for (const [id, mark] of fresh) marks.set(id, mark)
      return { added: fresh.size, stored: write(fresh.keys()) }
    },
    get: (id: string) => {
      const mark = marks.get(id)
      return mark === 'hiddenHeart' ? 'hide' : mark
    },
    toggle(id: string, mark: Mark) {
      if (!idPattern.test(id)) return false
      refresh()
      const before = marks.get(id)
      if (before === 'hiddenHeart') marks.set(id, 'heart')
      else if (before === 'heart' && mark === 'hide') marks.set(id, 'hiddenHeart')
      else if (before === mark) marks.delete(id)
      else marks.set(id, mark)
      return write([id])
    },
  }
}
// Split long shoots for browsing only, without changing the sequence
// navigation or the original series_id in any archive.
export function chapter(c: PackCard) {
  if (c.series_id !== 'TW20240630PCE') return ''
  if (/俯卧|趴卧|仰卧/.test(c.action)) return '卧姿'
  const scene = c.scene ?? ''
  if (scene.includes('书架')) return '书架'
  if (/织|壁毯|软垫|靠枕|靠垫/.test(scene)) return '暖灯'
  if (scene.includes('石沿')) return /侧立|回望|回头|回看|侧身|侧脸/.test(c.action) ? '回眸' : '竹帘'
  return '和室'
}
export function groupId(c: PackCard) {
  const part = chapter(c)
  return part ? c.series_id + '/' + part : c.series_id
}
export function visibleChoices(
  choices: Choice[],
  prefs: Picks,
  wall: Wall,
  query = '',
  theme = '',
  series = '',
  scope: PickScope | string[] = 'focus',
) {
  const terms = splitTerms(query)
  const listed = Array.isArray(scope) ? new Map(scope.map((id, i) => [id, i])) : undefined
  const found = choices.filter(({ id, category, card: c, limbs, guide, pack }) => {
    const mark = prefs.get(id)
    const check = pickReview(id)
    if (wall === 'picks') {
      if (mark === 'hide' || check?.pending) return false
      if (listed) {
        if (!listed.has(id)) return false
      } else {
        const edit = pickEdit(id)
        const pinned = mark === 'heart' && (scope === 'focus' || scope === 'all')
        if (!pinned && (!category || (scope !== 'all' && edit?.scope !== scope))) return false
      }
    } else if (wall === 'review') {
      if (!check?.pending || mark === 'hide' || !category) return false
    } else if (mark !== wall) return false
    if (
      terms.some(
        (t) => /^(?:portrait-pack-)?\d{3}$/.test(t) && t !== pack && t !== 'portrait-pack-' + pack,
      )
    )
      return false
    if ((theme && theme !== category) || (series && series !== groupId(c))) return false
    return (
      !terms.length ||
      matchesPhoto(
        c,
        terms.filter((t) => t !== pack && t !== 'portrait-pack-' + pack),
        [
          id,
          c.series_id,
          c.action,
          c.scene,
          c.clothing,
          c.framing,
          c.view,
          c.terms,
          category,
          chapter(c),
          check?.note ?? '',
        ].join(' '),
        id,
        limbs,
        guide,
      )
    )
  })
  return listed ? found.sort((a, b) => listed.get(a.id)! - listed.get(b.id)!) : found
}
export function groupChoices(items: Choice[], stack = true) {
  const groups = new Map<string, Choice[]>()
  for (const item of items) {
    const key = stack ? groupId(item.card) : item.id
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push(item)
  }
  return [...groups.values()]
}
