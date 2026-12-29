import { colorOf } from './pose3d-mesh.ts'
import type { Recipe } from './engine.ts'
import { local, clamp, mix, unit, sub, cross, perpendicular, type Leg, type V } from './pose3d-rig.ts'
import { dim, type Ring, type Sculpt } from './pose3d-mesh.ts'
import type { Clothes } from './pose3d-clothes.ts'
import { weaveTypes } from './pose3d-clothes-texture.ts'

const ivory = 0xfffaee,
  gold = 0xedba66
const signs = [-1, 1]
const round = (x: number) => Math.sign(x) * Math.abs(x) ** 0.78

// Use the shin basis for the sock or boot and the sole basis for the foot.
// They meet at the rig ankle even for lifted, crossed and pointed toes.
export function shoes(m: Sculpt, leg: Leg, c: Clothes, p: Recipe['parts'], f: number) {
  const { ankle, shoe, knee } = leg
  const { shoes: id, hosiery: sock } = p
  const at = local(ankle, shoe)
  const cloth = !id && c.clothFlats
  const color = cloth ? 0x29262e : c.leather
  const dark = dim(color, 0.62)
  const sport = id === 1 || id === 10 || id === 12
  const ankleBoot = id === 7 || id === 10
  const tall = id === 8
  const lace = sock === 8
  const soft = sock >= 8 && sock <= 10
  const cuff = lace && id === 2
  const lining = soft
    ? colorOf(c.sockColor, sock === 9 ? 0xb9b6b2 : cuff ? 0xf0e7dc : ivory)
    : c.stocking
  const neutral = id === 0 && c.swim
  const front = shoe[2]
  if ((!c.pants && soft) || ((!c.pants || c.skinny) && (ankleBoot || tall))) {
    const start = tall ? 0.13 : ankleBoot ? 0.72 : sock === 9 ? 0.51 : lace ? 0.78 : 0.83
    const r = (tall ? 6.45 : ankleBoot ? 4.78 : sock === 9 ? 5.78 : 4.18) * f
    const tint = tall || ankleBoot ? color : lining
    const marks = tall || ankleBoot ? dark : lace ? 0xe5d3ba : sock === 10 ? 0x243d65 : 0x887368
    const rows: Ring[] = [
      [start, r - 0.96],
      [start + 0.002, r + 0.17],
      [start + 0.043, r + 0.12],
      [start + 0.061, r - 0.11],
      ...(tall
        ? ([
            [0.33, 6.68 * f],
            [0.59, 5.49 * f],
            [0.78, 4.26 * f],
          ] as Ring[])
        : []),
      [0.96, (tall || ankleBoot ? 4.12 : 3.43) * f],
      [1, (tall || ankleBoot ? 4.17 : 3.41) * f],
    ]
    m.weave(
      ankleBoot || tall
        ? 0
        : cuff
          ? weaveTypes.rib
          : lace
            ? weaveTypes.lace
            : sock === 9
              ? weaveTypes.rib
              : 0,
      26,
      () => m.limb(knee, ankle, rows, tint, front, 12),
    )
    if (!m.envelope) {
      m.limb(
        knee,
        ankle,
        [
          [start + 0.028, r + 0.25],
          [start + 0.046, r + 0.24],
        ],
        marks,
        front,
        12,
      )
      if (sock === 10 && !tall && !ankleBoot)
        m.limb(
          knee,
          ankle,
          [
            [start + 0.004, r + 0.24],
            [start + 0.02, r + 0.24],
          ],
          marks,
          front,
          12,
        )
      if (lace && !tall && !ankleBoot) {
        // The scallop is part of the cuff, never glued to world up.
        const axis = unit(sub(ankle, knee))
        const ahead = perpendicular(axis, front)
        const across = cross(axis, ahead)
        m.weave(cuff ? weaveTypes.lace : 0, 28, () =>
          m.rings(
            4,
            36,
            (i, t) => {
              const wave = 0.5 + 0.5 * Math.cos(t * 12)
              const h = start + [-0.015, -0.024, -0.013, 0.019][i] * wave
              const w = r + [0.01, 0.33, 0.66, 0.31][i]
              return local(mix(knee, ankle, h), [across, axis, ahead])(
                w * Math.sin(t),
                0,
                w * Math.cos(t),
              )
            },
            ivory,
          ),
        )
      }
    }
  }
  const mary = id === 2,
    sling = id === 5
  const dress = mary || sling
  const heel = id === 4 ? 5.27 : sling ? 4.13 : mary ? 2.06 : id === 6 || c.boot ? 2.47 : 0
  const pointed = id === 4
  const low = !!heel && !pointed && !sling
  const sandal = id === 9 || id === 11
  const open = dress || id === 3 || pointed || sandal || cloth
  const closed = !open && !neutral
  const sole = sport ? 0xe3e0df : cloth ? 0x98826b : !id ? 0x9d8b78 : dark
  const length = id === 4 ? 18.4 : sling ? 17.82 : mary ? 17.13 : 17.26
  const thick = sport ? 1.83 : neutral ? 0.3 : sling ? 0.65 : mary ? 0.9 : 1.1
  const slope = (z: number) => {
    if (!dress) return heel * clamp((10 - z) / 10, 0, 1)
    const a = clamp((10.8 - z) / 11.2, 0, 1)
    return heel * a * a * (3 - 2 * a) + 0.46 * clamp((z - 12) / 5.8, 0, 1) ** 2
  }
  const n = m.envelope ? 10 : dress ? 12 : 14
  // Cross-sections along the foot axis. Heel lift tapers to zero at the
  // ball of the foot. The outsole and upper share identical contact curves.
  const line: [number, number, number][] = dress
    ? [
        [-5.36, 0.08, -0.97],
        [-4.93, 1.68, 0.21],
        [-4.19, 2.72, 0.79],
        [-3.15, 3.19, 1.46],
        [-1.29, 3.44, 1.61],
        [0.85, 3.48, 1.74],
        [2.68, 3.42, 1.54],
        [4.72, 3.36, 0.34],
        [6.31, 3.44, -0.68],
        [8.19, 3.63, -1.64],
        [9.73, 3.86, -2.26],
        [11.14, sling ? 3.97 : 4.09, -2.45],
        [12.52, sling ? 3.89 : 4.08, sling ? -2.83 : -2.58],
        [14.28, sling ? 3.47 : 3.77, sling ? -3.03 : -2.67],
        [15.58, sling ? 3.03 : 3.13, sling ? -3.29 : -2.97],
        [length - 0.69, sling ? 2.71 : 2.23, sling ? -3.61 : -3.27],
        [length - 0.28, sling ? 2.53 : 1.52, -3.97],
        [length - 0.11, sling ? 2.16 : 0.91, -4.43],
        [length, 0.04, -4.95],
      ]
    : [
        [-5.61, 0.08, -2.1],
        [-5.23, 2.16, 0.12],
        [-4.06, 3.44, 1.4],
        [-1, 3.88, 2.49],
        [2.55, 3.76, 2.24],
        [4.8, 3.77, 0.91],
        [7.74, 4.04, -0.45],
        [10, 4.46, -1.32],
        [12.15, 4.59, -1.65],
        [14.44, id === 4 ? 3.25 : 4.31, -1.74],
        [16.1, id === 4 ? 1.9 : 3.36, -2.22],
        [length - 0.18, id === 4 ? 0.71 : 1.72, -3.14],
        [length, 0.04, -4.4],
      ]
  const bottom = (z: number) => -6.89 + slope(z)
  if (!neutral) {
    m.rings(
      line.length,
      n,
      (i, t) => {
        const [z, w] = line[i]
        if (!i || i === line.length - 1) return at(0, bottom(z) + thick * 0.5, z)
        return at(
          (w + 0.17) * round(Math.sin(t)),
          bottom(z) + thick * (0.5 - 0.5 * round(Math.cos(t))),
          z,
        )
      },
      sole,
    )
    if (heel) {
      const h = sling ? 0.67 : mary ? 2.88 : low ? 3.42 : 0.84
      m.loft(
        at(0, 0, dress ? -2.07 : -2.23),
        shoe,
        [
          [-6.87, 0, 0, sling ? 0.78 : 0],
          [-6.86, h, h * 0.93, sling ? 0.78 : 0],
          [-6.38, h, h * 0.9, sling ? 0.71 : 0],
          [
            -6.18 + heel * 0.6,
            sling ? 1.02 : mary ? 2.97 : low ? 3.49 : 1.31,
            sling ? 1.04 : mary ? 2.64 : low ? 3.16 : 1.53,
            sling ? 0.34 : 0,
          ],
          [-5.73 + heel, dress ? 3.07 : 3.43, dress ? 2.78 : 3.1],
          [-5.71 + heel, 0],
        ],
        (i) => (i < 2 ? 0x30282d : dark),
        dress ? 10 : 12,
        0.56,
      )
    }
  }
  const foot = (i: number, t: number, extra: number) => {
    const [z, w, y] = line[i]
    const base = bottom(z) + thick - (dress ? 0.32 : 0.48)
    const rise = Math.max(0.04, y + (sport ? 0.52 : 0) + slope(z) * 0.22 - base)
    // Join the toe to the tip of the sole, even at a grazing angle.
    if (dress && i === line.length - 1) return at(0, bottom(z) + thick * 0.5, z)
    if (!i || i === line.length - 1) return at(0, (base + y) * 0.5, z + extra * (i ? 1 : -1))
    return at(
      Math.max(0.01, w + extra) * round(Math.sin(t)),
      base + (rise + extra) * (0.5 - 0.5 * round(Math.cos(t))),
      z + (dress ? 0 : extra * clamp((z - 5) * 0.3, -1, 1)),
    )
  }
  // Under a closed toe the lining can stop at the first complete row
  // of the vamp. Lightweight envelope views still need the whole outline.
  const body = closed || ((dress || cloth) && m.envelope) ? color : lining
  m.rings(
    dress && !m.envelope ? 13 : line.length,
    n,
    (i, t) => foot(i, t, dress ? -0.23 : open ? -0.16 : 0),
    id === 10 ? (i) => (i >= 9 ? ivory : color) : body,
  )
  const shaft = c.boot || id === 10 ? 4.24 : 3.26
  m.ball(ankle, [shaft, 3.5, shaft], closed ? color : lining, shoe, 10)
  if (neutral || m.envelope) return
  if (dress) return dressUpper(m, leg, color, mary, line.length, foot)
  if (open && !sandal) {
    // Low cut sides, a fitted counter and a rounded vamp leave a visible
    // opening for tights or socks on ballet flats and pumps.
    const edge = (i: number) => {
      const q = clamp((line[i][0] + 3.8) / 3.51, 0, 1) * clamp((11 - line[i][0]) / 3.18, 0, 1)
      return q * (id === 3 ? 1.97 : cloth ? 1.34 : 1.63)
    }
    m.rings(
      line.length,
      16,
      (i, t) => {
        const gap = edge(i)
        const a =
          t < Math.PI ? t * (1 - gap / Math.PI) : Math.PI + gap + (t - Math.PI) * (1 - gap / Math.PI)
        return foot(i, a, 0.19)
      },
      color,
    )
    if (cloth)
      for (const s of signs)
        m.path(
          line.slice(2, 10).map((_, i) => foot(i + 2, Math.PI + s * edge(i + 2), 0.21)),
          0.109,
          0x836954,
          5,
        )
  }
  const strap = (z: number, y: number, width: number, h: number, col: number, offset = 0) => {
    m.path(
      Array.from({ length: 9 }, (_, i) => {
        const a = (i * Math.PI) / 8
        return at(-Math.cos(a) * width, y + Math.sin(a) * h, z + Math.cos(a) * offset)
      }),
      0.58,
      col,
      6,
    )
  }
  if (id === 3) {
    for (const s of signs)
      m.path(
        [at(0, -0.61, 10.26), at(s * 1.76, 0.71, 9.72), at(s * 2.15, 0.1, 10.26), at(0, -0.85, 10.38)],
        0.36,
        ivory,
        5,
      )
    m.ball(at(0, -0.41, 10.13), 0.57, gold, shoe, 7)
  }
  if (id === 6) {
    strap(6.7, -2.8, 4, 3.72, dark)
    m.block(at(0, 1.04, 6.51), [2.34, 0.36, 1.19], gold, shoe)
    m.block(at(0, 1.39, 6.51), [1.76, 0.17, 0.63], color, shoe)
  }
  if (id === 9) for (const s of signs) strap(10, -4.72, 4.18, 3.93, color, s * 2.11)
  if (id === 11)
    for (let j = 0; j < 5; j++)
      strap(7.76 + j * 0.93, -4.67, 4.18, 4.92 - 0.31 * j, j % 2 ? ivory : color)
  if (sport || id === 7 || (!id && !cloth)) {
    const lace = id === 7 ? 0x9d9a97 : id === 1 || !id ? 0xbeb7a6 : ivory
    for (let j = 0; j < 4; j++) {
      const y = 2.91 - j * 0.92,
        z = 3.63 + j * 1.63
      m.path([at(-2.47, y - 0.73, z - 0.56), at(0, y, z), at(2.47, y - 0.98, z + 0.56)], 0.35, lace, 6)
    }
    if (id === 12)
      for (const s of signs)
        m.path(
          [
            at(s * 3.53, -0.71, -3.24),
            at(s * 3.83, -3.36, 2.67),
            at(s * 4.34, -1.76, 7.62),
            at(s * 4.49, -3.5, 11.4),
          ],
          0.67,
          0x467398,
          7,
        )
  }
  if (id === 4 || id === 7) {
    const shine = 0xa1a2b3
    m.path(
      [at(-2.76, -1.71, 14.33), at(-1.64, -1.56, 14.57), at(0.17, -1.62, 14.67)],
      [0.08, 0.27, 0.04],
      shine,
      5,
    )
  }
}

