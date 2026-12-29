import type { Recipe } from './engine.ts'
import type { Rig } from './pose3d-rig.ts'
import { type Sculpt, tau } from './pose3d-mesh.ts'
import { add, apply, clamp, local, mix, type V } from './rig-vectors.ts'

// FCH ids are stable catalog ids, independent of translated labels. For
// legacy hairstyles return early, preserving their existing silhouettes.
export function castHair(recipe: Recipe) {
  const code = recipe.custom.hair?.code || ''
  if (!/^FCH\d{3}$/.test(code)) return
  const id = Number(code.slice(3))
  if (id < 1 || id > 144) return
  const j = (id - 1) % 12,
    family = Math.floor((id - 1) / 12)
  const pixie = family === 0 && ![3, 5, 6, 8, 10, 11].includes(id)
  const end = [
    [7, 8, 15, 8, 9, 13, 9, 8, 6, 9, 7, 7],
    [10, 10, 9, 12, 14, 12, 13, 11, 13, 14, 11, 17],
    [22, 19, 21, 18, 24, 21, 23, 19, 24, 18, 22, 23],
    [43, 38, 63, 32, 39, 42, 43, 37, 47, 41, 38, 46],
    [47, 43, 41, 46, 38, 45, 43, 38, 46, 42, 45, 39],
    [31, 39, 38, 36, 39, 35, 40, 41, 44, 37, 39, 45],
  ][family]?.[j]
  const ripple = [0, 1, 2, 3, 4, 5].includes(family)
    ? [
        1, 3, 4, 8, 12, 13, 14, 16, 17, 22, 26, 28, 29, 33, 34, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46,
        47, 48,
      ].includes(id)
      ? 0
      : [5, 10, 19, 21, 27, 32, 54, 55].includes(id)
        ? 1.67
        : 0.79
    : 0
  const wave = [25, 27, 30, 31, 32, 34, 35].includes(id) || family === 4 || family === 5 || id === 140
  const half = [63, 64, 65, 69].includes(id)
  const split = [4, 17, 23, 30, 35, 61, 66, 70].includes(id)
  const princess = id === 11 || id === 40
  const twin = [108, 136].includes(id)
  const bound =
    family === 6 || family === 7 || family === 8 || family === 9 || family === 10 || family === 11
  return { id, family, j, pixie, end, ripple, wave, half, split, princess, twin, bound }
}
type Style = NonNullable<ReturnType<typeof castHair>>
type HairPoint = (x: number, y: number, z: number) => V
type Lock = [V, number]
type Strand = (
  knots: Lock[],
  depth: number,
  light?: number,
  fine?: boolean,
  norm?: V,
  wisp?: number,
) => void
type Tone = (value: number) => number
const sides = [-1, 1]
const smooth = (v: number) => {
  const t = clamp(v, 0, 1)
  return t * t * (3 - 2 * t)
}
const cream = 0xf6e6cf
const silver = 0xb1acb5
const dark = 0x251c27
const wine = 0x802936
const brass = 0xd19e51

/** Tie points rotate in the head frame. The free end follows the shoulders.
 * Separate strands wind around a shared path, crossing in depth as well as
 * width, so the weave and a ribbon remain visible from the rear. */
