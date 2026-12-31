import type { Guide } from './shot-guide.ts'
import { cameraDistance, type V } from './rig-vectors.ts'

// COCO visibility in saved gestures means "inside the sensor". A projected
// wrist can still be behind the wearer. Keep that information in prose only.
const cached = new WeakMap<Guide, boolean[]>()
function covered(g: Guide, position: V) {
  const {
    projection: { screen: s, project },
    mesh: { index },
  } = g
  const [x, y, k] = project(position)
  if (x < 0 || y < 0 || x >= g.w || y >= g.h) return false
  // Reject self-occlusion by skin, a sleeve or a held stem near the palm.
  // Interpolate reciprocal depth in screen space, as in the rasterizer.
  const limit = 1 / (1 / k - 9 / cameraDistance)
  for (let t = 0; t < index.length; t += 3) {
    const a = index[t] * 3,
      b = index[t + 1] * 3,
      c = index[t + 2] * 3
    if (s[a + 2] < limit && s[b + 2] < limit && s[c + 2] < limit) continue
    if (
      x < Math.min(s[a], s[b], s[c]) ||
      x > Math.max(s[a], s[b], s[c]) ||
      y < Math.min(s[a + 1], s[b + 1], s[c + 1]) ||
      y > Math.max(s[a + 1], s[b + 1], s[c + 1])
    )
      continue
    const ux = s[b] - s[a],
      uy = s[b + 1] - s[a + 1],
      vx = s[c] - s[a],
      vy = s[c + 1] - s[a + 1]
    const det = ux * vy - uy * vx
    if (Math.abs(det) < 1e-7) continue
    const u = ((x - s[a]) * vy - (y - s[a + 1]) * vx) / det,
      v = (ux * (y - s[a + 1]) - uy * (x - s[a])) / det
    if (u >= 0 && v >= 0 && u + v <= 1 && (1 - u - v) * s[a + 2] + u * s[b + 2] + v * s[c + 2] > limit)
      return true
  }
  return false
}

export function hiddenPalms(g: Guide) {
  const old = cached.get(g)
  if (old) return old
  // A proxy test of the contact area, never a claim about individual fingers.
  const masks = g.rig.arms.map((a) => covered(g, a.palm))
  cached.set(g, masks)
  return masks
}
