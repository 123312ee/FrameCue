import { scallopTrim } from './pose3d-clothes-neckline.ts'
import { wrapBorder } from './pose3d-clothes-quju.ts'
import { weaveTypes } from './pose3d-clothes-texture.ts'
import { type Clothes } from './pose3d-clothes.ts'
import { type Ring, type Sculpt, dim, tau } from './pose3d-mesh.ts'
import {
  X,
  add,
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
  type Leg,
  type Rig,
  type V,
} from './pose3d-rig.ts'
type Station = (f: number, t: number, lift?: number) => V
const round = (q: number, k = 0.86) => Math.sign(q) * Math.abs(q) ** k

function spread(c: Clothes, f: number) {
  const g = clamp(f, 0, 1.9)
  if (c.coat) return Math.min(2.84, g * 2.67)
  if (c.petalHem) return Math.min(7, g * 8.1)
  if (c.line) return Math.max(0, g - 1.01) ** 1.55 * 24
  if (c.fitted) return Math.max(0, g - 0.4) * 1.2
  if (c.full) return Math.min(19.6, g * 15)
  return Math.min(11.5, g * (c.pleats ? 9 : 6))
}
function bias(f: number) {
  const q = clamp((f - 0.17) / 1.7, 0, 1)
  return 1.31 * q - 0.12 * Math.sin(4.3 * q)
}
function fold(c: Clothes, f: number, t: number) {
  if (c.petalHem) return 0
  const amount = clamp((f + 0.24) * 1.1, 0, 1.2)
  const n = c.pleats ? 18 : c.fitted ? 9 : 16
  const strength = c.coat
    ? 0.22
    : c.line
      ? 0.22 + Math.max(0, f - 1) * 1.34
      : c.fitted
        ? 0.15
        : c.pleats
          ? 0.91
          : 0.55
  return strength * amount * (Math.cos(t * n + 0.38 * f) + 0.19 * Math.sin(t * 3 - 2 * f))
}

// Width and depth on their own miss a leg running diagonally through an
// oval skirt. Intersect each tapered leg capsule with the current ring plane
// and move the cloth out only where the leg reaches its supporting tangent.
function legClearance(r: Rig, c: Clothes, up: V) {
  if (r.mode !== 'stand') return
  // A relaxed stance already has ease in both axes. A coat also has to
  // clear the trousers all the way up to the hip seam.
  const inclination = (leg: Leg) => dot(unit(sub(leg.knee, leg.ankle)), up)
  // A fitted hem can still intersect a calf even with a relaxed stance.
  if (!c.coat && !(c.line && c.hem > 1) && r.legs.every((leg) => inclination(leg) > 0.82)) return
  const kick = r.legs.find((leg) => inclination(leg) < 0.35 && leg.ankle[2] < leg.knee[2])
  const drop = kick ? mul(up, -len(sub(kick.knee, kick.ankle))) : undefined
  // Match the exposed start of the thigh mesh in figure(), including
  // the added thickness of a trouser leg. All distances are in cm.
  const start = (c.coat ? Math.min(0.78, c.hem * 0.72) : Math.min(0.71, c.hem * 0.63)) - 0.066
  const girth = r.fit.girth * (c.coat ? 1.09 : 1)
  const segment = (a: V, b: V, shin: boolean) => {
    const d = sub(b, a)
    return { a, d, rise: dot(d, up), inv: 1 / dot(d, d), lo: shin ? 0 : start, shin }
  }
  const parts = r.legs.flatMap((leg) => {
    const thigh = segment(leg.hip, leg.knee, false)
    return leg === kick ? [thigh] : [thigh, segment(leg.knee, leg.ankle, true)]
  })
  function clear(point: V, out: V) {
    let offset = 0
    for (const { a, d, rise, inv, lo, shin } of parts) {
      const s = sub(point, a)
      const u = clamp(dot(s, d) * inv, lo, 1)
      // A taper from the knee to the ankle would cut through the calf.
      const width = shin
        ? Math.max(3.22, 6.79 - 5.69 * Math.abs(u - 0.33))
        : Math.max(4.85, Math.min(9.47 - 1.88 * u, 10.52 - 5.8 * u))
      const radius = width * girth + 0.53
      const height = dot(s, up)
      const span = dot(d, out)
      // The outer tangent lies farther along a slanted limb than the
      // centreline crossing. At its ends use the rounded cap instead.
      const shift = (radius * Math.sign(rise) * span) / (Math.hypot(span, rise) || 1)
      const center = clamp((height + shift) / (rise || 0.001), lo, 1)
      const dy = height - center * rise
      if (Math.abs(dy) > radius) continue
      const pressure = span * center - dot(s, out) + Math.sqrt(radius * radius - dy * dy)
      const ease = 0.89
      if (pressure <= -ease) continue
      const delta = pressure < ease ? (pressure + ease) ** 2 / (4 * ease) : pressure
      offset = Math.max(offset, delta)
    }
    return offset ? add(point, mul(out, offset)) : point
  }
  return { kick, drop, clear }
}

