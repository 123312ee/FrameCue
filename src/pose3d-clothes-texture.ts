// Original repeat tiles for the software pose viewer. A sample is a signed
// exposure and a tint, never transparency. Even voile has an opaque lining.
export const weaveTypes = {
  plain: 0,
  check: 1,
  stripe: 2,
  pin: 3,
  rib: 4,
  dots: 5,
  bloom: 6,
  denim: 7,
  lace: 8,
  mesh: 9,
  silk: 10,
  quilt: 11,
  veil: 12,
  chiffon: 13,
  organza: 14,
  twill: 15,
  hair: 16,
  patent: 17,
  sheen: 18,
  linen: 19,
  moire: 20,
  cables: 21,
  stars: 22,
  chevron: 23,
  wool: 24,
} as const
const w = weaveTypes
// Approximate repeat width in centimetres on a relaxed panel.
const period = [
  1, 4.25, 5, 2.7, 1.6, 5, 8, 1.9, 4.3, 1.9, 21, 8.5, 9, 13, 7, 2.8, 10.5, 1, 21, 3.1, 9.2, 4.7, 7.8,
  2.6, 6.1,
]
export function weavePitch(id: number) {
  return period[id] || 1
}

function sample(id: number, u: number, v: number): number[] {
  const x = u - 0.5,
    y = v - 0.5,
    r = Math.hypot(x, y),
    a = Math.atan2(y, x)
  const d = Math.abs(x),
    e = Math.abs(y)
  switch (id) {
    case w.check: {
      const across = (d < 0.235 ? 1 : 0) + (e < 0.235 ? 1 : 0)
      const stripe = Math.abs(d - 0.32) < 0.016 || Math.abs(e - 0.32) < 0.016
      const white = stripe ? 0.72 : [0.74, 0.41, 0.035][across]
      return [(1 - white) * (across === 2 ? 0.83 : 1), 255 * white, 244 * white, 222 * white]
    }
    case w.stripe:
      return e < 0.21 ? [0.32, 168, 163, 154] : [0.97, 0, 0, 0]
    case w.pin:
      return d < 0.036 ? [1.14, 38, 37, 32] : [0.99, 0, 0, 0]
    case w.rib:
      return [1 + 0.045 * Math.sin(4 * Math.PI * u), 0, 0, 0]
    case w.dots:
      return r < 0.126 || Math.hypot(0.5 - d, 0.5 - e) < 0.126 ? [0.16, 204, 194, 180] : [1, 0, 0, 0]
    case w.bloom: {
      const petal = (x: number, y: number) =>
        Math.hypot(x, y) < 0.15 + 0.055 * Math.sin(5 * Math.atan2(y, x))
      if (r < 0.047) return [0.2, 211, 175, 83]
      if (petal(x, y) || petal(0.5 - d, 0.5 - e)) return [0.2, 198, 168, 153]
      if (Math.hypot((x - 0.22) / 0.064, (y + 0.16) / 0.115) < 1) return [0.36, 82, 106, 66]
      if (Math.abs(d - e) < 0.018 && d < 0.3) return [0.4, 66, 83, 48]
      return [1, 0, 0, 0]
    }
    case w.denim:
      return [1 + 0.038 * Math.cos((u + 2 * v) * 4 * Math.PI), 1, 2, 6]
    case w.lace: {
      const branch = Math.abs(r - 0.27 - 0.123 * Math.cos(a * 6))
      const border = branch < 0.039 || Math.abs(r - 0.094) < 0.032 || Math.abs(0.5 - d - e) < 0.017
      return border ? [0.8, 54, 50, 47] : [0.81 + Math.cos(8 * a) * 0.053, 16, 12, 11]
    }
    case w.mesh:
      return Math.abs(d - e) < 0.037 ? [0.65, 2, 2, 2] : [0.85, 24, 21, 17]
    case w.silk: {
      // A fine, low-contrast grain breaks up flat color without adding
      // a visible stripe or a repeating motif to plain satin.
      const thread = Math.sin(u * 3073.35 + v * 1602.83) * 1340.71
      return [1 + 0.045 * (thread - Math.floor(thread) - 0.5), 0, 0, 0]
    }
    case w.sheen:
      return [1 + 0.041 * Math.cos(Math.PI * 2 * u), 0, 0, 0]
    case w.quilt: {
      const k = Math.abs(d - e)
      return [k < 0.026 ? 0.82 : 0.96 + 0.12 * Math.sin(Math.PI * k * 2), 1, 1, 1]
    }
    case w.veil:
      return [0.81 + 0.072 * Math.cos(6 * Math.PI * u), 32, 29, 28]
    case w.chiffon:
      return [0.84 + 0.082 * Math.cos(4 * Math.PI * (u + 0.12 * Math.cos(2 * Math.PI * v))), 25, 21, 19]
    case w.organza:
      return [0.9 + 0.06 * Math.cos(4 * Math.PI * u), 23, 19, 16]
    case w.hair: {
      // A seamless tile aligned to each tress. The wide shadow bands split
      // into smaller fibres as their guides drift in and out of alignment.
      const across = 2 * Math.PI * u,
        along = 2 * Math.PI * v
      const strand =
        across +
        0.048 * Math.sin(3 * across + along) +
        0.027 * Math.sin(5 * across - along) +
        0.041 * Math.sin(along)
      const layers =
        0.137 * Math.cos(5 * strand + 0.6) +
        0.148 * Math.sin(8 * strand - 0.82) +
        0.169 * Math.cos(11 * strand) +
        0.137 * Math.sin(17 * strand + 0.7) +
        0.105 * Math.cos(21 * strand + 0.3)
      const filament = Math.max(0, Math.cos(7 * strand + 0.74 * Math.sin(5 * strand + along))) ** 10
      const shine = (8 + 18 * Math.cos(4 * across - along) ** 4) * filament
      return [0.982 + 0.427 * layers, 0.583 * shine, 0.492 * shine, 0.433 * shine]
    }
    case w.twill:
      return [1 + 0.033 * Math.sin(6 * Math.PI * (u + v)), 0, 0, 0]
    case w.linen: {
      const warp = Math.sin(26 * Math.PI * u) + 0.75 * Math.sin(16 * Math.PI * u + 1.38)
      const weft = Math.cos(20 * Math.PI * v + 0.24) + 0.49 * Math.sin(10 * Math.PI * v)
      return [1 + 0.043 * warp + 0.046 * weft, 1, 1, 1]
    }
    case w.moire: {
      const wave = 10 * Math.PI * v + 2.1 * Math.sin(2 * Math.PI * u)
      const ridge = Math.cos(wave) + 0.48 * Math.sin(wave * 2 + Math.cos(6 * Math.PI * u))
      return [1 + 0.085 * ridge, 2, 2, 2]
    }
    case w.cables: {
      const wave = 2 * Math.PI * v
      const shift = 0.183 * Math.sin(wave)
      const near = Math.abs(x + (Math.cos(wave) > 0 ? shift : -shift))
      const far = Math.abs(x - (Math.cos(wave) > 0 ? shift : -shift))
      const cable =
        near < 0.13 ? 0.119 * Math.cos(near * 22) : far < 0.14 ? 0.084 * Math.cos(far * 21) : -0.068
      return [1 + cable + 0.022 * Math.cos(36 * Math.PI * (x + shift)), 1, 1, 1]
    }
    case w.stars: {
      const star = (x: number, y: number) => {
        const a = Math.atan2(x, -y)
        const angle = Math.abs(a - Math.round(a / (0.4 * Math.PI)) * (0.4 * Math.PI))
        return Math.hypot(x, y) * Math.cos(angle - 0.4 * Math.PI) < 0.064
      }
      return star(x, y) || star((0.5 - d) * 1.61, (0.5 - e) * 1.61)
        ? [0.27, 185, 168, 121]
        : [1, 0, 0, 0]
    }
    case w.chevron:
      return [1 + 0.075 * Math.sin(10 * Math.PI * (d + v)), 1, 1, 1]
    case w.wool: {
      const yarn = Math.sin((u * 287 + v * 479) * Math.PI) * 12903.13
      return [
        1 + 0.21 * (yarn - Math.floor(yarn) - 0.5) + 0.035 * Math.sin(12 * Math.PI * (u - v)),
        2,
        2,
        2,
      ]
    }
    default:
      return [1, 0, 0, 0]
  }
}

