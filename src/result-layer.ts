import type { LocalResult } from './local-result.ts'
import type { Shot } from './stage.ts'
import { differences } from './editing-view.ts'

/** One user-chosen output per workspace, in memory. Never draw it into a
 * Guide or serialize its pixels with a recipe. */
const results = new WeakMap<object, LocalResult>()
export function acceptResult(owner: object, result: LocalResult) {
  results.set(owner, result)
}
export function selectedResult(owner: object) {
  return results.get(owner)
}
export function clearResult(owner: object) {
  results.delete(owner)
}
export function selectedAt(at: number) {
  return new Date(at).toLocaleString('zh-CN', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}
export function describeResult(result: LocalResult, work: Shot) {
  const { origin, templateId, createdAt, promptEdited } = result
  const from =
    origin === 'studio'
      ? '工作台'
      : origin === 'template'
        ? '模板 ' + templateId
        : origin === 'portrait'
          ? '真人姿态'
          : '导入姿态包'
  const changes = result.work ? differences(result.work, work) : []
  const note = changes.length
    ? origin === 'template'
      ? '独立模板，与当前搭配不同'
      : '旧结果 · ' + changes.join('、') + '已改'
    : !result.work
      ? '独立控制图'
      : promptEdited
        ? '试拍稿已编辑'
        : ''
  return [from, selectedAt(createdAt), note].filter(Boolean).join(' · ')
}
export async function resultCanvas(result: LocalResult) {
  const bitmap = await createImageBitmap(result.blob)
  try {
    const canvas = document.createElement('canvas')
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0)
    return canvas
  } finally {
    bitmap.close()
  }
}
