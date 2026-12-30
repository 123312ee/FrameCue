// Plan fixtures live outside the portrait framing bounds. Resolve contact
// points from the posed bones, never from the saved camera or a screen crop.
import type { Recipe } from './engine.ts'
import { hasContact, planById } from './plan-card.ts'
import { grip, towelReach, stepRise } from './plan-context.ts'
import { wardrobe } from './pose3d-clothes.ts'
import { portraitTint, skin } from './pose3d-portrait.ts'
import { weaveTypes } from './pose3d-clothes-texture.ts'
import { dim, type Sculpt } from './pose3d-mesh.ts'
import {
  add,
  axes,
  clamp,
  cross,
  dot,
  len,
  local,
  mix,
  mul,
  perpendicular,
  sub,
  unit,
  Y,
  type Axes,
  type Arm,
  type Rig,
  type V,
} from './pose3d-rig.ts'
import { fingerPaths } from './rig-hand.ts'
import { clearance } from './rig-solve.ts'

const steel = 0xb5c6ca,
  oak = 0xa67c55,
  brass = 0xd8af70,
  trim = 0x53616a
const index = (r: Rig, i: number) => (r.edits?.mirror ? 1 - i : i)
const pinch = (a: Arm) => {
  const fingers = fingerPaths(a)
  return fingers ? mix(fingers[0][3], fingers[1][3]) : grip(a)
}

// Pick up the existing garment's normals in a short, widening fan under
// a pinch. Its weave, outline and contacts remain those of the live outfit.
function gathers(m: Sculpt, r: Rig, recipe: Recipe | undefined, arm: Arm, skirt: boolean) {
  if (!recipe || m.envelope || arm.adjusted?.shape !== 6) return
  const look = wardrobe(recipe, skin)
  if (skirt && !look.skirted) return
  const contact = pinch(arm)
  const across = unit(cross(Y, sub(contact, r.root)))
  m.soften(skirt ? look.lower : look.top, (point, normal) => {
    const d = sub(point, contact)
    const strength = 1 - len(d) / 13
    if (strength <= 0 || d[1] > 2) return normal
    const u = dot(d, across) / (1 + 0.067 * Math.abs(d[1]))
    return unit(add(normal, mul(across, 0.72 * strength * Math.sin(u * 1.34))))
  })
}

function heelLoop(m: Sculpt, r: Rig) {
  const { ankle, shoe, side } = r.legs[index(r, 0)]
  const at = local(ankle, shoe)
  m.path(
    [
      at(side * 1.8, 0.3, -5.2),
      at(side * 1.6, 1.05, -5.42),
      at(side * 0.7, 1.01, -5.51),
      at(side * 0.37, 0.18, -5.46),
    ],
    0.17,
    brass,
    6,
  )
}

function windowFrame(m: Sculpt, x: number, z: number, half: number, yaw = 0) {
  const basis = axes(yaw)
  const at = local([x, 0, z], basis)
  for (const s of [-1, 1]) {
    m.block(at(s * half, 102, 0), [2.6, 102, 3.6], trim, basis)
    m.block(at(s * (half - 3), 102, 0), [0.61, 100, 1.4], steel, basis)
  }
  m.block(at(0, 3, 0), [half, 3, 5], 0xb4c0c2, basis)
  m.block(at(0, 201, 0), [half, 3, 3.2], trim, basis)
  if (yaw) m.block(at(0, 70, 0), [half + 2, 2.6, 8], oak, basis)
}

