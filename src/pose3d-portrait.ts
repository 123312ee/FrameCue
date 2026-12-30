// Portrait dimensions use centimetres in the rig's head basis. The face,
// makeup and hair remain attached as the viewer orbits or tilts the head.
import { weavePitch, weaveTypes } from './pose3d-clothes-texture.ts'
import type { Recipe } from './engine.ts'
import { coveredCrown, headpiece, headwear } from './pose3d-headwear.ts'
import { add, clamp, cross, dot, local, mix, mul, sub, unit, type Rig, type V } from './pose3d-rig.ts'
import { Sculpt, dim, tau } from './pose3d-mesh.ts'
import { earring } from './rig-accessories.ts'
import { castHair, castLocks } from './rig-hair.ts'
import { expressionPose } from './character-sets.ts'

export const skin = 0xf4c4ae
const gold = 0xe5b46a
const sides = [-1, 1]
const blend = (a: number, b: number, t: number) => {
  const f = clamp(t, 0, 1),
    g = 1 - f
  return (
    ((g * ((a >> 16) & 255) + f * ((b >> 16) & 255)) << 16) |
    ((g * ((a >> 8) & 255) + f * ((b >> 8) & 255)) << 8) |
    ((g * (a & 255) + f * (b & 255)) | 0)
  )
}
const soft = (t: number) => {
  const k = clamp(t, 0, 1)
  return k * k * (3 - 2 * k)
}
const spot = (a: number, b = 0) => 1 / (1 + a * a + b * b) ** 2
const facePaint = (m: Sculpt, c: number) => (m.envelope ? c : c | 0x1000000)
const inkPaint = (m: Sculpt, c: number) => (m.envelope ? c : c | 0x2000000)
const hairPaint = (m: Sculpt, c: number) => (m.envelope ? c : c | 0x3000000)

// Taper from the clavicles to the jaw hinge, allowing the head and chest to
// turn independently. The shadow under the chin travels with the head.
export function neck(m: Sculpt, r: Rig) {
  const { head, collar, body, face } = r
  const top = local(head, face)(0, -4.6, -1.25)
  const foot = local(collar, body)(0, 1.3, -0.44)
  const tangent = unit(sub(top, foot)),
    right = unit(cross(tangent, body[2])),
    z = cross(right, tangent)
  const widths = [5.26, 4.79, 4.1, 3.84, 3.75, 3.89, 4.17, 4.52]
  m.rings(
    widths.length,
    m.envelope ? 12 : 18,
    (i, t) => {
      const u = i / (widths.length - 1),
        c = mix(foot, top, u)
      const w = widths[i]
      return add(
        c,
        add(mul(right, w * Math.sin(t)), mul(z, w * 1.038 * Math.cos(t) - 0.33 * Math.sin(u * Math.PI))),
      )
    },
    (i, t) =>
      m.envelope
        ? 0xf0bda9
        : i < 4
          ? skin
          : facePaint(m, blend(skin, 0xb46758, 0.4 * soft((i - 2) / 4) * (0.68 + 0.32 * Math.cos(t)))),
  )
  // The bodice ends at 52.56 cm in torso space. Blend each side of that
  // boundary towards one continuous surface normal across the clavicles.
  m.soften(skin, (p, n) => {
    const d = sub(p, r.root)
    const y = dot(d, body[1])
    if (y < 48.1 || y > 55.2) return n
    const x = dot(d, body[0]),
      z = dot(d, body[2]) + 0.43
    const radial = add(mul(body[0], x * 0.79), mul(body[2], z))
    const turn = 1.64 * soft((54.69 - y) / 5.31)
    const target = unit(add(unit(radial), mul(body[1], turn)))
    const weight = 1 - soft((Math.abs(y - 51.56) - 0.61) / 3.04)
    return unit(mix(n, target, 0.967 * weight))
  })
}

type Section = [height: number, width: number, front: number, back: number]
// Smooth jaw and under-chin, full cheeks, recessed temples and a domed crown.
const skull: Section[] = [
  [-10.04, 0.02, 5.32, 5.28],
  [-9.83, 1.22, 6.42, 3.58],
  [-9.45, 2.05, 6.98, 2.09],
  [-8.94, 2.85, 7.42, 0.46],
  [-8.27, 3.61, 7.64, -1.35],
  [-7.52, 4.31, 7.78, -3.5],
  [-6.57, 5.04, 7.98, -5.49],
  [-5.54, 5.67, 8.19, -6.74],
  [-4.52, 6.18, 8.32, -7.89],
  [-3.66, 6.65, 8.34, -8.58],
  [-2.61, 6.97, 8.45, -9.06],
  [-1.57, 7.13, 8.49, -9.28],
  [0, 7.2, 8.42, -9.44],
  [1.25, 7.2, 8.46, -9.6],
  [2.52, 7.25, 8.59, -9.65],
  [3.92, 7.4, 8.52, -9.6],
  [5.6, 7.22, 8.17, -9.2],
  [7.45, 6.52, 7.14, -8.4],
  [8.96, 5.48, 5.85, -7.12],
  [10.26, 4.05, 4.39, -5.34],
  [11.12, 2.69, 2.74, -3.23],
  [11.63, 0.03, -0.08, -0.18],
]
const latitudes = [
  -10.04, -9.83, -9.45, -8.94, -8.27, -7.52, -6.57, -5.57, -5.02, -4.52, -3.66, -3.29, -2.98, -2.62,
  -2.26, -1.92, -1.42, -0.86, -0.34, 0.2, 0.75, 1.25, 1.8, 2.52, 3.92, 5.6, 7.45, 8.96, 10.26, 11.12,
  11.63,
]

