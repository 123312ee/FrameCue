import { actionParts, type Part } from './catalog.ts'
import { option, problems, prompt, fixSome, type Lock, type Recipe } from './engine.ts'
import { compatible } from './support.ts'
import { details } from './wardrobe.ts'
import { hasLockedAnkle } from './rig-edits.ts'
import { selectEntry, selectLook, type Pack } from './packs.ts'

export const mixes = {
  all: '整组搭配',
  indoor: '室内人像',
  outfit: '只换穿搭',
  pose: '只换动作',
  scene: '只换场景',
  personal: '我的图卡',
} as const
export type Mix = keyof typeof mixes
export type Batch = { seed: string; mode: Mix; page: number; list: Recipe[]; total: number }
export function randomSeed() {
  return String(100000 + Math.floor(Math.random() * 900000))
}

/** A stable PRNG for catalog ordering. Independent of any image model. */
export function randomFor(key: string) {
  let state = 0
  for (const code of key) state = (Math.imul(state, 31) + code.codePointAt(0)!) >>> 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}
export function shuffled<T>(pool: readonly T[], rng = Math.random) {
  const order = [...pool]
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return order
}
const keyOf = (r: Recipe) => prompt(r).positive.normalize('NFKC').replace(/\s+/g, '')
const oneField = (mode: Mix) => mode === 'outfit' || mode === 'pose' || mode === 'scene'
export function batch(
  r: Recipe,
  pack: Pack,
  locks: Set<Lock>,
  seed: string,
  mode: Mix,
  page = 0,
  size = 6,
): Batch {
  size = Number.isSafeInteger(size) && size > 0 ? size : 6
  page = Number.isFinite(page) ? Math.trunc(page) : 0
  const views: Recipe[] = []
  r = { ...r, edit: undefined }
  const rng = randomFor(seed.trim() + '|' + mode)
  const single = oneField(mode)
  const pool = single
    ? pack.entries.filter((x) => x.kind === mode && !x.data.manualOnly)
    : pack.looks.filter(
        (x) =>
          !x.manualOnly &&
          (mode !== 'indoor' || x.pose.indoor) &&
          (mode !== 'personal' || x.pose.source === 'import'),
      )
  const seen = new Set([keyOf(r)])
  const ankleLocked = hasLockedAnkle(r)
  if (ankleLocked) locks = new Set<Lock>([...locks, ...actionParts, 'frame', 'angle', 'build'])
  const lockPose = actionParts.some((k) => locks.has(k))
  const unchanged = new Set<Lock>(locks)
  if (single) for (const k of details) unchanged.add(k)
  if (mode === 'outfit' || mode === 'scene') {
    // A visual change must not replace a gesture as a side effect of running the fixer.
    for (const k of actionParts) unchanged.add(k)
  }
  for (const item of shuffled([...pool], rng)) {
    let n: Recipe
    if ('kind' in item) {
      if (item.kind === 'pose' ? lockPose : locks.has(item.kind)) continue
      n = selectEntry(r, item, locks)
      if (item.kind === 'pose' && !locks.has('mood')) n.parts.mood = r.parts.mood
    } else {
      if (locks.has('scene') && item.scene.data.zh !== option(r, 'scene').zh) continue
      if (locks.has('outfit') && item.outfit.data.zh !== option(r, 'outfit').zh) continue
      // An ankle pin keeps the live rig, even when its ID is absent from the outfit book.
      if (lockPose && !ankleLocked && r.custom.pose && r.custom.pose.code !== item.pose.data.code)
        continue
      n = selectLook(r, item, locks)
    }
    n = fixSome(n, unchanged)
    if (!compatible(n) || problems(n).length) continue
    if (
      [...unchanged].some((k) =>
        k === 'ratio'
          ? r.ratio !== n.ratio
          : r.parts[k] !== n.parts[k] || option(r, k as Part).zh !== option(n, k as Part).zh,
      )
    )
      continue
    const txt = keyOf(n)
    if (seen.has(txt)) continue
    seen.add(txt)
    views.push(n)
  }
  const total = views.length,
    pos = Math.max(0, Math.min(page, Math.ceil(total / size) - 1))
  return { seed, mode, page: pos, list: views.slice(pos * size, (pos + 1) * size), total }
}

// Keep escaped commas and nested weighting syntax intact. A tag can only be
// removed or reweighted after the editor has explicitly been opened.
export type Token = { text: string; active: boolean; weight: number; duplicate: boolean }
export function markDuplicates(tokens: Token[]) {
  const seen = new Set<string>()
  for (const token of tokens) {
    const key = token.text.toLowerCase().replace(/[_\s]+/g, ' ')
    token.duplicate = token.active && seen.has(key)
    if (token.active) seen.add(key)
  }
  return tokens
}
export function parseTags(text: string): Token[] {
  const tokens: Token[] = []
  let word = '',
    level = 0,
    escape = false
  const emit = () => {
    const item = word.trim()
    word = ''
    if (!item) return
    tokens.push({ text: item, active: true, weight: 1, duplicate: false })
  }
  for (const c of text) {
    if (escape) {
      word += c
      escape = false
      continue
    }
    if (c === '\\') escape = true
    else if ('([{<'.includes(c)) level++
    else if (')]}>'.includes(c)) level = Math.max(0, level - 1)
    if (c === ',' && !level) emit()
    else word += c
  }
  emit()
  return markDuplicates(tokens)
}
export function renderTags(tokens: Token[]) {
  return tokens
    .filter((t) => t.active)
    .map((t) => (t.weight === 1 ? t.text : `(${t.text}:${t.weight.toFixed(1)})`))
    .join(', ')
}
