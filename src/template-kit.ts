import { strToU8, zipSync } from 'fflate'
import { saveData } from './assets.ts'
import { modelAt, transparentPng } from './model-photo.ts'
import { exportSaved, snapshot } from './engine.ts'
import { localTags } from './direction.ts'
import { catalog } from './library.ts'
import type { Frame } from './stage.ts'
import { gestureFile } from './rig-import.ts'
import { type Template, templateById } from './templates.ts'
import { correctedTemplateFrame as templateFrame } from './template-camera.ts'
import { checkedBrief, photoControl } from './portrait-brief.ts'
import { mismatchedReference } from './template-order.ts'
import type { Pack } from './packs.ts'

export const portrait = (cast: number) =>
  cast >= 0 && cast < 3 ? modelAt('portrait' + cast, true) : undefined
const referenceGuide = {
  zh: '生成一张独立成片。图一只参考成年人物的五官和发型，图二只参考姿态、视线和手脚的接触位置。服装、材质、道具、场景与镜头以文字为准。保留指定朝向，不用拼图或标注。',
  en: 'Make one photograph. Use image one for adult facial features and hair only. Use image two for the pose, gaze and points of contact only. Follow the text for clothing, materials, props, setting and camera. Keep the requested viewing angle. No panels or labels.',
}
export function kitText(t: Template) {
  return frameDocuments(t, templateFrame(t, catalog()))
}
function frameDocuments(t: Template, frame: Frame) {
  const { recipe, orbit } = frame.work
  const saved = snapshot(recipe, 'zh', t.id + ' ' + t.title)
  if (orbit) saved.orbit = orbit
  if (t.night) saved.private = true
  const docs: Record<string, string> = {
    'FrameCue.json': exportSaved([saved]),
    'gesture.json': gestureFile(recipe),
  }
  for (const lang of ['zh', 'en', 'sd'] as const) {
    const out = frame.text(lang)
    docs[lang + '.txt'] =
      out.positive + '\n\n' + (lang === 'zh' ? '负面提示词' : 'Negative prompt') + '\n' + out.negative
    if (lang !== 'sd') docs['reference-' + lang + '.txt'] = referenceGuide[lang] + '\n\n' + out.positive
  }
  return docs
}
export { templateFrame }

function templateCredit(t: Template) {
  return [
    'FrameCue · ' + t.id + ' · ' + t.pose.name,
    '来自模板关节与机位的二维投影。没有使用真人测量数据、参考照片或工作台的个人草稿。',
    'openpose.png 和 openpose.json 共用画幅。请使用兼容的 OpenPose 控制模型，关闭再次检测骨架的预处理器。',
    '手指接触点、视线和道具以中文稿为准。导入后请核对遮挡和身体支点。',
  ].join('\n')
}

export function templateGuide(t: Template, pack: Pack) {
  const frame = templateFrame(t, pack)
  const map = photoControl(frame.guide().doc)
  if (!map) throw Error('这个机位的关节不足，请调整机位后再导出。')
  return {
    map,
    prompt: checkedBrief(frame.text('zh').positive),
    credit: templateCredit(t),
  }
}

// Resolve only an unchanged, re-opened guide. A name in a downloaded ZIP
// alone is never sufficient to select a template or override the user's text.
export function matchingTemplateTags(guide: ReturnType<typeof templateGuide>, pack: Pack) {
  const id = /^FrameCue · ([DN]\d{4}) · /.exec(guide.credit)?.[1]
  const t = id && templateById(id)
  if (!t || templateCredit(t) !== guide.credit) return
  try {
    const frame = templateFrame(t, pack)
    if (frame.text('zh').positive.trim() !== guide.prompt) return
    const original = photoControl(frame.guide().doc)
    if (!original || JSON.stringify(photoControl(original)) !== JSON.stringify(guide.map)) return
    return checkedBrief(localTags(frame.text('sd')))
  } catch {
    // A different revision/pack can still use the generic OpenPose import.
    return undefined
  }
}

async function localAsset(url: string) {
  const response = await fetch(url)
  if (!response.ok) throw Error('参考图未加载完整，请重新打开模板')
  return new Uint8Array(await response.arrayBuffer())
}
// This explicit export is for the built-in three-character collection only.
// Personal uploads, source-post images and the user's active draft stay out.
export async function saveKit(t: Template, pack: Pack) {
  const face = portrait(t.cast),
    pose = modelAt(t.pose.id, t.night)
  if (
    !t.night ||
    !face ||
    face.custom ||
    !pose?.frame ||
    pose.custom ||
    pose.link ||
    mismatchedReference(t.pose.id, pose)
  )
    throw Error('此模板没有成套的原创参考图')
  const [a, b, c] = await Promise.all([
    localAsset(face.url),
    localAsset(pose.frame),
    transparentPng(pose),
  ])
  const frame = templateFrame(t, pack, 1200)
  const files: Record<string, Uint8Array> = {
    '01-face.webp': a,
    '02-pose.webp': b,
    'cutout.png': new Uint8Array(await c.arrayBuffer()),
    'openpose.json': strToU8(JSON.stringify(frame.guide().doc)),
  }
  for (const [name, text] of Object.entries(frameDocuments(t, frame))) files[name] = strToU8(text)
  saveData(new Blob([zipSync(files, { level: 1 })]), 'application/zip', 'FrameCue-' + t.id + '.zip')
}