// Start at the same seam as the bodice. Standing, supine and side-lying
// garments hang around the swept pair of legs, widening into the hem.
function hanging(r: Rig, c: Clothes, biasCut: boolean): Station {
  const [a, b] = r.legs
  const up = unit(sub(r.root, mix(a.knee, b.knee)))
  const { kick, drop, clear } = legClearance(r, c, up) ?? {}
  const across = perpendicular(up, r.mode === 'side' ? r.body[0] : X)
  const forward = cross(across, up)
  const at = local(r.root, r.body)
  const waist = r.fit.waist * (c.coat ? 1.16 : 1) + 0.56
  const hips = r.fit.hips + (c.coat ? 1.6 : c.qipao ? -0.72 : 0)
  return (f, t, lift = 0) => {
    const u = round(Math.sin(t)),
      v = round(Math.cos(t))
    // A lifted heel can take a calf almost horizontal. Gather that side
    // above the knee and let the opposite panel keep its full length.
    if (kick && f > 0.53) {
      const side = kick === a ? -1 : 1
      const q = clamp((u * side - v + 0.58) / 0.88, 0, 1)
      const gathered = 0.53 + (f - 0.53) / (1 + 3.3 * (f - 0.53))
      f += (gathered - f) * q * q * (3 - 2 * q)
    }
    if (f < 0) {
      const s = clamp(1 + f / 0.36, 0, 1)
      const w = waist + (hips + 1.7 - waist) * Math.sin(1.57 * s) ** (c.qipao ? 1.21 : 1)
      const seam = at((w + lift) * u, 16 * (1 - s), (8.87 + 2.31 * s + lift) * v - 0.87 * s)
      if (!clear || !c.coat || f <= -0.35) return seam
      return clear(seam, unit(add(mul(across, u / w), mul(forward, v / (8.87 + 2.31 * s)))))
    }
    const pose = (k: typeof a) => {
      if (f < 1) return mix(k.hip, k.knee, f)
      if (k === kick && drop) return add(k.knee, mul(drop, f - 1))
      return mix(k.knee, k.ankle, f - 1)
    }
    const l = pose(a),
      h = pose(b)
    const compress =
      r.mode === 'mat' ||
      r.mode === 'squat' ||
      r.mode === 'side' ||
      r.mode === 'prone' ||
      r.mode === 'supine'
    const extra = spread(c, f) * (compress ? 0.31 : r.mode === 'kneel' ? 0.55 : 1)
    let drape = fold(c, f, t) + (c.qipao ? 0.21 * Math.sin(t * 6.75 - f * 1.47) * Math.min(1, f * 3) : 0)
    // A biased cut flutes from narrow folds at the knee into broad waves
    // at the fishtail. Keep them shallow beneath any hip embroidery.
    if (biasCut) {
      const q = clamp((f - 0.19) / 1.68, 0, 1)
      const phase = t + bias(f)
      const a = phase + 0.046 * Math.sin(3 * phase + 0.7 * f)
      drape =
        (0.084 + q * (0.43 + 1.23 * q)) *
        (Math.cos(8 * a) + 0.17 * Math.cos(11 * a - f) - 0.09 * Math.sin(16 * a))
    }
    const span = sub(h, l)
    const legSpace = Math.max(6.23, 9.23 - f * 3.3) * r.fit.girth
    // Use both projected components of the knee separation; crossed legs
    // must not make a skirt narrower than a hip or fold back through itself.
    const halfWidth = Math.max(
      hips + 1.65 + extra - (c.fitted ? Math.min(f, 1) * 3.04 : 0),
      Math.abs(dot(span, across)) * 0.5 + legSpace + 2.14,
    )
    const halfDepth = Math.max(
      11.37 + extra * 0.68 + (c.coat ? 1.12 : 0),
      Math.abs(dot(span, forward)) * 0.5 + legSpace + 2.04,
    )
    let point = add(
      mix(l, h),
      add(
        mul(across, u * (halfWidth + drape + lift)),
        mul(forward, v * (halfDepth + drape + lift) - 0.71),
      ),
    )
    const ease = c.qipao ? 0.43 : 0.24
    if (f < ease) {
      const seam = at(u * (hips + 1.7), 0, v * 11.18 - 0.87)
      const base = add(
        mix(a.hip, b.hip),
        add(mul(across, u * (hips + 1.7)), mul(forward, v * 11.37 - 0.71)),
      )
      const shift = sub(seam, base)
      const q = f / ease
      const w = 1 - (c.qipao ? q * q * (3 - 2 * q) : q)
      for (let i = 0; i < 3; i++) point[i] += shift[i] * w
    }
    // The underside draws back towards the seat as the knees flex.
    if (r.mode === 'squat' || r.plan?.base === 'both-up' || r.plan?.base === 'sit')
      point[2] -= Math.max(0, -v) * f * 10.4
    if (clear) point = clear(point, unit(add(mul(across, u / halfWidth), mul(forward, v / halfDepth))))
    // A knee-level flare cannot go through the floor.
    if (r.mode !== 'seat') point[1] = Math.max(r.seat + 0.42, point[1])
    return point
  }
}

function parallelLap(r: Rig, c: Clothes) {
  if (r.mode !== 'seat' || !c.skirted || c.hem >= 1) return false
  const [a, b] = r.legs
  return Math.abs(a.knee[1] - b.knee[1]) < 1 && Math.abs(a.knee[0] + b.knee[0]) < 1
}

