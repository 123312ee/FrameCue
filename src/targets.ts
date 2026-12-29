import { clipDraft, clipTokens } from './clip.ts'
import { prompt, problems, reviewNotes, type Language, type Recipe } from './engine.ts'
import {
  sectionIds,
  sectionNames,
  readParagraphs,
  readWorkshop,
  type Paragraphs,
  type SectionId,
} from './brief.ts'
import { ratios } from './catalog.ts'
import { sensitiveText } from './plan-options.ts'
import type { Lock } from './engine.ts'
import { actionParts } from './catalog.ts'

type Target = { name: string; lang: Language; negative: boolean; guide: string; limit: number }
export const targets = {
  natural: {
    name: '中文详稿',
    lang: 'zh',
    negative: true,
    limit: 3600,
    guide: '中文自然语言。按段复制或交给支持长描述的绘图模型。',
  },
  english: {
    name: '英文详稿',
    lang: 'en',
    negative: true,
    limit: 6400,
    guide: '英文自然语言。保留用户手填的原文，适合继续润色。',
  },
  qwen: {
    name: 'Qwen Image',
    lang: 'zh',
    negative: false,
    limit: 3600,
    guide: '中文场景描述。将需要避免的内容写入主描述中。',
  },
  flux: {
    name: 'FLUX',
    lang: 'en',
    negative: false,
    limit: 3400,
    guide: '以主体和动作为先的英文自然语言，默认不使用独立负向词。',
  },
  gpt: {
    name: 'GPT Image',
    lang: 'zh',
    negative: false,
    limit: 4200,
    guide: '按修改范围、场景和取景逐段说明，由上下文表达约束。',
  },
  zimage: {
    name: 'Z-Image',
    lang: 'zh',
    negative: false,
    limit: 2800,
    guide: '面向 Turbo 的中文画面描述，使用具体名词，常规模式不加负向词。',
  },
  mj: {
    name: 'Midjourney',
    lang: 'en',
    negative: false,
    limit: 1700,
    guide: '英文画面描述，自动附加当前 --ar。复制后可按使用版本添加其他参数。',
  },
  sd15: {
    name: 'SD 1.5',
    lang: 'sd',
    negative: true,
    limit: 470,
    guide: '短英文标签。CLIP 的常用单段预算约 75 个词元，实际以工作流分词器为准。',
  },
  sdxl: {
    name: 'SDXL',
    lang: 'en',
    negative: true,
    limit: 1650,
    guide: '在前段放主体、服装和构图，保留英文自然句，使用独立负向词。',
  },
  pony: {
    name: 'Pony',
    lang: 'sd',
    negative: true,
    limit: 620,
    guide: '英文标签。质量标签和触发词请按具体检查点说明设置。',
  },
  illustrious: {
    name: 'Illustrious',
    lang: 'sd',
    negative: true,
    limit: 620,
    guide: '标签形式，保留英文逗号分隔。可按检查点说明补充风格词。',
  },
  custom: {
    name: '自定义模板',
    lang: 'zh',
    negative: true,
    limit: 8000,
    guide: '使用 {人物}、{服饰}、{动作}、{环境}、{镜头}、{画幅}、{补充}、{负面}，或 {全文}。',
  },
} as const satisfies Record<string, Target>
export type TargetId = keyof typeof targets
export const targetIds = Object.keys(targets) as TargetId[]
export const defaultTarget = (l: Language): TargetId =>
  l === 'sd' ? 'sd15' : l === 'en' ? 'english' : 'natural'
