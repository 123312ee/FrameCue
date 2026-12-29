// Head accessories are modelled against the same head basis as the hair.
// No URLs, geometry or code from an imported card are interpreted.
import type { Recipe } from './engine.ts'
import { selected } from './accents.ts'
import { local, type Rig, type V } from './pose3d-rig.ts'
import { Sculpt, dim, tau, colorOf } from './pose3d-mesh.ts'
import { designFor, type Piece } from './closet.ts'

export function headpiece(r: Recipe) {
  const piece = r.closet?.pieces.hat
  if (piece) {
    const codes = new Map<string, number>([
      ['sun', 410],
      ['cap', 412],
      ['beret', 407],
      ['bucket', 411],
      ['band', 431],
      ['bow', 430],
      ['beanie', 413],
      ['pin', 422],
    ] as const)
    const form = designFor(piece).form
    return piece.id === 'h10' ? 405 : (codes.get(form) ?? 412)
  }
  const e = selected(r, 'accessory')
  const id = e && /^XC4\d\d$/.test(e.code) ? Number(e.code.slice(2)) : 0
  return id >= 405 && id <= 443 ? id : 0
}
export function coveredCrown(id: number) {
  return (id >= 405 && id < 420) || [432, 433, 437, 439, 440, 443].includes(id)
}

