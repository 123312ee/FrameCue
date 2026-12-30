import type { Recipe } from './engine.ts'
import { actionParts } from './catalog.ts'

// The portable representation is a small, bounded set of offsets on a pose.
// Angles are degrees, positions are model centimetres, finger curls are %.
// No evaluated triangle buffers, photo landmarks or filenames are persisted.
export const sections = ['face', 'body', 'rightArm', 'leftArm', 'rightLeg', 'leftLeg'] as const
export type RigPart = (typeof sections)[number]
export type Limb = Exclude<RigPart, 'face' | 'body'>
export const digits = ['thumb', 'index', 'middle', 'ring', 'little'] as const
export const handNames = [
  '沿用',
  '自然',
  '展开',
  '握拳',
  '比 V',
  '指向',
  '轻捏',
  '比心',
  '弯握',
] as const
export const handNamesEn = [
  '',
  'relaxed fingers',
  'fingers spread',
  'closed fist',
  'V sign',
  'pointing index finger',
  'a delicate pinch',
  'a finger heart',
  'cupped fingers',
]
export const curls = [
  [18, 12, 16, 21, 26],
  [18, 12, 16, 21, 26],
  [0, 0, 0, 0, 0],
  [92, 98, 100, 100, 96],
  [78, 0, 0, 98, 95],
  [67, 0, 96, 98, 97],
  [69, 50, 22, 26, 31],
  [72, 39, 85, 89, 93],
  [50, 58, 61, 66, 69],
] as const
export const dialLimits = {
  dx: [-180, 180],
  dy: [-180, 180],
  dz: [-180, 180],
  twist: [-180, 180],
  yaw: [-90, 90],
  tilt: [-70, 70],
  roll: [-65, 65],
  gazeX: [-30, 30],
  gazeY: [-25, 25],
  shift: [-18, 18],
  sink: [0, 32],
  sway: [-17, 17],
  pelvis: [-38, 38],
  hipRoll: [-16, 16],
  lift: [-4, 5],
  ahead: [-5, 7],
  locked: [0, 1],
  shape: [0, handNames.length - 1],
  thumb: [0, 100],
  index: [0, 100],
  middle: [0, 100],
  ring: [0, 100],
  little: [0, 100],
  splay: [-3, 15],
  thumbYaw: [-44, 38],
  opposition: [-28, 35],
  touch: [0, 4],
} as const
export type Dial = keyof typeof dialLimits
export type Dials = Partial<Record<Dial, number>>
export type RigEdits = { version: 1; mirror?: true } & Partial<Record<RigPart, Dials>>
export const isArm = (section: RigPart): section is 'leftArm' | 'rightArm' =>
  section === 'leftArm' || section === 'rightArm'
export const isLeg = (section: RigPart): section is 'leftLeg' | 'rightLeg' =>
  section === 'leftLeg' || section === 'rightLeg'
export function hasLockedAnkle(r: Recipe) {
  return !!(r.rig?.leftLeg?.locked || r.rig?.rightLeg?.locked)
}
export function requireFreeAnkles(r: Recipe) {
  if (hasLockedAnkle(r)) throw Error('请先解锁脚踝，再套用全身动作')
}
export const sideIndex = (key: Limb) => (key === 'leftLeg' || key === 'leftArm' ? 1 : 0)
const limbKeys = ['dx', 'dy', 'dz', 'twist', 'yaw', 'tilt', 'roll'] as const
export const fingerDials = [...digits, 'splay', 'thumbYaw', 'opposition', 'touch'] as const
const armKeys = [...limbKeys, 'lift', 'ahead', 'shape', ...fingerDials] as const
const legKeys = [...limbKeys, 'locked'] as const
export const dials: Record<RigPart, readonly Dial[]> = {
  face: ['yaw', 'tilt', 'roll', 'gazeX', 'gazeY'],
  body: ['yaw', 'tilt', 'roll', 'shift', 'sway', 'sink', 'pelvis', 'hipRoll'],
  leftArm: armKeys,
  rightArm: armKeys,
  leftLeg: legKeys,
  rightLeg: legKeys,
}
const smaller: Partial<Record<RigPart | 'arm' | 'leg', Partial<Record<Dial, [number, number]>>>> = {
  face: { yaw: [-65, 65], tilt: [-38, 42], roll: [-35, 35] },
  body: { yaw: [-55, 55], tilt: [-32, 55], roll: [-35, 35] },
  arm: { dx: [-115, 115], dy: [-115, 115], dz: [-115, 115], roll: [-39, 39] },
  leg: { twist: [-88, 88], yaw: [-65, 65], tilt: [-38, 60], roll: [-30, 30] },
}
export const limits = (k: RigPart, name: Dial) =>
  smaller[isArm(k) ? 'arm' : isLeg(k) ? 'leg' : k]?.[name] ?? dialLimits[name]