export function lockedSections(locks: Set<Lock>) {
  const locked: SectionId[] = []
  if (['face', 'hair', 'mood', 'build'].some((k) => locks.has(k as Lock))) locked.push('person')
  if (['outfit', 'hosiery', 'shoes', 'fabric', 'cover', 'panel'].some((k) => locks.has(k as Lock)))
    locked.push('wardrobe')
  if (actionParts.some((k) => locks.has(k))) locked.push('pose')
  if (locks.has('scene') || locks.has('light')) locked.push('scene')
  if (['ratio', 'frame', 'angle', 'style'].some((k) => locks.has(k as Lock))) locked.push('camera')
  return locked
}
export type Draft = { fields: Paragraphs; negative: string; note: string }
export function targetDraft(r: Recipe, id: TargetId, rich = true): Draft {
  const lang = targets[id].lang
  const tight = ['sd15', 'pony', 'illustrious', 'mj', 'sdxl'].includes(id)
  const val = prompt({ ...r, edit: undefined, rich: tight ? false : rich }, lang)
  const fields = readParagraphs(val.blocks)
  if (lang === 'sd') {
    // Remove exact duplicates; never silently discard a late action or a crop.
    const seen = new Set<string>()
    for (const k of sectionIds) {
      fields[k] = (fields[k] || '')
        .split(/,\s*/)
        .filter((x) => {
          const key = x.trim().toLowerCase()
          if (!key || seen.has(key)) return false
          seen.add(key)
          return true
        })
        .join(', ')
    }
  }
  return {
    fields: lang === 'sd' && !rich ? clipDraft(fields, r.note, id === 'sd15' ? 75 : 135) : fields,
    negative: val.negative,
    note: r.note,
  }
}
const cleanJoin = (a: string[], sep: string) =>
  a
    .map((x) => x.trim())
    .filter(Boolean)
    .join(sep)
