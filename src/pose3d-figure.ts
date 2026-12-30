import { currentPlan, hasContact } from './plan-card.ts'
import { fingerPaths } from './rig-hand.ts'
import { editedFingers } from './rig-edits.ts'
// A purpose-built fashion maquette. The guide shows the pose, broad silhouette,
// hair and garment colours. It deliberately uses opaque fabric and simplified
// tailoring, independently of the wording sent to any image model.
import type { Recipe } from './engine.ts'
import {
  add,
  apply,
  clamp,
  cross,
  dot,
  local,
  mix,
  mul,
  perpendicular,
  sub,
  unit,
  Z,
  splitDrape,
  type Arm,
  type Rig,
  type V,
} from './pose3d-rig.ts'
import { Sculpt, dim, type Ring } from './pose3d-mesh.ts'

import { skin, neck, portrait } from './pose3d-portrait.ts'
import { umbrellaGrip } from './pose3d-umbrella.ts'

import { petalSleeve } from './pose3d-clothes-petal-sleeve.ts'
import { shoes } from './pose3d-clothes-shoes.ts'
import { seatedThigh, skirt, skirtExtent } from './pose3d-clothes-skirt.ts'
import { bodice, wardrobe, type Clothes } from './pose3d-clothes.ts'

function restingHand(r: Rig, a: Arm, c: Clothes): Arm {
  if (a.gesture || a.adjusted) return a
  // The rig anchors the wrist. Ease the palm and fingertips over the outer
  // layer so that resting fingers follow the lap or the curve of the hip.
  if (a.hand === 11 && r.mode === 'seat' && c.skirted) {
    const lift = clamp(Math.max(...r.legs.map((l) => l.knee[1])) + 7.61 - a.palm[1], 0, 1.78)
    const forward = unit(add(a.forward, [0, 0.073, 0]))
    return { ...a, palm: add(a.palm, [0, lift, 0]), forward }
  }
  if (a.hand === 2 || a.hand === 3) {
    const s = a.side
    const reach = a.hand === 2
    const shift = apply(r.body, [s * (reach ? 1.65 : 0.74), 0.13, reach ? 1.47 : 1.62])
    const forward = unit(apply(r.body, reach ? [-s * 0.24, -1, 0.43] : [-s * 0.62, -0.5, 0.77]))
    return { ...a, palm: add(a.palm, shift), forward }
  }
  return a
}

