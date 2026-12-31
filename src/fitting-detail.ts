// Optional model-preview tailoring for the opening cardigan and jeans.
// All lengths are in centimetres. Keep the source guide, camera fit and
// skeleton untouched: no instructions or control maps depend on this mesh.
import type { Recipe } from './engine.ts'
import { poseScene } from './pose3d-scene.ts'
import type { Guide } from './shot-guide.ts'
import { Sculpt, dim, colorOf, type Mesh } from './pose3d-mesh.ts'
import { wardrobe, type Clothes } from './pose3d-clothes.ts'
import { weaveTypes as w } from './pose3d-clothes-texture.ts'
import type { Rig, Arm } from './pose3d-rig.ts'
import {
  add,
  sub,
  mul,
  mix,
  unit,
  dot,
  cross,
  perpendicular,
  len,
  local,
  clamp,
  type V,
} from './rig-vectors.ts'

const skin = 0xf4c4ae
const read = (coords: Float32Array, i: number): V => [coords[i], coords[i + 1], coords[i + 2]]
const localY = (r: Rig, point: V) => dot(sub(point, r.root), r.body[1])
const fade = (f: number) => Math.exp(-f * f)

// Read a panel from its circular UV rows. Interpolate the actual garment
// surface rather than fitting a second mannequin to its projected contour.
function panel(mesh: Mesh, r: Rig, weave: number, colour: number) {
  const tex = mesh.fabric
  if (!tex) return
  let start = 0
  while (start < mesh.bodyEnd && (mesh.rgb[start] !== colour || tex[start * 3] >> 8 !== weave)) start++
  if (start >= mesh.bodyEnd) return
  const tag = tex[3 * start]
  let end = start
  while (end < mesh.bodyEnd && tex[end * 3] === tag && mesh.rgb[end] === colour) end++
  const cols = Math.round(1 / tex[3 * start + 4]),
    rows = (end - start) / cols
  if (cols < 24 || rows < 4 || !Number.isInteger(rows)) return
  const points = Array.from({ length: end - start }, (_, i) => read(mesh.xyz, 3 * (start + i)))
  const height = points.map((v) => localY(r, v))
  return (angle: number, y: number, out = 0): V => {
    const t = (angle * cols) / (2 * Math.PI),
      k = Math.floor(t),
      f = t - k
    let i = (k + cols) % cols,
      j = (i + 1) % cols
    let low = height[i] * (1 - f) + height[j] * f
    for (let row = 1; row < rows; row++) {
      const high = height[i + cols] * (1 - f) + height[j + cols] * f
      if (high >= y || row === rows - 1) {
        const p = mix(
          mix(points[i], points[j], f),
          mix(points[i + cols], points[j + cols], f),
          clamp((y - low) / Math.max(0.001, high - low), 0, 1),
        )
        if (!out) return p
        return add(p, add(mul(r.body[0], out * Math.sin(angle)), mul(r.body[2], out * Math.cos(angle))))
      }
      i += cols
      j += cols
      low = high
    }
    return points[i]
  }
}
type Surface = NonNullable<ReturnType<typeof panel>>

