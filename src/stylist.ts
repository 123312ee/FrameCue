import { actionParts, fields, poses } from './catalog.ts'
import {
  change,
  extensionKeys,
  fixSome,
  matchingPose,
  option,
  problems,
  prompt,
  type Extend,
  type Lock,
  type Recipe,
} from './engine.ts'
import { studioJoints } from './drawing.ts'
import { affinity, colorways } from './stylist-affinity.ts'
import { layers, lightFits, paletteFits, setLocation, supportName } from './stylist-accents.ts'
import { favoriteKey } from './library.ts'
import { randomFor } from './mix.ts'
import { selectEntry, type Pack } from './packs.ts'
import { compatible, need, place } from './support.ts'
import { details } from './wardrobe.ts'
import { cardId, recipeId, signals, type Preferences } from './stylist-profile.ts'
import {
  cameraFits,
  location,
  motionFit,
  movement,
  settingFit,
  wardrobe,
  type Card,
} from './stylist-fit.ts'

export {
  preferenceCount,
  rateLook,
  ratingOf,
  readPreferences,
  type Preferences,
  type Vote,
} from './stylist-profile.ts'

export { preferenceHints } from './stylist-affinity.ts'

export type Suggestion = { recipe: Recipe; key: string; title: string; reasons: string[] }
export type RecommendOptions = {
  locks?: ReadonlySet<Lock>
  keep?: ReadonlySet<Extend>
  favorites?: ReadonlySet<string>
  preferences?: Preferences
  seed?: string | number
  exclude?: ReadonlySet<string>
  count?: number
}
export type Recommendations = { items: Suggestion[]; notice: string; personalized: boolean }

const descending = (a: { score: number }, b: { score: number }) => b.score - a.score
const short = (s: string, n = 12) => (s.length > n ? s.slice(0, n - 1) + '…' : s)
const fitName = (name: string) => '「' + short(name) + '」'
const styleReset = { fabric: 0, cover: 0, panel: 0, hosiery: 0, shoes: 0 }

function asCurrent(r: Recipe, kind: Extend, cards: Card[]): Card {
  const id = recipeId(r, kind)
  const ref = cards.find(
    (c) => c.id === id || (c.data.code === r.custom[kind]?.code && c.data.zh === r.custom[kind]?.zh),
  )
  const base = kind === 'pose' ? matchingPose(r) : r.parts[kind]
  const value =
    kind === 'pose'
      ? { name: poses[base]?.name || '自定义动作', zh: '', ...need(r) }
      : { ...option(r, kind), ...(kind === 'scene' && place(r)) }
  return {
    id,
    base,
    group: ref?.group ?? '',
    context: ref?.context,
    data: r.custom[kind] ?? { code: '', ...value },
    score: 0,
    reason: '',
  }
}

type Layers = ReturnType<typeof layers>
type Row = {
  outfit: Card
  pose: ReturnType<typeof movement>
  scene: Card
  score: number
  story: string
}

