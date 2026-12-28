import { tau } from './pose3d-mesh.ts'
import type { V } from './pose3d-rig.ts'
import { Piece, ink, walnut, mint, steel, brass, ivory, both, table } from './pose3d-still-kit.ts'

export function bicycle(p: Piece) {
  const tyre = 0x38383c,
    frame = 0x70bcaf,
    leather = 0x98512d,
    axle = 50
  for (const side of both) {
    const wheel = p.part([side * axle, 32, 0])
    wheel.contact([0, -32, 0], 14, 11, 0.39)
    const center: V = [0, 0, 0]
    wheel.ring(center, [30.41, 0, 0], [0, 30.41, 0], 1.59, tyre, 44)
    wheel.ring(center, [28.8, 0, 0], [0, 28.8, 0], 0.8, steel, 44)
    wheel.rod([0, 0, -4.6], [0, 0, 4.6], 1.67, steel)
    const arc = (r: number, a: number, z: number): V => [r * Math.cos(a), r * Math.sin(a), z]
    for (let i = 0; i < 20; i++) {
      const a = (tau * i) / 20
      wheel.path([arc(1.01, a + 0.28, i % 2 ? 3 : -3), arc(28.92, a, 0)], 0.165, 0xa8b2b5, 4)
    }
    const guard = Array.from({ length: 22 }, (_, i) =>
      arc(33.12, side > 0 ? 0.69 + 0.102 * i : 0.34 + 0.126 * i, 0),
    )
    wheel.path(guard, 0.99, frame)
    for (const z of both) {
      wheel.rod([0, 0, z * 2.99], [guard[0][0], guard[0][1], z * 0.91], 0.34, steel, 5)
      wheel.ball([0, 0, z * 4.6], 0.93, ink, 6)
    }
  }
  for (const s of both) {
    const fork = p.part([0, 0, s * 3.74])
    fork.rod([-50, 32, 0], [-8, 28, 0], 1.06, frame)
    fork.rod([-50, 32, 0], [-18, 73, -s * 3.43], 1.06, frame)
    fork.path(
      [
        [50, 32, 0],
        [45, 40, 0],
        [37, 66, -s * 1.52],
      ],
      [0.99, 1.38, 1.71],
      frame,
    )
    fork.path(
      [
        [-53, 33, 0],
        [-52, 69, s * 1.64],
        [-29, 69, s * 1.64],
      ],
      0.56,
      steel,
    )
    fork.rod([-66, 69, s * 1.64], [-23, 69, s * 1.64], 0.71, steel)
  }
  for (const x of [-66, -56, -44, -32]) p.rod([x, 69, -5.38], [x, 69, 5.38], 0.64, steel)
  p.rod([-53, 33, 4], [-32, 69, 5.38], 0.61, steel)
  p.ball([-65.9, 68.7, 0], [1.04, 1.51, 2.42], 0xb3362d)
  p.rod([-8, 28, 0], [-19, 75, 0], 1.81, frame)
  p.rod([-19, 75, 0], [-21, 83, 0], 1.08, steel)
  p.path(
    [
      [-8, 28, 0],
      [3, 31, 0],
      [13, 36, 0],
      [23, 45, 0],
      [36.3, 68, 0],
    ],
    2.12,
    frame,
    9,
  )
  p.path(
    [
      [-12.1, 46, 0],
      [1, 46, 0],
      [13, 51, 0],
      [24, 61, 0],
      [33.84, 76, 0],
    ],
    1.22,
    frame,
  )
  p.rod([37, 65, 0], [32, 81, 0], 2.09, frame, 10)
  p.rod([32, 81, 0], [29.6, 91.3, 0], 1.32, steel)
  p.rod([29.6, 91.3, 0], [36, 93, 0], 1.32, steel)
  for (const s of both) {
    p.path(
      [
        [36, 93, 0],
        [35, 94, 8 * s],
        [32, 98, 16 * s],
        [27, 99, 22 * s],
        [19, 99, 23 * s],
      ],
      1.18,
      steel,
    )
    p.rod([25, 99, 22 * s], [14, 98.5, 23 * s], 1.67, leather)
  }
  // Raised rear of the saddle, front light, chain ring and opposing cranks.
  const saddle = p.part([-21, 84, 0], 0, 0, 90)
  saddle.loft(
    [0, 0, 0],
    [
      [-10, 0.1, 0.34, 0, -1.12],
      [-8, 2.16, 7.74, 0, -0.64],
      [-5, 2.48, 9.05],
      [1, 2.37, 7.91],
      [6, 1.63, 3.75],
      [12, 1.51, 3.28],
      [14, 1.21, 2.53],
      [15, 0.21, 0.21],
    ],
    leather,
    14,
    0.71,
  )
  p.rod([-24, 81.84, 0], [-13, 82.23, 0], 0.73, steel)
  p.ball([30.13, 98.14, 17.09], [2.16, 2.11, 1.98], brass)
  p.path(
    [
      [25, 99, 22],
      [34, 95, 19],
      [44, 88, 12],
      [46, 81, 6],
      [40, 77, 3],
      [33, 76, 1],
    ],
    0.31,
    ink,
    5,
  )
  p.path(
    [
      [25, 99, -22],
      [27, 94, -22],
      [26, 86, -13],
      [26, 80, -7],
      [33, 75, -2],
    ],
    0.31,
    ink,
    5,
  )
  p.rod([32.4, 74, 0], [39.2, 73, 0], 0.91, steel)
  p.ball([39.1, 73, 0], [3.85, 3.52, 3.37], steel)
  p.ball([42.36, 73, 0], [1.12, 2.73, 2.73], ivory)
  p.rod([-8, 28, -6], [-8, 28, 6], 2.72, steel, 12)
  p.ring([-8, 28, 5.41], [8.27, 0, 0], [0, 8.27, 0], 1.04, steel)
  for (let i = 0; i < 5; i++) {
    const a = (i * tau) / 5
    p.rod([-8, 28, 5.4], [-8 + 8.13 * Math.cos(a), 28 + 8.13 * Math.sin(a), 5.4], 0.64, steel, 5)
  }
  p.ring([-50, 32, 5.41], [4.26, 0, 0], [0, 4.26, 0], 0.86, ink)
  for (const s of both) {
    p.rod([-50, 32 + s * 4.25, 5.42], [-8, 28 + s * 8.27, 5.42], 0.41, ink, 4)
    p.rod([-8, 28, s * 6], [-8 + s * 11.13, 28 - s * 8, s * 6], 1.03, steel)
    p.box([-8 + s * 11.13, 28 - s * 8, s * 10], [3.43, 0.95, 4.17], ink)
  }
  p.contact([-23, 0, -19], 6, 5, 0.28)
  p.rod([-15, 28, -3], [-23, 0.85, -19], 0.79, steel)
  p.ball([-23, 0.85, -19], [1.39, 0.85, 1.58], ink, 7)
}

