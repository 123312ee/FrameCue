/** Local centimetre coordinates for freestanding studio objects. Each part has
 * a fixed basis in the scene, so the same object is visible from every orbit. */
import { type Sculpt, type Ring, dim, ellipse, tau } from './pose3d-mesh.ts'
import { type V, type Axes, add, apply, axes, mul } from './pose3d-rig.ts'

export const ink = 0x26232b,
  gold = 0xd9a35c,
  brass = 0xf5c477,
  steel = 0xb7c2c7,
  walnut = 0x673c2b,
  ivory = 0xfbf0d6,
  mint = 0x79c8bc,
  red = 0xad302b,
  both = [-1, 1]

export type Contact = { point: V; a: number; b: number; alpha: number }
export class Piece {
  readonly contacts: Contact[]
  readonly mesh: Sculpt
  readonly center: V
  readonly basis: Axes
  readonly scale: number
  constructor(mesh: Sculpt, center: V, basis: Axes, scale = 1, contacts: Contact[] = []) {
    this.contacts = contacts
    this.mesh = mesh
    this.center = center
    this.basis = basis
    this.scale = scale
  }
  at(p: V) {
    return add(this.center, mul(apply(this.basis, p), this.scale))
  }
  part(p: V, yaw = 0, tilt = 0, roll = 0, scale = 1) {
    const basis = axes(yaw, tilt, roll).map((v) => apply(this.basis, v)) as Axes
    return new Piece(this.mesh, this.at(p), basis, this.scale * scale, this.contacts)
  }
  contact(p: V, a: number, b: number, alpha = 0.33) {
    const point = this.at(p)
    this.contacts.push({ point: [point[0], 0, point[2]], a: a * this.scale, b: b * this.scale, alpha })
  }
  rod(a: V, b: V, r: number, c: number, n = 8) {
    this.mesh.rod(this.at(a), this.at(b), r * this.scale, c, n)
  }
  path(points: V[], r: number | number[], c: number, n = 6) {
    this.mesh.path(
      points.map((v) => this.at(v)),
      typeof r === 'number' ? r * this.scale : r.map((x) => x * this.scale),
      c,
      n,
    )
  }
  ring(center: V, x: V, y: V, r: number, c: number, n = 24) {
    this.path(ellipse(center, x, y, n), r, c)
  }
  ball(p: V, r: V | number, c: number, n = 9) {
    this.mesh.ball(
      this.at(p),
      typeof r === 'number' ? r * this.scale : mul(r, this.scale),
      c,
      this.basis,
      n,
    )
  }
  box(p: V, half: V, c: number, round = 0.2) {
    this.mesh.block(this.at(p), mul(half, this.scale), c, this.basis, round)
  }
  loft(p: V, profile: Ring[], c: number, n = 16, round = 1) {
    const basis = this.basis.map((v) => mul(v, this.scale)) as Axes
    this.mesh.loft(this.at(p), basis, profile, c, n, round)
  }
}

// All plinths support their objects at local y = 0. The dark inlay just
// below the top plane keeps small still lifes legible on light backgrounds.
export function table(p: Piece, h: number, w: number, d: number, dark = false) {
  const wood = dark ? 0x433b39 : 0x916040
  p.box([0, h - 1.7, 0], [w, 1.7, d], wood, 0.14)
  p.box([0, h - 3.7, 0], [w - 0.9, 0.42, d - 0.9], dark ? gold : dim(wood, 0.72))
  for (const x of both)
    for (const z of both) {
      const at: V = [x * (w - 3.4), 0, z * (d - 3.4)]
      p.contact(at, 7, 7)
      p.loft(
        at,
        [
          [0, 0],
          [0, 1.48],
          [1.86, 1.5],
          [h - 6, 1.76],
          [h - 3.4, 2.02],
        ],
        dark ? ink : walnut,
        8,
        0.23,
      )
    }
  return p.part([0, h, 0])
}

export function tripod(p: Piece, height: number, radius: number, wood = false) {
  const color = wood ? walnut : ink
  const hinge = 0.71 * height
  p.rod([0, 0.72 * hinge, 0], [0, height, 0], wood ? 2.18 : 1.16, color)
  for (let j = 0; j < 3; j++) {
    const leg = p.part([0, 0, 0], j * 120)
    leg.path(
      [
        [0, hinge, 0],
        [0, hinge * 0.92, 2.2],
        [0, 1.55, radius],
      ],
      [1.9, wood ? 2.13 : 1.2, wood ? 1.57 : 1.06],
      color,
    )
    leg.contact([0, 0, radius], 6.7, 6.7)
    leg.ball([0, 1.52, radius], [1.54, 1.52, 1.76], ink, 6)
    if (wood) leg.rod([0, 0.72 * hinge, 0], [0, 0.72 * hinge, radius * 0.25], 0.71, gold)
  }
  p.rod([0, height - 3.1, 0], [0, height, 0], wood ? 2.72 : 1.59, wood ? gold : 0x51494a)
}

// Small floral reliefs on silk, lacquered wood and the folded paper canopy.
export function blossom(p: Piece, size: number, c: number, petals = 5) {
  for (let j = 0; j < petals; j++) {
    const a = (tau * j) / petals
    p.ball(
      [size * 0.51 * Math.cos(a), size * 0.51 * Math.sin(a), 0],
      [size * 0.45, size * 0.45, size * 0.09],
      j % 2 ? c : dim(c, 0.88),
      6,
    )
  }
  p.ball([0, 0, size * 0.08], [size * 0.34, size * 0.34, size * 0.09], brass, 6)
}
