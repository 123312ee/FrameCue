import { fingerPaths } from './rig-hand.ts'
import { studyProp, type StudyItem } from './study-props.ts'
// Model space is in centimetres. +X is right on the front view, +Y is up,
// +Z points out of the chest. Left/right controls belong to the original image,
// so a rear-view card swaps sockets once, never when the camera orbits.
import type { Recipe } from './engine.ts'
import { linePoseId } from './shisei.ts'
import { linePlan, type Gesture, type Plan } from './pose3d-patterns.ts'
import { ratios } from './catalog.ts'
import { need, place } from './support.ts'
import { extraSupports } from './accents.ts'
import { umbrellaBounds, umbrellaPalm } from './pose3d-umbrella.ts'
import manifest from '../art/studio.json' with { type: 'json' }

import {
  add,
  sub,
  cross,
  unit,
  mul,
  mix,
  clamp,
  axes,
  apply,
  bend,
  dot,
  len,
  cameraDistance,
  perpendicular,
  rad,
  Y,
  Z,
  local,
  type V,
  type Axes,
} from './rig-vectors.ts'
import type { Dials, RigEdits } from './rig-edits.ts'
import { articulate } from './rig-solve.ts'
import { proportions } from './rig-styling.ts'
export * from './rig-vectors.ts'

export type Leg = { side: number; hip: V; knee: V; ankle: V; shoe: Axes }
export type Arm = {
  side: number
  adjusted?: Dials
  hand: number
  gesture?: Gesture
  shoulder: V
  elbow: V
  wrist: V
  palm: V
  forward: V
  inside: V
}
const sides = [-1, 1]
const fits = [
  // Shoulder socket, ribcage, waist, hip, limb girth, leg length, neck.
  [16.2, 14, 11.7, 16.0, 1, 1, 0],
  [15, 12.8, 10.5, 14.5, 0.9, 1.06, 1],
  [17.6, 15, 12.8, 16.6, 1.11, 1, 0],
  [16.6, 15.8, 11, 17.6, 0.97, 1.03, 0.4],
  [16.5, 15.2, 11.2, 16.9, 0.96, 1.1, 1.7],
  [14.7, 14.3, 10.8, 15.7, 0.91, 0.92, -0.7],
  [16, 13.2, 10.5, 14.8, 0.91, 1.07, 2],
  [17.4, 15.8, 12.2, 18, 1.1, 1, 0.7],
]
type Stance =
  | 'stand'
  | 'seat'
  | 'mat'
  | 'kneel'
  | 'lunge'
  | 'prone'
  | 'supine'
  | 'side'
  | 'squat'
  | 'tall'
function stance(text: string, tags: string[], seated: boolean): Stance {
  if (/双膝跪直/.test(text)) return 'tall'
  if (/蹲下，双腿分开/.test(text)) return 'squat'
  if (/俯卧|趴在|lying (?:prone|face down)/i.test(text)) return 'prone'
  if (/仰卧|平躺|lying (?:supine|on (?:her|the) back)/i.test(text)) return 'supine'
  if (/侧卧|侧躺|lying on (?:her|the) side/i.test(text)) return 'side'
  if (/单膝跪|一膝跪|on one knee/i.test(text)) return 'lunge'
  if (/跪坐|双膝跪|跪地|kneeling/i.test(text)) return 'kneel'
  if (/盘腿|席地|坐在地|坐在毯|cross-legged/i.test(text) || (seated && tags.includes('picnic')))
    return 'mat'
  return seated ? 'seat' : 'stand'
}

function lineStance(base: Plan['base']): Stance {
  switch (base) {
    case 'tall':
      return 'tall'
    case 'half':
      return 'lunge'
    case 'w':
    case 'fold':
    case 'fold-side':
      return 'kneel'
    case 'belly':
    case 'face-down':
    case 'sleep':
      return 'prone'
    case 'side':
    case 'side-knee':
    case 'side-long':
      return 'side'
    case 'back':
    case 'lift':
      return 'supine'
    case 'squat':
    case 'squat-wide':
    case 'tip':
    case 'tight':
      return 'squat'
    case 'one-up':
    case 'other-up':
    case 'tuck':
    case 'extend':
    case 'sit':
    case 'high-legs':
    case 'both-up':
    case 'cross-sit':
    case 'ankle-sit':
    case 'draped':
      return 'mat'
    default:
      return 'stand'
  }
}

