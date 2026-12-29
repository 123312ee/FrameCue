import type { Clothes } from './pose3d-clothes.ts'
import { type Sculpt, colorOf, tau, dim } from './pose3d-mesh.ts'
import { type Rig, local, type V, add, sub, mul, mix, unit, perpendicular } from './pose3d-rig.ts'
import { pieceWeave } from './rig-clothes.ts'
import { designFor, type Piece } from './closet.ts'

// Position trim against the actual torso, including a raised shoulder and
// fitted seams. Only the suspended pieces respond to world-space gravity.
type Surface = (y: number, t: number, extra?: number) => V
const sides = [-1, 1]
const gold = 0xe5b862
export function wearAccessories(m: Sculpt, r: Rig, c: Clothes, surface: Surface, waistY: number) {
  const waist = c.beltPiece
  const n = m.envelope ? 14 : 40
  const around = (fn: (t: number) => V) => Array.from({ length: n + 1 }, (_, i) => fn((tau * i) / n))
  if (waist) {
    const y = c.coat ? 17.9 : waistY
    const color = colorOf(waist.color, 0x89634d)
    const sash = c.beltForm === 'sash',
      links = c.beltForm === 'chain'
    const h = sash || waist.id === 'l02' ? 1.82 : 1.04
    const lift = c.coat ? 1.6 : 1.06
    if (c.holdUps && c.brief && designFor(waist).name.includes('吊袜')) {
      // Straps follow each leg, including a bent thigh in a seated pose.
      for (const leg of r.legs) {
        const { hip, knee, side } = leg
        const axis = unit(sub(knee, hip))
        for (const direction of [1, -1]) {
          const face = perpendicular(axis, r.body[2])
          const welt = add(mix(hip, knee, 0.474), mul(face, direction * 8.14 * r.fit.legGirth))
          const a = side * (direction > 0 ? 0.63 : Math.PI - 0.63)
          m.path(
            [
              surface(y, a, lift + 0.48),
              surface(y * 0.4, a, lift + 0.24),
              surface(-0.4, a, lift + 0.26),
              welt,
            ],
            0.53,
            color,
            7,
          )
          m.ball(welt, 0.78, gold)
        }
      }
    }
    if (links) {
      for (const length of [1.1, 3.7]) {
        const chain = (t: number) => surface(y + 0.86 - length * (1 + Math.cos(t)) * 0.5, t, lift + 0.63)
        m.path(around(chain), 0.19, color, 6)
        if (!m.envelope)
          for (let i = 0; i < n; i++) {
            const a = (tau * i) / n
            m.ball(chain(a), 0.246, color, r.body, 6)
          }
      }
      if (waist.id === 'l08' && !m.envelope)
        for (let i = -9; i <= 3; i++) {
          const a = 0.115 * i
          const tail = surface(y - 2.82, a, lift + 0.73)
          m.path([tail, add(tail, [0, -5 + Math.abs(i + 3) * 0.5, 0])], 0.115, color, 5)
        }
    } else {
      m.weave(pieceWeave(waist) ?? 0, 78, () =>
        m.rings(
          5,
          n,
          (i, t) =>
            surface(y + [-h, -h * 0.94, 0, h * 0.94, h][i], t, lift + [0.05, 0.19, 0.24, 0.19, 0.05][i]),
          color,
        ),
      )
      if (sash) {
        const root = surface(y, 0.91, lift + 0.58)
        m.ball(root, [1.8, 1.4, 1.8], dim(color, 1.08), r.body, 10)
        for (const s of sides) {
          const a = 0.91 + s * 0.24
          m.path(
            [
              root,
              surface(y - 2.3, a, lift + 1.3),
              surface(y - 6.6, a + s * 0.16, lift + 1.72),
              surface(y - 11.66 + s * 3.1, a + s * 0.21, lift + 2.13),
            ],
            [1.24, 1.02, 1.25, 0.25],
            color,
            7,
          )
        }
      } else {
        m.block(
          surface(y, 0, lift + 0.35),
          [h * 1.25, h, 0.42],
          waist.id === 'l02' ? 0xd7d8dd : gold,
          r.body,
          0.18,
        )
        m.block(surface(y, 0, lift + 0.65), [h * 0.92, h * 0.72, 0.27], dim(color, 0.86), r.body, 0.12)
        if (waist.id === 'l07' && !m.envelope)
          for (let i = 0; i < n; i++)
            for (const s of sides)
              m.ball(surface(y + s * 0.5, (tau * i) / n, lift + 0.23), 0.139, 0xc1c3c5, r.body, 5)
      }
    }
  }
  const piece = c.neckPiece
  if (!piece) return
  const color = colorOf(piece.color, gold)
  const id = piece.id,
    form = c.neckForm
  const at = local(r.collar, r.body)
  if (form === 'choker' || form === 'scarf' || form === 'bow') {
    const h = form === 'scarf' ? 1.46 : form === 'bow' ? 0.6 : 0.76
    const radius = (c.stand ? 5.74 : 5.03) + (form === 'scarf' ? 0.84 : 0)
    const ring = (t: number) => at(radius * Math.sin(t), 5.61 - 0.69 * Math.cos(t), radius * Math.cos(t))
    const root = ring(0)
    m.weave(pieceWeave(piece) ?? 0, 34, () => m.path(around(ring), h, color, 9))
    if (form === 'choker') {
      m.ball(add(root, [0, 0, 0.56]), 0.62, gold, r.body, 9)
    } else if (form === 'bow' && id !== 'n10') {
      for (const s of sides)
        m.ball(at(s * 2.24, 4.78, radius + 0.56), [2.56, 1.98, 0.79], color, r.body, 10)
      m.block(at(0, 4.84, radius + 1.13), [1.12, 1.32, 0.72], dim(color, 0.84), r.body, 0.22)
    } else {
      const bow = form === 'bow',
        short = id === 'n08'
      const shift = bow ? 0 : 0.56
      const knot = ring(shift)
      m.ball(knot, bow ? 1.43 : 1.71, color, r.body, 9)
      for (const s of bow ? [1] : sides) {
        const length = bow ? 32 : short ? 8 + s * 1.83 : 23 + s * 5
        const run = Array.from({ length: 14 }, (_, i) => {
          const f = i / 13
          const a = bow ? 0 : shift + s * 0.16 * Math.sin(f * 2) - 0.14 * f
          return surface(50 - f * length, a, 1.26 + Math.sin(f * 9) * 0.39)
        })
        const widths = run.map((_, i) =>
          i === run.length - 1 ? 0.25 : bow ? 0.8 + i * 0.09 : id === 'n09' ? 2.84 : 1.21,
        )
        m.weave(pieceWeave(piece) ?? 0, 17, () => m.path([knot, ...run], [1.13, ...widths], color, 8))
      }
    }
    return
  }
  const beads = form === 'beads'
  const chain = (drop: number) =>
    around((t) => surface(50.83 - drop * Math.max(0, Math.cos(t)) ** 2, t, c.lapel ? 1.42 : 0.95))
  for (const drop of beads ? [5.68] : id === 'n05' ? [7.1, 11.25] : [8.27]) {
    const path = chain(drop)
    m.path(path, beads ? 0.29 : 0.146, beads ? dim(color, 0.84) : color, 6)
    if (beads) {
      if (!m.envelope)
        for (const [i, p] of path.entries())
          m.ball(
            p,
            0.58 + 0.073 * Math.cos(i * 2),
            id === 'n06' && i % 4 === 0 ? gold : color,
            r.body,
            7,
          )
    } else {
      const p = path[0]
      m.ball(add(p, [0, -0.87, 0.29]), [0.83, id === 'n02' ? 1.43 : 0.87, 0.53], color, r.body, 10)
    }
  }
}

