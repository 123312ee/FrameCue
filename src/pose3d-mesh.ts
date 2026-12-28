// Small surface modeller for the pose guide. A ring runs from +Z towards +X,
// and successive rings move up the local Y axis. Neighbouring rings share
// vertices. Normals come from the actual surface, including curves and folds.
import {
  add,
  cross,
  dot,
  mix,
  len,
  local,
  mul,
  perpendicular,
  sub,
  unit,
  X,
  Y,
  Z,
  type Axes,
  type V,
} from './pose3d-rig.ts'

import { weavePitch } from './pose3d-clothes-texture.ts'

export const identity: Axes = [X, Y, Z]
export const tau = 2 * Math.PI
export const dim = (c: number, factor: number) =>
  (Math.min(255, ((c >> 16) & 255) * factor) << 16) |
  (Math.min(255, ((c >> 8) & 255) * factor) << 8) |
  Math.min(255, (c & 255) * factor)
export const colorOf = (text: string | undefined, fallback: number) =>
  text && /^#[a-f0-9]{6}$/i.test(text) ? parseInt(text.slice(1), 16) : fallback
// Height, lateral and front radii, forward offset, lateral offset.
export type Ring = [number, number, number?, number?, number?]
type Paint = number | ((row: number, angle: number) => number)
type Point = (row: number, angle: number) => V
export type Mesh = {
  xyz: Float32Array
  normal: Float32Array
  rgb: Uint32Array
  index: Uint32Array
  bodyEnd: number
  // Clear umbrella film has color but no opaque depth.
  canopy?: V
  // Per vertex [packed material + angular repeats, U in turns, V in repeats].
  fabric?: Float32Array
}
const orient = (v: V, hint: V): Axes => {
  const y = unit(v),
    z = perpendicular(y, hint)
  return [cross(y, z), y, z]
}

export class Sculpt {
  readonly envelope: boolean = false
  private readonly xyz: number[] = []
  private readonly normal: number[] = []
  private readonly rgb: number[] = []
  private readonly index: number[] = []
  private end = 0
  private tex: number[] = []
  private material = 0
  private width = 0
  // Keep the mesh API usable by lightweight SVG sinks; these do not need UVs.
  weave(pattern: number, widthInCm: number, draw: () => void) {
    const prev = this.material,
      oldWidth = this.width
    this.material = pattern
    this.width = widthInCm
    try {
      draw()
    } finally {
      this.material = prev
      this.width = oldWidth
    }
  }

  // Framing fits the actor and any held object. Room fixtures don't zoom
  // the figure out when a long bench projects wider than the pose.
  endActor() {
    this.end = this.rgb.length
  }
  finish(): Mesh {
    return {
      xyz: new Float32Array(this.xyz),
      normal: new Float32Array(this.normal),
      rgb: new Uint32Array(this.rgb),
      index: new Uint32Array(this.index),
      bodyEnd: this.end || this.rgb.length,
      ...(this.tex.length ? { fabric: new Float32Array(this.tex) } : {}),
    }
  }
  // Blend normals at a shared fabric seam without moving the joints or the
  // silhouette. SVG envelopes don't allocate any vertices and skip this.
  soften(color: number, update: (point: V, normal: V) => V) {
    const xyz = this.xyz,
      n = this.normal
    for (let i = 0; i < n.length; i += 3) {
      if (this.rgb[i / 3] !== color) continue
      const next = update([xyz[i], xyz[i + 1], xyz[i + 2]], [n[i], n[i + 1], n[i + 2]])
      n[i] = next[0]
      n[i + 1] = next[1]
      n[i + 2] = next[2]
    }
  }