function lowerBody(
  recipe: Recipe,
  mode: Stance,
  ground: number,
  width: number,
  scale: number,
  text: string,
  plan?: Plan,
) {
  const base = plan?.base
  const legs = !base ? recipe.parts.legs : base === 'cross' ? 1 : base === 'wide' ? 9 : 0
  const reverse = base && mode === 'side' ? -1 : 1
  const length = 42 * scale,
    shin = 41 * scale,
    socket = width * 0.48
  // Per ankle: lateral, forward, toe depression, ground clearance.
  const stands = [
    [
      [-6, 0, 0, 0],
      [15, 1, 0, 0],
    ],
    [
      [-3, 0, 0, 0],
      [-10, 18, 24, 0],
    ],
    [
      [-10, 26, -6, 0],
      [11, -27, 31, 0],
    ],
    [
      [-23, 2, 0, 0],
      [24, 0, 0, 0],
    ],
    [
      [-3, 0, 0, 0],
      [23, -42, 58, 27],
    ],
    [],
    [],
    [],
    [
      [-6, -33, 35, 0],
      [14, 7, 35, 37],
    ],
    [
      [-24, 0, 0, 0],
      [24, 1, 0, 0],
    ],
  ][legs]
  const targets = sides.map((side, i) => {
    const seat = [
      [
        [-6, 41, 0, 0],
        [6, 41, 0, 0],
      ],
      [
        [24, 33, 0, 0],
        [15, 43, 15, 0],
      ],
      [
        [-5, 41, 0, 0],
        [-23, 51, 24, 9],
      ],
    ]
    let [x, z, tip, clear] = (mode === 'seat' ? seat[legs - 5]?.[i] : stands[i]) || [side * 7, 0, 0, 0]
    if (base === 'brace') {
      x = side * 6
      z = 19
    }
    if (base === 'feet-in') x = side * 5.8
    if (base === 'tilt') x = i ? 5 : -22
    if (base === 'toe') {
      x = side * 6
      tip = 37
    }
    const lift = 7 * Math.cos(rad(tip)) + (tip >= 0 ? 17 : -6) * Math.sin(rad(tip))
    const ankle: V = [x * scale, lift + clear * scale, z * scale]
    const reach = Math.hypot(ankle[0] - side * socket, ankle[2])
    const limit = ankle[1] + Math.sqrt(Math.max(0, (length + shin) ** 2 - reach ** 2))
    return { side, ankle, tip, limit }
  })
  const height = {
    stand:
      Math.min(...targets.map((t) => t.limit)) -
      (base === 'brace' ? 11 : legs === 3 ? 11 : legs === 8 ? 5 : 0.55),
    seat: shin + 12,
    mat: 9.3,
    kneel: 21,
    lunge: length + 5,
    prone: 11,
    supine: 12.5,
    side: width + 4,
    squat: base === 'tip' ? 23 : 25,
    tall: length + 5,
  }[mode]
  const root: V = [0, ground + height, 0]
  const pair: Leg[] = targets.map(({ side, ankle, tip }, i) => {
    const hip = add(root, mode === 'side' ? [0, -side * socket * reverse, 0] : [side * socket, 0, 0])
    let pole: V = [side * 0.06, 0, 1]
    let shoe = axes(side * 8, tip)
    const place = (x: number, y: number, z: number): V => [x * scale, y + ground, z * scale]
    switch (mode) {
      case 'prone':
      case 'supine': {
        const faceDown = mode === 'prone',
          sign = faceDown ? -1 : 1
        if (base === 'lift') {
          const knee = add(hip, mul(Y, length))
          return { side, hip, knee, ankle: add(knee, mul(Y, shin)), shoe: axes(side * 5, -90) }
        }
        const knee = add(hip, mul(unit([side * 0.04, faceDown || base ? -0.1 : 0.055, sign]), length))
        ankle = add(
          knee,
          mul(
            unit(
              base === 'sleep'
                ? [side * 0.05, 0.054, -1]
                : base === 'belly'
                  ? [side * 0.06, 0.27, -1]
                  : faceDown
                    ? [side * -0.17, 1, -0.21]
                    : [side * 0.05, base ? -0.04 : -0.19, 1],
            ),
            shin,
          ),
        )
        return {
          side,
          hip,
          knee,
          ankle,
          shoe: axes(side * 9, base === 'sleep' ? 0 : faceDown ? 20 : -23),
        }
      }
      case 'side':
        ankle = place(-(base === 'side' ? 77 : 82.8) * reverse, side * reverse > 0 ? 6 : 17, 3)
        if (base === 'side-knee' && i) {
          ankle = place(53, 8, 14)
          pole = Y
        } else pole = Z
        shoe = axes(0, 2, 90 * reverse)
        break
      case 'mat': {
        const crossed = /盘腿|cross-legged/i.test(text),
          raised = /屈起|膝盖支起/.test(text)
        if (base === 'extend') {
          ankle = place(side * 5.9, 9, 82.89)
          shoe = axes(side * 5, -54)
          pole = Y
        } else if (base === 'ankle-sit') {
          ankle = place(side * 10, i ? 9 : 7, i ? 82.89 : 43)
          shoe = axes(side * 5, i ? -54 : 0)
          pole = Y
        } else if (base === 'high-legs') {
          const knee = add(hip, mul(unit([0, 1, 0.77]), length))
          return {
            side,
            hip,
            knee,
            ankle: add(knee, mul(unit([0, 1, 0.72]), shin)),
            shoe: axes(side * 6, -68),
          }
        } else if (base === 'tuck') {
          ankle = place(-52, 8, 7 + side * 7)
          shoe = axes(-106, 0, -side * 52)
          pole = [0.31, 0.02, 1]
        } else if (base === 'one-up' || base === 'other-up') {
          if ((i === 1) === (base === 'one-up')) {
            ankle = place(side * 17, 7, 39)
            pole = Y
          } else {
            ankle = place(side * 59, 8, 18)
            pole = [-0.14 * side, 0.03, 1]
            shoe = axes(side * 109, -6, 41)
          }
        } else if (base === 'both-up' || base === 'sit') {
          ankle = place(side * 5.8, 7, base === 'both-up' ? 42 : 63)
          pole = Y
        } else if (base === 'draped') {
          ankle = place(i ? 5 : 23, 7, i ? 41 : 57)
          pole = [i ? 0.68 : 0.36, 1, 0.63]
          shoe = axes(i ? -28 : 27, 0)
        } else if (base === 'cross-sit') {
          ankle = place(-side * 20, 8 + i * 7, 53 + i * 9)
          pole = [side, 1, 0.5]
          shoe = axes(-side * 62, -24)
        } else if (crossed) {
          ankle = place(-side * 15, 7 + i * 6, 36 + i * 5)
          pole = [side, 0.16, 0.3]
          shoe = axes(-side * 76, 4)
        } else if (raised && (i || !/一条腿/.test(text))) {
          ankle = place(side * 6, 7, 50)
          pole = Y
        } else if (/折向|并向/.test(text)) {
          ankle = place(51, 7, 5 + side * 7)
          pole = [0, 0.1, 1]
          shoe = axes(104, 0, side * 58)
        } else {
          ankle = place(27 + side * 6, 8, 76 - side * 2)
          pole = Y
          shoe = axes(side * 10, -45)
        }
        break
      }
      case 'squat': {
        const wide = base === 'squat-wide' || base === 'tip'
        const toed = base === 'tip'
        ankle = place(side * (wide ? 14 : base === 'tight' ? 6 : 16), toed ? 16 : 7, 19)
        pole = [side * (wide ? 1.63 : base === 'tight' ? 0.02 : 0.32), 1, 1]
        shoe = axes(side * (wide ? 48 : 11), toed ? 36 : 0)
        break
      }
      case 'kneel':
      case 'tall':
      case 'lunge':
        if (mode === 'lunge' && i === 0) {
          ankle = place(-12, 7, 40)
          pole = [0, 1, 1]
        } else {
          const dy = ground + 5 - hip[1],
            dz = Math.sqrt(Math.max(0, length ** 2 - dy ** 2))
          const swivel = base === 'fold-side' ? 0.43 : 0
          const knee = add(hip, [dz * Math.sin(swivel), dy, dz * Math.cos(swivel)])
          ankle = add(
            knee,
            mul(unit([swivel ? -0.71 : side * (base === 'w' ? 0.54 : 0.08), 0.044, -1]), shin),
          )
          return { side, hip, knee, ankle, shoe: axes(180 - side * 14, 0) }
        }
        break
      case 'seat':
        pole = [legs === 6 ? 0.35 : 0, 1, 1]
        if (legs === 6) shoe = axes(22, tip)
        if (legs === 7 && i) {
          const knee = add(hip, mul(unit([-0.48, 0.19, 1]), length))
          ankle = add(knee, mul(unit([-0.31, -1, 0.36]), shin))
          return { side, hip, knee, ankle, shoe: axes(-22, 24) }
        }
        break
      case 'stand':
        if (base === 'balance' && i) {
          const knee = add(hip, mul(unit([0.23, 0.09, -1]), length))
          return {
            side,
            hip,
            knee,
            ankle: add(knee, mul(unit([0.19, 0.84, -0.63]), shin)),
            shoe: axes(168, 0),
          }
        }
        if (legs === 8 && i) pole = [0.1, 0, 1]
        if (legs === 3) pole = [side * 0.46, 0, 1]
        if (legs === 1 && i) pole = [0.16, 0, 1]
        break
    }
    const [knee, foot] = bend(hip, ankle, pole, length, shin)
    return { side, hip, knee, ankle: foot, shoe }
  })
  return { root, legs: pair }
}

