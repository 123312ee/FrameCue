import type { Recipe } from './engine.ts'
import { exposure, lightBackdrop, lightSubject, finishPicture } from './light-preview.ts'
import type { Pack, Visual } from './packs.ts'
import { visualFor } from './board.ts'
import { loadPhoto, cell } from './assets.ts'
import { fittedRig, cameraDistance, projectBody, type V } from './pose3d-rig.ts'
import { raster, depthImage, finish, smoothContours, type projectMesh } from './pose3d-render.ts'
import { stillContacts } from './pose3d-still.ts'
import { poseScene } from './pose3d-scene.ts'
import { sampleOrbit } from './sample-view.ts'
import { studioFrame } from './direction.ts'
import { poseDocument, renderSkeleton } from './skeleton.ts'

export function cameraGuide(original: Recipe, edge = 1500, pack?: Pack) {
  const selected = sampleOrbit(original, pack, edge)
  if (selected) return selected.guide
  const r = studioFrame(original)
  const { mesh, rig } = poseScene(r)
  const lens = fittedRig(r, rig)
  const factor = Math.min(2048, Math.max(100, edge)) / Math.max(lens.w, lens.h)
  const w = Math.round(lens.w * factor),
    h = Math.round(lens.h * factor)
  const project = (v: V): V => {
    const [x, y, z] = lens.project(v)
    return [(x * w) / lens.w, (y * h) / lens.h, z / lens.scale]
  }
  const { xyz } = mesh
  const screen = new Float32Array(xyz.length)
  for (let i = 0; i < xyz.length; i += 3) screen.set(project([xyz[i], xyz[i + 1], xyz[i + 2]]), i)
  const projection = {
    project,
    screen,
    scale: lens.scale * factor,
    basis: lens.basis,
    underFloor: rig.root[1] + cameraDistance * lens.axis[1] < 0,
  }
  const points = projectBody(rig, w, h, project, lens.half, lens.axis)
  const doc = poseDocument(points, w, h)
  return { mesh, projection, doc, w, h, rig }
}
export type Guide = Omit<ReturnType<typeof cameraGuide>, 'projection'> & {
  projection: ReturnType<typeof projectMesh>
}

export function surface(g: Guide, detailed = false) {
  const { w, h } = g
  const pixels = new Uint8ClampedArray(w * h * 4)
  const depth = new Float32Array(w * h)
  raster(g.mesh, g.projection, w, h, pixels, depth, detailed ? g.rig.head : undefined)
  finish(g.projection, w, h, pixels, depth)
  smoothContours(g.mesh, g.projection, w, h, pixels, depth)
  return { pixels, depth }
}
export function canvasFor(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  if (!ctx) throw Error('浏览器无法打开画布。请先关闭其他大图。')
  return { c, ctx }
}
function layer(a: Uint8ClampedArray, w: number, h: number) {
  const { c, ctx } = canvasFor(w, h)
  const image = ctx.createImageData(w, h)
  image.data.set(a)
  ctx.putImageData(image, 0, 0)
  return c
}
// Keep the original aspect for comparison thresholds. A downsampled canvas
// has rounded pixel dimensions, which can shift an image across the limit.
const sources = new WeakMap<HTMLCanvasElement, { width: number; height: number }>()
export const sourceSize = (canvas: HTMLCanvasElement) => sources.get(canvas) ?? canvas

/** No screenshots or remote requests. Decode one card from the same verified
 * local sheet as the studio. Fit inside the frame unless the user asks to fill. */
