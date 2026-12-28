import { type Sculpt, dim } from './pose3d-mesh.ts'
import { add, clamp, local, mix, mul, sub, unit, type Rig, type V } from './pose3d-rig.ts'
import type { Clothes } from './pose3d-clothes.ts'

type Surface = (y: number, t: number, extra?: number) => V

// Wrap the raised back collar into two broad strips. Their centre lines are
// measured across the chest so narrowing near the waist cannot pinch a lapel.
export function crossedCollar(
  m: Sculpt,
  r: Rig,
  c: Clothes,
  surface: Surface,
  width: (y: number) => number[],
) {
  const at = local(r.root, r.body)
  const band = c.trim
  const belt = /玄色腰带/.test(c.text) ? 0x242126 : band
  const n = m.envelope ? 22 : 48
  m.rings(
    6,
    n,
    (i, t) => {
      const front = Math.max(0, Math.cos(t))
      const f = i / 5
      const y = 49.52 + 4.28 * f - (6.25 + 0.18 * f) * front ** 1.69
      const z = 6.53 - 0.85 * f + front * (3.42 - 0.55 * f)
      return at((7.74 - 1.52 * f) * Math.sin(t), y, z * Math.cos(t) - 0.49)
    },
    band,
  )
  for (const s of [-1, 1]) {
    const upper = s > 0
    const end = upper ? 17.55 : 44.69
    const rows = m.envelope ? 12 : upper ? 48 : 22
    m.rings(
      rows,
      14,
      (i, t) => {
        const u = i / (rows - 1)
        const y = end + u * (51.08 - end)
        const d = 51.08 - y
        const center = s * (4.57 - d * 0.705 + Math.max(0, d - 13) ** 2 * 0.017)
        const span = 2.66 - 0.29 * Math.max(0, (y - 48) / 3.08)
        const x = center + span * Math.sin(t)
        const offset = (upper ? 1.01 : 0.63) + 0.26 * Math.cos(t)
        const arc =
          Math.sign(x) * Math.asin(Math.min(0.999, Math.abs(x) / (width(y)[0] + offset)) ** (1 / 0.9))
        const p = surface(y, arc, offset)
        // Turn the upper edge over the shoulder into the back collar.
        const rise = clamp((y - 48.64) / 2.44, 0, 1)
        const seam = at(
          s * 5.91 + 1.24 * Math.sin(t),
          53.93 - 1.02 * s * Math.sin(t),
          0.21 + 0.5 * Math.cos(t),
        )
        return mix(p, seam, rise ** 1.27)
      },
      band,
    )
  }
  // A single tied sash covers the lower ends of the overlapping fronts.
  m.rings(
    6,
    n,
    (i, t) =>
      surface([15.38, 15.53, 15.72, 17.56, 17.82, 17.93][i], t, [0.41, 1.46, 1.57, 1.55, 1.46, 0.45][i]),
    belt,
  )
  if (m.envelope) return
  m.ball(surface(16.62, 0.91, 1.71), [1.43, 1.4, 1.31], dim(belt, 1.14), r.body, 10)
}

type Station = (f: number, t: number, lift?: number) => V
// Continue the border around one hip and diagonally across the skirt,
// following the direction of the fabric as it turns over the knees.
export function wrapBorder(m: Sculpt, c: Clothes, station: Station, end: number) {
  const lifted = (f: number, t: number, h: number) => {
    const p = station(clamp(f, -0.36, end), t)
    const v = unit(sub(p, station(clamp(f, -0.36, end), t + Math.PI)))
    return add(p, mul(v, h))
  }
  const band = c.trim
  const width = Math.min(0.084, end * 0.08)
  m.rings(
    72,
    10,
    (i, t) => {
      const q = i / 71
      const v = clamp((q - 0.21) / 0.79, 0, 1)
      const angle = -1.08 - 0.19 * Math.sin(Math.PI * Math.min(1, q / 0.49)) + 4.23 * v ** 1.24
      const f = -0.36 + q * (end + 0.275)
      const edge = Math.min(1, (-f + end + 0.01) / 0.13, (f + 0.36) / 0.3)
      return lifted(
        f + width * edge * Math.sin(t),
        angle + (1 - edge) * 0.134 * Math.sin(t),
        0.43 + 0.24 * Math.cos(t),
      )
    },
    band,
  )
  m.rings(
    6,
    64,
    (i, t) =>
      lifted(
        end - width * [1.6, 1.56, 1.52, 0.09, 0.02, 0][i],
        t,
        [0.08, 0.34, 0.52, 0.54, 0.38, 0.08][i],
      ),
    band,
  )
  const sash = /玄色腰带/.test(c.text) ? 0x242126 : band
  m.rings(
    12,
    10,
    (i, t) => {
      const f = -0.36 + (0.28 * i) / 11
      return lifted(f, 0.91 - (0.09 * i) / 11 + 0.077 * Math.sin(t), 0.78 + 0.19 * Math.cos(t))
    },
    sash,
  )
}
