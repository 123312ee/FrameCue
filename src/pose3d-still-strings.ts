import { dim, tau } from './pose3d-mesh.ts'
import {
  Piece,
  ink,
  walnut,
  brass,
  ivory,
  both,
  gold,
  steel,
  red,
  tripod,
  table,
} from './pose3d-still-kit.ts'

type Edge = [number, number][]
// Half silhouettes traced from the lower block up to the neck. Ribs, binding,
// arched soundboard and back are one continuous shell around each outline.
const cello: Edge = [
  [0, 0],
  [5, 0.28],
  [10, 1.1],
  [14.8, 3.15],
  [17.7, 5.9],
  [19.84, 9.7],
  [20.53, 14.25],
  [20.16, 18.6],
  [18.66, 22.6],
  [16.5, 25.6],
  [15.61, 28.1],
  [16, 30.18],
  [13.11, 29.61],
  [11.52, 30.94],
  [10.53, 33.5],
  [10.01, 36.9],
  [10.28, 40.42],
  [11.09, 43.5],
  [12.56, 45.6],
  [14.69, 46.1],
  [13.83, 48.12],
  [14.76, 51.38],
  [15.63, 55.2],
  [15.45, 59.73],
  [14.34, 63.5],
  [12.24, 66.7],
  [9.1, 69.15],
  [5.2, 70.85],
  [0, 71.56],
]
function shell(p: Piece, right: Edge, depth: number, color: number, trim: number) {
  const edge = right.concat(
    right
      .slice(1, -1)
      .reverse()
      .map(([x, y]) => [-x, y] as [number, number]),
  )
  const mid = right[right.length - 1][1] * 0.5
  const rim = [
    [-depth, 0.001],
    [-depth, 0.97],
    [-depth, 1.014],
    [-depth + 0.52, 1],
    [depth - 0.53, 1],
    [depth, 1.021],
    [depth + 0.22, 1],
    [depth + 0.42, 0.968],
    [depth + 0.69, 0.89],
    [depth + 0.94, 0.64],
    [depth + 1.03, 0.001],
  ]
  p.mesh.rings(
    rim.length,
    edge.length,
    (j, a) => {
      const [x, y] = edge[Math.round((a / tau) * edge.length) % edge.length]
      const [z, k] = rim[j]
      return p.at([x * k, mid + (y - mid) * k, z])
    },
    (j, a) => {
      if (j === 6 || j === 2) return trim
      if (j === 4 || j === 3 || j === 5) return dim(color, 0.66)
      const edgeTint = j === 7 ? 0.72 : j === 8 ? 0.96 : 1.12
      const grain = 0.026 * Math.sin(a * 9) + 0.047 * Math.cos(a * 4)
      const sheen = j === 8 ? 0.21 * Math.max(0, -Math.cos(a * 2 + 0.9)) ** 6 : 0
      return dim(color, edgeTint + grain + sheen)
    },
  )
  p.path(
    [...edge, edge[0]].map(([x, y]) => [x * 0.968, mid + (y - mid) * 0.968, depth + 0.49]),
    0.17,
    dim(color, 0.53),
    5,
  )
}

function cradle(p: Piece, base: number, post: number, span: number) {
  const back = base > 10 ? -12 : -8
  tripod(p.part([0, 0, back], base > 10 ? -34 : 0), post, base > 10 ? 16.5 : 16)
  for (const s of both) {
    p.path(
      [
        [0, base + 3, back],
        [span * s, base + 1.7, back + 4],
        [span * s, base + 1.7, 10],
        [span * s, base + 4.6, 11],
      ],
      1.06,
      ink,
    )
    p.path(
      [
        [0, post - 2, back],
        [span * s * 0.55, post - 2, back],
        [span * s * 0.55, post - 2, back + 6],
      ],
      1.11,
      ink,
    )
  }
}