export function hand(m: Sculpt, a: Arm) {
  const { forward, inside, palm } = a
  const g = a.gesture
  const grip = g ? ['fist', 'paw'].includes(g) : a.hand === 6
  const spread = g ? ['peek', 'claw', 'open'].includes(g) : a.hand === 4 || a.hand === 10
  const across = unit(cross(forward, inside))
  const basis: [V, V, V] = [across, forward, inside]
  const at = local(palm, basis)
  m.loft(
    palm,
    basis,
    [
      [-5.3, 2, 1.34],
      [-3.1, 2.84, 1.81],
      [1, 3.42, 1.79],
      [3.4, 3.2, 1.16],
      [4.1, 0],
    ],
    skin,
    10,
  )
  const fingers = fingerPaths(a)
  if (fingers) {
    for (const [index, path] of fingers.entries()) {
      const width = index === 0 ? 1.14 : index === 4 ? 0.78 : 0.91
      const widths = [index === 0 ? 1.47 : 1.07, 0.886, 0.762, 0.614].map((x) => x * width)
      m.path(path, widths, skin, m.envelope ? 7 : 11)
      for (const j of [1, 2, 3]) m.ball(path[j], widths[j], skin, undefined, m.envelope ? 5 : 8)
      if (!m.envelope && index !== 0) {
        const end = unit(sub(path[3], path[2]))
        const back = unit(cross(end, across))
        const side = unit(cross(end, back))
        const nail = add(mix(path[2], path[3], 0.72), mul(back, 0.626 * width))
        m.ball(nail, [0.396 * width, 0.484, 0.082], 0x1e8afa6, [side, end, back], 8)
      }
    }
    return
  }
  const s = !g && [0, 2, 3, 8, 11].includes(a.hand) ? -a.side : a.side
  if (g === 'heart' || g === 'overheart' || g === 'half') {
    const offset = (amt: V) => add(palm, amt)
    m.path(
      [
        offset([0, 1, 0]),
        offset([-s, 4.9, 0]),
        offset([-s * 4.38, 5.5, 0]),
        offset([-s * 6.63, 3.5, 0]),
      ],
      [1.23, 1.06, 0.94, 0.63],
      skin,
    )
    m.path([palm, offset([-s * 2.5, -1.4, 0]), offset([-s * 6.76, -4.3, 0])], [1.72, 1.34, 0.81], skin)
    for (const bend of [0, 1, 2]) {
      m.path(
        [
          offset([0, 2 - bend * 0.87, -1.12]),
          offset([-s * 1.41, 3.58 - bend, -1.17]),
          offset([-s * 2.51, 3.19 - bend, -1.04]),
          offset([-s * 2.03, 2.4 - bend, -1.38]),
        ],
        [0.91, 0.81, 0.74, 0.41],
        skin,
      )
    }
    return
  }
  // The two index fingers frame the forehead and the thumbs frame the jaw.
  // Work from the thumb side of each palm so the digits stay with the hand.
  const finger = (x: number, y: number, z: number) => at(s * x, y, z)
  if (g === 'frame') {
    m.path(
      [finger(2, 2, 0), finger(2.8, 4.5, 0), finger(5.9, 6, 0), finger(9.3, 6, 0)],
      [1, 0.9, 0.8, 0.55],
      skin,
    )
    m.path(
      [finger(1, -2, 0), finger(3.3, -3, 0), finger(6.3, -3.4, 0), finger(9.3, -3.4, 0)],
      [1.4, 1.14, 0.93, 0.58],
      skin,
    )
    for (let n = 0; n < 3; n++) {
      const x = 0.6 - n * 1.52
      m.path(
        [
          finger(x, 2.6, 0),
          finger(x + 0.5, 5.2, 0),
          finger(x + 2, 7.1, 0),
          finger(x + 3.3, 8.7 - n * 0.64, 0.42),
        ],
        [0.88, 0.77, 0.6, 0.34],
        skin,
      )
    }
    return
  }
  const single = g === 'point' || g === 'one' || g === 'poke' || g === 'tiny' || g === 'bunny'
  const pair = g === 'peace' || g === 'reverse'
  const resting = !g && [0, 2, 3, 8, 11].includes(a.hand)
  for (const n of [-1.5, -0.5, 0.5, 1.5]) {
    if (n * s > 1 && (g === 'tiny' || g === 'point')) continue
    const x = n * 1.51,
      end = pair
        ? (n * s - 1) * s * 5.85
        : g === 'peek'
          ? s * [-4.8, -1.8, 0.45, 5.1][n * s + 1.5]
          : n * (spread ? 2.69 : resting ? 1.86 : 1.52),
      h = resting ? [7.55, 8.85, 9.45, 8.74][n * s + 1.5] : 9.86 - Math.abs(n) * 0.88
    const curl = grip || (single && n * s < 1) || (pair && n * s < 0)
    const tip = curl ? x : end
    m.path(
      [
        at(x, 2.63, 0),
        at((x + tip) / 2, pair && curl ? 4.2 : 5.55, 0.28),
        at(tip, curl ? (pair ? 4.9 : 6.3) : h - 0.86, curl ? 2.45 : 1),
        at(tip, curl ? 4.1 : h, curl ? 4.1 : 1.4),
        at(tip, curl ? 4.02 : h + 0.23, curl ? 4.21 : 1.49),
      ],
      [0.82, 0.74, 0.65, 0.48, 0.04],
      skin,
      6,
    )
  }
  if (g === 'tiny') {
    m.path(
      [finger(2, 2.4, 0), finger(0.77, 5.15, 0), finger(3.52, 8.34, 0), finger(4.73, 8.72, 0)],
      [0.96, 0.84, 0.7, 0.49],
      skin,
    )
    m.path(
      [
        finger(1.7, -1.9, 0),
        finger(4.3, 1.74, -0.48),
        finger(2.1, 5.7, -1.32),
        finger(-0.48, 8.21, -1.42),
      ],
      [1.44, 1.15, 0.93, 0.6],
      skin,
    )
    return
  }
  if (g === 'point') {
    const tip = finger(1.4, 10.3, -1.5)
    m.path([finger(2, 2.4, -0.7), finger(1.5, 5.1, -1.61), tip], [0.98, 0.92, 0.81], skin)
    m.ball(tip, 0.82, skin)
  }
  m.path(
    [
      finger(1.6, -2, 0),
      finger(3.31, -0.59, 0.88),
      finger(pair ? 2.92 : 4.2, 1.61, 1.6),
      finger(pair ? -0.5 : grip ? 2.9 : 4.6, 3.58, 2.5),
    ],
    [1.4, 1.17, 0.94, 0.45],
    skin,
  )
}

