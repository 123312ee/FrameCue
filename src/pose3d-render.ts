// Software projection and depth buffering. Canvas is just the presentation
// surface. No GPU, network, WebGL context or model downloads are required.
import {
  cameraDistance,
  fittedRig,
  axes,
  clamp,
  sub,
  dot,
  projectBody,
  type V,
  type Rig,
  type Axes,
} from './pose3d-rig.ts'
import type { Recipe } from './engine.ts'
import type { Mesh } from './pose3d-mesh.ts'
import { clothTile, satinLight } from './pose3d-clothes-texture.ts'
import { finish } from './pose3d-shading.ts'
import { smoothContours } from './pose3d-contours.ts'
import { clearCanopy } from './pose3d-umbrella.ts'

export { finish, smoothContours }

export type Camera = {
  upper: boolean
  yaw: number
  pitch: number
  zoom: number
  panX: number
  panY: number
}
export const camera = (yaw = 0, pitch = 0, upper = false): Camera => ({
  yaw,
  pitch,
  upper,
  zoom: 1,
  panX: 0,
  panY: 0,
})
export type FrozenSensor = { root: V; scale: number; x: number; y: number }
type Project = (v: V) => V
type Projection = {
  screen: Float32Array
  basis: Axes
  scale: number
  project: Project
  underFloor: boolean
}

// Project into a sensor plane, then fit the projected silhouette with a small
// margin. Reciprocal depth is affine inside a triangle, unlike camera-space Z.
export function projectMesh(
  mesh: Mesh,
  r: Rig,
  view: Camera,
  w: number,
  h: number,
  frozen?: FrozenSensor,
): Projection {
  const { xyz, bodyEnd } = mesh,
    screen = new Float32Array(xyz.length)
  const basis = axes(view.yaw, -view.pitch)
  const [u, v, n] = basis
  const root = frozen?.root ?? r.root
  const [ox, oy, oz] = root
  const distance = cameraDistance
  let left = Infinity,
    right = -Infinity,
    bottom = Infinity,
    top = -Infinity
  for (let i = 0; i < xyz.length; i += 3) {
    const x = xyz[i] - ox,
      y = xyz[i + 1] - oy,
      z = xyz[i + 2] - oz
    const k = distance / (distance - x * n[0] - y * n[1] - z * n[2])
    const a = k * (x * u[0] + y * u[1] + z * u[2])
    const b = k * (x * v[0] + y * v[1] + z * v[2])
    screen[i] = a
    screen[i + 1] = b
    screen[i + 2] = k
    const up = r.body[1]
    if (i < bodyEnd * 3 && (!view.upper || x * up[0] + y * up[1] + z * up[2] > 13)) {
      left = Math.min(left, a)
      right = Math.max(right, a)
      bottom = Math.min(bottom, b)
      top = Math.max(top, b)
    }
  }
  const scale = frozen
    ? frozen.scale * h
    : Math.min((0.86 * w) / (right - left), (0.855 * h) / (top - bottom)) * view.zoom
  const x0 = frozen ? w * frozen.x : w * (0.5 + view.panX) - (scale * (left + right)) / 2
  const y0 = frozen ? h * frozen.y : h * (0.5 + view.panY) + (scale * (top + bottom)) / 2
  for (let i = 0; i < screen.length; i += 3) {
    screen[i] = x0 + screen[i] * scale
    screen[i + 1] = y0 - screen[i + 1] * scale
  }
  const project = (p: V): V => {
    const d = sub(p, root)
    const k = distance / Math.max(1, distance - dot(d, n))
    return [x0 + dot(d, u) * k * scale, y0 - dot(d, v) * k * scale, k]
  }
  return { screen, basis, scale, project, underFloor: oy + distance * n[1] < 0 }
}

/** Re-express the studio crop as editable orbit controls. Keep the same
 * projected root and pixel scale, including seated and reclining poses.
 * A deliberate move to full body must still fit the entire silhouette. */
