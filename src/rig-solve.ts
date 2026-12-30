import type { Arm, Rig } from './pose3d-rig.ts'
import {
  add,
  sub,
  dot,
  len,
  cross,
  rad,
  clamp,
  unit,
  mul,
  apply,
  axes,
  perpendicular,
  mix,
  type V,
  type Axes,
} from './rig-vectors.ts'
import {
  type RigEdits,
  type Dials,
  type Limb,
  editedFingers,
  isArm,
  sideIndex,
  setDials,
} from './rig-edits.ts'
import { fingerPaths } from './rig-hand.ts'

const reflect = ([x, y, z]: V): V => [-x, y, z]
const mirroredFrame = ([x, y, z]: Axes): Axes => [mul(reflect(x), -1), reflect(y), reflect(z)]
const remap = (v: V, from: Axes, to: Axes): V =>
  apply(to, [dot(v, from[0]), dot(v, from[1]), dot(v, from[2])])
const composed = (base: Axes, d: Dials): Axes =>
  axes(d.yaw, d.tilt, d.roll).map((a) => apply(base, a)) as Axes
const toRad = rad(1)
const angle = (a: V, b: V) => Math.acos(clamp(dot(unit(a), unit(b)), -1, 1)) / toRad
const offset = ({ dx = 0, dy = 0, dz = 0 }: Dials): V => [dx, dy, dz]
const rotate = (v: V, n: V, a: number) =>
  add(add(mul(v, Math.cos(a)), mul(cross(n, v), Math.sin(a))), mul(n, dot(n, v) * (1 - Math.cos(a))))
// Minimal rotation carrying an old reach direction to its new one. At
// antipodes the old bend plane supplies the otherwise ambiguous axis.
function carried(v: V, a: V, b: V, pole: V) {
  const n = cross(a, b),
    sin = len(n),
    cos = dot(a, b)
  return sin < 1e-7
    ? cos < 0
      ? rotate(v, perpendicular(a, pole), Math.PI)
      : v
    : rotate(v, mul(n, 1 / sin), Math.atan2(sin, cos))
}

// Anatomical right stays at index 0 and anatomical left at index 1. Reflect
// the authored sockets and controls, never the camera or texture atlas.
function reflected(r: Rig): Rig {
  return {
    ...r,
    root: reflect(r.root),
    collar: reflect(r.collar),
    head: reflect(r.head),
    anchor: reflect(r.anchor),
    sign: -r.sign,
    yaw: -r.yaw,
    body: mirroredFrame(r.body),
    face: mirroredFrame(r.face),
    racket: r.racket ? mirroredFrame(r.racket) : undefined,
    arms: r.arms
      .slice()
      .reverse()
      .map((a) => ({
        ...a,
        side: -a.side,
        shoulder: reflect(a.shoulder),
        elbow: reflect(a.elbow),
        wrist: reflect(a.wrist),
        palm: reflect(a.palm),
        forward: reflect(a.forward),
        inside: reflect(a.inside),
      })),
    legs: r.legs
      .slice()
      .reverse()
      .map((l) => ({
        ...l,
        side: -l.side,
        hip: reflect(l.hip),
        knee: reflect(l.knee),
        ankle: reflect(l.ankle),
        shoe: mirroredFrame(l.shoe),
      })),
  }
}

type Chain = [V, V, V]
export function chain(r: Rig, key: Limb): Chain {
  const i = sideIndex(key)
  if (isArm(key)) {
    const { shoulder, elbow, wrist } = r.arms[i]
    return [shoulder, elbow, wrist]
  }
  const { hip, knee, ankle } = r.legs[i]
  return [hip, knee, ankle]
}
export const flexion = ([a, b, c]: Chain) => angle(sub(b, a), sub(c, b))
const distance = (upper: number, lower: number, deg: number) =>
  Math.sqrt(Math.max(0, upper ** 2 + lower ** 2 + 2 * upper * lower * Math.cos(rad(deg))))

/** Solve from one canonical, unedited chain. Transporting its bend plane
 * keeps joints continuous while dragging around a shoulder, including when
 * the new target crosses an old elbow. The requested target never stretches
 * upper/lower segments. The model reports any reach limit to the user. */