function placket(m: Sculpt, r: Rig, outer: Surface, c: Clothes, tee: boolean) {
  const colour = c.top
  // A soft knitted waistband and two topstitched button bands. The band
  // hides the join between cardigan and tank, even in a grazing view.
  const hem = (i: number, t: number) => {
    const y = 13.86 + i * 0.36 + 0.07 * Math.sin(4 * t)
    return outer(t, y, 0.31 + 0.13 * Math.sin((i * Math.PI) / 7))
  }
  m.weave(w.rib, 94, () => m.rings(8, 56, hem, (i) => dim(colour, i === 0 || i === 7 ? 0.77 : 0.93)))
  for (const sign of [-1, 1]) {
    // Approximate the six-centimetre opening by intersecting each ring
    // with the actual bodice, which widens above the waist.
    const edge = (y: number, shift = 0, depth = 0) => {
      let lo = 0,
        hi = 0.9
      for (let j = 0; j < 8; j++) {
        const a = 0.5 * (lo + hi)
        if (dot(sub(outer(a * sign, y), r.root), r.body[0]) * sign < 6.03 + shift) lo = a
        else hi = a
      }
      return outer(sign * (lo + hi) * 0.5, y, depth)
    }
    const rows = 34
    const centres = Array.from({ length: rows }, (_, i) => {
      const y = 13.84 + (35.4 * i) / (rows - 1)
      const wave = 0.08 * Math.sin(y * 0.5 + sign)
      const end = clamp((y - 46.5) / 2.7, 0, 1)
      return [
        edge(y, wave - 0.95 + 1.14 * end, 1.02 - 0.58 * end),
        edge(y, wave + 0.95 + 0.49 * end, 0.78 - 0.32 * end),
      ]
    })
    const stripe = (i: number, t: number) => {
      const [a, b] = centres[i]
      return add(mix(a, b, 0.5 + 0.51 * sign * Math.sin(t)), mul(r.body[2], 0.39 * Math.cos(t)))
    }
    m.weave(w.rib, 5, () => m.rings(rows, 12, stripe, dim(colour, 0.96)))
    m.path(
      centres.map(([a]) => a),
      0.14,
      dim(colour, 0.71),
      6,
    )
    m.path(
      centres.map(([, b]) => b),
      0.1,
      dim(colour, 0.77),
      6,
    )
    for (const y of [17, 23, 29, 35, 41]) {
      if (sign < 0) {
        const o = edge(y, -0.16, 1.56)
        m.ball(o, [0.68, 0.68, 0.23], 0x562f22, r.body, 10)
        m.ball(add(o, mul(r.body[2], 0.18)), [0.53, 0.53, 0.12], 0x98613b, r.body, 10)
        for (const d of [-1, 1])
          m.ball(
            add(add(o, mul(r.body[2], 0.285)), mul(r.body[0], d * 0.18)),
            0.095,
            0x391d19,
            r.body,
            6,
          )
      } else m.path([edge(y - 0.39, 0, 1.34), edge(y + 0.39, 0, 1.34)], 0.095, dim(colour, 0.56), 6)
    }
  }
  const ivory = colorOf(c.innerColor, 0xfff6e6)
  const heights = Array.from({ length: 23 }, (_, i) => {
    const f = i / 22
    const y = 13.68 + 33.11 * f
    let lo = 0,
      hi = 0.65
    for (let j = 0; j < 8; j++) {
      const a = (lo + hi) * 0.5
      if (dot(sub(outer(a, y), r.root), r.body[0]) < 5.33) lo = a
      else hi = a
    }
    return { f, y, span: (lo + hi) * 0.5 }
  })
  const scoop = (i: number, t: number, depth: number) => {
    const { f, y, span } = heights[i]
    return outer(span * t, y + 0.93 * f * f * t * t, depth)
  }
  m.weave(c.innerWeave, 24, () =>
    m.rings(
      heights.length,
      24,
      (i, t) => scoop(i, Math.sin(t), 0.64 + 0.45 * Math.cos(t) - (i === 0 ? 0.21 : 0)),
      ivory,
    ),
  )
  m.path(
    Array.from({ length: 27 }, (_, j) => scoop(heights.length - 1, 0.94 * (j / 13 - 1), 1.14)),
    0.2,
    dim(ivory, 0.94),
    8,
  )
  if (tee) {
    // The pocket tee has a grey binding. Only the inboard half of the
    // crescent is visible through the cardigan, in the wearer's left panel.
    // Use the measured opening, just as for the button band. Tuck each
    // end under the placket instead of drawing a line over the knit.
    const point = (x: number, y: number) => {
      let lo = 0,
        hi = 0.65
      const tuck = clamp((x - 4.55) / 0.54, 0, 1)
      const layer = 1.19 - 0.6 * tuck * tuck
      for (let j = 0; j < 10; j++) {
        const a = (lo + hi) * 0.5
        if (dot(sub(outer(a, y, layer), r.root), r.body[0]) < x) lo = a
        else hi = a
      }
      return outer((lo + hi) * 0.5, y, layer)
    }
    const arc = Array.from({ length: 20 }, (_, i) => {
      const t = (i * 1.84) / 19
      return point(4.33 - 2.8 * Math.cos(t), 38.85 - 4.4 * Math.sin(t))
    })
    const edge = Array.from({ length: 10 }, (_, i) => point(1.53 + i * 0.395, 38.85 + i * 0.034))
    m.path(arc, 0.074, dim(ivory, 0.76), 6)
    m.path(edge, 0.14, 0x999ba1, 7)
  }
  for (const s of [-1, 1]) {
    const points = Array.from({ length: 12 }, (_, i) => outer(s * (0.23 + (0.42 * i) / 11), 49.4, 0.63))
    m.path(points, 0.27, dim(colour, 0.87), 8)
  }
}

