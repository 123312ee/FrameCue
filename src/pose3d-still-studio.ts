import type { V } from './pose3d-rig.ts'
import {
  Piece,
  ink,
  walnut,
  steel,
  mint,
  gold,
  brass,
  ivory,
  both,
  table,
  tripod,
} from './pose3d-still-kit.ts'

function flare(p: Piece, wide: number) {
  const brassTube = p.part([0, 0, 0], 0, 0, 0, wide / 8)
  brassTube.loft(
    [0, 0, 0],
    [
      [0, 2.35],
      [5, 2.65],
      [8, 3.21],
      [10.12, 4.2],
      [11.67, 6.04],
      [12.6, 8],
      [12.83, 7.94],
      [11.72, 5.68],
      [10.03, 3.74],
      [7.49, 2.69],
    ],
    gold,
    21,
  )
  brassTube.ring([0, 12.76, 0], [7.96, 0, 0], [0, 0, 7.96], 0.29, brass)
  brassTube.rod([0, 6.9, 0], [0, 7.52, 0], 2.77, 0x573522, 16)
}

export function sax(p: Piece) {
  tripod(p.part([0, 0, -6]), 35, 16)
  for (const side of both)
    p.path(
      [
        [0, 24, -6],
        [7 * side, 12, -4],
        [8 * side, 12, 5],
        [8 * side, 16, 5],
      ],
      1.1,
      ink,
    )
  const body = p.part([-6, 63, 0], 0, 0, 8)
  body.path(
    [
      [-13, 11, 0],
      [-8, 12, 0],
      [-4, 13, 0],
      [-1, 12, 0],
      [0, 9, 0],
      [0, 4, 0],
      [0, -36, 0],
      [1, -43, 0],
      [3, -47, 0],
      [7, -49.2, 0],
      [12, -49.6, 0],
      [16, -47.32, 0],
      [17.52, -42, 0],
      [18, -29, 0],
    ],
    [1.04, 1.04, 1.33, 1.38, 1.38, 1.52, 3.41, 3.48, 3.81, 4.06, 4.23, 4.44, 4.59, 4.82],
    gold,
    12,
  )
  body.path(
    [
      [-19, 9, 0],
      [-12, 11, 0],
      [-9.4, 11.9, 0],
    ],
    [0.78, 1.33, 1.29],
    ink,
    8,
  )
  const bell = body.part([18, -34, 0], 0, 17, 13)
  bell.loft(
    [0, 0, 0],
    [
      [0, 4.52],
      [13, 5.1],
      [16, 5.39],
      [20, 7.23],
      [22, 9.4],
      [22.2, 9.28],
      [19.1, 6.2],
      [15.42, 4.6],
      [7.3, 4.3],
    ],
    gold,
    21,
  )
  bell.ring([0, 22, 0], [9.32, 0, 0], [0, 0, 9.32], 0.4, brass)
  bell.rod([0, 6, 0], [0, 9, 0], 4.44, 0x6f3d19, 14)
  body.rod([2.47, -41, 3.06], [2.47, 2.3, 2.06], 0.37, brass)
  for (let i = 0; i < 13; i++) {
    const y = 2 - i * 3.42,
      z = 1.77 + i * 0.163
    body.rod([2.48, y, z], [-0.35, y - 0.79, z], 0.31, brass, 5)
    body.ball([-0.35, y - 0.82, z], [1.63, 1.63, 0.58], brass)
    if (i % 3 !== 2) body.ball([-0.35, y - 0.81, z + 0.57], [0.9, 0.9, 0.23], ivory, 6)
  }
  for (const h of [-38, -43]) body.rod([2.1, h, 0], [15.3, h, 0], 0.57, brass)
}

