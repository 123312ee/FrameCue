import {
  add,
  apply,
  axes,
  cross,
  local,
  mix,
  mul,
  perpendicular,
  unit,
  type Axes,
  type Rig,
  type V,
} from './pose3d-rig.ts'
import { dim, ellipse, Sculpt, tau } from './pose3d-mesh.ts'

const ivory = 0xfffbec
const glaze = [
  0xd4cfc8, 0xe7ded2, 0xe9e3dc, 0xf4f1e9, 0xcfc9c2, 0xeee7dc, 0xfaf5ed, 0xfffdfa, 0xfffdfa, 0xfaf4e7,
  0xffffff, 0xfffcf1, 0xc3b8a9, 0xd1c5b5, 0xb19176,
]
const coffee = [0x643418, 0xd6a064, 0xe8b783, 0xa96333, 0x72371a]

/** A level cup. Put the outer curve of its handle inside the curled fingers,
 * away from the back of the hand. The foot rests on the open palm if present. */
export function heldCup(m: Sculpt, r: Rig) {
  const basis = axes(r.yaw)
  const grip = r.arms.find((a) => a.hand === 6)
  const palm = r.arms.find((a) => a.hand === 7 || a.hand === 14)
  const s = r.sign
  const twoHands = !!(grip && palm)
  const rest = palm && add(palm.palm, mul(palm.inside, twoHands ? 1.77 : 1.62))
  const center = grip
    ? local(r.anchor, basis)(-s * (palm ? 2.86 : 1.85), 0, palm ? 0.94 : -1.31)
    : rest
      ? add(rest, [0, 4.25, 0.54])
      : r.anchor
  if (rest && grip) center[1] = rest[1] + 4.25
  const at = local(center, basis)
  // The wall turns inwards around the rolled lip and runs down to the
  // meniscus. The dark inner wall stays distinct even in the thumbnail.
  m.loft(
    center,
    basis,
    [
      [-4.02, 0],
      [-4.02, 2.52],
      [-4.25, 2.72],
      [-4.25, 3.12],
      [-3.9, 3.2],
      [-3.52, 3.72],
      [-2.67, 4.1],
      [0.7, 4.35],
      [4.8, 4.43],
      [5.34, 4.42],
      [5.48, 4.26],
      [5.43, 4.09],
      [5.21, 4.0],
      [4.74, 3.98],
      [4.38, 3.97],
    ],
    (i) => glaze[i],
    24,
  )
  m.loft(
    center,
    basis,
    [
      [4.5, 4.0],
      [4.37, 3.86],
      [4.35, 3.7],
      [4.36, 3.41],
      [4.36, 0],
    ],
    (i) => coffee[i],
    24,
  )
  const shine = Array.from({ length: 9 }, (_, i) => {
    const a = (i - 5) * 0.117
    return at(3.34 * Math.sin(a), 4.385, 3.34 * Math.cos(a))
  })
  m.path(shine, [0.01, 0.044, 0.058, 0.09, 0.11, 0.12, 0.096, 0.066, 0.01], 0xf9d9a2, 4)
  const handle = (d: number, h: number) =>
    at(s * d * (twoHands ? 0.9968 : 0.915), h, d * (twoHands ? 0.08 : 0.402))
  m.path(
    [
      handle(4.18, 3.04),
      handle(5.63, 3.55),
      handle(6.53, 3.47),
      handle(7.18, 2.84),
      handle(7.35, 1.87),
      handle(7.31, 0.36),
      handle(7, -1.08),
      handle(5.95, -2.15),
      handle(4.09, -2.75),
    ],
    [0.93, 0.71, 0.65, 0.65, 0.65, 0.62, 0.64, 0.68, 0.88],
    0xfcf9f2,
    9,
  )
}