// One foot is on a support, or lifted for a shoe adjustment. Only bridge
// separated knees. Crossed legs need the ordinary seated return instead.
function raisedLap(r: Rig, c: Clothes) {
  if (r.mode !== 'seat' || !c.skirted) return false
  const [a, b] = r.legs
  const rise = a.knee[1] - b.knee[1]
  return (
    b.knee[0] - a.knee[0] > 12 && Math.abs(rise) > 12 && Math.sign(rise) * (a.ankle[1] - b.ankle[1]) > 10
  )
}

// A seated thigh rests on top of the cloth. Compress the contact side of
// the oval, preserving the top of the thigh, its width and the knee joint.
// The signed axis follows the same hinge orientation as Sculpt.chain.
export function seatedThigh(r: Rig, c: Clothes, leg: Leg, front: V, profile: Ring[]): Ring[] {
  if (!parallelLap(r, c) && !raisedLap(r, c)) return profile
  const { hip, knee, ankle } = leg
  const axis = unit(sub(knee, hip))
  const across = unit(cross(axis, unit(sub(ankle, knee))))
  const depth = cross(across, axis)
  const vertical = dot(depth, front) < 0 ? -depth[1] : depth[1]
  if (Math.abs(vertical) < 0.75) return profile
  return profile.map((row) => {
    const [f, width, d = width] = row
    const p = mix(hip, knee, f)
    const bottom = p[1] - Math.hypot(across[1] * width, vertical * d)
    // Allow a centimetre for the cloth and binding. Ease the oval back
    // to its resting shape as the thigh extends beyond the cushion.
    const contact = clamp((30 - p[2]) / 6, 0, 1)
    const pressure = clamp((r.seat + 1 - bottom) / (2 * Math.abs(vertical)), 0, d * 0.3) * contact
    return pressure ? [f, width, d - pressure, Math.sign(vertical) * pressure] : row
  })
}

// A forearm laid over a raised shin presses a shallow trough into the cloth.
// Work on the garment only. Smooth the approach and release of contact so
// the elbow and cuff share one continuous fold, including under mirroring.
function lapPress(r: Rig, c: Clothes, draft: boolean) {
  const positive = (x: number, r: number) => (x < -r ? 0 : x > r ? x : (x + r) ** 2 / (4 * r))
  const hi = (a: number, b: number, r: number) => (r < 0.01 ? Math.max(a, b) : a + positive(b - a, r))
  const lo = (a: number, b: number, r: number) => (r < 0.01 ? Math.min(a, b) : a - positive(a - b, r))
  const segments = r.arms.map((arm, i) => {
    const { shoulder, elbow, wrist } = arm,
      knee = r.legs[i].knee
    // The hand reaching around a heel presses in from the side. The other
    // forearm can cross the midline in front of both knees.
    const wrap = elbow[2] < knee[2] + 3 && (elbow[0] - knee[0]) * arm.side > 1
    const crossed = arm.side * wrist[0] < 0 && elbow[2] < knee[2] + 8
    const out: V = wrap
      ? unit([arm.side, 0, -0.78])
      : crossed
        ? unit([0.17 * arm.side, 0, 1])
        : [0, 0, 1]
    // For each limb project onto the plane normal to the pressure direction.
    // h is signed depth, sq - h² the perpendicular distance squared.
    const segment = (o: V, p: V) => {
      const line = sub(p, o)
      const axis = sub(line, mul(out, dot(out, line)))
      const inverse = 1 / Math.max(1, dot(axis, axis))
      return (v: V) => {
        const d = sub(v, o)
        const u = clamp(dot(d, axis) * inverse, 0, 1)
        const q = sub(d, mul(line, u))
        return { u, h: dot(q, out), sq: dot(q, q) }
      }
    }
    const cuff = crossed && !draft ? 5.71 : 4.9
    const ease = r.fit.girth * (c.sleeve === 'long' ? 1.12 : 1)
    const arms = [segment(shoulder, elbow), segment(elbow, wrist)]
    const guards = r.legs.flatMap((leg) => [segment(leg.hip, leg.knee), segment(leg.knee, leg.ankle)])
    return (v: V) => {
      let move = 0
      for (let j = draft ? 1 : 0; j < arms.length; j++) {
        const { u, h, sq } = arms[j](v)
        if (sq >= 27 * 27) continue
        const radius = ease * (j === 0 ? 4.6 : cuff - 1.1 * u) + (c.petalHem ? 1.55 : 0.7)
        const delta =
          (c.petalHem ? 0.47 : 0.63) * h + radius - (sq - h * h) / ((c.petalHem ? 9 : 6) * radius)
        if (delta <= -4) continue
        const pressure = positive(delta, 4) * clamp((27 - Math.sqrt(sq)) / 11, 0, 1)
        move = hi(move, pressure, Math.min(3, move, pressure))
      }
      // The 12-column drag preview needs room for chords to clear the shin.
      move *= draft ? 0.47 : wrap ? 0.9 : 0.96
      if (!move) return v
      // The same projection against tapered thigh and shin capsules bounds
      // how far the cloth can yield without entering either leg.
      for (let j = 0; j < guards.length; j++) {
        const { u, h, sq } = guards[j](v)
        if (sq > 30 * 30) continue
        const radius =
          r.fit.legGirth *
            (j % 2 === 0 ? Math.max(5.3, 10 - 5 * u) : Math.max(3.6, 6.65 - 5.4 * Math.abs(u - 0.33))) +
          0.65
        const base = h - radius + (sq - h * h) / (2 * radius)
        move = lo(move, (crossed ? 1 : 0.83) * hi(-h, positive(base, 3), 3), Math.min(7, move * 1.3))
      }
      return move > 0 ? sub(v, mul(out, Math.min(move, 14))) : v
    }
  })
  return (p: V, f: number) => {
    // Keep the waistband on its original seam.
    if (f <= -0.359) return p
    const v = segments[1](segments[0](p))
    return v === p || f >= 0 ? v : mix(p, v, 1 + f / 0.36)
  }
}