// Some public cards use the same coarse arm controls for very different
// gestures. Match the authored motion as well as its code so imported cards
// and manual limb edits never inherit a prop or hand shape by accident.
const contacts = new Map<string, readonly [name: string, left?: Gesture, right?: Gesture]>([
  ['M20', ['clap', 'clap', 'clap']],
  ['M41', ['puddle']],
  ['M42', ['rain', undefined, 'open']],
  ['M48', ['strings', undefined, 'point']],
  ['M49', ['volley']],
  ['M50', ['wipe', 'wipe']],
  ['M51', ['frame', 'frame', 'frame']],
  ['M52', ['call', 'call', 'call']],
  ['M54', ['ears', 'ears', 'ears']],
  ['I01', ['curtain', 'tie', 'curtain']],
  ['I29', ['vase', 'vase']],
])
const originals = new Map(
  manifest.entries
    .filter((row) => row.kind === 'pose' && contacts.has(row.code))
    .map((row) => [row.code, row]),
)
function contactPlan(recipe: Recipe) {
  const pose = recipe.custom.pose
  if (!pose) return
  const source = originals.get(pose.code)
  if (
    !source?.posture ||
    source.zh !== pose.zh ||
    source.en !== pose.en ||
    source.bodyZh !== pose.bodyZh ||
    source.bodyEn !== pose.bodyEn ||
    source.view !== pose.view ||
    source.shot !== pose.shot
  )
    return
  for (const field of ['torso', 'legs', 'left', 'right', 'prop'] as const)
    if (recipe.parts[field] !== source.posture[field]) return
  return contacts.get(pose.code)
}

export function poseContact(recipe: Recipe) {
  return contactPlan(recipe)?.[0]
}

