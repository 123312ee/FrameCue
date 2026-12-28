// Contact light in the software viewer. Reciprocal depth is affine along
// each triangle. Opposing samples cancel on a tilted plane and small depth
// breaks still darken where one surface folds in against another.
import { cameraDistance } from './pose3d-rig.ts'

function probes(scale: number, w: number, angle: number) {
  const samples = []
  const goldenAngle = Math.PI * (3 - Math.sqrt(5))
  // Each probe covers a pair of directions. A spiral distributes the
  // directions evenly across the cloth instead of tracing parallel bands.
  for (let i = 0; i < 16; i++) {
    const theta = angle + i * goldenAngle
    const r = (0.46 + 0.056 * i + 0.023 * i * i) * scale
    const dx = Math.round(Math.cos(theta) * r),
      dy = Math.round(Math.sin(theta) * r)
    const dist = Math.hypot(dx, dy)
    if (!dist) continue
    // Packed as reach to the image border, signed pixel offset, slope
    // conversion and light direction. The inner loop visits 16 pairs.
    samples.push(
      Math.max(Math.abs(dx), Math.abs(dy)),
      dx + dy * w,
      (scale * cameraDistance) / dist,
      (0.19 * dx + 0.31 * dy) / dist,
    )
  }
  return samples
}

function contact(
  depth: Float32Array,
  w: number,
  h: number,
  scale: number,
  step: number,
  stride: number,
) {
  const grid = new Float32Array(stride * (Math.ceil(h / step) + 1)),
    raw = new Float32Array(grid.length)
  const probesA = probes(scale, w, 0),
    probesB = probes(scale, w, 0.82)
  for (let y = 0, j = 0; y < h; y += step, j++) {
    const border = Math.min(y, h - 1 - y)
    for (let x = 0, i = 0, p = y * w; x < w; x += step, i++, p += step) {
      const z = depth[p]
      if (!(z > 0)) continue
      const samples = (i + j) & 1 ? probesA : probesB,
        reach = Math.min(x, w - 1 - x, border)
      // The derivative of world Z wrt reciprocal depth k is D/k².
      // Fade occluders farther than 16 cm to avoid dark silhouettes on
      // distant objects. Bias the result toward the upper-left key light.
      const band = cameraDistance / (16 * z * z)
      let sum = 0
      for (let m = 0; m < samples.length; m += 4) {
        if (samples[m] > reach) continue
        const offset = samples[m + 1]
        const a = depth[p - offset],
          b = depth[p + offset]
        if (!(a > 0 && b > 0)) continue
        const k = samples[m + 2] / z,
          x1 = a - z,
          y1 = b - z,
          u = x1 * band,
          v = y1 * band
        const x2 = Math.max(-1, Math.min(1, x1 * k)) * Math.max(0, 1 - u * u)
        const y2 = Math.max(-1, Math.min(1, y1 * k)) * Math.max(0, 1 - v * v)
        const bias = samples[m + 3]
        sum += Math.max(0, x2 + y2 - 0.06) * (x2 > y2 ? 1 + bias : 1 - bias)
      }
      grid[i + j * stride] = z
      raw[i + j * stride] = Math.min(0.285, sum * 0.024)
    }
  }
  // Smooth the coarse field only on the receiving surface. A second
  // depth test at interpolation time keeps narrow foreground shapes sharp.
  const light = new Float32Array(grid.length)
  for (let i = stride + 1; i < grid.length - stride - 1; i++) {
    const z = grid[i]
    if (!(z > 0)) continue
    const d = cameraDistance / (2 * z * z)
    const l = Math.max(0, 1 - Math.abs(grid[i - 1] - z) * d)
    const r = Math.max(0, 1 - Math.abs(grid[i + 1] - z) * d)
    const t = Math.max(0, 1 - Math.abs(grid[i - stride] - z) * d)
    const b = Math.max(0, 1 - Math.abs(grid[i + stride] - z) * d)
    light[i] =
      (3 * raw[i] + l * raw[i - 1] + r * raw[i + 1] + t * raw[i - stride] + b * raw[i + stride]) /
      (3 + l + r + t + b)
  }
  return { ao: light, grid }
}