// A scalloped cut contains thin triangles. Relax only faces losing their
// orientation or stretching too far. The signed projected double area and
// the true double area provide the lower and upper limits, respectively.
function pressuredPanel(
  surface: Station,
  press: (p: V, f: number) => V,
  height: (row: number) => number,
  rows: number,
  n: number,
) {
  const base = Array.from({ length: rows * n }, (_, k) =>
    surface(height(Math.floor(k / n)), ((k % n) * tau) / n),
  )
  const moved = base.map((v, k) => press(v, height(Math.floor(k / n))))
  const relax = (a: number, b: number, c: number) => {
    if (base[a] === moved[a] && base[b] === moved[b] && base[c] === moved[c]) return
    const normal = cross(sub(base[b], base[a]), sub(base[c], base[a]))
    const area = len(normal)
    if (area < 1e-7) return
    let ref = mul(normal, 1 / area)
    const u = sub(moved[b], moved[a]),
      v = sub(moved[c], moved[a])
    const projected = cross(u, v)
    let gap = 0.49 * area - dot(projected, ref)
    if (gap <= 0) {
      const size = len(projected)
      gap = 1.91 * area - size
      if (gap >= 0) return
      ref = mul(projected, 1 / size)
    }
    // Distribute the minimum correction along the three area gradients.
    const ga = cross(sub(u, v), ref),
      gb = cross(v, ref),
      gc = cross(ref, u)
    const factor = gap / (dot(ga, ga) + dot(gb, gb) + dot(gc, gc) + 1e-8)
    moved[a] = add(moved[a], mul(ga, factor))
    moved[b] = add(moved[b], mul(gb, factor))
    moved[c] = add(moved[c], mul(gc, factor))
  }
  // Match the two triangles emitted per quad by Sculpt.rings.
  for (let pass = 0; pass < 3; pass++)
    for (let i = 0; i < rows - 1; i++)
      for (let j = 0; j < n; j++) {
        const a = i * n + j,
          b = i * n + ((j + 1) % n)
        relax(a, b, a + n)
        relax(b, b + n, a + n)
      }
  return (i: number, t: number) => moved[n * i + (Math.round((t * n) / tau) % n)]
}

