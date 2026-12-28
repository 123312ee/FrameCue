// Side-by-side inspection is local. The unmodified preview and the returned
// image stay separate so a crop never becomes a conditioning image.
import { canvasFor } from './shot-guide.ts'
import type { poseDocument } from './skeleton.ts'

type Picture = HTMLCanvasElement
type Skeleton = ReturnType<typeof poseDocument>
type Focus = { x: number; y: number; scale: number }
const full = { x: 0.5, y: 0.5, scale: 1 }
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
export function limitFocus({ scale, x, y }: Focus): Focus {
  const s = clamp(scale, 1, 4)
  const r = 0.5 / s
  return { x: clamp(x, r, 1 - r), y: clamp(y, r, 1 - r), scale: s }
}

const parts = [
  ['face', '面部', [0, 14, 15, 16, 17]],
  ['hand', '手部', [4, 7]],
  ['cloth', '衣料', [1, 2, 5, 8, 11]],
  ['feet', '足部', [10, 13]],
] as const

// Pick only landmarks actually present in the exported projection, including
// a single visible wrist. Leave padding around two widely separated hands.
export function detailTargets(doc: Skeleton) {
  const a = doc.people[0].pose_keypoints_2d
  return parts.flatMap(([id, name, joints]) => {
    const indices = joints.filter((i) => a[i * 3 + 2] > 0)
    if (!indices.length) return []
    const xs = indices.map((i) => a[i * 3] / (doc.canvas_width - 1))
    const ys = indices.map((i) => a[i * 3 + 1] / (doc.canvas_height - 1))
    const x0 = Math.min(...xs),
      x1 = Math.max(...xs),
      y0 = Math.min(...ys),
      y1 = Math.max(...ys)
    const extent = Math.max(x1 - x0, y1 - y0)
    const scale = Math.min(id === 'face' ? 4 : 3, Math.max(1.1, Math.floor(10 / (extent + 0.16)) / 10))
    return [{ id, name, focus: limitFocus({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, scale }) }]
  })
}

export type Compared = boolean | 'trial' | 'original'
function draw(target: Picture, stage: Picture, actual: Picture, local: Compared, focus = full) {
  const ctx = target.getContext('2d')!
  const w = (target.width - 64) / 2,
    h = target.height - 96
  ctx.fillStyle = '#f9f8f5'
  ctx.fillRect(0, 0, target.width, target.height)
  ctx.imageSmoothingQuality = 'high'
  const { scale, x, y } = focus
  for (const [i, image] of [stage, actual].entries()) {
    const left = 24 + i * (w + 16)
    const label = !i
      ? local === 'original'
        ? '当前搭配'
        : '组合预览'
      : local === 'original'
        ? '原方案 · 同机位'
        : local === 'trial'
          ? '内置试拍 · 28471'
          : local
            ? '我的成图'
            : '参考成片'
    ctx.fillStyle = '#292e34'
    ctx.font = '600 28px Arial, sans-serif'
    ctx.fillText(label + (scale === 1 ? '' : ' · 局部 ' + scale + '×'), left, 47)
    ctx.fillStyle = '#eceae6'
    ctx.fillRect(left, 72, w, h)
    // Never stretch a returned landscape image to the aspect of a portrait.
    const k = Math.min(w / image.width, h / image.height)
    const dw = image.width * k,
      dh = image.height * k
    ctx.drawImage(
      image,
      (x - 0.5 / scale) * image.width,
      (y - 0.5 / scale) * image.height,
      image.width / scale,
      image.height / scale,
      left + (w - dw) / 2,
      72 + (h - dh) / 2,
      dw,
      dh,
    )
  }
}
export function comparisonPanel(stage: Picture, actual: Picture, local: Compared = false) {
  const factor = Math.min(1, 1220 / stage.width)
  const { c } = canvasFor(
    Math.round(stage.width * factor) * 2 + 64,
    Math.round(stage.height * factor) + 96,
  )
  draw(c, stage, actual, local)
  return c
}