// A bounded shortlist for each scene keeps work near O(scenes × (poses + outfits)).
// The specific garment constraints of each gesture are applied *before* truncation.
function pair(
  cards: Record<Extend, Card[]>,
  r: Recipe,
  locks: Set<Lock>,
  rng: () => number,
  breadth: number,
  set: Layers,
) {
  let conflict = ''
  const moves = cards.pose
    .map((c) => movement(c, r))
    .filter((m) => cameraFits(m, r, locks.has('frame'), locks.has('angle')))
    .filter((m) => {
      const reason = set.blocked(m)
      if (reason) conflict = reason
      return !reason
    })
    .filter((m) => !(locks.has('face') && m.item && ['back', 'occluded'].includes(m.data.view ?? '')))
  const locations = cards.scene
    .map(location)
    .filter((s) => set.light || !locks.has('light') || paletteFits(s, r.parts.light))
    .filter((s) => lightFits(set.light, s))
    .map((s) => setLocation(s, set))
  const clothes = cards.outfit
    .map(wardrobe)
    .filter((w) => !(w.pants && locks.has('hosiery') && r.parts.hosiery && r.parts.hosiery !== 11))
  const held = clothes.length === 1 && !clothes[0].item ? clothes[0] : undefined
  const rows: Row[] = []
  let supported = false
  for (const scene of locations) {
    const actions = []
    for (const pose of moves) {
      const why = motionFit(pose, scene)
      if (why === undefined) continue
      const exercise = pose.stretch && (held?.training || (!scene.item && scene.fitness))
      const affinity = supportName(pose, set) ? 3 : why ? 1.5 : pose.data.requires?.length ? 0.7 : 0
      const score = pose.score + rng() * 2 + affinity + (exercise ? 2.8 : 0)
      actions.push({ pose, score, why })
    }
    if (!actions.length) continue
    supported = true
    const dresses = []
    for (const outfit of clothes) {
      const why = settingFit(outfit, scene)
      if (why === undefined) continue
      const weather = scene.snow && !outfit.warm ? -4 : 0
      const context = !why && (outfit.armor || outfit.studio) && !scene.studio ? -2 : 0
      const fit = !outfit.item || !scene.item ? 5 : 1.8
      const score = outfit.score + rng() * 2 + (why ? fit : 0) + weather + context
      dresses.push({ outfit, score, why })
    }
    dresses.sort(descending)
    const cache = new Map<string, typeof dresses>()
    let used = 0
    for (const { pose, score, why } of actions.sort(descending)) {
      if (!cache.has(pose.fit)) {
        const fit = dresses.filter((d) => pose.wearable(d.outfit))
        if (pose.stretch || (pose.floor && !pose.item)) {
          const bonus = pose.stretch ? (!pose.item ? 5 : 1) : 1.8
          for (let i = 0; i < fit.length; i++) {
            const d = fit[i]
            if (d.outfit.training)
              fit[i] = {
                ...d,
                score: d.score + bonus,
                why: pose.stretch ? '练功或运动装方便伸展' : d.why,
              }
          }
          fit.sort(descending)
        }
        cache.set(pose.fit, fit.slice(0, breadth))
      }
      const allowed = cache.get(pose.fit)!
      if (!allowed.length) continue
      for (const d of allowed) {
        rows.push({
          outfit: d.outfit,
          pose,
          scene,
          score: scene.score + score + d.score + rng(),
          story: why || d.why,
        })
      }
      if (++used >= breadth) break
    }
  }
  let notice = ''
  if (!locations.length)
    notice = set.light
      ? '没有适合' + fitName(set.light.name) + '的场景，请更换布光'
      : !cards.scene[0].item
        ? '保留的场景与' + fitName(fields.light[r.parts.light].name) + '时段不符，请解锁光线或更换场景'
        : '请解锁光线，或更换场景'
  else if (!moves.length) notice = conflict || '请调整锁定的景别或机位'
  else if (!supported) {
    const support = cards.pose.length === 1 && cards.pose[0].data.supportZh
    notice = support ? '请更换场景，动作需要' + support.replace(/^有/, '') : '场景缺少动作支点，请换一项'
  } else if (!rows.length) notice = '穿搭和动作或场景不合，请放开一项'
  return { rows, notice }
}

function makeRecipe(
  r: Recipe,
  row: Row,
  face: Card,
  hair: Card,
  locks: Set<Lock>,
  styling: Pack['looks'][number]['styling'],
  set: Layers,
) {
  // Work only on a fresh copy. A hand-edited prompt must not mask a proposed
  // combination, and the proposal must not claim to be the original book page.
  let n = structuredClone(r)
  delete n.edit
  delete n.basedOn
  delete n.builtInBook
  if (row.outfit.item) {
    const style = { ...styleReset, ...styling }
    if (locks.has('frame') && r.parts.frame !== 1) {
      style.shoes = 0
      if (r.parts.frame !== 2 || style.hosiery >= 8) style.hosiery = 0
    }
    n = change(n, style, locks)
  }
  for (const c of [row.outfit, row.scene, row.pose, face, hair]) {
    if (c.item) n = selectEntry(n, c.item, locks)
  }
  if (!locks.has('light')) n.parts.light = row.scene.data.ambient ?? row.scene.base
  if (set.hidden && n.parts.frame === 3 && !locks.has('frame')) n.parts.frame = 0
  // A repair may widen the shot or adjust accessories. Never swap a gesture
  // (e.g. replace a pocket with a hand on the waist) behind the card's label.
  n = fixSome(n, new Set<Lock>([...locks, ...actionParts]))
  if (!compatible(n) || problems(n).length || (set.hidden && n.parts.frame === 3)) return
  // The 3D rig knows when a deep bend hides the face from this angle.
  // Favour a visible face. A retained pose and camera always take priority.
  const pose = n.custom.pose
  if (pose?.view === 'front' && pose.fixedShot && !studioJoints(n)[0].v) {
    if (!locks.has('angle') && !pose.fixedAngle) {
      for (const angle of [0, 1, 2]) {
        if (studioJoints({ ...n, parts: { ...n.parts, angle } })[0].v) {
          n.parts.angle = angle
          return n
        }
      }
    }
    if (row.pose.item && locks.has('face')) return 'hidden'
  }
  return n
}

