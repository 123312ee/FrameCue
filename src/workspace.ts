import { sameData } from './same-data.ts'
import { withCast } from './cast.ts'
import { withPlaces } from './places.ts'
import {
  firstLook,
  type Locks,
  type Zone,
  dayLooks,
  eveningLooks,
  restricted,
  applyCapsule,
  respectPins,
} from './mixes.ts'
import {
  exportSaved,
  readSaved,
  savedLanguage,
  snapshot,
  type Saved,
  type Language,
  type Recipe,
  type Lock,
  titleFor,
  prompt,
} from './engine.ts'
import { shuffled, type Mix } from './mix.ts'
import { actionParts, type Part } from './catalog.ts'
import { hasLockedAnkle } from './rig-edits.ts'
import { unsafeText } from './plan-options.ts'
import { selectEntry, shuffleWithCards, type Pack } from './packs.ts'
import { catalog } from './library.ts'
import { loadShelf } from './closet-shelf.ts'
import { changeCloset } from './closet.ts'
import { initShelf } from './shelf.ts'
import { compose, type Shot } from './stage.ts'

const namespace = 'framecue.core.v1.'
const groups: Record<Zone, Part[]> = {
  face: ['face', 'hair', 'build', 'mood'],
  outfit: ['outfit', 'shoes', 'hosiery', 'cover', 'fabric', 'panel'],
  pose: [...actionParts, 'frame', 'angle'],
  scene: ['scene', 'style', 'light'],
}
export function fixed(locks: Locks) {
  const out = new Set<Lock>(['ratio'])
  for (const k of locks) for (const p of groups[k]) out.add(p)
  return out
}
const choice = <T>(list: T[], rng: () => number) => list[Math.floor(rng() * list.length)]
export function surprise(r: Recipe, pack: Pack, night: boolean, locks: Locks, rng = Math.random) {
  if (locks.size === 4) throw Error('先解锁一个分类，再换搭配')
  const ankleLocked = hasLockedAnkle(r)
  if (ankleLocked) locks = new Set(locks).add('pose')
  const keys = fixed(locks)
  // Changing body proportions also moves the ankle even with identical joint offsets.
  if (ankleLocked) keys.add('build')
  if (!night && rng() < 0.66) {
    const fresh = shuffleWithCards(r, pack, keys, rng)
    if (!locks.has('outfit')) return respectPins(r, fresh)
    return fresh
  }
  const list = night ? eveningLooks : dayLooks
  const next = choice(
    list.filter((x) => !r.custom.pose?.code.endsWith(x.pose)),
    rng,
  )
  let out = applyCapsule(r, next, locks)
  if (!locks.has('face')) {
    for (const k of ['face', 'hair'] as const)
      out = selectEntry(
        out,
        choice(
          pack.entries.filter((x) => x.kind === k),
          rng,
        ),
        keys,
      )
  }
  return out
}
export function nightBatch(r: Recipe, locks: Locks, mode: Mix, rng = Math.random) {
  const pinned = new Set(locks)
  if (hasLockedAnkle(r)) pinned.add('pose')
  for (const k of ['outfit', 'pose', 'scene'] as const) if (mode !== 'all' && mode !== k) pinned.add(k)
  if (pinned.has('outfit') && pinned.has('pose') && pinned.has('scene')) return []
  const key = (x: Recipe) => prompt({ ...x, edit: undefined }).positive
  const seen = new Set([key(r)])
  const options: Recipe[] = []
  for (const look of shuffled(eveningLooks, rng)) {
    const next = applyCapsule(r, look, pinned),
      id = key(next)
    if (seen.has(id)) continue
    seen.add(id)
    options.push(next)
    if (options.length === 6) break
  }
  return options
}
export function loadSaves(key: string): Saved[] {
  const raw = localStorage.getItem(namespace + key)
  return raw ? readSaved(JSON.parse(raw)) : []
}
function store(name: string, data: Saved[]) {
  if (unsafeText(data)) throw Error('内容可能包含密钥，请移除后再保存')
  if (!data.length) localStorage.removeItem(namespace + name)
  else {
    const value = exportSaved(data)
    readSaved(JSON.parse(value))
    localStorage.setItem(namespace + name, value)
  }
}
function ensurePublic(item: Saved) {
  if (item.private || restricted(item.recipe)) throw Error('请先进入成人专区再打开这份方案')
}
export function tidy(shot: Shot, night: boolean): Shot {
  const r = shot.recipe
  if (!night && restricted(r)) throw Error('请先进入成人专区再打开这份方案')
  if (night && r.subject && !/^一位\s*2[0-5]\s*岁的亚洲成年女性$/.test(r.subject))
    throw Error('私房搭配限 20 至 25 岁的成年模特')
  return shot
}
export class Studio {
  work: Shot
  past: Shot[] = []
  future: Shot[] = []
  locks: Locks = new Set()
  lang: Language = 'zh'
  pack: Pack
  s = initShelf()
  hearts = new Set<string>()
  saved: Saved[] = []
  private name: string
  private stamp: string | null = null
  notice = ''
  readonly night: boolean
  constructor(night: boolean, pack = catalog()) {
    this.night = night
    this.name = night ? 'private' : 'regular'
    this.pack = withCast(withPlaces(pack))
    this.s = initShelf(night)
    this.work = { recipe: { ...firstLook(night), rich: true } }
    try {
      const list = loadSaves(this.name)
      if (!night) list.forEach(ensurePublic)
      this.saved = list
      this.stamp = localStorage.getItem(namespace + this.name)
      this.hearts = new Set(JSON.parse(localStorage.getItem(namespace + this.name + '.hearts') || '[]'))
      if (!night) {
        const last = loadSaves('draft')[0]
        if (last) this.open(last, false)
      }
    } catch {
      this.notice = '无法读取本地记录，本次仍可创作和导出。'
    }
  }
  get r() {
    return this.work.recipe
  }
  capture(title = titleFor(this.r)) {
    if (!title.trim()) throw Error('给这套方案取个名字')
    const item = snapshot(this.r, this.r.edit?.lang ?? this.lang, title, fixed(this.locks))
    if (this.night) item.private = true
    else if (this.work.reference && !this.work.reference.code.startsWith('session-'))
      item.reference = { ...this.work.reference }
    if (this.work.orbit) item.orbit = structuredClone(this.work.orbit)
    if (unsafeText(item)) throw Error('内容可能包含密钥或控制字符，请先检查')
    return item
  }
  remember() {
    if (this.night) return
    try {
      store('draft', [this.capture()])
    } catch {
      this.notice = '本地草稿保存失败，请导出方案保留修改。'
    }
  }
  legacy() {
    if (this.night) return
    const raw = localStorage.getItem('framecue.saved.1')
    const old = loadShelf()
    const plans = raw ? readSaved(JSON.parse(raw)) : []
    for (const c of old.items)
      plans.push(snapshot(changeCloset(firstLook(false), c.data), 'zh', c.title))
    const seen = new Set(this.saved.map((x) => JSON.stringify(x)))
    const next = plans.filter((p) => !seen.has(JSON.stringify(p)))
    if (next.length) this.save([...next, ...this.saved])
    const oldStars = JSON.parse(localStorage.getItem('framecue.favorites.1') || '[]')
    if (Array.isArray(oldStars)) for (const x of oldStars) if (typeof x === 'string') this.hearts.add(x)
    for (const x of old.stars) this.hearts.add('wear-' + x)
    localStorage.setItem(namespace + this.name + '.hearts', JSON.stringify([...this.hearts]))
    return next.length
  }
  save(list: Saved[]) {
    if (list.length > 500) throw Error('最多保存 500 套，请先导出归档')
    if (localStorage.getItem(namespace + this.name) !== this.stamp) {
      const changed = loadSaves(this.name)
      if (!this.night) changed.forEach(ensurePublic)
      this.saved = changed
      this.stamp = localStorage.getItem(namespace + this.name)
      throw Error('本机方案有更新，已重新读取。请重新打开「我的方案」再操作。')
    }
    if (!this.night) list.forEach(ensurePublic)
    else list = list.map((item) => ({ ...item, private: true }))
    for (const item of list) tidy(item, this.night)
    store(this.name, list)
    this.stamp = localStorage.getItem(namespace + this.name)
    this.saved = list
  }
  heart(id: string) {
    this.hearts.has(id) ? this.hearts.delete(id) : this.hearts.add(id)
    try {
      localStorage.setItem(namespace + this.name + '.hearts', JSON.stringify([...this.hearts]))
    } catch {
      this.notice = '本次收藏仅在本页保留'
    }
  }
  open(item: Saved, push = true) {
    if (!this.night) ensurePublic(item)
    const { recipe, orbit, reference } = structuredClone(item)
    tidy({ recipe, orbit }, this.night)
    if (orbit) compose({ recipe, orbit }, this.pack, 380, true)
    this.lang = savedLanguage(item)
    this.locks = new Set(
      (Object.keys(groups) as Zone[]).filter((k) => groups[k].every((p) => item.locks?.includes(p))),
    )
    const work = { recipe, orbit, ...(!this.night && reference && { reference }) }
    if (push) this.commit(work, true)
    else this.work = work
  }
  commit(next: Shot, keepEdit = false) {
    const recipe = { ...next.recipe }
    if (!keepEdit) delete recipe.edit
    const after = tidy({ ...next, recipe }, this.night)
    if (sameData(this.work, after)) return false
    this.past.push(this.work)
    if (this.past.length > 60) this.past.shift()
    this.work = after
    this.future = []
    this.remember()
    return true
  }
  history(back: boolean) {
    const [take, put] = back ? [this.past, this.future] : [this.future, this.past]
    const shot = take.pop()
    if (!shot) return
    put.push(this.work)
    this.work = shot
    if (this.r.edit) this.lang = this.r.edit.lang
    this.remember()
  }
}