export function castLocks(
  c: Style,
  m: Sculpt,
  r: Rig,
  at: HairPoint,
  back: HairPoint,
  lock: Strand,
  tone: Tone,
  covered: boolean,
) {
  const { id, family } = c
  const { face } = r
  function beads(points: V[], size: number, color: number) {
    for (const p of points) m.ball(p, size, color, face, m.envelope ? 5 : 7)
  }
  function flower(center: V, d = 0.9) {
    const rel = local(center, face)
    for (let i = 0; i < 5; i++)
      m.ball(
        rel(d * 0.7 * Math.sin((tau * i) / 5), d * 0.7 * Math.cos((tau * i) / 5), 0),
        d * 0.47,
        cream,
        face,
        6,
      )
    m.ball(center, d * 0.46, brass, face, 6)
  }
  const crown = (t: number) =>
    at(7.54 * Math.sin(t), 6.18 + 1.31 * Math.cos(t), 8.64 * Math.cos(t) - 0.67)
  const chain = (n: number, fn: (u: number) => V) => Array.from({ length: n + 1 }, (_, i) => fn(i / n))
  function ribbon(p: V, l: number, tint: number, width = 1) {
    const root = local(p, face)
    m.ball(root(0, 0, -0.42), 0.93 * width, tint, face, 7)
    for (const s of sides) {
      m.ball(root(s * 1.9 * width, 0.16, -0.52), [2.08 * width, 1.32 * width, 0.83], tint, face, 8)
      const path = chain(7, (u) =>
        root(
          s * width * (0.85 + 2.74 * Math.sin(1.78 * u) + 0.71 * Math.sin(5 * u)),
          (-l + 1.71 * s) * u,
          -0.58 - 3.76 * Math.sin(1.79 * u),
        ),
      )
      m.path(
        path,
        path.map((_, i) => (i === 7 ? 0.21 : 0.73) * width),
        tint,
        6,
      )
    }
  }
  if ([3, 6, 8, 10, 15, 17, 19, 20, 21, 22, 23, 24, 25, 30, 34].includes(id)) {
    for (const s of sides) {
      if ([23, 30].includes(id) && s < 0) continue
      const end = clamp((c.end ?? 11) + (id === 17 ? s * 3.17 : 0), 7, 19)
      const outward = [6, 8, 20, 25, 34].includes(id) ? 1.04 : -0.69
      for (let j = 0; j < (m.envelope ? 1 : 3); j++) {
        const points: Lock[] = []
        for (let k = 0; k < 8; k++) {
          const u = k / 7
          points.push([
            at(
              s *
                (7.32 +
                  j * 0.61 +
                  0.57 * c.ripple * Math.sin(10 * u + j * 0.87) +
                  outward * smooth((u - 0.66) / 0.33)),
              4.26 - (end + 4.26 - 0.35 * j) * u,
              3.33 - 2.28 * j + Math.sin(7 * u) * 1.14,
            ),
            (0.98 - 0.17 * j) * (1 - 0.93 * smooth((u - 0.65) / 0.35)),
          ])
        }
        lock(points, 0.66, id === 22 && j === 0 ? 1.65 : 0.916 + 0.092 * j)
      }
    }
  }
  if ((id === 5 || id === 10) && !covered) {
    for (let i = 0; i < 13; i++) {
      const q = (i / 13) * tau
      const start = local(at(7.37 * Math.sin(q), 5.38 + 1.19 * Math.cos(q), 8.13 * Math.cos(q)), face)
      const path = chain(8, (u) =>
        start(1.12 * Math.cos(6 * u + q), 3.52 - 5.71 * u, 0.89 * Math.sin(6 * u + q)),
      )
      m.path(path, 1.13, tone(1 + 0.14 * Math.sin(q)), 8)
    }
  }
  if (id === 66 || id === 70) {
    const pins = chain(4, (u) => at(7.44 + 2.26 * u, 4.79 - 2.73 * u, 6.53 - 2.36 * u))
    m.path(pins, 0.148, silver, 6)
    if (id === 66) beads(pins, 0.37, cream)
    else m.path([at(7.63, 2.34, 6.18), at(9.45, 4.64, 4.61)], 0.21, silver, 6)
  }
  if ([61, 62, 68, 71, 90, 116, 124, 125, 138, 139].includes(id)) {
    for (const s of id === 61 ? [1] : sides) {
      for (const k of [0, 1, 2]) {
        const winding = (u: number) => u * 21 + (tau * k) / 3
        const p = chain(19, (u) => {
          const q = 0.52 + 2.53 * u
          const a = winding(u)
          const delta = 0.24 * Math.cos(a)
          if (id === 68)
            return at(
              s * (7.27 + 0.41 * Math.sin(6 * u) + delta),
              4.26 - 19 * u,
              6.11 + 0.25 * Math.sin(2 * a),
            )
          const top = [124, 125, 138].includes(id)
          return at(
            s * ((top ? 6.3 : 9.24) * Math.sin(q) + delta),
            (top ? 10.1 : 6.16) - u * (top ? 15 : 9) + 0.42 * Math.sin(2 * a),
            10.16 * Math.cos(q) - 0.78 + delta,
          )
        })
        m.path(p, id === 68 ? 0.29 : id === 61 ? 0.41 : 0.58, tone(0.925 + 0.096 * k), 6)
      }
    }
  }
  if (id === 67 || id === 72 || id === 130) {
    const braid = id === 130
    if (!covered) {
      if (braid) {
        for (let j = 0; j < 3; j++) {
          const points = chain(55, (u) => {
            const t = tau * u,
              a = 9 * t + (j * tau) / 3
            return add(
              crown(t),
              apply(face, [
                0.53 * Math.sin(t) * Math.sin(a),
                0.65 * Math.sin(2 * a),
                0.54 * Math.cos(t) * Math.sin(a),
              ]),
            )
          })
          m.path(points, 0.77, tone(0.94 + j * 0.14), 7)
        }
      } else {
        const path = chain(21, (u) => {
          const a = -1.51 + 3.02 * u
          return at(9.66 * Math.sin(a), 1.52 + 11.53 * Math.cos(a), 4.83 - 0.76 * Math.cos(a))
        })
        m.path(path, 0.41, id === 72 ? dark : brass, 7)
        if (id === 67) for (let i = 1; i < path.length; i += 2) flower(path[i], 0.76)
      }
    }
  }
  if ([63, 64, 65].includes(id)) {
    const knot = at(0, 1.23, -11.47)
    for (const s of sides)
      lock(
        [
          [at(s * 7.1, 4.44, 2.3), 1.45],
          [at(s * 8.74, 3.27, -2.11), 1.56],
          [at(s * 6.32, 2.72, -8.52), 1.78],
          [knot, 1.2],
          [back(s * 1.94, -8.35, -14.3), 0.94],
          [back(s * 0.71, -18.11, -14.61), 0.09],
        ],
        0.71,
        1.16,
      )
    if (id === 63 || id === 65)
      ribbon(knot, id === 63 ? 19 : 8, id === 65 ? tone(0.81) : cream, id === 63 ? 1.58 : 1.22)
  }
  if (id === 69 && !covered) m.ball(at(0, 10.21, -6.68), 4.3, tone(1.12), face, 13)
  if (id === 130 || !c.bound) return
  if (c.twin || family === 8 || family === 9) {
    castBun(c, m, r, at, lock, tone, covered)
    return
  }
  const twin = family === 11
  const side = [78, 89, 96, 121, 123, 126, 132].includes(id)
  const plait = family === 10 || [134, 138, 139, 141, 143, 144].includes(id)
  const high = !covered && ((family === 6 && !side) || id === 140)
  const short = id === 79 || id === 143
  const bubbles = [83, 94, 142].includes(id)
  const curly = [75, 87, 135].includes(id)
  const count = twin ? sides : side ? [1] : [0]
  for (const sign of count) {
    const startX = sign * (high ? 6.62 : 7.18)
    const root = at(startX, high ? 7.88 : sign ? -3.82 : -5.23, sign ? -5.81 : -8.79)
    const size = twin ? 1.87 : plait ? 2.12 : side ? 2.57 : 3.53
    const flight = id === 81 ? 17.8 : id === 74 ? 6 : id === 82 ? 3.26 : sign ? 1.68 : 3.3
    const length = short ? (high ? 19 : 16) : id === 140 ? 23 : high ? 46 : twin ? 31 : 36
    const run = (u: number) => {
      const wave = curly ? 1.54 * Math.sin(13 * u) * smooth(u * 1.21) : 0.79 * Math.sin(4.39 * u)
      const swing = sign || -1
      const down = length * u - (high ? 4.84 * Math.sin(2.98 * u) * Math.exp(-3.62 * u) : 0)
      const a = at(
        startX + swing * (sign ? 3.07 : 1.6) * Math.sin(2.82 * u),
        (high ? 7.88 : sign ? -3.82 : -5.23) - down,
        sign ? -5.81 + 10.86 * Math.sin(2.2 * u) : -8.79 - 7.14 * smooth(u * 4.78),
      )
      const z = sign ? 5.38 + 9.51 * smooth((u - 0.29) / 0.32) : -14.41 - 2.35 * Math.sin(3.72 * u)
      const b = back(
        swing * ((sign ? 9.73 : 0) + flight * Math.sin(2.13 * u) + wave),
        (high ? 24.88 : sign ? 13.18 : 11.77) - down,
        z + (id === 82 ? 5 * smooth((u - 0.77) * 4.32) : 0),
      )
      return mix(a, b, smooth((u - 0.09) / (high ? 0.62 : 0.46)))
    }
    const segments = m.envelope ? 11 : plait ? 26 : 17
    const fibers = id === 129 || id === 141 ? 2 : 3
    const turns = plait ? (id === 123 ? 32 : short ? 12 : 21) : curly ? 14 : 4.7
    for (let k = 0; k < fibers; k++) {
      const knots: Lock[] = []
      for (let j = 0; j <= segments; j++) {
        const u = j / segments
        const t = turns * u + (tau * k) / fibers
        const puff = bubbles ? 0.46 + 0.74 * Math.abs(Math.sin(Math.PI * u * (id === 94 ? 2 : 3))) : 1
        const width =
          size *
          puff *
          (0.71 + 0.31 * Math.sin(Math.PI * u)) *
          (1 - (plait ? 0.41 : 0.92) * smooth((u - 0.49) / 0.51))
        const z = plait ? 0.41 * Math.sin(2 * t) : 0.39 * Math.sin(t)
        const center = add(
          run(u),
          apply(r.body, [width * (plait ? 0.64 : 0.49) * Math.cos(t), 0, width * z]),
        )
        knots.push([center, width * (plait ? 0.5 : 0.69)])
      }
      lock(knots, 0.89, id === 144 && k === 1 ? 2.15 : 0.9 + 0.107 * k, false, r.body[2])
      if (id === 126 && k === 1)
        m.path(
          knots.map((x) => x[0]),
          0.29,
          cream,
          5,
        )
    }
    const band = id === 95 ? silver : id === 77 ? tone(1.12) : id === 86 ? brass : dark
    m.ball(root, size * 0.71, band, face, 8)
    if (id === 84)
      lock(
        [
          [at(0, 0.5, -8.55), 1.63],
          [at(-1, -5, -13.63), 3.14],
          [back(-1.42, -7, -13.82), 2],
          [back(0, -24, -14.02), 0.07],
        ],
        0.82,
        1.17,
      )
    if (id === 80) m.block(at(0.32, 8.42, -9.07), [3.72, 1.15, 1.17], brass, face, 0.41)
    if ([76, 88, 91, 137].includes(id))
      ribbon(root, id === 88 ? 18 : 25, id === 88 ? dark : id === 91 ? wine : cream, twin ? 0.67 : 0.89)
    if (bubbles || id === 92) {
      const n = id === 94 ? 2 : 3
      for (let j = 1; j <= n; j++)
        m.ball(run(j / n), [size * 0.71, 0.41, size * 0.71], id === 92 ? brass : dark, r.body, 8)
    }
    if (plait) {
      const end = run(1)
      m.ball(end, size * 0.62, id === 128 ? silver : dark, r.body, 8)
      lock(
        [
          [end, 1],
          [add(end, [0.37, -2.4, 0.71]), 1.33],
          [add(end, [-0.26, -4.33, 0.47]), 0.19],
        ],
        0.92,
        1.08,
      )
      if (id === 131 || id === 132)
        for (let j = 1; j < 6; j++) {
          const p = add(run(j / 6), apply(r.body, [0.5, 0, sign ? 1.38 : -1.44]))
          if (id === 131) m.ball(p, 0.491, cream, face, 7)
          else flower(p, 0.62)
        }
    }
  }
}