export async function cardCanvas(visual: Visual) {
  const img = await loadPhoto(visual.url)
  const w = img.naturalWidth / visual.cols,
    h = img.naturalHeight / visual.rows
  if (w < 1 || h < 1) throw Error('图卡分辨率不足。')
  const scale = Math.min(1, 1500 / Math.max(w, h))
  const { c, ctx } = canvasFor(Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(h * scale)))
  ctx.drawImage(
    img,
    (visual.index % visual.cols) * w,
    Math.floor(visual.index / visual.cols) * h,
    w,
    h,
    0,
    0,
    c.width,
    c.height,
  )
  // The cross-products preserve the ratio even on an uneven sprite grid.
  sources.set(c, { width: img.naturalWidth * visual.rows, height: img.naturalHeight * visual.cols })
  return c
}
export function drawFit(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  x: number,
  y: number,
  w: number,
  h: number,
  fill = false,
) {
  const k = (fill ? Math.max : Math.min)(w / canvas.width, h / canvas.height)
  const a = canvas.width * k,
    b = canvas.height * k
  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y, w, h)
  ctx.clip()
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(canvas, x + (w - a) / 2, y + (h - b) / 2, a, b)
  ctx.restore()
}
export async function sceneCard(r: Recipe, pack?: Pack) {
  const selected = visualFor(r, 'scene', pack)
  const scene =
    selected || (!r.custom.scene ? { ...cell('scenes', r.parts.scene), aspect: 1 } : undefined)
  return scene ? cardCanvas(scene) : undefined
}
type ArtProjection = Pick<Guide, 'rig' | 'mesh' | 'projection'>
function groundShadow(ctx: CanvasRenderingContext2D, g: ArtProjection) {
  if (g.projection.underFloor) return
  const contact = (v: V, rx: number, rz: number, strength: number) => {
    const [x, y, k] = g.projection.project([v[0], 0, v[2]])
    const radius = g.projection.scale * k
    const angle = Math.max(0.13, Math.min(1, g.projection.basis[2][1] + g.rig.root[1] / cameraDistance))
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(radius * rx, radius * rz * angle)
    const color = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    color.addColorStop(0, 'rgba(30,20,11,' + strength + ')')
    color.addColorStop(1, 'rgba(30,20,11,0)')
    ctx.fillStyle = color
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
  }
  contact(g.rig.root, 54, 44, 0.21)
  const contacts = stillContacts(g.rig)
  for (const { point, a, b, alpha } of contacts) contact(point, a, b, alpha)
  // Pool base vertices into one contact for each chair leg. A projected
  // ankle and the feet of a chair often lie on different depth planes.
  if (g.rig.mode === 'seat') {
    const bases: V[] = []
    const { xyz, bodyEnd } = g.mesh
    for (let i = bodyEnd * 3; i < xyz.length; i += 3) {
      const x = xyz[i],
        y = xyz[i + 1],
        z = xyz[i + 2]
      if (
        y < -0.8 ||
        y > 1.8 ||
        contacts.some(({ point }) => (point[0] - x) ** 2 + (point[2] - z) ** 2 < 100)
      )
        continue
      const base = bases.find((v) => (v[0] - x) ** 2 + (v[2] - z) ** 2 < 12 ** 2)
      if (base) {
        base[1]++
        base[0] += (x - base[0]) / base[1]
        base[2] += (z - base[2]) / base[1]
      } else if (bases.length < 12) bases.push([x, 1, z])
    }
    for (const v of bases) contact(v, 12, 13, 0.44)
  }
  for (const leg of g.rig.legs) {
    if (leg.ankle[1] < 18) contact(leg.ankle, 15, 20, 0.45)
    if (leg.knee[1] < 16) contact(leg.knee, 14, 14, 0.3)
  }
}
export function stageArt(
  actor: HTMLCanvasElement,
  r: Recipe,
  bg: HTMLCanvasElement | undefined,
  guide: ArtProjection,
) {
  const { width: w, height: h } = actor
  const { c, ctx } = canvasFor(w, h)
  const base = ctx.createLinearGradient(0, 0, 0, h)
  base.addColorStop(0, '#f4f1ed')
  base.addColorStop(1, '#ded8d2')
  ctx.fillStyle = base
  ctx.fillRect(0, 0, w, h)
  if (bg) {
    ctx.save()
    ctx.filter = 'blur(' + Math.max(1, w / 520) + 'px)'
    drawFit(ctx, bg, -10, -10, w + 20, h + 20, true)
    ctx.restore()
    ctx.fillStyle = '#201b131c'
    ctx.fillRect(0, 0, w, h)
  }
  const light = exposure(r)
  const [x, y] = guide.projection.project(guide.rig.collar)
  lightBackdrop(ctx, light, [x, y])
  groundShadow(ctx, guide)
  lightSubject(ctx, actor, light)
  finishPicture(ctx, light, r.parts.style)
  return c
}
// An A/B preview only needs the lit composition. Avoid allocating another
// pose, depth image and reference sheet while the primary one is on screen.
export async function renderComparison(r: Recipe, g: Guide, pack?: Pack) {
  const place = await sceneCard(r, pack).catch(() => undefined)
  const actor = layer(surface(g, true).pixels, g.w, g.h)
  return stageArt(actor, r, place, g)
}
export async function guideImages(r: Recipe, pack?: Pack, edge = 1500, snapshot?: Guide) {
  const g = snapshot || cameraGuide(r, edge, pack)
  const { pixels, depth } = surface(g, true)
  const actor = layer(pixels, g.w, g.h)
  if (!depthImage(depth, g.projection.screen, pixels)) throw Error('当前画幅没有拍到人物，请调整景别。')
  const matte = layer(pixels, g.w, g.h)
  const pose = renderSkeleton(g.doc)
  const place = await sceneCard(r, pack).catch(() => undefined)
  const composition = stageArt(actor, r, place, g)
  return { actor, pose, matte, place, composition, doc: g.doc }
}
export type GuideImages = Awaited<ReturnType<typeof guideImages>>

