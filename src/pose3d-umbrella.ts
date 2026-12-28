import type { Arm, Axes, V } from './pose3d-rig.ts'
import type { Sculpt } from './pose3d-mesh.ts'

// One dome in centimetres for the lens, the ribs and the clear canopy.
// The hem rises a little between ribs as the fabric is pulled taut.
const ribs = 8,
  steps = 8,
  around = ribs * steps,
  rows = 9
const radius = 46,
  rise = 24.5,
  rim = 38,
  crown = rim + rise
const up: Axes = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
]
const offset = (o: V, p: V): V => [o[0] + p[0], o[1] + p[1], o[2] + p[2]]
const dome = Array.from({ length: rows + 1 }, (_, i) => {
  const t = (i * Math.PI) / (rows * 2),
    u = Math.sin(t),
    v = Math.cos(t)
  return Array.from({ length: around }, (_, j) => {
    const a = (j * 2 * Math.PI) / around + 0.16
    const x = Math.sin(a),
      z = Math.cos(a)
    const scallop = (1 - Math.cos(ribs * (a - 0.16))) * 0.5 * u * u
    const distance = radius * u - 2.35 * scallop
    const p: V = [distance * x, rim + rise * v + 1.03 * scallop, distance * z]
    const len = Math.hypot(u * rise, v * radius)
    const normal: V = [(x * u * rise) / len, (v * radius) / len, (z * u * rise) / len]
    return { p, normal }
  })
})

export function umbrellaBounds(center: V, include: (p: V, size: number) => void) {
  include(offset(center, [0, crown + 3.16, 0]), 0.85)
  // Rim alone isn't enough for pitched views; the widest projection can
  // occur on any intermediate row of this curved surface.
  for (const row of dome) for (let j = 0; j < around; j += 4) include(offset(center, row[j].p), 0.91)
}

export function heldUmbrella(m: Sculpt, o: V) {
  const steel = 0x70818d,
    silver = 0xb9c7cc,
    edge = 0x8caec1,
    dark = 0x29323f,
    brass = 0xc99964
  const at = (y: number): V => [o[0], o[1] + y, o[2]]
  m.loft(
    o,
    up,
    [
      [-9.7, 0],
      [-9.6, 0.94],
      [-9.23, 1.29],
      [-8.85, 1.31],
      [-8.46, 1.29],
      [-8.32, 1.15],
      [-3.6, 1.08],
      [4.36, 1.1],
      [4.7, 1.24],
      [5.22, 1.24],
      [5.38, 0.74],
      [5.44, 0],
    ],
    (i) => (i === 3 || i === 8 || i === 9 ? brass : dark),
    14,
  )
  m.rod(at(5.23), at(crown), 0.46, silver, 10)
  m.loft(
    o,
    up,
    [
      [38.9, 0],
      [38.9, 0.74],
      [42, 0.8],
      [42.34, 1.3],
      [43.15, 1.36],
      [43.3, 0],
    ],
    steel,
    10,
  )
  m.loft(
    o,
    up,
    [
      [crown - 1, 0],
      [crown - 0.7, 1.68],
      [crown + 0.4, 1.48],
      [crown + 0.7, 0.66],
      [crown + 3.16, 0.51],
      [crown + 3.34, 0],
    ],
    (i) => (i < 3 ? steel : dark),
    12,
  )
  for (let j = 0; j < around; j += steps) {
    const rib = dome.map((row) => offset(o, row[j].p))
    m.path(rib, 0.235, steel, 5)
    m.rod(at(42.83), rib[4], 0.175, silver, 5)
    m.ball(rib[4], 0.39, steel, undefined, 6)
    m.ball(rib[rows], 0.52, dark, undefined, 7)
  }
  const hem = dome[rows].map(({ p }) => offset(o, p))
  m.path([...hem, hem[0]], 0.31, edge, 6)
}

// Fingers curl around the upright shaft on separate levels. Mirror the
// wrist across the rod, independently of which way the chest is turned.
export function umbrellaPalm(o: V, side: number, level: number): V {
  return offset(o, [side * 2.85, level, -0.52])
}

export function umbrellaGrip(m: Sculpt, a: Arm, o: V, skin: number) {
  const { palm } = a
  const at = (x: number, y: number, z: number): V => [o[0] + x * a.side, palm[1] + y, o[2] + z]
  m.limb(
    a.wrist,
    palm,
    [
      [0, 0],
      [0, 2.07],
      [0.48, 2.26],
      [0.81, 2.11],
      [1, 0],
    ],
    skin,
    [0, 1, 0],
    12,
  )
  m.loft(
    palm,
    up,
    [
      [-3.48, 0],
      [-3.04, 1.06, 1.5],
      [-1.74, 1.51, 2.38],
      [1.34, 1.59, 2.54],
      [2.7, 1.21, 1.95],
      [3.22, 0],
    ],
    skin,
    12,
  )
  for (let i = 0; i < 4; i++) {
    const y = [2.18, 0.64, -0.83, -2.19][i]
    const bend = [0.16, 0.06, -0.02, -0.17][i]
    const tip = [-0.88, -1.18, -0.64, 0.24][i]
    const end = at(-1.69 + 0.06 * i, y - 0.38, tip)
    m.path(
      [
        at(3.05, y - 0.11, 0.2),
        at(3.17, y - 0.09, 1.17),
        at(2.44, y + 0.12, 1.72),
        at(0.6, y + 0.2 + bend, 2.06),
        at(-0.74, y + 0.12 + bend, 1.86),
        at(-1.49, y - 0.05, 1.21),
        at(-1.89, y - 0.24, 0.51),
        end,
      ],
      [0.68, 0.91, 0.85, 0.76, 0.73, 0.71, 0.6, 0.47].map((w) => w * (i === 3 ? 0.83 : 1)),
      skin,
      8,
    )
    m.ball(end, 0.46, skin, undefined, 7)
  }
  const thumb = at(-0.45, 2.9, 2.73)
  m.path(
    [
      at(2.62, 1.12, -1.86),
      at(1.4, 2.26, -2.1),
      at(-0.18, 3.33, -2.13),
      at(-1.51, 3.57, -1.42),
      at(-2.02, 3.49, -0.12),
      at(-1.77, 3.3, 1.43),
      at(-1.2, 3.16, 2.31),
      thumb,
    ],
    [1.41, 1.27, 1.06, 0.96, 0.89, 0.86, 0.76, 0.71],
    skin,
    9,
  )
  m.ball(thumb, 0.71, skin, undefined, 9)
  m.ball(at(-0.55, 2.96, 3.34), [0.49, 0.38, 0.13], 0xffdbc8, undefined, 8)
}