export function studioOrbitCamera(
  mesh: Mesh,
  rig: Rig,
  recipe: Recipe,
  yaw: number,
  pitch: number,
  editing = false,
) {
  const half = !!rig.id?.startsWith('U')
  const frame = half && recipe.parts.frame !== 3 ? 0 : recipe.parts.frame
  const view = camera(yaw, pitch, half)
  if (editing || frame === 1) return view
  const lens = fittedRig(recipe, rig)
  const { w, h } = lens
  const [x, y] = lens.project(rig.root)
  const fit = (upper: boolean) => {
    const origin = camera(yaw, pitch, upper)
    const ref = projectMesh(mesh, rig, origin, w, h)
    const zoom = clamp(lens.scale / ref.scale, 0.55, 3)
    const [cx, cy] = ref.project(rig.root)
    const panX = (x - w / 2 - zoom * (cx - w / 2)) / w
    const panY = (y - h / 2 - zoom * (cy - h / 2)) / h
    const error =
      Math.max(0, Math.abs(panX) - 0.45, Math.abs(panY) - 0.45) +
      Math.abs(1 - (zoom * ref.scale) / lens.scale)
    return {
      view: { ...origin, panX: clamp(panX, -0.45, 0.45), panY: clamp(panY, -0.45, 0.45), zoom },
      error,
    }
  }
  const primary = fit(half || frame === 0 || frame === 3)
  if (primary.error < 1e-6 || half) return primary.view
  const other = fit(!primary.view.upper)
  return primary.error <= other.error ? primary.view : other.view
}

// Apply exactly the same fitted projection, pan and crop as the preview PNG.
// Keep facial points absent behind the head and drop the far ear/eye in profile.
export function cameraJoints(mesh: Mesh, rig: Rig, view: Camera, w: number, h: number) {
  const { project, basis } = projectMesh(mesh, rig, view, w, h)
  return projectBody(rig, w, h, project, view.upper && !!rig.id?.startsWith('U'), basis[2])
}

function shade(mesh: Mesh, basis: Axes) {
  const { normal, rgb } = mesh
  const output = new Float32Array(normal.length)
  const [u, v, n] = basis
  for (let i = 0; i < normal.length; i += 3) {
    const a = normal[i],
      b = normal[i + 1],
      c = normal[i + 2]
    const x = u[0] * a + u[1] * b + u[2] * c
    const y = v[0] * a + v[1] * b + v[2] * c
    const z = n[0] * a + n[1] * b + n[2] * c
    // The top byte is zero on ordinary pigments. The face uses wrapped
    // diffuse light and warm bounce, fine ink keeps its legibility in profile.
    const color = rgb[i / 3]
    const surface = color >>> 24
    const key = -0.48 * x + 0.61 * y + 0.632 * z
    const shine = Math.max(0, -0.255 * x + 0.384 * y + 0.886 * z)
    const edge = 1 - Math.max(0, z)
    const rim = edge * edge * edge * Math.max(0, 0.71 * x + 0.49 * y)
    const gloss2 = shine * shine,
      gloss4 = gloss2 * gloss2,
      gloss8 = gloss4 * gloss4
    const gloss = gloss8 * gloss8
    const face = surface === 1 || color === 0xf4c4ae
    const hair = surface === 3
    const ink = surface === 2
    const wrap = Math.max(0, 0.42 + 0.58 * key)
    const light = face
      ? 0.68 + 0.362 * wrap + 0.049 * y
      : ink
        ? 0.95 + 0.05 * Math.abs(z)
        : 0.665 + 0.382 * wrap + 0.065 * y
    const spark = ink
      ? 0
      : face
        ? 7 * gloss * shine + 21 * rim
        : hair
          ? 13 * gloss8 * gloss4 + 19 * rim
          : 13 * gloss + 35 * rim
    const bounce = face ? (1 - wrap) * 14 : 0
    output[i] = ((color >> 16) & 255) * light + spark + bounce
    output[i + 1] = ((color >> 8) & 255) * light + spark * 0.955 + 1.2
    output[i + 2] = (color & 255) * light + spark * 0.9 + 4.1 + bounce * 0.35
  }
  return output
}