// Sitting needs a distinct quarter bend at the waist. The crown follows
// whichever knee is higher. Side panels hang under gravity, the back panel
// rests on the seat and a long hem turns down around both shins.
function seated(r: Rig, c: Clothes): Station {
  const [a, b] = r.legs
  const at = local(r.root, r.body)
  const { hips, girth } = r.fit
  const waist = r.fit.waist * (c.coat ? 1.16 : 1)
  const rootY = r.root[1]
  const crown = Math.max(a.knee[1], b.knee[1])
  const base = Math.min(a.knee[1], b.knee[1])
  const end = mix(a.knee, b.knee)
  const sloped = raisedLap(r, c)
  const lapDepth = sloped ? 12.4 : 17.2
  const kneeLength = parallelLap(r, c) && c.hem >= 0.95
  const rise = clamp(crown - rootY, -7, 22)
  const length = Math.max(24, end[2])
  const centerX = end[0]

  const high = a.knee[1] > b.knee[1] ? a : b
  const lowY = Math.min(a.ankle[1], b.ankle[1])
  const highY = Math.max(a.ankle[1], b.ankle[1])
  const focus = (base + crown) * 0.5
  const fallLength = focus - lowY - (highY - lowY) * 0.23
  // A long seated skirt catches above the raised instep. Lift only the
  // panel over that shoe and taper the displacement back to the knee.
  const raised = a.ankle[1] > b.ankle[1] ? a : b
  const instep = raised.ankle[0] + 7 * raised.shoe[2][0]
  const drop = (c.hem - 1) * fallLength
  const lift =
    drop > 0 && highY - lowY > 4 ? clamp(highY + 2.65 - (focus - 3.39 - drop), 0, drop * 0.62) : 0
  return (f, t) => {
    const x = round(Math.sin(t)),
      z = round(Math.cos(t))
    const top = Math.max(0, z),
      under = Math.max(0, -z)
    const edge = x * x
    if (f < 0) {
      const s = clamp((f + 0.36) / 0.36, 0, 1)
      const start = at(x * (waist + 0.58), 16, z * 8.88)
      const low: V = [
        x * (hips + 2.03),
        rootY + 10.37 * top - 9.17 * under + 1.18 * edge,
        lapDepth * top - 9.6 * under,
      ]
      const o = mix(start, low, s)
      const arc = Math.sin(Math.PI * s)
      o[0] += x * arc * 2.32
      o[1] += arc * (1.16 * top - 1.46 * under)
      o[2] -= arc * (3.8 * under + 1.11 * top)
      return o
    }
    const h = clamp(f, 0, 1)
    const extension = Math.max(0, f - 1)
    const flare = c.full ? 1 : c.pleats ? 0.75 : c.fitted ? 0.18 : 0.51
    const drape = fold(c, f, t)
    const turn = clamp((h - 0.78) / 0.22, 0, 1)
    const sideDrop = sloped ? 0 : (3.1 + 10.88 * flare) * h ** 1.3
    const gap = Math.abs(b.knee[0] - a.knee[0])
    const span = (1 - h) * (b.hip[0] - a.hip[0]) + h * gap
    let w = Math.max(hips + 2.02 + h * flare * 7.55, h * gap * 0.5 + 10.4 * girth) + drape
    if (sloped) w = Math.max(w, span * 0.5 + 10.2 * girth + drape * 0.45)
    const mid = centerX * h * (sloped ? 1 : 0.79)
    const a1 = h * length + (1 - h) * (lapDepth * top - 9.6 * under)
    const peak = 10.37 + rise * h - 4.39 * h * h
    const dip = -9.17 + clamp(base - rootY, -13, 0) * h * 0.78 - h * 0.83
    const sag = clamp(Math.abs(mid + w * x - high.knee[0] * h) - 3, 0, 15) / 15
    const fall = Math.min(8, crown - base) * sag * sag * h * top
    const y = rootY + peak * top + dip * under + edge * (1.18 - sideDrop) + drape * z * 0.83 - fall
    const p: V = [mid + w * x, y, a1 + h * (2.1 * top - 6.4 * under) + drape * 0.32]
    // Carry the bend across the actual thighs. The raised side has to
    // crest its knee while the lower side is already turning under it.
    const side = sloped ? clamp(0.5 + (x * w) / Math.max(1, 0.78 * span), 0, 1) : 0.5
    const tilt = (b.knee[1] - a.knee[1]) * (side - 0.5)
    if (sloped) {
      const reach = clamp((p[2] - h * length) / length, -0.17, 0.43) * clamp(h * 13, 0, 1)
      const lap = 10.37 * top - 9.17 * under + 1.18 * edge
      const cap = 12 * round(z, 0.63) + drape * z * 0.45
      p[1] = rootY + (h + reach) * (focus + tilt - rootY) + (1 - h) * lap + h * cap
      p[2] += h * (side - 0.5) * (b.knee[2] - a.knee[2])
    }
    if (turn) {
      // A hanging panel cuts the tilted shins at equal *height*, not at an
      // equal fraction of each bone. This matters when knees are crossed.
      const y2 = sloped
        ? focus + tilt - 12 - extension * Math.max(0, fallLength - 9)
        : focus - 3.39 - extension * fallLength
      const atHeight = (leg: typeof a) =>
        mix(
          leg.knee,
          leg.ankle,
          clamp((leg.knee[1] - y2) / Math.max(8, leg.knee[1] - leg.ankle[1]), 0, 1),
        )
      const ca = atHeight(a),
        cb = atHeight(b)
      const spreadX = Math.abs(ca[0] - cb[0]) * 0.5
      const width = sloped
        ? spreadX + 9.5 + extension * 3 + 3 * clamp(1 - 3 * extension, 0, 1)
        : Math.max(w + extension * (c.line ? 16 : 3.2), spreadX + 9.2)
      const mx = (ca[0] + cb[0]) * 0.5
      const d = Math.max(11.24 + flare * (3 + extension * 5), Math.abs(ca[2] - cb[2]) * 0.5 + 9.5)
      let front = (ca[2] + cb[2]) * 0.5 + (d + drape) * z
      if (sloped) {
        const ease = Math.max(0, -tilt) * 0.51 * clamp(1 - 2.5 * extension, 0, 1)
        const depth = 9.5 + 0.35 * drape + 0.5 * extension + ease
        front = ca[2] + side * (cb[2] - ca[2]) + depth * round(z, 0.56)
      }
      const circle = Math.sin(1.57 * turn)
      const down = 1 - Math.cos(1.57 * turn)
      p[0] += (mx + width * x - p[0]) * circle
      p[1] += (y2 - sideDrop * 0.32 * edge - p[1]) * (top > 0 ? down : circle)
      p[2] += (front - p[2]) * circle
      // The back of a knee-length panel turns down clear of both thighs.
      if (kneeLength) p[1] -= 3.9 * under * turn
      if (lift && extension > 0) {
        const q = extension / (c.hem - 1)
        const distance = (p[0] - instep) / 15.5
        p[1] += lift * (0.55 + 0.45 * top) * Math.exp(-0.5 * distance * distance) * q * q * (2 - q)
      }
    }
    if (p[2] < 17) p[1] = Math.max(r.seat + 0.2, p[1])
    else if (p[2] < 25) p[1] = Math.max(r.seat + 0.2 - (p[2] - 17) * 1.8, p[1])
    p[1] = Math.max(0.23, p[1])
    return p
  }
}
// At acute knee bends the hem gathers above the joint. Continuing along
// the return path of the shin would turn the fabric back through itself.
export function skirtExtent(r: Rig, c: Clothes) {
  if (r.mode === 'seat') return c.hem < 1 ? Math.min(0.97, c.hem + 0.02) : c.hem
  if (r.mode === 'squat') return Math.min(0.686, c.hem)
  if (
    r.mode === 'kneel' ||
    r.mode === 'tall' ||
    r.plan?.base === 'brace' ||
    (r.mode === 'mat' && r.plan?.base !== 'extend' && r.plan?.base !== 'high-legs')
  )
    return Math.min(0.814, c.hem)
  return c.hem
}