export const isFinger = (key: Dial) => digits.some((k) => key === k)
export function confined(section: RigPart, axis: Dial, n: number) {
  const [min, max] = limits(section, axis)
  return Math.max(min, Math.min(max, Math.round(n * 100) / 100))
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}
function invalid(): never {
  throw Error('关节记录不完整或数值超出范围。请重新导出动作。')
}
export function readRigEdits(input: unknown): RigEdits | undefined {
  if (input == null) return undefined
  if (!record(input) || input.version !== 1) invalid()
  const next: RigEdits = { version: 1 }
  for (const key of Object.keys(input)) {
    if (key === 'version') continue
    if (key === 'mirror') {
      if (typeof input.mirror !== 'boolean') invalid()
      if (input.mirror) next.mirror = true
      continue
    }
    if (!sections.some((k) => k === key)) invalid()
    const part = key as RigPart,
      value = input[part]
    if (!record(value)) invalid()
    const current: Dials = {}
    for (const [attr, n] of Object.entries(value)) {
      const dial = attr as Dial
      if (!dials[part].includes(dial) || typeof n !== 'number' || !Number.isFinite(n)) invalid()
      const [min, max] = limits(part, dial)
      if (
        n < min ||
        n > max ||
        ((dial === 'shape' || dial === 'locked' || dial === 'touch') && !Number.isInteger(n))
      )
        invalid()
      const v = confined(part, dial, n)
      if (v || isFinger(dial)) current[dial] = v
    }
    if (Object.keys(current).length) next[part] = current
  }
  return Object.keys(next).length > 1 ? next : undefined
}
export function setDials(ed: RigEdits | undefined, part: RigPart, values: Dials) {
  const current = { ...ed?.[part] }
  for (const key of Object.keys(values) as Dial[]) {
    if (values[key] === undefined) delete current[key]
    else current[key] = confined(part, key, values[key]!)
  }
  return readRigEdits({ version: 1, ...ed, [part]: current })
}
export function resetPart(ed: RigEdits | undefined, part: RigPart) {
  const next = { version: 1, ...ed }
  delete next[part]
  return readRigEdits(next)
}
// Legacy controls refer to the sides of the original card, while a rig
// uses anatomical sockets. Replacing one part releases only its offsets.
// Explicitly selecting the neutral head also clears a custom head turn.
export function reconcileRig(before: Recipe, after: Recipe, fields: (typeof actionParts)[number][]) {
  if (!before.rig || !fields.length) return
  if (fields.length === actionParts.length) {
    delete after.rig
    return
  }
  const source = before.custom.pose
  const rear = source?.view === 'back' && !fields.includes('torso')
  const mirrored = !!before.rig.mirror !== !!rear
  let next: RigEdits | undefined = before.rig
  for (const key of fields) {
    if (key === 'head') next = resetPart(next, 'face')
    if (key === 'torso') next = resetPart(next, 'body')
    if (key === 'legs') next = resetPart(resetPart(next, 'leftLeg'), 'rightLeg')
    if (key === 'left' || key === 'right') {
      // useProp also passes the unchanged side through. Preserve that hand.
      if (fields.includes('prop') && before.parts[key] === after.parts[key]) continue
      next = resetPart(next, (key === 'left') === mirrored ? 'leftArm' : 'rightArm')
    }
  }
  if (!next) {
    delete after.rig
    return
  }
  if (next !== before.rig) after.rig = next
  // The old leg selector reuses the seat index for kneeling, squats and
  // floor poses. Retain this base when just an arm or torso is changed.
  // Drop the preset name and its obsolete authored gesture description.
  if (
    !after.custom.pose &&
    source &&
    !fields.includes('legs') &&
    (source.code.startsWith('FC2-') || source.code === 'RIG-EDIT' || rear)
  ) {
    const seat = [5, 6, 7].includes(after.parts.legs)
    const text = source.bodyZh || (seat ? '坐在座面上' : '站立')
    after.custom.pose = {
      code: 'RIG-EDIT',
      name: '自由组合',
      zh: text,
      bodyZh: text,
      ...(rear && { view: 'back' }),
      ...(seat &&
        source.requires?.some((k) => k === 'seat' || k === 'bench') && {
          requires: [after.parts.legs === 7 ? 'bench' : 'seat'],
          supportZh: '能坐稳的座位',
        }),
    }
  }
}
const reflectKeys: Dial[] = ['dx', 'twist', 'yaw', 'roll', 'gazeX', 'shift', 'pelvis', 'hipRoll']
export const otherPart: Record<RigPart, RigPart> = {
  face: 'face',
  body: 'body',
  leftArm: 'rightArm',
  rightArm: 'leftArm',
  leftLeg: 'rightLeg',
  rightLeg: 'leftLeg',
}
export function mirrorEdits(ed?: RigEdits) {
  const next: RigEdits = { version: 1 }
  if (!ed?.mirror) next.mirror = true
  for (const part of sections)
    if (ed?.[part]) {
      const d = { ...ed[part] }
      for (const key of reflectKeys) if (d[key]) d[key] = -d[key]!
      next[otherPart[part]] = d
    }
  return readRigEdits(next)
}
export const editedFingers = (d?: Dials) =>
  !!d && (!!d.shape || fingerDials.some((k) => d[k] !== undefined))
export const curlOf = (d: Dials, finger: (typeof digits)[number]) =>
  d[finger] ?? curls[d.shape ?? 0][digits.indexOf(finger)]
