/** A close-up of the selected fabric, without a garment cut or a model.
 * Render only the weave and the way light passes through overlapping folds.
 * All positions are in sample space. No scene, person or source image is read. */
import { outfitColors } from './drawing.ts'
import type { Recipe } from './engine.ts'
import { fabricRule } from './wardrobe.ts'

const width = 440,
  height = 380,
  repeat = 184
const { min, max, sin, cos, abs, sqrt, floor } = Math
const clamp = (a: number) => max(0, min(1, a))
const square = (a: number) => a * a
const tau = 2 * Math.PI

// A periodic embroidery height field. Satin stitches fill the leaves and petals;
// heavier threads outline the edges, so a single sidelight can pick them out.
function laceTile() {
  const field = new Float32Array(repeat * repeat)
  const stitch = (x: number, y: number, r: number, h = 1) => {
    for (let j = floor(y - r); j <= y + r + 1; j++)
      for (let i = floor(x - r); i <= x + r + 1; i++) {
        const k = ((j + repeat) % repeat) * repeat + ((i + repeat) % repeat)
        field[k] = max(field[k], h * clamp(r + 0.6 - sqrt(square(i - x) + square(j - y))))
      }
  }
  function leaf(x: number, y: number, angle: number, length: number, r: number, petal = false) {
    const dx = cos(angle),
      dy = sin(angle)
    for (let i = 0; i <= length * 2; i++) {
      const t = i / (length * 2),
        a = length * t
      const span = r * (petal ? sqrt(sin(t * Math.PI)) * (0.52 + 0.87 * t) : sin(t * Math.PI)) + 0.2
      const bend = r * sin(Math.PI * t) * (petal ? 0.18 : 0.51)
      for (let j = -span; j <= span + 0.5; j += 0.65) {
        const b = j + bend
        const edge = abs(j) > span - 1.1 || abs(j) < 0.53
        const open = petal && abs(j) < span * 0.46 && t > 0.21 && t < 0.73
        const depth = edge ? 1 : open ? 0.095 : 0.59 + 0.25 * cos(Math.PI * (a - abs(j) * 0.35))
        stitch(x + dx * a - dy * b, y + dy * a + dx * b, 0.69, depth)
      }
    }
  }
  function bloom(x: number, y: number, size: number, count: number) {
    for (let p = 0; p < count; p++) {
      const a = (tau * p) / count + 0.3
      leaf(
        x + cos(a) * 3,
        y + sin(a) * 3,
        a,
        size * (1 + 0.06 * cos(3 * a)),
        (size * 1.55) / count,
        true,
      )
      stitch(x + cos(a) * size * 0.24, y + sin(a) * size * 0.24, size * 0.053)
    }
    stitch(x, y, size * 0.125)
  }
  for (let t = 0; t <= repeat; t += 0.5) {
    const swing = sin((tau * t) / repeat)
    stitch(t, repeat - t + 19 * swing, 1.6)
    stitch(t, repeat - t + 19 * swing + 4, 0.68)
    stitch(t - 86, repeat - t + 11 * swing, 1.1)
    if (t > 86) stitch(t - 86, repeat - t + 11 * swing - 3, 0.52)
    const a = t * 0.064,
      r = 31 - 0.137 * t
    stitch(83 + r * cos(a), 149 + r * sin(a), 0.91)
  }
  leaf(5, 182, -1.19, 38, 6.8)
  leaf(12, 179, -0.72, 29, 5)
  leaf(57, 145, -3.26, 34, 7)
  leaf(79, 121, -2.45, 29, 6.5)
  leaf(108, 77, 0.13, 43, 7.8)
  leaf(112, 64, -0.64, 32, 5.7)
  leaf(148, 13, 1.16, 28, 7.1)
  leaf(57, 27, 2.01, 39, 7)
  leaf(40, 60, 0.19, 22, 4.5)
  leaf(131, 132, -1.1, 33, 7)
  leaf(150, 127, -0.41, 29, 6)
  bloom(94, 84, 34, 7)
  bloom(145, 151, 25, 6)
  bloom(21, 79, 23, 6)
  bloom(78, 10, 16, 5)
  return (u: number, v: number) => {
    const x = (u + repeat * 8) % repeat,
      y = (v + repeat * 8) % repeat
    const i = floor(x),
      j = floor(y),
      dx = x - i,
      dy = y - j
    const next = (i + 1) % repeat,
      top = j * repeat,
      bottom = ((j + 1) % repeat) * repeat
    return (
      (field[top + i] * (1 - dx) + field[top + next] * dx) * (1 - dy) +
      (field[bottom + i] * (1 - dx) + field[bottom + next] * dx) * dy
    )
  }
}
let embroidery: ReturnType<typeof laceTile> | undefined

// Distance to a strand, in screen pixels. The transition band is pixel-wide so
// fine mesh is legible when the selection board is downsampled.
function strand(a: number, pitch: number, r: number, step: number) {
  const distance = abs(a - pitch * Math.round(a / pitch))
  if (step === 1) return clamp(r + 0.62 - distance)
  // Integrate the width of a strand over a thumbnail pixel. A point sample
  // here would turn the diamond mesh into isolated dots at small sizes.
  const half = r + 0.12
  return max(0, min(2 * half, half + step * 0.5 - distance)) / step
}