// Mips keep small checks and diagonals stable as the model rotates. Store
// RGB addends next to the exposure multiplier for one lookup per fragment.
const tiles: Float32Array[][] = []
export function clothTile(id: number, level: number) {
  const maps = (tiles[id] ??= [])
  if (maps[level]) return maps[level]
  for (let i = maps.length; i <= level; i++) {
    const span = 64 >> i,
      previous = maps[i - 1]
    const out = new Float32Array(span * span * 4)
    for (let y = 0; y < span; y++)
      for (let x = 0; x < span; x++) {
        const k = 4 * (x + y * span)
        if (!i) out.set(sample(id, (x + 0.5) / span, (y + 0.5) / span), k)
        else {
          const j = 8 * x + 16 * y * span
          for (let channel = 0; channel < 4; channel++) {
            const a = j + channel,
              b = a + 8 * span
            out[k + channel] = 0.25 * (previous[a] + previous[a + 4] + previous[b] + previous[b + 4])
          }
        }
      }
    if (id === w.hair && i > 0) {
      // Let fine strands merge in the distance. This keeps narrow
      // highlights from shimmering as the camera crosses a texture cell.
      const fade = 1 / (1 + 0.27 * i)
      for (let k = 0; k < out.length; k += 4) {
        out[k] = 1 + (out[k] - 1) * fade
        out[k + 1] *= fade
        out[k + 2] *= fade
        out[k + 3] *= fade
      }
    }
    maps.push(out)
  }
  return maps[level]
}