  rings(rows: number, n: number, point: Point, paint: Paint) {
    const start = this.rgb.length
    const samples: V[][] = Array.from({ length: rows }, (_, i) =>
      Array.from({ length: n }, (_, j) => point(i, (j * tau) / n)),
    )
    let v = 0
    const repeat = weavePitch(this.material)
    const tag = (this.material << 8) | Math.max(1, Math.min(255, Math.round(this.width / repeat)))
    if (this.material && this.tex.length < start * 3) {
      const old = this.tex.length
      this.tex.length = start * 3
      this.tex.fill(0, old)
    }
    for (let i = 0; i < rows; i++) {
      const belt = samples[i],
        above = samples[Math.min(i + 1, rows - 1)],
        below = samples[Math.max(i - 1, 0)]
      if (i && this.material) {
        // Mean distance across the seam, so a bent skirt keeps its checks.
        for (let k = 0; k < 8; k++) {
          const col = Math.floor((n * k) / 8)
          v += len(sub(belt[col], below[col])) / (8 * repeat)
        }
      }
      for (let j = 0; j < n; j++) {
        if (this.material) this.tex.push(tag, j / n, v)
        const next = (j + 1) % n
        const tangent = sub(belt[next], belt[(j + n - 1) % n])
        const slope = sub(above[j], below[j])
        this.xyz.push(...belt[j])
        this.normal.push(...unit(cross(tangent, slope)))
        this.rgb.push(typeof paint === 'number' ? paint : paint(i, (j * tau) / n))
        if (i === 0) continue
        const a = start + (i - 1) * n + j,
          b = start + (i - 1) * n + next
        this.index.push(a, b, a + n, b, b + n, a + n)
      }
    }
  }
  loft(o: V, basis: Axes, profile: Ring[], paint: Paint, n = 18, squareness = 1) {
    const at = local(o, basis)
    const round = (v: number) => (squareness === 1 ? v : Math.sign(v) * Math.abs(v) ** squareness)
    this.rings(
      profile.length,
      n,
      (i, a) => {
        const [y, w, d = w, z = 0, x = 0] = profile[i]
        return at(
          x + round(Math.sin(a)) * Math.max(0.001, w),
          y,
          z + round(Math.cos(a)) * Math.max(0.001, d),
        )
      },
      paint,
    )
  }
  ball(o: V, r: number | V, c: number, basis = identity, n = 12) {
    const [x, y, z] = typeof r === 'number' ? [r, r, r] : r
    const rows = 1 + Math.ceil(n * 0.6)
    const profile: Ring[] = Array.from({ length: rows }, (_, i) => {
      const a = Math.PI * (i / (rows - 1) - 0.5)
      return [y * Math.sin(a), x * Math.cos(a), z * Math.cos(a)]
    })
    this.loft(o, basis, profile, c, n)
  }
  // The profile positions on a limb are fractions of its bone length.
  limb(a: V, b: V, profile: Ring[], c: Paint, hint: V = Z, n = 12) {
    const v = sub(b, a),
      d = len(v)
    if (d < 0.001) return
    this.loft(
      a,
      orient(v, hint),
      profile.map(([t, ...r]) => [t * d, ...r]),
      c,
      n,
    )
  }
  // The two limbs share a circular joint ring and carry one radial frame
  // through the bend, avoiding a visible seam when a knee or elbow flexes.
  chain(a: V, b: V, c: V, upper: Ring[], lower: Ring[], paint: number, front: V, n = 16) {
    const up = unit(sub(b, a)),
      down = unit(sub(c, b))
    const hinge = cross(up, down)
    let right = len(hinge) < 1e-3 ? orient(up, front)[0] : unit(hinge)
    if (dot(cross(right, up), front) < 0) right = mul(right, -1)
    const middle = unit(add(up, down))
    const joint = upper[upper.length - 1][1]
    const station = (o: V, axis: V, w: number, d = w, z = 0, x = 0) => {
      const forward = cross(right, axis)
      const at = local(add(o, mul(forward, z)), [right, axis, forward])
      return (t: number) => at(x + w * Math.sin(t), 0, d * Math.cos(t))
    }
    const stations = [
      ...upper.slice(0, -1).map(([t, ...r]) => station(mix(a, b, t), up, ...r)),
      // Sweep the outer elbow/knee round its hinge. A separate ball leaves
      // a sharp horizontal seam across bent joints, especially in profile.
      ...(dot(up, down) < 0.68
        ? [0, 0.23, 0.5, 0.77, 1].map((f) => station(b, unit(mix(up, down, f)), joint))
        : [station(b, middle, joint)]),
      ...lower.slice(1).map(([t, ...r]) => station(mix(b, c, t), down, ...r)),
    ]
    this.rings(stations.length, n, (i, t) => stations[i](t), paint)
  }
  rod(a: V, b: V, r: number, c: number, n = 8) {
    this.limb(
      a,
      b,
      [
        [0, 0],
        [0, r],
        [1, r],
        [1, 0],
      ],
      c,
      Z,
      n,
    )
  }
  // A continuous tube for fingers, seams, handles and hair. Parallel transport
  // of the radial frame avoids sudden twists when a path approaches vertical.
  path(points: V[], r: number | number[], c: number, n = 7) {
    if (points.length < 2) return
    let hint = Z
    const frames = points.map((p, i) => {
      const direction = sub(points[i + 1] || p, points[i - 1] || p)
      const frame = orient(len(direction) > 0.001 ? direction : Y, hint)
      hint = frame[2]
      return frame
    })
    this.rings(
      points.length,
      n,
      (i, t) => {
        const [x, , z] = frames[i]
        const width = typeof r === 'number' ? r : Math.max(0.001, r[i])
        return add(points[i], add(mul(x, width * Math.sin(t)), mul(z, width * Math.cos(t))))
      },
      c,
    )
  }
  block(o: V, half: V, c: number, basis = identity, round = 0.23) {
    const [x, y, z] = half,
      h = Math.min(x, y, z) * 0.32
    this.loft(
      o,
      basis,
      [
        [-y, 0, 0],
        [-y, 0.91 * x, 0.91 * z],
        [-y + h, x, z],
        [y - h, x, z],
        [y, 0.91 * x, 0.91 * z],
        [y, 0, 0],
      ],
      c,
      16,
      round,
    )
  }
}

export function ellipse(center: V, x: V, y: V, n = 32) {
  return Array.from({ length: n + 1 }, (_, i) =>
    add(add(center, mul(x, Math.cos((i * tau) / n))), mul(y, Math.sin((i * tau) / n))),
  )
}