function arms(m: Sculpt, r: Rig, c: Clothes, emptySleeve?: Arm) {
  const f = r.fit.girth
  for (const a of r.arms) {
    const bare = a === emptySleeve || c.sleeve === 'bare' || (c.one && a.side < 0)
    const long = !bare && c.sleeve === 'long'
    const rolled = long && c.rolled
    const lower = long ? c.sleeveColor : skin
    const draped = long && c.bell
    const balloon = long && c.puff
    const { elbow, wrist } = a
    const petal = c.petalSleeve && !long && !bare
    const fitted = (c.qipao || /短袖贴肩|贴肩短袖|紧身小袖/.test(c.text)) && !bare && !long && !c.puff
    const shoulder =
      fitted || c.quju || petal
        ? add(a.shoulder, apply(r.body, [-a.side * 1.43, -1.12, -0.24]))
        : a.shoulder
    const w = f * (bare || fitted || petal ? 1 : 1.12),
      l = f * (long ? 1.13 : 1)
    m.weave(long ? c.sleeveTexture : 0, 28, () =>
      m.chain(
        shoulder,
        elbow,
        wrist,
        fitted
          ? [
              [0.28, 3.81 * w],
              [0.54, 4.03 * w],
              [0.82, 3.52 * w],
              [0.91, 3.35 * w],
              [1, 3.38 * w],
            ]
          : c.quju
            ? [
                [-0.16, 0.04],
                [-0.151, 1.13 * w],
                [-0.129, 2.24 * w],
                [-0.099, 3.1 * w],
                [-0.047, 3.94 * w],
                [0.028, 4.41 * w],
                [0.18, 4.51 * w],
                [0.51, 4.12 * w],
                [0.71, 4.03 * w],
                [0.775, 4.23 * w],
                [0.83, 3.91 * w],
                [0.857, 4.14 * w],
                [0.92, 3.72 * w],
                [1, 3.63 * w],
              ]
            : [
                [-0.165, 0.04],
                [-0.143, 2.37 * w],
                [-0.09, 3.78 * w],
                [0, 4.41 * w],
                [0.19, 4.45 * w],
                [0.53, (draped ? 5.29 : balloon ? 5.8 : 4.09) * w],
                [0.82, (draped ? 5.01 : balloon ? 5.5 : 3.52) * w],
                [0.91, (draped ? 4.96 : balloon ? 5.3 : 3.35) * w],
                [1, (draped ? 4.82 : balloon ? 5.11 : 3.38) * w],
              ],
        draped
          ? [
              [0, 4.74 * l],
              [0.18, 5.44 * l],
              [0.49, 6.48 * l],
              [0.79, 7.68 * l],
              [0.94, 8.24 * l],
              [0.98, 8.41 * l],
              [0.99, 7.92 * l],
            ]
          : balloon
            ? [
                [0, 5.18 * l],
                [0.24, 5.66 * l],
                [0.52, 6.23 * l],
                [0.73, 5.82 * l],
                [0.83, 4.21 * l],
                [0.89, 2.94 * l],
                [1, 2.3 * l],
              ]
            : [
                [0, 3.26 * l],
                [0.11, 3.61 * l],
                [0.22, 3.77 * l],
                [rolled ? 0.34 : 0.43, rolled ? 3.96 * l : 3.51 * l],
                [rolled ? 0.36 : 0.81, rolled ? 4.26 * l : 2.72 * l],
                [rolled ? 0.41 : 1, rolled ? 4.18 * l : 2.34 * l],
              ],
        lower,
        r.body[2],
        c.quju ? 20 : 16,
      ),
    )
    if (petal) petalSleeve(m, r, a, shoulder, c)
    else if (!long && !bare) {
      const cut = c.off ? 0.23 : -0.18
      const profile: Ring[] = fitted
        ? [
            [-0.09, 0.04],
            [-0.067, 2.49 * w],
            [-0.01, 3.95 * w],
            [0.05, 4.42 * w],
            [0.18, 4.63 * w],
            [0.31, 4.74 * w],
            [0.365, 4.55 * w],
            [0.377, 4.27 * w],
            [0.38, 3.35 * w],
          ]
        : c.puff
          ? [
              [cut, c.off ? 3.9 * w : 0.03],
              [cut + 0.03, 5.1 * w],
              [cut + 0.1, 6.64 * w],
              [cut + 0.19, 7.15 * w],
              [0.49, 6.43 * w],
              [0.56, 5.54 * w],
              [0.59, 4.3 * w],
              [0.62, 4.31 * w],
              [0.63, 3.75 * w],
            ]
          : [
              [cut, c.off ? 3.91 * w : 0.04],
              [cut + 0.05, 3.58 * w],
              [cut + 0.13, 4.73 * w],
              [cut + 0.24, 5.06 * w],
              [0.47, 4.9 * w],
              [0.5, 4.93 * w],
              [0.52, 4.21 * w],
            ]
      m.weave(c.sleeveTexture, 34, () => m.limb(shoulder, elbow, profile, c.sleeveColor, r.body[2], 16))
      m.limb(
        shoulder,
        elbow,
        fitted
          ? [
              [0.336, 4.76 * w],
              [0.363, 4.66 * w],
            ]
          : c.puff
            ? [
                [0.59, 4.4 * w],
                [0.622, 4.39 * w],
              ]
            : [
                [0.46, 4.97 * w],
                [0.5, 4.97 * w],
              ],
        c.robe || /藏蓝细条滚边/.test(c.text) ? c.trim : dim(c.sleeveColor, 0.72),
        r.body[2],
        14,
      )
    }
    if (c.window && !m.envelope) {
      const axis = unit(sub(elbow, shoulder))
      const front = perpendicular(axis, r.body[2])
      const side = cross(axis, front)
      m.rings(
        6,
        18,
        (i, t) => {
          const q = i / 5
          const x = 0.21 + q * 0.133 * Math.cos(t)
          const angle = q * 0.46 * Math.sin(t) - a.side * 0.39
          const d = (4.58 - 0.39 * x + 0.18 * (i === 5 ? 1 : 0)) * w
          return local(mix(shoulder, elbow, x), [side, axis, front])(
            d * Math.sin(angle),
            0,
            d * Math.cos(angle),
          )
        },
        (i) => (i === 5 ? c.trim : skin),
      )
    }
    if (draped) {
      m.limb(
        elbow,
        wrist,
        [
          [0.89, 8.25 * l],
          [0.97, 8.62 * l],
          [0.99, 8.62 * l],
          [0.99, 8.02 * l],
          [0.86, 2.56 * l],
        ],
        c.robe ? c.trim : dim(c.sleeveColor, 0.79),
        r.body[2],
        18,
      )
      m.limb(
        elbow,
        wrist,
        [
          [0.71, 3 * l],
          [1, 2.22 * l],
        ],
        skin,
        r.body[2],
        12,
      )
    } else if (rolled) {
      m.limb(
        elbow,
        wrist,
        [
          [0.36, 3.73 * f],
          [0.66, 2.9 * f],
          [1, 2.34 * f],
        ],
        skin,
        r.body[2],
        16,
      )
      m.limb(
        elbow,
        wrist,
        [
          [0.32, 4.31 * l],
          [0.34, 4.51 * l],
          [0.417, 4.44 * l],
          [0.44, 3.34 * f],
        ],
        dim(lower, 0.89),
        r.body[2],
        16,
      )
    } else if (c.quju && long) {
      for (const [first, last] of [
        [0.63, 0.71],
        [0.9, 1],
      ]) {
        const radius = (first < 0.8 ? 3.27 : 2.93) * l
        m.limb(
          elbow,
          wrist,
          [
            [first, radius - 0.22],
            [first + 0.013, radius + 0.12],
            [last - 0.01, radius - 0.03],
            [last, radius - 0.16],
            [last, 2.12],
          ],
          c.trim,
          r.body[2],
          18,
        )
      }
    } else if (long)
      m.limb(
        elbow,
        wrist,
        [
          [0.83, 2.97 * l],
          [0.86, 3.03 * l],
          [1, 2.85 * l],
          [1, 2],
        ],
        dim(lower, 0.88),
      )
    m.ball(wrist, 2.37 * l, skin, undefined, 9)
    if (r.prop === 2 && !editedFingers(a.adjusted) && (a.hand === 6 || a.hand === 14))
      umbrellaGrip(m, a, r.anchor, skin)
    else hand(m, restingHand(r, a, c))
  }
}