// Dimensions are independent of the makeup. Built-in and catalog choices
// can use the same basic face family while retaining distinct proportions.
type Traits = [
  length: number,
  width: number,
  jaw: number,
  aperture: number,
  lift: number,
  half: number,
  brow: number,
]
const families: Traits[] = [
  [1, 0.99, 0.972, 0.685, 0.105, 1.655, 0.312],
  [0.99, 1, 0.919, 0.662, 0.189, 1.619, 0.345],
  [1.048, 0.968, 0.969, 0.564, 0.1, 1.704, 0.15],
  [0.995, 1.015, 0.935, 0.658, 0.12, 1.61, 0.33],
  [0.954, 1, 1, 0.71, 0.072, 1.656, 0.291],
  [1, 0.981, 0.956, 0.581, 0.218, 1.688, 0.312],
]
const profiles: Record<string, Traits> = {
  A01: [0.979, 0.974, 0.936, 0.698, 0.097, 1.627, 0.356],
  A02: [0.999, 1.003, 0.873, 0.653, 0.205, 1.682, 0.34],
  A03: [1.033, 0.956, 0.949, 0.598, 0.086, 1.724, 0.107],
  A04: [1.015, 1.018, 0.898, 0.65, 0.138, 1.639, 0.352],
  A05: [0.941, 0.979, 0.97, 0.68, 0.12, 1.64, 0.31],
  A06: [0.995, 0.967, 0.882, 0.668, 0.09, 1.678, 0.445],
  A07: [1.028, 0.969, 0.915, 0.582, 0.23, 1.69, 0.43],
  A08: [1.035, 0.954, 0.943, 0.652, 0.065, 1.635, 0.15],
  A09: [0.991, 0.975, 0.926, 0.642, 0.229, 1.673, 0.293],
  A10: [0.933, 0.992, 1.027, 0.705, 0.105, 1.63, 0.37],
  A11: [1.058, 0.948, 0.93, 0.526, 0.153, 1.741, 0.09],
  A12: [0.986, 0.96, 0.876, 0.635, 0.075, 1.591, 0.246],
}
type Profile = ReturnType<typeof features>
function features(recipe: Recipe) {
  const { face, mood } = recipe.parts
  const code = recipe.custom.face?.code
  const traits = code && Object.hasOwn(profiles, code) ? profiles[code] : families[face]
  const {
    shape = -1,
    eye: style = -1,
    iris = -1,
    brow: eyebrow = -1,
    lips: mouth = -1,
    nose = -1,
    lip = -1,
    detail = -1,
    makeup = -1,
  } = recipe.portrait || {}
  const [length, width, jaw] =
    [
      [1.008, 0.946, 0.948],
      [0.958, 0.998, 0.857],
      [1.061, 0.959, 0.969],
      [0.947, 0.988, 0.995],
      [1.018, 1.018, 0.909],
      [0.987, 0.967, 1.05],
      [1.015, 0.96, 0.86],
      [0.997, 1.016, 0.98],
    ][shape] ?? traits
  const [opening, tilt, half] =
    [
      [0.66, 0.142, 1.674],
      [0.514, 0.08, 1.74],
      [0.744, 0.01, 1.621],
      [0.486, 0.219, 1.778],
      [0.697, -0.083, 1.608],
      [0.63, 0.097, 1.731],
      [0.63, 0.281, 1.684],
      [0.46, 0.067, 1.71],
    ][style] ?? traits.slice(3)
  const curve = [0.059, 0.18, 0.245, 0.316, 0.548, 0.214][eyebrow] ?? traits[6]
  const [bridge, tip, alar] = [
    [1.02, 0.92, 0.96],
    [0.83, 0.826, 0.865],
    [1.22, 1.19, 0.947],
    [0.91, 1.073, 1.073],
    [0.942, 0.934, 0.827],
  ][nose] ?? [1, 1, 1]
  // Facial expressions affect both the upper and lower face. The inner
  // brow drops in concentration while the cheeks rise into a laugh.
  const pose = expressionPose(recipe.styling?.mood)
  const smile =
    (pose?.[0] ?? [0.74, 0.055, 1.32, 0, -0.224][mood]) + (mouth === 2 ? (pose ? 0.07 : 0.183) : 0)
  const aperture = opening * (pose?.[1] ?? [1.094, 1.061, 0.826, 0.962, 0.896][mood])
  const lift = tilt + [0, 0, -0.05, 0.035, 0.092][mood]
  const brow = curve + [0, 0, 0.062, 0.059, -0.075][mood]
  const browRise = pose?.[2] ?? [0, 0.026, 0.143, -0.337, -0.132][mood]
  const browTilt = (pose?.[3] ?? [0, 0, -0.11, 0.43, 0.185][mood]) + (eyebrow === 2 ? 0.29 : 0)
  const lipstick =
    [0xb66b68, 0xdb9377, 0xc76a78, 0xf16e6c, 0x953e35, 0xbf4b6b, 0xaa4737, 0xc82435][lip] ??
    (code === 'A08' || code === 'A12' ? 0xd06973 : 0xc64c57)
  const eye =
    [0x352124, 0x9c5f31, 0x75422c, 0x897040, 0x637466, 0xc68632][iris] ??
    (code === 'A04' ? 0x804830 : code === 'A01' ? 0x32242b : 0x50322d)
  const lips =
    [1.017, 0.959, 0.982, 1.235, 0.74, 1.091][mouth] ??
    (code === 'A12' ? 0.76 : code === 'A05' || face === 4 ? 0.95 : 1)
  const dimple = code === 'A10' && smile > 0.1 ? 0.226 * smile : 0
  const arch =
    [0.1, 0.235, 0.121, 0.177, 0.073, 0.05][mouth] ?? (code === 'A05' || face === 4 ? 0.085 : 0.151)
  return {
    detail,
    makeup,
    bridge,
    tip,
    alar,
    part: pose?.[4] ?? (mood === 2 ? 0.788 : 0),
    bias: pose?.[5] ?? 0,
    lipWidth: pose?.[6] ?? 1,
    browWeight: [0.76, 1.21, 1, 0.721, 0.873, 1.12][eyebrow] ?? 1,
    liner: [0.79, 0.95, 1, 0.88, 0.58, 1.33, 1.01, 1.47][makeup] ?? 1,
    lowerLip: lip === -1 ? 0xe78080 : blend(lipstick, 0xffcfaf, 0.245),
    shimmer: lip === 7 ? 0.51 : lip === 3 || lip === 6 ? 1.21 : 1,
    length,
    width,
    jaw,
    smile,
    aperture,
    lift,
    half: half * 1.034,
    lipstick,
    eye,
    brow,
    browRise,
    browTilt,
    lips,
    arch,
    dimple,
  }
}
function section(y: number, f: Profile): Section {
  let i = 1
  while (i < skull.length - 1 && y > skull[i][0]) i++
  const a = skull[i - 1],
    b = skull[i]
  const u = clamp((y - a[0]) / (b[0] - a[0]), 0, 1)
  const at = (j: number) => a[j] + (b[j] - a[j]) * u
  // Ease from the cheekbone into the jaw without narrowing the eye plane.
  const taper = soft((-y - 1.04) / 5.3)
  const width = at(1) * f.width * (1 + (f.jaw - 1.071) * taper)
  return [y, width, at(2), at(3)]
}

function surface(layer: Section, x: number, k: number, f: Profile) {
  const [y, , front, back] = layer
  let z = back + (front - back) * (0.5 + 0.5 * k)
  if (k <= 0) return z
  const q = Math.abs(x)
  // Bring the cheek plane forward, then carve out the eye orbits.
  z += k * (1 - k * k) * 1.43 * soft((y + 10.1) / 1.75)
  z +=
    0.385 * spot((q - 3.87) / 2.33, (y + 1.94) / 2.08) -
    0.535 * spot((q - 3.1) / 2.26, (y - 0.32) / 1.34)
  z += 0.159 * spot((q - 3.3) / 2.5, (y - 1.97) / 1.02)
  // The bridge, tip, alae and philtrum are part of the skin surface.
  z +=
    1.44 * f.bridge * spot(x / (0.965 * f.alar), (y + 1.93) / 3.48) +
    0.93 * f.tip * spot(x / (1.155 * f.alar), (y + 2.69) / 0.94) -
    0.229 * spot(x / 1.9, (y - 0.46) / 0.79)
  z += 0.53 * spot((q - 0.968 * f.alar) / 0.66, (y + 2.94) / 0.55)
  z += 0.086 * spot((q - 0.34) / 0.23, (y + 3.98) / 0.78) - 0.24 * spot(x / 1.58, (y + 6.34) / 0.55)
  z += 0.26 * spot(x / 2.22, (y + 7.79) / 1.23) + 0.283 * spot(x / 2.11, (y + 5.14) / 1.18)
  return z
}
function rouge(x: number, y: number, f: Profile) {
  const q = Math.abs(x)
  const cheek = spot((q - 4.33) / 2.36, (y + 1.88) / 1.74)
  const lid = spot((q - 3.3) / 2.03, (y - 0.84) / 1.06)
  const low = spot((q - 3.08) / 2.35, (y + 0.46) / 0.63)
  const nostril = spot((q - 0.52) / 0.91, (y + 3.27) / 0.35)
  const nose = spot(q / 1.4, (y + 2.55) / 1.28)
  const blush =
    ((f.makeup === 4 ? 0.117 : f.detail === 4 || f.makeup === 1 ? 0.453 : 0.296) +
      0.052 * Math.max(0, f.smile - 0.75)) *
      cheek +
    0.101 * nose
  const crease =
    (f.makeup === 7 ? 0.81 : f.makeup === 4 ? 0.21 : 0.493) * lid +
    (f.detail === 2 ? 0.37 : 0.23) * low +
    0.433 * nostril +
    0.191 * spot((q - 1.02) / 0.49, (y + 1.14) / 2.1)
  const corner =
    0.28 * spot((q - 2.22) / 0.75, (y + 5 - 0.31 * f.smile) / 0.56) +
    f.dimple * spot((q - 2.97) / 0.4, (y + 4.48) / 0.37)
  const shadow = 0.23 * spot(q / 2, (y + 6.34) / 0.42)
  const sand = blend(0xf7cebc, 0xf6717c, blush)
  const base = blend(
    sand,
    f.makeup === 7 ? 0x4d3543 : f.makeup === 2 ? 0x75412f : f.makeup === 6 ? 0xae633a : 0x853938,
    crease + corner + shadow,
  )
  const highlight =
    0.63 * spot(q / 0.45, (y + 2.52) / 0.37) +
    0.24 * spot(q / 0.54, (y + 1.19) / 2.06) +
    0.29 * spot((q - 3.24) / 1.74, (y + 0.88) / 0.45)
  return blend(
    base,
    0xfff8ef,
    highlight * (f.makeup === 2 ? 0.6 : f.detail === 5 || f.makeup === 3 ? 1.36 : 1),
  )
}

