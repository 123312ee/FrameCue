import type { Rig } from './pose3d-rig.ts'
import type { Sculpt } from './pose3d-mesh.ts'
import { axes, add, local, mul, mix, sub, unit, len } from './rig-vectors.ts'

const paper = 0xfff3d5,
  ink = 0x282a36,
  brass = 0xd19850,
  wood = 0xaa754c
const signs = [-1, 1]

// Resting books have a support plane independent of the hand. The arms
// can move off the page without lifting the book into the air.
function reading(m: Sculpt, r: Rig) {
  const waist = r.study?.id === 'E111'
  const basis = axes(waist ? r.yaw : 0)
  const at = local(r.anchor, basis)
  const height = waist ? 3.55 : 1.34
  const cover = 0x416077
  m.block(at(0, 0.18, 0), [18, 0.18, 12.2], cover, basis)
  for (const s of signs) {
    m.block(at(s * 8.85, height / 2 + 0.16, 0), [8.55, height / 2 - 0.16, 11.8], paper, basis)
    for (let i = 0; i < 8; i++)
      m.block(
        at(s * 8.6, height + 0.03, -7 + 1.9 * i),
        [i === 7 ? 3.6 : 5.8, 0.035, 0.12],
        0xbba88c,
        basis,
      )
  }
  m.rod(at(0, height - 0.18, -11.74), at(0, height - 0.18, 11.74), 0.31, 0xc5b599)
  m.block(at(-3.8, height + 0.07, 8.1), [0.63, 0.05, 5], 0xac543a, basis)
}

function bookSpine(m: Sculpt, r: Rig, probe: boolean) {
  const basis = axes(r.sign * 120)
  const at = local(r.anchor, basis)
  const green = 0x28634d
  // A short pull away from the shelf, spine first. One shelf and its
  // outer support keep the book grounded without modelling an entire room.
  m.block(at(0, 0, 8.5), [1.8, 11.1, 8.1], paper, basis)
  for (const s of signs) m.block(at(s * 1.94, 0, 8.3), [0.18, 11.5, 8.6], green, basis)
  m.block(at(0, 0, 0.15), [2.1, 11.5, 0.54], green, basis)
  for (const y of [-8, 6, 8]) m.block(at(0, y, -0.4), [2.05, 0.16, 0.05], brass, basis)
  if (probe) return
  const h = r.anchor[1] - r.ground - 13.45
  m.block(at(r.sign * 4, -12.5, 17), [11, 1, 11.5], wood, basis)
  m.block(at(r.sign * 14, -13.45 - h / 2, 17), [1, h / 2, 11.5], wood, basis)
}

function handbag(m: Sculpt, r: Rig) {
  const basis = axes(-r.sign * 18)
  const at = local(r.anchor, basis)
  m.path(
    [at(-7, -11, 0), at(-5, -4, 0), at(-3, 0, 0), at(3, 0, 0), at(5, -4, 0), at(7, -11, 0)],
    0.87,
    ink,
  )
  m.block(at(0, -16.8, 0), [10.9, 7.3, 4.5], 0x1d1e28, basis, 0.38)
  m.block(at(0, -13.5, 0.46), [10.85, 3.8, 4.55], 0x343443, basis)
  m.block(at(0, -17, 5.3), [1.65, 1.32, 0.48], brass, basis)
  for (const s of signs) m.ball(at(7 * s, -9.7, 0), 1.03, brass)
}