// In catalog order. A fold is [grain angle in radians, edge position in px],
// from the bottom layer up. Leave most of the lace open, overlap the voile in
// broad fans and let chiffon fall in much narrower, nearly vertical folds.
function material(
  pitch: number,
  density: number,
  sheen: number,
  binding: number,
  ...folds: [number, number][]
) {
  return { pitch, density, sheen, binding, folds }
}
const materials = [
  material(177, 0.43, 0.061, 1.6, [-0.43, 167], [1.08, 199], [0.27, 251]), // voile
  material(101, 0.62, 0.104, 1.6, [0.206, 59], [0.47, 258], [0.172, 192]), // chiffon
  material(201, 0.047, 0.046, 2.8, [0.35, 347], [0.42, 89]), // lace
  material(148, 0.31, 0.046, 3.4, [-0.38, 77], [1.08, 295], [0.63, 217]), // organza
  material(201, 0.047, 0.046, 8, [-0.17, 161], [0.76, 139]), // mesh
]

// Shared lookup for the per-thread lighting and coordinate transforms.
// 8k samples move even the broadest crease by much less than a pixel.
let angles: Float32Array
function sine(t: number) {
  return angles[Math.round(t * (8192 / tau)) & 8191]
}
function cosine(t: number) {
  return angles[(Math.round(t * (8192 / tau)) + 2048) & 8191]
}

