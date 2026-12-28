import { type Sculpt, tau } from './pose3d-mesh.ts'
import { len, sub, mix, type Rig, type V } from './pose3d-rig.ts'

type Panel = (height: number, angle: number, offset?: number) => V

// Equal angles bunch the beads at the narrow shoulders. Measure the bound
// edge once, then string the pearls at a constant distance around both sides.
export function pearlTrim(m: Sculpt, r: Rig, panel: Panel, edge: (t: number) => number) {
  const points: V[] = []
  const distance = [0]
  for (let i = 0; i <= 160; i++) {
    const angle = (tau * i) / 160
    const p = panel(edge(angle) - 0.32, angle, 0.55)
    if (i) distance.push(distance[i - 1] + len(sub(p, points[i - 1])))
    points.push(p)
  }
  m.path(points, 0.19, 0xdab98b, 5)
  const total = distance[distance.length - 1]
  const count = Math.round(total / 1.36)
  let j = 1
  for (let i = 0; i < count; i++) {
    const d = (total * i) / count
    while (j + 1 < distance.length && distance[j] < d) j++
    const t = (d - distance[j - 1]) / Math.max(1e-6, distance[j] - distance[j - 1])
    m.ball(mix(points[j - 1], points[j], t), 0.623, 0xfff6e7, r.body, 8)
  }
}

// Ivory, five-petalled motifs on a diagonal stem. All points are evaluated
// on the dressed surface so the appliqué follows the cut across body types.
export function floralTrim(m: Sculpt, r: Rig, panel: Panel) {
  const stem = (u: number, x = 0, y = 0, h = 0.6) =>
    panel(44.15 - 22.9 * u + y, 0.804 - u * 1.54 - Math.sin(u * Math.PI) * 0.061 + x / 15.2, h)
  m.path(
    Array.from({ length: 28 }, (_, i) => stem(i / 27)),
    0.21,
    0xe7ce9b,
    6,
  )
  const stitch = (u: number, a: number, size: number, leaf = false) => {
    const c = Math.cos(a),
      s = Math.sin(a)
    m.rings(
      6,
      8,
      (i, t) => {
        const f = i / 5
        const radius = Math.sin(f * Math.PI) ** 0.57
        const d = size * f
        const width = size * radius * (leaf ? 0.2 : 0.31 + 0.21 * f) * Math.sin(t)
        const height = leaf ? 0.68 : 0.93 - 0.28 * f
        return stem(
          u,
          c * d - s * width,
          s * d + c * width,
          height + radius * Math.cos(t) * (leaf ? 0.17 : 0.33),
        )
      },
      leaf ? 0xe3dbb5 : 0xfff5dd,
    )
  }
  const flowers = [0.072, 0.248, 0.485, 0.703, 0.914]
  flowers.forEach((u, i) => {
    const size = [1.77, 2.85, 3.04, 2.51, 1.76][i]
    for (let k = 0; k < 5; k++) stitch(u, (tau * k) / 5 + 0.27 * i, size)
    m.ball(stem(u, 0, 0, 1.12), size * 0.246, 0xe2aa52, r.body, 8)
    if (i + 1 < flowers.length) {
      const mid = (u + flowers[i + 1]) * 0.5
      stitch(mid, 1.89, 2.1, true)
      stitch(mid - 0.018, -1.02, 2.58, true)
    }
  })
}