export function headwear(m: Sculpt, r: Rig, id: number, piece?: Piece) {
  const tint = (base: number) => colorOf(piece?.color, base)
  if (id < 405 || id > 443) return
  const { head, face } = r
  const at = local(head, face)
  const sides = [-1, 1]
  const gold = 0xd7a44c,
    pearl = 0xffefd8,
    jade = 0x337676,
    red = 0xc33932
  const stitches = m.envelope ? 14 : 24
  type Section = [height: number, radius: number, depth: number]
  const crown = (rows: Section[], c: number, offset = 0, lean = 0) => {
    m.rings(
      rows.length,
      stitches,
      (i, t) => {
        const [y, w, d] = rows[i]
        const x = w * Math.sin(t) + (offset * i) / (rows.length - 1)
        return at(x, y + lean * x, d * Math.cos(t) - 0.48)
      },
      c,
    )
  }
  const band = (y: number, w: number, d: number, h: number, c: number, slope = 0) => {
    if (m.envelope) {
      // Each half has its own depth in the flat export. A single band
      // would be sorted behind the crown in a low-angle view.
      for (const s of sides)
        m.rings(
          2,
          10,
          (i, t) => {
            const a = (Math.sin(t) * Math.PI) / 2
            const x = w * Math.sin(a)
            return at(x, y + i * h + slope * x, s * d * Math.cos(a) - 0.48)
          },
          c,
        )
      return
    }
    crown(
      [
        [y, w - 0.3, d - 0.3],
        [y, w, d],
        [y + h * 0.12, w + 0.13, d + 0.1],
        [y + h * 0.93, w + 0.09, d + 0.09],
        [y + h, w - 0.23, d - 0.25],
      ],
      c,
      0,
      slope,
    )
  }
  // Vary the brim continuously between front, sides and back. Both faces
  // have thickness, so the brim remains visible from directly underneath.
  const brim = (
    y: number,
    w: number,
    d: number,
    drop: number,
    up: number,
    c: number,
    slope = 0,
    drift = 0,
  ) => {
    const steps = [1, 0.61, 0, 0, 0.62, 1, 1]
    m.rings(
      steps.length,
      m.envelope ? 16 : 28,
      (i, t) => {
        const u = steps[i],
          x = Math.sin(t),
          z = Math.cos(t)
        const height = y + drop * u + up * x * x * u * u + drift * Math.sin(3 * t + 0.3) * u
        const xx = x * (9.71 + (w - 9.71) * u)
        return at(
          xx,
          height + xx * slope + (i < 3 || i === 6 ? 0.16 : -0.24),
          z * (10.91 + (d - 10.91) * u) - 0.4,
        )
      },
      c,
    )
  }
  const gem = (p: V, size: number, c: number) => m.ball(p, size, c, face, m.envelope ? 5 : 7)
  const bloom = (x: number, y: number, z: number, size: number, c: number, center = gold) => {
    const n = m.envelope ? 5 : 8
    for (let i = 0; i < n; i++) {
      const t = (i * tau) / n
      gem(
        at(x + size * 0.64 * Math.cos(t), y + size * 0.61 * Math.sin(t), z + 0.09 * Math.sin(3 * t)),
        size * 0.45,
        dim(c, 1 - (i % 2) * 0.14),
      )
    }
    gem(at(x, y, z + size * 0.39), size * 0.45, center)
  }
  const tassel = (x: number, y: number, z: number, l: number, c: number, base = gold) => {
    m.path([at(x, y, z), at(x, y - l, z)], 0.094, base, 5)
    for (let j = 0; j < 4; j++) gem(at(x, y - (l * (j + 0.5)) / 4, z), 0.31 + j * 0.036, c)
    gem(at(x, y - l, z), 0.48, base)
  }
  if (id === 405 || id === 406 || id === 418) {
    const cowboy = id === 418,
      fabric = tint(id === 405 ? 0x433f43 : cowboy ? 0xc38f61 : 0xb88154)
    const ribbon = id === 405 ? 0x201f25 : 0x553221,
      lean = -0.052
    brim(
      5.43,
      cowboy ? 17.01 : 14.08,
      cowboy ? 17.8 : 15.41,
      -0.97,
      cowboy ? 4.43 : 1.37,
      fabric,
      lean,
      0.13,
    )
    const rows: Section[] = [
      [5.44, 10.12, 11.45],
      [6.5, 10.05, 11.38],
      [10.15, 9.66, 10.9],
      [13.78, 9.13, 10.37],
      [15.17, 8.34, 9.94],
      [15.65, 6.69, 8.01],
      [15.17, 5.17, 6.05],
      [14.42, 1.58, 3.11],
      [14.3, 0.02, 0.02],
    ]
    m.rings(
      rows.length,
      m.envelope ? 16 : 28,
      (i, t) => {
        const [y, w, d] = rows[i]
        const f = Math.cos(t),
          x = w * Math.sin(t)
        const pinch = Math.max(0, 1 - Math.abs(i - 4) * 0.37) * Math.max(0, f) ** 5
        return at(x * (1 - 0.31 * pinch), y + lean * x - 0.89 * pinch, d * f - 1.67 * pinch - 0.48)
      },
      fabric,
    )
    band(5.61, 10.19, 11.53, cowboy ? 1.04 : 2.21, ribbon, lean)
    const buckle = at(-7.32, 7.04, 7.85)
    m.ball(buckle, [1.29, 0.84, 0.67], dim(ribbon, 1.33), face, 9)
    gem(at(-7.48, 7.15, 8.29), 0.324, gold)
  } else if (id === 407 || id === 408 || id === 437) {
    const c = tint(id === 407 ? 0xa3302b : id === 408 ? 0x222328 : 0x232842)
    const lean = id === 437 ? 0.023 : -0.111
    band(4.91, 9.98, 11.28, 2.16, dim(c, 0.78), lean)
    crown(
      [
        [6.11, 9.8, 11.16],
        [6.98, 11.76, 12.38],
        [8.15, 12.96, 12.61],
        [10.55, 12.24, 12.16],
        [12.96, 9.01, 9.87],
        [14.3, 5.06, 5.41],
        [14.86, 0.02, 0.02],
      ],
      c,
      id === 437 ? 0 : 1.62,
      lean,
    )
    if (id === 437) gem(at(0, 16.36, 0), 2.56, red)
    else m.path([at(1.62, 14.06, -0.4), at(1.85, 15.89, -0.39)], 0.35, c)
  } else if (id === 410 || id === 411 || id === 416 || id === 432) {
    const straw = id === 410,
      bucket = id === 411,
      veil = id === 432
    const c = tint(straw ? 0xd4aa72 : bucket ? 0xaca07f : veil ? 0x252430 : 0x852332)
    brim(
      5.47,
      straw ? 20.4 : veil ? 18.91 : bucket ? 15.7 : 13.53,
      straw ? 21.5 : veil ? 19.17 : bucket ? 16.87 : 14.18,
      veil ? -0.08 : bucket ? -3.58 : straw ? -1.64 : -1.04,
      0.46,
      c,
      -0.023,
      straw ? 1.124 : 0.22,
    )
    if (bucket)
      crown(
        [
          [5.42, 10.32, 11.53],
          [7.04, 10.21, 11.36],
          [13.63, 9.31, 10.33],
          [14.08, 8.84, 9.63],
          [14.41, 0.01, 0.01],
        ],
        c,
      )
    else
      crown(
        [
          [5.31, 10.45, 11.71],
          [8.12, 10.41, 11.63],
          [11.28, 9.74, 11.21],
          [13.24, 8.13, 9.62],
          [14.76, 6, 6.8],
          [15.81, 2.86, 3.07],
          [16.04, 0.04, 0.04],
        ],
        c,
      )
    band(5.72, 10.51, 11.76, bucket ? 0.58 : 2.36, bucket ? dim(c, 0.84) : 0x29232a)
    if (id === 416) bloom(-7.8, 6.78, 7.85, 1.69, 0x292128, 0xb98b47)
    if (veil) {
      for (const s of sides)
        for (let j = 0; j < 7; j++) {
          const t = j * 0.34 + 1.04
          m.path(
            [
              at(s * 18.45 * Math.sin(t), 5.42, 18.82 * Math.cos(t)),
              at(s * 19.26 * Math.sin(t), -19.6, 18.9 * Math.cos(t)),
            ],
            0.09,
            0x483e49,
          )
        }
    }
  } else if (id === 412 || id === 420) {
    const c = tint(id === 412 ? 0x252e49 : 0xf4f0e5)
    if (id === 412) {
      crown(
        [
          [4.11, 10.65, 11.7],
          [7.83, 10.19, 11.48],
          [11.78, 9.33, 10.3],
          [14.19, 7.14, 7.53],
          [15.43, 4.23, 4.52],
          [15.74, 0.01, 0.01],
        ],
        c,
      )
      gem(at(0, 15.64, -0.34), 0.695, c)
      for (let i = 0; i < 6; i++) {
        const t = (i * Math.PI) / 3
        m.path(
          [
            [10.63, 4.6, 11.78],
            [10.25, 7.87, 11.53],
            [9.42, 11.77, 10.42],
            [7.16, 14.21, 7.64],
            [4.35, 15.49, 4.61],
            [0.015, 15.78, 0.015],
          ].map(([x, y, z]) => at(x * Math.sin(t), y, z * Math.cos(t) - 0.42)),
          0.061,
          dim(c, 1.29),
          5,
        )
      }
    }
    band(4.12, 10.7, 11.78, 2.58, c)
    m.rings(
      5,
      m.envelope ? 14 : 42,
      (i, t) => {
        const x = Math.sin(t) * [0, 9.78, 10.14, 9.83, 0][i]
        return at(
          x,
          4.04 - 0.021 * x * x + 0.16 * i - 0.38 * Math.cos(t),
          10.88 + Math.cos(t) * [0, 7.89, 7.95, 7.89, 0][i],
        )
      },
      c,
    )
  } else if (id === 413 || id === 439 || id === 443) {
    const c = tint(id === 413 ? 0xc58729 : id === 439 ? 0x238286 : 0x503a30)
    const ys = [3.6, 4.1, 7.64, 11.1, 14.41, 16.47, 17.22, 17.41]
    m.rings(
      ys.length,
      m.envelope ? 16 : 76,
      (i, t) => {
        const d = [1, 1.01, 1, 0.94, 0.764, 0.493, 0.241, 0.002][i] * (1 + 0.013 * Math.cos(t * 32))
        return at(10.72 * d * Math.sin(t), ys[i], 11.69 * d * Math.cos(t) - 0.4)
      },
      (i, t) =>
        id === 439
          ? [0x366a7a, 0xe9cfaa, 0xc14c41, 0x225869][(i + Math.round(Math.cos(13 * t)) + 4) % 4]
          : c,
    )
    band(3.32, 10.97, 11.99, 3.75, id === 443 ? 0x968e89 : dim(c, 0.95))
    if (id !== 413)
      for (const s of sides) {
        m.ball(at(s * 9.31, 0.99, 0.43), [2.59, 6.81, 6.82], id === 443 ? 0x9c928b : c, face, 12)
        if (id === 439) tassel(s * 10.18, -5, 1.05, 9.77, red, c)
      }
  } else if (id === 433 || id === 440) {
    const c = id === 433 ? 0xbc8758 : 0xe7d1a8
    crown(
      [
        [4.17, 19.78, 20.25],
        [4.57, 19.92, 20.35],
        [16.67, 5.26, 5.58],
        [20.11, 0.32, 0.32],
      ],
      c,
    )
    for (const s of sides)
      m.path(
        [at(s * 13.01, 9, 1.43), at(s * 7.5, -5.7, 3.84), at(0, -13.3, 6)],
        0.25,
        id === 440 ? 0x96afbd : 0x593620,
      )
  } else if (id === 430 || id === 431) {
    const c = tint(id === 430 ? 0x8b2336 : 0x26385f)
    if (piece?.id === 'h06' || piece?.id === 'h05') {
      const back = piece.id === 'h06'
      const x = back ? 0 : -8,
        y = back ? 3 : 9,
        z = back ? -11 : 6
      for (const s of sides) {
        m.ball(at(x + s * 2.13, y, z), [2.93, 2.1, 0.92], c, r.face, 9)
        if (back)
          m.path(
            [
              at(0, y, z),
              at(s * 3.6, -2.3, z),
              at(s * 4.74, -12, z - 1),
              at(s * 3.4, -19 + s * 2, z - 1),
            ],
            [0.76, 1.18, 0.91, 0.2],
            c,
            7,
          )
      }
      m.ball(at(x, y, z), 1.37, dim(c, 0.86), r.face, 8)
      if (back) return
    }
    band(3.33, 10.38, 11.65, 2.31, c)
    for (let i = -4; i <= 4; i++)
      gem(
        at(10.55 * Math.sin(i * 0.24), 4.52 + 0.29 * Math.cos(i * 2), 11.89 * Math.cos(i * 0.24) - 0.38),
        i ? 0.16 : 0.6,
        id === 430 ? gold : pearl,
      )
  } else if (id === 429) {
    m.block(at(0, 10.43, -2.89), [21.11, 4.27, 2.14], 0x2c222b, face)
    m.path([at(0, 11.14, 0), at(0, 11.92, 7.67)], 0.42, 0x582935, 6)
    for (const s of sides) {
      m.path([at(s * 8.12, 13, 0.06), at(s * 14, 10.98, 0.06), at(s * 17, 11.96, 0.06)], 0.19, gold, 5)
      bloom(s * 15.4, 11.26, 0.38, 1.77, 0xb15068, pearl)
    }
    bloom(0, 11.92, 7.67, 3.41, 0xe798a7)
    tassel(19, 6.66, -2, 15.33, red)
  } else if (id === 421) {
    band(5.33, 10.3, 11.82, 3.97, 0x98642f)
    band(6.24, 10.47, 11.94, 1.96, jade)
    for (let i = -2; i <= 2; i++) {
      const y = 10.44 + (2 - Math.abs(i)) * 2.12
      const x = 4.84 * i,
        z = 10.47 - i * i * 1.24
      const base = at(10.28 * Math.sin(i * 0.568), 8.42, 11.71 * Math.cos(i * 0.568) - 0.48)
      m.path([base, at(x, y, z)], 0.325, gold, 6)
      bloom(x, y, z, 2.68, gold, i % 2 ? jade : red)
    }
    for (const s of sides) {
      m.path([at(s * 9.08, 8.24, 1.8), at(s * 11.61, 8.24, 3.87)], 0.23, gold, 5)
      for (let j = 0; j < 3; j++)
        tassel(s * (10.01 + 0.76 * j), 8.24, 2 + j * 0.85, 10.11 - j * 1.37, pearl)
    }
  } else if (id === 422 || id === 423 || id === 428 || id === 434) {
    const stem = tint(id === 423 ? 0xcbd4d9 : gold)
    for (const s of id === 423 || id === 422 ? [-1] : sides) {
      if (id === 434) {
        bloom(s * 8.64, 3.19, 3.84, 2.65, 0xe99aa5, pearl)
        continue
      }
      const n = id === 428 ? 4 : 2
      for (let i = 0; i < n; i++) {
        const x = s * (10.79 - i * 0.87),
          y = 5.38 + 2.65 * i
        m.path([at(s * 3.14, 3.71, 3.37), at(x, y, 3.88)], 0.177, stem)
        bloom(x, y, 3.91, 1.66, stem, id === 423 ? jade : red)
      }
      if (id !== 428)
        for (let i = 0; i < 3; i++)
          tassel(s * (10.04 + 0.76 * i), 5.4, 4.41, 8.1 - i * 1.59, id === 423 ? jade : red, stem)
    }
  }
}