function explain(row: Row, face: Card, hair: Card, r: Recipe, set: Layers) {
  const { outfit, scene, pose, story } = row
  const ranked = [outfit, pose, scene, face, hair]
  const reason = ranked.find((c) => c.reason)?.reason
  const similar = ranked.find((c) => c.similar)?.similar
  const support = pose.data.supportZh
  const furniture = supportName(pose, set)
  const space = furniture
    ? fitName(furniture) + '支撑动作'
    : pose.floor
      ? '平整地面可支撑身体'
      : support && support.length <= 16
        ? (support.startsWith('有') ? '场景' : '') + support
        : ''
  const pockets = pose.pockets ? '插袋动作配有口袋的衣服' : ''
  // When a custom scene supplies its own light, the prompt uses the scene's
  // sentence. Its numeric ambient index is only a fallback drawing palette.
  const ambient = r.custom.scene?.ambient === r.parts.light
  const light = set.light
    ? '沿用' + fitName(set.light.name) + '布光'
    : ambient
      ? (scene.data.zh
          .split(/[，。]/)
          .reverse()
          .find((s) => s.length >= 5 && s.length <= 22 && /光|灯|照|影|晚霞|晨曦|斜阳|夕阳/.test(s)) ??
        '沿用' + short(scene.data.name, 9) + '的现场光')
      : short(scene.data.name, 9) + '配' + fields.light[r.parts.light].name
  const camera =
    r.parts.frame === 1 && r.parts.shoes
      ? '全身取景保留鞋履细节'
      : pose.data.fixedShot
        ? '按' + fields.frame[r.parts.frame].name + '构图展示动作'
        : ''
  const hints = [
    furniture && space,
    set.light && light,
    reason,
    similar,
    story,
    pockets,
    space,
    camera,
    light,
  ]
  return [...new Set(hints.filter((s): s is string => !!s))].slice(0, 3)
}

/** Pure and local. Callers choose whether to supply explicit feedback, when to
 * persist it, and when a suggestion should replace a draft. */
