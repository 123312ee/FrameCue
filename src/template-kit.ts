import { strToU8, zipSync } from 'fflate'
import { saveData } from './assets.ts'
import { modelAt, transparentPng } from './model-photo.ts'
import { exportSaved, snapshot } from './engine.ts'
import { direction } from './direction.ts'
import { gestureFile } from './rig-import.ts'
import { type Template, templateShot } from './templates.ts'
import { compose } from './stage.ts'
import type { Pack } from './packs.ts'

export const portrait = (cast: number) =>
  cast >= 0 && cast < 3 ? modelAt('portrait' + cast, true) : undefined
const referenceGuide = {
  zh: '生成一张独立成片。图一只参考成年人物的五官和发型，图二只参考姿态、视线和手脚的接触位置。服装、材质、道具、场景与镜头以文字为准。保留指定朝向，不用拼图或标注。',
  en: 'Make one photograph. Use image one for adult facial features and hair only. Use image two for the pose, gaze and points of contact only. Follow the text for clothing, materials, props, setting and camera. Keep the requested viewing angle. No panels or labels.',
}
export function kitText(t: Template) {
  const { recipe } = templateShot(t)
  const saved = snapshot(recipe, 'zh', t.id + ' ' + t.title)
  if (t.night) saved.private = true
  const docs: Record<string, string> = {
    'FrameCue.json': exportSaved([saved]),
    'gesture.json': gestureFile(recipe),
  }
  for (const lang of ['zh', 'en', 'sd'] as const) {
    const out = direction(recipe, lang, false)
    docs[lang + '.txt'] =
      out.positive + '\n\n' + (lang === 'zh' ? '负面提示词' : 'Negative prompt') + '\n' + out.negative
    if (lang !== 'sd') docs['reference-' + lang + '.txt'] = referenceGuide[lang] + '\n\n' + out.positive
  }
  return docs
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
  if (!t.night || !face || face.custom || !pose?.frame || pose.custom || pose.link)
    throw Error('此模板没有成套的原创参考图')
  const [a, b, c] = await Promise.all([
    localAsset(face.url),
    localAsset(pose.frame),
    transparentPng(pose),
  ])
  const files: Record<string, Uint8Array> = {
    '01-face.webp': a,
    '02-pose.webp': b,
    'cutout.png': new Uint8Array(await c.arrayBuffer()),
    'openpose.json': strToU8(JSON.stringify(compose(templateShot(t), pack, 1200).guide().doc)),
  }
  for (const [name, text] of Object.entries(kitText(t))) files[name] = strToU8(text)
  saveData(new Blob([zipSync(files, { level: 1 })]), 'application/zip', 'FrameCue-' + t.id + '.zip')
}