function dressUpper(
  m: Sculpt,
  leg: Leg,
  color: number,
  mary: boolean,
  rows: number,
  foot: (i: number, t: number, extra: number) => V,
) {
  const { shoe, side, ankle } = leg
  const at = local(ankle, shoe)
  // Trace both edges of the low-cut shoe on the same last as the
  // stocking. The hidden closing faces sit inside the foot.
  const arc = (t: number, n: number) => (t * n) / (Math.PI * (n - 1)) - 1
  const upper = (i: number, t: number, pad: number) => {
    const a = Math.floor(i)
    const v = foot(a, t, pad)
    return i === a ? v : mix(v, foot(a + 1, t, pad), i - a)
  }
  m.weave(weaveTypes.patent, 1, () => {
    m.rings(
      12,
      14,
      (i, t) => {
        const gap = mary
          ? [3, 2.82, 2.72, 2.45, 1.96, 1.69, 1.47, 1.29, 1.28, 1.42, 1.88, 1.94][i]
          : 1.09
        return foot(i, arc(t, 14) * gap, 0.04)
      },
      color,
    )
    // Curved opening over the toes. The vamp is complete at the front;
    // it meets the lower sides higher up toward the instep.
    m.rings(
      rows - 7,
      22,
      (i, t) => {
        const cut = (0.5 - 0.5 * Math.cos(t)) ** 3
        const start = 8.26 + (mary ? 2.35 : 2.54) * cut
        const row = i < 4 ? start + ((11 - start) * i) / 4 : i + 7
        return upper(row, t, i === 0 ? -0.05 : i === 1 ? 0.19 : 0.155)
      },
      color,
    )
    if (mary) {
      // One narrow strap follows the instep, with its buckle outside.
      m.rings(
        4,
        14,
        (i, t) => {
          const a = Math.PI + arc(t, 14) * 1.98
          const q = 7.21 + [-0.39, -0.31, 0.31, 0.39][i] + side * 0.18 * Math.sin(a)
          return upper(q, a, i === 0 || i === 3 ? 0.08 : 0.22)
        },
        color,
      )
    } else {
      // A slingback closes behind the heel, leaving the instep clear.
      const strap = [
        [-5.47, 0, 0.19],
        [-5.17, 1.87, 0.3],
        [-4.29, 2.91, 0.21],
        [-3.11, 3.32, 0.09],
        [-1.38, 3.61, -0.13],
        [0.22, 3.69, -0.44],
        [2.33, 3.51, -1.42],
        [4.24, 3.49, -2.57],
        [6.41, 3.39, -3.64],
        [8.83, 3.58, -4.5],
      ]
      m.rings(
        2 * strap.length - 1,
        6,
        (i, t) => {
          const j = i - strap.length + 1
          const [z, x, y] = strap[Math.abs(j)]
          const q = Math.min(1, Math.abs(j) * 0.4)
          return at(
            Math.sign(j) * (x - 0.18 * q * Math.sin(t)),
            y + 0.45 * Math.cos(t),
            z + (1 - q) * 0.19 * Math.sin(t),
          )
        },
        color,
      )
    }
  })
  if (mary) {
    const buckle = local(at(side * 3.71, -1.22, 5.48), shoe)
    m.path(
      [
        buckle(0, -0.65, -0.76),
        buckle(0, 0.65, -0.76),
        buckle(0, 0.65, 0.76),
        buckle(0, -0.65, 0.76),
        buckle(0, -0.65, -0.76),
      ],
      0.21,
      gold,
      6,
    )
    m.rod(buckle(0, 0.06, -0.71), buckle(0, 0.06, 0.21), 0.14, gold, 5)
  } else m.ball(at(side * 3.78, -0.13, -1.38), [0.21, 0.48, 0.56], gold, shoe, 7)
}