export function earring(m: Sculpt, r: Rig, piece: Piece | undefined, s: number) {
  const form = piece && designFor(piece).form
  const color = colorOf(piece?.color, 0xe5b46a),
    id = piece?.id
  const origin = local(r.head, r.face)(s * 7.47, -3.06, 0.59)
  const at = (x: number, y: number, z: number) => add(origin, [s * x, y, z])
  if (!piece) {
    m.ball(origin, 0.385, color, r.face, 6)
    return
  }
  m.ball(origin, form === 'stud' ? 0.61 : 0.389, color, r.face, 8)
  if (form === 'hoop') {
    const angle = id === 'e05' ? tau * 0.77 : tau
    const radius = id === 'e09' ? 1.61 : 1.91
    const path = Array.from({ length: 25 }, (_, i) => {
      const a = (i * angle) / 24
      return at(Math.sin(a) * radius * 0.77, (Math.cos(a) - 1) * radius, Math.sin(a) * radius * 0.66)
    })
    m.path(path, id === 'e02' ? 0.139 : 0.266, color, 6)
    if (id === 'e09' && !m.envelope)
      for (let i = 0; i < 24; i += 2) m.ball(path[i], 0.305, dim(color, 0.85), r.face, 5)
  } else if (form === 'drop') {
    const end = at(0.26, -4.73, 0.18)
    m.path([origin, end], 0.115, id === 'e03' ? color : gold, 6)
    if (id === 'e07') {
      for (let i = -2; i <= 2; i++)
        m.path(
          [at(0.2, -1.12, 0.18), at(0.24 + 0.38 * i, -5.8 + Math.abs(i) * 0.32, 0.25)],
          [0.216, 0.071],
          color,
          5,
        )
    } else if (id === 'e10' || id === 'e03') {
      if (id === 'e10') m.block(at(0.24, -1.82, 0.24), [0.76, 0.72, 0.2], color, r.face, 0.11)
      m.block(end, id === 'e03' ? [0.48, 0.48, 0.41] : [1.13, 1.13, 0.24], color, r.face, 0.11)
    } else m.ball(end, [0.86, 1.53, 0.69], color, r.face, 7)
  } else if (id === 'e06' || id === 'e08') {
    for (let i = 0; i < 5; i++)
      m.ball(
        at(0.61 * Math.sin((tau * i) / 5), 0.61 * Math.cos((tau * i) / 5), 0.16),
        id === 'e06' ? 0.39 : 0.23,
        color,
        r.face,
        6,
      )
  }
}