// Gather the folds through the two fists at different heights. The fabric
// widens independently above and below each grasp, but shares a level track.
function curtains(m: Sculpt, r: Rig) {
  const hands = r.arms.map(grip)
  const track = Math.max(...hands.map((p) => p[2])) + 12
  windowFrame(m, 0, track + 12, 79)
  m.rod([-97, 205, track], [97, 205, track], 1.8, brass)
  hands.forEach(([x, y, z], i) => {
    const side = i ? 1 : -1
    const levels = [
      1.2,
      4.5,
      y * 0.25,
      y * 0.5,
      y * 0.7,
      y * 0.82,
      y * 0.91,
      y - 7,
      y - 4,
      y,
      y + 4,
      y + 7,
      y + 14,
      y + 26,
      202,
    ]
      .filter((h) => h >= 1 && h <= 202)
      .sort((a, b) => a - b)
    m.rings(
      levels.length,
      m.envelope ? 12 : 56,
      (j, a) => {
        const h = levels[j],
          dy = h - y
        const t = clamp((Math.abs(dy) - 4) / Math.max(1, dy > 0 ? 198 - y : y - 5.2), 0, 1)
        const spread = (t * (2 - t)) ** 0.68
        // Gather just the leading fold. The outer panel stays on the track
        // past the hand, rather than tapering into a second apparent arm.
        const across = side * Math.sin(a)
        const edge = Math.max(0, across) ** 1.45
        const width = 1.32 + spread * 23
        const shift = spread * (dy > 0 ? 10 : 15)
        const offset = shift + width * across
        const reach = Math.max(0, 94 - Math.abs(x) - width - shift)
        const fall = clamp((reach * edge - 2.4) / 13, 0, 1)
        const drape = spread + (1 - spread) * fall * (2 - fall)
        const wave = Math.sin((m.envelope ? 0.12 : 0.44) * (offset + reach * edge) + dy * 0.008)
        return [
          x + side * (offset + reach * edge),
          h,
          z + drape * (track - z + 3.1 * wave) + 1.34 * Math.cos(a),
        ]
      },
      (j) => (j < 2 || j === levels.length - 1 ? 0xc9b69d : 0xe3d5bf),
    )
  })
}

// A broad tread needs a flat top right up to its lip. Rounded furniture
// blocks taper at the corners and leave the grip strips floating in air.
function tread(
  m: Sculpt,
  width: number,
  start: number,
  end: number,
  bottom: number,
  top: number,
  color: number,
) {
  const levels = [
    [bottom, 0],
    [bottom, 1],
    [top - 0.36, 1],
    [top, 0.99],
    [top, 0],
  ]
  const square = (q: number) => clamp(q * 1.98, -1, 1)
  m.rings(
    levels.length,
    12,
    (j, a) => {
      const [height, k] = levels[j]
      return [
        width * k * square(Math.sin(a)),
        height,
        (start + end) / 2 + (Math.abs(end - start) / 2) * k * square(Math.cos(a)),
      ]
    },
    (j) => (j < 3 ? dim(color, 0.9) : color),
  )
}

function stairs(m: Sculpt, r: Rig, up: boolean) {
  const [x, y, z] = grip(r.arms[index(r, up ? 0 : 1)])
  const sign = up ? 1 : -1,
    lip = up ? 10 : 8
  const run = 37,
    rise = stepRise
  const slab = up ? 0x8aa8af : 0xb69b87
  const rail = up ? steel : 0x724e39
  const width = Math.max(52, Math.abs(x) + 10)
  const high = lip + sign * (up ? 48 : 68)
  const low = lip - sign * 51
  // Treads meet at the riser. The upper deck is on the opposite side of
  // the riser for descent, leaving the probing foot above the lower deck.
  tread(m, width, low, high, -4.8, 0, slab)
  tread(m, width, lip, high, -0.4, rise, slab)
  for (const [edge, h] of [
    [lip, rise],
    [low, 0],
  ]) {
    m.block([0, h - 0.8, edge + sign * 1.05], [width - 0.9, 0.81, 1.14], dim(slab, 1.12))
    for (const j of [3.9, 5.85]) {
      const z = edge + sign * j
      m.rod([1 - width, h, z], [width - 1, h, z], 0.26, dim(slab, 0.65), 6)
    }
  }
  const at = (t: number): V => [x, y + ((t - z) * rise * sign) / run, t]
  const post = (t: number, h: number, toward: number) => {
    const foot: V = [x, h, t]
    m.rod(foot, add(foot, [0, 1.6, 0]), 3.96, up ? trim : brass, 12)
    m.rod(foot, add(foot, [0, 3.25, 0]), 2.47, rail)
    const turn = at(t),
      start = add(turn, [0, -7, 0]),
      end = at(t + toward * 7)
    return [foot, ...[0, 0.33, 0.66, 1].map((q) => mix(mix(start, turn, q), mix(turn, end, q), q))]
  }
  m.path(
    [...post(low + sign * 7, 0, sign), [x, y, z], ...post(high - sign * 7, rise, -sign).reverse()],
    1.45,
    rail,
    12,
  )
}