export function racket(p: Piece) {
  p.contact([0, 0, 0], 19, 17, 0.43)
  p.box([0, 1.3, 0], [12.41, 1.3, 11.3], walnut)
  for (const s of both) p.rod([s * 3.76, 1.8, -4], [s * 3.76, 23, 1], 1.32, walnut)
  p.rod([-4, 21, -1.05], [4, 21, -1.05], 1.19, ink)
  const rac = p.part([0, 2.67, 7.2], 0, -14, -6)
  rac.rod([0, 0, 0], [0, 19, 0], 1.86, ink, 10)
  rac.rod([0, 0.35, 0], [0, 1.94, 0], 2.14, brass)
  for (let i = 0; i < 7; i++)
    rac.ring([0, 4 + i * 2.14, 0], [1.92, 0, 0], [0, 0, 1.92], 0.17, 0x76624f, 12)
  for (const s of both)
    rac.path(
      [
        [0, 18, 0],
        [s * 2.81, 23, 0],
        [s * 10.35, 36.66, 0],
      ],
      1.01,
      ink,
    )
  rac.ring([0, 48, 0], [13.1, 0, 0], [0, 17.26, 0], 1.25, ink, 34)
  rac.ring([0, 48, 0.85], [13.11, 0, 0], [0, 17.25, 0], 0.31, brass, 34)
  for (let i = -8; i <= 8; i++) {
    const k = i / 9,
      b = Math.sqrt(1 - k * k)
    rac.path(
      [
        [b * 13.1, 48 + k * 17.26, 0],
        [-b * 13.1, 48 + k * 17.26, 0],
      ],
      0.17,
      0xf5db7a,
      4,
    )
    rac.path(
      [
        [k * 13.1, 48 + b * 17.26, 0],
        [k * 13.1, 48 - b * 17.26, 0],
      ],
      0.17,
      0xf5db7a,
      4,
    )
  }
}