export function inspectPair(
  toolbar: HTMLElement,
  originalCanvas: Picture,
  stage: Picture,
  actual: Picture,
  local: Compared,
  doc: Skeleton,
  button: HTMLButtonElement,
) {
  // Retain the original pixel buffer, not a second resampling of the two
  // inputs. A browser can rasterize repeated drawImage calls differently.
  const canvas = originalCanvas.cloneNode(false) as Picture
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(originalCanvas, 0, 0)
  originalCanvas.replaceWith(canvas)
  const targets = detailTargets(doc)
  toolbar.replaceChildren()
  toolbar.hidden = false
  let focus = full
  let drag: { id: number; x: number; y: number; start: Focus } | undefined
  const initial = button.lastChild!.textContent
  const add = (key: string, label: string, title: string) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.dataset.focus = key
    b.innerText = label
    b.title = title
    b.setAttribute('aria-label', title)
    toolbar.append(b)
    return b
  }
  const reset = add('all', '全图', '还原完整对照')
  for (const t of targets) add(t.id, t.name, '对照' + t.name + '细节')
  const minus = add('-', '−', '缩小两张图')
  const meter = document.createElement('output')
  meter.setAttribute('aria-label', '对照倍率')
  toolbar.append(meter)
  const plus = add('+', '＋', '放大两张图')
  canvas.tabIndex = 0
  canvas.title = '双击放大或复位，拖动或用方向键同步查看'
  canvas.classList.add('can-inspect')
  function update(next: Focus, key = '', paint = true) {
    focus = limitFocus(next)
    const isFull = focus.scale === 1
    toolbar.querySelectorAll('button[data-focus]').forEach((b) => {
      const k = b.getAttribute('data-focus')
      if (k === '+' || k === '-') return
      b.setAttribute('aria-pressed', String(isFull ? b === reset : k === key))
    })
    meter.textContent = focus.scale + '×'
    minus.disabled = isFull
    plus.disabled = focus.scale >= 4
    button.lastChild!.textContent = isFull ? initial : '下载局部'
    canvas.classList.toggle('is-cropped', !isFull)
    if (paint) {
      if (isFull) ctx.drawImage(originalCanvas, 0, 0)
      else draw(canvas, stage, actual, local, focus)
    }
  }
  const by = (amount: number) =>
    update({ ...focus, scale: Math.round((focus.scale + amount) * 10) / 10 })
  toolbar.onclick = (e) => {
    const key = (e.target as HTMLElement).closest('button')?.dataset.focus
    if (key === '+') return by(0.5)
    if (key === '-') return by(-0.5)
    const target = targets.find((t) => t.id === key)
    if (key === 'all' || target) update(target?.focus ?? full, key)
  }
  canvas.onkeydown = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const { key } = e
    const d = 0.09 / focus.scale
    if (key === '+' || key === '=') by(0.5)
    else if (key === '-') by(-0.5)
    else if (key === 'Home' || key === '0') update(full)
    else if (key === 'ArrowLeft' || key === 'ArrowRight')
      update({ ...focus, x: focus.x + (key === 'ArrowRight' ? d : -d) })
    else if (key === 'ArrowDown' || key === 'ArrowUp')
      update({ ...focus, y: focus.y + (key === 'ArrowDown' ? d : -d) })
    else return
    e.preventDefault()
  }
  canvas.ondblclick = (e) => {
    if (focus.scale !== 1) return update(full)
    const w = (canvas.width - 64) / 2,
      h = canvas.height - 96
    const box = canvas.getBoundingClientRect()
    const px = ((e.clientX - box.left) * canvas.width) / box.width
    const py = ((e.clientY - box.top) * canvas.height) / box.height
    const second = px > canvas.width / 2
    const image = second ? actual : stage
    const k = Math.min(w / image.width, h / image.height)
    update({
      scale: 2.5,
      x: 0.5 + (px - 24 - (second ? w + 16 : 0) - w / 2) / (k * image.width),
      y: 0.5 + (py - 72 - h / 2) / (k * image.height),
    })
  }
  canvas.onpointerdown = (e) => {
    if (focus.scale === 1 || e.button !== 0 || drag) return
    canvas.setPointerCapture(e.pointerId)
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, start: focus }
  }
  canvas.onpointermove = (e) => {
    if (!drag || e.pointerId !== drag.id) return
    const d = drag.start,
      ratio = canvas.width / canvas.getBoundingClientRect().width
    update({
      ...d,
      x: d.x + ((drag.x - e.clientX) * ratio) / (d.scale * (canvas.width - 64) * 0.5),
      y: d.y + ((drag.y - e.clientY) * ratio) / (d.scale * (canvas.height - 96)),
    })
  }
  canvas.onlostpointercapture = (e) => {
    if (e.pointerId === drag?.id) drag = undefined
  }
  update(full, 'all', false)
  return () => {
    canvas.replaceWith(originalCanvas)
    canvas.onkeydown = null
    canvas.ondblclick = null
    canvas.onpointerdown = canvas.onpointermove = canvas.onlostpointercapture = null
    canvas.removeAttribute('tabindex')
    canvas.removeAttribute('title')
    canvas.classList.remove('can-inspect', 'is-cropped')
    toolbar.onclick = null
    toolbar.hidden = true
    toolbar.replaceChildren()
    button.lastChild!.textContent = initial
  }
}