// Radii follow the forearm, with folds compressed against the inside
// of the elbow. Rib UVs run along the arm and tighten across the cuff.
function sleeve(m: Sculpt, r: Rig, a: Arm, c: Clothes) {
  const up = unit(sub(a.wrist, a.elbow))
  const front = perpendicular(up, sub(a.shoulder, a.elbow))
  const side = cross(up, front)
  const bend = clamp((1 - dot(up, unit(sub(a.elbow, a.shoulder)))) * 0.65, 0.12, 1)
  const at = (x: number, t: number, radius: number) => {
    const radial = add(mul(side, Math.sin(t)), mul(front, Math.cos(t)))
    return add(mix(a.elbow, a.wrist, x), mul(radial, radius * r.fit.girth))
  }
  const colour = c.sleeveColor
  const folds = (f: number, t: number) => {
    const flow = Math.sin(t + 0.35) * 0.074 + Math.cos(2 * t) * 0.021
    const inner = 0.53 + 0.47 * Math.cos(t)
    const crease =
      (fade((f + flow - 0.18) / 0.041) + 0.7 * fade((f - flow - 0.32) / 0.054)) * inner * bend
    const bunch = 0.95 * fade((f + flow - 0.74) / 0.041) + 0.65 * fade((f - flow - 0.609) / 0.059)
    return crease + bunch * (0.76 + 0.24 * Math.sin(2 * t))
  }
  m.weave(w.rib, 28, () =>
    m.rings(
      39,
      23,
      (i, t) => {
        const f = i / 45
        const radius = 3.88 + Math.min(0.59, 3.04 * f) - Math.max(0, f - 0.23) * 2.1
        return at(f, t, radius + 0.56 * folds(f, t) + 0.11 * Math.sin(3 * t + 4 * f))
      },
      (i, t) => dim(colour, 0.99 - 0.16 * folds(i / 45 - 0.045, t) + 0.04 * folds(i / 45, t)),
    ),
  )
  const cuff = [3.22, 3.57, 3.61, 3.51, 3.47, 3.4, 3.35, 3.33, 3.38, 3.27, 2.02]
  m.weave(w.rib, 35, () =>
    m.rings(
      cuff.length,
      22,
      (i, t) => at(0.79 + Math.min(i, 0.9 * (cuff.length - 1)) * 0.024, t, cuff[i]),
      (i) => dim(colour, i === 0 || i === 9 ? 0.69 : i === 2 || i === 8 ? 1 : 0.88),
    ),
  )
}

