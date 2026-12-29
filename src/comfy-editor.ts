import type { ShotSettings } from '../tools/comfy-flow.mjs'
import { loadPhoto } from './assets.ts'
import { readResultImage } from './result-image.ts'
import { canvasFor, drawFit } from './shot-guide.ts'

export function encode(c: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(b) : reject(Error('无法生成参考图，请调小尺寸。'))), 'image/png'),
  )
}
export async function pixels(file: File | Blob, preserve = false) {
  const data = await readResultImage(
    file instanceof File ? file : new File([file], 'image.png', { type: 'image/png' }),
  )
  try {
    const image = await loadPhoto(data.url)
    const k = Math.min(1, 2048 / Math.max(data.width, data.height))
    const { c, ctx } = canvasFor(
      Math.max(1, Math.round(k * data.width)),
      Math.max(1, Math.round(k * data.height)),
    )
    if (!preserve) {
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, c.width, c.height)
    }
    ctx.drawImage(image, 0, 0, c.width, c.height)
    return c
  } finally {
    URL.revokeObjectURL(data.url)
  }
}
export function fit(source: HTMLCanvasElement, shot: ShotSettings) {
  const { c, ctx } = canvasFor(shot.width, shot.height)
  drawFit(ctx, source, 0, 0, c.width, c.height, true)
  return c
}
type Point = { x: number; y: number }
type Stroke = { points: Point[]; size: number }
function paint(ctx: CanvasRenderingContext2D, s: Stroke) {
  const { width: w, height: h } = ctx.canvas
  ctx.lineWidth = s.size * Math.min(w, h)
  ctx.strokeStyle = '#ff6034'
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.beginPath()
  const start = s.points[0]
  ctx.moveTo(start.x * w, start.y * h)
  if (s.points.length === 1) ctx.lineTo(start.x * w + 0.01, start.y * h + 0.01)
  else for (let i = 1; i < s.points.length; i++) ctx.lineTo(s.points[i].x * w, s.points[i].y * h)
  ctx.stroke()
}
// Coordinates are normalized against the cropped target, never the original
// photo. Resizing at a different aspect resets marks instead of moving them.
export class PaintMask {
  strokes: Stroke[] = []
  brush = 8
  aspect = 0
  get hasPaint() {
    return this.strokes.length > 0
  }
  undo() {
    this.strokes.pop()
  }
  clear() {
    this.strokes = []
  }
  setAspect(ratio: number) {
    const reset = this.hasPaint && Math.abs(this.aspect - ratio) > 0.001
    if (reset) this.clear()
    this.aspect = ratio
    return reset
  }
  bind(base: HTMLCanvasElement, update: () => void) {
    const { c, ctx } = canvasFor(base.width, base.height)
    c.className = 'fcg-brush'
    c.setAttribute('aria-label', '在需要重绘的部位拖动笔刷')
    const redraw = () => {
      ctx.clearRect(0, 0, c.width, c.height)
      ctx.drawImage(base, 0, 0)
      ctx.globalAlpha = 0.61
      for (const stroke of this.strokes) paint(ctx, stroke)
      ctx.globalAlpha = 1
    }
    redraw()
    let drawing: Stroke | undefined,
      pointer = -1
    const point = (e: PointerEvent) => {
      const r = c.getBoundingClientRect()
      return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }
    }
    c.onpointerdown = (e) => {
      if (drawing || e.button !== 0 || this.strokes.length >= 250) return
      e.preventDefault()
      pointer = e.pointerId
      c.setPointerCapture(pointer)
      drawing = { points: [point(e)], size: this.brush / 100 }
      this.strokes.push(drawing)
      redraw()
    }
    c.onpointermove = (e) => {
      if (!drawing || pointer !== e.pointerId || drawing.points.length >= 4096) return
      const p = point(e),
        last = drawing.points[drawing.points.length - 1]
      drawing.points.push(p)
      ctx.globalAlpha = 0.61
      paint(ctx, { ...drawing, points: [last, p] })
      ctx.globalAlpha = 1
    }
    c.onlostpointercapture = (e) => {
      if (e.pointerId !== pointer) return
      drawing = undefined
      pointer = -1
      redraw()
      update()
    }
    return c
  }
  apply(c: HTMLCanvasElement) {
    const ctx = c.getContext('2d')!
    ctx.save()
    ctx.globalCompositeOperation = 'destination-out'
    for (const stroke of this.strokes) paint(ctx, stroke)
    ctx.restore()
  }
}