function shoeTies(m: Sculpt, r: Rig, laced: boolean) {
  const { ankle, shoe } = r.legs[index(r, 1)]
  const at = local(ankle, shoe)
  const floor = ankle[1] - clearance(shoe)
  const [x, , z] = at(0, 0, 5)
  if (floor > 4) {
    m.block([x, floor - 1.5, z], [12.5, 1.5, 16], oak)
    for (const s of [-1, 1])
      for (const t of [-1, 1])
        m.rod(
          [x + s * 10, 0, z + t * 13],
          [x + s * 8.7, floor - 2.9, z + t * 11.4],
          1.56,
          dim(oak, 0.75),
        )
  }
  if (!laced) return
  for (const arm of r.arms) {
    const s = arm.side
    const eye = at(s * 2.47, s < 0 ? 2.18 : 1.93, 3.63 + s * 0.56)
    const hand = pinch(arm),
      end = add(hand, [s * 2.8, -5.95, 2.4])
    if (arm.adjusted?.shape !== 6 || len(sub(hand, eye)) > 32) continue
    m.path(
      [
        eye,
        at(s * 2.6, 2.23, 5.86),
        add(mix(eye, hand), [s * 0.35, -0.55, 1.53]),
        hand,
        add(hand, [s * 1.46, -0.1, 1]),
        add(hand, [s * 2.53, -2, 2.2]),
        end,
      ],
      0.31,
      0x396b8e,
      6,
    )
    m.rod(end, add(end, [s * 0.12, -1.42, 0.05]), 0.31, brass, 6)
  }
}

// An unworn sleeve flattens as it falls from the rear armscye. Its seam
// follows the torso while the free cuff hangs in world gravity. Turn the
// bottom edge inside the cuff instead of capping it like an occupied arm.
function hangingSleeve(m: Sculpt, r: Rig, recipe?: Recipe) {
  const c = recipe && wardrobe(recipe, skin)
  if (c?.sleeve === 'bare') return
  const color = c?.sleeveColor ?? 0xfffdf6
  const arm = r.arms[index(r, 0)],
    side = arm.side
  const seam = local(r.root, r.body)(side * (r.fit.shoulders - 2.5), 48.6 + r.fit.shoulderRise, -3.8)
  const at = local(seam, axes(r.yaw))
  const scale = c && c.sleeve !== 'long' ? 0.4 : c?.rolled ? 0.73 : 1
  // Drop, lateral drift, rear drift, open width and depth (half extents).
  const rows = [
    [50, 11, 6, 0.1, 0.06],
    [53, 11, 6, 3.1, 0.87],
    [54, 11, 6, 3.68, 1.14],
    [53.8, 11, 6, 3.94, 1.42],
    [50.2, 10.8, 5.8, 3.86, 1.43],
    [50, 10.8, 5.8, 3.98, 1.48],
    [49.5, 10.7, 5.8, 4.38, 1.62],
    [47.4, 10.6, 5.7, 4.21, 1.53],
    [40, 10.1, 5.4, 4.42, 1.61],
    [31, 9.6, 5.3, 4.67, 1.7],
    [26, 9.3, 5.4, 4.24, 1.64],
    [24, 9, 5.1, 4.72, 1.87],
    [19, 8.7, 4.8, 4.89, 2.05],
    [14, 7.95, 3.7, 5.04, 2.1],
    [9, 5.9, 2.8, 5.49, 2.34],
    [4.8, 3.7, 1.8, 5.08, 2.85],
    [2.1, 1.35, 0.45, 4.45, 2.55],
    [0.7, 0.4, -0.48, 2.2, 1.4],
    [0, 0, -0.8, 0.04, 0.04],
  ].map(([drop, out, back, w, d]) => {
    const p = at(side * out, -drop * scale, -back)
    const section = local(p, axes(r.yaw - side * Math.min(42, drop * 1.28)))
    const loose = clamp((drop - 1) / 7, 0, 1)
    return (a: number) =>
      section(
        w * r.fit.girth * Math.sin(a),
        loose * (0.7 * Math.sin(a) + 0.41 * Math.sin(3 * a)),
        d * Math.cos(a) + 0.64 * loose * Math.sin(4 * a + drop * 0.085),
      )
  })
  m.weave(c?.sleeveTexture ?? weaveTypes.veil, 28, () =>
    m.rings(
      rows.length,
      24,
      (i, a) => rows[i](a),
      (i) => (i < 3 ? dim(color, 0.63) : i < 6 ? dim(color, 0.88) : color),
    ),
  )
  if (!m.envelope) m.ball(rows[4](Math.PI * 0.88), 0.47, brass, undefined, 7)
}

