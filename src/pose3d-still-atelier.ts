import { dim, tau } from './pose3d-mesh.ts'
import { rad, type V } from './pose3d-rig.ts'
import { Piece, walnut, brass, gold, ivory, red, both, table, blossom } from './pose3d-still-kit.ts'

const rosewood = 0x793423,
  leaf = 0x63754d
function tassel(p: Piece, length: number, c = red) {
  p.rod([0, 0, 0], [0, -length * 0.36, 0], 0.26, c, 5)
  p.ball([0, -length * 0.36, 0], 1.04, gold, 7)
  p.loft(
    [0, 0, 0],
    [
      [-length, 0],
      [-length, 1.14],
      [-length * 0.38, 0.59],
    ],
    c,
    8,
  )
}

export function parasol(p: Piece, paper: boolean) {
  // The canopy rim and the tip of the shaft rest on the same floor. Reverse
  // the facing for the hooked rain umbrella to show the inside and its ribs.
  const radius = paper ? 44 : 47,
    slope = rad(27),
    sign = paper ? -1 : 1
  const height = radius * Math.cos(slope) + 0.299
  const disc = p.part([0, height, 0], 0, sign * 27)
  const surface = (r: number) => -sign * 18 * (1 - r * r)
  const on = (r: number, t: number, d = 0): V => [
    radius * r * Math.cos(t),
    radius * r * Math.sin(t),
    surface(r) + d,
  ]
  const ribs = paper ? 24 : 8
  disc.mesh.rings(
    8,
    ribs * 4,
    (j, t) => {
      const k = 1 - j * 0.1427
      const groove = 1 - Math.cos(t * ribs)
      return disc.at(on(k - k ** 6 * groove * (paper ? 0.002 : 0.026), t, k * groove * 0.32))
    },
    (_, t) => dim(paper ? 0xcd3728 : 0xb72732, 0.93 + 0.09 * Math.cos(t * ribs)),
  )
  const edge: V[] = []
  for (let j = 0; j < ribs; j++) {
    const a = (tau * j) / ribs
    const joint = on(0.62, a, sign * 0.35)
    disc.path(
      [on(0, a), on(0.32, a, sign * 0.35), joint, on(0.83, a, sign * 0.35), on(1, a)],
      0.27,
      paper ? walnut : 0x534448,
      5,
    )
    disc.rod([0, 0, sign * 7.31], joint, 0.23, paper ? gold : ivory, 5)
    edge.push(on(1, a), on(paper ? 0.996 : 0.948, a + (tau * 0.5) / ribs, 0.62))
  }
  disc.path([...edge, edge[0]], 0.3, paper ? brass : 0x892632)
  const end = (height - (paper ? 1.04 : 1.54)) / Math.sin(slope)
  disc.contact([0, -radius, 0], 17, 12, 0.29)
  disc.contact([0, 0, sign * end], 8, 6, 0.26)
  disc.rod([0, 0, -sign * 21.3], [0, 0, sign * end], paper ? 1.04 : 0.78, paper ? walnut : 0x54505a)
  if (paper) {
    // Paint on the convex surface, following the same radial curvature.
    const point = (x: number, y: number): V => [x, y, surface(Math.hypot(x, y) / radius) + 0.52]
    disc.path(
      [point(-40, -10), point(-26, -8), point(-17, 0), point(-15, 13), point(-6, 21)],
      [1.1, 0.8, 0.56, 0.41, 0.17],
      walnut,
    )
    disc.path([point(-23, -6), point(-13, -5), point(4, 1)], [0.69, 0.51, 0.17], walnut)
    for (const [x, y, s] of [
      [-31, -7, 3.53],
      [-18, 1, 4.53],
      [-17, 11, 3.15],
      [-8, 20, 3.76],
      [-7, -3, 2.73],
      [4, 1, 2.51],
    ])
      blossom(disc.part(point(x, y), x * 0.93, y * -0.89), s, ivory)
  } else {
    disc.path(
      [
        [0, 0, end - 13],
        [0, 0, end - 2],
        [1.5, 0, end],
        [5.8, 0, end],
        [8.3, 0, end - 3],
        [8.32, 0, end - 7],
      ],
      1.54,
      walnut,
      9,
    )
  }
}
export function fan(p: Piece, h: number, folding: boolean) {
  const top = table(p, h, 23, 11)
  top.box([0, 1.27, 0], [12, 1.27, 6], rosewood)
  for (const s of both) {
    top.path(
      [
        [s * 8, 2, -4],
        [s * 8, 10, -3],
        [s * 7.1, 16, -2],
        [s * 7.1, 16, 3],
        [s * 7.1, 18.1, 3],
      ],
      0.79,
      walnut,
    )
  }
  if (folding) {
    const paper = top.part([0, 2.51, 2], 0, -9)
    for (let i = -10; i <= 10; i++) {
      const rib = paper.part([0, 0, 0], 0, 0, i * 6.33)
      rib.loft(
        [0, 0, 0],
        [
          [12, 0.73, 0.22],
          [31, 1.83, 0.22],
        ],
        i % 2 ? 0xe1c99d : ivory,
        8,
        0.08,
      )
      rib.rod([0, 0, 0.36], [0, 30.85, 0.36], i % 10 ? 0.26 : 0.49, 0xbd8650, 6)
    }
    paper.ball([0, 1.2, 0.42], 0.88, brass)
    return
  }
  const silk = top.part([0, 27, -1.11], 0, -7)
  silk.rod([0, -24.1, 0], [0, -11, 0], 1.17, walnut)
  silk.ring([0, 0, 0], [13.56, 0, 0], [0, 13.56, 0], 0.56, gold, 36)
  silk.ball([0, 0, 0], [13.49, 13.49, 0.42], ivory, 29)
  silk.path(
    [
      [-6, -11, 0.63],
      [-3, -4, 0.63],
      [2, 1, 0.64],
      [7, 4, 0.63],
    ],
    0.25,
    leaf,
  )
  for (const s of both)
    silk.part([s * 5.6, -4.7, 0.69], 0, 0, s * 45).ball([0, 0, 0], [1.26, 3.41, 0.2], leaf, 8)
  blossom(silk.part([1.04, 2.2, 0.81]), 5.91, 0xd37687, 8)
  blossom(silk.part([0.65, 2.51, 1.33]), 3.77, 0xf1a9a5, 6)
  blossom(silk.part([-6.32, 6.14, 0.83]), 2.16, 0xda7781)
}