// Six arcs on each face of the flat pattern. The angle remap keeps the
// two outside petals legible where the front rolls around the hip.
const petals = 12
function scalloped(r: Rig, raw: Station, end: number): Station {
  const seat = r.mode === 'seat'
  const ease = (v: number) => {
    const x = clamp(v, 0, 1)
    return x * x * (3 - 2 * x)
  }
  return (f, t) => {
    const angle = t - 0.236 * Math.sin(2 * t) + 0.012 * Math.sin(4 * t)
    const phase = (t * petals) / tau
    const u = 2 * (phase - Math.floor(phase)) - 1
    // A shallow elliptical cap with a cusp at each cut.
    const lobe = (Math.sqrt(1 - (1 - 0.36 ** 2) * u * u) - 0.36) / 0.64
    const edge = ease((f / end - 0.54) / 0.46)
    const h = f + edge * (seat ? 0.107 : 0.092) * (lobe - 0.51)
    const here = raw(h, angle)
    const outward = unit(sub(here, raw(h, angle + Math.PI)))
    // Ease the turn between the tilted bodice and the leg axis. Do not
    // average across a seated knee or move the waistband away from its seam.
    const d = seat ? 0 : clamp(Math.min(h + 0.36, 0.6 - h), 0, 0.22)
    const cloth = d ? mix(here, mix(raw(h - d, angle), raw(h + d, angle)), 0.46) : here
    const pleat = -0.435 * Math.cos(t * petals) + 0.26 * Math.cos(6 * t)
    const flare = ease((f + 0.32) / 0.56)
    const lift = ease((f + 0.24) / (end + 0.24)) * pleat
    const point = add(cloth, mul(outward, (seat ? 0.89 : 1.07) * flare + lift))
    if (seat) {
      point[1] += (0.79 * flare - edge * 1.53 * (lobe - 0.53)) * Math.max(0, Math.cos(angle))
      // Hold a short return above the seat until the entire fold clears
      // its front edge. A triangle can span both sides of the corner.
      const clearance = r.seat + 0.62 - Math.max(0, point[2] - 19.8) * 1.07
      point[1] = Math.max(point[1], clearance)
    }
    point[1] = Math.max(point[1], 0.24)
    return point
  }
}

// Reuse the neckline's stitch spacing and relief, inverted along the hem.
// Anchor the lace to the actual last two polygon rings, even on a seated
// bias or a separate fabric overlay. The lining and hem stay continuous.
function matchingTrim(m: Sculpt, n: number, edge: (i: number, t: number) => V, color: number) {
  const rim = Array.from({ length: n }, (_, j) => edge(0, (tau * j) / n))
  const frame = rim.map((p, j) => {
    const tangent = sub(rim[(j + 1) % n], rim[(j + n - 1) % n])
    const up = unit(sub(edge(1, (tau * j) / n), p))
    return { up, out: unit(cross(tangent, up)) }
  })
  scallopTrim(
    m,
    (height, t, lift = 0.3) => {
      const j = (1 - t / tau) * n,
        i = Math.floor(j)
      const at = (k: number) =>
        add(rim[k], add(mul(frame[k].up, -height), mul(frame[k].out, lift * 0.64)))
      return mix(at(i % n), at((i + 1) % n), j - i)
    },
    () => 0,
    color,
  )
}