function windowPull(m: Sculpt, r: Rig) {
  const arm = r.arms[index(r, 1)]
  const [x, y, z] = grip(arm)
  windowFrame(m, x + arm.side * 56, z + 12, 56)
  // Offset the pull from the sliding sash, leaving space for the knuckles.
  m.path(
    [
      [x, y - 24, z + 10],
      [x, y - 24, z + 3],
      [x, y - 23, z + 1],
      [x, y - 21, z],
      [x, y, z],
      [x, y + 21, z],
      [x, y + 23, z + 1],
      [x, y + 24, z + 3],
      [x, y + 24, z + 10],
    ],
    1.45,
    steel,
    12,
  )
  for (const h of [y - 24, y + 24]) m.rod([x, h, z + 6.9], [x, h, z + 9.3], 2.35, brass, 10)
}

function towel(m: Sculpt, r: Rig, recipe?: Recipe) {
  const arm = r.arms[index(r, 0)],
    side = arm.side
  const { hand, nape, reaches } = towelReach(r, recipe)
  const aim = unit(cross(arm.forward, arm.inside))
  const up = dot(aim, Y) < 0 ? mul(aim, -1) : aim
  const along = (h: number) => add(hand, mul(up, h))
  // Through the high hand to the folded mouth of the towel. Let the
  // lifted lock follow the outer shoulder instead of crossing the neck.
  if (reaches) {
    const hair = 0x3000000 | (recipe ? portraitTint(recipe) : 0x262129)
    const front = clamp((hand[2] - arm.shoulder[2]) / 6, -1, 1)
    const over = add(arm.shoulder, [side, 5.2, front * 3.4])
    const outside = add(over, [side * 0.8, -1.05, front * 10.8])
    const bend = (t: number) => mix(mix(over, outside, t), mix(outside, along(4), t), t)
    const lock = [
      local(r.head, r.face)(0, -4, -8),
      nape,
      add(nape, [side * 2, -2.4, -0.8]),
      add(mix(nape, over, 0.61), [0, -0.6, -1.8]),
      over,
      bend(0.2),
      bend(0.4),
      bend(0.6),
      bend(0.8),
      along(4),
      hand,
    ]
    m.weave(weaveTypes.hair, 9, () =>
      m.path(lock, [1.3, 1.13, 1.17, 1.35, 1.52, 1.55, 1.41, 1.3, 1.24, 0.96, 0.23], hair, 12),
    )
    for (const s of [-1, 1])
      m.path(
        lock.map((v, j) => add(v, [0, s * Math.sin(j) * 0.52, j > 2 && j < 8 ? s * 1.39 : 0])),
        [0.1, 0.1, 0.37, 0.43, 0.45, 0.35, 0.32, 0.26, 0.18, 0.16, 0.03],
        0x3000000 | dim(hair, s === 1 ? 1.35 : 0.87),
        6,
      )
  }

  const folds = axes(-side * 56)
  const levels = [
    -34.1, -34, -33, -32, -31.9, -30.4, -30.3, -29, -28.9, -28, -27.9, -24, -19, -11, -6, -4, 0, 4, 5.6,
    7.2, 8.2, 8.25,
  ]
  m.weave(weaveTypes.wool, 24, () =>
    m.rings(
      levels.length,
      24,
      (j, a) => {
        const h = levels[j],
          flare = clamp((-h - 4) / 22, 0, 1) ** 0.64
        const collar = clamp((h - 4) / 3, 0, 1)
        const p = h < 0 ? add(hand, [side * 3.6 * flare, h, flare * 3.2]) : along(h)
        if (!j || j === levels.length - 1) return p
        const wave = Math.sin(7 * Math.sin(a) + flare * 0.98)
        return local(p, folds)(
          (1.3 + 6.7 * flare + 2.36 * collar) * Math.sin(a),
          -flare * Math.cos(a),
          (1.3 + 1.93 * collar) * Math.cos(a) + flare * wave,
        )
      },
      (j) => ([4, 5, 8, 9].includes(j) ? 0x59928f : 0xfff6df),
    ),
  )
}

