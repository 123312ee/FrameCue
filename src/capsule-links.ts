import { castFor, casts } from './phone.ts'
import { type Locks, type Capsule, applyCapsule, dayLooks, eveningLooks } from './mixes.ts'
import { designFor } from './closet.ts'
import { eveningPoses, rigPresets } from './rig-presets.ts'
import { templates, templateShot, type Template } from './templates.ts'
import type { Shot } from './stage.ts'
import type { Pack } from './packs.ts'
import { editingLens, differences } from './editing-view.ts'

// Equality here means “candidate for comparison”, never “same shot”.
export function sourceKey(night: boolean, pose: string, scene: string, items: string[]) {
  return JSON.stringify([night, pose, scene, items.slice().sort()])
}
function row(look: Capsule, index: number) {
  const { pose, place, night } = look
  const pieces = Object.values(look.closet.pieces)
  const key = sourceKey(
    night,
    pose,
    place,
    pieces.map((p) => p.id),
  )
  const name = (night ? eveningPoses : rigPresets).find((p) => p.id === pose)?.name
  const cast = castFor(pose)
  const group = night ? (casts[cast] ?? '私房系列') : '城市假日'
  const id = 'set-' + Number(night) + '-' + index
  const summary = [name, ...pieces.map((p) => designFor(p).name)].filter(Boolean).join(' · ')
  const words = [id, look.name, group, summary, pose, place, cast >= 0 ? '素人感 随拍' : '']
    .join(' ')
    .toLowerCase()
  return { look, index, key, id, group, summary, words, rank: cast < 0 ? 0 : cast < 3 ? 2 : 1 }
}
export type LookRow = ReturnType<typeof row>
const cache = new Map<boolean, LookRow[]>()
export function capsuleRows(night: boolean) {
  if (!cache.has(night)) {
    const list = (night ? eveningLooks : dayLooks).map(row)
    if (night) list.sort((a, b) => b.rank - a.rank)
    cache.set(night, list)
  }
  return cache.get(night)!
}
export function lookMatches(entry: LookRow, query: string) {
  return query
    .toLowerCase()
    .split(/[\s，,+＋、]+/)
    .every((s) => entry.words.includes(s))
}
function templateKey(t: Template) {
  return sourceKey(
    t.night,
    t.pose.id,
    t.scene.data.code,
    t.clothing.map((g) => g.id),
  )
}
function byKey<T>(list: T[], key: (item: T) => string) {
  const groups = new Map<string, T[]>()
  for (const item of list) {
    const k = key(item)
    if (!groups.has(k)) groups.set(k, [])
    groups.get(k)!.push(item)
  }
  return groups
}
function connect(night: boolean) {
  return {
    originals: byKey(capsuleRows(night), (e) => e.key),
    matches: byKey(
      templates(night).filter((t) => !t.variation),
      templateKey,
    ),
  }
}
const links = new Map<boolean, ReturnType<typeof connect>>()
function index(night: boolean) {
  if (!links.has(night)) links.set(night, connect(night))
  return links.get(night)!
}
export const linksFor = (e: LookRow) => index(e.look.night).matches.get(e.key) ?? []
export const capsuleFor = (t: Template) =>
  !t.variation ? index(t.night).originals.get(templateKey(t))?.[0] : undefined

export function appliedLook(row: LookRow, work: Shot, locks: Locks, only: boolean, pack: Pack): Shot {
  const recipe = applyCapsule(work.recipe, row.look, locks, only)
  return { recipe, orbit: only || locks.has('pose') ? editingLens(work, recipe, pack) : undefined }
}
export function shotPair(t: Template, work: Shot, locks: Locks, pack: Pack) {
  const row = capsuleFor(t)
  if (!row) return
  const original = appliedLook(row, work, locks, false, pack)
  const template = templateShot(t, work, locks, 'all', pack)
  return { row, original, template, changes: differences(original, template) }
}