function render(pixels: Uint8ClampedArray, tone: number, fabric: number, step: number) {
  // Share fabric-space geometry at both resolutions; sample pixel centres
  // directly so thumbnails never allocate or paint a full board image.
  const small = step > 1,
    origin = (step - 1) / 2,
    detail = small ? 0.32 : 1
  if (!angles) {
    angles = new Float32Array(8192)
    for (let i = 0; i < angles.length; i++) angles[i] = Math.sin((i * tau) / angles.length)
  }
  const chiffon = fabric === 2,
    lace = fabric === 3,
    organza = fabric === 4,
    net = fabric === 5
  const meshPitch = net ? 7.7 : 5.6,
    threadRadius = net ? 0.57 : 0.36
  const tile = lace ? (embroidery ??= laceTile()) : undefined
  const ink = [tone >> 16, (tone >> 8) & 255, tone & 255]
  // A cool neutral tabletop for ivory yarn, a lighter ground for dark dyes.
  const light = (0.22 * ink[0] + 0.69 * ink[1] + 0.09 * ink[2]) / 255
  const ground = 244 - clamp((light - 0.61) * 2.5) * 78
  let seed = 51079
  const grain = () => (seed = (Math.imul(seed, 1664525) + 1013904223) | 0) / 4294967296
  for (let y = origin, k = 0; y < height; y += step)
    for (let x = origin; x < width; x += step, k += 4) {
      const table = ground - 9 * square((x - 68) / width) - 20 * square(y / height) + grain() * 5
      pixels[k] = table + 4 - 5 * light
      pixels[k + 1] = table
      pixels[k + 2] = table - 5 + 8 * light
      pixels[k + 3] = 255
    }

  // Work in fabric coordinates so threads bend with the bound edge.
  const { folds, pitch, density: opacity, sheen, binding: bound } = materials[fabric - 1]
  const sheets = folds.length
  for (let layer = 0; layer < sheets; layer++) {
    const top = layer === sheets - 1
    const [a, start] = folds[layer]
    const dx = cosine(a),
      dy = sine(a)
    const paintRow = (y: number, k: number) => {
      for (let x = origin; x < width; x += step, k += 4) {
        const v = (y - 190) * dx - (x - 220) * dy + 185
        const warp = sine(v * 0.016 + layer * 2.7)
        const u =
          (x - 220) * dx +
          (y - 190) * dy +
          220 -
          start +
          warp * (organza ? 4 : chiffon ? 8 : 22) +
          (organza || chiffon ? 1.6 : 6) * sine(v * 0.039 + 0.2)
        const edge = lace ? 7 * cosine((v * tau) / 53) + 1.06 * cosine((v * tau) / 6.625) : 0
        const hem = u - edge
        if (hem < -34) continue
        if (hem < 0) {
          const dim = 1 - (top ? 0.19 : 0.13) * square(1 + hem / 34)
          for (let c = 0; c < 3; c++) pixels[k + c] *= dim
          if (!small || hem < -step * 0.5) continue
        }
        // A broad crease plus smaller ripples controls light, shadow and
        // thread spacing. Stiff organza turns sharply through each crease.
        const phase =
          (u - 9) * (tau / pitch) * (chiffon ? 1.25 - v * 0.0012 : 1.12 - v * 0.00066) +
          0.66 * sine(u * 0.012 + v * 0.01) +
          0.33 * sine(u * 0.029 - v * 0.006)
        const ripple = phase * 1.91 + 0.72 * sine(v * 0.024) - 0.73
        const bump = cosine(phase),
          dip = clamp(0.5 - 0.44 * bump - 0.09 * cosine(ripple))
        const fold = sine(phase),
          rippleSlope = sine(ripple)
        let slope = fold + 0.37 * rippleSlope + 0.12 * sine(phase * 3.4 + v * 0.03)
        let glint = 0
        if (organza) {
          slope = fold + 0.12 * rippleSlope
          glint = small ? 0.59 / (1 + square(17 * slope)) : 1 / (1 + square(30 * slope))
          slope /= sqrt(0.016 + square(slope))
        }
        const normal = slope / sqrt(1 + square(slope))
        const s = u * 1.1 - 4.5 * fold + 2.4 * sine(v * 0.048) + grain() * 0.27
        const t = v + 9 * sine(0.016 * u + 0.004 * v) + 3.7 * fold + grain() * 0.27
        const fleck = grain() * detail
        let density = opacity
        let shade = 1 - 0.31 * normal - 0.35 * dip * dip - 0.12 * normal * normal
        let shine = sheen * clamp(1 - 4 * square(normal + 0.39))
        if (lace || net) {
          const strand1 = strand(s - 0.76 * t, meshPitch, threadRadius, step)
          const strand2 = strand(s + 0.76 * t, meshPitch, threadRadius, step)
          const crossing = small ? strand1 + strand2 - strand1 * strand2 : max(strand1, strand2)
          density += crossing * (net ? 0.82 : 0.52) + strand1 * strand2 * 0.21
          if (tile) {
            const fibre = tile(s + 39, t)
            const ridge = fibre - tile(s - 1.4 + 39, t - 0.9)
            const thread = small ? fibre + 0.22 * (tile(s + 40.4, t + 0.9) - fibre - ridge) : fibre
            const edging = clamp(1.7 - abs(hem - 6)) + clamp(1.25 - abs(hem - 10))
            density = density * (1 - thread) + thread * 0.99 + edging * 0.8
            shade += 0.52 * ridge + 0.03 * thread + 0.19 * edging
            shine += max(0, ridge) * 0.31 + thread * (0.08 + fleck * 0.14)
          }
        } else {
          const warpThread = cosine(s * 2.61),
            weft = cosine(t * 2.34)
          const grainLine = (0.64 * warpThread + 0.38 * weft + 0.81 * warpThread * weft) * detail
          shade += 0.043 * grainLine + fleck * (chiffon ? 0.083 : 0.073)
          density += 0.024 * grainLine + fleck * 0.041
          density += 0.26 * dip * dip + 0.08 * abs(normal)
          if (organza) {
            shine += 0.82 * glint + 0.11 * max(0, -normal)
            shade += 0.12 * cosine(s * 2.31) * cosine(t * 1.8) * detail
          }
        }
        if (hem < bound + step * 0.5) {
          density = max(density, clamp((bound - hem) / step + 0.5) * 0.97)
          shade += (0.21 * sine((tau * hem) / bound) + 0.12 * cosine(t * 2.4)) * detail
          if (net && hem > bound - 2.8)
            shade += 0.32 * cosine(t * 1.7) * clamp(1 - abs(hem - bound + 1.5))
          shine += (small ? 0.12 : 0.23) * clamp(1.2 - abs(hem - 1.2) / step)
        }
        // Composite light transmitted by this layer with the dyed yarn.
        // Roll off highlights so ivory can still show fine stitch detail.
        const alpha = clamp(density) * clamp(hem / step + (small ? 0.5 : 0.6))
        const through = (1 - alpha) * (1 - dip * 0.21 - 0.08 * abs(normal))
        const spec = 255 * shine * (0.47 + 0.53 * alpha) + fleck * 8
        for (let c = 0; c < 3; c++) {
          const base = pixels[k + c] * through + (ink[c] * 0.97 + 6) * shade * alpha
          const lit = base + spec * (1 - base / 330)
          pixels[k + c] = lit < 230 ? lit : 255 - 625 / (lit - 205)
        }
      }
    }
    for (let y = origin, k = 0; y < height; y += step, k += (4 * width) / step) paintRow(y, k)
  }
}

/** No fabric override means the studio should keep the original reference. */
export function textileSample(r: Recipe, small = false): HTMLCanvasElement | undefined {
  const { active, fabric } = fabricRule(r.parts)
  if (!active) return undefined
  const swatch = r.custom.outfit?.swatch
  const color = swatch && /^#[0-9a-f]{6}$/i.test(swatch) ? swatch : outfitColors[r.parts.outfit]
  const canvas = document.createElement('canvas')
  const step = small ? 2.5 : 1
  canvas.width = width / step
  canvas.height = height / step
  const ctx = canvas.getContext('2d')
  if (!ctx) return undefined
  const frame = ctx.createImageData(canvas.width, canvas.height)
  render(frame.data, parseInt(color.slice(1), 16), fabric, step)
  ctx.putImageData(frame, 0, 0)
  return canvas
}