function carDoor(m: Sculpt, r: Rig) {
  const arm = r.arms[index(r, 0)],
    side = arm.side
  const [x, y, z] = grip(arm)
  const basis = axes(-side * 38)
  const origin: V = [x, 0, z]
  const map = local(origin, basis)
  const p = (u: number, h: number, d = 0) => map(side * u, h, d)
  const enamel = 0x506d7c,
    gasket = 0x28353e
  // Recess the window and the handle. Leave the opening clear so the
  // far-side hand and shoulder stay visible as the camera passes the door.
  const sill = clamp(y - 14, 82, 97),
    top = Math.max(y + 10, 149)
  m.loft(
    origin,
    basis,
    [
      [22, 0, 0, 0, side * 44],
      [22, 36, 4, 0, side * 44],
      [27, 41, 6, 0, side * 44],
      [44, 43, 6.7, 0, side * 44],
      [sill - 13, 44, 7.4, 0, side * 44],
      [sill - 4, 44, 6.8, 0, side * 44],
      [sill, 44, 4.9, 0, side * 44],
      [sill, 0, 0, 0, side * 44],
    ],
    (j) => (j < 3 ? gasket : enamel),
    16,
    0.27,
  )
  m.path(
    [
      p(0, sill - 4),
      p(0, Math.max(sill + 2, y)),
      p(0, top - 4),
      p(1, top - 1),
      p(4, top),
      p(37, top - 1),
      p(48, top - 3),
      p(55, top - 6),
      p(61, top - 12),
      p(87, sill - 1),
    ],
    [2.04, 1.45, 1.62, 1.72, 1.86, 2.2, 2.6, 2.9, 3.15, 4],
    gasket,
    12,
  )
  m.block(p(44, sill), [44, 1.18, 3.4], steel, basis)
  for (const s of [-1, 1]) {
    m.block(p(44, 35, s * 6.32), [40.4, 1.16, 0.46], gasket, basis)
    m.ball(p(17, sill - 16, s * 7.07), [9.68, 3.87, 0.8], gasket, basis)
    m.path(
      [
        p(8, sill - 16, s * 7),
        p(10, sill - 16, s * 9.3),
        p(22, sill - 16, s * 9.5),
        p(25, sill - 16, s * 7),
      ],
      1.31,
      steel,
    )
  }
  m.rod(p(77, sill + 1), p(76, sill + 6, -12), 2.1, gasket)
  m.ball(p(76, sill + 7, -15), [6.42, 5.38, 9.13], enamel, basis)
  m.ball(p(72, sill + 7, -15), [2.71, 4.47, 7.9], steel, basis)

  // The front quarter follows a wheel arch, with the tyre seated at y=0.
  const wheel = (h: number, d: number) => p(121, h, d)
  m.rings(
    25,
    12,
    (j, a) => {
      const i = clamp(j - 1, 0, 22)
      const u = 87 + 3.3 * i
      const low = Math.abs(u - 121) >= 32 ? 22 : 29 + Math.sqrt(32 * 32 - (u - 121) ** 2)
      const high = sill - 1 - i * 0.23 - 0.016 * i * i
      if (!j || j === 24) return p(u, (low + high) / 2)
      const fraction = 0.5 - 0.5 * side * clamp(Math.sin(a) * 1.78, -1, 1)
      return p(u, low + (high - low) * fraction, 6.24 * clamp(Math.cos(a) * 1.9, -1, 1))
    },
    enamel,
  )
  m.rod(wheel(29, -7), wheel(29, 7), 29, 0x282932, 28)
  m.rod(wheel(29, -7.25), wheel(29, 7.25), 18.8, steel, 22)
  m.rod(wheel(29, -7.49), wheel(29, 7.49), 15.7, trim, 22)
  m.rod(wheel(29, -8.25), wheel(29, 8.25), 4.2, steel, 12)
  for (const s of [-1, 1])
    for (let i = 0; i < 5; i++) {
      const a = (2 * Math.PI * i) / 5
      m.rod(
        wheel(29, s * 7.6),
        p(121 + 16 * Math.sin(a), 29 + 16 * Math.cos(a), s * 7.6),
        1.54,
        steel,
        6,
      )
    }
}