export function skirt(m: Sculpt, r: Rig, look: Clothes) {
  const c = look.coat
    ? {
        ...look,
        lower: look.top,
        hem: look.coatDrop,
        line: false,
        fitted: false,
        full: false,
        pleats: false,
        stripes: false,
        skirtTexture: look.upperTexture,
      }
    : look
  const isSeat = r.mode === 'seat'
  const end = skirtExtent(r, c)
  const satin = !m.envelope && r.mode === 'stand' && c.skirtTexture === weaveTypes.silk
  const biasCut = satin && c.line
  const creases = satin && c.qipao && end > 1.1
  const raw = isSeat ? seated(r, c) : hanging(r, c, biasCut)
  // A straight tailored skirt spans knee bends softly. Average neighbouring
  // sections over the hip and knee, retaining the exact waist and hem.
  const surface: Station = c.petalHem
    ? scalloped(r, raw, end)
    : (c.qipao || c.full) && r.mode === 'stand'
      ? (f, t, lift) => {
          const h = Math.max(0, Math.min(0.127, c.hem - f, f + 0.36))
          return mix(raw(f, t, lift), mix(raw(f - h, t, lift), raw(f + h, t, lift)), 0.57)
        }
      : raw
  const press = raisedLap(r, c) ? lapPress(r, c, m.envelope) : undefined
  const station: Station = press ? (f, t, lift) => press(surface(f, t, lift), f) : surface
  const n = c.petalHem
    ? petals * (m.envelope ? 4 : 12)
    : m.envelope
      ? 16
      : c.pleats
        ? 72
        : (c.qipao && !creases) || biasCut
          ? 56
          : 48
  // Spend extra rings only on the two areas compressed at hip and knee.
  // Each ring follows the arc of a wrinkle, so it remains smooth in profile.
  const steps = [
    0, 0.048, 0.082, 0.109, 0.142, 0.174, 0.207, 0.239, 0.281, 0.347, 0.43, 0.53, 0.62, 0.7, 0.754,
    0.799, 0.836, 0.878, 0.924, 0.973, 1.05,
  ]
  // A six-ring preview otherwise chords straight through the higher knee.
  const extra = press
    ? Math.ceil(5 + 14 * end)
    : m.envelope
      ? 6
      : creases
        ? Math.ceil((end - 1.05) * 9)
        : Math.ceil(6 + 8 * end)
  const loops = extra + (creases ? steps.length - 1 : 0)
  const height = (i: number) => {
    if (i >= loops) return -(i - loops) * 0.06
    if (!creases) return end * (1 - i / loops)
    return i < extra ? end - ((end - 1.05) * i) / extra : steps[loops - i]
  }
  const draped = (f: number, t: number) => {
    // Align the mesh columns with the flutes of the bias-cut skirt.
    if (biasCut) return station(f, t - bias(f))
    if (!creases || f <= 0 || f >= 1.05) return station(f, t)
    const x = Math.sin(t),
      z = Math.cos(t),
      front = Math.max(0, z)
    if (!front) return station(f, t)
    const hip = clamp(Math.min(f / 0.17, (0.48 - f) / 0.22), 0, 1)
    const knee = clamp(Math.min((f - 0.46) / 0.26, (1.05 - f) / 0.22), 0, 1)
    const sag = hip * (-0.22 * x * x + 0.052 * x + 0.039) + knee * (-0.264 * x * x - 0.017 * x + 0.089)
    const wave = (p: number, w: number) => Math.exp(-(((f - p) / w) ** 2))
    const pinch = 0.49 * wave(0.143, 0.034) - 0.37 * wave(0.2, 0.035) + 0.16 * wave(0.248, 0.053)
    const roll = -0.15 * wave(0.79, 0.046) + 0.39 * wave(0.85, 0.045) - 0.23 * wave(0.917, 0.047)
    const ridge = front * ((0.87 - 0.41 * x) * pinch + (0.83 + 0.49 * x) * roll)
    return station(f + sag * Math.sqrt(front), t, ridge)
  }
  const fittedPanel =
    press && !m.envelope ? pressuredPanel(surface, press, height, loops + 7, n) : undefined
  m.weave(c.skirtTexture, c.full ? 130 : 105, () =>
    m.rings(loops + 7, n, fittedPanel ?? ((i, t) => draped(height(i), t)), (i) =>
      i === 0 && !c.petalHem ? dim(c.lower, 0.82) : c.lower,
    ),
  )
  if (m.envelope) return
  if (!isSeat && c.skirted && end <= 1) {
    // A recessed matching lining follows the same seam, independently of
    // the camera. Open skirt angles always have an opaque interior.
    const inside = (i: number, t: number) => station(end * ((c.petalHem ? 1 : 0.966) - 0.114 * i), t)
    m.weave(c.skirtTexture, 80, () =>
      m.rings(
        5,
        n,
        (i, t) => mix(inside(i, t), inside(i, t + Math.PI), 0.03125 * i * i),
        dim(c.lower, 0.75),
      ),
    )
  }
  if (c.petalHem) {
    const applied = c.choice.active && c.choice.panel === 4
    const edge = (t: number, inset = 0) => {
      const p = station(end - inset, t)
      if (!applied) return p
      const v = unit(sub(p, station(end - inset, t + Math.PI)))
      const rim = add(p, mul(v, 0.24))
      rim[1] = Math.max(0.24, rim[1])
      return rim
    }
    if (applied)
      m.weave(c.finish, 118, () => m.rings(5, n, (i, t) => edge(t, i * 0.046), dim(c.lower, 1.12)))
    m.path(
      Array.from({ length: n + 1 }, (_, j) => edge((tau * j) / n)),
      0.206,
      dim(c.lower, 1.21),
      6,
    )
    return
  }
  const applied = c.choice.active && c.choice.panel === 4
  const edge = (i: number, t: number) => {
    if (!applied) return draped(height(i), t)
    const q = station(end - i * 0.046, t)
    q[0] += 0.73 * Math.sin(t)
    q[1] += isSeat ? 0.73 * Math.cos(t) : 0
    q[2] += 0.92 * Math.cos(t)
    return q
  }
  if (applied) m.weave(c.finish, c.full ? 132 : 107, () => m.rings(5, n, edge, dim(c.lower, 1.19)))
  if (c.coat && r.mode === 'stand') coatDetails(m, station, c, end, look.lower)
  if (c.line && /扇骨|金线.*胯/.test(c.text)) {
    // The flat drawing opens eight rays from a clasp at the wearer's
    // right hip. Follow the same side of the skirt through every orbit.
    const knot = -0.92
    const gold = (f: number, t: number, offset = 0.4) => {
      const p = station(f, t)
      p[0] += offset * Math.sin(t)
      p[2] += offset * Math.cos(t)
      return p
    }
    const ends = [
      [-0.88, 0.47],
      [-0.66, 0.48],
      [-0.43, 0.45],
      [-0.21, 0.38],
      [0.05, 0.29],
      [0.31, 0.17],
      [0.54, 0.024],
      [0.71, -0.062],
    ]
    for (const [i, [angle, down]] of ends.entries()) {
      const ray = Array.from({ length: 17 }, (_, j) => {
        const q = j / 16
        const t = knot + (angle - knot) * q * (0.54 + q * 0.46)
        return gold(-0.178 + (down + 0.178) * q, t)
      })
      m.path(ray, 0.23 - i * 0.006, c.trim, 6)
      m.ball(ray[16], 0.45, c.trim, undefined, 6)
    }
    for (let i = 0; i < 8; i++) {
      const a = (tau * i) / 8
      m.ball(
        gold(-0.178 + Math.sin(a) * 0.037, knot + 0.095 * Math.cos(a), 0.55),
        0.8,
        c.trim,
        undefined,
        6,
      )
    }
    m.ball(gold(-0.178, knot, 0.86), 1.12, 0xffdd99, undefined, 8)
  }
  if (c.quju) return wrapBorder(m, c, station, end)
  const lace = c.slipNeck?.scallop
  if (lace !== undefined && /(?:裙边|裙摆|下摆)(?:与|和)领(?:口|边)呼应/.test(c.text))
    return matchingTrim(m, n, edge, lace)
  for (const offset of c.stripes ? [0.026, 0.095] : [0.012]) {
    const at = (t: number) => station(Math.max(0, end - offset), t)
    m.path(
      Array.from({ length: n + 1 }, (_, j) => at((tau * j) / n)),
      c.stripes ? 0.65 : 0.31,
      c.stripes ? c.trim : dim(c.lower, 0.78),
      4,
    )
  }
}