export function recommend(r: Recipe, pack: Pack, opt: RecommendOptions = {}): Recommendations {
  const limit = opt.count && Number.isSafeInteger(opt.count) ? Math.min(Math.max(opt.count, 1), 12) : 3
  const locks = new Set(opt.locks)
  for (const k of opt.keep ?? []) {
    if (k === 'pose') for (const part of actionParts) locks.add(part)
    else locks.add(k)
  }
  if (locks.has('outfit')) for (const part of details) locks.add(part)
  const fixed = (k: Extend) =>
    k === 'pose' ? actionParts.some((part) => locks.has(part)) : locks.has(k)
  if (extensionKeys.every(fixed))
    return { items: [], notice: '全部已保留，请放开至少一项', personalized: false }
  const set = layers(r)
  if (locks.has('frame') && r.parts.frame === 3 && set.hidden)
    return {
      items: [],
      notice: '近景会隐藏' + fitName(set.hidden.name) + '，请解锁景别',
      personalized: false,
    }
  // A locked accessory outside a locked crop cannot be rescued by any card.
  if (
    locks.has('frame') &&
    r.parts.frame !== 1 &&
    ((locks.has('shoes') && r.parts.shoes) ||
      (locks.has('hosiery') && [8, 9, 10].includes(r.parts.hosiery)))
  ) {
    return { items: [], notice: '鞋袜需要全身取景，请解锁景别', personalized: false }
  }
  const rng = randomFor('stylist|' + String(opt.seed ?? 0))
  const { score, recent, skip } = signals(opt.preferences ?? [], opt.exclude)
  const cards: Record<Extend, Card[]> = { face: [], hair: [], outfit: [], pose: [], scene: [] }
  const traits = opt.preferences?.length || opt.favorites?.size ? affinity() : undefined
  const related = new Set<string>()
  let personalized = false
  for (const item of pack.entries) {
    const { base, group, data, kind } = item
    if (data.manualOnly) continue
    const id = cardId(item)
    const votes = score.get(id) ?? 0
    const favorite = !!opt.favorites?.has(favoriteKey(item))
    if (!fixed(kind) && (votes || favorite)) personalized = true
    if (traits && (favorite || votes)) traits.record(item, votes, favorite)
    if (favorite || votes > 0) related.add(kind + '|' + group)
    const bonus =
      Math.sign(votes) * Math.min(4.5, 2.8 * Math.sqrt(Math.abs(votes))) + (favorite ? 4.2 : 0)
    const reason = favorite
      ? '你收藏了' + fitName(data.name)
      : votes > 0
        ? '你喜欢过' + fitName(data.name)
        : ''
    const penalty = Math.min(5, (recent.get(id) ?? 0) * 1.8)
    cards[kind].push({
      id,
      item,
      context: item.context,
      data,
      base,
      group,
      score: Math.min(6, bonus) - penalty,
      reason,
    })
  }
  let original = ''
  for (const k of extensionKeys) {
    const active = asCurrent(r, k, cards[k])
    original += active.id
    if (fixed(k) || !cards[k].length) {
      cards[k] = [active]
      continue
    }
    for (const c of cards[k]) {
      if (traits && (k === 'outfit' || k === 'pose')) traits.adjust(c)
      // Related preferences and the current card are soft signals, not filters.
      if (c.group !== '经典六款' && k !== 'face' && k !== 'hair') {
        if (c.group === active.group) c.score += 0.8
        if (related.has(k + '|' + c.group)) c.score += 0.85
      }
      if (c.base === active.base) c.score += 0.35
      if (c.id === active.id) c.score -= 1.4
      c.score += rng() * 1.8
    }
  }
  skip.add(original)
  const free = extensionKeys.filter((k) => cards[k].length > 1)
  const breadth =
    free.length === 1
      ? cards[free[0]].length
      : Math.max(5, Math.min(limit + 5, limit + 2 + Math.ceil(Math.sqrt(opt.exclude?.size ?? 0))))
  const { rows, notice } = pair(cards, r, locks, rng, breadth, set)
  if (!rows.length) return { items: [], notice, personalized }
  const style = new Map(
    pack.looks.filter((x) => !x.manualOnly && x.styling).map((x) => [cardId(x.outfit), x.styling]),
  )
  const items: Suggestion[] = []
  // A hidden face at a fixed angle cannot be rescued by changing clothes or scenery.
  const hidden = new Set<Row['pose']>()
  const prompts = new Set([prompt({ ...r, edit: undefined }).positive])
  const used = new Set<string>()
  const props = new Set<number>()
  const shownFamilies = new Set<number>()
  const rank = (c: Card) => c.score - (used.has(c.id) ? 9 : 0)
  const rankRow = (x: Row) =>
    x.score -
    (used.has(x.outfit.id) ? 9 : 0) -
    (used.has(x.pose.id) ? 9 : 0) -
    (used.has(x.scene.id) ? 9 : 0) -
    (props.has(x.pose.prop) ? 2 : 0)
  for (let i = 0; i < limit; i++) {
    // Re-rank after each selection to vary the actual cards on this page.
    for (const k of ['face', 'hair'] as const) cards[k].sort((a, b) => rank(b) - rank(a))
    if (!i) rows.sort(descending)
    else rows.sort((a, b) => rankRow(b) - rankRow(a))
    let found = false
    next: for (const row of rows) {
      if (hidden.has(row.pose)) continue
      const bodyKey = row.outfit.id + row.pose.id + row.scene.id
      for (const face of cards.face)
        for (const hair of cards.hair) {
          const key = face.id + hair.id + bodyKey
          if (skip.has(key)) continue
          const n = makeRecipe(r, row, face, hair, locks, style.get(row.outfit.id), set)
          if (n === 'hidden') {
            hidden.add(row.pose)
            continue next
          }
          if (!n) continue next
          if (face.item && hair.item && !locks.has('build'))
            n.parts.build = Math.floor(rng() * fields.build.length)
          const text = prompt(n).positive
          if (prompts.has(text)) continue
          prompts.add(text)
          const selected = [row.outfit, row.pose, row.scene, face, hair]
          const appearance = [face, hair].filter(
            (c) => c.item && !original.startsWith(c.id, c === face ? 0 : 8),
          )
          const title =
            original.slice(16) === bodyKey && appearance.length
              ? appearance.map((c) => short(c.data.name)).join(' · ')
              : short(row.outfit.data.name, 18)
          items.push({ recipe: n, key, title, reasons: explain(row, face, hair, n, set) })
          // The first pick keeps its full preference weight. Give a different
          // cut a chance next, while still allowing a second color if needed.
          if (i + 1 < limit && row.outfit.item) {
            const variants = colorways(row.outfit.item)
            if (variants && !shownFamilies.has(variants)) {
              shownFamilies.add(variants)
              for (const other of rows) {
                if (other.outfit.item && colorways(other.outfit.item) === variants) other.score -= 6
              }
            }
          }
          if (row.pose.prop) props.add(row.pose.prop)
          for (const c of selected) used.add(c.id)
          skip.add(key)
          found = true
          break next
        }
    }
    if (!found) break
  }
  const message = !items.length
    ? hidden.size
      ? '机位挡住了脸，请解锁机位或更换动作'
      : opt.exclude?.size
        ? '本轮已看完，试试放开保留项'
        : fixed('pose') && !fixed('scene') && need(r)?.supportZh
          ? '没有其他场景满足动作支点'
          : '没有可用的新搭配，请检查锁定项'
    : items.length < limit
      ? '仅找到 ' + items.length + ' 套符合条件的搭配'
      : personalized
        ? '参考了本机收藏、喜欢和少推荐'
        : '先按动作、场景和光线搭配'
  return { items, notice: message, personalized }
}