// A disk projected into a curved patch. The upper and lower edges
// have independent contours, so irises can stop precisely at the eyelids.
type Brush = (x: number, u: number) => number
type Patch = (x: number, u: number) => V
function patch(m: Sculpt, n: number, rows: number, v: Patch, paint: Brush) {
  const count = m.envelope ? 2 : rows
  const steps = m.envelope ? 16 : n
  const pairs = Array.from({ length: count }, (_, i) =>
    Array.from({ length: steps }, (_, j) => {
      const a = i / (count - 1),
        t = (tau * j) / steps
      const x = a * Math.sin(t)
      const y = 0.5 + (0.5 * a * Math.cos(t)) / Math.sqrt(Math.max(0.0001, 1 - x * x))
      return [x, y] as const
    }),
  )
  m.rings(
    count,
    steps,
    (i, t) => {
      const [x, u] = pairs[i][Math.round((t / tau) * steps)]
      return v(x, u)
    },
    (i, t) => {
      const [x, u] = pairs[i][Math.round((t / tau) * steps)]
      return paint(x, u)
    },
  )
}

function faceModel(m: Sculpt, r: Rig, recipe: Recipe, tint: number) {
  const f = features(recipe),
    { head, face } = r
  const localAt = local(head, face)
  const at = (x: number, y: number, z: number) =>
    localAt(x, y + (f.length - 1) * Math.min(y, 0) + 0.787 * soft((-y - 4.75) / 5.29), z)
  const paint = (c: number) => facePaint(m, c)
  const ink = (c: number) => inkPaint(m, c)
  const crossSections = latitudes.map((y) => section(y, f))
  const arclength = (t: number) =>
    m.envelope ? (t - (Math.PI * 15) / 16) * 0.47 : t - 0.628 * Math.sin(t)
  m.rings(
    m.envelope ? 25 : crossSections.length,
    m.envelope ? 16 : 42,
    (i, t) => {
      const s = crossSections[i],
        a = arclength(t),
        x = s[1] * Math.sin(a)
      return at(x, s[0], surface(s, x, Math.cos(a), f))
    },
    (i, t) => {
      const [y, w] = crossSections[i]
      if (m.envelope) return y < -8.5 ? 0xe5ad99 : skin
      const a = arclength(t)
      const base = Math.cos(a) > 0 ? rouge(w * Math.sin(a), y, f) : skin
      return paint(blend(base, 0xb37265, 0.32 * soft((-y - 8.5) / 1.5) + 0.22 * soft((y - 3.9) / 2.7)))
    },
  )
  const front = (x: number, y: number, lift: number) => {
    const s = section(y, f)
    return at(x, y, surface(s, x, Math.sqrt(Math.max(0.01, 1 - (x / s[1]) ** 2)), f) + lift)
  }
  const stroke = (
    segments: number,
    fn: (u: number) => V,
    weight: (u: number) => number,
    c: number,
    n = 4,
  ) => {
    const count = m.envelope ? Math.min(6, segments) : Math.max(6, Math.round(0.79 * segments))
    const path = [],
      widths = []
    for (let i = 0; i <= count; i++) {
      path.push(fn(i / count))
      widths.push(weight(i / count))
    }
    m.path(path, widths, ink(c), m.envelope ? 5 : n)
  }
  if (!m.envelope) {
    if (f.detail === 3) m.ball(front(-4.88, -0.63, 0.055), 0.105, ink(0x63382f), face, 6)
    if (f.detail === 0 || f.detail === 1) {
      const pores = f.detail === 1
      for (let i = 0; i < (pores ? 46 : 24); i++) {
        const x = (i % 2 ? 1 : -1) * (3.25 + 2.216 * Math.sin(i * 3.612))
        const y = -1.74 + 0.79 * Math.cos(i * 5.372) - 0.26 * Math.cos(i * 3.1)
        m.ball(
          front(x, y, 0.055),
          pores ? 0.034 : 0.064 + 0.017 * Math.sin(i),
          paint(pores ? 0xe3ab9e : 0xc78268),
          face,
          5,
        )
      }
    }
  }
  const closed = recipe.custom.pose?.view === 'closed' && !recipe.custom.pose.headEdited
  const glance = (r.edits?.face?.gazeX ?? 0) * 0.0115
  const elevation = (r.edits?.face?.gazeY ?? 0) * 0.0163
  const drop = r.downward?.drop ?? Math.max(0, -elevation)
  for (const s of sides) {
    m.ball(at(s * 7, -1, 0.02), [0.94, 2.31, 1.24], paint(0xe9ae9d), face, 8)
    if (!m.envelope) m.ball(at(s * 7.56, -0.95, 0.35), [0.444, 1.58, 0.7], paint(0xcc8c7f), face, 7)
    earring(m, r, recipe.closet?.pieces.earrings, s)
    const center = 3.145 * f.width
    const x = (a: number) => s * (center + a * f.half)
    const axis = (a: number) => 0.199 + (f.lift - 0.73 * drop) * a - 0.008 * a * a
    const span = (a: number) => Math.max(0, 1 - a * a) ** 0.735
    // The upper lid follows a lowered iris more than the lower lid. Ease
    // the outer corners as the gaze drops so the lashes don't flare upward.
    const upper = (a: number) =>
      axis(a) +
      (closed ? -0.214 : f.aperture * (1 - s * f.bias * 0.26) * (1 - 0.17 * a) * (1 - 2 * drop)) *
        span(a)
    const lower = (a: number) => axis(a) - (f.aperture * (0.81 + 0.13 * a) + 0.2 * drop) * span(a)
    const cornea = (a: number, y: number, d: number) => {
      const h = (y - axis(a)) / f.aperture
      return front(x(a), y, 0.078 + 0.166 * Math.max(0, 1 - 0.87 * a * a - 0.57 * h * h) + d)
    }
    if (!closed) {
      patch(
        m,
        20,
        3,
        (a, v) => cornea(a, lower(a) * (1 - v) + upper(a) * v, 0),
        (a, v) => ink(blend(0xfff2e9, 0xa97977, 0.2 * a * a + 0.33 * v ** 4 + 0.5 * drop)),
      )
      const irisX = -0.052 + s * glance,
        irisY = 0.269 - drop + Math.max(0, elevation),
        irisRadius = 0.819 / f.half
      patch(
        m,
        18,
        5,
        (q, v) => {
          const a = irisX + q * irisRadius
          const half = 0.836 * Math.sqrt(Math.max(0, 1 - q * q))
          const low = Math.max(lower(a), irisY - half)
          const high = Math.max(low, Math.min(upper(a), irisY + half))
          return cornea(a, low + (high - low) * v, 0.046)
        },
        (q, v) => {
          if (m.envelope) return 0x382126
          const edge = soft((Math.abs(q) - 0.73) / 0.23)
          const middle = spot(q / 0.53, (v - 0.55 + 0.36 * drop) / 0.32)
          const color = blend(f.eye, 0xc57b47, spot(q / 0.84, (v - 0.225) / 0.265))
          return ink(blend(color, 0x211a21, edge + 0.61 * v + 1.9 * middle))
        },
      )
      const glint = (a: number, y: number, lift: number, size: number, c: number) => {
        // Keep reflections inside the narrowing eye, including narrow lids
        // on a smiling face. They travel with the iris, not the cheek.
        if (drop || elevation || glance) {
          size = Math.min(size, (upper(a) - lower(a)) * 0.21)
          y = clamp(y, lower(a) + size, upper(a) - size)
        }
        m.ball(cornea(a, y, lift), size, ink(c), face, 5)
      }
      glint(
        irisX - 0.135 * s,
        0.496 - 0.9 * drop + Math.max(0, elevation),
        m.envelope ? 0.33 : 0.112,
        m.envelope ? 0.186 : 0.138,
        0xfffcf4,
      )
      if (!m.envelope)
        glint(irisX + 0.163 * s, 0.03 - 0.55 * drop + Math.max(0, elevation), 0.092, 0.072, 0xffe8ce)
      stroke(
        10,
        (u) => {
          const a = 2 * u - 1
          return cornea(a, lower(a), 0.03)
        },
        (u) => 0.044 * Math.sin(u * Math.PI) ** 0.6,
        0xac6562,
      )
      stroke(
        11,
        (u) => {
          const a = 1.92 * u - 0.94
          return front(x(a), upper(a) + 0.128 + 0.153 * span(a), 0.039)
        },
        (u) => 0.034 * Math.sin(Math.PI * u) ** 0.57,
        0xae6257,
      )
    }
    stroke(
      16,
      (u) => {
        const a = 2.21 * u - 1
        if (a <= 1) return cornea(a, upper(a), 0.069)
        return front(x(a), upper(1) + (a - 1) * (1.29 - 2.08 * drop), 0.121)
      },
      (u) => 0.014 + f.liner * 0.123 * Math.sin(Math.PI * u) ** 0.56 * (0.57 + u),
      0x361f26,
    )
    // Follow the actual lid curve. Taper each lash outwards from the
    // outer third, so it does not lift off the eye in a profile view.
    if (!m.envelope)
      for (let i = 0; i < 6; i++) {
        const a = 0.16 + 0.149 * i
        const h = upper(a)
        const length = (f.makeup === 1 ? 0.413 : 0.31) + 0.05 * Math.sin(i * 1.41) + 0.013 * i
        const curl = 0.154 + 0.049 * i
        m.path(
          [
            cornea(a, h, 0.096),
            cornea(a + curl * 0.29, h + length * 0.296, 0.207),
            cornea(a + curl * 0.582, h + length * 0.869, 0.292),
          ],
          [0.049, 0.034, 0.007],
          ink(0x3b2227),
          4,
        )
      }
    const brow = blend(tint, 0x623930, 0.51)
    stroke(
      15,
      (u) => {
        const q = 1.29 + 4.1 * u
        const y =
          1.992 +
          f.browRise +
          s * f.bias * (0.47 + 0.67 * u) +
          f.brow * Math.sin(Math.PI * u * 0.92) +
          (0.13 + f.browTilt) * u +
          drop * (0.68 - 1.9 * u) -
          0.32 * soft((u - 0.69) / 0.31)
        return front(s * q, y, 0.092)
      },
      (u) => 0.014 + f.browWeight * 0.152 * Math.sin(Math.PI * u ** 0.7) ** 0.55 * (1.09 - 0.4 * u),
      brow,
      5,
    )
    stroke(
      6,
      (u) => {
        const q = s * f.alar * (0.305 + 0.81 * u)
        return front(q, -3.237 + 0.064 * Math.sin(Math.PI * u) - 0.038 * u, 0.094)
      },
      (u) => (m.envelope ? 0.081 : 0.057) * Math.sin(Math.PI * u) ** 0.59,
      m.envelope ? 0xb87769 : 0x995852,
    )
  }

  // One continuous cupid's bow and a fuller lower lip meet at the seam.
  const laugh = recipe.parts.mood === 2
  const half = (2.078 + (laugh ? 0.415 : 0.225) * f.smile) * f.lipWidth
  const seam = (a: number) =>
    -5.167 +
    (laugh ? 0.182 : 0.14 * f.part) +
    f.bias * a * 0.78 +
    0.479 * f.smile * a * a +
    0.026 * Math.sin(2.3 * Math.PI * Math.abs(a)) * (1 - a * a)
  const mouth = (a: number) => f.part * (1 - a * a)
  if (f.part > 0)
    patch(
      m,
      24,
      3,
      (a, v) => front(half * a, seam(a) - mouth(a) * v, 0.158),
      (a, v) =>
        ink(
          laugh
            ? blend(0xfff2dd, 0x873234, 0.33 * a * a + v ** 3)
            : blend(0x60212d, 0xac4654, v * v * (1 - a * a)),
        ),
    )
  for (const top of [true, false]) {
    patch(
      m,
      26,
      4,
      (a, v) => {
        const rise = top ? 0.447 + f.arch * spot((Math.abs(a) - 0.308) / 0.311) : -0.695
        const y = seam(a) - (top ? 0 : mouth(a)) + v * rise * f.lips * (1 - a * a)
        return front(
          half * a,
          y,
          0.045 + (0.156 * (1 - v) + 0.173 * Math.sin(Math.PI * v)) * (1 - a * a),
        )
      },
      (a, v) =>
        ink(
          blend(
            top ? f.lipstick : f.lowerLip,
            top ? 0xf58f87 : 0xffbca5,
            f.shimmer *
              (0.56 * v ** 5 + (top ? 0.23 : 0.67) * spot((a + 0.16) / 0.434, (v - 0.44) / 0.223)),
          ),
        ),
    )
  }
  stroke(
    17,
    (u) => front(half * (2 * u - 1), seam(2 * u - 1), 0.048 + 0.193 * (1 - (2 * u - 1) ** 2)),
    (u) => 0.049 * Math.sin(Math.PI * u) ** 0.41,
    0x8e363c,
  )
}