export function palace(p: Piece, height: number, scale: number) {
  const lamp = p.part([0, height, 0], 0, 0, 0, scale)
  lamp.rod([0, 25, 0], [0, (250 - height) / scale, 0], 0.64, walnut)
  lamp.ring([0, 25, 0], [2.91, 0, 0], [0, 3.28, 0], 0.53, gold)
  lamp.loft(
    [0, 0, 0],
    [
      [-14, 14.22],
      [14, 14.22],
    ],
    0xffdda1,
    6,
  )
  for (const s of both) {
    lamp.loft(
      [0, 0, 0],
      [
        [12.66, 14.44],
        [14.25, 16.41],
        [15.42, 14.23],
        [17.62, 11.21],
        [20, 8.6],
        [20.71, 0],
      ].map(([y, r]) => [y * s, r]),
      rosewood,
      6,
    )
    lamp.rod([0, 18.4 * s, 0], [0, 22.46 * s, 0], 4.78, gold, 10)
  }
  for (let i = 0; i < 6; i++) {
    const corner = lamp.part([0, 0, 0], i * 60)
    corner.rod([0, -15, 14.23], [0, 15, 14.23], 1.21, rosewood)
    corner.path(
      [
        [0, 19.7, 8.71],
        [0, 16, 13.53],
        [0, 14.36, 17.3],
        [0, 15.91, 19.57],
      ],
      0.84,
      gold,
    )
    tassel(corner.part([0, -14.95, 14.38]), 17)
    const pane = lamp.part([0, 0, 0], i * 60 + 30)
    pane.path(
      [
        [-3.93, -10, 12.55],
        [-2, -4, 12.56],
        [2.83, 5.1, 12.55],
      ],
      0.28,
      walnut,
    )
    blossom(pane.part([1.27, 2.17, 12.69]), 3.11, red)
  }
  tassel(lamp.part([0, -21, 0]), 24)
}