export function raster(
  mesh: Mesh,
  projection: Projection,
  w: number,
  h: number,
  pixels: Uint8ClampedArray,
  depth: Float32Array,
  focus?: V,
  shaded?: Float32Array,
) {
  const { index, fabric: tex } = mesh
  const { screen: s, basis } = projection
  const color = shaded ?? shade(mesh, basis)
  if (tex && !shaded) satinLight(tex, mesh.normal, color, basis)
  pixels.fill(0)
  depth.fill(0)
  for (let i = 0; i < index.length; i += 3) {
    if (projection.underFloor && index[i] >= mesh.bodyEnd) continue
    const a = index[i] * 3,
      b = index[i + 1] * 3,
      c = index[i + 2] * 3
    const ax = s[a],
      ay = s[a + 1],
      bx = s[b],
      by = s[b + 1],
      cx = s[c],
      cy = s[c + 1]
    const dx = bx - ax,
      dy = by - ay,
      ex = cx - ax,
      ey = cy - ay
    const det = dx * ey - dy * ex
    if (Math.abs(det) < 0.0001) continue
    const xmin = Math.max(0, Math.ceil(Math.min(ax, bx, cx)))
    const xmax = Math.min(w - 1, Math.floor(Math.max(ax, bx, cx)))
    const ymin = Math.max(0, Math.ceil(Math.min(ay, by, cy)))
    const ymax = Math.min(h - 1, Math.floor(Math.max(ay, by, cy)))
    if (xmax < xmin || ymax < ymin) continue
    const du = ey / det,
      dv = -dy / det
    // The seam wraps at one turn. Unwrap each edge relative to vertex A
    // before interpolating, then perspective-correct UVs using the depth.
    const code = tex?.[a] || 0
    let tile: Float32Array | undefined
    let mask = 0,
      au = 0,
      av = 0,
      bu = 0,
      bv = 0,
      cu = 0,
      cv = 0,
      invLight = 0
    if (code && tex) {
      const count = code & 255
      const u0 = tex[a + 1],
        u1 = tex[b + 1] - u0,
        u2 = tex[c + 1] - u0
      const uB = (u1 - Math.round(u1)) * count,
        uC = (u2 - Math.round(u2)) * count
      const vB = tex[b + 2] - tex[a + 2],
        vC = tex[c + 2] - tex[a + 2]
      const scale =
        Math.max(
          Math.abs(uB * ey - uC * dy),
          Math.abs(vB * ey - vC * dy),
          Math.abs(uC * dx - uB * ex),
          Math.abs(vC * dx - vB * ex),
        ) / Math.abs(det)
      const level = clamp(Math.floor(Math.log2(Math.max(1, scale * 48))), 0, 6)
      const span = 64 >> level
      tile = clothTile(code >> 8, level)
      mask = span - 1
      au = u0 * count * span * s[a + 2]
      av = tex[a + 2] * span * s[a + 2]
      bu = (u0 * count + uB) * span * s[b + 2]
      bv = tex[b + 2] * span * s[b + 2]
      cu = (u0 * count + uC) * span * s[c + 2]
      cv = tex[c + 2] * span * s[c + 2]
      const base = mesh.rgb[a / 3]
      invLight = 1 / (((base >> 16) & 255) + ((base >> 8) & 255) + (base & 255) + 24)
    }
    for (let y = ymin; y <= ymax; y++) {
      let u = ((xmin - ax) * ey - (y - ay) * ex) / det
      let v = ((y - ay) * dx - (xmin - ax) * dy) / det
      let p = y * w + xmin
      for (let x = xmin; x <= xmax; x++, u += du, v += dv, p++) {
        const t = 1 - u - v
        if (u < 0 || v < 0 || t < 0) continue
        const z = t * s[a + 2] + u * s[b + 2] + v * s[c + 2]
        if (z <= depth[p]) continue
        depth[p] = z
        const k = p * 4
        const red = t * color[a] + u * color[b] + v * color[c]
        const green = t * color[a + 1] + u * color[b + 1] + v * color[c + 1]
        const blue = t * color[a + 2] + u * color[b + 2] + v * color[c + 2]
        if (tile) {
          const tx = Math.floor((t * au + u * bu + v * cu) / z) & mask,
            ty = Math.floor((t * av + u * bv + v * cv) / z) & mask
          const key = 4 * (tx + ty * (mask + 1))
          const glow = clamp((red + green + blue + 24) * invLight, 0.5, 1.18)
          pixels[k] = red * tile[key] + glow * tile[key + 1]
          pixels[k + 1] = green * tile[key] + glow * tile[key + 2]
          pixels[k + 2] = blue * tile[key] + glow * tile[key + 3]
        } else {
          pixels[k] = red
          pixels[k + 1] = green
          pixels[k + 2] = blue
        }
        pixels[k + 3] = 255
      }
    }
  }
  if (focus) portraitSamples(mesh, projection, w, h, pixels, focus, color)
  if (mesh.canopy && !shaded) clearCanopy(mesh.canopy, projection, w, h, pixels, depth)
}