// Short cubic guides describe the silhouette of each lock. They follow the
// head up to the ears and the shoulders at the tips. This keeps long hair
// near the collar even when the sitter turns to look back.
type Lock = [center: V, width: number]
function locks(m: Sculpt, r: Rig, recipe: Recipe, base: number) {
  const { head, face } = r
  const basis = local(head, face)
  const back = local(r.collar, r.body)
  const hair = recipe.parts.hair,
    code = recipe.custom.hair?.code
  const covered = coveredCrown(headpiece(recipe))
  // The flat composition export sorts whole shapes, so tuck the upper
  // locks behind a closed hat's brim in the simplified silhouette.
  const at =
    m.envelope && covered
      ? (x: number, y: number, z: number) => basis(x, Math.min(y, 4.47 - x * 0.051), z)
      : basis
  const cast = castHair(recipe)
  const pixie = cast?.pixie ?? code === 'H07',
    french = code === 'H01' || cast?.id === 14,
    princess = cast?.princess ?? code === 'H11',
    split = cast?.split ?? code === 'H03'
  const half = cast?.half ?? code === 'H02',
    braid = code === 'H06',
    side = code === 'H10'
  const bob = hair === 0 && !pixie
  const loose = bob || hair === 1 || hair === 2 || half
  const wave = cast?.wave ?? hair === 1
  const fringe = recipe.portrait?.bangs
  const bangs = fringe !== undefined ? fringe < 5 : (bob && code !== 'H05') || princess || side
  const paint = (color: number) => hairPaint(m, color)
  const tone = (t: number) => paint(dim(base, t))
  // Mipmaps smooth fine hair as the camera pulls back. Vary repetitions
  // around each lock independently of their length along the strand.
  const fiber = (turns: number, ...args: Parameters<Sculpt['rings']>) => {
    if (m.envelope || !turns) return m.rings(...args)
    m.weave(weaveTypes.hair, turns * weavePitch(weaveTypes.hair), () => m.rings(...args))
  }
  const smooth = (a: number, b: number, c: number, d: number, u: number) =>
    b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)))
  const lock = (knots: Lock[], depth: number, light = 1, fine = false, norm = face[2], wisp = 0) => {
    if (fine && m.envelope) return
    if ((knots.length >= 8 || ((braid || side) && !m.envelope && knots.length >= 6)) && !fine)
      knots = knots.map(([p, w], i) =>
        !i || i === knots.length - 1
          ? [p, w]
          : [mix(p, mix(knots[i - 1][0], knots[i + 1][0]), knots.length < 8 ? 0.138 : 0.29), w],
      )
    const divisions = m.envelope || fine ? 1 : wisp ? 3 : 2
    const rows = (knots.length - 1) * divisions + 1
    const centers: V[] = [],
      widths: number[] = []
    for (let i = 0; i < rows; i++) {
      const j = Math.floor(i / divisions),
        u = i / divisions - j
      const a = knots[j - 1] || knots[0],
        b = knots[j],
        c = knots[j + 1] || b,
        d = knots[j + 2] || c
      const f = (axis: number) => smooth(a[0][axis], b[0][axis], c[0][axis], d[0][axis], u)
      centers.push([f(0), f(1), f(2)])
      widths.push(Math.max(0.013, smooth(a[1], b[1], c[1], d[1], u)))
    }
    const frames = centers.map((center, i) => {
      const axis = unit(sub(centers[i + 1] || center, centers[i - 1] || center))
      const width = unit(cross(axis, norm))
      return local(center, [width, axis, cross(width, axis)])
    })
    const tips = fine ? 4 : wisp ? 6 : 7
    const repeats = fine ? 0 : Math.max(...widths) * 0.86
    const curl = wave ? 0.245 : 0.112
    const twist = rows >= 16 ? 9.11 : 4.67
    fiber(
      repeats,
      rows,
      m.envelope ? 8 : tips,
      (i, t) => {
        const u = i / (rows - 1)
        const a =
          m.envelope || fine
            ? t
            : t + curl * Math.sin(twist * u + depth * 7 + light * 1.37) * Math.sin(Math.PI * u)
        return frames[i](widths[i] * Math.sin(a), 0, widths[i] * depth * Math.cos(a))
      },
      (i, t) => {
        if (m.envelope) return tone(light)
        const u = i / (rows - 1)
        const streak = 0.918 + 0.175 * Math.sin(3 * t + u) + 0.147 * Math.cos(5 * t + u * 2)
        const shine =
          0.434 * spot((u - 0.361 + 0.074 * Math.sin(t + depth * 9)) / 0.079) +
          0.259 * spot((u - 0.715 - 0.057 * Math.cos(3 * t + 2 * depth)) / 0.083)
        return tone(light * (streak + shine) * (1 - 0.08 * soft((u - 0.86) / 0.14)))
      },
    )
    if (wisp && !m.envelope) {
      // A loose strand follows the lock's frame and separates at its tip.
      const start = 5
      const samples = Math.ceil((rows - start) / 2)
      m.rings(
        samples,
        3,
        (i, t) => {
          const j = i * 2 + start,
            u = i / (samples - 1)
          const fade = Math.sin(Math.PI * u)
          const drift = 0.47 * wisp + 0.47 * Math.sin(7.81 * u + wisp + depth * 9)
          const edge = wisp * 0.407 * soft((u - 0.48) / 0.47)
          const radius = 0.089 * fade + 0.023
          const x = drift * widths[j] + edge + radius * Math.sin(t)
          const z =
            widths[j] * depth * (1.03 - 0.34 * drift * drift) + 0.148 * fade + radius * Math.cos(t)
          return frames[j](x, 0, z)
        },
        (i) => tone(1.169 + 0.429 * spot((i / (samples - 1) - 0.61) / 0.168)),
      )
    }
  }
  const part =
    fringe === 3
      ? -2.12
      : fringe === 1 || fringe === 5
        ? 0
        : split || pixie
          ? -2.5
          : code === 'H05'
            ? -1.74
            : french
              ? 0.49
              : wave && code !== 'H08'
                ? -1.34
                : -0.13
  const peak = 12.59 + (wave ? 0.48 : 0)
  const line = (t: number) => {
    const f = Math.cos(t),
      turn = Math.sin(t)
    const high = soft((f - (loose ? 0.24 : 0.27)) / (loose ? 0.62 : 0.54))
    const ear = soft((f + 0.48) / 0.65)
    return (
      -7.15 +
      (loose ? 2.17 : 7.06) * ear +
      (loose ? 10.16 : 5.31) * high +
      (bangs ? 0.79 : 0.15) * high +
      0.225 * Math.sin(6 * t + 0.53) * high +
      0.126 * Math.sin(8 * t + 0.56) +
      0.38 * turn -
      0.39 * spot((turn - part * 0.1) / 0.19)
    )
  }
  // Crown and temples form a single surface. The edge tucks into the
  // forehead instead of leaving holes between individual ribbons.
  fiber(
    10,
    m.envelope ? 9 : 11,
    m.envelope ? 16 : 40,
    (i, t) => {
      const u = i / (m.envelope ? 8 : 10)
      const side = Math.sin(t)
      const a0 = Math.asin(clamp((line(t) - 1.23) / (peak - 1.23), -1, 1))
      const a = a0 * (1 - u) + Math.PI * 0.4999 * u
      const v = Math.cos(a)
      const edge = 0.974 + 0.026 * soft(u / 0.145)
      const sweep = t - 0.044 * (1 - u) * side + 0.032 * Math.sin(u * 5 + t)
      const w = (loose ? 8.58 : 8.26) * (1 + 0.013 * Math.cos(t * 12 + u * 4))
      const x = w * v * Math.sin(sweep)
      const y = 1.23 + (peak - 1.23) * Math.sin(a)
      const z = (10.5 + 0.113 * Math.sin(11 * t + 3 * u)) * v * Math.cos(sweep) - 0.71
      const tuck = loose && !m.envelope ? 0.08 * soft((-Math.cos(t) + 0.05) / 0.47) : 0
      return at(x * (edge - tuck), y, z * (edge - tuck))
    },
    (i, t) => {
      if (m.envelope) return tone(0.91)
      const u = i / 10
      return tone(
        0.893 +
          0.16 * Math.cos(t * 17 + u * 5) +
          0.078 * Math.sin(t * 29 - u * 4) +
          0.33 * spot((u - 0.61 - 0.1 * Math.cos(t)) / 0.095),
      )
    },
  )
  // Back curtain with a rounded undercut on a bob and an uneven hem on
  // longer hair. A curved cross-section follows the back of the skull.
  if (loose) {
    const end = cast?.end ?? (french ? 9.71 : bob ? 10.86 : half ? 30 : princess ? 34 : wave ? 38 : 43)
    const samples = m.envelope ? 8 : bob ? 9 : cast?.family === 4 ? 23 : wave ? 15 : 13
    // Start the back at the crown so fibres flow through the nape to
    // the tips without a visible seam where the two surfaces meet.
    const cap = m.envelope ? 0 : 4
    const join = Math.asin((4.16 - 1.23) / (peak - 1.23))
    const crown = (t: number, a: number) => {
      const f = Math.cos(t),
        radius = Math.cos(a)
      const side = -Math.sin(t)
      const x = 8.62 * side * radius
      const y = 1.23 + (peak - 1.23) * Math.sin(a)
      const z = -0.738 - (f > 0 ? 9.86 : 10.64) * Math.abs(f) * radius
      return at(x, y, z)
    }
    fiber(
      10,
      cap + samples,
      m.envelope ? 16 : 28,
      (i, t) => {
        if (i < cap) return crown(t, join + (Math.PI * 0.4999 - join) * (1 - i / cap))
        const u = (i - cap) / (samples - 1)
        const flow =
          t +
          (m.envelope
            ? 0
            : (wave ? 0.075 : 0.018) *
              Math.sin(u * 12.34 + 0.89 * Math.sin(6 * t)) *
              Math.sin(Math.PI * u))
        const offset = -Math.sin(flow),
          f = Math.cos(flow)
        const curls = cast?.family === 4
        const spread = cast?.ripple
          ? cast.ripple *
            (curls ? 1.68 : 0.86) *
            Math.sin(u * (curls ? 16 + (cast.j % 6) * 2.3 : 15) + Math.sin(t))
          : wave
            ? 0.57 * Math.sin(u * 12 + Math.sin(t))
            : 0.17 * Math.sin(u * 9)
        const edge = soft((u - 0.73) / 0.27),
          w = 8.74 + spread + (bob ? -0.84 * edge : 1.48 * soft((u - 0.16) / 0.45))
        const x =
          offset *
          (w + 0.096 * Math.cos(t * 13 + u * 5) - 0.56 * edge) *
          (0.77 + 0.23 * soft((u * (end + 4.16)) / 5))
        const y =
          4.16 -
          u * (end + 4.16) +
          edge * (bob ? 0.19 : 1.12) * (Math.cos(t * 4) + 0.29 * Math.sin(t * 9 + 1)) +
          (bob || m.envelope
            ? 0
            : soft((u - 0.907) / 0.093) * (0.397 * Math.sin(9 * t + 1.43) + 0.196 * Math.cos(12 * t)))
        const deep = bob ? soft((u - 0.39) / 0.61) : soft(u * 2.8)
        const thickness =
          (2.13 + 0.5 * Math.sin(Math.PI * u)) *
          (1 - 0.93 * edge) *
          (0.08 + 0.92 * soft((u * (end + 4.16)) / 5))
        const bump = 0.18 * Math.cos(t * 15 + u * 5) + spread * (curls ? 0.81 : 0.45)
        const z = -8.34 + 1.26 * deep + offset * offset * 7.76 + (thickness + bump) * f
        let p = at(x, y, z)
        if (!bob) {
          const q = back(x, y + 17, -12.75 + thickness * f + 2 * offset * offset + bump)
          p = mix(p, q, soft((-y + 0.86) / 24.5))
        }
        if (cap && y > -5.71) {
          const a = Math.asin(clamp((y - 1.23) / (peak - 1.23), -1, 1))
          const top = crown(flow, a)
          return mix(top, p, soft((4.16 - y) / 9.87))
        }
        return p
      },
      (i, t) => {
        if (m.envelope) return tone(0.88)
        const u = (i - cap) / (samples - 1),
          d = t * 18 + (wave ? Math.sin(9 * u) : u * 0.5)
        return tone(
          0.875 +
            0.149 * Math.cos(d) +
            0.096 * Math.sin(21 * t - d * 0.1) +
            0.34 * spot((u + 0.072 + 0.036 * Math.sin(4 * t)) / 0.067) +
            0.26 * spot((u - 0.333 - 0.055 * Math.cos(2 * t)) / 0.08) +
            0.23 * spot((u - 0.721 + 0.027 * Math.sin(6 * t)) / 0.109),
        )
      },
    )
  }
  for (const s of sides) {
    const tossed = (split || pixie || code === 'H05') && s > 0
    const wide = wave ? 0.64 : 0
    const guide = (x: number, y: number, z: number, w: number): Lock => [at(s * x, y, z), w]
    const shoulder = (x: number, y: number, z: number, w: number): Lock => {
      if (cast?.end && y < 0) {
        y *= clamp((cast.end - 16.5) / 22, 0.21, 1.41)
        if (cast.family === 4) {
          const frequency = 0.43 + 0.047 * (cast.j % 6)
          const a = y * frequency + s * 0.71
          x += 1.18 * cast.ripple * Math.sin(a)
          z += 0.98 * Math.sin(a * 1.27)
          w *= 1.17
        }
      }
      const tip = z > 0 && !m.envelope ? soft((-y - 4) / 13) : 0
      return [back(s * x + 0.21 * tip * Math.sin(0.43 * y), y + s * 0.289 * tip, z), w]
    }
    const start = part * s + 0.25
    const tip = loose || pixie ? 6.85 : 7.45
    const depth = loose ? 6.24 : 5.33
    // Temple locks break the contour of the cap. Their roots follow the
    // part, the ends either sweep behind the ear or fall across the jaw.
    if (!m.envelope || !covered)
      lock(
        [
          guide(start, 11.89, 3.26, 0.46),
          guide(start * 0.8 + 1.42, 11.1 + wide, 5.04, 1.23),
          guide(start * 0.56 + 3.49, 9.1 + wide, 6.52, 1.62),
          guide(tossed ? 3.9 : 5.32, tossed ? 5.2 : 6.81, tossed ? 7.94 : 6.78, 1.34),
          guide(tip, 3.54, depth, 1.11),
          guide(7.13, 0.36, 4.08, 0.72),
          guide(6.85, -2.89, 3.73, 0.23),
          guide(7.26, -4.88, 3.39, 0.014),
        ],
        0.47,
        1.03,
      )
    if (loose) {
      const tuck = split && s < 0
      lock(
        [
          guide(2.25, 11.48, 1.62, 0.76),
          guide(5.83, 8.31 + wide, 3.93, 1.73),
          guide(7.78 + wide, 4.32, 3.45, 1.91),
          guide(8.18, -0.55, tuck ? -0.18 : 3.02, 2.32),
          guide(7.76, -4.38, tuck ? -0.59 : 3.42, 1.78),
          guide(princess ? 7.09 : 7.32, princess ? -5.7 : -7.2, 3.72, princess ? 1.43 : 1.21),
          guide(
            princess ? 7.08 : 6.67,
            princess ? -5.81 : -9.7,
            princess ? 4.4 : 3.28,
            princess ? 1.4 : 0.94,
          ),
          guide(princess ? 7.08 : 5.22, princess ? -5.98 : -10.9, princess ? 4.5 : 2.65, 0.02),
        ],
        0.78,
        0.935,
      )
      if (!bob && !tuck && !half) {
        const curl = cast?.ripple ?? (code === 'H08' ? 1.42 : wave ? 1 : 0)
        const n = code === 'H04' ? 1.3 : 0
        lock(
          [
            guide(7.88, 3.13, 2.28, 1.14),
            guide(8.46 + curl, -1.4, 2.27, 1.92),
            guide(7.88 - 0.72 * curl, -6.67, 3.4, 1.83),
            guide(7.76 + 1.18 * curl, -10.7, 5.08, 1.67),
            shoulder(8.72 + curl, 2.32, 6.12, 1.86),
            shoulder(9.73 + curl, -2.88, 10.12, 1.87),
            shoulder(9.76 - 1.29 * curl, -8.4, 13.41, 1.82),
            shoulder(10.9 + 1.17 * curl, -14.3 + n, 14.19, 1.06),
            shoulder(10.26 + 3 * n, -18.8 + n, 13.15, 0.56),
            shoulder(9.51 - curl + 4 * n, -21.7 + n, 11.26, 0.024),
          ],
          0.51,
          1.02,
          false,
          face[2],
          s,
        )
        if (wave)
          lock(
            [
              guide(7.29, 5.4, 4.11, 0.08),
              guide(7.39, 1.2, 4.98, 1.09),
              guide(8.18, -4.56, 5.26, 1.12),
              guide(6.94, -9.4, 6.29, 1.24),
              shoulder(7.59, 3.59, 7.68, 1.01),
              shoulder(9.56, -2.24, 11.67, 1.31),
              shoulder(11.21, -7.8, 13.98, 1.06),
              shoulder(9.73, -12.5 + n, 15.12, 0.71),
              shoulder(9.05, -15.42 + n, 14.88, 0.26),
              shoulder(9.94, -17 + n, 14.81, 0.018),
            ],
            0.62,
            1.14,
            false,
            face[2],
            -s,
          )
      }
    }
    if (bob && !m.envelope) {
      lock(
        [
          guide(4.23, 8.64, 7.32, 0.29),
          guide(5.78, 5.14, 7.3, 0.784),
          guide(6.19, 1.735, 6.2, 0.617),
          guide(6.47, -1.67, 5.29, 0.414),
          guide(6.21, -4.57, 5.38, 0.279),
          guide(5.572, -6.512, 5.452, 0.024),
        ],
        0.71,
        1.096,
        false,
        face[2],
        0.116,
      )
    }
    if (bangs) {
      const full = fringe === undefined ? princess : fringe === 4
      const count = full ? 6 : 7
      for (let i = 0; i < count; i++) {
        const q = (i + 0.5) / count
        const x =
          fringe === 1
            ? 1.3 + 4.72 * q
            : fringe === 3
              ? 1.25 * s + 4.6 * q
              : full
                ? 5.77 * q
                : [0.47, 1.13, 1.84, 2.63, 3.53, 4.49, 5.28][i] + 0.16 * s * Math.cos(i * 3.5)
        const y =
          fringe === 4
            ? 3.12 - 0.24 * q
            : fringe === 1
              ? 4.9 - 4.26 * q
              : fringe === 3
                ? 3.15 - 1.31 * s * q
                : full
                  ? 2.21 - 0.09 * q + 0.044 * Math.cos(i * 4)
                  : 2.147 + 0.32 * Math.cos(4 * i + s * 2) - q * q * 0.776
        const w = full
          ? 0.678
          : (fringe === 0 ? 0.269 : fringe === 2 ? 0.503 : french ? 0.356 : 0.424) +
            0.103 * Math.sin(i * 2.37 + s)
        const z = 9.06 - 0.053 * x * x
        lock(
          [
            guide(0.59 * part * s + 0.44 * x, 11.21, 4.8, 0.32),
            guide(0.35 * part * s + 0.59 * x, 8.38, 7.986 - 0.044 * x * x, 0.53),
            guide(0.68 * x + 0.22, 6.19, 9.21 - 0.046 * x * x, full ? 0.76 : 0.54),
            guide(
              0.79 * x + 0.096 + (full ? 0 : 0.197 * s),
              Math.max(4.65, y + 1.27),
              z + 0.57,
              w * 1.17,
            ),
            guide(
              (full ? 0.92 : 0.876) * x + 0.12 + (full ? 0 : 0.28 * s),
              y + 1.03,
              z + 0.46,
              full ? w * 1.1 : w * 0.755,
            ),
            guide(x + (full ? 0 : 0.164 * s), y, z, full ? w * 0.957 : 0.021),
          ],
          0.46,
          0.99 + 0.067 * Math.cos(i * 5 + s),
        )
        if (!full && i % 2 === 1)
          lock(
            [
              guide(0.62 * x + 0.38, 7.34, 8.41 - 0.044 * x * x, 0.051),
              guide(0.77 * x + 0.42, 4.38, z + 0.52, 0.068),
              guide(0.88 * x + 0.32, y + 0.89, z + 0.45, 0.044),
              guide(x + 0.34, y - 0.42, z - 0.17, 0.01),
            ],
            0.72,
            1.18,
            true,
          )
      }
    } else if (!m.envelope || !covered) {
      lock(
        [
          guide(start + 0.32, 9.87, 6.21, 0.65),
          guide(1.72 + start * 0.69, 8.47, 7.69, 1.05),
          guide(3.11 + start * 0.34, 6.51, 8.31, 0.91),
          guide(4.76, 4.54, 7.85, 0.71),
          guide(6.02, 2.04, 6.48, 0.27),
          guide(6.48, -0.81, 5.63, 0.016),
        ],
        0.51,
        1.19,
      )
    }
    if (!bangs && !pixie && fringe !== 6) {
      const drop = code === 'H12' ? 1.49 : wave ? 0.92 : 0
      const sweep = start * 0.67
      lock(
        [
          guide(0.28 + sweep, 8.65, 7.91, 0.075),
          guide(0.96 + sweep, 6.91, 9.02, 0.123),
          guide(1.76 + sweep, 5.9, 9.2, 0.181),
          guide(3.49 + sweep * 0.61, 4.31, 8.61, 0.132),
          guide(5.32 + sweep * 0.25, 3.04 - drop, 7.37, 0.092),
          guide(6.29, 1.02 - drop, 5.92, 0.067),
          guide(6.27, -0.45 - drop, 5.31, 0.012),
        ],
        0.65,
        0.946,
        true,
      )
    }
    if (!loose) {
      lock(
        [
          guide(6.64, 4.56, 5.1, code === 'H12' ? 1.19 : 0.49),
          guide(7.06, 1.67, 4.21, code === 'H12' ? 1.31 : 0.57),
          guide(7.4, -1.33, 3.08, code === 'H12' ? 0.89 : 0.45),
          guide(code === 'H09' ? 6.308 : 6.64, -4.65, 3.87, 0.24),
          guide(6.46, -6.08, 3.52, 0.11),
          guide(code === 'H09' ? 7.82 : 7.12, code === 'H12' ? -10.3 : -7.64, 2.75, 0.016),
        ],
        0.63,
        1.065,
      )
      lock(
        [
          guide(6.9, 3.56, 5.18, 0.08),
          guide(7.56, 0.82, 4.28, 0.097),
          guide(7.34, -2.07, 3.9, 0.084),
          guide(6.73, -3.66, 4.5, 0.019),
        ],
        0.81,
        0.91,
        true,
      )
    } else {
      // Follow the hairline with a few loose, unequal lengths.
      lock(
        [
          guide(6.54, 5.1, 6.34, 0.144),
          guide(7.3, 1.78, 5.39, 0.19),
          guide(6.52, -2.21, 5.22, 0.14),
          guide(6.61, -5.17, 4.86, 0.066),
          guide(7.13, -7.17, 4.02, 0.012),
        ],
        0.78,
        1.12,
        true,
      )
      lock(
        [
          guide(7.65, 6.13, 1.37, 0.517),
          guide(8.53, 1.78, 1.74, 1.364),
          guide(8.96, -3.14, 1.39, 1.43),
          guide(8.19, -6.27, 1.87, 1.1),
          guide(6.74, -9.65, 1.66, 0.84),
          guide(5.87, -10.43, 0.93, 0.1),
        ],
        0.95,
        0.95,
      )
      if (!bob && !half) {
        const rise = code === 'H08' ? 1.4 : wave ? 1 : 0
        lock(
          [
            guide(5.81, 5.63, -2.87, 0.42),
            guide(7.64, 1.63, -3.16, 1.41),
            guide(8.38, -4.48, -3.28, 1.72),
            guide(8.23, -9.78, -3.7, 1.47),
            shoulder(7.66, 1.01, -8.52, 1.87),
            shoulder(8.94, -4.61, -9.92, 2.25),
            shoulder(8.2 - rise, -10.74, -10.97, 2.32),
            shoulder(8.36 + rise, -16.63, -10.75, 1.96),
            shoulder(7.63, -23.84, -11.54, 0.69),
            shoulder(6.37, -25.2, -12.77, 0.013),
          ],
          0.89,
          1.035,
        )
      }
    }
    if (pixie) {
      lock(
        [
          guide(1, 11.14, 4.8, 1.26),
          guide(3.77, 9.48, 6.17, 2.09),
          guide(5.98, 6.5, 6.24, 1.72),
          guide(7.44, 1.2, 3.14, 0.53),
          guide(7.32, -2.1, 3.61, 0.034),
        ],
        0.8,
        0.976,
      )
    }
  }
  if (pixie && (!cast || fringe === 3)) {
    for (let j = 0; j < 3; j++)
      lock(
        [
          [at(-4.2, 9.32, 4.9), 1.35],
          [at(-2 + j * 1.24, 8.66, 7.58), 1.27],
          [at(0.82 + j * 1.18, 5.8 + j * 0.52, 8.63 - j * 0.34), 1.04],
          [at(3.58 + j * 0.98, 3.64 + j * 0.59, 8.14 - j * 0.47), 0.46],
          [at(4.37 + j, 1.06 + j * 0.6, 7.17 - j * 0.29), 0.014],
        ],
        0.62,
        1.06 - 0.057 * j,
      )
  }
  if (code === 'H05') {
    const studs = [at(7.42, 4.67, 5.93), at(8.49, 3.74, 4.82), at(9.29, 2.87, 3.51), at(9.7, 2.13, 2.34)]
    m.path(studs, 0.196, gold)
    for (const p of studs) m.ball(p, 0.416, 0xffe8c3, face, 7)
  }
  if (cast) {
    castLocks(cast, m, r, at, back, lock, tone, covered)
    return
  }
  if (braid || side) {
    // Side ties cross the shoulder along a shared line. The plait uses
    // three offset curves so that each strand really passes over and under.
    const shoulder = (u: number) =>
      back(9.72 + 1.17 * Math.sin(5 * u), 5.76 - 25.76 * u, 4.26 + 10.13 * Math.sin(2.1 * u))
    const tie = at(7.81, -5.53, -4.71)
    lock(
      [
        [at(3.85, -1.78, -6.17), 3.21],
        [tie, 2.98],
        [at(9.82, -9.65, 1.19), 2.45],
        [shoulder(0), 2.1],
        [shoulder(0.26), 1.8],
        [shoulder(0.45), 0.015],
      ],
      1,
      0.981,
    )
    for (let strand = 0; strand < 3; strand++) {
      const n = braid ? 18 : 9
      const points: Lock[] = []
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1)
        const a = (braid ? 16 : 3.72) * u + (strand * tau) / 3
        const k = (0.12 + 0.88 * soft(u / 0.19)) * (1 - 0.52 * soft((u - 0.53) / 0.51))
        const offset = local(shoulder(u), r.body)
        points.push([
          offset(k * 1.63 * Math.sin(a), 0, k * 1.07 * Math.sin(braid ? 2 * a : a + 0.5)),
          (braid ? 1.21 : 1.86) * k,
        ])
      }
      lock(points, 0.96, 0.978 + 0.068 * strand)
    }
    const tip = shoulder(1)
    m.ball(tip, 1.65, braid ? 0xaf7848 : 0x3b2523, r.body, 9)
    lock(
      [
        [tip, 1.12],
        [back(10.04, -23, 11.91), 1.56],
        [back(10.8, -26.32, 10.46), 0.95],
        [back(9.75, -28.64, 9.73), 0.029],
      ],
      1,
      1.18,
    )
  } else if (hair === 3 && !covered) {
    const knot = at(-0.22, 7.41, -8.21)
    lock(
      [
        [at(0, 6, -6.17), 1.83],
        [knot, 2.68],
        [at(0.37, 8.47, -12.89), 3.38],
        [at(-0.57, 5, -16.1), 4.1],
        [at(-1.75, -1.8, -16.98), 4.18],
        [at(-2.97, -9.6, -15.38), 3.42],
        [at(-4.7, -16.64, -14.9), 2.77],
        [at(-4.95, -23, -15.63), 1.33],
        [at(-3.23, -26.18, -16.22), 0.028],
      ],
      1.03,
      1.058,
      false,
      face[0],
    )
    m.ball(knot, 3.1, half ? 0x251e23 : gold, face, 6)
    if (half)
      for (const s of sides) {
        m.ball(at(s * 3.25, 8.03, -10.8), [3.68, 1.56, 1.12], 0x1b171e, face, 8)
        lock(
          [
            [knot, 0.84],
            [at(s * 3.04, 6.54, -11.48), 1.13],
            [at(s * 4.91, 2.2, -12.92), 1],
            [at(s * 3.54, -3.36, -13.45), 0.79],
          ],
          0.11,
          0.46,
        )
      }
  }
  if (hair === 4 || (hair === 5 && !covered)) {
    const high = hair === 4 && !covered,
      center = high ? at(0, 12.48, -3.18) : at(0, -5.91, -9.26)
    const p = local(center, face)
    m.ball(center, 3.43, tone(0.82), face, 11)
    // A twisted coil gives a bun a pinched centre and a swept side.
    const count = m.envelope ? 9 : 12
    fiber(
      6,
      count,
      m.envelope ? 14 : 28,
      (i, t) => {
        const a = (i * tau) / (count - 1)
        const d = 2.87 + 2.61 * Math.cos(a) + 0.26 * Math.sin(5 * t + a) + 0.25 * Math.cos(2 * t)
        const x = d * Math.sin(t),
          y = 4.32 * Math.sin(a) + 0.39 * Math.cos(4 * t + a),
          z = d * Math.cos(t)
        return high ? p(x, y + 0.14 * x + 0.27 * z, z) : p(x, z, -y + 0.19 * x)
      },
      (i, t) =>
        tone(
          m.envelope
            ? 0.99
            : 0.966 + 0.19 * Math.sin(t * 13 + i * 0.69) + 0.089 * Math.cos(t * 6 - i * 0.53),
        ),
    )
  }
}

const swatches: Record<string, number> = {
  H01: 0x392627,
  H02: 0x56342b,
  H04: 0x855037,
  H05: 0x623e2d,
  H06: 0x412725,
  H07: 0x261f28,
  H08: 0x513129,
  H09: 0x24212b,
  H10: 0x764732,
  H12: 0x52342e,
}
const natural = [0x744435, 0x553029, 0x26222d, 0x3c2a2f, 0x835135, 0x29212b]
export function portraitTint(recipe: Recipe) {
  const code = recipe.custom.hair?.code
  return (
    [
      0x201c22, 0x192235, 0x774a31, 0x643627, 0x42251e, 0xc9aa77, 0xb58969, 0x883928, 0x776965, 0x36272b,
      0xd3c7b2, 0xb9868e,
    ][recipe.portrait?.tint ?? -1] ??
    (code && Object.hasOwn(swatches, code) ? swatches[code] : natural[recipe.parts.hair])
  )
}
export function portrait(m: Sculpt, r: Rig, recipe: Recipe) {
  const tint = portraitTint(recipe)
  faceModel(m, r, recipe, tint)
  locks(m, r, recipe, tint)
  headwear(m, r, headpiece(recipe), recipe.closet?.pieces.hat)
}