// A single fluted surface per flower. Sample each petal at the tip, the
// shoulders and the valley between petals, then curve it back into the disc.
const petals = [
  [0xffdcaa, 0xffa658, 0xe96930, 0xbb431d],
  [0xfffcf3, 0xfff8e9, 0xffebcb, 0xf4c477],
  [0xffc58a, 0xff9056, 0xf0643c, 0xc44022],
]
const petalBase = [0.53, 0.46, 0.3, 0.14]
const extension = [0.47, 0.295, 0.14, 0]
const lift = [0.33, 0.18, 0.06, 0]
function blossom(m: Sculpt, p: V, direction: V, size: number, turn: number, tone: number) {
  const y = unit(direction)
  const x = perpendicular(y, [1, 0, 0])
  const basis: Axes = [x, y, cross(x, y)]
  const at = local(p, basis)
  const count = tone === 1 ? 8 : 7
  m.rings(
    4,
    count * 4,
    (i, a) => {
      const wave = Math.cos(a * count)
      const depth = 1 - ((1 - wave) * 0.5) ** 2.3
      const r = size * (petalBase[i] + depth * extension[i])
      const h = size * (lift[i] + (1 - depth) * 0.095 + 0.063 * Math.sin(3 * a))
      const angle = a + turn + 0.044 * i
      return at(r * Math.sin(angle), h, r * Math.cos(angle))
    },
    (i) => petals[tone][i],
  )
  m.ball(
    at(0, 0.155 * size, 0),
    [0.255 * size, 0.185 * size, 0.255 * size],
    tone === 1 ? 0xf1a13f : 0x8c421f,
    basis,
    7,
  )
  m.ball(
    at(0, 0.3 * size, 0),
    [0.155 * size, 0.07 * size, 0.155 * size],
    tone === 1 ? 0xffc243 : 0xffb941,
    basis,
    5,
  )
}

function vase(m: Sculpt, o: V, basis: Axes) {
  const at = local(o, basis)
  const wood = 0xbf956e
  m.block(at(0, -23.3, 8), [32, 1.3, 15], wood, basis)
  for (const k of [-1, 1]) m.rod(at(28 * k, -24, 4), at(28 * k, -o[1], 4), 1.9, dim(wood, 0.82))
  m.loft(
    o,
    basis,
    [
      [-22, 0],
      [-22, 4.2],
      [-20, 5.3],
      [-17, 5.8],
      [-14, 5.4],
      [-12, 3.8],
      [-10, 3.8],
      [-10, 3.2],
      [-14, 3.2],
      [-14, 0],
    ],
    0x84b8bd,
    20,
  )
  m.path(ellipse(at(0, -10, 0), mul(basis[0], 3.52), mul(basis[2], 3.52)), 0.36, ivory)
}

function paper(m: Sculpt, o: V, basis: Axes, supported: boolean, compact: boolean) {
  const at = local(o, basis)
  // Fold the lining and kraft paper independently near the upper edge.
  // The lining starts inside the cone, above the hand.
  const widths = [supported ? 2.16 : 2.68, 1.36, 5.62, compact ? 12.34 : 12.51]
  const heights = [supported ? -2.46 : -4.92, 0, 6.6]
  const fold = (a: number) => 0.9 + 0.067 * Math.cos(4 * a) + 0.037 * Math.sin(7 * a)
  // The shorter cone has a shallow, asymmetric lip. The tissue follows
  // this edge so that it peeks out without crossing the outer sheet.
  const lip = (a: number) =>
    compact
      ? 12.45 - 0.95 * Math.cos(2 * (a + 0.17)) + 0.36 * Math.sin(a + 0.35)
      : 14.03 + (1 - Math.abs(Math.sin((a - 0.56) * 1.5))) * 5.48 - 2.3
  const lining = (a: number) =>
    compact ? lip(a) + 1.05 + 0.42 * Math.sin(2 * a - 0.1) : 16.93 - 2.52 * Math.abs(Math.cos(a * 2))
  const paperEdge = compact ? 0xf4cb9a : 0xe9b17b
  m.rings(
    4,
    24,
    (i, a) => {
      const radius = widths[i] * (compact && i === 3 ? 0.91 + 0.017 * Math.cos(3 * a) : fold(a))
      const y = i === 3 ? lip(a) : heights[i] + (i === 0 ? 0.55 * Math.sin(a) : 0)
      return at(radius * Math.sin(a), y, radius * Math.cos(a))
    },
    (i, t) => (i === 3 ? paperEdge : Math.cos(t * 4) > 0 ? 0xbe8857 : 0xd29f6b),
  )
  const liningWidth = compact ? 11.11 : 10.67
  const liningBase = compact ? 6.95 : 8.29
  m.rings(
    2,
    24,
    (i, a) => {
      const radius = (i ? liningWidth : 4.5) * (compact ? 0.91 + 0.02 * Math.sin(4 * a) : fold(a))
      const y = i ? lining(a) : liningBase
      return at(radius * Math.sin(a), y, radius * Math.cos(a))
    },
    0xffe8c2,
  )
  // Place the knot above the knuckles and let the tails curve forward.
  m.rings(
    2,
    24,
    (i, a) => {
      const radius = (4.72 + i * 0.74) * fold(a)
      return at(radius * Math.sin(a), 4.9 + i * 1.18, radius * Math.cos(a))
    },
    0xb4432e,
  )
  const knot = at(0, 5.52, 4.95)
  for (const s of [-1, 1]) {
    m.path(
      [
        knot,
        at(s * 2.5, 6.68, 5.54),
        at(s * 3.43, 6.5, 5.47),
        at(s * 3.48, 5.58, 5.05),
        at(s * 2.28, 5.24, 5.04),
        knot,
      ],
      [0.36, 0.45, 0.37, 0.38, 0.35, 0.32],
      0xc55234,
      5,
    )
    m.path(
      [knot, at(s * 1.69, 4.21, 5.14), at(s * 2.18, 2.18 + 0.67 * s, 4.76)],
      [0.41, 0.49, 0.42],
      0xba422c,
      5,
    )
  }
  m.ball(knot, [0.84, 0.79, 0.66], 0xd1643f, basis, 7)
}