function legs(m: Sculpt, r: Rig, c: Clothes, recipe: Recipe) {
  const pant = c.pants
  const thigh = pant ? c.lower : c.stocking
  const wide = r.fit.legGirth
  const skirted = c.skirted
  const cloth = c.lower
  const divide = splitDrape(r)
  for (const leg of r.legs) {
    const { hip, knee, ankle } = leg
    const f = wide * (pant ? 1.09 : 1)
    const front = mix(r.body[2], Z, 0.2)
    const upper: Ring[] = [
      [-0.21, 0.04],
      [-0.18, 4.37 * f, 5.11 * f],
      [-0.11, 7.17 * f, 8.6 * f],
      [0, 8.15 * f, 9.2 * f],
      [0.16, 8.27 * f, 9.12 * f],
      [0.27, 8.04 * f, 8.9 * f],
      [0.55, 6.85 * f, 7.33 * f],
      [0.82, 5.36 * f, 5.51 * f],
      [0.93, 4.89 * f, 4.95 * f],
      [1, 4.73 * f, 4.81 * f],
    ]
    const coatHem = c.coat && !divide ? Math.min(0.78, c.coatDrop * 0.72) : 0
    const hem = skirted
      ? divide
        ? Math.min(0.88, c.hem)
        : Math.min(0.71, Math.min(skirtExtent(r, c), c.hem) * 0.63)
      : coatHem || c.hem
    const covered = skirted || !pant
    const start = Math.min(0.84, hem - 0.066)
    const exposed: Ring[] =
      covered || coatHem
        ? [[start, (9.4 - 4.71 * start) * f], ...upper.filter((row) => row[0] > start)]
        : upper
    // Share one leg surface at the stocking welt. Two overlapping tubes
    // caused open seams whenever the knee and thigh had different axes.
    const welt = c.holdUps && !pant && !skirted && hem < 0.38
    if (welt)
      exposed.splice(
        0,
        exposed.findIndex((row) => row[0] > 0.55),
        [start, 8.21 * f, 9.1 * f],
        [0.3, 7.95 * f, 8.82 * f],
        [0.445, 7.44 * f, 8.08 * f],
        [0.448, 7.58 * f, 8.22 * f],
        [0.52, 7.17 * f, 7.64 * f],
        [0.523, 7.09 * f, 7.56 * f],
      )
    m.weave(pant ? c.skirtTexture : c.legTexture, 42, () =>
      m.chain(
        hip,
        knee,
        ankle,
        divide ? exposed : seatedThigh(r, c, leg, front, exposed),
        [
          [0, 4.73 * f],
          [0.12, 4.89 * f, 5.04 * f, -0.25],
          [0.2, 5.32 * f, 5.61 * f, -0.45],
          [0.33, 5.52 * f, 5.94 * f, -0.74],
          [0.47, 5.07 * f, 5.37 * f, -0.52],
          [0.81, (pant ? (c.widePants ? 7.26 : c.skinny ? 4.15 : 5.36) : 3.22) * f],
          [1, (pant ? (c.widePants ? 7.56 : c.skinny ? 4.28 : 5.45) : 3.04) * f],
        ],
        welt ? (j) => (j <= 2 ? skin : j < 5 ? dim(thigh, 0.67) : thigh) : thigh,
        front,
        18,
      ),
    )
    if (!skirted && c.choice.active && c.choice.panel === 4) {
      const opacity = dim(c.lower, 1.17)
      const bottom = pant ? ankle : knee,
        top = pant ? knee : hip
      const d = pant ? (c.widePants ? 8.11 : c.skinny ? 4.79 : 6.04) : 8.8
      const t = pant ? 1 : hem
      m.weave(c.finish, 41, () =>
        m.limb(
          top,
          bottom,
          [
            [t - 0.12, d * f],
            [t, d * f],
          ],
          opacity,
          front,
          16,
        ),
      )
    }
    if (covered && (!skirted || divide)) {
      const hemWidth = (skirted ? (c.full ? 10.55 : 8.82) : c.swim ? 7.66 : 8.33) * wide
      m.weave(c.skirtTexture, 51, () =>
        m.limb(
          hip,
          knee,
          [
            [-0.225, 0.05],
            [-0.19, 4.8 * wide, 5.4 * wide],
            [-0.11, 7.56 * wide, 8.92 * wide],
            [0, 8.68 * wide, 9.6 * wide],
            [Math.min(0.21, hem - 0.06), 8.64 * wide, 9.48 * wide],
            [hem - 0.025, hemWidth, hemWidth * 0.99],
            [hem, hemWidth, hemWidth * 0.99],
            [hem, 0],
          ],
          (i) => (i < 6 ? cloth : dim(cloth, 0.87)),
          front,
          18,
        ),
      )
    }
    if (skirted && divide && c.stripes) {
      for (const offset of [0.031, 0.099])
        m.limb(
          hip,
          knee,
          [
            [hem - offset - 0.021, 10.69 * wide],
            [hem - offset, 10.69 * wide],
          ],
          c.trim,
          front,
          16,
        )
    }
    shoes(m, leg, c, recipe.parts, wide)
  }
  if ((skirted || c.coat) && !divide) skirt(m, r, c)
}

