// Export only the book shipped with the public application. No browser history or imported pack.
import { writeFile } from 'node:fs/promises'
import meta from '../package.json' with { type: 'json' }
import { catalog } from '../src/library.ts'
import { problems } from '../src/engine.ts'
import { sampleOrbit } from '../src/sample-view.ts'
import { direction } from '../src/direction.ts'

const file = process.argv[2]
if (!file?.endsWith('.md')) throw Error('Usage: npm run export:book -- <new-file.md>')
const { recipeBook, looks } = catalog()
const lines = [
  '# FrameCue 镜语 · ' + recipeBook.length + ' 组拍摄提示词',
  '',
  `按编号或服装、动作、场景名称搜索。下方每组均可在 ${meta.version} 公开版的「搭配册」中预览。中文和英文均使用「出图准备 → 纯文字」中的分段指令，包含动作支点、面料质感和拍摄要求。生图时选择中文、英文或 SD 标签中的一段，按对应比例设置画幅。有负面输入栏时再单独填入负面词。`,
  '',
  `The numbers match the public edition of FrameCue ${meta.version}. The Chinese and English instructions include pose and fabric cues. Use a single prompt at a time and set the aspect ratio in your image generator. Negative prompts are optional.`,
  '',
  `[FrameCue](https://github.com/123312ee/FrameCue) · [图卡来源与许可](https://github.com/123312ee/FrameCue/blob/v${meta.version}/NOTICE.md)`,
  '',
]
for (const [i, item] of recipeBook.entries()) {
  const look = looks[i]
  if (problems(item.recipe).length) throw Error('Review ' + item.title)
  lines.push(
    '## ' + item.title,
    '',
    [look.outfit, look.pose, look.scene].map((c) => c.data.code + ' ' + c.data.name).join(' · '),
    '',
  )
  const orbit = sampleOrbit(item.recipe, catalog())
  for (const [lang, label] of [
    ['zh', '中文'],
    ['en', 'English'],
    ['sd', 'SD'],
  ]) {
    const { positive, negative } = direction(item.recipe, lang, false, orbit)
    if (!positive || /undefined|\bNaN\b/.test(positive)) throw Error(item.title + ' ' + lang)
    lines.push('**' + label + '**', '', positive, '')
    if (negative) lines.push((lang === 'zh' ? '可选负面词　' : 'Negative prompt  ') + negative, '')
  }
}
await writeFile(file, lines.join('\n'), { flag: 'wx' })
console.log('Exported', recipeBook.length, 'looks to', file)
