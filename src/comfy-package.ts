import { zipSync, unzipSync, strToU8, strFromU8 } from 'fflate'
import { checkShot, importWorkflow, workflow, type ShotSettings } from '../tools/comfy-flow.mjs'
import { readRecipe, type Recipe } from './engine.ts'
import { unsafeText } from './plan-options.ts'
import { saveData } from './assets.ts'
import type { Request } from './comfy-queue.ts'

export type Loaded = {
  shot: ShotSettings
  title?: string
  recipe?: Recipe
  guide?: Blob
  source?: Blob
}
const recipeFile = 'framecue.json'
const exportSize = 16 * 1024 * 1024
export async function downloadWorkflow(item: Request, full = false) {
  if (unsafeText(item.recipe) || unsafeText(item.title))
    throw Error('配方中含有疑似凭据或隐藏字符。请先清理。')
  const shot = item.shot
  const graph = JSON.stringify(workflow(shot), null, 2)
  const stem = 'FrameCue-' + shot.seed
  if (!full && !item.guide && !item.source) {
    saveData(graph, 'application/json', stem + '-api.json')
    return
  }
  const files: Record<string, Uint8Array> = {
    'workflow-api.json': strToU8(graph),
    [recipeFile]: strToU8(
      JSON.stringify(
        { format: 'framecue-comfy/1', title: item.title, recipe: item.recipe, shot },
        null,
        2,
      ),
    ),
    'README.txt': strToU8(
      '在 FrameCue 的本机生成中导入整个 ZIP，恢复参数和图片。\r\n在 ComfyUI 中请先复制 input 下的图到对应输入目录，请勿覆盖同名素材。再用 API 提交 workflow-api.json。\r\n请保管私人提示词、配方和输入图。',
    ),
  }
  if (item.source) files['input/framecue-source.png'] = new Uint8Array(await item.source.arrayBuffer())
  if (item.guide) files['input/framecue-guide.png'] = new Uint8Array(await item.guide.arrayBuffer())
  const data = zipSync(files, { level: 0 })
  saveData(new Uint8Array(data), 'application/zip', stem + '-recipe.zip')
}
export async function loadWorkflow(file: File): Promise<Loaded> {
  if (!file.size || file.size > exportSize) throw Error('请选择不超过 16 MiB 的配方包。')
  if (!/\.zip$/i.test(file.name)) {
    if (file.size > 512 * 1024) throw Error('工作流 JSON 不能超过 512 KiB。')
    let json
    try {
      json = JSON.parse(await file.text())
    } catch {
      throw Error('请选择 API 工作流 JSON 或 FrameCue 导出的配方包。')
    }
    return { shot: importWorkflow(json) }
  }
  const allowed = new Map([
    [recipeFile, 512 * 1024],
    ['input/framecue-source.png', 6 * 1024 * 1024],
    ['input/framecue-guide.png', 6 * 1024 * 1024],
  ])
  try {
    const found = new Set<string>()
    const files = unzipSync(new Uint8Array(await file.arrayBuffer()), {
      filter: (entry) => {
        const max = allowed.get(entry.name)
        if (!max) return false
        if (
          found.has(entry.name) ||
          entry.compression !== 0 ||
          entry.originalSize !== entry.size ||
          entry.size > max
        )
          throw Error()
        found.add(entry.name)
        return true
      },
    })
    const data = JSON.parse(strFromU8(files[recipeFile]))
    if (data?.format !== 'framecue-comfy/1' || typeof data.title !== 'string' || unsafeText(data))
      throw Error()
    const shot = checkShot(data.shot)
    const image = (name: string) =>
      new Blob([new Uint8Array(files['input/framecue-' + name + '.png'])], { type: 'image/png' })
    return {
      shot,
      recipe: readRecipe(data.recipe),
      title: data.title.slice(0, 128),
      source: shot.mode !== 'text' ? image('source') : undefined,
      guide: shot.control ? image('guide') : undefined,
    }
  } catch {
    throw Error('配方包无法读取。请选择本机生成导出的原始 ZIP，或导入 API 工作流 JSON。')
  }
}