/** Resolve tiny lashes, flyaways and highlights in a full-length view. Sample
 * the same projected triangles at fractional offsets, including foreground
 * occluders. Reuse the vertex lighting, never the depth or mask of the crop.
 * Skip large close-ups and bound the temporary buffers to 520 × 520. */
function portraitSamples(
  mesh: Mesh,
  pr: Projection,
  w: number,
  h: number,
  pixels: Uint8ClampedArray,
  focus: V,
  shaded: Float32Array,
) {
  const [cx, cy, z] = pr.project(focus)
  const radius = Math.ceil(13 * pr.scale * z)
  if (radius < 4 || radius > 130) return
  const n = radius <= 84 ? 3 : 2
  const x0 = Math.max(0, Math.round(cx) - radius)
  const y0 = Math.max(0, Math.round(cy) - radius)
  const cols = Math.min(w, Math.round(cx) + radius) - x0
  const rows = Math.min(h, Math.round(cy) + radius) - y0
  if (cols < 1 || rows < 1) return
  const width = cols * n,
    height = rows * n
  const screen = pr.screen.slice()
  const offset = (n - 1) * 0.5
  for (let j = 0; j < screen.length; j += 3) {
    screen[j] = (screen[j] - x0) * n + offset
    screen[j + 1] = (screen[j + 1] - y0) * n + offset
  }
  const detail = new Uint8ClampedArray(width * height * 4)
  raster(
    mesh,
    { ...pr, screen },
    width,
    height,
    detail,
    new Float32Array(width * height),
    undefined,
    shaded,
  )
  for (let y = 0; y < rows; y++) {
    let target = ((y + y0) * w + x0) * 4
    for (let x = 0; x < cols; x++, target += 4) {
      if (!pixels[target + 3]) continue
      let r = 0,
        g = 0,
        b = 0,
        count = 0
      for (let dy = 0; dy < n; dy++) {
        let k = ((y * n + dy) * width + x * n) * 4
        for (let dx = 0; dx < n; dx++, k += 4) {
          if (!detail[k + 3]) continue
          count++
          r += detail[k]
          g += detail[k + 1]
          b += detail[k + 2]
        }
      }
      if (count) {
        pixels[target] = r / count
        pixels[target + 1] = g / count
        pixels[target + 2] = b / count
      }
    }
  }
}

export function depthImage(buffer: Float32Array, screen: Float32Array, pixels: Uint8ClampedArray) {
  let far = Infinity,
    near = -Infinity
  for (let i = 2; i < screen.length; i += 3) {
    const k = screen[i]
    if (k > 0 && Number.isFinite(k)) {
      if (k < far) far = k
      if (k > near) near = k
    }
  }
  const scale = near > far ? 223 / (near - far) : 0
  let any = false
  for (let i = 0, p = 0; i < buffer.length; i++, p += 4) {
    const k = buffer[i]
    let level = 0
    if (k > 0 && Number.isFinite(k) && Number.isFinite(far)) {
      any = true
      level = scale ? clamp(32 + (k - far) * scale, 32, 255) : 170
    }
    pixels[p] = pixels[p + 1] = pixels[p + 2] = level
    pixels[p + 3] = 255
  }
  return any
}