export function skateboard(p: Piece) {
  const top: V[] = [
    [-38, 13, 0],
    [-37.1, 12.5, 0],
    [-35, 11.4, 0],
    [-31, 9.55, 0],
    [-27, 8.81, 0],
    [-22, 8.7, 0],
    [22, 8.7, 0],
    [27, 8.81, 0],
    [31, 9.55, 0],
    [35, 11.4, 0],
    [37.1, 12.5, 0],
    [38, 13, 0],
  ]
  const deck = p.part([0, 0, 0], 0, 0, 90)
  for (const j of [0, 1]) {
    deck.loft(
      [0, 0, 0],
      top.map(([x, y], i) => [
        x,
        j ? 0.26 : 0.76,
        [0.1, 4.44, 7.06, 9.63, 10.1, 10.23, 10.23, 10.1, 9.63, 7.06, 4.44, 0.1][i],
        0,
        -y - j * 0.86,
      ]),
      j ? ink : 0xcf9455,
      14,
      0.27,
    )
  }
  for (const s of both) {
    const x = s * 23.9
    p.contact([x, 0, 0], 15, 14, 0.38)
    for (const a of both)
      for (const z of both) p.ball([x + a * 2.56, 9.87, z * 3.78], [0.55, 0.22, 0.55], steel, 6)
    p.box([x, 6.19, 0], [3.14, 1.79, 4.15], steel)
    p.rod([x, 3.21, -9.4], [x, 3.21, 9.4], 0.97, steel)
    for (const z of both) wheel(p, [x, 3.21, z * 8.32], 3.21, ivory)
  }
}
function wheel(p: Piece, c: V, r: number, color: number) {
  const hub = p.part(c, 0, 90)
  hub.loft(
    [0, 0, 0],
    [
      [-1.81, 0],
      [-1.81, r * 0.79],
      [-1.43, r],
      [1.43, r],
      [1.81, r * 0.79],
      [1.81, 0],
    ],
    color,
    14,
  )
  hub.rod([0, -1.93, 0], [0, 1.93, 0], r * 0.49, ink, 12)
  hub.rod([0, -2.05, 0], [0, 2.05, 0], r * 0.27, steel, 10)
}

export function surfboard(p: Piece) {
  p.contact([0, 0, 0], 35, 26, 0.38)
  p.box([0, 2, 0], [24, 2, 14], walnut)
  for (const s of both) {
    p.path(
      [
        [s * 13, 3, -13],
        [s * 13, 19, -11],
        [s * 13, 27, -8],
      ],
      1.85,
      walnut,
    )
    p.rod([s * 13, 3, 8], [s * 13, 12, 7], 1.21, ink)
  }
  const deck = p.part([0, 4.15, 0], 0, -8, 2)
  deck.loft(
    [0, 0, 0],
    [
      [0, 1, 1],
      [1, 12, 2],
      [9, 17, 2.35],
      [39, 21, 2.65],
      [78, 24, 3.14],
      [112, 24.75, 3.27],
      [138, 22, 2.69],
      [158, 16.84, 2.11],
      [170, 11, 1.78],
      [176, 6, 1.26],
      [178, 0.02, 0.02],
    ],
    mint,
    22,
    0.76,
  )
  deck.path(
    [
      [0, 1, 2.2],
      [0, 39, 2.83],
      [0, 100, 3.23],
      [0, 138, 2.87],
      [0, 170, 1.92],
      [0, 177, 0.94],
    ],
    0.54,
    ivory,
  )
}

export function skate(p: Piece, h: number) {
  const top = table(p, h, 20, 14, true)
  for (const x of both) for (const z of both) wheel(top, [x * 8.33, 3.31, z * 4.96], 3.31, 0xef95a8)
  top.box([0, 5.4, 0], [10.43, 1.26, 3.15], steel)
  top.box([-7.6, 8.13, 0], [4.58, 1.81, 4.12], walnut)
  top.box([0.38, 9.64, 0], [13.1, 0.96, 4.75], 0xae693f, 0.39)
  top.ball([1.31, 12.91, 0], [12.41, 3.53, 4.84], 0xfff8ee, 16)
  top.loft(
    [0, 0, 0],
    [
      [10, 7.2, 4.54, 0, -5.1],
      [14, 7.91, 4.84, 0, -4.62],
      [18, 6.7, 4.11, 0, -5.18],
      [21, 5.84, 4.22, 0, -5.89],
      [30, 5.2, 4.31, 0, -6.21],
      [30.1, 0, 0, 0, -6.21],
    ],
    0xfff8ee,
    14,
  )
  top.ball([-6.34, 30, 0], [4.53, 0.42, 3.72], 0xd59698, 12)
  for (let j = 0; j < 6; j++) {
    const x = 5.89 - (12.6 * j) / (j + 3),
      y = 15.63 + j * 2.21
    for (const s of both) top.ball([x - 1.63, y, s * 3.65], 0.39, brass, 6)
    top.path(
      [
        [x - 1.49, y, -3.69],
        [x + 0.14, y + 0.43, 0],
        [x - 1.49, y, 3.69],
      ],
      0.28,
      0xdc9193,
    )
  }
  top.rod([11.17, 9.51, 0], [13.43, 4.97, 0], 1.72, 0xfdacb8, 10)
}