function baseRig(recipe: Recipe, study?: StudyItem) {
  const p = recipe.parts,
    pose = recipe.custom.pose
  const interaction = contactPlan(recipe)
  const contact = interaction?.[0]
  let tags = need(recipe)?.requires || []
  if (pose?.code.startsWith('FC2-E')) {
    const fixed = extraSupports(recipe)
    const site = fixed.length ? fixed : place(recipe)?.provides
    const surface = site?.find((t) => t === 'bed' || t === 'sofa' || t === 'armchair')
    if (surface) tags = [...tags, surface]
  }
  const text = pose?.bodyZh || pose?.zh || ''
  const id = linePoseId(recipe)
  const plan = linePlan(id)
  const mode = plan ? lineStance(plan.base) : stance(text, tags, [5, 6, 7].includes(p.legs))
  const rear = pose?.view === 'back',
    flip = rear ? -1 : 1
  const fit = proportions(fits[p.build] || fits[0], recipe)
  const { shoulders, waist, hips, length, neck } = fit
  const ground = mode === 'side' && tags.includes('sofa') ? 36 : 0
  const { root, legs } = lowerBody(recipe, mode, ground, hips, length, text, plan)
  const seat = mode === 'seat' ? root[1] - 9 : ground
  const surface = ['seat', 'mat'].includes(mode)
  const lying = ['prone', 'supine', 'side'].includes(mode)
  const postLean = !plan && mode === 'stand' && /倚柱|木柱|廊柱|门柱|wooden post/i.test(text)
  const turnRight = postLean && /侧向画面右|侧向右方|turned (?:to|toward).*right/i.test(text)
  const yaw = plan?.spine[0] ?? (rear ? 0 : turnRight ? 40 : [0, 21, 0, -17, 0, 49][p.torso])
  if (turnRight) {
    // A profile standing against a post carries the rotation into the
    // hip sockets and both soles. Preserve the measured segment lengths.
    const base = axes(27)
    for (const leg of legs) {
      for (const joint of ['hip', 'knee', 'ankle'] as const)
        leg[joint] = add(root, apply(base, sub(leg[joint], root)))
      leg.shoe = leg.shoe.map((v) => apply(base, v)) as Axes
    }
  }
  const tilt = turnRight ? -5 : [0, 0, 15, -10, 1, 2][p.torso]
  const roll = turnRight ? -5 : flip * [0, -3, 0, -9, 13, 1][p.torso]
  const body = plan
    ? axes(...plan.spine)
    : mode === 'side'
      ? axes(0, 0, 83)
      : mode === 'prone'
        ? axes(0, 73)
        : mode === 'supine'
          ? axes(0, -90)
          : axes(yaw, tilt, roll)
  const at = local(root, body)
  const collar = at(0, 47, 0)
  const head = at(0, 64 + neck, mode === 'prone' ? -6 : 1)
  const glance = turnRight && !pose?.headEdited && /看向镜头|toward the lens/i.test(pose?.zh || '')
  const aim = !pose?.headEdited && (contact === 'strings' ? -28 : contact === 'curtain' ? 28 : 0)
  // A saved pose may carry its own face basis or closed eyes. A manual
  // head choice supersedes that intent, even when selecting "down" again.
  const down =
    p.head === 3 &&
    (pose?.headEdited || (!plan && pose?.view !== 'closed' && pose?.view !== 'occluded' && !rear))
  const step = down && !pose?.headEdited && contact === 'puddle'
  const downward = down ? { step, drop: step ? 0.56 : 0.33 } : undefined
  let look = rear ? 0 : glance ? 4 : aim || [0, 0, 35, -3, 0, -39, -35][p.head]
  const nod = step ? 35 : [0, 1, 0, 20, -18, 4, 0][p.head]
  if (step) {
    // Aim a few centimetres past the leading toe. Share the vertical turn
    // between neck and eyes instead of rotating the entire face to the floor.
    const lead = legs[0]
    const mark = local(lead.ankle, lead.shoe)(0, -6, 26)
    look = clamp(Math.atan2(mark[0] - head[0], mark[2] - head[2]) / rad(1), -14, 14)
  }
  const rest = plan
    ? axes(...plan.face)
    : axes(0, mode === 'prone' ? 20 : mode === 'supine' ? -90 : 0, mode === 'side' ? 71 : 0)
  const turn = axes(look, nod, p.head === 1 ? 11 : 0)
  const face =
    plan && !pose?.headEdited
      ? rest
      : lying
        ? (turn.map((axis) => apply(rest, axis)) as Axes)
        : axes(look, nod, p.head === 1 ? 11 : roll * 0.37)
  const byHead = local(head, face)
  const hands = rear ? [p.right, p.left] : [p.left, p.right]
  const grips = hands.map((h) => [6, 7, 14].includes(h))
  const primary = hands.indexOf(6) >= 0 ? hands.indexOf(6) : grips.indexOf(true)
  const both = grips.every(Boolean),
    sign = primary === 1 ? 1 : -1
  const prop = plan || primary === -1 ? 0 : p.prop
  // Anchors are shared by the hands and the object mesh. Keep gravity vertical.
  const origin = at(0, 28, 0)
  const heldAt = local(origin, axes(lying ? 0 : yaw))
  const [off, up, out] = [
    [12, 0, 26],
    [9, 0, 31],
    [25, 5, 17],
    [5, -4, 30],
    [12, -3, 29],
    [8, -2, 32],
    [12, 9, 35],
    [32, -32, 3],
    [8, 7, 32],
    [15, 2, 29],
    [9, 2, 35],
    [33, -32, 4],
    [5, 7, 34],
    [14, -5, 27],
    [35, -31, 8],
    [35, -10, 15],
    [12, 6, 32],
  ][prop]
  // A short-handled bag hangs in front of the seat edge, clear of its legs.
  function objectAnchor(): V {
    if (prop === 2) {
      const reach = hands.includes(14) ? (both ? 35 : 44) : both ? 27.5 : 22.2
      return add(root, [(both ? 13.2 : 19.25) * sign, 35.8, reach])
    }
    switch (contact) {
      case 'vase':
        return add(root, [5.5, 36, 34])
      case 'curtain':
        return add(root, [28, 15, 21])
      case 'strings':
        return add(root, [-7, 18, 24])
      case 'volley':
      case 'wipe':
        return add(root, [9, 18, 24])
    }
    if (mode === 'seat' && (prop === 7 || prop === 11) && !both) return [sign * 35, seat + 16, 32]
    return heldAt(both ? 0 : sign * off, up, hands.includes(14) ? 50 : out)
  }
  const anchor = objectAnchor()
  const racket = prop === 3 ? axes(yaw, 4, sign * 36) : undefined
  const gripAt = local(anchor, axes(lying ? 0 : yaw))
  const arms: Arm[] = sides.map((side, i) => {
    const hand = hands[i]
    const gesture = plan ? (i ? plan.right : plan.left) : interaction?.[i ? 2 : 1]
    const shoulder = at(
      side * shoulders,
      (gesture === 'support' || (surface && (hands[i] === 8 || hands[i] === 0)) ? 43.7 : 45.2) +
        fit.shoulderRise,
      0,
    )
    const upper = 27.5 + neck * 0.45,
      lower = 24.8 + neck * 0.5
    // Fold the two arms on separate planes. The upper hand settles on
    // the other arm. The lower hand hooks underneath the opposite elbow.
    // Use directions in torso space, keeping bone lengths independent of yaw.
    if (!plan && mode === 'stand' && hands[0] === 5 && hands[1] === 5) {
      const top = side < 0
      const across = Math.min(15.2, shoulders - 0.3)
      const move = (a: V, aim: V, n: number) => add(a, mul(unit(sub(aim, a)), n))
      const elbow = move(shoulder, at(side * across, top ? 24.1 : 21.25, top ? 18.15 : 13.3), upper)
      const wrist = move(elbow, at(-side * 10.2, top ? 27.65 : 18.2, top ? 17.8 : 15.2), lower)
      const forward = unit(apply(body, [-side * 0.79, top ? 0.32 : 0.13, top ? -0.43 : -0.27]))
      const inside = perpendicular(forward, apply(body, [side * 0.25, top ? -0.28 : 0.81, -1]))
      return {
        side,
        hand,
        gesture,
        shoulder,
        elbow,
        wrist,
        palm: add(wrist, mul(forward, 4.2)),
        forward,
        inside,
      }
    }
    let target = at(side * (hips + 6), -9, 3)
    let finger: V = [side * 0.07, -1, 0.1],
      inside: V = [-side, 0, 0.1],
      pole: V = [side * 0.45, -0.15, -1]
    // Hand targets are palm centres. Set a preferred finger direction and
    // an elbow pole independently so wrist and shoulder motion stay separate.
    switch (hand) {
      case 1:
      case 12: {
        const cheek = hand === 12
        const covered = pose?.view === 'occluded'
        target = covered
          ? byHead(side * (cheek ? 1.8 : 3.3), cheek ? -5 : 0, 10.5)
          : byHead(side * (cheek ? 6.6 : 9.1), cheek ? -6 : -1, cheek ? 6 : 2)
        finger = [-side * 0.2, 1, -0.2]
        pole = [side * (cheek ? 0.12 : 1), -0.9, cheek ? 1 : 0.45]
        break
      }
      case 2:
      case 3:
        target = at(side * (hand === 2 ? hips * 0.84 : waist + 1.6), hand === 2 ? 7 : 16, 5)
        finger = hand === 2 ? [-side * 0.16, -1, -0.27] : [-side * 0.46, -0.4, 0.86]
        pole = [side, -0.4, -0.65]
        break
      case 4:
        target = at(side * 28, 60, 24)
        finger = [side * 0.12, 1, 0.02]
        inside = Z
        pole = [side, -0.85, -0.08]
        break
      case 5:
      case 13:
        target =
          hand === 5 ? at(-side * (shoulders - 1), 21 + side * 4, 16) : at(-side * 12, 45, 10 + side * 2)
        finger = [-side, hand === 5 ? 0.03 : 0.66, -0.29]
        inside = [0, -0.16, -1]
        pole = [0.1 * side, -1, 0.9 + side * 0.28]
        break
      case 6:
      case 7:
      case 14: {
        const support = hand !== 6
        const [x, y, z] = [
          [6, 0, 0],
          support ? [1, -6, 0] : [7, 0, 0],
          [0, 0, 0],
          [both ? 1.5 : 0, both ? side * 3.4 : 0, 0],
          support ? [1, -6, 0] : [1, 0, 0],
          [both ? 10 : 0, -7, 0],
          [3, -2, 0],
          [0, 0, 0],
          support ? [2, -4, 0] : [7, 0, 0],
          [2, 0, 0],
          [8, -7, 0],
          [0, 0, 0],
          [16, -3, 0],
          [0, 0, 0],
          [0, 0, 0],
          [0, 0, 0],
          [0, -4, 0],
        ][prop]
        target = gripAt(side * x, y, z)
        finger = [-side * (support ? 0.8 : 0.32), support ? 0 : 0.35, 1]
        inside = support ? Y : [-side, 0.1, -0.1]
        pole = [side * 0.47, -1, -0.55]
        break
      }
      case 8:
        target = at(side * 3.8, 8, -14)
        finger = [-side, -0.57, 0.15]
        inside = Z
        break
      case 9:
        target = at(side * 29, 101, 3)
        finger = [side * 0.06, 1, 0]
        pole = [side, 0.1, -0.7]
        break
      case 10:
        target = at(side * (shoulders + 56), mode === 'supine' ? 27 : 46, 3)
        finger = [side, -0.1, 0.06]
        inside = mode === 'supine' ? Z : [0, -1, 0]
        pole = [side * 0.3, -0.18, -1]
        break
      case 11:
        // Crossing puts the far thigh over the nearer one.
        target =
          mode === 'seat' && p.legs >= 6 && i === 0
            ? add(legs[1].knee, p.legs === 7 ? [0, 6, -1] : [-5, 7, -4])
            : add(legs[i].knee, [0, 5, -3])
        finger = [0, -0.18, 1]
        inside = [0, -1, 0]
        pole = [side, -0.6, -1]
        break
    }
    if (surface && (hand === 0 || hand === 8)) {
      target = [side * (hips + 6), seat + 2, hand === 8 ? -14 : 7]
      finger = [side * 0.14, 0, 1]
      inside = [0, -1, 0]
      pole = [side, 0.2, -1]
    }
    if (mode === 'prone' && hand === 12) {
      target = byHead(side * 4, -8, 4)
      finger = [side * 0.24, 0.88, 0.18]
      inside = [-side, 0.42, 0]
      pole = [side * 0.6, -1, 0]
    }
    if (mode === 'side' && hand === 12) {
      target = byHead(6, -2, 4)
      finger = [1, 0, 0]
      inside = Y
      pole = [0, -1, 0.3]
    }
    if (mode === 'mat' && hand === 5) {
      target = add(legs[i].knee, [-side * 3, -8, 7])
      finger = [-side, 0, 0.1]
    }
    if (mode === 'lunge' && i === 1 && hand === 11) {
      target = add(legs[i].knee, [side * 12, 0, 10])
      finger = [0, -1, 0]
    }
    const s = side
    const { knee, ankle, hip } = legs[i]
    const outward: V = [s, -0.64, 0.2],
      outwardLow: V = [s * 0.44, -1, -0.5]
    let direction = apply(body, finger),
      normal = apply(body, inside),
      bendToward = apply(body, pole)
    // Curated contacts use world space when constrained by the floor, local
    // face or body space when constrained by another moving landmark.
    function place(position: V, tip: V, inner: V, elbow: V = outward) {
      target = position
      direction = tip
      normal = inner
      bendToward = elbow
    }
    const inward: V = [-s, 0, 0],
      down: V = [0, -1, 0],
      away: V = [0, 0, -1]
    const headAt = (x: number, y: number, z: number) => byHead(x * s, y, z)
    switch (gesture) {
      case 'down':
        place(at(s * (hips + 5), -9, 2), down, inward, outwardLow)
        break
      case 'loose':
        place(add(shoulder, [s * 4, -56, 1]), down, inward, [s, -0.35, -1])
        break
      case 'waist':
        place(
          at(s * (waist + 2), 14, 5),
          apply(body, [-s * 0.4, -0.7, 0.67]),
          inward,
          apply(body, [s, -0.3, -0.51]),
        )
        break
      case 'ear':
        place(headAt(9, 1, 2), Y, inward)
        break
      case 'fist':
        place(headAt(7, -7, 4.6), [s * 0.1, 1, 0], inward, [s * 0.4, -1, 0.78])
        break
      case 'cheek':
        if (plan?.base === 'stand')
          place(headAt(7.5, -5, 5), [s * 0.14, 1, 0], inward, [s * 0.09, -1, 0.68])
        else place(headAt(7, -4, 5), [-s * 0.15, 1, 0], inward, [s * 0.2, -1, 1])
        break
      case 'shoulder':
        place(at(-s * 18.9, 37, 6 + s), [-s * 0.62, 0.08, -0.78], away, [s * 0.08, -1, 1 + s * 0.4])
        break
      case 'out':
        place(at(s * 72, 46, 0), apply(body, [s, 0, 0]), down, away)
        break
      case 'up':
        place(at(s * 13, 103, 0), body[1], inward, apply(body, [s, 0.1, -0.8]))
        break
      case 'back':
        place(at(s * 4, 13, -13), [-s, -0.2, 0.12], Z, apply(body, [s, -1, -1]))
        break
      case 'brace-arm':
        place([shoulder[0] + 3, 3, shoulder[2] + 21], Z, down, [s, -1, -0.8])
        break
      case 'fold-arm':
        place([-s * 3, 4 + i * 3, 68], [-s, 0, 0], down, [s, -0.04, 1])
        break
      case 'support':
        place([shoulder[0] + s * 7, 2, shoulder[2] - 6], [s * 0.7, 0, -0.25], down, [s, -0.1, -1])
        break
      case 'floor':
        place(
          [mode === 'squat' ? shoulder[0] + s * 6 : s * 26, 2, mode === 'squat' ? shoulder[2] + 6 : 44],
          Z,
          down,
          [s, 0, -1],
        )
        break
      case 'toes':
        place([s * 6, 2, 42], Z, down, [s * 0.19, 0, -1])
        break
      case 'thigh': {
        const sit = mode === 'kneel',
          bent = body[1][2] > 0.4
        place(
          add(mix(hip, knee, bent ? 0.8 : 0.35), [bent ? 0 : 3 * s, sit ? 7 : 0, sit ? 0 : 8]),
          sit ? Z : down,
          sit ? down : away,
          outwardLow,
        )
        break
      }
      case 'knee':
        if (plan?.base === 'brace') {
          place(add(knee, [s * 2, 5, 6]), [0, -1, 0.23], away, [s, -0.4, 0.3])
        } else place(add(knee, [s, 5, -1]), [0, -0.28, 1], down, outwardLow)
        break
      case 'shin':
        place(
          add(mix(knee, ankle, 0.38), [s * (plan?.base === 'sit' ? 6.5 : 4), 0, 4]),
          down,
          away,
          outwardLow,
        )
        break
      case 'ankle':
        place(add(ankle, [s * 6.7, 5, 0]), [-s * 0.26, -0.7, 1], down, [s, -0.3, 0.2])
        break
      case 'wrap':
        place(add(legs[0].ankle, [s * 6.3, 6, 3]), [-s, -0.37, 0.34], away, [s, -0.47, 0.25])
        break
      case 'lap':
        place(mix(add(knee, [0, 7, 0]), [0, 21, 19], 0.65), [-s * 0.68, -0.76, 0.85], down, outwardLow)
        break
      case 'high':
        place(at(s * 38, 98, 3), [s * 0.37, 1, 0], Z, [s, 0.1, -0.6])
        break
      case 'crown':
        place(headAt(8, 8, 2), [-s, 0.53, -0.1], down, [s, 0.2, -0.3])
        break
      case 'nape':
        place(headAt(5, 1, -8), [-s, 0.1, -0.45], Z, [s, 0.4, 0.1])
        break
      case 'summit':
        place(at(s * 2.04, 101, 2), Y, inward, [s, 0.2, 0])
        break
      case 'forehead':
        place(headAt(6, 9, 5), [-s, 0.5, 0], down, [s, 0, 0.3])
        break
      case 'chest':
        place(at(s * 4, 38, 15), [-s, 0.35, 0], away, outwardLow)
        break
      case 'reach':
        place(at(s * 35, -5, 4), [s * 0.48, -1, 0.17], away, outwardLow)
        break
      case 'arch':
        place(at(s * 12, 95, 3), [-s, 0.35, 0], down, [s, 0.7, 0])
        break
      case 'ground':
        place(add(shoulder, [-55, 2 - shoulder[1], 3]), [-1, 0, 0], down, [0, 1, 0])
        break
      case 'pillow':
        place(add(head, [0, 5 - head[1], 10]), [s * 0.5, 0, -1], Y, [0, 0.08, 1])
        break
      case 'sphinx':
        place([s * 16, 2, 76], Z, down, [s * 0.2, -1, -0.5])
        break
      case 'chin':
        place(headAt(3, -9, 6), [-s * 0.39, 1, -0.7], Y, [s * 0.27, -1, 1])
        break
      case 'prone':
        place([s * 2, 7 + i * 3, 75], [-s, 0.18, 0.24], Y, [s * 1.54, -0.82, 0.1])
        break
      case 'supine':
        place([s * 37, 4, -95], [s * 0.4, 0, -1], down, [s, -0.14, 0.27])
        break
      case 'rest':
        place([s * 29, 4, 8], [s * 0.1, 0, 1], down, [s, 0, 0.32])
        break
      case 'elbow':
        place(add(head, [0, -8, 1]), [-1, 0.2, 0], Y, [0, -1, 0.5])
        break
      case 'belly':
        place(add(root, [14, 0, 11]), [1, -0.2, 0], away, [0, 1, 0.25])
        break
      case 'drape':
        place(add(legs[1].knee, [4, -1, 6]), [1, -0.2, 0], away, outwardLow)
        break
      case 'heart':
        place(at(s * 6.8, 41, 24), [-s, 0.74, 0], away, [s, -0.55, 0.08])
        break
      case 'overheart':
        place(at(s * 6.8, 89, 6), [-s, 0.74, 0], away, [s, 0.1, 0.23])
        break
      case 'tiny':
        place(headAt(13, -6, 9), Y, away, outwardLow)
        break
      case 'peace':
        place(headAt(6.5, -11, 9), Y, Z, [s, -1, 0.45])
        break
      case 'reverse':
        place(headAt(14, 3, 5), [-s * 0.45, 1, 0.12], away, outwardLow)
        break
      case 'bunny':
        place(headAt(6.6, 10.5, 2), Y, away, [s, -0.38, 0.2])
        break
      case 'paw':
        place(headAt(17, 2, 11), [-s * 0.6, -1, 0.12], away, [s, -0.63, 0.13])
        break
      case 'claw':
        place(headAt(17, 2, 9), [-s * 0.34, 1, 0.2], Z, [s, 0.1, 0.1])
        break
      case 'one':
        place(headAt(14, -3, 10), Y, Z, outwardLow)
        break
      case 'open':
        if (contact === 'rain')
          place(add(root, [s * 38.6, 56.9, 13]), [s, 0.16, 0.15], Y, [s * 0.57, -1, 0.18])
        else place(add(shoulder, [2, -8, 55]), Z, Y, outwardLow)
        break
      case 'flower':
        place(headAt(4.8, -10.8, 7), [s * 0.82, 0.84, 0], [-s, 1, 0], [s, -0.5, 0.14])
        break
      case 'poke':
        place(headAt(11, -10, 9.5), apply(face, [-s * 0.63, 1, -0.13]), away, outwardLow)
        break
      case 'prayer':
        place(at(s * 1.8, 54, 20), Y, inward, [s, -0.86, 0])
        break
      case 'plead':
        place(at(s * 1.8, 38, 21), Y, inward, [s * 0.7, -1, 0.1])
        break
      case 'frame':
        place(headAt(9.5, -2, 13), Y, away, [s, -0.95, 0.38])
        break
      case 'clap':
        place(headAt(14, -1, 7), Y, inward, [s, -0.78, 0.25])
        break
      case 'ears':
        place(headAt(9.1, -1, 2), face[1], mul(face[0], -s), [s, -0.9, 0.45])
        break
      case 'wipe':
        place(headAt(9.3, 5, 4), face[1], mul(face[0], -s), [s, -0.32, 0.28])
        break
      case 'call':
        place(headAt(5.4, -5.1, 9.1), apply(face, [s * 0.21, 0.56, 1]), mul(face[0], -s), [s, -1, 0.11])
        break
      case 'curtain':
        place(gripAt(5, 3, 2), [-0.23, 0.14, 1], inward, [s, -0.45, -1])
        break
      case 'tie':
        place(gripAt(-13, 0, 6), [0.92, 0.15, -0.15], away, [s * 0.12, -1, 0.7])
        break
      case 'vase':
        place(
          gripAt(-6.95, -16, 1.65),
          apply(axes(yaw), [0.53, 0, 0.85]),
          apply(axes(yaw), [0.85, 0, -0.53]),
          [s, -1, 0],
        )
        break
      case 'salute':
        place(headAt(11, 4, 10), [-s, 0.2, 0], away, [s, 0.1, 0.18])
        break
      case 'point':
        if (contact === 'strings' && racket) {
          // Aim the actual index fingertip, not the palm, at a string crossing.
          const tip = local(anchor, racket)((13 * 4) / 6, 38 - (17 * 2) / 6, -0.65)
          const f = unit([-0.79, 0.43, 0.42])
          const n = perpendicular(f, down)
          const palm = local(tip, [cross(f, n), f, n])
          place(palm(-1.4, -10.3, 1.5), f, down, [s, -1, 0.57])
        } else place(add(shoulder, [2, 2, 56]), Z, down, outwardLow)
        break
      case 'cover':
        place(headAt(4, 3, 13), [-s, 0.44, 0], away, outward)
        break
      case 'half':
        place(headAt(13, -3, 9), [-s, 0.72, 0], away, outwardLow)
        break
      case 'peek':
        place(headAt(5.9, -7.2, 12), Y, away, outward)
        break
      case 'collar':
        place(at(s * 11, 46, 10), [-s, 0.08, -0.16], away, outwardLow)
        break
    }
    if (prop === 2 && grips[i]) {
      // A supporting palm meets the butt of the handle. Two closed hands
      // stack along the same shaft, never on top of one another.
      if (hand === 7) {
        const pair = hands.every((h) => h === 7)
        place(
          add(anchor, [pair ? s * 3.3 : 0, pair ? -10.57 : -11.17, 0]),
          [pair ? 0 : -s * 0.68, 0, 1],
          Y,
          outwardLow,
        )
      } else {
        const stacked = both && !hands.includes(7)
        const level = stacked ? (i === primary ? 0.64 : -6.92) : 0
        place(umbrellaPalm(anchor, s, level), [-s * 1.3, 1.94, 3.54], inward, [s * 0.46, -1, 0])
      }
    }
    // Base contacts, before IK and all user offsets. The stock prone
    // "hem" mark points towards the hip, away from the page.
    if (study?.id === 'ES04' || (study?.id === 'EP08' && i === 1)) {
      const bothPages = study.id === 'ES04'
      place([s * 11, bothPages ? 25.5 + s : 20.1, 74], [-s * 0.28, 0.1, 1], down, [
        s * (bothPages ? 1.6 + s * 0.27 : 1.6),
        -1,
        -0.4,
      ])
    } else if (study?.id === 'EP08' && i === 0) {
      place(byHead(-9, -12, -4), [0.78, 0.16, 0.61], Y, [-1.95, -1, 0.41])
    } else if (study?.id === 'E111' && i === 1) {
      place(at(18, 15, 18.3), [-0.89, 0.08, -0.2], down, [1, 0.54, 0.42])
    } else if (study?.id === 'E204' && i === 0) {
      place(byHead(-13, -25, 13), [0.22, 0.1, 1], [1, 0.1, 0], outwardLow)
    } else if (study?.id === 'E204' && i === 1) {
      place(byHead(3, -29, 12), [-0.23, 0.95, 0.1], [0.1, 0.1, 1], [1, -1, 0.5])
    } else if (study?.id === 'E206' && i === 0) {
      place(byHead(-10, -4, 2), [0.15, 0.76, 0.65], [1, 0, 0], [-0.4, -1, 0.48])
    } else if (study?.id === 'E511' && i === 0) {
      place([knee[0] + s * 14, ground + 26, knee[2] + 1], [0, -1, 0.2], [0, 0, -1], outwardLow)
    } else if (study?.id === 'E211' && i === 1) {
      place(byHead(10, -1, 7), [-0.75, 0.6, -0.2], inward)
    }
    const forward = unit(direction)
    const [elbow, wrist] = bend(shoulder, sub(target, mul(forward, 4.2)), bendToward, upper, lower)
    return {
      side,
      hand,
      gesture,
      shoulder,
      elbow,
      wrist,
      palm: add(wrist, mul(forward, 4.2)),
      forward,
      inside: perpendicular(forward, normal),
    }
  })
  return {
    id,
    plan,
    contact,
    racket,
    mode,
    seat,
    tags,
    ground,
    root,
    legs,
    arms,
    fit,
    body,
    collar,
    head,
    face,
    downward,
    rear,
    prop,
    anchor,
    sign,
    yaw,
  }
}
export type Rig = ReturnType<typeof baseRig> & {
  edits?: RigEdits
  cautions?: string[]
  study?: StudyItem
  studyHidden?: string
}
export function poseRig(recipe: Recipe): Rig {
  const item = studyProp(recipe)
  const base = baseRig(recipe, item)
  const rig: Rig = recipe.rig ? articulate(base, recipe.rig) : base
  if (item) {
    rig.study = item
    rig.prop = item.prop
    const [right, left] = recipe.rig?.mirror ? [rig.arms[1], rig.arms[0]] : rig.arms
    const arm = ['EP08', 'E111', 'EM03', 'E211'].includes(item.id) ? left : right
    rig.sign = arm.side
    rig.anchor = add(add(arm.palm, mul(arm.forward, 2.4)), mul(arm.inside, 2.1))
    if (item.id === 'EP08' || item.id === 'ES04')
      rig.anchor = [rig.root[0], rig.ground, rig.root[2] + 88]
    if (item.id === 'E111') rig.anchor = local(rig.root, rig.body)(0, 15, 9.5)
    if (item.id === 'ER10' || item.id === 'E106') {
      rig.anchor = mix(right.palm, left.palm)
      const span = len(sub(right.palm, left.palm))
      if (span > 42 || span < 11) rig.studyHidden = '双手间距不适合抱枕'
    }
    const clearance = rig.anchor[1] - rig.ground
    if (
      (item.id === 'E511' && clearance < 24.2) ||
      (item.id === 'E505' && clearance < 14) ||
      (item.id === 'EQ10' && clearance < 57)
    )
      rig.studyHidden = '手离支撑面太近'
    if (item.id === 'EM03' && (right.palm[1] - rig.ground < 8 || right.palm[1] - rig.ground > 29))
      rig.studyHidden = '手已离开箱沿'
  }
  return rig
}