function luminance(pixels: Uint8ClampedArray, i: number) {
  return pixels[i] * 0.26 + pixels[i + 1] * 0.62 + pixels[i + 2] * 0.12
}

/** Optional RGB post-process for stills only. Leave the raster depth and
 * alpha unchanged for matte extraction and pose/depth control images. */
export function finish(
  projection: { scale: number },
  w: number,
  h: number,
  pixels: Uint8ClampedArray,
  depth: Float32Array,
) {
  const scale = projection.scale
  if (w < 3 || h < 3 || !(scale > 0) || !Number.isFinite(scale)) return
  const step = Math.max(2, Math.min(7, Math.round(scale * 0.55)))
  const stride = Math.ceil(w / step) + 1,
    line = w * 4
  const { ao, grid } = contact(depth, w, h, scale, step, stride)
  // Keep unprocessed colors only for the three scan lines used by the filter.
  const rgba = new Uint8ClampedArray(3 * line)
  rgba.set(pixels.subarray(0, 2 * line), line)
  for (let y = 1; y < h - 1; y++) {
    rgba.copyWithin(0, line)
    rgba.set(pixels.subarray((y + 1) * line, (y + 2) * line), line * 2)
    const iy = Math.floor(y / step)
    const fy = y - step * iy,
      by = step - fy
    for (let x = 1, p = y * w + 1; x < w - 1; x++, p++) {
      const z = depth[p]
      if (!(z > 0)) continue
      const ix = Math.floor(x / step),
        cell = iy * stride + ix
      let light = 1
      const nw = ao[cell],
        ne = ao[cell + 1],
        sw = ao[cell + stride],
        se = ao[cell + stride + 1]
      if (nw + ne + sw + se > 0) {
        const fx = x - ix * step,
          bx = step - fx,
          d = cameraDistance / (2.5 * z * z)
        const tl = bx * by * Math.max(0, 1 - Math.abs(grid[cell] - z) * d)
        const tr = fx * by * Math.max(0, 1 - Math.abs(grid[cell + 1] - z) * d)
        const bl = bx * fy * Math.max(0, 1 - Math.abs(grid[cell + stride] - z) * d)
        const br = fx * fy * Math.max(0, 1 - Math.abs(grid[cell + stride + 1] - z) * d)
        const weights = tl + tr + bl + br
        if (weights > 0) light -= (tl * nw + tr * ne + bl * sw + br * se) / weights
      }
      const idx = line + 4 * x
      let r = rgba[idx],
        g = rgba[idx + 1],
        b = rgba[idx + 2]
      // Soften a one-pixel stair on an interior diagonal. Opposite edges,
      // transparent pixels, flat swatches and single fine strokes are kept.
      if (depth[p - 1] && depth[p + 1] && depth[p - w] && depth[p + w]) {
        const l = luminance(rgba, idx)
        const west = luminance(rgba, idx - 4) - l,
          east = luminance(rgba, idx + 4) - l
        const dx = Math.abs(Math.abs(west) - Math.abs(east))
        if (dx > 19) {
          const north = luminance(rgba, idx - line) - l,
            south = luminance(rgba, idx + line) - l
          const dy = Math.abs(Math.abs(north) - Math.abs(south))
          if (dy > 19 && (north + south) * (west + east) > 0) {
            const vertical = Math.abs(north) > Math.abs(south) ? idx - line : idx + line
            const horizontal = Math.abs(west) > Math.abs(east) ? idx - 4 : idx + 4
            // The far corner must agree, or the edge is a thread just one
            // pixel wide. Blending its two sides would make it look thicker.
            const corner = horizontal + vertical - idx
            const contrast = luminance(rgba, corner) - l
            if (depth[p + ((corner - idx) >> 2)] && contrast * (north + south) > 0) {
              const f = 0.12 * Math.min(1, Math.min(dx, dy, Math.abs(contrast)) / 58)
              r += (rgba[vertical] + rgba[horizontal] - 2 * r) * f
              g += (rgba[vertical + 1] + rgba[horizontal + 1] - 2 * g) * f
              b += (rgba[vertical + 2] + rgba[horizontal + 2] - 2 * b) * f
            }
          }
        }
      }
      const target = 4 * p
      pixels[target] = r * light
      pixels[target + 1] = g * light
      pixels[target + 2] = b * light
    }
  }
}
