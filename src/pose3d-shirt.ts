// A turned collar grows from the neck, not from a wide shoulder opening.
// All seams follow the deformed torso surface, including a lifted shoulder.
import { dim, type Sculpt } from './pose3d-mesh.ts'
import type { Rig, V } from './pose3d-rig.ts'
import { clamp } from './rig-vectors.ts'
type Surface = (y: number, t: number, extra?: number) => V
type Section = (y: number) => number[]

export function shirtOpening(t: number) {
  const inset = Math.min(1, Math.abs(Math.sin(t)) / 0.59)
  return Math.cos(t) < 0 ? 51.12 : 42.9 + 8.22 * (1 - (1 - inset) ** 2.45)
}

export function turnedCollar(
  m: Sculpt,
  r: Rig,
  surface: Surface,
  width: Section,
  waist: number,
  tint: number,
) {
  const cloth = (x: number, y: number, d: number) => {
    const u = clamp(Math.abs(x) / Math.max(0.1, width(y)[0] + d), 0, 0.99)
    return surface(y, Math.sign(x) * Math.asin(u ** (1 / 0.9)), d)
  }
  // The central strip is a separate folded layer, with top-stitching down
  // one side and pearl buttons above the band of tucked fabric.
  const hem = waist + 1.02
  const height = (u: number) => hem + (42.95 - hem) * u
  m.rings(
    25,
    12,
    (i, t) => cloth(1.04 * Math.sin(t), height(i / 24), 0.31 + 0.14 * Math.cos(t)),
    dim(tint, 0.963),
  )
  for (const x of [-0.98, 0.98]) {
    const seam = Array.from({ length: 25 }, (_, i) => cloth(x, height(i / 24), 0.365))
    m.path(seam, 0.057, dim(tint, 0.76), 5)
  }
  for (let y = 41.4; y > hem + 0.6; y -= 6.75) {
    m.ball(cloth(0, y - 0.06, 0.5), [0.52, 0.55, 0.12], dim(tint, 0.58), r.body, 10)
    m.ball(cloth(0, y, 0.64), [0.432, 0.432, 0.14], dim(tint, 1.085), r.body, 10)
    for (const x of [-0.11, 0.11]) m.ball(cloth(x, y, 0.78), 0.068, dim(tint, 0.56), r.body, 5)
  }
  // The tips fold down and away from the neck. The two closed meshes have
  // thickness so the stand and its underside still read from an oblique view.
  for (const sign of [-1, 1]) {
    const sample = (h: number, w: number, d: number) => {
      const a = h < 0.48 ? h / 0.48 : (h - 0.48) / 0.52
      const lo = h < 0.48 ? 6.45 - 4.67 * a : 1.78 + 1.96 * a
      const hi = h < 0.74 ? 6.51 + (2.3 * h) / 0.74 : 8.81 - 3.27 * ((h - 0.74) / 0.26) ** 1.25
      const x = sign * (lo + w * (hi - lo))
      const y = 44.18 + 6.99 * h
      return cloth(x, y, 0.51 + 0.29 * h + 0.32 * Math.sin(Math.PI * w) + d)
    }
    m.rings(
      21,
      18,
      (i, t) => sample(i / 20, (1 + sign * Math.sin(t)) / 2, 0.23 * Math.cos(t)),
      dim(tint, 1.015),
    )
    for (const edge of [0.035, 0.965]) {
      m.path(
        Array.from({ length: 21 }, (_, j) => sample(j / 20, edge, 0.12)),
        0.075,
        dim(tint, 0.8),
        5,
      )
    }
  }
}
