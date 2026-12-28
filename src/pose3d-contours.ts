import type { Mesh } from './pose3d-mesh.ts'

// Rotated eight-point pattern, in sixteenths of a pixel. The signed
// distance from an edge at (dx,dy) is d + dx*x + dy*y. A bit represents
// the same sample on every triangle, so adjacent faces share coverage.
function halfPlane(x: number, y: number, d: number) {
  const q = d * 16
  return (
    Number(q + x - 3 * y >= 0) |
    (Number(q - x + 3 * y >= 0) << 1) |
    (Number(q + 5 * x + y >= 0) << 2) |
    (Number(q - 3 * x - 5 * y >= 0) << 3) |
    (Number(q - 5 * x + 5 * y >= 0) << 4) |
    (Number(q - 7 * x - y >= 0) << 5) |
    (Number(q + 3 * x + 7 * y >= 0) << 6) |
    (Number(q + 7 * x - 7 * y >= 0) << 7)
  )
}

// Convert the union of covered samples to opacity once per edge pixel.
const alpha = Uint8Array.from({ length: 256 }, (_, i) => {
  let n = 0
  for (; i; i &= i - 1) n++
  return Math.round((255 * n) / 8)
})

function edgeMap(w: number, h: number, stride: number, depth: Float32Array) {
  const edge = new Uint32Array(stride * h)
  // One bit per candidate pixel. Find both sides of the boundary using the
  // unchanged depth buffer, with no color comparisons or frame-wide blur.
  const above = new Uint32Array(stride)
  for (let y = 0, p = 0, row = 0; y < h; y++, row += stride) {
    let left = 0
    for (let c = 0; c < stride; c++) {
      const n = Math.min(32, w - c * 32)
      let mask = 0
      if (n === 32) {
        for (let j = 0; j < 32; j += 4, p += 4)
          mask |=
            (Number(depth[p] > 0) |
              (Number(depth[p + 1] > 0) << 1) |
              (Number(depth[p + 2] > 0) << 2) |
              (Number(depth[p + 3] > 0) << 3)) <<
            j
      } else for (let j = 0; j < n; j++, p++) mask |= Number(depth[p] > 0) << j
      const vertical = y ? mask ^ above[c] : 0
      const horizontal =
        (mask ^ ((mask << 1) | (left >>> 31))) & (c ? -1 : -2) & (0xffffffff >>> (32 - n))
      edge[row + c] = vertical | horizontal | (horizontal >>> 1)
      if (vertical) edge[row - stride + c] |= vertical
      if (horizontal & 1) edge[row + c - 1] |= 1 << 31
      above[c] = mask
      left = mask
    }
  }
  // One row mask for every 32 × 8 tile lets most triangles skip sampling.
  const tiles = new Uint32Array(stride * Math.ceil(h / 8))
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < stride; x++, i++) {
      if (edge[i]) tiles[(y >>> 3) * stride + x] |= edge[i]
    }
  return { edge, tiles }
}

type Surface = Pick<Mesh, 'index' | 'bodyEnd'>
type View = { screen: Float32Array; underFloor: boolean }