// Satin has a broad directional highlight that follows the drape as the
// camera orbits. Work in the camera basis at vertices, outside the pixel loop.
export function satinLight(
  uv: Float32Array,
  normals: Float32Array,
  color: Float32Array,
  basis: number[][],
) {
  const [u, v, n] = basis
  for (let i = 0; i < uv.length; i += 3) {
    const id = uv[i] >> 8
    if (id !== w.silk && id !== w.patent && id !== w.sheen) continue
    const a = normals[i],
      b = normals[i + 1],
      c = normals[i + 2]
    const x = u[0] * a + u[1] * b + u[2] * c
    const y = v[0] * a + v[1] * b + v[2] * c
    const z = n[0] * a + n[1] * b + n[2] * c
    if (id === w.patent) {
      // Small reflected lights on the curved toe and outside leather edge.
      const a = Math.max(0, -0.39 * x + 0.74 * y + 0.55 * z)
      const b = Math.max(0, 0.61 * x + 0.49 * y + 0.62 * z)
      const spec =
        a ** 72 * 117 +
        b ** 52 * 68 +
        Math.max(0, 0.406 * z - 0.903 * x + 0.134 * y) ** 21 * 39 +
        Math.max(0, -0.15 * x + 0.48 * y + 0.864 * z) ** 76 * 75
      const g = spec * (color[i] > 65 ? 0.64 : 1.17)
      color[i] = color[i] * 0.8 + g
      color[i + 1] = color[i + 1] * 0.75 + g * 0.96
      color[i + 2] = color[i + 2] * 0.77 + g * 0.91
      continue
    }
    if (id === w.silk) {
      // A narrow reflection across the weave and a wide one along the
      // grain. Tint the sheen with the pigment to keep jewel colors vivid.
      const d = 1 / Math.sqrt(Math.max(0.081, 1 - y * y))
      const key = Math.max(0, (0.859 * z - 0.511 * x) * d)
      const strip = Math.max(0, (0.773 * z + 0.634 * x) * d)
      const rim = Math.max(0, 0.883 * z - 0.159 * x + 0.442 * y)
      const fade = Math.max(0.3, 0.66 + 0.69 * y) / d
      const shine = (67 * key ** 42 + 41 * strip ** 37) * fade + 38 * rim ** 27
      const tone = Math.max(color[i], color[i + 1], color[i + 2], 1)
      const diffuse = 0.67 + 0.062 * Math.max(0, z) + 0.00098 * Math.max(0, tone - 128)
      const tint = diffuse + (0.49 * shine) / tone
      color[i] = color[i] * tint + shine * 0.51
      color[i + 1] = color[i + 1] * tint + shine * 0.49
      color[i + 2] = color[i + 2] * tint + shine * 0.5
      continue
    }
    // The quieter finish is shared by stockings and lighter garments.
    const shine = Math.max(0, 0.809 * z - 0.55 * x + 0.189 * y)
    const rim = Math.max(0, 0.47 * z + 0.875 * x + 0.068 * y)
    const g = 41 * shine ** 15 + 26 * rim ** 12
    color[i] += g
    color[i + 1] += g * 0.69
    color[i + 2] += g * 0.76
  }
}