function solve([a, b, c]: Chain, origin: V, target: V, twist: number, maxFlex: number) {
  const first = sub(b, a),
    second = sub(c, b),
    line = sub(c, a)
  const upper = len(first),
    lower = len(second)
  const v = sub(target, origin),
    span = len(v)
  const from = unit(line),
    n = span < 1e-5 ? from : unit(v)
  const pole = perpendicular(from, first)
  const toward = rotate(carried(pole, from, n, pole), n, rad(twist))
  // Preserve a tighter pre-authored fold (e.g. kneeling). Do not create
  // extra flexion beyond it, or a singular, entirely straight new chain.
  const min = Math.min(len(line), distance(upper, lower, maxFlex))
  const d = clamp(span, Math.max(0.001, min), Math.max(len(line), upper + lower - 0.013))
  const u = (upper ** 2 - lower ** 2 + d * d) / (2 * d)
  const k = Math.sqrt(Math.max(0, upper ** 2 - u * u))
  const mid = add(add(origin, mul(n, u)), mul(toward, k))
  const end = add(origin, mul(n, d))
  const distal = unit(sub(end, mid))
  const carry = (vector: V) => carried(vector, unit(second), distal, toward)
  return { mid, end, carry, limited: Math.abs(span - d) > 0.05 }
}

const handSide = (index: number) => (index === 0 ? '人物右' : '人物左')
const armKey = (index: number) => (index === 0 ? 'rightArm' : 'leftArm')
const legKey = (index: number) => (index === 0 ? 'rightLeg' : 'leftLeg')

type Core = { root: V; hips: V[] }
function lowerCore(r: Rig, ed: RigEdits, report: (s: string) => void): Core {
  const { shift = 0, sink = 0, sway = 0, pelvis = 0, hipRoll = 0 } = ed.body || {}
  const move = (q: number) => {
    const root = add(r.root, [shift * q, -sink * q, sway * q])
    const spin = axes(pelvis * q, 0, hipRoll * q)
    return { root, hips: r.legs.map((l) => add(root, apply(spin, sub(l.hip, r.root)))) }
  }
  const locked = r.legs.flatMap((l, i) => {
    const d = ed[legKey(i)]
    if (!d?.locked) return []
    const target = add(l.ankle, offset(d))
    const a = len(sub(l.hip, l.knee)),
      b = len(sub(l.ankle, l.knee))
    const span = len(sub(l.ankle, l.hip))
    return [{ i, target, lo: Math.min(span, distance(a, b, 151)), hi: Math.max(span, a + b - 0.013) }]
  })
  const possible = (p: Core) =>
    locked.every(({ i, target, lo, hi }) => {
      const d = len(sub(p.hips[i], target))
      return d + 1e-6 >= lo && d <= hi + 1e-6
    }) && p.root[1] >= r.ground + 8
  const goal = move(1)
  if (possible(goal)) return goal
  report(locked.length ? '为保持脚踝锁定，骨盆移动已收小。' : '骨盆已到当前支撑面的高度。')
  let low = 0,
    high = 1
  for (let i = 0; i < 18; i++) {
    const k = (low + high) * 0.5
    if (possible(move(k))) low = k
    else high = k
  }
  return move(low)
}

// Approximate sole in local shoe space. Match original contact height when
// the shoe pitches or banks. Airborne feet retain their authored clearance.
export function clearance(shoe: Axes) {
  return Math.max(...[-6, 17].flatMap((z) => [-3.4, 3.4].map((x) => -apply(shoe, [x, -7, z])[1])))
}

// A continuous, inexpensive approximation of the torso's cross sections
// and skull, in body space. Keep the selected side (front/back) of the
// body, and leave authored contacts alone when only changing a gesture.
function torsoClearance({ hips, waist, chest, shoulders }: Rig['fit'], root: V, body: Axes, head: V) {
  const slices = [
    [-7, 0, 0, 0],
    [0, hips, 10, -0.75],
    [7, hips * 0.94, 10.2, -0.75],
    [16, waist, 8.6, 0],
    [22, waist + 0.5, 8.65, 0],
    [30, chest, 10.5, 0.9],
    [36, chest + 0.6, 11.9, 1.7],
    [40, chest + 0.6, 11, 1],
    [45, shoulders + 1, 8.6, 0.2],
    [48, shoulders - 0.8, 7, 0],
    [51, 6, 5, 0],
    [55, 4.5, 4, 0],
    [60, 0, 0, 0],
  ]
  return (p: V, sign: number, pad = 1.7) => {
    const d = sub(p, root),
      h = sub(p, head)
    const x = dot(d, body[0]),
      y = dot(d, body[1]),
      z = dot(d, body[2])
    let clearance = 0
    const q = (dot(h, body[0]) / (8.55 + pad)) ** 2 + (dot(h, body[1]) / (11.55 + pad)) ** 2
    if (q < 1) clearance = Math.sqrt(1 - q) * (9.65 + pad) - sign * dot(h, body[2])
    if (y > slices[0][0] && y < slices[slices.length - 1][0]) {
      let i = 1
      while (slices[i][0] < y) i++
      const a = slices[i - 1],
        b = slices[i],
        t = (y - a[0]) / (b[0] - a[0])
      const interpolate = (j: number) => a[j] + (b[j] - a[j]) * t
      const f = Math.abs(x) / (interpolate(1) + pad)
      if (f < 1)
        clearance = Math.max(
          clearance,
          (interpolate(2) + pad) * Math.sqrt(1 - f * f) - sign * (z - interpolate(3)),
        )
    }
    return Math.max(0, clearance)
  }
}

