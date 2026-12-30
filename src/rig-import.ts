import { actionParts, ratios } from './catalog.ts'
import { readRecipe, type Recipe } from './engine.ts'
import type { Point } from './observations.ts'
import { fromLandmarks } from './skeleton.ts'
import { unsafeText } from './plan-options.ts'
import { poseRig, fittedRig } from './pose3d-rig.ts'
import { type V, dot, add, sub, mul, len, unit, cameraDistance as D } from './rig-vectors.ts'
import { isArm, readRigEdits, setDials, type Limb, type RigEdits } from './rig-edits.ts'
import { chain, flexion, moveEnd, setPole } from './rig-solve.ts'
import { editedMotion } from './rig-motion.ts'

export function withEdits(r: Recipe, edits?: RigEdits): Recipe {
  const next = { ...r }
  if (edits) next.rig = edits
  else delete next.rig
  delete next.edit
  return next
}

// A shelf pose includes a fallback caption for older readers. After a
// reset the joints it described are gone. Ordinary bases can return to
// the workbench controls. A floor or kneeling base still needs its stance.
export function clearAdjustments(r: Recipe) {
  const next = withEdits(r)
  const card = next.custom.pose
  if (!card || (!card.code.startsWith('FC2-') && card.code !== 'RIG-EDIT')) return next
  next.custom = { ...next.custom }
  const stance = card.bodyZh
  if (!stance || (!card.view && ['站立', '坐在座面上'].includes(stance))) {
    delete next.custom.pose
    return next
  }
  next.custom.pose = { code: 'RIG-EDIT', name: '自由组合', zh: stance, bodyZh: stance, view: card.view }
  const full = { ...next, parts: { ...next.parts, frame: 1, angle: 0 } }
  next.custom.pose.zh = editedMotion(full, 'zh')
  next.custom.pose.en = editedMotion(full, 'en')
  return next
}
// Reference to measure an offset against, before the reach limiter. A
// shifted shoulder travels with its arm, ankles stay in world coordinates.
export function baseline(r: Recipe, key: Limb) {
  const clean = isArm(key)
    ? setDials(r.rig, key, { dx: 0, dy: 0, dz: 0 })
    : r.rig?.mirror
      ? ({ version: 1, mirror: true } as const)
      : undefined
  return chain(poseRig(withEdits(r, clean)), key)[2]
}

// Export a portable action, independent of face, clothes, stage, and free
// text. Recomputing against the destination proportions preserves bone length.
export function gestureFile(r: Recipe) {
  const item = {
    format: 'framecue-gesture/1',
    parts: Object.fromEntries(actionParts.map((k) => [k, r.parts[k]])),
    pose: r.custom.pose,
    propName: r.propName,
    rig: r.rig,
  }
  if (unsafeText(item)) throw Error('动作或道具名称可能含有密钥，请检查后保存。')
  return JSON.stringify(item, null, 2)
}

const readable = (p?: Point) =>
  !!p &&
  Number.isFinite(p.x) &&
  Number.isFinite(p.y) &&
  Number.isFinite(p.v) &&
  p.v >= 0.55 &&
  p.x >= 0 &&
  p.x <= 1 &&
  p.y >= 0 &&
  p.y <= 1
