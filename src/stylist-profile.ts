import { actionParts } from './catalog.ts'
import { extensionKeys, matchingPose, type Custom, type Extend, type Recipe } from './engine.ts'
import type { Entry } from './packs.ts'

export type Vote = -1 | 0 | 1
export type Preferences = ReadonlyArray<{ key: string; value: -1 | 1 }>
const historyLimit = 64
const validKey = /^[0-9a-f]{40}$/

// A local dictionary key, not a secret or an anonymous identifier. Do not store
// card text, freeform prompts, picture URLs, file names, or browsing history.
function token(kind: Extend, base: number, data?: Custom, edit = '') {
  const text = kind + (data ? [data.code, data.zh, data.en].join('\n') : ':' + base) + edit
  let hash = 2166136261
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619)
  return (hash >>> 0).toString(16).padStart(8, '0')
}

export function cardId(x: Entry) {
  return token(x.kind, x.base, x.builtin ? undefined : x.data)
}

export function recipeId(r: Recipe, kind: Extend) {
  if (kind !== 'pose') return token(kind, r.parts[kind], r.custom[kind])
  const index = matchingPose(r)
  const edit = r.custom.pose?.headEdited
    ? ':' + r.parts.head
    : !r.custom.pose && index < 0
      ? ':' + actionParts.map((k) => r.parts[k]).join('.')
      : ''
  return token(kind, index, r.custom.pose, edit)
}

function lookKey(r: Recipe) {
  return extensionKeys.map((k) => recipeId(r, k)).join('')
}

export function readPreferences(raw?: unknown): Preferences {
  if (!Array.isArray(raw)) return []
  const byKey = new Map<string, -1 | 1>()
  for (const row of raw.slice(-historyLimit)) {
    if (!row || typeof row.key !== 'string' || !validKey.test(row.key)) continue
    if (row.value !== -1 && row.value !== 1) continue
    byKey.delete(row.key)
    byKey.set(row.key, row.value)
  }
  return Array.from(byKey, ([key, value]) => ({ key, value }))
}

export function rateLook(p: Preferences, r: Recipe, value: Vote): Preferences {
  const key = lookKey(r)
  const next = p.filter((row) => row.key !== key)
  if (value === 1 || value === -1) next.push({ key, value })
  return next.slice(-historyLimit)
}

export function ratingOf(p: Preferences, r: Recipe): Vote {
  const key = lookKey(r)
  return p.find((row) => row.key === key)?.value ?? 0
}

export function preferenceCount(p: Preferences) {
  const likes = p.filter((x) => x.value === 1).length
  return { likes, dislikes: p.length - likes }
}

// Explicit ratings affect the five selected cards. The strongest evidence is
// always the complete look. One dislike cannot ban an individual ingredient.
export function signals(p: Preferences, exclude?: ReadonlySet<string>) {
  const score = new Map<string, number>()
  const recent = new Map<string, number>()
  const skip = new Set(exclude)
  function add(map: Map<string, number>, key: string, value: number) {
    if (!validKey.test(key)) return
    for (let i = 0; i < key.length; i += 8) {
      const id = key.slice(i, i + 8)
      map.set(id, (map.get(id) ?? 0) + value)
    }
  }
  for (const { key, value } of p) {
    add(score, key, value)
    skip.add(key)
  }
  for (const key of exclude ?? []) add(recent, key, 1)
  return { score, recent, skip }
}
