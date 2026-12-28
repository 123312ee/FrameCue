import type { Recipe } from './engine.ts'
import type { Pack } from './packs.ts'
import { fabricRule } from './wardrobe.ts'
import { visualFor } from './board.ts'
import { fields } from './catalog.ts'
import { cell } from './assets.ts'
import { cardCanvas } from './shot-guide.ts'
import { textileSample } from './textile-sample.ts'
import { outfitColors } from './drawing.ts'

// Store only synthesised cloth. Never keep a private card alive between packs.
const swatches = new Map<string, HTMLCanvasElement>()
function sample(r: Recipe, fabric: number, small: boolean) {
  const color = r.custom.outfit?.swatch || outfitColors[r.parts.outfit]
  const key = [color, r.parts.outfit, fabric, small].join(':')
  const cached = swatches.get(key)
  if (cached) return cached
  const image = textileSample({ ...r, parts: { ...r.parts, fabric } }, small)
  if (!image) return
  if (swatches.size >= 14) swatches.delete(swatches.keys().next().value!)
  swatches.set(key, image)
  return image
}
export function materialPanel(modal: HTMLDialogElement, r: Recipe, pack?: Pack) {
  const root = modal.querySelector<HTMLElement>('.fit-main')
  const preview = root?.querySelector<HTMLElement>('.fit-preview')
  if (!root || !preview) return
  const rule = fabricRule(r.parts)
  function show(image: HTMLCanvasElement, idx: number, full: boolean) {
    if (!root?.isConnected || !preview) return
    const holder = full ? preview : root.querySelector('.weave-' + idx)
    if (!holder) return
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const context = canvas.getContext('2d')
    if (!context) return
    context.drawImage(image, 0, 0)
    canvas.className = 'fit-textile'
    canvas.setAttribute('aria-hidden', 'true')
    if (full) preview.classList.add(idx ? 'with-sample' : 'with-source')
    holder.append(canvas)
  }
  const outfit =
    visualFor(r, 'outfit', pack) ||
    (!r.custom.outfit ? { ...cell('clothes', r.parts.outfit), aspect: 1 } : undefined)
  if (outfit)
    void cardCanvas(outfit)
      .then((img) => {
        show(img, 0, false)
        if (!rule.active) show(img, 0, true)
      })
      .catch(() => {
        /* Static swatch stays available. */
      })
  // Start with the selected material. Yield between thumbnails, and stop as
  // soon as the dialog changes. Static weave icons are always the fallback.
  const queue = fields.fabric.map((_, i) => i).slice(1)
  if (rule.active) queue.unshift(-rule.fabric)
  function next() {
    if (!root?.isConnected || !queue.length) return
    const k = queue.shift()!
    try {
      const sampleImage = sample(r, Math.abs(k), k > 0)
      if (sampleImage) show(sampleImage, Math.abs(k), k < 0)
    } catch {
      /* The position diagram remains visible if canvas is unavailable. */
    }
    if (queue.length) requestAnimationFrame(next)
  }
  requestAnimationFrame(next)
}