function denim(m: Sculpt, r: Rig, pants: Surface, c: Clothes) {
  const loop = dim(c.lower, 0.95)
  for (const s of [-1, 1]) {
    // A curved, recessed pocket mouth. The raised edge and stitches share
    // the same panel so the far pocket disappears naturally on rotation.
    const line = (f: number, dy: number, depth: number) => {
      const t = 0.48 + f * 1.02
      const y = 10.8 - 5.7 * (1 - (1 - f) ** 3)
      return pants(s * t, y + dy, depth)
    }
    const path = (dy: number, depth: number) =>
      Array.from({ length: 28 }, (_, j) => line(j / 27, dy, depth))
    m.path(path(0.19, 0.31), 0.35, dim(c.lower, 0.46), 8)
    m.path(path(-0.12, 0.41), 0.32, dim(c.lower, 1.03), 8)
    m.path(path(-0.55, 0.27), 0.079, 0xd1af78, 5)
    m.ball(line(0.02, -0.09, 0.68), 0.24, 0xb57c46, r.body, 10)
    for (const t of [0.33, 1.52, 2.55]) {
      m.rings(
        7,
        12,
        (i, a) =>
          pants(
            s * t + 0.038 * Math.sin(a),
            10.3 + i * 0.58,
            0.11 + 0.6 * Math.sin((i * Math.PI) / 6) + 0.17 * Math.cos(a),
          ),
        loop,
      )
    }
  }
  const fly = Array.from({ length: 18 }, (_, i) =>
    pants(0.18 - 0.17 * (i / 17) ** 6, 10.8 - i * 0.76, 0.22),
  )
  m.path(fly, 0.092, 0xa58c66, 6)
  m.path(
    Array.from({ length: 18 }, (_, i) => pants(0, 11 - i * 0.78, 0.13)),
    0.11,
    dim(c.lower, 0.76),
    6,
  )
}

// The arm builder emits a wrist and its hand in one skin-colour run,
// beginning with the wrist. Only replace isolated runs anchored at that
// wrist. Other cuts, gestures, builds or articulated hands keep their mesh.
function contact(m: Sculpt, r: Rig, mesh: Mesh, a: Arm, omit: Uint8Array, bareWrist: boolean) {
  if (a.gesture || a.adjusted || (a.hand !== 1 && a.hand !== 2)) return
  const hair = a.hand === 1
  const from = hair ? local(r.head, r.face) : local(r.root, r.body)
  const at = (x: number, y: number, z: number) => from(a.side * x, y, z)
  if (len(sub(a.wrist, hair ? at(11.1, -4.7, 2.5) : at(14.1, 11, 6.1))) > 0.32) return
  let start = 0
  while (
    start < mesh.bodyEnd &&
    !(
      mesh.rgb[start] === skin &&
      mesh.rgb[start - 1] !== skin &&
      len(sub(read(mesh.xyz, 3 * start), a.wrist)) < 3
    )
  )
    start++
  if (start === mesh.bodyEnd) return
  let end = start
  while (end < mesh.bodyEnd && mesh.rgb[end] === skin) {
    if (len(sub(read(mesh.xyz, 3 * end), a.wrist)) > 18) break
    end++
  }
  if (end - start < 80) return
  omit.fill(1, start, end)
  if (bareWrist) m.ball(a.wrist, 2.31, skin, undefined, 10)
  // Palm rings follow the curved contact surface, with their broad axis
  // along the knuckles. The unmodified wrist stays centred in the cuff.
  const palm = hair
    ? [
        [11.1, -5.7, 2.5, 0.6, 0.6],
        [11.1, -4.8, 2.5, 2.1, 1.9],
        [10.9, -3.6, 3.1, 2.55, 1.89],
        [10.94, -1.8, 3.74, 3.04, 1.72],
        [10.76, -0.4, 4.14, 3.24, 1.51],
        [10.6, 0.65, 4.2, 3.18, 1.26],
        [10.6, 1.29, 4.2, 2.67, 0.88],
        [10.6, 1.76, 4.2, 0.07, 0.07],
      ]
    : [
        [10.8, 3.8, 3.3, 0.3, 0.2],
        [11.5, 5.2, 4.6, 3, 0.82],
        [12.3, 6.8, 5.47, 3.27, 1.48],
        [13.2, 8.4, 5.9, 3.04, 1.7],
        [13.9, 10, 6.15, 2.5, 1.8],
        [14.2, 11.1, 6.1, 2.23, 1.88],
        [14.9, 12.3, 5.6, 0.3, 0.3],
      ]
  const tilt = hair ? 0.55 : 0.78
  m.rings(
    palm.length,
    24,
    (i, t) => {
      const [x, y, z, w, d] = palm[i],
        v = w * Math.sin(-a.side * t),
        n = d * Math.cos(t)
      return at(
        x - v * Math.sin(tilt) + n * Math.cos(tilt),
        y,
        z + v * Math.cos(tilt) + n * Math.sin(tilt),
      )
    },
    skin,
  )
  if (hair) {
    // The fingers lean into the hair at staggered heights, along the head
    // frame. The thumb rests closer to the ear under the swept fringe.
    for (const [x, z, h, dx, dz] of [
      [9.35, 6.13, 6.14, 2.95, 1.04],
      [10.16, 4.94, 7.59, 2.78, 0.53],
      [11.01, 3.57, 7.01, 2.15, 0.07],
      [11.48, 2.22, 5.31, 1.57, -1.17],
    ]) {
      const p = (f: number) =>
        at(
          x + 0.19 * Math.sin(f * Math.PI) - dx * f * f - 0.17 * f ** 5,
          0.18 + (h - 0.18) * f,
          z + dz * f,
        )
      m.path(
        [p(0), p(0.24), p(0.53), p(0.72), p(0.87), p(0.93), p(0.98), p(1)],
        [0.82, 0.84, 0.72, 0.64, 0.61, 0.56, 0.36, 0.02],
        skin,
        9,
      )
    }
    m.path(
      [
        at(10.9, -2.65, 3.9),
        at(9.37, -1.95, 5.8),
        at(8.12, -0.45, 6.65),
        at(7.51, 0.59, 7.12),
        at(7.27, 0.76, 7.25),
      ],
      [1.23, 1.11, 0.87, 0.61, 0.07],
      skin,
      10,
    )
  } else {
    // The fingers disappear beneath the denim. The thumb stays outside.
    m.path(
      [
        at(13.6, 9.3, 6.52),
        at(12.1, 8.46, 7.55),
        at(10.47, 7.08, 8.33),
        at(9.14, 5.42, 8.97),
        at(8.88, 5.12, 9.02),
        at(8.74, 4.97, 9.01),
      ],
      [1.34, 1.09, 0.94, 0.78, 0.59, 0.04],
      skin,
      12,
    )
  }
}