export function trumpet(p: Piece, h: number) {
  const top = table(p, h, 34, 14, true)
  const body = top.part([0, 7.13, 2])
  body.path(
    [
      [-25, 5, 0],
      [11, 5, 0],
      [15, 4.11, 0],
      [16.5, 2.23, 0],
      [16.5, -1.42, 0],
      [14.9, -4, 0],
      [10, -6.08, 0],
      [-15, -6.08, 0],
      [-18, -4.3, 0],
      [-18, 1.14, 0],
      [-16, 2.5, 0],
      [4, 2.51, 0],
      [10, 2.51, 0],
    ],
    1.04,
    gold,
    9,
  )
  body.rod([-30, 5, 0], [-24, 5, 0], 1.24, steel, 12)
  body.rod([-30.35, 5, 0], [-29.17, 5, 0], 2.2, steel, 12)
  body.rod([-10, 2.5, 0], [13, 2.5, 0], 1.62, gold, 12)
  flare(body.part([9, 2.5, 0], 0, 0, 90), 7.91)
  for (const x of [-8.6, -4.37, -0.14]) {
    body.rod([x, -6, 1], [x, 7.86, 1], 1.58, brass, 10)
    body.rod([x, 7, 1], [x, 10.21, 1], 0.69, steel)
    body.rod([x, 10, 1], [x, 10.64, 1], 1.52, ivory)
    body.path(
      [
        [x, -3, 1],
        [x - 2, -3, 3],
        [x - 2, 3, 3],
        [x, 4, 1],
      ],
      0.53,
      gold,
    )
  }
}
export function flute(p: Piece, h: number) {
  const top = table(p, h, 37, 11)
  top.rod([-33, 1.32, 5.5], [33, 1.32, 5.5], 1.28, steel, 14)
  for (const x of [-32, -14, 22, 31])
    top.rod([x - 0.41, 1.53, 5.5], [x + 0.41, 1.53, 5.5], 1.52, ivory, 13)
  top.rod([-11, 2.01, 6.67], [28, 2.01, 6.67], 0.27, steel)
  top.ball([-26.1, 2.57, 5.5], [1.91, 0.67, 1.51], steel)
  top.ball([-26.1, 3.22, 5.5], [0.63, 0.13, 0.61], ink, 6)
  for (let i = 0; i < 15; i++) {
    const x = -11 + i * 2.62
    top.rod([x, 2.1, 5.63], [x, 3.12, 5.63], 1.04, i % 2 ? ivory : steel, 9)
    top.rod([x, 2.86, 5.72], [x + 0.15, 2.07, 6.96], 0.21, steel, 5)
    top.ball([x, 3.18, 5.63], [0.47, 0.13, 0.47], ink, 6)
  }
}

export function telescope(p: Piece) {
  tripod(p, 101, 31, true)
  p.ball([0, 101, 0], 4.4, gold)
  const tube = p.part([0, 107, 0], 0, 0, 67)
  tube.loft(
    [0, 0, 0],
    [
      [-43, 1.87],
      [-36, 2.11],
      [-36, 3.38],
      [-24, 3.42],
      [-24, 4.71],
      [18, 5.78],
      [18, 6.67],
      [35, 6.74],
      [35, 7.31],
      [39, 7.33],
    ],
    gold,
    18,
  )
  for (const y of [-24, -2, 3.7, 18, 35])
    tube.rod(
      [0, y, 0],
      [0, y + 1.4, 0],
      y >= 35 ? 7.45 : y >= 18 ? 6.86 : 5.74,
      y > 0 ? walnut : 0x654122,
      16,
    )
  tube.rod([0, 38.91, 0], [0, 39.02, 0], 6.81, 0x24374d, 18)
  tube.rod([0, -45, 0], [0, -42.54, 0], 2.62, ink, 12)
  tube.rod([-8.61, -13, 0], [-8.61, 10.2, 0], 1.61, brass, 10)
  for (const y of [-10, 7]) tube.rod([-4.91, y, 0], [-8.61, y, 0], 0.79, walnut)
  p.rod([0, 101.72, 0], [0, 103.57, 0], 2.28, walnut)
  p.rod([0, 101, 0], [0, 101, 6.02], 1.28, gold)
  p.ball([0, 101, 6.42], 2.13, brass)
}

export function cameraStill(p: Piece, h: number, instant: boolean) {
  const base = table(p, h, 18, 12, true)
  const c = base.part([2.51, 0, 2.25], -9)
  if (instant) {
    c.box([0, 6.93, 0], [7.21, 6.93, 3.57], mint, 0.39)
    c.box([-4.14, 10.75, 3.36], [1.51, 1.39, 0.38], ink, 0.4)
    c.box([3.29, 10.77, 3.45], [2.42, 0.91, 0.26], ivory)
    c.ball([-5.31, 7, 3.41], [1.13, 1.13, 0.53], ivory)
    c.box([0, 13.86, 0], [4.81, 0.12, 0.18], ink)
  } else {
    c.box([0, 4, 0], [7.69, 4, 2.72], steel)
    c.box([0, 3.85, 0], [7.86, 3.18, 2.86], ink)
    c.loft(
      [0, 0, 0],
      [
        [7.26, 4.17, 2.24],
        [10.46, 2.33, 2.21],
        [10.47, 0],
      ],
      steel,
      9,
      0.19,
    )
    c.box([0, 10.41, 0], [1.59, 0.29, 1.81], ink)
    c.box([-5.53, 4.08, 1.66], [2, 3.14, 1.77], 0x3c3838, 0.63)
    for (const s of both) c.rod([s * 5.8, 7.63, 0], [s * 5.8, 9.31, 0], 1.57, ink, 12)
    c.ball([-5.74, 9.41, 0], [1.33, 0.29, 1.29], steel, 8)
  }
  const lens = c.part([0, instant ? 5.62 : 4.22, instant ? 3.21 : 2.21], 0, 90)
  const length = instant ? 2.46 : 5.9
  lens.rod([0, 0, 0], [0, length, 0], 3.69, ink, 18)
  lens.rod([0, length * 0.36, 0], [0, length * 0.55, 0], 3.76, instant ? ivory : steel, 18)
  lens.rod([0, length, 0], [0, length + 0.17, 0], 2.77, 0x405470, 16)
  lens.rod([0, length + 0.13, 0], [0, length + 0.28, 0], 1.92, 0x1f2436, 16)
  lens.ball([-1.23, length + 0.35, -1.11], [0.71, 0.11, 0.39], 0xb5d2ee, 8)
}