export function bowed(p: Piece, violin: boolean) {
  const size = violin ? 0.51 : 1
  const base = violin ? 21 : 16
  if (violin) {
    // The bow reaches the floor next to the shorter violin rest.
    const bow = p.part([14, 0, 10], 0, -8, -6)
    bow.path(
      [
        [0, 0.38, 0],
        [0, 5, 0],
        [1.05, 45, 0],
        [0, 71, 0],
        [-1.62, 72, 0],
      ],
      0.36,
      walnut,
    )
    bow.rod([-1.38, 4, 0], [-1.38, 72, 0], 0.21, ivory, 5)
    bow.box([-0.45, 4, 0], [0.98, 2.3, 0.59], ink)
    bow.contact([0, 0, 0], 3, 3, 0.23)
    bow.rod([0, 0.097, 0], [0, 1.22, 0], 0.53, steel)
    const rack = p.part([0, 0, -4])
    tripod(rack, 37, 14)
    for (const s of both)
      rack.path(
        [
          [0, 21, 0],
          [6 * s, 21.94, 2],
          [6 * s, 21.94, 12],
          [6 * s, 24, 13],
        ],
        0.73,
        ink,
      )
  } else cradle(p, base, 55, 10.7)
  const body = p.part([0, base, violin ? 3.2 : 5], 0, -9, violin ? -5 : 4.3, size)
  const maple = violin ? 0xbb5d20 : 0x93351f
  shell(body, cello, 5.84, maple, 0xde9c54)
  // Mortised neck, ebony fingerboard, carved scroll and opposed tuning pegs.
  body.loft(
    [0, 0, 0],
    [
      [66, 4.1, 4],
      [72, 3.35, 3, 1.84],
      [96, 2.13, 2.13, 4.89],
      [106, 2.32, 2.82, 3.17],
      [109, 1.82, 2.56, 2.2],
    ],
    maple,
    14,
  )
  body.loft(
    [0, 0, 0],
    [
      [47, 0, 0, 8.36],
      [47, 3.65, 1.04, 8.36],
      [73, 2.94, 0.81, 8.03],
      [98, 2.08, 0.74, 7.42],
      [98, 0, 0, 7.42],
    ],
    ink,
    12,
    0.39,
  )
  body.ball([0, 109.97, 2.75], [2.67, 3.4, 3.7], maple, 12)
  for (const s of both) {
    body.ball([2.4 * s, 110, 2.9], [0.84, 2.39, 2.39], dim(maple, 1.2))
    body.ball([3.13 * s, 110, 2.89], [0.48, 1.4, 1.41], walnut)
    body.path(
      [
        [s * 4.9, 38, 7.12],
        [s * 4.74, 38.97, 7.15],
        [s * 5.46, 39.8, 7.17],
        [s * 6.25, 39.3, 7.12],
        [s * 6.59, 37.9, 7.08],
        [s * 6.58, 32.07, 7.19],
        [s * 7.31, 28.94, 7.03],
        [s * 8.22, 28.09, 6.99],
        [s * 9.05, 28.45, 6.97],
        [s * 9.13, 29.61, 6.98],
      ],
      [0.67, 0.58, 0.42, 0.33, 0.55, 0.61, 0.43, 0.41, 0.51, 0.75],
      0x2a1213,
      6,
    )
    body.rod([s * 5.61, 33.7, 7.18], [s * 7.75, 34.52, 7.18], 0.25, 0x2a1213)
    body.rod([s * 2.62, 33, 6.43], [s * 2.87, 33, 11.02], 0.73, 0xe5ab64)
  }
  body.path(
    [
      [-4.81, 33, 10.7],
      [0, 33, 11.46],
      [4.81, 33, 10.7],
    ],
    0.7,
    brass,
    8,
  )
  body.loft(
    [0, 0, 0],
    [
      [0.1, 0.91, 0.51, 6.72],
      [9, 1.12, 0.87, 7.83],
      [18, 2.76, 1.1, 8.41],
      [21, 3.33, 1.09, 8.8],
      [21, 0, 0, 8.8],
    ],
    ink,
    12,
  )
  for (let j = 0; j < 4; j++) {
    const s = j % 2 ? 1 : -1,
      x = j - 1.5,
      h = 99 + j * 2.6
    body.rod([0, h, 4], [s * 5.88, h, 4], 0.61, ink, 6)
    body.ball([s * 6.53, h, 4], [1.31, 1.5, 0.86], ink)
    body.ball([x * 1.57, 19.5, 9.65], 0.42, steel, 6)
    body.path(
      [
        [x * 1.57, 19.5, 9.65],
        [x * 2.16, 33, 11.86 - 0.31 * x * x],
        [x * 0.92, 98, 8.32],
        [x * 0.88, h, 5.19],
      ],
      0.123,
      j % 2 ? steel : brass,
      4,
    )
  }
  if (violin) body.ball([-8, 6.41, 7.21], [7.71, 4.62, 1.6], ink)
  else {
    body.rod([0, -4.33, 0], [0, 1.04, 0], 0.74, steel)
    body.ball([0, -4.42, 0], [1.06, 1.13, 1.06], ink)
  }
}