// The thin clear skin transmits the background. Test against the existing
// opaque pass, without replacing the depth of the face, shaft or metal ribs.
type ScreenPoint = { p: V; light: number; alpha: number; reflection: number; facing: number }
export function clearCanopy(
  o: V,
  lens: { project: (p: V) => V; basis: Axes },
  w: number,
  h: number,
  pixels: Uint8ClampedArray,
  depth: Float32Array,
) {
  function vertex({ p, normal }: (typeof dome)[number][number]): ScreenPoint {
    const dot = (v: V) => normal[0] * v[0] + normal[1] * v[1] + normal[2] * v[2]
    const [u, v, n] = lens.basis
    const x = dot(u),
      y = dot(v),
      z = dot(n)
    const edge = (1 - Math.abs(z)) ** 3
    const glare = Math.max(0, -0.53 * x + 0.73 * y + 0.43 * z) ** 28
    return {
      p: lens.project(offset(o, p)),
      light: Math.min(1, 0.12 + 0.27 * edge + 0.6 * glare),
      alpha: (z < 0 ? 0.065 : 0.135) + 0.13 * edge + 0.35 * glare,
      reflection: x - 0.14 * y,
      facing: Math.max(0, 0.73 * y + 0.68 * z) ** 5,
    }
  }
  function panel(a: ScreenPoint, b: ScreenPoint, c: ScreenPoint) {
    const [ax, ay, az] = a.p,
      [bx, by, bz] = b.p,
      [cx, cy, cz] = c.p
    const dx = bx - ax,
      dy = by - ay,
      ex = cx - ax,
      ey = cy - ay
    const det = dx * ey - dy * ex
    if (Math.abs(det) < 1e-5) return
    const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx))),
      x1 = Math.min(w - 1, Math.floor(Math.max(ax, bx, cx)))
    const y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy))),
      y1 = Math.min(h - 1, Math.floor(Math.max(ay, by, cy)))
    if (x1 < x0 || y1 < y0) return
    const du = ey / det,
      dv = -dy / det
    for (let y = y0; y <= y1; y++) {
      let u = ((x0 - ax) * ey - (y - ay) * ex) / det,
        v = ((y - ay) * dx - (x0 - ax) * dy) / det
      for (let x = x0, p = y * w + x0; x <= x1; x++, u += du, v += dv, p++) {
        const t = 1 - u - v
        if (t < 0 || u < 0 || v < 0 || t * az + u * bz + v * cz <= depth[p]) continue
        const k = 4 * p
        // Narrow reflections bend with the canopy and fade toward the rim.
        // Interpolate the normals before taking a highlight so it stays
        // smooth while rotating a low-resolution dome.
        const r = t * a.reflection + u * b.reflection + v * c.reflection
        const band = Math.max(0, 1 - Math.abs(r + 0.465) * 19)
        const glint = Math.max(0, 1 - Math.abs(r + 0.377) * 52)
        const fill = Math.max(0, 1 - Math.abs(r - 0.167) * 34)
        const spec = (band + 0.68 * glint + 0.43 * fill) * (t * a.facing + u * b.facing + v * c.facing)
        const haze = t * a.alpha + u * b.alpha + v * c.alpha
        const alpha = haze + (1 - haze) * spec
        const light = Math.min(1, t * a.light + u * b.light + v * c.light + 1.9 * spec)
        const combined = alpha + ((1 - alpha) * pixels[k + 3]) / 255
        const amount = alpha / combined
        pixels[k] += (124 + 131 * light - pixels[k]) * amount
        pixels[k + 1] += (169 + 86 * light - pixels[k + 1]) * amount
        pixels[k + 2] += (204 + 51 * light - pixels[k + 2]) * amount
        pixels[k + 3] = combined * 255
      }
    }
  }
  let previous = dome[0].map(vertex)
  for (let i = 1; i <= rows; i++) {
    const next = dome[i].map(vertex)
    for (let j = 0; j < around; j++) {
      const k = (j + 1) % around
      panel(previous[j], next[j], next[k])
      if (i > 1) panel(previous[j], previous[k], next[k])
    }
    previous = next
  }
}