export function articulate(base: Rig, ed: RigEdits): Rig {
  const r = ed.mirror ? reflected(base) : base
  const cautions: string[] = []
  const report = (s: string) => {
    if (!cautions.includes(s)) cautions.push(s)
  }
  const trunk = ed.body || {}
  const { root, hips } = lowerCore(r, ed, report)
  const body = composed(r.body, trunk)
  const dir = (v: V) => remap(v, r.body, body)
  const move = (p: V) => add(root, dir(sub(p, r.root)))
  const collar = move(r.collar)
  const head = move(r.head)
  const face = composed(r.face.map(dir) as Axes, ed.face || {})
  const separation = torsoClearance(r.fit, root, body, head)
  const downward = ed.face?.gazeY || ed.face?.tilt ? undefined : r.downward
  if (dot(face[2], body[2]) < -0.16) report('头部相对肩膀转得过多，可减小头部左右转角。')
  const legs = r.legs.map((l, i) => {
    const key = legKey(i),
      d = ed[key] || {},
      hip = hips[i]
    if (!ed[key] && len(sub(hip, l.hip)) < 1e-6) return l
    const shoe = composed(l.shoe, d)
    const target = add(l.ankle, offset(d))
    if (!d.locked && ['stand', 'seat', 'squat', 'lunge', 'mat'].includes(r.mode)) {
      const floor = r.ground + Math.max(2, clearance(shoe))
      if (target[1] < floor - 0.1) {
        if (d.dy && d.dy < 0) report(handSide(i) + '脚已触地，无法再下移。')
        target[1] = floor
      }
    }
    const solved = solve([l.hip, l.knee, l.ankle], hip, target, d.twist || 0, 151)
    if (solved.limited) report(handSide(i) + '腿达到活动范围，已保留腿长。')
    if (solved.mid[1] < r.ground + 1) report(handSide(i) + '膝低于地面，可减小屈膝角度或调整膝尖。')
    return { ...l, hip, knee: solved.mid, ankle: solved.end, shoe }
  })
  const arms = r.arms.map((a, i): Arm => {
    const key = armKey(i),
      d = ed[key] || {}
    // Find the closest knee in the untouched pose. A crossed leg can
    // support the opposite hand and mirrors exchange the support side.
    const knee = a.gesture === 'knee' || (!a.gesture && a.hand === 11)
    const support =
      knee && len(sub(a.palm, r.legs[1 - i].knee)) < len(sub(a.palm, r.legs[i].knee)) ? 1 - i : i
    if (!ed.body && !ed[key] && !(knee && ed[legKey(support)])) return a
    const shifted = apply(body, [0, d.lift || 0, d.ahead || 0])
    const at = (p: V) => add(move(p), shifted)
    const shoulder = at(a.shoulder)
    const wrist = at(a.wrist)
    // Knee and seat contacts stay in support space as the torso leans. A
    // deliberate manual wrist displacement remains relative to that contact.
    const planted =
      !a.gesture && (r.mode === 'mat' || r.mode === 'seat') && (a.hand === 0 || a.hand === 8)
    const onKnee = knee ? add(a.wrist, sub(legs[support].knee, r.legs[support].knee)) : undefined
    const target = add(onKnee ?? (planted ? a.wrist : wrist), offset(d))
    const source: Chain = [shoulder, at(a.elbow), wrist]
    const reach = (target: V, oriented = false) => {
      const solved = solve(source, shoulder, target, oriented ? d.twist || 0 : 0, 148)
      const basis = composed(
        [
          solved.carry(dir(cross(a.forward, a.inside))),
          solved.carry(dir(a.forward)),
          solved.carry(dir(a.inside)),
        ],
        oriented ? d : {},
      )
      const forward = basis[1],
        inside = basis[2],
        palm = add(solved.end, mul(forward, 4.2))
      const arm: Arm = {
        ...a,
        shoulder,
        elbow: solved.mid,
        wrist: solved.end,
        palm,
        forward,
        inside,
        adjusted: oriented ? ed[key] : undefined,
      }
      return { arm, limited: solved.limited }
    }
    const sign = dot(sub(target, root), body[2]) < -1 ? -1 : 1
    const handGap = (s: Arm) => {
      const paths = fingerPaths(s)
      const tips = paths ? paths.map((path) => path[3]) : [add(s.palm, mul(s.forward, 8.3))]
      return Math.max(
        separation(s.wrist, sign, 2.1),
        separation(s.palm, sign, 2.3),
        separation(mix(s.wrist, s.elbow, 0.27), sign, 2.5),
        ...tips.map((t) => separation(t, sign, 0.8)),
      )
    }
    let gap = handGap(reach(target).arm),
      pushed = 0
    const budget = Math.min(20, len(offset(d)) * 1.35)
    // Displace only the target and solve again. Never shift joints directly,
    // stretch an arm or let a tiny initial drag create a large discontinuity.
    for (let n = 0; n < 5 && gap > 0.2 && pushed < budget; n++) {
      const amount = Math.min(budget, pushed + gap)
      const candidate = reach(add(target, mul(body[2], amount * sign)))
      const next = handGap(candidate.arm)
      if (next >= gap - 0.01) break
      pushed = amount
      gap = next
    }
    // Pole rotation, turning the wrist and bending one finger are independent
    // controls. Only report collisions from these, never move a planted wrist.
    const fit = reach(add(target, mul(body[2], pushed * sign)), true)
    const { arm } = fit
    if (fit.limited) report(handSide(i) + '臂达到活动范围，已保留臂长。')
    if (pushed > 0.6) report(handSide(i) + '腕已微调前后距离，避开身体。')
    const holding = r.prop && [6, 7, 14].includes(a.hand)
    if (holding && editedFingers(d)) report('手势有改动，请转动视角确认道具是否握稳。')
    if (handGap(arm) > 2 && ed[key]) report(handSide(i) + '掌可能进入身体，可调节手腕前后距离。')
    if (arm.palm[1] < r.ground - 1) report(handSide(i) + '掌低于支撑面，可向上调整手腕。')
    return arm
  })
  const primary = r.sign < 0 ? 0 : 1
  const spin = axes(trunk.yaw)
  const yaw = r.yaw + (trunk.yaw || 0)
  const racket = r.racket?.map((v) => apply(spin, v)) as Axes | undefined
  const grip = (i: number) => sub(arms[i].palm, apply(spin, sub(r.arms[i].palm, r.anchor)))
  const anchor = r.prop ? grip(primary) : r.anchor
  if (
    r.prop &&
    r.arms.every((a) => [6, 7, 14].includes(a.hand)) &&
    len(sub(anchor, grip(1 - primary))) > 3
  )
    report('道具跟随主手，辅助手已移动。请检查两手的接触。')
  if (r.mode === 'stand' && legs.every((l) => l.ankle[1] > r.ground + clearance(l.shoe) + 4))
    report('双脚都离开地面，请确认是腾空动作。')
  return {
    ...r,
    edits: ed,
    cautions,
    root,
    body,
    collar,
    head,
    face,
    downward,
    legs,
    arms,
    anchor,
    racket,
    yaw,
  }
}