export function heldBouquet(m: Sculpt, r: Rig) {
  const forVase = r.contact === 'vase'
  const supported = r.arms.some((a) => a.hand === 7 || a.hand === 14)
  const base = axes(r.yaw)
  const axis = local(r.anchor, base)
  const knot = axis(-r.sign * (forVase ? 1 : 1.36), 0, forVase ? 1.38 : 1.71)
  const basis = axes(r.yaw, -2, forVase ? 0 : r.sign * (supported ? 5 : 9))
  const at = local(knot, basis)
  // A one-handed bouquet held across the chest can hide the neckline.
  // Shorten only the part above the grip. Keep side carries, the vase,
  // and arrangements supported from below at their original scale.
  const oneHand = !supported && r.arms.filter((a) => a.hand === 6).length === 1
  const compact = oneHand && !forVase && Math.abs(knot[0] - r.collar[0]) < r.fit.shoulders
  if (forVase) vase(m, r.anchor, base)
  else paper(m, knot, basis, supported, compact)
  // The single-handed seated pose rests the stem ends just above the raised knee.
  const knee = r.legs[1].knee
  const onLap = r.mode === 'seat' && !supported && knee[1] > r.legs[0].knee[1] + 4
  const thigh = onLap ? mix(r.legs[1].hip, knee, 0.817) : undefined
  const size = forVase ? 0.73 : 1
  const tipHeight = forVase ? 12 : compact ? 14.55 : 19
  const ring = (compact ? 6.15 : 6.73) * size
  const rise = compact ? 0.43 : 0
  const colors = [0, 1, 2, 1, 0, 1, 2]
  for (let i = 0; i < 7; i++) {
    const a = (i * tau) / 6 - 0.47
    const x = i < 6 ? Math.sin(a) : 0,
      z = i < 6 ? Math.cos(a) : 0
    const p = at(ring * x, tipHeight + (i < 6 ? rise + 0.62 * Math.sin(5 * a) : 3.29) * size, ring * z)
    const stemEnd = forVase
      ? axis(x * 0.89, -7.35, z * 0.89)
      : thigh
        ? add(thigh, [3 + x * 1.21, 7.28, z * 1.21])
        : at(x * 1.15, supported ? -4.24 : -9.56 + 0.78 * x, z * 1.15)
    const stalk = at(0.69 * x, 0, 0.69 * z)
    m.path(
      onLap ? [stemEnd, at(0.8 * x, -3, 0.8 * z), stalk, p] : [stemEnd, stalk, p],
      forVase ? 0.23 : 0.41,
      i % 2 ? 0x54723f : 0x78914f,
      5,
    )
    const normal = apply(basis, i < 6 ? [x, compact ? 0.86 : 0.64, z] : [-0.17, 0.85, 0.68])
    blossom(m, p, normal, size * (i < 6 ? 4.13 : 4.65), i * 0.75, colors[i])
    if (i < 6) {
      const leafAngle = a + Math.PI / 6
      const outward = (d: number, y: number) =>
        at(d * size * Math.sin(leafAngle), tipHeight + y * size, d * size * Math.cos(leafAngle))
      m.limb(
        outward(3, -7),
        outward(11.96 + 0.8 * Math.cos(i * 2), 1.5 + 2.72 * Math.sin(2 * i)),
        [
          [0, 0.12, 0.08],
          [0.39, 1.74, 0.38, 0.41],
          [0.64, 1.57, 0.29, 0.61],
          [1, 0, 0, 0.16],
        ],
        i % 2 ? 0x548153 : 0x73984f,
        apply(basis, [Math.sin(leafAngle), -0.54, Math.cos(leafAngle)]),
        6,
      )
    }
  }
}