function detail(
  base: Mesh,
  rig: Rig,
  c: Clothes,
  tee: boolean,
  hands: boolean,
  cardigan: boolean,
): Mesh {
  if (!base.fabric) return base
  const jeans = panel(base, rig, w.denim, c.lower)
  if (!jeans) return base
  const m = new Sculpt()
  denim(m, rig, jeans, c)
  const omit = new Uint8Array(base.bodyEnd)
  if (cardigan) {
    const shirt = panel(base, rig, w.rib, c.top)
    if (!shirt) return base
    placket(m, rig, shirt, c, tee)
    for (const a of rig.arms) sleeve(m, rig, a, c)

    // The two stock button bands, fasteners and tank are replaced as a
    // set. Only their untextured vertices on the front of the bodice qualify.
    const original = new Set([dim(c.top, 1.06), 0x755239, dim(c.top, 0.92)])
    const under = colorOf(c.innerColor, 0xfff6e6)
    for (let i = 0; i < base.bodyEnd; i++) {
      const inner = base.rgb[i] === under && base.fabric[3 * i] >> 8 === c.innerWeave
      if (!inner && (!original.has(base.rgb[i]) || base.fabric[3 * i])) continue
      const d = sub(read(base.xyz, i * 3), rig.root)
      if (
        dot(d, rig.body[1]) > 12 &&
        dot(d, rig.body[1]) < 50 &&
        Math.abs(dot(d, rig.body[0])) < 7.15 &&
        dot(d, rig.body[2]) > 4.45
      )
        omit[i] = 1
    }
  }
  const bareWrist = c.sleeve === 'short'
  if (bareWrist && !c.puff && c.sleeveTexture === w.plain) {
    // Match the rolled cotton edge to the drop shoulder. A small overlap
    // hides the faceted junction with the original arm on a side view.
    for (const a of rig.arms)
      m.limb(
        a.shoulder,
        a.elbow,
        [
          [0.442, 5.47],
          [0.453, 5.69],
          [0.469, 5.69],
          [0.506, 5.61],
          [0.522, 5.36],
          [0.523, 4.01],
        ],
        (i) => dim(c.sleeveColor, i === 1 || i === 4 ? 0.72 : 0.91),
        rig.body[2],
        22,
      )
  }
  if (hands) for (const a of rig.arms) contact(m, rig, base, a, omit, bareWrist)
  return combine(base, m.finish(), omit)
}

