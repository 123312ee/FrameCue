import { drawStudyProp } from './pose3d-study.ts'
import { stillLife } from './pose3d-still.ts'
import type { Recipe } from './engine.ts'
import { axes, add, local, mul, poseRig, type Rig, type V } from './pose3d-rig.ts'
import { ellipse, Sculpt, dim, colorOf } from './pose3d-mesh.ts'
import { designFor } from './closet.ts'
import { heldUmbrella } from './pose3d-umbrella.ts'
import { visible } from './accents.ts'
import { figure } from './pose3d-figure.ts'
import { heldBouquet, heldCup } from './pose3d-held.ts'
import { readingBook } from './pose3d-reading-book.ts'
import { currentPlan } from './plan-card.ts'
import { addPlanProps } from './pose3d-plan-props.ts'
import { toneSkin } from './rig-styling.ts'

const linen = 0xfbf4df,
  ink = 0x333642,
  brass = 0xcf9655,
  blue = 0x537f99
const sides = [-1, 1]

function heldObject(m: Sculpt, r: Rig) {
  const { anchor: o, sign: s, prop } = r
  const basis = axes(r.yaw)
  const [x, y, z] = basis
  const at = local(o, basis)
  const ring = (center: V, w: number, d: number, t: number, c: number) =>
    m.path(ellipse(center, mul(x, w), mul(z, d)), t, c)
  if (r.contact === 'curtain') {
    const levels = [-o[1] + 1, -31, -7, -1, 1, 8, 29, 52, 77]
    m.rings(
      levels.length,
      44,
      (i, a) => {
        const h = levels[i]
        const spread = Math.sqrt(Math.abs(h) / 100)
        const fold = 1 + 0.22 * Math.sin(9 * a + spread * 0.67)
        return at(
          5 * spread + (3.7 + 10 * spread) * fold * Math.sin(a),
          h,
          (3 + 3 * spread) * fold * Math.cos(a),
        )
      },
      0xeee3d0,
    )
    ring(o, 5.65, 4.44, 0.96, brass)
    const knot = at(-3, 0, 4)
    m.path([knot, at(-8, 2, 6), at(-10, 0, 6), at(-8, -2, 6), knot], 0.63, brass)
    m.path([knot, at(-4, -6, 5), at(-5, -16, 6)], 0.52, brass)
    m.ball(knot, 1.53, dim(brass, 0.82))
    return
  }
  switch (prop) {
    case 1:
      heldCup(m, r)
      break
    case 2:
      heldUmbrella(m, o)
      break
    case 3: {
      const stem = r.racket
      if (!stem) break
      const along = local(o, stem)
      m.rod(along(0, -12, 0), along(0, 13, 0), 1.87, ink)
      for (const k of sides) m.rod(along(0, 9, 0), along(7 * k, 24, 0), 0.94, blue)
      m.path(ellipse(along(0, 38, 0), mul(stem[0], 13), mul(stem[1], 17)), 1.23, ink)
      for (let i = -5; i <= 5; i++) {
        const f = i / 6,
          b = Math.sqrt(1 - f * f)
        m.rod(along(f * 13, -b * 17 + 38, 0), along(f * 13, b * 17 + 38, 0), 0.14, blue, 4)
        m.rod(along(-b * 13, f * 17 + 38, 0), along(b * 13, f * 17 + 38, 0), 0.14, blue, 4)
      }
      break
    }
    case 4:
      heldBouquet(m, r)
      break
    case 5:
      for (const k of sides) {
        const b = axes(r.yaw - k * 19, -16)
        m.block(at(6.6 * k, 1, -2.85), [6.93, 10.4, 0.66], linen, b)
        m.block(at(6.75 * k, 1, -1.5), [7.29, 10.7, 0.54], blue, b)
      }
      m.rod(at(0, -9.48, -1), at(0, 10.9, 1.94), 0.82, dim(blue, 0.76))
      break
    case 6:
      m.block(o, [3.81, 7.8, 0.56], ink, basis)
      m.block(at(0, 0, -0.69), [3.48, 7.34, 0.14], 0x8cb2c9, basis)
      for (const j of [0, 1]) m.ball(at(2, 5.9 - 1.79 * j, 0.65), 0.89, 0x1f2332)
      break
    case 7:
    case 11: {
      const paper = prop === 11
      const c = paper ? linen : 0xb76a3e
      for (const k of sides)
        m.path([at(-9, -10, 4 * k), at(-2, 0, k), at(2, 0, k), at(9, -10, 4 * k)], 0.73, c)
      m.block(at(0, -21, 0), [14, 11.68, 6.7], c, basis, paper ? 0.09 : 0.26)
      if (!paper) {
        m.block(at(0, -14, 1.1), [14.45, 4.5, 6.7], dim(c, 0.93), basis)
        m.ball(at(0, -18.4, 7.65), 1.5, brass)
      }
      break
    }
    case 8:
      m.block(o, [7.9, 4.49, 3.2], ink, basis)
      m.block(at(0, 3.5, 0), [7.88, 1.17, 3.28], 0xc6ced1, basis)
      m.rod(o, at(0, 0, 7), 3.84, 0x20222d, 18)
      m.rod(at(0, 0, 6.6), at(0, 0, 7.34), 3.4, 0x40627c, 18)
      m.path(
        [at(s * 7.6, 0, 0), at(s * 12, -7, 0), at(s * 12, -17, 2), at(s * 9, -16, 1), at(s * 7, -3, 0)],
        0.31,
        ink,
      )
      break
    case 9:
      m.loft(
        o,
        basis,
        [
          [-10, 0],
          [-10, 3.42],
          [-9, 4],
          [7, 4],
          [9, 2.55],
          [10, 2.5],
        ],
        0x94c8d9,
      )
      m.rod(at(0, 9.9, 0), at(0, 12.6, 0), 2.97, blue, 16)
      break
    case 10:
      m.ball(o, 11.8, 0xe47734, basis, 22)
      for (const a of [x, y]) m.path(ellipse(o, mul(a, 11.8), mul(z, 11.8)), 0.26, ink, 5)
      for (const k of sides)
        m.path(ellipse(add(o, mul(y, k * 6.1)), mul(x, 10.1), mul(z, 10.1)), 0.25, ink, 5)
      break
    case 12:
      for (let j = 0; j < 4; j++) {
        const b = axes(r.yaw + (-1) ** j * 17)
        m.block(at((j - 1.5) * 8.1, 0, 0), [4.28, 9, 0.18], j % 2 ? 0xe0e5cc : linen, b)
      }
      m.path([at(-13, -8, 1), at(-7, -3, 1), at(-2, -1, 1), at(4, -3, 1), at(14, 8, 1)], 0.22, blue)
      break
    case 13:
      for (let j = -7; j <= 7; j++) {
        const b = axes(r.yaw, 0, j * 8)
        m.block(local(o, b)(0, 18, 0), [1.73, 6, 0.2], j % 2 ? 0xb6d7cd : 0x91c0be, b)
        m.rod(o, add(o, mul(b[1], 23)), 0.2, brass)
      }
      m.ball(o, 0.9, brass)
      break
    case 14: {
      const dy = o[1]
      m.block(at(0, 29 - dy, 0), [15, 24, 9], 0x245c54, basis)
      for (const k of sides) {
        m.rod(at(k * 6, 51 - dy, 0), at(k * 6, 0, 0), 0.89, 0x8b9da1)
        m.ball(at(k * 10, 3, 0), 3, ink)
      }
      m.rod(at(-7, 0, 0), at(7, 0, 0), 1.54, ink)
      break
    }
    case 15:
      for (const k of sides) m.rod(o, at(k * 4, -10, 0), 0.29, ink)
      m.ball(at(0, -22, 0), [11, 13, 11], 0xee6137, basis, 18)
      for (let j = -2; j <= 2; j++) {
        const w = 11 * Math.sqrt(1 - ((j * 4) / 13) ** 2)
        ring(at(0, -22 + j * 4, 0), w, w, 0.2, 0x8c382a)
      }
      m.rod(at(0, -35, 0), at(0, -46, 0), 1, brass)
      break
    case 16:
      m.ball(o, [4.3, 4.07, 4.3], 0xc83a2b, basis, 16)
      m.rod(at(0, 3.6, 0), at(1, 5.9, 0), 0.31, 0x513323)
      m.ball(at(1.85, 5, 0), [1.68, 0.57, 0.6], 0x577647)
      break
  }
}