const chains: [Limb, number][] = [
  ['rightArm', 2],
  ['leftArm', 5],
  ['rightLeg', 8],
  ['leftLeg', 11],
]
function usableChain(p: Point[], i: number) {
  const [a, b, c] = p.slice(i, i + 3)
  return [a, b, c].every(readable) && (a.x !== b.x || a.y !== b.y) && (b.x !== c.x || b.y !== c.y)
}
function fitPose(r: Recipe, p: Point[], aspect: number, selected = 15): Recipe {
  if (p.length !== 18 || !Number.isFinite(aspect) || aspect < 0.05 || aspect > 20)
    throw Error('需要有画幅尺寸的 COCO-18 骨架。')
  const base = poseRig(r)
  const {
    basis: [u, v, n],
  } = fittedRig(r, base)
  const eye = add(base.root, mul(n, D))
  const observed = (i: number): V => [aspect * p[i].x, -p[i].y, 0]
  const sensor = (x: V): V => {
    const d = sub(x, base.root),
      k = D / (D - dot(d, n))
    return [k * dot(d, u), k * dot(d, v), 0]
  }
  const scales: number[] = []
  const measure = (i: number, j: number, a: V, b: V) => {
    if (!readable(p[i]) || !readable(p[j])) return
    const size = len(sub(observed(i), observed(j)))
    const cm = len(sub(sensor(a), sensor(b)))
    if (size > 0.016 && cm > 9) scales.push(cm / size)
  }
  measure(2, 5, base.arms[0].shoulder, base.arms[1].shoulder)
  measure(8, 11, base.legs[0].hip, base.legs[1].hip)
  for (let i = 0; i < 2; i++) measure(2 + 3 * i, 8 + 3 * i, base.arms[i].shoulder, base.legs[i].hip)
  if (!scales.length) {
    for (const [key, i] of chains) {
      const [a, b, c] = chain(base, key)
      measure(i, i + 1, a, b)
      measure(i + 1, i + 2, b, c)
    }
  }
  if (!scales.length)
    throw Error('没有足够清晰的身体关键点。请换一张能看清肩、肘、腕或髋、膝、踝的图片。')
  scales.sort((a, b) => a - b)
  const scale = scales[Math.floor((scales.length - 1) / 2)]
  // Intersect a viewing ray with a bone-length sphere. If the image asks
  // for more reach than the bone allows, land on the closest tangent.
  function lift(start: V, dest: V, radius: number) {
    const ray = unit(add(add(mul(u, dest[0]), mul(v, dest[1])), mul(n, -D)))
    const center = sub(start, eye)
    const closest = add(eye, mul(ray, dot(ray, center)))
    const delta = sub(closest, start),
      d = len(delta)
    if (d >= radius) return [add(start, mul(unit(delta), radius))]
    const edge = mul(ray, Math.sqrt(Math.max(0, radius * radius - d * d)))
    return [add(closest, edge), sub(closest, edge)]
  }
  let result = r,
    count = 0
  for (const [bit, [key, i]] of chains.entries()) {
    if (!(selected & (1 << bit)) || r.rig?.[key]?.locked || !usableChain(p, i)) continue
    const [a, b, c] = chain(base, key)
    const [ba, cb] = [sub(b, a), sub(c, b)]
    const aim = (j: number) => add(sensor(a), mul(sub(observed(j), observed(i)), scale))
    let best: { score: number; mid: V; end: V } | undefined
    for (const mid of lift(a, aim(i + 1), len(ba))) {
      for (const end of lift(mid, aim(i + 2), len(cb))) {
        // The two depth signs of each bone are ambiguous. Prefer the branch
        // closest to the selected 3D pose, excluding extreme backward bends.
        const cost =
          len(sub(mid, b)) +
          len(sub(end, c)) * 0.52 +
          Math.max(0, flexion([a, mid, end]) - 145) * 4 +
          Math.max(0, base.ground - end[1]) * 5
        if (!best || cost < best.score) best = { score: cost, mid, end }
      }
    }
    if (!best) continue
    const moved = moveEnd(result.rig, key, baseline(result, key), best.end)
    const solved = poseRig(withEdits(result, moved))
    result = withEdits(result, setPole(moved, key, chain(solved, key), best.mid))
    count++
  }
  if (!count) throw Error('请至少保留一侧完整的肩、肘、腕或髋、膝、踝。画面外的关节不会自动补齐。')
  return result
}
export function importObservedPose(r: Recipe, points: Point[], aspect?: number) {
  const [a, b] = ratios[r.ratio].split(':').map(Number)
  if (points?.length !== 33) throw Error('未找到完整的 33 点人体记录。')
  return fitPose(r, fromLandmarks(points), aspect ?? a / b)
}
const obj = (x: unknown): x is Record<string, unknown> =>
  !!x && typeof x === 'object' && !Array.isArray(x)
export function readGesture(
  r: Recipe,
  input: unknown,
  selected = 15,
): { recipe: Recipe; estimated: boolean } {
  if (!obj(input)) throw Error('无法读取动作文件。')
  if (input.format === 'framecue-gesture/1' && obj(input.parts)) {
    const parts = { ...r.parts }
    for (const key of actionParts) {
      const value = input.parts[key]
      if (typeof value !== 'number') throw Error('基础动作参数不完整。')
      parts[key] = value
    }
    const model = readRecipe({
      parts,
      subject: '',
      note: '',
      ratio: r.ratio,
      custom: { pose: input.pose },
      propName: input.propName,
    })
    const next = withEdits(
      { ...r, parts: model.parts, custom: { ...r.custom } },
      readRigEdits(input.rig),
    )
    if (model.custom.pose) next.custom.pose = model.custom.pose
    else delete next.custom.pose
    if (model.propName) next.propName = model.propName
    else delete next.propName
    gestureFile(next)
    return { recipe: next, estimated: false }
  }
  const { points, aspect } = openPosePoints(input)
  return { recipe: fitPose(r, points, aspect, selected), estimated: true }
}

function openPosePoints(input: unknown) {
  if (!obj(input)) throw Error('无法读取动作文件。')
  const { canvas_width: w, canvas_height: h, people } = input
  if (Array.isArray(people) && people.length > 1)
    throw Error('动作编辑器一次导入一人。请先在读图页选择要编辑的人物。')
  const list = Array.isArray(people) && people[0]?.pose_keypoints_2d
  if (
    typeof w !== 'number' ||
    typeof h !== 'number' ||
    !Number.isFinite(w) ||
    !Number.isFinite(h) ||
    w <= 0 ||
    h <= 0 ||
    w / h < 0.05 ||
    w / h > 20 ||
    !Array.isArray(list) ||
    list.length !== 54 ||
    !list.every(Number.isFinite)
  )
    throw Error('请选择 FrameCue 动作文件或含画幅尺寸的单人 COCO-18 JSON。')
  const points = Array.from({ length: 18 }, (_, i) => ({
    x: list[3 * i] / Math.max(1, w - 1),
    y: list[3 * i + 1] / Math.max(1, h - 1),
    v: list[3 * i + 2],
  }))
  return { points, aspect: w / h }
}

// COCO anatomical order, shared with the fitter. A missing joint must never
// become a usable limb via a title, clothing tag or guessed hidden coordinate.
export function gestureLimbs(input: unknown) {
  const { points } = openPosePoints(input)
  return chains.reduce((mask, [, i], bit) => (usableChain(points, i) ? mask | (1 << bit) : mask), 0)
}
