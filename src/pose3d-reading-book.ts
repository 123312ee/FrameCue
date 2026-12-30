import { apply, axes, local, type Axes, type Rig } from './pose3d-rig.ts'
import { dim, type Sculpt } from './pose3d-mesh.ts'

// Open both covers towards the reader, around one tilted spine. The bottom
// of the binding rests on the palm. The opposite hand lifts a single leaf.
export function readingBook(m: Sculpt, r: Rig) {
  const support = r.edits?.mirror ? 1 : 0
  const turn = support ? -1 : 1
  const palm = r.arms[support].palm
  const o = local(palm, axes(r.yaw))(turn * 0.5, 1.66, 1.7)
  const spine = axes(r.yaw, 32)
  const at = local(o, spine)
  const leaf = (s: number) => axes(s * 16).map((v) => apply(spine, v)) as Axes
  const blue = 0x426781
  const edge = 0xd2b796
  for (const s of [-1, 1]) {
    const frame = leaf(s)
    const p = local(o, frame)
    m.block(p(s * 6.84, 10.28, 0), [6.84, 10.28, 0.235], blue, frame, 0.13)
    m.block(p(s * 6.81, 10.33, -0.79), [6.49, 9.82, 0.55], 0xfff6e3, frame, 0.11)
    if (!m.envelope) {
      for (const z of [-0.48, -0.78, -1.06])
        m.rod(p(s * 1.6, 20.145, z), p(s * 12.1, 20.145, z), 0.039, edge, 5)
      m.rod(p(s * 0.94, 0.81, 0.234), p(s * 0.94, 19.71, 0.234), 0.062, dim(blue, 0.71), 6)
      // A narrow embossed frame and a publisher's diamond distinguish a
      // hard cover from a plain screen without adding any imaginary text.
      const cover = (x: number, y: number) => p(s * x, y, 0.249)
      m.path(
        [
          cover(1.85, 1.42),
          cover(12.46, 1.42),
          cover(12.46, 19.11),
          cover(1.85, 19.11),
          cover(1.85, 1.42),
        ],
        0.115,
        0x9bafbb,
        5,
      )
      if (s === turn)
        m.path(
          [
            cover(7.1, 14.95),
            cover(8.7, 12.85),
            cover(7.1, 10.75),
            cover(5.5, 12.85),
            cover(7.1, 14.95),
          ],
          0.155,
          0xe6c490,
          6,
        )
      if (s === turn) m.rod(cover(5.1, 8.82), cover(9.1, 8.82), 0.12, 0xe6c490, 6)
    }
  }
  m.rod(at(0, 0.08, 0.06), at(0, 20.53, 0.06), 0.58, dim(blue, 0.78), 12)

  // A thin closed cross-section keeps the curled sheet legible from either
  // side. Only the free corner rises fully, the bound edge stays in place.
  const side = local(o, leaf(turn))
  const sheet = (u: number, v: number, t = 0) => {
    const curl = u * u * (0.14 + 0.86 * v * v)
    return side(
      turn * (0.7 + 12.4 * u - 0.69 * curl),
      0.57 + 19.52 * v - 0.15 * curl + 5.2 * u * (1 - u) * v * v * v,
      -1.39 - 3.3 * curl + 0.042 * t,
    )
  }
  const rows = m.envelope ? 7 : 14
  m.rings(
    rows,
    m.envelope ? 12 : 32,
    (i, a) => sheet(0.5 - 0.5 * Math.cos(a), i / (rows - 1), turn * Math.sin(a)),
    0xfffcf2,
  )
  m.path(
    Array.from({ length: rows }, (_, i) => sheet(1, i / (rows - 1))),
    0.056,
    edge,
    6,
  )
  if (!m.envelope)
    m.path(
      Array.from({ length: 17 }, (_, i) => sheet(i / 16, 1)),
      0.082,
      0xd4b483,
      5,
    )
}