// Only render bags worn on the body here. Handheld props keep their own
// grip anchor, and tabletop accessories must not appear on a shoulder.
function carriedBag(m: Sculpt, r: Rig, recipe: Recipe) {
  const piece = recipe.closet?.pieces.bag
  const form = piece && designFor(piece).form
  const code = piece
    ? piece.id === 'g08'
      ? 'XC461'
      : form === 'tote'
        ? 'XC445'
        : form === 'cross'
          ? 'XC447'
          : form === 'bucket'
            ? 'XC455'
            : form === 'clutch'
              ? 'XC457'
              : 'XC448'
    : visible(recipe, 'accessory')?.code
  if (!code || !['stand', 'seat', 'tall', 'lunge'].includes(r.mode)) return
  const colors: Record<string, number> = {
    XC445: 0xbd8963,
    XC446: 0x302e36,
    XC447: 0x636341,
    XC448: 0x99533b,
    XC452: 0x354769,
    XC453: 0x525e3d,
    XC455: 0xa54531,
    XC456: 0xe5d8bb,
    XC457: 0x282b31,
    XC461: 0xdca953,
    XC462: 0x952638,
    XC464: 0x834838,
  }
  const color = colorOf(piece?.color, colors[code])
  if (!color) return
  const dark = dim(color, 0.68),
    gold = 0xf2c67e
  const at = local(r.root, r.body)
  const { shoulders, hips } = r.fit
  if (code === 'XC452' || code === 'XC453') {
    for (const s of sides) {
      m.path(
        [
          at(s * 9, 15, -15),
          at(s * 15, 20, -6),
          at(s * 15.46, 30, 5.5),
          at(s * 12, 40, 8.41),
          at(s * 11, 47, 5.8),
          at(s * 10, 50.45, 1.36),
          at(s * 10, 50, -2.27),
          at(s * 9, 43, -13),
        ],
        1.64,
        color,
        8,
      )
      m.block(at(s * 13.78, 34.86, 7.44), [1.87, 1.34, 0.64], dark, r.body)
    }
    m.path([at(-4, 44, -15), at(-3, 49, -15), at(3, 49, -15), at(4, 44, -15)], 0.88, dark)
    m.block(at(0, 26.18, -16.4), [14.11, 18.81, 7.44], color, r.body, 0.53)
    m.block(at(0, 18.64, -23.67), [11.5, 8, 3.31], dim(color, 1.16), r.body, 0.4)
    m.block(at(0, 23.18, -26.81), [9.91, 0.57, 0.3], dark, r.body)
    m.block(at(7.56, 22.41, -27.23), [0.54, 1.36, 0.22], brass, r.body)
    return
  }
  const side = r.arms[0].elbow[1] > r.arms[1].elbow[1] ? 1 : -1
  const chain = code === 'XC461',
    cross = code === 'XC447' || code === 'XC464'
  const small = code === 'XC457' || code === 'XC462'
  const tote = code === 'XC445' || code === 'XC446' || code === 'XC456'
  const w = chain ? 8.24 : small ? 6.31 : tote ? 13.43 : 10.69
  const h = chain ? 5.16 : small ? 4.82 : tote ? 13.16 : 8.36
  const d = chain ? 3.84 : small ? 3.58 : 5.24
  const center = at(
    side * (hips + (small ? -0.37 : 2.44)),
    r.mode === 'seat' ? 17.39 : small ? 13.1 : tote ? 10.22 : 4.56,
    small ? 6.21 : 11.67,
  )
  const basis = axes(r.yaw + side * 33, -2, -side * 6),
    bag = local(center, basis)
  if (!small) {
    const tint = chain ? gold : dark
    const top = (cross ? -1 : 1) * side * (shoulders - 4.56)
    m.path(
      [
        bag(-w * side * 0.85, h * 0.82, 0),
        at(side * (cross ? 5 : 12), 24, 10.64),
        at(cross ? 0 : side * 11.79, 36, 13.28),
        at(top, 46, 6.91),
        at(top, 49.76, 1.84),
        at(top, 49.61, -2.68),
        at(top, 45, -6.94),
        at(cross ? 0 : side * 15.1, 35, -11.77),
        at(side * 19, 23, -1.82),
        bag(w * side * 0.85, h * 0.83, 0),
      ],
      chain ? 0.44 : 1.09,
      tint,
      7,
    )
  }
  if (code === 'XC455' || code === 'XC462') {
    m.loft(
      center,
      basis,
      [
        [-h, 0.12],
        [-h, 4.48],
        [-0.27, w * 0.76, d],
        [h * 0.72, w * 0.58, d * 0.8],
        [h * 0.93, w * 0.73, d],
        [h, 0.1],
      ],
      color,
      16,
    )
    m.path(
      [bag(-w * 0.54, h * 0.72, 0.91), bag(0, h * 0.67, d), bag(w * 0.54, h * 0.72, 0.91)],
      0.44,
      gold,
    )
    return
  }
  m.block(center, [w, h, d], color, basis, chain ? 0.53 : 0.24)
  if (chain) {
    m.block(bag(0, h * 0.73, 0), [w * 0.94, h * 0.24, d], dim(color, 0.91), basis, 0.49)
    m.ball(bag(0, h + 0.53, 0), 1.15, gold, basis, 9)
  } else {
    m.block(bag(0, h * 0.52, 0.22), [w * 1.01, h * 0.48, d], dim(color, 0.92), basis)
    for (const x of code === 'XC464' ? [-1, 1] : [0]) {
      m.block(bag(x * w * 0.64, 0, d), [1.45, 2.39, 0.66], dark, basis)
      m.block(bag(x * w * 0.64, 0, d + 0.61), [1.16, 1.21, 0.63], gold, basis)
    }
  }
}