export function splitDrape(r: Rig) {
  const [left, right] = r.legs.map((l) => unit(sub(l.knee, l.hip)))
  // Raised or divergent thighs need two drape panels. A single plane here
  // would cut through both knees or bridge the whole space between them.
  return (
    dot(left, right) < 0.47 ||
    r.mode === 'lunge' ||
    r.plan?.base === 'ankle-sit' ||
    r.plan?.base === 'balance'
  )
}

// A floor pose often needs a few extra degrees to make its hand contacts
// readable. Preserve the order of the four camera stops for those poses too.
export const highPitch = (level: number) => Math.max(21, level + 15)
export function initialOrbit(r: Rig, angle: number) {
  const yaw = (r.plan?.orbit[0] ?? 0) + (r.rear ? 180 : 0)
  const level = r.plan?.orbit[1] ?? (r.mode === 'seat' ? 9 : 5)
  const pitch = [level, highPitch(level), -11, 90][angle] ?? level
  return { yaw, pitch }
}

// Projection for both the editable studio's SVG and its COCO-18 export. The
// orbit viewer fits its own full silhouette, with no crop or recipe mutation.
export function lineView(recipe: Recipe) {
  if (!recipe.rig && !linePoseId(recipe)) return
  const rig = poseRig(recipe)
  if (!recipe.rig && (!rig.id || !rig.plan)) return
  return fittedRig(recipe, rig)
}

