/** Build a data-only handoff kit. No network, credentials or subprocesses. */
import { readFile, writeFile } from 'node:fs/promises'
import { strToU8, zipSync } from 'fflate'
import meta from '../package.json' with { type: 'json' }
import { catalog } from '../src/library.ts'
import {
  imageRoutes,
  qwenConfig,
  instruction,
  planDraft,
  pixels,
  serializeTask,
} from '../src/token-plan.ts'

const target = process.argv[2] || 'FrameCue-TokenPlan.zip'
if (!target.toLowerCase().endsWith('.zip')) throw Error('Choose a .zip file.')
const files = {}
function add(path, data) {
  files[path] = typeof data === 'string' ? strToU8(data) : new Uint8Array(data)
}
async function copy(rel, name) {
  add(name, await readFile(new URL('../' + rel, import.meta.url)))
}

const model = imageRoutes[0].id
add('Qwen-Code/settings.json', qwenConfig(model, true) + '\n')
add('Qwen-Code/alias/settings.json', qwenConfig(model, true, 'QWEN_TOKEN_PLAN_APIKEY') + '\n')
for (const m of imageRoutes) add('Qwen-Code/merge/' + m.id + '.json', qwenConfig(m.id, false) + '\n')
for (const file of ['SKILL.md', 'agents/openai.yaml']) {
  await copy('integrations/framecue-image/' + file, 'Codex/framecue-image/' + file)
}
await copy('LICENSE', 'LICENSE')
await copy('docs/token-plan.md', '使用说明.md')
await copy('docs/token-plan.png', 'token-plan.png')
const first = catalog().recipeBook[0].recipe
const tasks = {
  静物: { model, size: '960*1280', prompt: '窗台上的白陶花瓶，一枝红色山茶花，阳光投下柔和的影子。' },
  海边人像: { model, size: pixels(first.ratio, false), prompt: planDraft(first, 'zh').positive },
}
for (const [label, task] of Object.entries(tasks)) {
  const dir = '单张示例/' + label + '/'
  add(dir + 'FrameCue-image-task.json', serializeTask(task) + '\n')
  for (const client of ['qwen', 'codex'])
    add(dir + (client === 'qwen' ? 'Qwen-Code' : 'Codex') + '.txt', instruction(client, task) + '\n')
}
add(
  '先读我.txt',
  `FrameCue 镜语 ${meta.version} · 百炼 Token Plan

这份包只提供配置、显式调用的技能和单张示例。解压不会安装程序或发起生图。

只持有个人套餐 Key 时，推荐 Qwen Code。先阅读「使用说明.md」。
已有 Qwen Code 设置时，请按说明合并单个图像条目。请勿用整个文件替换原有配置。
使用 Codex 时请按说明把 framecue-image 文件夹装进本人使用的智能体。

默认使用环境变量 QWEN_TOKEN_PLAN_API_KEY。若已设置 QWEN_TOKEN_PLAN_APIKEY，请选 Qwen-Code/alias/settings.json。
已有配置时请从工作台选择变量名再下载合并片段。Codex 技能自动识别这两种名称。只需配置一个变量。
不要将密钥写入配置、工作台、提示词或聊天。
请核对百炼的套餐端点和所选模型。在「单张示例」中选择一套，将对应的 TXT 内容粘贴到智能体对话并核对。
个人版会将输入和生成内容用于模型优化。实际执行消耗额度，费用以百炼控制台为准。
工作台「千问生图 → 对照成图」可导入保存在本机的 PNG。参考图无需上传。

https://github.com/123312ee/FrameCue
`,
)
const data = zipSync(files, { level: 6, mtime: new Date(2000, 0, 1) })
await writeFile(target, data, { flag: 'wx' })
console.log(`${target} · ${Object.keys(files).length} files`)
