import type { Files } from './production-assets.ts'
import { detailTargets } from './compare-detail.ts'
import { canvasFor, drawFit } from './shot-guide.ts'

// Reuse already decoded cards. Inspecting a fragment must not make a network
// request or add a private comparison image to the next generation.
export function segmentImages(id: string, files: Files) {
  const refs = new Map(files.pieces.map((p) => [p.title, p.art]))
  const result: { label: string; art: HTMLCanvasElement }[] = []
  function add(label: string, art?: HTMLCanvasElement) {
    if (art) result.push({ label, art })
  }
  function detail(part: 'hand' | 'cloth', label: string) {
    const focus = detailTargets(files.doc).find((t) => t.id === part)?.focus
    if (!focus) return
    const { x, y, scale } = focus
    const src = files.composition
    const width = Math.round(src.width / scale),
      height = Math.round(src.height / scale)
    const { c, ctx } = canvasFor(width, height)
    ctx.drawImage(
      src,
      Math.round(x * src.width - width / 2),
      Math.round(y * src.height - height / 2),
      width,
      height,
      0,
      0,
      width,
      height,
    )
    add(label, c)
  }
  if (id === 'subject') {
    add('脸型', refs.get('FACE'))
    add('发型', refs.get('HAIR'))
    add('配饰', refs.get('ACCESSORY'))
  }
  if (id === 'outfit') {
    add('原款', refs.get('OUTFIT'))
    add('配饰', refs.get('ACCESSORY'))
    add('鞋履', refs.get('SHOES'))
    add('袜装', refs.get('HOSIERY'))
  }
  if (id === 'motion') {
    add('动作', files.actor)
    detail('hand', '手部区域')
    add('骨架', files.pose)
  }
  if (id === 'fabric') {
    add('原款', refs.get('OUTFIT'))
    add('织物小样', refs.get('FABRIC'))
    detail('cloth', '人台局部')
  }
  if (id === 'scene') {
    add('场景', files.place)
    add('布光', refs.get('LIGHT'))
    add('家具', refs.get('FURNITURE'))
    add('静物', refs.get('PROP'))
  }
  if (id === 'camera') {
    add('构图', files.composition)
    add('深度', files.matte)
    add('骨架', files.pose)
  }
  return result
}

export function renderSegments(
  parent: HTMLElement,
  id: string,
  files: Files | undefined,
  download: (art: HTMLCanvasElement, label: string) => void,
) {
  parent.replaceChildren()
  if (id === 'all' || !files) return
  const pics = segmentImages(id, files)
  if (!pics.length) return
  const title = document.createElement('small')
  title.textContent = '相关图像 · 点图下载 PNG'
  const list = document.createElement('div')
  for (const { label, art } of pics) {
    const b = document.createElement('button')
    b.setAttribute('aria-label', '下载' + label + ' PNG')
    b.type = 'button'
    b.title = art.width + ' × ' + art.height + '　下载' + label
    const { c, ctx } = canvasFor(320, 288)
    drawFit(ctx, art, 0, 0, 320, 288)
    c.setAttribute('aria-hidden', 'true')
    b.append(c, label)
    b.onclick = () => download(art, label)
    list.append(b)
  }
  parent.append(title, list)
}