const acoustic: Edge = [
  [0, 0],
  [6, 0.48],
  [11, 1.94],
  [16, 5.8],
  [18.2, 10.12],
  [18.59, 14.11],
  [17.38, 18.86],
  [13.28, 24.9],
  [11.83, 28.16],
  [11.81, 30.77],
  [13.8, 34.74],
  [14.6, 38.79],
  [13.55, 43.09],
  [11.17, 45.93],
  [6, 48.27],
  [0, 48.86],
]
const electric: Edge = [
  [0, 0],
  [6, 0.56],
  [11, 2.6],
  [14.67, 6.6],
  [15.58, 11.68],
  [14.94, 15.22],
  [12.62, 19.8],
  [11.37, 24.24],
  [12.17, 29.12],
  [14.76, 35.75],
  [14.42, 40.89],
  [12.87, 44.8],
  [10.65, 45.8],
  [9.41, 40.11],
  [7.52, 37.83],
  [4.1, 37.04],
  [2, 38.41],
  [0, 40.12],
]
const pear: Edge = [
  [0, 0],
  [6, 1.1],
  [10, 3.62],
  [14, 8.11],
  [15.67, 13.47],
  [16.04, 19.86],
  [14.86, 26.38],
  [12.48, 33.06],
  [8.5, 40.32],
  [5.7, 47.07],
  [3.06, 56.24],
  [0, 56.73],
]
export function plucked(p: Piece, kind: 'acoustic' | 'electric' | 'pipa') {
  const rock = kind === 'electric',
    pipa = kind === 'pipa'
  const base = 10
  cradle(p, base, 47, 8)
  const body = p.part([0, base, 3.4], 0, -9, rock ? 6 : pipa ? 0 : -4)
  const d = rock ? 2.2 : 4.1
  const face = d + 1.08
  shell(
    body,
    rock ? electric : pipa ? pear : acoustic,
    d,
    rock ? 0xb51f33 : pipa ? 0xdcac69 : 0xe6b472,
    rock ? 0x6b111d : ivory,
  )
  body.box([0, 60, 0.51], [2.3, 23.8, d - 0.31], walnut)
  body.box([0, pipa ? 69 : 61, d + 0.69], [2.68, pipa ? 12.65 : 20, 0.57], ink)
  const head = body.part([0, 80, 0.6], 0, -9)
  head.box([0, 7, 0], [3.39, 7.82, 1.55], pipa ? 0x412822 : walnut)
  if (pipa) head.ball([0, 14.88, 0], [3.91, 2.18, 2.75], walnut)
  for (const s of both)
    for (let j = 0; j < (pipa ? 2 : 3); j++) {
      const y = 3.21 + j * (pipa ? 6.8 : 3.89)
      head.rod([2.5 * s, y, 0], [5.05 * s, y, 0], 0.54, pipa ? walnut : steel)
      head.ball(
        [5.06 * s, y, 0],
        pipa ? [1.88, 1.18, 1.06] : [0.92, 1.17, 0.59],
        pipa ? walnut : steel,
        7,
      )
    }
  if (pipa) {
    for (let i = 0; i < 24; i++) {
      const y = 19 + i * 1.7 + i * i * 0.039
      body.box([0, y, face + 0.4], [6.1 - (3.46 * i) / 23, 0.37, 0.43], i < 19 ? 0xb47e44 : ivory)
    }
  } else {
    for (let i = 0; i < 16; i++)
      body.rod(
        [-2.64, 42 + 1.45 * i + i * i * 0.064, face + 0.26],
        [2.64, 42 + 1.45 * i + i * i * 0.064, face + 0.26],
        0.12,
        steel,
        4,
      )
    if (rock) {
      for (const y of [22, 32]) body.box([0, y, face + 0.38], [4.21, 1.85, 0.49], ink)
      for (const x of [8.6, 12.04]) body.ball([x, 12.6, face + 0.34], 0.97, gold)
    } else {
      body.ball([0, 30, face], [5.28, 5.28, 0.44], 0x281913, 16)
      body.ring([0, 30, face], [5.91, 0, 0], [0, 5.91, 0], 0.42, walnut)
      body.part([6.47, 24.46, face], 0, 0, 14).ball([0, 0, 0], [3.8, 6.46, 0.42], 0x4b2621)
    }
  }
  body.box([0, 13.07, face], [6.39, 1.76, 0.84], rock ? steel : walnut)
  body.box([0, 13.51, face + 0.75], [3.8, 0.29, 0.52], ivory)
  const n = pipa ? 4 : 6
  for (let i = 0; i < n; i++) {
    const x = (2 * i) / (n - 1) - 1
    body.path(
      [
        [x * 3.53, 13.42, face + 1.06],
        [x * 2.04, 80.29, face + 0.77],
        [x * 2.57, 90, 0.76],
      ],
      0.109,
      i % 2 ? steel : ivory,
      4,
    )
  }
}