/** A single lens and crop for the production sheet, its control images and
 * the articulated studio view. Works for approximate poses as well. */
export function fittedRig(recipe: Recipe, rig: Rig) {
  const { yaw, pitch } = initialOrbit(rig, recipe.parts.angle)
  const [u, v, n] = axes(yaw, -pitch)
  const [a, b] = ratios[recipe.ratio].split(':').map(Number)
  const w = (512 * a) / b,
    h = 512
  const half = rig.id?.startsWith('U') ?? false
  const frame = half && recipe.parts.frame !== 3 ? 0 : recipe.parts.frame
  const sensor = (p: V): V => {
    const d = sub(p, rig.root),
      k = cameraDistance / (cameraDistance - dot(d, n))
    return [k * dot(d, u), -k * dot(d, v), k]
  }
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity
  const include = (p: V, size: number) => {
    const [x, y, k] = sensor(p)
    left = Math.min(left, x - k * size)
    right = Math.max(right, x + k * size)
    top = Math.min(top, y - k * size)
    bottom = Math.max(bottom, y + k * size)
  }
  // Approximate the crown and the brim separately. A large sphere around
  // the head would shrink the subject unnecessarily in a portrait crop.
  const includeHeadwear = () => {
    const id = Number(recipe.accents?.accessory?.slice(2))
    if (!(id >= 405 && id <= 443)) return
    const at = local(rig.head, rig.face)
    const cone = id === 433 || id === 440
    const wide = id === 410 || id === 432 || cone
    const w = wide ? 21 : id === 418 ? 18 : id === 429 ? 22 : id <= 420 ? 16 : 13
    const z = wide ? 23 : id === 418 || id === 412 || id === 420 ? 19 : id <= 420 ? 17 : 13
    // Sample the ellipse in the head frame for pitched or tilted heads.
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8
      include(at(w * Math.cos(a), id === 429 ? 11 : 5, z * Math.sin(a)), 1.4)
    }
    if (cone) include(at(0, 20.2, 0), 1)
    else if (id === 437) include(at(0, 16.5, 0), 3.3)
    else for (const side of [-1, 1]) include(at(side * 5.5, 11.7, 1.5), 6.4)
  }
  includeHeadwear()
  include(rig.head, recipe.parts.hair === 4 ? 17 : 14)
  const fullUmbrella = rig.prop === 2 && frame === 1
  if (fullUmbrella) umbrellaBounds(rig.anchor, include)
  if (rig.contact && rig.racket) {
    const racket = local(rig.anchor, rig.racket)
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8
      include(racket(13 * Math.cos(a), 38 + 17 * Math.sin(a), 0), 1.23)
    }
  }
  include(rig.root, 4)
  for (const a of rig.arms) {
    include(a.shoulder, 6)
    include(a.elbow, 5)
    include(a.palm, 4)
    include(add(a.palm, mul(a.forward, 10)), 3)
  }
  if (!half)
    for (const l of rig.legs) {
      include(l.knee, 7)
      include(l.ankle, 9)
      include(add(l.ankle, mul(l.shoe[2], 16)), 6)
    }
  // Preserve the source framing, including raised fingers and shoe tips.
  let scale = fullUmbrella
    ? Math.min((0.926 * w) / (right - left), (0.93 * h) / (bottom - top))
    : Math.min((0.89 * w) / (right - left), (0.91 * h) / (bottom - top))
  let cx = w / 2 - ((left + right) * scale) / 2
  let cy = half ? 0.975 * h - bottom * scale : h / 2 - ((top + bottom) * scale) / 2
  if (frame === 3 || (!half && frame !== 1)) {
    // Fit anatomical landmarks after projection, rather than assuming the
    // subject stands upright. The near chest, hips, mid-thigh or shin can
    // be left, right or even above the head in reclining and inverted poses.
    const full = scale
    const [headX, headY] = sensor(rig.head)
    const [hipX, hipY] = sensor(rig.root)
    const dx = hipX - headX,
      dy = hipY - headY
    const lateral = Math.abs(dx) > Math.abs(dy)
    left = top = Infinity
    right = bottom = -Infinity
    const at = local(rig.head, rig.face)
    includeHeadwear()
    include(rig.head, 10.4)
    include(at(0, 7.7, -1), 5.9)
    if (recipe.parts.hair === 4) include(at(0, 12.2, -3), 5.4)
    include(at(0, -9.5, 4), 1.2)
    include(rig.collar, 4)
    include(mix(rig.collar, rig.root, 0.19), 1)
    // A tight back view has no visible facial keypoints. Keep both shoulders
    // and the neck in frame so the pose guide still has a usable triangle.
    const eye = add(rig.root, mul(n, cameraDistance))
    if (dot(unit(sub(eye, rig.head)), rig.face[2]) < 0.05)
      for (const arm of rig.arms) include(arm.shoulder, 2)
    const fit = () => Math.min((0.924 * w) / (right - left), (0.94 * h) / (bottom - top))
    scale = fit()
    // Foreshortening can line up the chest, hips and knees in screen space.
    // Keep each successively wider crop below the previous magnification
    // even when no new landmark happens to extend the projected bounds.
    const widen = (fraction: number) => {
      scale = Math.min(fit(), full + (scale - full) * fraction)
    }
    if (frame !== 3) {
      for (const a of rig.arms) {
        include(a.shoulder, 5)
        // A medium or wider crop should retain the authored hand gesture.
        // Include the wrist even when a foreshortened elbow hides its palm.
        if (frame !== 0 || Math.abs(sensor(a.wrist)[0] - hipX) <= 42) include(a.wrist, 2.4)
      }
      // On a narrow sensor the tieback can sit outside both shoulders.
      if (rig.contact === 'curtain' || rig.contact === 'vase') {
        for (const a of rig.arms) {
          include(a.wrist, 3)
          include(a.palm, 5)
        }
        if (rig.contact === 'vase') include(add(rig.anchor, [0, -22, 0]), 5)
      }
      include(rig.root, 4)
      widen(0.78)
    }
    if (frame === 4 || frame === 2) {
      for (const l of rig.legs) include(mix(l.hip, l.knee, 0.46), 3)
      widen(0.79)
    }
    if (frame === 2) {
      for (const l of rig.legs) {
        include(l.knee, 7)
        include(mix(l.knee, l.ankle, 0.17), 3)
      }
      widen(0.76)
    }
    cx = w / 2 - ((left + right) * scale) / 2
    cy = h / 2 - ((top + bottom) * scale) / 2
    if (lateral) cx += Math.sign(dx) * Math.min(0.16 * w, 0.48 * w - ((right - left) * scale) / 2)
    else cy += Math.sign(dy) * Math.min(0.16 * h, 0.48 * h - ((bottom - top) * scale) / 2)
  }
  const project = (p: V): V => {
    const [x, y, k] = sensor(p)
    return [cx + x * scale, cy + y * scale, k * scale]
  }
  return { rig, w, h, project, half, frame, axis: n, scale, basis: [u, v, n] as Axes }
}

