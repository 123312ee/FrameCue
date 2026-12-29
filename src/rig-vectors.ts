// Shared by the card rig, IK and camera. Independent of data and scene modules.
export const cameraDistance = 342
export type V = [number, number, number]
export type Axes = [V, V, V]
export const X: V = [1, 0, 0],
  Y: V = [0, 1, 0],
  Z: V = [0, 0, 1]
export const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const mul = (a: V, t: number): V => [a[0] * t, a[1] * t, a[2] * t]
export const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a: V, b: V): V => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
export const len = (a: V) => Math.sqrt(dot(a, a))
export const unit = (a: V) => mul(a, 1 / (len(a) || 1))
export const mix = (a: V, b: V, t = 0.5) => add(a, mul(sub(b, a), t))
export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x))
export const rad = (x: number) => (x * Math.PI) / 180

// Right-handed frame. Positive tilt leans forwards. Roll bends to frame right.
export function axes(yaw = 0, tilt = 0, roll = 0): Axes {
  const c = Math.cos(rad(yaw)),
    s = Math.sin(rad(yaw))
  const x: V = [c, 0, -s],
    z: V = [s, 0, c]
  const up = add(mul(Y, Math.cos(rad(tilt))), mul(z, Math.sin(rad(tilt))))
  const right = sub(mul(x, Math.cos(rad(roll))), mul(up, Math.sin(rad(roll))))
  const front = cross(x, up)
  return [right, cross(front, right), front]
}
export const apply = ([x, y, z]: Axes, [a, b, c]: V): V => [
  x[0] * a + y[0] * b + z[0] * c,
  x[1] * a + y[1] * b + z[1] * c,
  x[2] * a + y[2] * b + z[2] * c,
]
export const local = (o: V, basis: Axes) => (x: number, y: number, z: number) =>
  add(o, apply(basis, [x, y, z]))
export function perpendicular(axis: V, hint: V) {
  const n = sub(hint, mul(axis, dot(axis, hint)))
  if (len(n) > 1e-6) return unit(n)
  return unit(cross(axis, Math.abs(axis[1]) > 0.95 ? X : Y))
}

// Two-link inverse kinematics. Project the pole vector onto the possible joint
// circle. Unreachable combinations keep the segment lengths and stop short.
export function bend(a: V, b: V, pole: V, l1: number, l2: number): [V, V] {
  const v = sub(b, a),
    d = clamp(len(v), Math.abs(l1 - l2) + 0.001, l1 + l2 - 0.02)
  const axis = len(v) > 1e-6 ? unit(v) : Y
  const u = (d * d + l1 * l1 - l2 * l2) / (2 * d)
  const r = Math.sqrt(Math.max(0, l1 * l1 - u * u))
  return [add(add(a, mul(axis, u)), mul(perpendicular(axis, pole), r)), add(a, mul(axis, d))]
}