// The quick body has no fabric UVs or undershirt. Follow its own centre
// seam, using one ten-sided ring per row. Keeping this low-resolution panel
// prevents the underlayer from flashing out of view during rotation.
function quickInner(base: Mesh, rig: Rig, c: Clothes) {
  if (!c.open || base.fabric) return base
  const centres: V[] = []
  let previous = 13
  for (let i = 0; i < base.bodyEnd; i++) {
    if (base.rgb[i] !== c.top) continue
    const p = read(base.xyz, 3 * i)
    const delta = sub(p, rig.root)
    const y = dot(delta, rig.body[1])
    if (
      y < previous + 0.2 ||
      y > 49 ||
      Math.abs(dot(delta, rig.body[0])) > 0.1 ||
      dot(delta, rig.body[2]) < 4
    )
      continue
    centres.push(p)
    previous = y
    if (y > 46) break
  }
  if (centres.length < 4) return base
  const m = new Sculpt()
  m.rings(
    centres.length,
    10,
    (i, t) => {
      const x = Math.sin(t)
      return local(centres[i], rig.body)(x * 5.47, 0, 0.5 + 0.41 * Math.cos(t) - 0.62 * x * x)
    },
    colorOf(c.innerColor, 0xfff6e6),
  )
  return combine(base, m.finish())
}

function combine(base: Mesh, extra: Mesh, omit?: Uint8Array): Mesh {
  const offset = base.bodyEnd
  const splice = <T extends Float32Array | Uint32Array>(a: T, b: T, pos: number): T => {
    const result = new (a.constructor as { new (n: number): T })(a.length + b.length)
    result.set(a.subarray(0, pos))
    result.set(b, pos)
    result.set(a.subarray(pos), pos + b.length)
    return result
  }
  const indices = new Uint32Array(base.index.length + extra.index.length)
  let n = 0
  for (let i = 0; i < base.index.length; i += 3) {
    if (omit?.[base.index[i]]) continue
    for (let j = i; j < i + 3; j++)
      indices[n++] = base.index[j] + (base.index[j] >= offset ? extra.rgb.length : 0)
  }
  for (const i of extra.index) indices[n++] = i + offset
  const padded = (mesh: Mesh) => {
    if (mesh.fabric?.length === mesh.xyz.length) return mesh.fabric
    const f = new Float32Array(mesh.xyz.length)
    if (mesh.fabric) f.set(mesh.fabric)
    return f
  }
  return {
    ...base,
    index: indices.subarray(0, n),
    xyz: splice(base.xyz, extra.xyz, offset * 3),
    normal: splice(base.normal, extra.normal, offset * 3),
    rgb: splice(base.rgb, extra.rgb, offset),
    fabric: base.fabric || extra.fabric ? splice(padded(base), padded(extra), offset * 3) : undefined,
    bodyEnd: offset + extra.rgb.length,
  }
}

// Only the display mesh changes. The motion, the fitted lens and every
// export still use the original recipe and the original guide.
function project(g: Guide, mesh: Mesh): Guide {
  if (mesh === g.mesh) return g
  const screen = new Float32Array(mesh.xyz.length)
  for (let i = 0; i < mesh.xyz.length; i += 3) screen.set(g.projection.project(read(mesh.xyz, i)), i)
  return { ...g, mesh, projection: { ...g.projection, screen } }
}

function joints(r: Rig) {
  return [
    r.head,
    r.root,
    ...r.body,
    ...r.face,
    ...r.arms.flatMap((a) => [a.shoulder, a.elbow, a.wrist]),
    ...r.legs.flatMap((l) => [l.hip, l.knee, l.ankle]),
  ]
}