// A coiled lock forms the outer shell and curls back into the attachment.
// Use several different head-space centres so the two tied styles remain
// distinct even when one bun is occluded by the skull in a profile view.
function castBun(
  c: Style,
  m: Sculpt,
  r: Rig,
  at: HairPoint,
  lock: Strand,
  tone: Tone,
  covered: boolean,
) {
  const { id } = c
  const high = c.family === 8 && !covered
  const aside = id === 106 || id === 112
  const radius = c.twin ? 3.75 : id === 105 || id === 109 ? 3.43 : id === 100 || id === 119 ? 5.64 : 4.87
  const long = [111, 115, 120].includes(id)
  for (const s of c.twin ? sides : [1]) {
    const x = s * (c.twin ? (high ? 6.35 : 7.31) : aside ? 6.43 : 0)
    const y = high ? (c.twin || aside ? 10.25 : 12.18) : long ? -0.36 : -5.16
    const z = high ? -3.38 : c.twin || aside ? -6.58 : -9.47
    const center = at(x, y, z),
      p = local(center, r.face)
    const coil = (t: number, n: number, d = 1) => {
      const ripple =
        id === 99 || id === 117
          ? 0.18 * Math.sin(5 * t)
          : id === 100
            ? 0.124 * Math.cos(8 * t)
            : 0.049 * Math.sin(6 * t)
      const w = radius * d * (1 + ripple)
      return high
        ? p(w * Math.sin(t), radius * n + 0.13 * Math.sin(t), w * Math.cos(t))
        : p(
            w * Math.sin(t) * (long ? 0.74 : 1),
            w * Math.cos(t) * (long ? 1.42 : 1),
            radius * n + 0.46 * Math.sin(t),
          )
    }
    m.ball(center, [radius * 0.83, radius * (long ? 1.12 : 0.79), radius * 0.89], tone(0.91), r.face, 12)
    const path = (n: number, fn: (q: number) => V) => Array.from({ length: n + 1 }, (_, j) => fn(j / n))
    const count = m.envelope ? 4 : 8
    for (let k = 0; k < count; k++) {
      const points: Lock[] = []
      for (let j = 0; j <= 10; j++) {
        const t = j / 10
        const a = tau * (k / count + 0.53 * t) + 0.28 * Math.sin(2 * t)
        points.push([
          coil(a, 0.69 * Math.sin(t * tau), 0.504 + 0.29 * Math.cos(t * tau)),
          radius * (0.286 + 0.064 * Math.cos(t * tau)),
        ])
      }
      lock(points, 1, 0.94 + 0.094 * Math.sin(k * 2), false, r.face[1])
    }
    if (id === 101 || id === 118) {
      const pigment = id === 101 ? silver : dark
      m.path([p(-8.44, -1, 0.91), p(8.64, 1.7, 0.48)], 0.23, pigment, 6)
      m.ball(p(8.4, 1.7, 0.48), 0.83, brass, r.face, 8)
    }
    if ([98, 100, 102, 106, 119].includes(id)) {
      for (let i = 0; i < (id === 102 ? 6 : 3); i++) {
        const points: Lock[] = []
        for (let j = 0; j <= 8; j++) {
          const a = j / 8
          points.push([
            p(
              s * (1.07 + a * (3.17 + i) + 0.73 * Math.sin(a * 5 + i)),
              a * (id === 102 ? 4 : -3.52) + i * 0.77,
              0.64 + Math.cos(3 * a + 0.7 * i),
            ),
            0.32 * (1 - 0.96 * a),
          ])
        }
        lock(points, 0.81, 1.184)
      }
    }
    if (id === 115 || id === 120) {
      m.block(p(0, -0.23, -4.09), [0.84, 4.56, 0.84], id === 120 ? silver : 0xb68a6f, r.face, 0.42)
      for (let j = -2; j <= 2; j++)
        m.block(p(0, j * 1.54, -3.69), [2.74, 0.25, 0.58], id === 120 ? silver : 0xb68a6f, r.face, 0.26)
    }
    if (id === 103 || id === 113) {
      m.path(
        path(25, (u) => coil(tau * u, -0.58, 0.92)),
        0.67,
        id === 103 ? wine : cream,
        7,
      )
      if (id === 113)
        for (const sign of sides)
          m.path(
            [p(0, 0, -4.31), p(sign * 2.41, -2.82, -4.51), p(sign * 2.17, -12 + sign * 2.38, -5.65)],
            [0.68, 0.71, 0.11],
            cream,
            7,
          )
    }
    if (id === 104 || id === 116) {
      for (let k = 0; k < 3; k++)
        m.path(
          path(38, (u) =>
            coil(
              tau * u,
              -0.17 + 0.113 * Math.sin(48 * u + k * 2.1),
              0.97 + 0.095 * Math.cos(24 * u + k * 2.1),
            ),
          ),
          0.57,
          tone(1.09 - 0.08 * k),
          6,
        )
    }
    if (id === 107 || id === 114) {
      for (let k = -4; k <= 4; k++)
        m.ball(
          coil((high ? 0 : Math.PI / 2) + k * 0.28, high ? 0.21 : -0.36, 1.08),
          0.439,
          cream,
          r.face,
          8,
        )
    }
  }
}