// Front opening, welt pockets and button rows follow the jacket shell and
// the same lapel spacing, rather than reading as a separate flared skirt.
function coatDetails(m: Sculpt, station: Station, c: Clothes, end: number, trousers: number) {
  const panel = (f: number, t: number, lift = 0.51) => {
    const p = station(f, t)
    return add(p, mul(unit(sub(p, station(f, t + Math.PI))), lift))
  }
  const dark = dim(c.top, 0.64)
  const split = c.open ? -0.36 : Math.max(0.004, end * 0.34)
  const edge = (q: number) => (c.open ? 0.37 + q * 0.08 : (0.114 + 0.086 * end) * q)
  m.rings(
    10,
    14,
    (i, t) => {
      const q = i / 9,
        f = end * (1 - q) + split * q
      return panel(f, edge(1 - q) * Math.sin(t), 0.51 + 0.16 * Math.cos(t))
    },
    dim(trousers, 0.8),
  )
  for (const side of [-1, 1]) {
    const seam = Array.from({ length: 11 }, (_, i) =>
      panel(split + ((end - split) * i) / 10, side * edge(i / 10), 0.77),
    )
    m.path(seam, 0.31, dark, 5)
    const pocket = Array.from({ length: 7 }, (_, i) =>
      panel(-0.19 + (0.14 * i) / 6, side * (0.41 + (0.48 * i) / 6)),
    )
    m.path(pocket, 0.69, dim(c.top, 0.79), 6)
    if (c.open || (!c.doubleBreasted && side > 0)) continue
    for (let f = -0.263; f < split - 0.021; f += 0.176)
      m.ball(panel(f, c.doubleBreasted ? 0.332 * side : 0), 0.74, 0xd7a759, undefined, 8)
  }
  if (!c.open) {
    m.path(
      Array.from({ length: 12 }, (_, i) =>
        panel(-0.36 + ((split + 0.36) * i) / 11, (c.doubleBreasted ? 0.19 : 0.072) * (1 - i / 11)),
      ),
      0.27,
      dark,
      5,
    )
  }
  if (/打结|系结/.test(c.text))
    for (const s of [-1, 1]) {
      const ends = Array.from({ length: 8 }, (_, i) =>
        panel(-0.36 + i * (s > 0 ? 0.038 : 0.056), 0.394 + s * i * 0.023, 1.56),
      )
      m.path(ends, [1.65, 1.31, 1.18, 1.14, 1.18, 1.31, 1.46, 0.89], dim(c.top, 0.91), 6)
    }
}