function parkBench(m: Sculpt, seat: number) {
  const iron = 0x304a43
  const slat = 0x995f3b
  const w = 51
  const tilt = axes(0, -8)
  const board = (o: V, half: V, c: number, basis = axes()) => {
    const [x, y, z] = half
    m.loft(
      o,
      basis,
      [
        [-y, 0],
        [-y, x, z],
        [y, x, z],
        [y, 0],
      ],
      c,
      8,
      0.124,
    )
  }
  // Slats, rails and curled end pieces sit outside the actor framing box.
  for (let j = 0; j < 6; j++)
    board([0, seat - 1.57, 13.88 - 6.74 * j], [w, 1.57, 3.16], dim(slat, j % 2 ? 0.98 : 1.06))
  for (let j = 0; j < 4; j++) {
    const y = 9.16 + 7.35 * j
    board([0, seat + y, -20 - 0.132 * y], [w, 3.34, 1.47], dim(slat, j % 2 ? 0.95 : 1.04), tilt)
  }
  for (const s of sides) {
    const x = s * (w - 5.21)
    const at = (y: number, z: number): V => [x, seat + y, z]
    m.path(
      [
        at(-seat, 16),
        at(-seat * 0.85, 14.45),
        at(-seat * 0.6, 10.12),
        at(-8, 8),
        at(-3.5, 6),
        at(-3.5, -15),
        at(-3.5, -21),
        at(6, -22.5),
        at(22, -24.3),
        at(35, -26.45),
      ],
      [2.12, 1.76, 1.51, 1.85, 2.22, 2.11, 2.23, 1.78, 1.6, 1.86],
      iron,
      8,
    )
    m.path(
      [at(-seat, -24), at(-seat * 0.73, -20), at(-seat * 0.44, -17.05), at(-5, -15)],
      [2.15, 1.62, 1.45, 2.13],
      iron,
      8,
    )
    for (const z of [16, -24]) board(at(-seat + 1, z), [2.72, 1, 3.12], iron)
    m.path(
      [
        at(21, -23),
        at(21, -14),
        at(20.34, -8),
        at(19, 2),
        at(17.64, 8),
        at(14, 11.53),
        at(10.12, 10.6),
        at(8.53, 7.93),
        at(10.19, 5.29),
        at(12.01, 6.34),
      ],
      1.27,
      iron,
      7,
    )
    m.path(
      [at(-2, 9.4), at(4, 10.5), at(8.5, 8.18), at(12, 2.74), at(16.32, -2), at(20.4, -8)],
      1.31,
      iron,
      7,
    )
    for (let j = 0; j < 4; j++) m.ball(at(9.16 + 7.35 * j, -19.42 - 0.98 * j), 0.62, iron, undefined, 5)
  }
}