export function gaiwan(p: Piece, h: number) {
  const plate = table(p, h, 16, 12)
  const blue = 0x335681,
    glaze = 0xf9f7ee
  plate.loft(
    [0, 0, 0],
    [
      [0, 0],
      [0.2, 4],
      [0.63, 6.2],
      [1.66, 8.91],
      [1.88, 8.84],
      [1.15, 6],
      [0.82, 0],
    ],
    glaze,
    22,
  )
  plate.ring([0, 1.81, 0], [8.72, 0, 0], [0, 0, 8.72], 0.23, blue)
  plate.loft(
    [0, 0, 0],
    [
      [0.91, 3.21],
      [2.26, 3.32],
      [2.73, 4.12],
      [4.04, 5.51],
      [6.42, 6.39],
      [8.23, 7.35],
      [8.08, 6.56],
      [7.61, 6.26],
      [8.28, 5.41],
      [9.17, 3.3],
      [9.66, 1.31],
      [10.86, 1.92],
      [11, 0],
    ],
    glaze,
    21,
  )
  for (const [y, r] of [
    [2.22, 3.41],
    [7.38, 6.9],
    [8.16, 7.31],
    [9.13, 3.61],
    [10.87, 1.86],
  ])
    plate.ring([0, y, 0], [r, 0, 0], [0, 0, r], 0.157, blue)
  for (let j = 0; j < 9; j++) {
    const scroll = plate.part([0, 0, 0], j * 40, -21)
    scroll.path(
      [
        [-2.13, 2.47, 7.81],
        [0.12, 2.04, 8.06],
        [2.04, 2.47, 7.84],
      ],
      0.14,
      blue,
      4,
    )
    scroll.part([-0.66, 2.46, 8.04], 0, 0, 51).ball([0, 0, 0], [0.36, 0.79, 0.21], blue, 6)
    scroll.part([0.86, 1.73, 8.04], 0, 0, -39).ball([0, 0, 0], [0.36, 0.77, 0.23], blue, 6)
  }
}
export function scroll(p: Piece, h: number) {
  const top = table(p, h, 28, 15)
  const roll = top.part([0, 4.13, 7.5], 0, 0, 90)
  roll.rod([0, -19, 0], [0, 19, 0], 4.09, 0x506c87, 18)
  roll.rod([0, -24, 0], [0, 24, 0], 1.33, walnut, 12)
  for (const s of both) {
    roll.rod([0, s * 19, 0], [0, s * 19.63, 0], 3.74, ivory, 16)
    roll.rod([0, s * 22, 0], [0, s * 23.13, 0], 1.97, gold, 12)
    for (const y of [14.91, 16.12, 18.43])
      roll.ring([0, y * s, 0], [4.07, 0, 0], [0, 0, 4.07], 0.17, brass)
  }
  for (const n of [-0.6, 0.4]) roll.ring([0, n, 0], [4.19, 0, 0], [0, 0, 4.19], 0.36, walnut)
  roll.path(
    [
      [-1.3, -0.71, 4.08],
      [-0.47, 1.22, 4.91],
      [2.71, 2.18, 4.12],
      [0.85, 0.63, 4.84],
      [0.68, -1.18, 4.9],
      [2.97, -3.66, 3.73],
    ],
    0.38,
    walnut,
  )
}