function hanger(m: Sculpt, r: Rig) {
  const basis = axes(-r.sign * 14)
  const at = local(r.anchor, basis)
  m.path(
    [
      at(-3.2, 0, 0),
      at(-3, 2, 0),
      at(0, 3.2, 0),
      at(2.8, 1.8, 0),
      at(2.8, -1, 0),
      at(0, -3, 0),
      at(0, -6, 0),
    ],
    0.46,
    brass,
  )
  m.path([at(-18, -12, 0), at(0, -5.5, 0), at(18, -12, 0), at(-18, -12, 0)], 1.15, wood)
  for (const s of signs)
    m.path([at(s * 11, -24, 2), at(s * 13, -9.5, 0), at(s * 11, -24, -2)], 0.57, ink)
  const h = Math.min(84, r.anchor[1] - r.ground - 1)
  m.loft(
    r.anchor,
    basis,
    [
      [-h, 19, 4],
      [-h * 0.78, 16, 3],
      [-42, 11, 2.7],
      [-28, 14, 3],
      [-23, 12, 2],
    ],
    ink,
    24,
    0.51,
  )
  m.rod(at(-11, -23, 1.1), at(11, -23, 1.1), 0.55, 0x514958)
}

function pillow(m: Sculpt, r: Rig) {
  const at = local(r.anchor, axes(r.yaw))
  m.block(r.anchor, [15.4, 15.8, 12.9], 0xf4ddae, axes(r.yaw), 0.57)
  for (let x = -10; x <= 10; x += 2) {
    const z = 12.89 * Math.pow(1 - Math.pow(Math.abs(x) / 15.4, 2 / 0.57), 0.57 / 2)
    m.path([at(x, -11, z - 0.7), at(x, 0, z), at(x, 11, z - 0.7)], 0.24, 0xd4b582)
  }
}

function rabbit(m: Sculpt, r: Rig) {
  const s = r.edits?.mirror ? -1 : 1
  const at = local(r.anchor, axes())
  const fur = 0xffe9d0
  m.ball(at(-s * 5, 0, 2), [13, 13, 8.2], fur)
  m.ball(at(s * 8, -3, 3), [9.2, 9.2, 8], fur)
  for (const side of signs) {
    const from = at(11 * s, -3 + 3 * side, 3)
    const to = at(24 * s, 0.5 + 5 * side, 1.5)
    m.path([from, mix(from, to), to], [2.2, 3.2, 1], fur)
    m.rod(add(from, [0, 0, 2.5]), add(to, [0, 0, 1]), 1, 0xe1a298)
    m.ball(at(s * 9, -3 + side * 3.7, 10.4), 0.78, ink)
    m.ball(at(-s * 6, side * 10, 5), [5, 4.4, 4], fur)
  }
  m.ball(at(5 * s, -3, 10.55), [0.9, 1.25, 0.65], 0xc18074)
}

export function luggage(m: Sculpt, r: Rig) {
  const hand = r.arms[r.edits?.mirror ? 1 : 0]
  const s = hand.side
  const at = local(hand.palm, axes())
  const h = hand.palm[1] - r.ground
  const dark = 0x4b6462
  m.block(at(16 * s, -h + 1, 0), [16, 1, 21], dark)
  for (const side of signs) {
    m.block(at(16 * s, -h / 2, 20 * side), [16, h / 2, 1], dark)
    m.block(at((16 + 15 * side) * s, -h / 2, 0), [1, h / 2, 20], dark)
  }
  m.block(at(16 * s, -h + 19, -22), [16, 19, 1.4], dark)
  m.block(at(16 * s, -h + 19, -20.55), [14, 17, 0.5], 0x95a7a0)
}

export function foldedTop(m: Sculpt, r: Rig) {
  const basis = axes(r.yaw)
  const on = local(r.anchor, basis)
  m.block(on(0, 3.3, 0), [12.3, 3.4, 9.8], 0xf8dfb2, basis, 0.4)
  for (const x of signs) m.block(on(x * 6, 6, 1), [4.3, 1.7, 8], 0xf5d2a2, basis, 0.6)
  m.block(on(0, 7, -5), [4.5, 1.7, 1.8], 0xd4ab80, basis)
}

function hairbrush(m: Sculpt, r: Rig) {
  const basis = axes(r.yaw, -9, -r.sign * 10)
  const at = local(r.anchor, basis)
  const rose = 0xe891a2
  m.rod(at(0, -5, 0), at(0, 9, 0), 1.23, rose)
  m.ball(at(0, 13, 0), [3.55, 6.4, 1.76], 0xf1adb9, basis)
  for (let i = 0; i < 6; i++) m.rod(at(2, 9 + i * 1.5, 0), at(4.5, 9 + i * 1.5, -1.7), 0.34, 0xa96171)
}