function cuff(m: Sculpt, r: Rig) {
  const sleeve = r.arms[index(r, 1)]
  const axis = unit(sub(sleeve.elbow, sleeve.wrist))
  const outward = perpendicular(axis, [0, 0.6, 1])
  const wrist = mix(sleeve.wrist, sleeve.elbow, 0.1)
  const at = (t: number) => add(wrist, mul(outward, t))
  m.rod(at(2.45), at(3.66), 0.68, trim)
  m.rod(at(3.45), at(3.89), 1.01, brass, 12)
  m.rod(at(3.87), at(3.96), 0.59, 0x4e705f, 10)
}

function microphone(m: Sculpt, r: Rig) {
  const arm = r.arms[index(r, 0)],
    origin = grip(arm)
  const axis = unit(cross(arm.forward, arm.inside))
  const up = dot(axis, sub(r.head, origin)) >= 0 ? axis : mul(axis, -1)
  const basis: Axes = [cross(up, arm.inside), up, arm.inside]
  const at = (h: number) => add(origin, mul(up, h))
  m.loft(
    origin,
    basis,
    [
      [-9, 0],
      [-9, 1.13],
      [-8.7, 1.27],
      [5.5, 1.43],
      [7.7, 1.78],
      [9.5, 1.67],
    ],
    0x283139,
    16,
  )
  m.rod(at(7.8), at(8.78), 1.83, brass, 14)
  m.rod(at(-8.4), at(-7.6), 1.34, steel, 14)
  m.weave(weaveTypes.mesh, 18, () => m.ball(at(12), [2.89, 3.35, 2.89], 0x657078, basis, 16))
  m.rod(at(11.72), at(12.28), 3.01, 0x282e35, 16)
}

/** Add only props absent from the ordinary scene (e.g. books, bags and
 * hats are already part of their authored recipes). All lengths are cm. */
export function addPlanProps(m: Sculpt, r: Rig, plan: number, recipe?: Recipe) {
  // Removing the referenced garment detaches only its details. Keep the
  // steps, footrest and window in place for the rest of the pose.
  const attached = () => !recipe || hasContact(recipe, planById(plan))
  switch (plan) {
    case 2:
      if (attached()) heelLoop(m, r)
      return
    case 3:
      return curtains(m, r)
    case 4:
      return stairs(m, r, true)
    case 5:
      if (attached()) gathers(m, r, recipe, r.arms[index(r, 0)], true)
      return stairs(m, r, false)
    case 6:
      return shoeTies(m, r, attached())
    case 8:
      if (attached()) {
        gathers(m, r, recipe, r.arms[index(r, 0)], false)
        hangingSleeve(m, r, recipe)
      }
      return
    case 13:
    case 16:
      if (attached()) gathers(m, r, recipe, r.arms[index(r, 1)], plan === 13)
      return
    case 9:
      return towel(m, r, recipe)
    case 10:
      return windowPull(m, r)
    case 12:
      return carDoor(m, r)
    case 14:
      if (attached()) cuff(m, r)
      return windowFrame(m, r.edits?.mirror ? 55 : -55, 32, 35, 90)
    case 17:
      return microphone(m, r)
  }
}