function supports(m: Sculpt, r: Rig, recipe: Recipe) {
  const { mode, seat, tags } = r
  const furniture = recipe.accents?.furniture
  const bench = tags.includes('bench') || furniture === 'XF013'
  if (mode === 'seat' && (furniture === 'XF013' || (bench && !furniture))) {
    parkBench(m, seat)
    return
  }
  const bed = tags.includes('bed')
  const sofa = tags.includes('sofa') || tags.includes('armchair')
  const editorial = recipe.custom.pose?.code.startsWith('FC2-E')
  const code = recipe.custom.scene?.code
  const wood = 0xa97f5a,
    linen = !editorial
      ? 0xc0b7a5
      : code === 'R10'
        ? 0x883848
        : code === 'R06'
          ? 0x708060
          : bed
            ? 0xe7d9cc
            : 0xc2ab98
  if (mode === 'seat' || (mode === 'side' && sofa)) {
    const w = mode === 'side' ? 90 : bed ? 61 : sofa || bench ? 43 : 26
    const d = mode === 'side' ? 39 : bed ? 32 : 21
    const z = 17 - d
    m.block([0, seat - 4, z], [w, 4, d], sofa || bed ? linen : wood)
    if (sofa || bed) {
      m.block([0, (seat - 8) / 2, z], [w - 2, (seat - 8) / 2, d - 2], dim(linen, 0.8))
      if (!bed || !editorial) {
        m.block([0, seat + 12, z - d], [w, 23, 6], dim(linen, 0.95))
        if (editorial && mode === 'seat') {
          for (const s of sides) m.block([s * (w - 3), seat + 3, z], [5, 11, d], dim(linen, 0.91))
        }
      }
    } else {
      for (const side of sides)
        for (const back of sides) {
          m.rod(
            [side * (w - 1), 0, z + back * (d - 1)],
            [side * (w - 5), seat - 5, z + back * (d - 5)],
            2.25,
            dim(wood, 0.78),
          )
        }
    }
  } else if (editorial && (bed || (sofa && mode === 'prone')) && mode !== 'stand' && mode !== 'squat') {
    m.block([0, -5, 0], [102, 5, 100], linen)
    m.block([0, -11, 0], [100, 3, 99], dim(linen, 0.83))
  } else if (mode !== 'stand') {
    m.block([0, -0.86, 0], [102, 0.86, 101], 0xc2cdbd)
  }
  if (
    mode === 'stand' &&
    !r.plan &&
    (tags.includes('wall') ||
      tags.includes('door') ||
      tags.includes('post') ||
      (!r.edits?.body && r.body[1][2] < -0.13))
  ) {
    const [px, py, pz] = r.arms[0].shoulder
    const leaning =
      tags.includes('post') || /倚柱|木柱|廊柱|门柱|wooden post/i.test(recipe.custom.pose?.zh || '')
    const center: V = [px - (leaning ? 11 : 5), py * 0.61, pz - (leaning ? 8 : 12)]
    const scene = recipe.custom.scene?.zh || ''
    const post =
      leaning || /木柱|红柱|朱柱|朱漆|廊柱/.test(scene) || (!scene && recipe.parts.scene === 5)
    if (post) {
      const c = /朱|红/.test(scene) ? 0x942f29 : 0x5f372d
      const at: V = [center[0], 0, center[2]]
      m.loft(
        at,
        axes(),
        [
          [4, 8.2],
          [8, 8.4],
          [13, 8.16],
          [leaning ? 225 : 175, 7.91],
        ],
        c,
        18,
      )
      m.loft(
        at,
        axes(),
        [
          [0, 12],
          [2, 12],
          [2.3, 10],
          [5.3, 11],
          [7.7, 10],
          [9, 8.52],
        ],
        0xada69d,
        18,
      )
      for (const y of [9.21, 13.11])
        m.loft(
          at,
          axes(),
          [
            [y, 8.52],
            [y + 1.34, 8.47],
          ],
          dim(c, 0.73),
          18,
        )
    } else {
      m.block(center, [8, center[1], 7], 0xbaa995)
      m.block([center[0], 3, center[2]], [10, 3, 9], wood)
    }
  }
}

