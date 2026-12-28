import { strToU8, zipSync } from 'fflate'
import skill from '../integrations/framecue-image/SKILL.md'
import policy from '../integrations/framecue-image/agents/openai.yaml'
import { safe as esc, saveData, svgIcon as icon } from './assets.ts'
import { active, btn } from './studio.ts'
import {
  imageRoot,
  planRoot,
  planKeys,
  qwenConfig,
  type PlanKey,
  type Client,
  type ImageModel,
} from './token-plan.ts'

const documentation = 'https://help.aliyun.com/zh/model-studio/'
export function official(href: string, name: string) {
  return `<a href="${esc(href)}" target="_blank" rel="noreferrer noopener">${esc(name)}${icon('arrow-up-right', 13)}</a>`
}
export const terms = official(documentation + 'token-plan-permissions-and-usage', '使用规范')
const links =
  official(documentation + 'token-plan-image-generation', '支持的图像模型') +
  official(documentation + 'token-plan-usage-quota', '套餐额度')

export function downloadSkill() {
  const archive = zipSync({
    'framecue-image/SKILL.md': strToU8(skill),
    'framecue-image/agents/openai.yaml': strToU8(policy),
  })
  saveData(new Uint8Array(archive), 'application/zip', 'FrameCue-Codex-skill.zip')
}

export function setup(client: Client, model: ImageModel, starter: boolean, envKey: PlanKey) {
  const codex = client === 'codex'
  const instructions = codex
    ? `<li>下载并检查技能包。解压后把 <code>framecue-image</code> 文件夹放入 <code>~/.agents/skills/</code>，然后重新打开 Codex。</li>
    <li>在运行 Codex 的环境中配置下方任一密钥变量，确认你的工具允许访问百炼。技能需要 Linux 或 macOS 的命令行、Python 3.10+。支持 HTTPS 直连或可信的系统 HTTP CONNECT 代理。</li>
    <li>回到搭配，复制以 <code>$framecue-image</code> 开头的指令，发给 Codex。核对单张请求。结果保存在 <code>~/FrameCue-Private/</code>。</li>`
    : `<li>在运行 Qwen Code 的环境中配置下方所选变量。使用带 <code>image_gen</code> 的版本，例如 0.32.0。</li>
     <li>${starter ? '将下载文件存为 <code>~/.qwen/settings.json</code>。已配好套餐里的 Qwen Flash 和三款图像模型。已有设置请选「已有配置」，避免覆盖。' : '保留现在的聊天模型。把下方图像条目合并到 <code>modelProviders.openai</code> 数组，并更新顶层 <code>imageModel</code>。不要覆盖整个文件或重复添加相同路由。'}</li>
     <li>重启 Qwen Code，在 Settings → Image Model 中确认 <strong>${model}</strong> 和下方地址。换模型时重新选择。对话模型也会消耗额度，请检查计费来源。</li>`
  return `<div class="plan-setup">
    <div class="plan-setup-intro"><div class="plan-icon">${icon('shield-check', 24)}</div><div><h3>配置 ${codex ? 'Codex' : 'Qwen Code'}</h3><p>只使用百炼 Token Plan 专属密钥。请勿将密钥粘贴到网页、聊天或配置文件。</p></div></div>
    ${codex ? '' : `<div class="seg plan-starter">${btn('plan/starter', '首次配置', '', '', active(starter))}${btn('plan/merge', '已有配置', '', '', active(!starter))}</div>`}
    <ol>${instructions}</ol>
    <div class="plan-endpoint">
      ${codex ? `<div><small>环境变量名 · 二选一</small><code>${planKeys.join('<br>')}</code></div>` : `<div><label class="plan-field plan-env"><span>环境变量名</span><select id="plan-env">${planKeys.map((name) => `<option value="${name}" ${name === envKey ? 'selected' : ''}>${name}</option>`).join('')}</select></label></div>`}
      <div><small>图像接口根地址</small><code>${imageRoot}</code></div>
      ${!codex && starter ? '<div><small>聊天接口根地址</small><code>' + planRoot + '/compatible-mode/v1' + '</code></div>' : ''}
    </div>
    ${codex ? `<details><summary>检查技能内容</summary><pre>${esc(skill)}\n\n${esc(policy)}</pre></details>` : `<details><summary>查看${starter ? '完整配置' : '需合并的图像配置'} · 不含密钥</summary><pre>${esc(qwenConfig(model, starter, envKey))}</pre></details>`}
    <p>个人版会将输入和生成内容用于模型优化。请先移除私人信息。只在本人使用的智能体中交互生成。</p>
    <div class="plan-links">${links}${terms}${!codex ? official('https://qwenlm.github.io/qwen-code-docs/zh/users/features/image-generation/', 'Qwen Code 图像生成') : official('https://developers.openai.com/codex/skills/', '安装技能')}</div>
  </div>`
}