export function figure(m: Sculpt, r: Rig, recipe: Recipe) {
  const fabric = wardrobe(recipe, skin)
  bodice(m, r, fabric, skin)
  neck(m, r)
  legs(m, r, fabric, recipe)
  // The pelvis and thighs are articulated separately. In relaxed standing
  // poses one continuous fabric normal hides the join across the front seam.
  const relaxed = r.legs.every((l) => dot(unit(sub(l.hip, l.knee)), r.body[1]) > 0.64)
  if (relaxed && (fabric.shape === 'pants' || fabric.shape === 'short')) {
    m.soften(fabric.lower, (point, norm) => {
      const d = sub(point, r.root)
      const y = dot(d, r.body[1])
      if (y < -16 || y > 11) return norm
      const x = dot(d, r.body[0]),
        z = dot(d, r.body[2]) + 0.4
      const round = unit(apply(r.body, [x * 0.45, y * 0.16, z]))
      return unit(mix(norm, round, 0.91 * clamp((14 - Math.abs(y + 1)) / 8, 0, 1)))
    })
  }
  const plan = currentPlan(recipe)
  const puttingOn = plan?.id === 8 && hasContact(recipe, plan)
  arms(m, r, fabric, puttingOn ? r.arms[r.edits?.mirror ? 1 : 0] : undefined)
  if (!m.envelope && (fabric.sleeve === 'bare' || fabric.off || fabric.one)) {
    // Blend skin normals at the deltoid. The shoulder follows its socket,
    // including a unilateral lift, without moving any projected landmarks.
    m.soften(skin, (p, n) => {
      const side = dot(sub(p, r.root), r.body[0]) < 0 ? -1 : 1
      const delta = sub(p, r.arms[side < 0 ? 0 : 1].shoulder)
      const d = Math.hypot(...delta)
      if (d > 8.94) return n
      const x = dot(delta, r.body[0]) * side,
        y = dot(delta, r.body[1]),
        z = dot(delta, r.body[2])
      const weight = clamp((8.94 - d) / 3.23, 0, 1) * clamp((y + 5.4) / 3, 0, 1)
      const rounded = unit(
        apply(r.body, [side * (0.73 + Math.max(-0.39, x * 0.59)), (y + 1.53) * 0.62, z * 0.53]),
      )
      return unit(mix(n, rounded, 0.77 * weight))
    })
  }
  if (fabric.qipao || fabric.quju) {
    // Fade the fitted sleeve into the shoulder cap without moving the rig.
    m.soften(fabric.top, (point, normal) => {
      const d = sub(point, r.root),
        x = dot(d, r.body[0]),
        y = dot(d, r.body[1]),
        z = dot(d, r.body[2])
      const w = clamp((Math.abs(x) - r.fit.shoulders + 5) / 3.5, 0, 1) * clamp((y - 39) / 5, 0, 1)
      if (!w) return normal
      const soft = unit(
        apply(r.body, [
          Math.sign(x) * (0.48 + Math.max(0, Math.abs(x) - r.fit.shoulders) * 0.29),
          (y - 39) * 0.119,
          z * 0.125,
        ]),
      )
      return unit(mix(normal, soft, 0.84 * w))
    })
  }
  portrait(m, r, recipe)
}