// Interactive drags use the lightweight garment envelopes and lower
// tessellation. Stills, captures and all exports always use the full model.
class MotionSketch extends Sculpt {
  override readonly envelope = true
  override rings(...args: Parameters<Sculpt['rings']>) {
    const [rows, n, point, paint] = args
    super.rings(rows, Math.min(n, 12), point, paint)
  }
}
// While a joint is moving, keep the cloth panels and colors but defer
// high-frequency weave sampling until the settled frame. Gallery tiles
// still show their patterns, and exported buffers use the full scene.
class InteractiveSketch extends MotionSketch {
  override weave(_pattern: number, _width: number, draw: () => void) {
    draw()
  }
}
export function poseScene(recipe: Recipe, draft: boolean | 'interaction' = false) {
  const rig = poseRig(recipe)
  const model =
    draft === 'interaction' ? new InteractiveSketch() : draft ? new MotionSketch() : new Sculpt()
  figure(model, rig, recipe)
  const plan = currentPlan(recipe)
  if (!rig.study && rig.prop === 5 && plan?.id === 1) readingBook(model, rig)
  else if (!rig.study) heldObject(model, rig)
  carriedBag(model, rig, recipe)
  if (rig.study) drawStudyProp(model, rig)
  model.endActor()
  supports(model, rig, recipe)
  if (plan) addPlanProps(model, rig, plan.id, recipe)
  stillLife(model, rig, recipe)
  const mesh = model.finish()
  toneSkin(mesh, recipe)
  if (rig.prop === 2) mesh.canopy = rig.anchor
  return { rig, mesh }
}
