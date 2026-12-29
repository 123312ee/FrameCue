import { stillInFrame } from './pose3d-still-view.ts'
import { comparisonPanel } from './compare-detail.ts'
import { zipSync, strToU8 } from 'fflate'
import { type Recipe, type Language, matchingPreset } from './engine.ts'
import type { Pack, Visual } from './packs.ts'
import { identifyExample } from './packs.ts'
import { visualFor } from './board.ts'
import { eyesOutOfView } from './drawing.ts'
import { cell, loadPhoto, sampleSource } from './assets.ts'
import { activeAccents } from './accents.ts'
import { views, referenceCode } from './shisei.ts'
import { matchesLens } from './sample-view.ts'
import { type Orbit, orbitFrame } from './orbit-shot.ts'
import { textileSample } from './textile-sample.ts'
import { direction, studioFrame, shotChecks } from './direction.ts'
import { cardCanvas, drawFit, canvasFor, guideImages, type GuideImages } from './shot-guide.ts'
import { shoeIcon, sockIcon } from './finishing.ts'
import { unsafeText } from './plan-options.ts'

type Picture = HTMLCanvasElement
export type Files = Awaited<ReturnType<typeof productionImages>>
type Ref = { title: string; art: Picture }

export function toPNG(c: Picture) {
  return new Promise<Blob>((ok, no) =>
    c.toBlob((b) => (b ? ok(b) : no(Error('无法编码图片。请先关闭其他大图。'))), 'image/png'),
  )
}
async function localGraphic(markup: string) {
  // Only the fixed local shoes and hosiery icon generators call this function.
  const src = markup.replace(
    '<svg ',
    '<svg xmlns="http://www.w3.org/2000/svg" width="328" height="260" ',
  )
  const object = URL.createObjectURL(new Blob([src], { type: 'image/svg+xml' }))
  try {
    const image = await loadPhoto(object)
    const { c, ctx } = canvasFor(328, 260)
    ctx.drawImage(image, 0, 0)
    return c
  } finally {
    URL.revokeObjectURL(object)
  }
}

export function sampleFor(r: Recipe, pack?: Pack) {
  const ex = identifyExample(r, pack)
  if (ex) {
    const t = ex.recipe
    if (
      r.note !== t.note ||
      r.edit?.positive !== t.edit?.positive ||
      r.edit?.negative !== t.edit?.negative ||
      r.edit?.lang !== t.edit?.lang
    )
      return
    return { title: ex.title, publicInput: ex.publicInput, get: () => cardCanvas(ex.photo) }
  }
  const i = matchingPreset(r)
  if (i >= 0 && !r.ratio && !r.note && !r.edit)
    return { title: '内置参考样片', get: () => sampleSource(i) }
  return undefined
}

function boardSheet(g: GuideImages, main: Ref[], small: Ref[]) {
  const { c, ctx } = canvasFor(1640, 1420)
  ctx.fillStyle = '#f9f8f5'
  ctx.fillRect(0, 0, c.width, c.height)
  const badge = (text: string, x: number, y: number) => {
    ctx.fillStyle = '#555652'
    ctx.font = '600 23px Arial, sans-serif'
    ctx.fillText(text, x, y - 14, 175)
  }
  const frame = (img: Picture, x: number, y: number, w: number, h: number, bg: string) => {
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, 16)
    ctx.clip()
    ctx.fillStyle = bg
    ctx.fillRect(x, y, w, h)
    drawFit(ctx, img, x, y, w, h)
    ctx.restore()
  }
  // The figure provides contact and position. Its simplified clothing and
  // face never stand in for a missing reference photograph.
  const top = 70,
    body = small.length ? 991 : 1304
  badge('POSE', 38, top)
  frame(g.actor, 36, top, 670, body, '#eeece7')
  const gap = 26,
    col = 720 + 12,
    width = 872
  const place = main.find((x) => x.title === 'SCENE')
  const heads = main.filter((x) => x.title !== 'SCENE')
  const topH = place && heads.length ? Math.round(body * 0.51) : body
  for (const [i, { title, art }] of heads.entries()) {
    const w = (width - (heads.length - 1) * gap) / heads.length
    const x = col + i * (w + gap)
    badge(title, x, top)
    frame(art, x, top, w, topH, '#f0edeb')
  }
  if (place) {
    const y = heads.length ? top + topH + 65 : top
    badge(place.title, col, y)
    const h = top + body - y
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(col, y, width, h, 16)
    ctx.clip()
    // Preserve the full vertical reference; never crop away a railing or chair.
    ctx.fillStyle = '#e7e7e1'
    ctx.fillRect(col, y, width, h)
    ctx.globalAlpha = 0.3
    ctx.filter = 'blur(25px)'
    drawFit(ctx, place.art, col - 45, y - 45, width + 90, h + 90, true)
    ctx.globalAlpha = 1
    ctx.filter = 'none'
    drawFit(ctx, place.art, col, y, width, h)
    ctx.restore()
  }
  for (let i = 0; i < small.length; i++) {
    const { title, art } = small[i]
    const w = (1568 - gap * (small.length - 1)) / small.length
    const x = 36 + i * (w + gap),
      y = top + body + 62
    badge(title, x, y)
    frame(art, x, y, w, 1420 - y - 36, '#efeee9')
  }
  return c
}

