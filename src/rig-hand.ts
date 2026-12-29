import type { Arm } from './pose3d-rig.ts'
import { editedFingers, curlOf, digits } from './rig-edits.ts'
import { add, bend, cross, len, local, mix, mul, rad, sub, unit, type V } from './rig-vectors.ts'

// Thumb, index, middle, ring, little. Four joints per digit plus the wrist
// form the same OpenPose-21 hand that is swept into the visible mesh.
export function fingerPaths(a: Arm): V[][] | undefined {
  const d = a.adjusted
  if (!d || !editedFingers(d)) return
  const basis: [V, V, V] = [cross(a.forward, a.inside), a.forward, a.inside]
  const point = local(a.palm, basis)
  const s = -a.side
  const pinch = d.shape === 6,
    heart = d.shape === 7
  const fan = (d.shape === 2 ? 11 : d.shape === 4 ? 17 : 3.3) + (d.splay || 0)
  const paths = digits.slice(1).map((key, i) => {
    const u = curlOf(d, key) / 100
    const lengths = [
      [3.17, 2.27, 1.71],
      [3.56, 2.64, 1.9],
      [3.28, 2.47, 1.75],
      [2.56, 1.85, 1.56],
    ][i]
    const y = [2.73, 3, 2.8, 2.22][i]
    const spread = d.shape === 4 && i < 2 ? (i ? 2 - fan : fan) : (1.5 - i) * fan
    const z = (1 - u) * rad(spread)
    let p = point(s * (1.5 - i) * 1.49, y, 0)
    const joints = [p]
    const pitch = [72 * u, 160 * u, 214 * u]
    for (let j = 0; j < 3; j++) {
      const t = rad(pitch[j])
      const side = s * Math.sin(z) * Math.cos(t)
      const v = add(
        mul(basis[0], side),
        add(mul(basis[1], Math.cos(z) * Math.cos(t)), mul(basis[2], Math.sin(t))),
      )
      p = add(p, mul(v, lengths[j]))
      joints.push(p)
    }
    return joints
  })
  const u = curlOf(d, 'thumb') / 100
  const thumb = [
    point(s * 1.67, -1.95, 0.2),
    point(s * (3.98 - u * 0.47), -0.23, 1.65 * u),
    point(s * (5.3 - u * 2.8), 1.56 + u * 0.58, 0.34 + 3.08 * u),
    point(s * (6.03 - u * 6.27), 3.49 + u * 0.49, 0.39 + 3.64 * u),
  ]
  if ((pinch || heart) && d.thumb === undefined && d.index === undefined) {
    if (pinch) {
      paths[0] = [
        point(s * 2.22, 2.73, 0),
        point(s * 2.1, 5.8, 0.75),
        point(s * 2.4, 6.21, 3),
        point(s * 2.7, 5.41, 4.4),
      ]
      thumb[2] = point(s * 3.8, 2.03, 3.1)
      thumb[3] = point(s * 3.05, 4.22, 4.32)
    } else {
      paths[0] = [
        point(s * 2.25, 2.7, 0),
        point(s * 1.94, 5.53, 0.29),
        point(s * 3.71, 7.03, 0.3),
        point(s * 5.07, 7.83, 0.57),
      ]
      thumb[1] = point(s * 3.35, 0.2, 1.4)
      thumb[2] = point(s * 2.79, 3.45, 2.1)
      thumb[3] = point(s * 1.13, 6.19, 1.97)
    }
  }
  if (d.thumbYaw || d.opposition) {
    const theta = rad(d.thumbYaw || 0),
      phi = rad(d.opposition || 0)
    for (let i = 1; i < thumb.length; i++) {
      const v = sub(thumb[i], thumb[0])
      const dot = (axis: V) => v[0] * axis[0] + v[1] * axis[1] + v[2] * axis[2]
      const x = s * dot(basis[0]),
        y = dot(basis[1]),
        z = dot(basis[2])
      const v1 = x * Math.cos(theta) - y * Math.sin(theta)
      const v2 = x * Math.sin(theta) + y * Math.cos(theta)
      const v3 = v1 * Math.sin(phi) + z * Math.cos(phi)
      const v4 = v1 * Math.cos(phi) - z * Math.sin(phi)
      thumb[i] = local(thumb[0], basis)(s * v4, v2, v3)
    }
  }
  if (d.touch) meet(thumb, paths[d.touch - 1])
  return [thumb, ...paths]
}

// Each pad touches the opposing one at a small offset from its tip centre.
// Intersect the two fingers' reachable volumes, then solve two links on
// each side. An extreme user-selected curl can still separate the pads.
function meet(thumb: V[], finger: V[]) {
  const normal = unit(sub(finger[3], thumb[3]))
  const pad = mul(normal, 0.52)
  let contact = mix(thumb[3], finger[3])
  const links = (p: V[], offset: V) => {
    const a = p[1],
      pole = sub(p[2], a)
    const first = len(pole),
      last = len(sub(p[3], p[2]))
    return () => {
      const [b, c] = bend(a, add(contact, offset), pole, first, last)
      p[2] = b
      p[3] = c
      contact = sub(c, offset)
    }
  }
  const aim = links(thumb, mul(pad, -1)),
    curl = links(finger, pad)
  for (let i = 0; i < 4; i++) {
    aim()
    curl()
  }
}