export function formatDraft(r: Recipe, id: TargetId, d: Draft, template = '{全文}') {
  const { lang, negative } = targets[id]
  const f = d.fields
  const order: SectionId[] =
    id === 'sd15'
      ? ['camera', 'person', 'scene', 'wardrobe', 'pose']
      : id === 'sdxl'
        ? ['person', 'wardrobe', 'camera', 'pose', 'scene']
        : id === 'flux' || id === 'mj'
          ? ['person', 'pose', 'wardrobe', 'scene', 'camera']
          : [...sectionIds]
  const blocks = order.map((k) => f[k] || '')
  let positive = cleanJoin([...blocks, d.note], lang === 'sd' ? ', ' : '\n\n')
  if (id === 'gpt')
    positive =
      '生成一张独立画面，按以下细节安排人物与环境。\n' +
      cleanJoin([...sectionIds.map((k) => (f[k] ? sectionNames[k] + '　' + f[k] : '')), d.note], '\n')
  if (id === 'mj')
    positive =
      positive.replace(/\s+--ar\s+\d+:\d+/g, '').replace(/\n+/g, ' ') + ' --ar ' + ratios[r.ratio]
  if (id === 'qwen' || id === 'gpt')
    positive += d.negative.trim() ? '\n请避免' + d.negative.trim() + '。' : ''
  if (id === 'custom') {
    const map: Record<string, string> = {
      全文: positive,
      补充: d.note,
      画幅: ratios[r.ratio],
      负面: d.negative,
    }
    for (const k of sectionIds) map[sectionNames[k]] = f[k] || ''
    positive = template.replace(/\{([^{}]+)\}/g, (all, k: string) =>
      Object.hasOwn(map, k) ? map[k] : all,
    )
  }
  return {
    positive,
    negative: negative && !(id === 'custom' && template.includes('{负面}')) ? d.negative.trim() : '',
    lang,
  }
}
// Match visible sections, never silently change a mannequin based on model output.
export function applyDraft(
  r: Recipe,
  id: TargetId,
  d: Draft,
  pins: SectionId[],
  template?: string,
  rich = true,
): Recipe {
  const text = formatDraft(r, id, d, template)
  if (
    !text.positive.trim() ||
    text.positive.length > 8000 ||
    text.negative.length > 3000 ||
    sensitiveText(text.positive) ||
    sensitiveText(text.negative)
  )
    throw Error('正文需为 1–8000 字，负向词最多 3000 字，请移除凭据和隐藏控制字符。')
  const next: Recipe = { ...r, rich, edit: undefined, script: undefined, note: d.note.trim() }
  if (id === 'natural' || id === 'english') {
    const initial = prompt(next, text.lang)
    const source = readParagraphs(initial.blocks)
    const edits: Paragraphs = {}
    for (const k of sectionIds) {
      if (d.fields[k] !== source[k]) edits[k] = d.fields[k] ?? ''
    }
    if (
      d.negative === initial.negative &&
      d.note.length <= 600 &&
      Object.values(edits).every((x) => x.length <= 3000)
    ) {
      if (Object.keys(edits).length || pins.length)
        next.script = { lang: text.lang, edits, source, pins }
      return next
    }
  }
  const workshop = readWorkshop({
    ...d,
    id,
    pins,
    rich,
    template: id === 'custom' ? (template ?? '{全文}') : '',
  })
  return { ...r, edit: { ...text, workshop } }
}
export function reviewDraft(r: Recipe, id: TargetId, d: Draft, template?: string) {
  const out = new Set([...problems(r).map((x) => x.body), ...reviewNotes(r)])
  const { positive: text, negative } = formatDraft(r, id, d, template)
  const target = targets[id]
  if (target.lang === 'sd' && clipTokens(text) > 75)
    out.add('按原版 CLIP 估算超过一段。ComfyUI 可分段编码，重要内容尽量放在第一段。')
  if (text.length > target.limit)
    out.add('正文超过本模板的建议篇幅。建议精简低优先级细节，原文没有被截断。')
  if (target.lang !== 'zh' && /\p{Script=Han}/u.test(text))
    out.add('包含未翻译的中文手填内容，发送前请按目标模型确认。')
  for (const k of sectionIds) if (!d.fields[k]?.trim()) out.add('缺少' + sectionNames[k] + '描述。')
  if (
    /全身|full[- ](?:length|body)/i.test(text) &&
    /脸部特写|紧凑近景|headshot|close[- ]?up/i.test(text)
  )
    out.add('全身与特写同时出现，建议选择一种取景。')
  if (/正午|midday|noon/i.test(text) && /深夜|midnight/i.test(text))
    out.add('环境中同时出现午间和深夜。')
  if (/黑白纪实|monochrome/i.test(text) && /高饱和色彩|vibrant colors/i.test(text))
    out.add('黑白画面和鲜艳彩色要求可能冲突。')
  if (/不露脚|脚不入镜|out of frame feet/i.test(text) && /鞋底下|head to toe|鞋底留/i.test(text))
    out.add('需要同时展示鞋底和裁掉脚部，请确认画幅。')
  if (
    /散步|行走|迈步|奔跑|walking|mid-stride/i.test(text) &&
    /双脚站稳|侧身站立|静止站立|双腿交叠|坐在|seated|standing still/i.test(text)
  )
    out.add('走动和静止的身体描述冲突，请核对动作与人物段落。')
  if (/手链/.test(text) && /脚踝.{0,15}手链/.test(text)) out.add('请确认脚踝佩戴的是脚链还是手链。')
  const parts = text
    .toLowerCase()
    .split(/[。,.、，\n]+/)
    .map((t) => t.trim())
    .filter((x) => x.length > 5)
  if (parts.length > new Set(parts).size) out.add('存在重复的词组或句子，可删去重复项。')
  const opposites = negative
    .toLowerCase()
    .split(/[、,，]/)
    .map((t) => t.trim())
    .filter((t) => t.length > 2 && parts.includes(t))
  if (opposites.length) out.add('正向和负向词重复了「' + opposites.slice(0, 3).join('、') + '」。')
  if (id === 'custom' && /\{[^{}]+\}/.test(text)) out.add('模板中含未识别的占位符。')
  return [...out]
}
