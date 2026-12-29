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
  Y,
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

function studio(ctx: CanvasRenderingContext2D, r: Rig, pr: Projection) {
  const { width: w, height: h } = ctx.canvas
  const { project, scale, basis } = pr
  const background = ctx.createRadialGradient(
    w * 0.45,
    h * 0.36,
    1,
    w * 0.45,
    h * 0.36,
    Math.hypot(w, h) * 0.65,
  )
  background.addColorStop(0, '#fcfaf6')
  background.addColorStop(1, '#dfdcd5')
  ctx.fillStyle = background
  ctx.fillRect(0, 0, w, h)
  if (pr.underFloor) return
  const [x, y] = project([0, 0, 0])
  const high = clamp(dot(basis[2], Y) + r.root[1] / cameraDistance, 0.04, 1)
  const radius = scale * 84
  // A subdued world-space grid helps distinguish front/back foot placement.
  ctx.save()
  const grid = ctx.createRadialGradient(x, y, 0, x, y, radius * 1.7)
  grid.addColorStop(0, '#6c635950')
  grid.addColorStop(1, '#83776b00')
  ctx.strokeStyle = grid
  ctx.lineWidth = Math.max(0.5, h * 0.001)
  ctx.beginPath()
  for (let j = -144; j <= 144; j += 18) {
    for (const s of [true, false]) {
      const [a, b] = project(s ? [j, 0, -144] : [-144, 0, j])
      const [c, d] = project(s ? [j, 0, 144] : [144, 0, j])
      ctx.moveTo(a, b)
      ctx.lineTo(c, d)
    }
  }
  ctx.stroke()
  function shadow(o: V, a: number, b: number, alpha: number) {
    const [cx, cy, k] = project([o[0], 0, o[2]])
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(a * scale * k, b * scale * k * Math.max(0.12, high))
    const fill = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    fill.addColorStop(0, 'rgba(59,39,31,' + alpha + ')')
    fill.addColorStop(1, 'rgba(59,39,31,0)')
    ctx.fillStyle = fill
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
  }
  shadow(r.root, 53, 44, 0.19)
  for (const leg of r.legs) {
    if (leg.ankle[1] < 18) shadow(leg.ankle, 16, 18, 0.37)
    if (leg.knee[1] < 16) shadow(leg.knee, 14, 14, 0.26)
  }
  ctx.restore()
}

function skeleton(ctx: CanvasRenderingContext2D, r: Rig, pr: Projection) {
  const w = clamp(pr.scale * 0.7, ctx.canvas.height / 256, ctx.canvas.height / 80)
  const line = (points: V[], color: string) => {
    const screen = points.map(pr.project)
    ctx.beginPath()
    screen.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#fff9ef'
    ctx.lineWidth = 1.86 * w
    ctx.stroke()
    ctx.strokeStyle = color
    ctx.lineWidth = w
    ctx.stroke()
    for (const [x, y] of screen) {
      ctx.beginPath()
      ctx.arc(x, y, w * 1.45, 0, 2 * Math.PI)
      ctx.fillStyle = color
      ctx.fill()
      ctx.strokeStyle = '#fffaf5'
      ctx.lineWidth = 0.57 * w
      ctx.stroke()
    }
  }
  line([r.root, r.collar, r.head], '#31394b')
  for (const [i, arm] of r.arms.entries()) {
    const leg = r.legs[i]
    const ink = arm.side < 0 ? '#e6542a' : '#226b9f'
    line([r.collar, arm.shoulder, arm.elbow, arm.wrist, arm.palm], ink)
    line([r.root, leg.hip, leg.knee, leg.ankle], ink)
  }
}

/** The raster stores reciprocal camera depth. Larger values are nearer.
 * Reserve black for background. Use the full mesh range to avoid jumps
 * in contrast while panning across a cropped figure. */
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
export function painter(mesh: Mesh, r: Rig) {
  const layer = document.createElement('canvas')
  const ink = layer.getContext('2d')
  if (!ink) throw Error('无法创建三维预览画布。')
  let rgba: ImageData | undefined,
    depth = new Float32Array(0)
  const draw = (
    canvas: HTMLCanvasElement,
    view: Camera,
    showBones: boolean,
    smooth = false,
    showDepth = false,
    frozen?: FrozenSensor,
    art?: (actor: HTMLCanvasElement, projection: ReturnType<typeof projectMesh>) => HTMLCanvasElement,
  ) => {
    const ctx = canvas.getContext('2d')
    if (!ctx) throw Error('浏览器没有启用画布。')
    // Native-resolution canvases avoid fractional CSS resampling artifacts.
    // Supersample stills only, bounding the extra buffers on high-DPI devices.
    const factor = smooth ? clamp(1440 / Math.max(canvas.width, canvas.height), 1, 2) : 1
    const w = Math.ceil(canvas.width * factor),
      h = Math.ceil(canvas.height * factor)
    if (!rgba || rgba.width !== w || rgba.height !== h) {
      layer.width = w
      layer.height = h
      rgba = ink.createImageData(w, h)
      depth = new Float32Array(w * h)
    }
    const pr = projectMesh(mesh, r, view, w, h, frozen)
    const stage = factor === 1 ? pr : projectMesh(mesh, r, view, canvas.width, canvas.height, frozen)
    const composite = !showDepth && !showBones ? art : undefined
    if (!showDepth && !composite) studio(ctx, r, stage)
    raster(
      mesh,
      pr,
      w,
      h,
      rgba.data,
      depth,
      smooth && !showDepth && !showBones && factor < 2 ? r.head : undefined,
    )
    if (smooth && !showBones && !showDepth) {
      finish(pr, w, h, rgba.data, depth)
      // Small canvases already get 2× supersampling in each dimension.
      if (factor < 2) smoothContours(mesh, pr, w, h, rgba.data, depth)
    }
    const visible = !showDepth || depthImage(depth, pr.screen, rgba.data)
    ink.putImageData(rgba, 0, 0)
    ctx.globalAlpha = showBones && !showDepth ? 0.35 : 1
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(composite ? composite(layer, pr) : layer, 0, 0, canvas.width, canvas.height)
    ctx.globalAlpha = 1
    if (showBones && !showDepth) skeleton(ctx, r, stage)
    return visible
  }
  // A dragged wrist changes the geometry every frame, not the sensor.
  // Reuse the offscreen canvas, color image and depth allocation.
  return Object.assign(draw, {
    setScene(nextMesh: Mesh, nextRig: Rig) {
      mesh = nextMesh
      r = nextRig
    },
  })
}