export function zither(p: Piece, zheng: boolean) {
  const w = zheng ? 77 : 62,
    d = zheng ? 16 : 10.5
  const top = table(p, 69, w - 4, d + 1)
  top.box([0, 4, 0], [w, 4, d], zheng ? 0x853622 : 0x2e2225)
  top.box([0, 7.89, 0], [w - 7, 1.41, d - 0.71], zheng ? 0xd8a667 : 0x362c2d)
  for (const s of both) {
    top.box([s * (w - 7.3), 9.46, 0], [0.68, 1.18, d - 0.71], zheng ? 0x743423 : walnut)
    top.box([s * (w - 3), 8.44, 0], [2.56, 0.95, d - 0.63], zheng ? 0x843425 : 0x422623)
  }
  const count = zheng ? 21 : 7
  for (let i = 0; i < count; i++) {
    const k = i / (count - 1),
      z = (k * 2 - 1) * (d - 2)
    if (zheng) {
      const x = 28 - k * 57
      top.path(
        [
          [x - 1.5, 9, z],
          [x, 14.94, z],
          [x + 1.5, 9, z],
        ],
        [0.76, 0.56, 0.76],
        walnut,
        5,
      )
      top.path(
        [
          [-w + 7.3, 10.68, z],
          [x, 15.06, z],
          [w - 7.3, 10.68, z],
        ],
        0.105,
        ivory,
        4,
      )
    } else {
      top.rod([-w + 7, 10.65, z], [w - 7, 10.65, z], 0.13, ivory, 4)
      top.path(
        [
          [w - 7, 10.67, z],
          [w, 8.83, z],
          [w + 0.83, 7, z],
          [w + 0.84, -2 - i * 0.74, z],
        ],
        0.23,
        red,
      )
      top.rod([w + 0.84, -2 - i * 0.74, z], [w + 0.84, -10 - i * 0.79, z], 0.56, red)
    }
  }
  if (!zheng) for (let i = 0; i < 13; i++) top.ball([i * 7.58 - 45, 9.32, d - 1.9], 0.45, ivory, 5)
}