export function lineJoints(recipe: Recipe) {
  const view = lineView(recipe)
  if (!view) return
  const { rig, w, h, project, half } = view
  return projectBody(rig, w, h, project, half, view.axis)
}

// Anatomical COCO-18 order never changes when a viewer orbits. Visibility is
// evaluated against the current camera, not against the original front card.
export function projectBody(
  rig: Rig,
  w: number,
  h: number,
  project: (p: V) => V,
  half: boolean,
  axis: V,
) {
  const eye = add(rig.root, mul(axis, cameraDistance))
  const front = unit(sub(eye, rig.head))
  const facing = dot(front, rig.face[2])
  const rear = facing < 0.05
  const profile = facing < 0.33 ? Math.sign(dot(front, rig.face[0])) : 0
  const face = local(rig.head, rig.face)
  // COCO marks the visible eye opening, not the full travel of the pupil.
  const eyeY = 0.27 - (rig.downward?.drop ?? 0) * 0.5
  const points = [
    face(0, -2, 9.6),
    rig.collar,
    ...rig.arms.flatMap((a) => [a.shoulder, a.elbow, a.wrist]),
    ...rig.legs.flatMap((l) => [l.hip, l.knee, l.ankle]),
    face(-3, eyeY, 7.7),
    face(3, eyeY, 7.7),
    face(-7.3, -1, 0),
    face(7.3, -1, 0),
  ]
  return points.map((p, i) => {
    const [px, py] = project(p)
    const x = px / w,
      y = py / h
    const hidden =
      (rear && (i === 0 || i >= 14)) ||
      (half && [9, 10, 12, 13].includes(i)) ||
      (profile > 0 && [14, 16].includes(i)) ||
      (profile < 0 && [15, 17].includes(i))
    const digits = i === 4 || i === 7 ? fingerPaths(rig.arms[i === 4 ? 0 : 1]) : undefined
    if (digits) {
      const hand = [p, ...digits.flat()].map((point) => {
        const [u, v] = project(point)
        return { x: u / w, y: v / h, v: u >= 0 && u <= w && v >= 0 && v <= h ? 1 : 0 }
      })
      return { x, y, v: !hidden && x >= 0 && x <= 1 && y >= 0 && y <= 1 ? 1 : 0, hand }
    }
    return { x, y, v: !hidden && x >= 0 && x <= 1 && y >= 0 && y <= 1 ? 1 : 0 }
  })
}