// One numeric mesh pair per detail level, independent of the lens. Never
// retain a recipe, reference image, text or uploaded asset in the cache.
type Cached = { source: Mesh; mesh: Mesh; key: string }
let last: Cached | undefined, drag: Cached | undefined
function same(a: Mesh, b: Mesh) {
  if (a === b) return true
  if (
    a.bodyEnd !== b.bodyEnd ||
    a.xyz.length !== b.xyz.length ||
    a.index.length !== b.index.length ||
    a.fabric?.length !== b.fabric?.length
  )
    return false
  for (let i = 0; i < a.xyz.length; i++)
    if (a.xyz[i] !== b.xyz[i] || a.normal[i] !== b.normal[i] || a.fabric?.[i] !== b.fabric?.[i])
      return false
  for (let i = 0; i < a.index.length; i++) if (a.index[i] !== b.index[i]) return false
  for (let i = 0; i < a.rgb.length; i++) if (a.rgb[i] !== b.rgb[i]) return false
  return true
}

export function fittingGuide(g: Guide, r: Recipe, quick = false): Guide {
  const pieces = r.closet?.pieces
  const outfit = r.custom.outfit
  const outer = pieces?.outer
  // Changing just the top promotes the short cardigan to a generic long
  // coat in the source closet. Restore its waist on both drag and still.
  const jeans = pieces?.bottom?.id === 'b01' && !pieces.dress
  const short = jeans && outer?.id === 'o01' && (!outer.length || outer.length === 'crop')
  const top = pieces?.top
  const separate = jeans && !outer && (top?.id === 't42' || top?.id === 't167')
  if (!short && !separate && (r.parts.outfit !== 0 || outfit || pieces)) return g
  let recipe = r
  if (short && outfit?.shape === 'coat')
    recipe = { ...r, custom: { ...r.custom, outfit: { ...outfit, shape: 'pants' } } }
  // t42's wide, dropped sleeves stop above the elbow. The general cut
  // parser treats "wide" as a long bell unless a length is supplied.
  if (separate && top?.id === 't42' && !top.sleeve && outfit && r.closet)
    recipe = {
      ...r,
      custom: { ...r.custom, outfit: { ...outfit, sleeve: 'short' } },
      closet: { ...r.closet, pieces: { ...pieces, top: { ...top, sleeve: 'short' } } },
    }
  const change = recipe !== r
  const c = wardrobe(recipe, skin)
  const tee = pieces?.top?.id === 'day03'
  const hands = !r.parts.hair && !r.custom.hair
  const cardigan =
    !separate &&
    c.sleeveTexture === w.rib &&
    c.open &&
    c.sleeve === 'long' &&
    !c.rolled &&
    !c.bell &&
    !c.puff
  const canFit =
    !quick &&
    !r.parts.build &&
    !r.styling?.build &&
    !r.parts.fabric &&
    g.rig.mode === 'stand' &&
    c.skirtTexture === w.denim &&
    c.pants &&
    (cardigan || separate)
  if (!canFit && !change && !(quick && c.open)) return g
  const key = [change, canFit, cardigan, tee, hands, c.innerWeave, c.innerColor, c.top, c.lower].join(
    '/',
  )
  const cached = quick ? drag : last
  if (cached?.key === key && same(g.mesh, cached.source)) return project(g, cached.mesh)
  let mesh = g.mesh
  if (change) {
    const next = poseScene(recipe, quick ? 'interaction' : false)
    const original = joints(g.rig)
    if (joints(next.rig).some((p, i) => len(sub(p, original[i])) > 0.0001)) return g
    mesh = next.mesh
  }
  if (quick) mesh = quickInner(mesh, g.rig, c)
  else if (canFit) mesh = detail(mesh, g.rig, c, tee, hands, cardigan)
  if (quick) drag = { source: g.mesh, mesh, key }
  else last = { source: g.mesh, mesh, key }
  return project(g, mesh)
}