function coverage(
  mesh: Surface,
  pr: View,
  w: number,
  h: number,
  stride: number,
  edge: Uint32Array,
  tiles: Uint32Array,
) {
  const cover = new Uint8Array(w * h)
  const { index, bodyEnd } = mesh,
    s = pr.screen
  const radius = 7 / 16
  for (let i = 0; i < index.length; i += 3) {
    if (pr.underFloor && index[i] >= bodyEnd) continue
    const a = index[i] * 3,
      b = index[i + 1] * 3,
      c = index[i + 2] * 3
    if (s[a + 2] <= 0 && s[b + 2] <= 0 && s[c + 2] <= 0) continue
    const ax = s[a],
      ay = s[a + 1],
      bx = s[b],
      by = s[b + 1],
      cx = s[c],
      cy = s[c + 1]
    const xmin = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - radius)),
      xmax = Math.min(w - 1, Math.floor(Math.max(ax, bx, cx) + radius))
    const ymin = Math.max(0, Math.ceil(Math.min(ay, by, cy) - radius)),
      ymax = Math.min(h - 1, Math.floor(Math.max(ay, by, cy) + radius))
    if (xmin > xmax || ymin > ymax) continue
    const start = xmin >>> 5,
      end = xmax >>> 5,
      lo = -1 << xmin,
      hi = 0xffffffff >>> (31 - (xmax & 31))
    const dx = bx - ax,
      dy = by - ay,
      ex = cx - ax,
      ey = cy - ay
    const det = dx * ey - dy * ex
    const area = Math.abs(det)
    if (area < 0.0001) continue
    const sign = det < 0 ? -1 : 1,
      ux = ey * sign,
      uy = -ex * sign,
      vx = -dy * sign,
      vy = dx * sign
    // The edge functions are affine. If their range over the whole
    // sample box is positive or negative, skip the eight individual tests.
    const ru = (Math.abs(ux) + Math.abs(uy)) * radius
    const rv = (Math.abs(vx) + Math.abs(vy)) * radius
    const rw = (Math.abs(ux + vx) + Math.abs(uy + vy)) * radius
    for (let block = ymin >>> 3; block <= ymax >>> 3; block++)
      for (let col = start; col <= end; col++) {
        const maskX = (col === start ? lo : -1) & (col === end ? hi : -1)
        if (!(tiles[block * stride + col] & maskX)) continue
        const top = Math.max(block * 8, ymin),
          bottom = Math.min(block * 8 + 7, ymax)
        for (let y = top; y <= bottom; y++) {
          let bits = edge[y * stride + col] & maskX
          while (bits) {
            const x = (col << 5) + 31 - Math.clz32(bits)
            bits &= ~(1 << x)
            const p = y * w + x
            const mask = cover[p]
            if (mask === 255) continue
            const u = (x - ax) * ux + (y - ay) * uy,
              v = (x - ax) * vx + (y - ay) * vy
            if (u < -ru || v < -rv || u + v > area + rw) continue
            let m = 255
            if (u < ru) m &= halfPlane(ux, uy, u)
            if (v < rv) m &= halfPlane(vx, vy, v)
            if (area - u - v < rw) m &= halfPlane(-ux - vx, -uy - vy, area - u - v)
            cover[p] = mask | m
          }
        }
      }
  }
  return cover
}

/** Resolve just the exterior edge on a still color layer. Never change
 * an existing foreground color, the 50% silhouette or the depth buffer. */
export function smoothContours(
  mesh: Surface,
  pr: View,
  w: number,
  h: number,
  pixels: Uint8ClampedArray,
  depth: Float32Array,
) {
  if (w < 2 || h < 2) return
  const stride = (w + 31) >>> 5
  const { edge, tiles } = edgeMap(w, h, stride, depth)
  const cover = coverage(mesh, pr, w, h, stride, edge, tiles)
  for (let y = 0; y < h; y++)
    for (let col = 0; col < stride; col++) {
      let bits = edge[y * stride + col]
      while (bits) {
        const x = (col << 5) + 31 - Math.clz32(bits)
        bits &= ~(1 << x)
        const p = y * w + x
        const k = p * 4
        const a = alpha[cover[p]]
        if (depth[p]) {
          pixels[k + 3] = Math.max(a, 128)
        } else if (a) {
          // New fractional pixels borrow their nearest opaque color.
          // Sampling transparent black here would leave a dark fringe.
          const src =
            4 *
            (x && depth[p - 1]
              ? p - 1
              : x + 1 < w && depth[p + 1]
                ? p + 1
                : depth[p - w]
                  ? p - w
                  : p + w)
          pixels[k] = pixels[src]
          pixels[k + 1] = pixels[src + 1]
          pixels[k + 2] = pixels[src + 2]
          pixels[k + 3] = Math.min(a, 127)
        }
      }
    }
}