/** World-space target converted to stored offset; inverse of articulate().
 * With a saturated slider use the stored baseline directly, so the next
 * drag starts exactly at the visible wrist rather than a hidden target. */
export function moveEnd(ed: RigEdits | undefined, part: Limb, baseline: V, target: V) {
  if (ed?.[part]?.locked) return ed
  const [dx, dy, dz] = sub(target, baseline)
  return setDials(ed, part, { dx, dy, dz })
}
export function setFlexion(
  ed: RigEdits | undefined,
  part: Limb,
  [a, b, c]: Chain,
  baseline: V,
  deg: number,
) {
  const d = distance(len(sub(b, a)), len(sub(c, b)), clamp(deg, 3, isArm(part) ? 148 : 151))
  return moveEnd(ed, part, baseline, add(a, mul(unit(sub(c, a)), d)))
}
export function setPole(ed: RigEdits | undefined, part: Limb, [a, b, c]: Chain, goal: V) {
  const line = unit(sub(c, a)),
    v = sub(goal, a)
  if (len(cross(v, line)) < 0.05) return ed
  const n = perpendicular(line, sub(b, a)),
    target = perpendicular(line, v)
  const angle = Math.atan2(dot(line, cross(n, target)), dot(n, target)) / toRad
  let twist = (ed?.[part]?.twist ?? 0) + angle
  if (isArm(part)) twist = ((twist + 540) % 360) - 180
  return setDials(ed, part, { twist })
}

export function dragVector(u: V, v: V, dx: number, dy: number, factor: number): V {
  return sub(mul(u, dx / factor), mul(v, dy / factor))
}