// The software rasterizer is opaque. Open brass frames, cool glazes and narrow
// highlights suggest glass without putting a transparent plane in a depth map.
export function lamp(p: Piece, h: number) {
  const top = table(p, h, 16, 13, true)
  top.loft(
    [0, 0, 0],
    [
      [0, 0],
      [0, 6.86],
      [2, 6.94],
      [4.31, 5.54],
      [5.19, 3.56],
      [6, 3.44],
    ],
    gold,
  )
  top.loft(
    [0, 0, 0],
    [
      [5.81, 2.41],
      [8.46, 5.11],
      [12.63, 5.5],
      [16.51, 4.6],
      [19.62, 3.41],
    ],
    0xd3ccc0,
  )
  top.loft(
    [0, 0, 0],
    [
      [19, 5.61],
      [20.24, 6.03],
      [20.94, 4.75],
      [24.11, 3.48],
      [25.3, 2.48],
      [25.71, 0],
    ],
    gold,
  )
  for (const side of both)
    top.path(
      [
        [side * 5.67, 1.72, 0],
        [side * 6.72, 6, 0],
        [side * 6.72, 16, 0],
        [side * 5.66, 20.33, 0],
      ],
      0.68,
      brass,
    )
  top.path(
    Array.from({ length: 17 }, (_, i) => [
      7.2 * Math.cos((i * Math.PI) / 16),
      19.69 + 16.13 * Math.sin((i * Math.PI) / 16),
      0,
    ]),
    0.44,
    walnut,
  )
  top.path(
    [
      [-2.96, 8.77, 4.14],
      [-3.24, 12.33, 4.49],
      [-2.17, 17.63, 3.64],
    ],
    0.36,
    ivory,
  )
  top.ball([0.63, 10.1, 5.47], [1.11, 2.69, 0.32], 0xffdd7e)
}
export function crystal(p: Piece, h: number) {
  const tray = table(p, h, 17, 12, true)
  for (let j = 0; j < 3; j++) {
    const foot = tray.part([0, 0, 0], j * 120)
    foot.path(
      [
        [0, 1.51, 8.42],
        [0, 1.11, 9.97],
        [0, 3.21, 10.36],
        [0, 4.61, 8.2],
        [0, 4.89, 4.63],
        [0, 6.11, 2.17],
      ],
      1.11,
      gold,
      8,
    )
  }
  tray.loft(
    [0, 0, 0],
    [
      [3.34, 0],
      [4.64, 4.6],
      [7.52, 7.63],
      [8.35, 8.23],
      [8.59, 7.87],
      [7.85, 6.88],
    ],
    brass,
  )
  const tints = [
    0x957172, 0xb88263, 0xdca16c, 0xeeba85, 0xe4cbab, 0xffdeac, 0xb3a299, 0x927f7a, 0x858995, 0x68829a,
    0x597b96, 0x527790, 0x85a9c1, 0xc7dee8, 0xdce8ea, 0xe8ede9, 0xe5ebf5,
  ]
  tray.mesh.rings(
    17,
    26,
    (i, t) => {
      const a = ((i - 8) * Math.PI) / 16
      return tray.at([
        10 * Math.cos(a) * Math.sin(t),
        15.21 + 10 * Math.sin(a),
        10 * Math.cos(a) * Math.cos(t),
      ])
    },
    (i, t) => dim(tints[i], 0.9 + 0.14 * Math.cos(t * 4)),
  )
  tray.ball([-3.44, 20.04, 8.16], [2.06, 1.04, 0.42], 0xfff8ed)
  tray.ball([-1.41, 21.31, 7.88], 0.52, ivory)
}
export function hourglass(p: Piece, h: number) {
  const clock = table(p, h, 17, 12)
  for (const y of [0, 29.51]) clock.rod([0, y, 0], [0, y + 2, 0], 9.19, walnut, 18)
  for (let j = 0; j < 4; j++) {
    const post = clock.part([0, 0, 0], j * 90 + 45)
    post.rod([0, 2, 8], [0, 30, 8], 0.85, walnut)
    for (const y of [3, 28.5]) post.ball([0, y, 8], 1.07, gold, 7)
  }
  clock.loft(
    [0, 0, 0],
    [
      [2, 4.21],
      [3, 6.14],
      [6.81, 6.47],
      [8, 6.14],
    ],
    ivory,
  )
  clock.loft(
    [0, 0, 0],
    [
      [8, 6.14],
      [10.84, 4.53],
      [15.14, 0.69],
      [16.44, 0.69],
      [21.31, 5.01],
      [24.27, 6.57],
      [28, 6.38],
      [29.51, 4.71],
    ],
    0xa7babe,
    18,
  )
  clock.path(
    [
      [0, 7.23, 6.16],
      [0, 10.3, 4.94],
      [0, 15.31, 0.72],
      [0, 16.6, 0.73],
      [0, 19.36, 3.62],
    ],
    0.19,
    ivory,
    5,
  )
  for (const s of both)
    clock.path(
      [
        [s * 3.51, 22.34, 4.28],
        [s * 3.81, 24.8, 5.17],
        [s * 3.59, 28, 5.47],
      ],
      0.28,
      ivory,
    )
}
export function roses(p: Piece, h: number) {
  const paper = table(p, h, 30, 18)
  const bunch = paper.part([-3.11, 6, 1], 0, 0, 73)
  for (let j = 0; j < 6; j++)
    bunch.rod([Math.cos(j) * 1.48, -17, Math.sin(j) * 1.53], [0, 13, 0], 0.42, leaf, 5)
  bunch.loft(
    [0, 0, 0],
    [
      [-12, 4.16],
      [-7, 2.88],
      [-1, 4],
      [15, 12.49],
      [15, 11.93],
      [9, 9.66],
    ],
    0xd19b64,
    16,
  )
  bunch.rod([0, -7.9, 0], [0, -6.45, 0], 3.33, red, 11)
  for (let j = 0; j < 7; j++) {
    const a = (j * tau) / 6,
      r = j === 6 ? 0 : 6.73
    const flower = bunch.part(
      [Math.cos(a) * r, j === 6 ? 20 : 17, Math.sin(a) * r],
      0,
      18 * Math.sin(a),
      12 * Math.cos(a),
    )
    flower.ball([0, 0, 0], [3.64, 4.26, 3.72], 0x992032)
    for (let i = 0; i < 6; i++)
      flower
        .part([0, 0, 0], i * 60, 25)
        .ball([0, 1.54, 2.09], [2.64, 2.56, 0.86], i % 2 ? 0xce303c : 0xba2232, 7)
    flower.ball([0, 3.81, 0], [2.21, 1.03, 2.17], 0x7d1626)
    if (r) flower.part([0, -3.27, 0], j * 60, 13).ball([0, 0, 4.6], [1.87, 6.07, 0.91], leaf, 7)
  }
}