function orbitOutfit(r: Recipe, o: Orbit, pack?: Pack) {
  const outfit = r.custom.outfit
  if (!outfit || o.facing === 'front') return
  const entry = pack?.entries.find(
    (e) => e.kind === 'outfit' && e.data.code === outfit.code && e.data.zh === outfit.zh,
  )
  const code = entry && referenceCode(entry)
  return code ? views(code).find((a) => a.key === o.facing)?.art : undefined
}
export async function productionImages(r: Recipe, pack?: Pack, edge = 1500, orbit?: Orbit) {
  const sr = orbit ? orbitFrame(r, orbit) : studioFrame(r)
  const g = await guideImages(sr, pack, edge, orbit?.guide)
  const large: Ref[] = [],
    small: Ref[] = [],
    missing: string[] = []
  async function add(group: Ref[], label: string, visual?: Visual) {
    if (!visual) {
      missing.push(label)
      return
    }
    try {
      group.push({ title: label, art: await cardCanvas(visual) })
    } catch {
      missing.push(label)
    }
  }
  const fallback = (name: string, k: 'face' | 'outfit'): Visual | undefined =>
    sr.custom[k] ? undefined : { ...cell(name, sr.parts[k]), aspect: 1 }
  const rear =
    (orbit ? !orbit.face : sr.custom.pose?.view === 'back' || eyesOutOfView(sr)) ||
    sr.accents?.light === 'XL047'
  if (!rear) await add(large, 'FACE', visualFor(sr, 'face', pack) || fallback('faces', 'face'))
  await add(
    large,
    'OUTFIT',
    (orbit && orbitOutfit(sr, orbit, pack)) ||
      visualFor(sr, 'outfit', pack) ||
      fallback('clothes', 'outfit'),
  )
  if (g.place) large.push({ title: 'SCENE', art: g.place })
  else missing.push('SCENE')
  if (!rear) await add(small, 'HAIR', visualFor(sr, 'hair', pack))
  const fabric = textileSample(sr)
  if (fabric) small.push({ title: 'FABRIC', art: fabric })
  const additions = activeAccents(sr, sr.parts.frame, stillInFrame(r, orbit)) ?? {}
  if (sr.parts.frame === 1) {
    for (const [id, name, draw] of [
      [sr.parts.hosiery, 'HOSIERY', sockIcon],
      [sr.parts.shoes, 'SHOES', shoeIcon],
    ] as const) {
      if (!id || (name === 'HOSIERY' && (id === 11 || (id >= 8 && sr.parts.shoes === 8)))) continue
      try {
        small.push({ title: name, art: await localGraphic(draw(id)) })
      } catch {
        missing.push(name)
      }
    }
  }
  for (const [k, code] of Object.entries(additions)) {
    const label = (
      { accessory: 'ACCESSORY', light: 'LIGHT', prop: 'PROP', furniture: 'FURNITURE' } as Record<
        string,
        string
      >
    )[k]
    await add(small, label, views(code)[0]?.art)
  }
  const sample = matchesLens(r, pack, orbit) ? sampleFor(r, pack) : undefined
  const actual = await sample?.get().catch(() => undefined)
  const sheet = large.length ? boardSheet(g, large, small) : undefined
  const compare = actual ? comparisonPanel(g.composition, actual) : undefined
  return {
    ...g,
    pieces: [...large, ...small],
    sheet,
    missing,
    sample: actual,
    source: sample?.title,
    publicInput: actual ? sample?.publicInput : undefined,
    compare,
  }
}

