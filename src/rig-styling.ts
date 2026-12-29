import type { Recipe } from './engine.ts'
import type { Mesh } from './pose3d-mesh.ts'
import { clamp } from './rig-vectors.ts'

// Indexed by the public trait lists in portrait.ts. Unspecified fields leave
// the original pose-card measurements and colors completely unchanged.
export function proportions(base: number[], { portrait: p }: Recipe) {
  const [shoulders, chest, waist, hips, girth, length, neck] = base
  const { shoulder = -1, legs = -1, waist: torso = -1, height = -1 } = p || {}
  const choose = (key: number, v: number[]) => v[key] ?? 0
  const stature = choose(height, [-0.072, -0.048, -0.028, -0.007, 0.014, 0.033, 0.056, 0.088])
  return {
    shoulders: shoulders + choose(shoulder, [0.32, -1.2, -0.38, 1.24, -0.1]),
    shoulderRise: choose(shoulder, [0.46, -0.3, -1, 0.4, -0.13]),
    chest: chest + choose(torso, [0.06, 1.18, -1.15, -0.2, 0.12]),
    waist: waist + choose(torso, [0.1, -0.87, 0.25, -0.46, 0.24]),
    hips: hips + choose(legs, [0.95, -0.11, 0.5, 0.13, -1.13]),
    girth,
    legGirth: girth + choose(legs, [-0.058, -0.034, 0.065, 0.038, -0.025]),
    length: clamp(length + stature + choose(legs, [0.007, 0.041, 0.004, -0.005, -0.014]), 0.85, 1.21),
    neck: neck + choose(shoulder, [0.8, 0.1, 1.38, 0.05, 0.22]) + stature * 10,
  }
}

const complexions = [0xf4caba, 0xf9d7cc, 0xf6cdaf, 0xd79e7b, 0xe3aa7d, 0xc79b73, 0xb37a58]
const skin = 0xf4c4ae
// Face colors are blended with individual blush, occlusion and highlight
// pigments. Scale each RGB channel instead of replacing the local lighting.
// Preserve surface class in the high byte so hair and eyeliner are untouched.
export function toneSkin(mesh: Mesh, { portrait: p }: Recipe) {
  if (p?.skin === undefined) return
  const tone = complexions[p.skin]
  if (!tone) return
  const red = (tone >> 16) / (skin >> 16),
    green = ((tone >> 8) & 255) / ((skin >> 8) & 255),
    blue = (tone & 255) / (skin & 255)
  const pigment = (v: number) => clamp(Math.round(v), 0, 255)
  for (let i = 0; i < mesh.bodyEnd; i++) {
    const c = mesh.rgb[i]
    if (c === skin) {
      mesh.rgb[i] = tone | 0x1000000
      continue
    }
    if (c >>> 24 !== 1) continue
    mesh.rgb[i] =
      0x1000000 |
      (pigment(((c >> 16) & 255) * red) << 16) |
      (pigment(((c >> 8) & 255) * green) << 8) |
      pigment((c & 255) * blue)
  }
}