function roundStand(p: Piece, y: number) {
  p.loft(
    [0, 0, 0],
    [
      [0, 0],
      [0, 10],
      [1.51, 9.8],
      [2.17, 5.2],
      [2.17, 1.26],
      [y, 1.26],
    ],
    ink,
    18,
  )
  p.rod([0, 2.11, 0], [0, 3.51, 0], 1.75, steel)
}
export function headphones(p: Piece, h: number) {
  const base = table(p, h, 18, 12, true)
  roundStand(base, 22.5)
  base.rod([0, 22.46, -3.41], [0, 22.46, 3.41], 1.27, walnut)
  const band: V[] = Array.from({ length: 17 }, (_, i) => [
    11.33 * Math.cos((i * Math.PI) / 16),
    11.57 + 13.3 * Math.sin((i * Math.PI) / 16),
    0,
  ])
  base.path(band, 1.5, ink, 8)
  for (const z of both)
    base.path(
      band.map(([x, y]) => [x, y, z * 1.21]),
      0.8,
      0x403e43,
    )
  for (const s of both) {
    const at = base.part([s * 10.74, 7.69, 0], s * 16)
    at.rod([0, 1.74, 0], [s * 0.53, 5.35, 0], 1.05, steel)
    at.ball([0, 0, 0], [2.82, 5.73, 4.47], ink, 11)
    at.ball([-s * 2.51, 0, 0], [2.08, 5.77, 4.64], 0x444148, 12)
    at.ball([s * 2.51, 0, 0], [0.39, 3.78, 3.12], 0x625d59)
  }
}
export function microphone(p: Piece, h: number, stage: boolean) {
  if (stage) {
    p.contact([0, 0, 0], 20.8, 20.8, 0.41)
    p.loft(
      [0, 0, 0],
      [
        [0, 0],
        [0, 14],
        [1.61, 13.8],
        [3, 7.3],
        [3.5, 1.48],
        [84, 1.22],
        [85, 0.84],
        [122, 0.84],
      ],
      ink,
      18,
    )
    p.rod([0, 77, 0], [0, 82, 0], 1.68, 0x43424a)
    const mic = p.part([0, 122, 0], 0, 11, -18)
    mic.rod([0, -5, 0], [0, 11, 0], 1.53, ink)
    mic.rod([0, -0.84, 0], [0, 2.12, 0], 2.21, 0x4b4549)
    mic.rod([0, 9.23, 0], [0, 11.4, 0], 1.86, steel)
    mic.ball([0, 14, 0], [3.16, 3.77, 3.16], 0x353840, 15)
    for (let j = -4; j <= 4; j++) {
      const y = j * 0.72,
        r = 3.14 * Math.sqrt(1 - (y / 3.77) ** 2)
      mic.ring([0, 14 + y, 0], [r, 0, 0], [0, 0, r], j ? 0.08 : 0.23, 0x62626a, 16)
    }
    return
  }
  const base = table(p, h, 17, 12, true)
  roundStand(base, 11)
  base.path(
    [
      [-6.74, 23, 0],
      [-6.74, 16, 0],
      [-5.67, 13, 0],
      [-4.1, 11.2, 0],
      [0, 10.53, 0],
      [4.1, 11.2, 0],
      [5.67, 13, 0],
      [6.74, 16, 0],
      [6.74, 23, 0],
    ],
    0.81,
    steel,
    8,
  )
  base.rod([-7.82, 21, 0], [7.82, 21, 0], 0.94, ink)
  const mic = base.part([0, 21, 0], 0, -9)
  mic.box([0, 0, 0], [4.76, 7.93, 3.6], steel, 0.47)
  for (let j = -4; j <= 4; j++) {
    const y = j * 1.38
    for (const s of both)
      mic.path(
        [
          [s * 0.84, y, 3.67],
          [s * 3.23, y, 3.43],
          [s * 4.28, y, 2.55],
          [s * 4.58, y, 1.88],
        ],
        0.41,
        ink,
      )
  }
  mic.rod([0, -6.12, 3.62], [0, 6.09, 3.62], 0.57, ivory, 6)
}