// The board shows the selected look in the actual pose, not the clothes of
// the original gesture card. Keep the exact source available in the gallery.
// Work on the visible stage only. Tiny saved-item thumbnails stay lightweight.
export function enrichStage(root: HTMLElement, r: Recipe, flat = false, pack?: Pack) {
  const scene = root.querySelector<HTMLElement>('.desk .stage, .expanded, .shot-mat')
  if (scene) requestAnimationFrame(() => paintStage(scene, r, flat, pack))
}

// Each tile uses its own recipe and DOM node. Schedule at most one new model
// per frame so opening a set of three doesn't block the first interaction.
// A vote rebuilds the buttons but must leave the same three previews in place.
export function enrichTiles(
  root: HTMLElement,
  selector: string,
  recipes: Recipe[],
  pack?: Pack,
  reuse?: WeakMap<Recipe, HTMLCanvasElement>,
) {
  const pending: [HTMLElement, Recipe][] = []
  root.querySelectorAll<HTMLElement>(selector).forEach((node, i) => {
    const r = recipes[i]
    if (!r) return
    const cached = reuse?.get(r)
    const vector = node.querySelector('.sketch svg.fashion')
    if (vector && cached && !cached.isConnected) {
      vector.replaceWith(cached)
      cached.parentElement?.classList.add('fc-lit')
    } else pending.push([node, r])
  })
  const next = () => {
    const item = pending.shift()
    if (!item) return
    const [node, r] = item
    if (node.isConnected) paintStage(node, r, false, pack, reuse)
    if (pending.length) requestAnimationFrame(next)
  }
  if (pending.length) requestAnimationFrame(next)
}
function paintStage(
  scene: HTMLElement,
  r: Recipe,
  flat: boolean,
  pack?: Pack,
  reuse?: WeakMap<Recipe, HTMLCanvasElement>,
) {
  if (!scene.isConnected) return
  const pose = scene.querySelector<HTMLElement>('.board .b-pose .board-img')
  const vector = scene.querySelector<SVGSVGElement>('.sketch svg.fashion')
  const art = pose || (!flat ? vector : null)
  if (!art) return
  try {
    const size = art.getBoundingClientRect()
    if (size.width < 1 || size.height < 1) return
    const g = cameraGuide(r, Math.min(1400, Math.max(size.width, size.height) * 2), pack)
    const { pixels } = surface(g, true)
    const canvas = layer(pixels, g.w, g.h)
    const ctx = canvas.getContext('2d')!
    canvas.setAttribute('aria-hidden', 'true')
    if (!art.isConnected) return
    if (pose) {
      ctx.save()
      ctx.globalCompositeOperation = 'destination-over'
      groundShadow(ctx, g)
      ctx.restore()
      canvas.className = 'board-actor'
      pose.replaceChildren(canvas)
    } else {
      canvas.className = 'fashion fc-surface'
      art.replaceWith(canvas)
      // Replace the provisional cutout once the selected local background
      // has decoded. Do not paint a late result into a changed selection.
      void sceneCard(r, pack)
        .catch(() => undefined)
        .then((bg) => {
          if (!canvas.isConnected) return
          const picture = stageArt(canvas, r, bg, g)
          ctx.drawImage(picture, 0, 0)
          canvas.parentElement?.classList.add('fc-lit')
          reuse?.set(r, canvas)
        })
        .catch(() => {
          /* Leave the ungraded cutout visible. */
        })
    }
  } catch {
    /* Vector or original card remains available on canvas failure. */
  }
}