function lipstick(m: Sculpt, r: Rig) {
  const lip = local(r.head, r.face)(0, -4.8, 9.15)
  const reach = sub(lip, r.anchor)
  const tip = len(reach) > 0.01 ? unit(reach) : r.face[2]
  const at = (d: number) => add(r.anchor, mul(tip, d))
  const h = Math.min(9, Math.max(4, len(reach)))
  m.rod(at(-4.3), at(h - 3.6), 1.03, ink)
  m.rod(at(h - 3.6), at(h - 1.5), 0.83, brass)
  m.rod(at(h - 1.5), at(h), 0.66, 0xad283e)
}

function clip(m: Sculpt, r: Rig) {
  const basis = axes(r.yaw, 8, r.sign * 29)
  const at = local(r.anchor, basis)
  m.block(r.anchor, [4.8, 1.7, 1.25], 0xfff4d8, basis, 0.47)
  for (let x = -4; x <= 4; x += 2)
    m.path([at(x, 0, 0), at(x, -2, 0.6), at(x, -3.7, -1.5)], [0.64, 0.52, 0.25], 0xfbeac7)
  m.ball(at(0, 0, 1.3), 0.8, brass)
}

function towel(m: Sculpt, r: Rig) {
  const at = local(r.root, r.body)
  const white = 0xfff8e7
  m.path([at(-9, 49, -4), at(0, 49, -8), at(9, 49, -4)], 4.1, white)
  for (const a of r.arms) {
    const s = a.side
    const hand = add(a.palm, mul(a.inside, 1.8))
    const end = add(hand, [s * 2, -12, 0])
    m.path(
      [
        at(s * 9, 49, -4),
        at(s * 12, 50, 0),
        at(s * 15, 47, 8),
        add(mix(at(s * 15, 47, 8), hand), [0, -4, 1]),
        hand,
        end,
      ],
      [4.15, 4.7, 4.5, 3.45, 2.1, 4.4],
      white,
    )
    m.block(end, [4.4, 1.2, 4.45], 0xb4c8c7, axes(), 0.85)
  }
}

function shoulderBag(m: Sculpt, r: Rig, probe: boolean) {
  const at = local(r.root, r.body)
  const s = r.sign
  const basis = axes(r.yaw + s * 50)
  const center = at(s * (r.fit.hips + 5), 12, 11)
  const bag = local(center, basis)
  if (!probe)
    m.path(
      [
        bag(-s * 7, 6, 0),
        at(s * 14, 30, 13),
        at(s * 11, 46, 7),
        at(s * 11, 50, 1),
        at(s * 11, 49, -4),
        at(s * 14, 33, -10),
        bag(s * 7, 6, 0),
      ],
      0.94,
      0xc29466,
    )
  m.block(center, [9, 7, 4.1], 0xf5dcaf, basis, 0.44)
  m.block(bag(0, 3, 0.65), [9, 4, 3.9], 0xdaba8f, basis, 0.44)
  m.ball(bag(0, 0, 4.75), 1.25, brass)
}

export function drawStudyProp(m: Sculpt, r: Rig, probe = false) {
  if (!r.study || r.studyHidden) return
  switch (r.study.id) {
    case 'EP08':
    case 'ES04':
    case 'E111':
      return reading(m, r)
    case 'E505':
      return bookSpine(m, r, probe)
    case 'E511':
      return handbag(m, r)
    case 'EQ10':
      return hanger(m, r)
    case 'ER10':
      return pillow(m, r)
    case 'EM03':
      luggage(m, r)
      return foldedTop(m, r)
    case 'E106':
      return rabbit(m, r)
    case 'E204':
      return hairbrush(m, r)
    case 'E206':
      return lipstick(m, r)
    case 'E211':
      return clip(m, r)
    case 'E312':
      return towel(m, r)
    case 'E410':
      return shoulderBag(m, r, probe)
  }
}
