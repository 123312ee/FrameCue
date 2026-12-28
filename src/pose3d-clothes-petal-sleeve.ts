import type { Clothes } from './pose3d-clothes.ts'
import { dim, type Sculpt } from './pose3d-mesh.ts'
import {
  add,
  clamp,
  cross,
  dot,
  len,
  mix,
  mul,
  perpendicular,
  sub,
  unit,
  type Arm,
  type Rig,
  type V,
} from './pose3d-rig.ts'

const cap = [
  [-0.19, 0.02],
  [-0.164, 2.55],
  [-0.122, 3.92],
  [-0.06, 4.72],
  [0, 4.96],
]
const progress = [0.31, 0.63, 0.85, 1]
function tint(a: number, b: number, t: number) {
  const c = (k: number) => Math.round(((a >> k) & 255) * (1 - t) + ((b >> k) & 255) * t)
  return (c(16) << 16) | (c(8) << 8) | c(0)
}

export function petalSleeve(m: Sculpt, r: Rig, a: Arm, shoulder: V, c: Clothes) {
  const up = r.body[1],
    side = mul(r.body[0], a.side),
    arm = sub(a.elbow, shoulder),
    axis = unit(arm)
  const f = r.fit.girth,
    length = len(arm),
    elevation = dot(up, axis),
    lift = clamp((elevation + 0.65) / 0.8, 0, 1)
  // Transport the sleeve seam from a resting arm to the current arm without
  // twisting the cut when the elbow points directly towards the camera.
  const outer =
    elevation < 0.88
      ? unit(sub(side, mul(sub(axis, up), dot(axis, side) / (1 - elevation))))
      : perpendicular(axis, side)
  const tangent = cross(axis, outer)
  // Leave room for the forearm when the hand comes back to the shoulder.
  // The plane normal points from the forearm towards the shoulder socket.
  const fore = unit(sub(a.wrist, a.elbow))
  const normal = perpendicular(fore, mul(axis, -1))
  const bend = dot(fore, axis) < -0.7 ? -dot(axis, normal) : 0
  const n = m.envelope ? 14 : 28
  const cloth = c.sleeveColor
  for (const upper of [false, true]) {
    const base = (upper ? 5.28 : 4.96) * f
    const edge = (t: number, q: number, slip = 0, roll = 0): V => {
      const u = Math.cos(t),
        v = Math.sin(t)
      const radial = add(mul(outer, u), mul(tangent, v))
      // The short outer petal peaks at the shoulder. On a raised arm,
      // separate the two tips and let the longer one hang below the arm.
      const lobe = u * (1 - lift * 0.31) + (upper ? 0.67 : -0.69) * lift * v * a.side
      const cut = upper
        ? 0.019 + (0.418 - 0.118 * lift) * Math.pow(0.5 + 0.5 * lobe, 3.05)
        : 0.173 + (0.38 - 0.11 * lift) * Math.pow(0.55 + 0.45 * lobe, 0.84)
      const wing = Math.max(0, lobe)
      const pleat = 0.15 * Math.sin(5 * t + a.side * (q * 0.5 + 0.3))
      const flare = 0.21 + (1.27 + 0.68 * lift) * wing + pleat + (upper ? 0.34 + 0.57 * wing : 0)
      const drop =
        lift *
        4.75 *
        Math.max(0, dot(radial, side) * 0.33 - dot(radial, up) * 0.94) ** 3.4 *
        Math.min(1, cut / 0.41)
      let ease = 1
      const extra = f * flare + drop
      if (bend > 0.05) {
        const w = dot(normal, radial)
        const depth = cut * length * bend - extra * w
        const spare = length * bend + w * base - (upper ? 4.84 : 4.27) * f
        if (depth > spare && depth > 0) ease = clamp(spare / depth, 0.18, 1)
      }
      const along = q * ease
      return add(
        shoulder,
        add(mul(axis, along * cut * length + slip), mul(radial, base + along * extra + roll)),
      )
    }
    const point = (i: number, t: number): V => {
      if (i >= cap.length) return edge(t, progress[i - cap.length])
      const [s, h] = cap[i]
      const radial = add(mul(outer, Math.cos(t)), mul(tangent, Math.sin(t)))
      return add(
        shoulder,
        add(mul(axis, s * length * (upper ? 1.04 : 1)), mul(radial, (base * h) / 4.96)),
      )
    }
    const fabric = tint(cloth, upper ? 0xf9fff9 : 0xeec7af, upper ? 0.19 : 0.3)
    m.weave(c.sleeveTexture, 35, () => m.rings(cap.length + progress.length, n, point, fabric))
    if (m.envelope) continue
    // Return the lower layer to the arm with an opaque, shaded lining.
    // The two rolled hems are independent of the selected surface weave.
    if (!upper)
      m.rings(
        3,
        n,
        (i, t) => {
          const radial = add(mul(outer, Math.cos(t)), mul(tangent, Math.sin(t)))
          const root = add(shoulder, add(mul(axis, 0.175 * length), mul(radial, 4.18 * f)))
          const hem = edge(t, 1)
          const b = [0, 0.36, 1][i]
          return add(mix(hem, root, b), mul(axis, i === 1 ? 0.72 : 0))
        },
        dim(fabric, 0.79),
      )
    m.rings(
      3,
      n,
      (i, t) => edge(t, 1, [-0.28, 0.01, 0.16][i], [0.065, 0.22, -0.03][i]),
      tint(cloth, 0xffffef, 0.7),
    )
  }
}