/** White marks the actor. This is a luminance mask, not an RGBA cut-out. */
export function silhouette(actor: Picture) {
  const { c, ctx } = canvasFor(actor.width, actor.height)
  ctx.drawImage(actor, 0, 0)
  ctx.globalCompositeOperation = 'source-in'
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.globalCompositeOperation = 'destination-over'
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, c.width, c.height)
  return c
}
export async function productionZip(
  r: Recipe,
  lang: Language,
  withImages: boolean,
  files: Files | undefined,
  orbit?: Orbit,
) {
  const instructions = direction(r, lang, withImages, orbit)
  if (unsafeText([r, instructions])) throw Error('请先从提示词中移除密钥或控制字符。')
  const items: Record<string, Uint8Array> = {}
  const text = (name: string, content: string) => {
    items[name] = strToU8(content)
  }
  const picture = async (name: string, pic: Picture) => {
    items[name] = new Uint8Array(await (await toPNG(pic)).arrayBuffer())
  }
  text('prompt.txt', instructions.positive)
  text('negative.txt', instructions.negative)
  if (withImages) {
    if (!files?.sheet) throw Error('参考图尚未就绪，可先选择纯文字。')
    await picture('01-reference.png', files.sheet)
    await picture('02-pose.png', files.pose)
    await picture('03-depth.png', files.matte)
    await picture('04-mask.png', silhouette(files.actor))
    text('02-pose.json', JSON.stringify(files.doc, null, 2))
    await picture('preview/composition.png', files.composition)
  }
  const { edited, ratio } = instructions
  const warnings = shotChecks(r, orbit)
  const manifest = {
    format: 'framecue-shot/1',
    language: lang,
    aspectRatio: ratio,
    manual: edited,
    ...(edited ? {} : { shot: instructions.look, accents: instructions.details }),
    ...(orbit
      ? {
          orbit: {
            ...orbit.settings.view,
            followRatio: orbit.settings.follow,
            width: orbit.guide.w,
            height: orbit.guide.h,
          },
        }
      : {}),
    ...(withImages
      ? {
          size: { width: files!.doc.canvas_width, height: files!.doc.canvas_height },
          unavailable: files!.missing,
        }
      : {}),
    prompt: 'prompt.txt',
    negative: 'negative.txt',
    warnings,
  }
  if (unsafeText(manifest)) throw Error('拍摄参数包含密钥或控制字符。')
  text('shot.json', JSON.stringify(manifest, null, 2))
  text(
    '先读我.txt',
    [
      'FrameCue · 出图准备',
      '目标画幅 ' + ratio + '。先将 prompt.txt 复制到生图工具。支持负面词时，单独使用 negative.txt。',
      edited ? '已保留手改稿原文。文字和参数可能不同，请核对。' : '',
      orbit
        ? '来自 3D 的当前视角，环绕 ' +
          Math.round(orbit.settings.view.yaw) +
          '°，俯仰 ' +
          orbit.lift +
          '°。只导出当前视角，不修改原搭配。'
        : '',
      withImages
        ? '支持参考图的模型可上传 01-reference.png。要求生成一张照片，避免照着画分栏、文字和人台。图片只供本次创作参考，请留意其中的个人内容。'
        : '这是纯文字包，未包含任何图片。',
      withImages
        ? '支持姿势控制时，02-pose.png 是 OpenPose 骨架图，02-pose.json 为同一画幅的 COCO-18 像素坐标，二选一。03-depth.png 是近亮远暗的相对深度图。两张控制图已完成预处理，按相同画幅使用。04-mask.png 是人物遮罩，白色为人物、黑色为背景，按亮度读取。'
        : '',
      withImages
        ? 'preview/composition.png 是近似构图，供人核对。人脸、面料和复杂遮挡以选款板和文字为准。'
        : '',
      withImages && files?.missing.length
        ? '未找到的参考图按文字处理。' + files.missing.join(' / ')
        : '',
      ...warnings,
      '这些文件在浏览器本地生成。还没有发给任何模型，模型的结果可能有差异。',
    ]
      .filter(Boolean)
      .join('\r\n\r\n'),
  )
  return zipSync(items, { level: 0 })
}
