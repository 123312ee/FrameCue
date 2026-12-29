import { safe as esc, svgIcon as icon } from './assets.ts'
import { samplers, schedules } from '../tools/comfy-flow.mjs'

export const button = (action: string, label: string, glyph = '', extra = '') =>
  `<button type="button" data-fcg="${action}" ${extra}>${glyph ? icon(glyph, 16) : ''}${esc(label)}</button>`
export const pick = (value: string, name = value) =>
  `<option value="${esc(value)}">${esc(name)}</option>`
const model = (field: string, name: string) =>
  `<label class="fcg-model">${name}<span data-model="${field}"><input name="${field}" placeholder="${field === 'checkpoint' ? '例如 portrait.safetensors' : '使用默认'}" autocomplete="off"></span></label>`
const number = (k: string, label: string, min: number, max: number, step: number) =>
  `<label>${label}<input name="${k}" min="${min}" max="${max}" step="${step}" type="number" inputmode="decimal"></label>`
const select = (k: string, label: string, items: string[]) =>
  `<label>${label}<select name="${k}">${items.map((v) => pick(v)).join('')}</select></label>`
const check = (k: string, label: string, on = true) =>
  `<label class="fcg-check"><input type="checkbox" name="${k}" ${on ? 'checked' : ''}>${label}</label>`
const gap = (text: string) => `<span class="fcg-muted">${esc(text)}</span>`
const upload = (name: string, accept = 'image/png,image/jpeg,image/webp') =>
  `<input type="file" name="${name}" hidden accept="${accept}">`
export function panel() {
  return `<div class="fcg-head">
 <div class="fcg-mark">${icon('aperture', 21)}</div><h2>本地生图</h2>
 <div class="fcg-badge" data-section="status">正在检测</div>
 <div class="fcg-inline fcg-push">
 ${button('connect', '重新检测', 'refresh-ccw')}
 <a data-section="native" target="_blank" rel="noopener noreferrer" hidden>工作流界面 ${icon('arrow-up-right', 15)}</a>
 ${button('close', '', 'x', 'aria-label="关闭本地生图" class="fcg-close" autofocus')}
 </div></div>
 <div class="fcg-main">
 <div class="fcg-pane">
 <div class="fcg-profile">
  <div class="fcg-inline"><strong>生成设置</strong><div class="fcg-switch fcg-push">${button('basic', '简洁', '', 'aria-pressed="true"')}${button('pro', '专业', '', 'aria-pressed="false"')}</div></div>
  <div class="fcg-modes fcg-switch">
   ${button('text', '文生图', 'file-text')}${button('image', '图生图', 'image')}${button('inpaint', '局部重绘', 'pencil-line')}
  </div>
  <div class="fcg-follow">
   ${button('follow', '跟随当前构图', 'scan', 'title="将预览用作底图，在配套模型上同时启用 OpenPose。操作后还需点生成。"')}
   <span data-section="follow-tip">用预览控制色块、背景和人物位置</span>
  </div>
  <div data-section="source" class="fcg-source" hidden>
   <div class="fcg-inline">${button('source', '选原图', 'image-up')}${button('from-preview', '用当前构图', 'box')}${button('clear-source', '移除', '', 'hidden')}</div>
   <div class="fcg-inline" data-section="brush" hidden>
    <label class="fcg-inline">笔刷<input type="range" name="brush" min="1" max="30" value="8" step="1"></label>
    ${button('undo-brush', '撤销', 'undo-2')}${button('reset-brush', '清空')}
   </div>
   <p class="fcg-minor" data-section="image-help"></p>
   <label class="fcg-row">重绘强度 <input type="range" name="denoise" min="0.01" max="1" step="0.01"><output data-section="denoise"></output></label>
   <div class="fcg-inline fcg-fidelity" data-section="fidelity" hidden>${button('keep-shape', '保留道具 · 0.56')}${button('more-change', '更多变化 · 0.72')}</div>
  </div>
  ${model('checkpoint', '基础模型 · SDXL / SD 1.5')}
  <div class="fcg-minor" data-section="gpu" hidden></div>
  <div data-section="setup" class="fcg-setup" hidden>
   <strong data-section="connection"></strong>
   <details><summary>如何连接本机引擎</summary><p>在当前电脑启动 ComfyUI。将单文件 SDXL 或 SD 1.5 模型放到 ComfyUI 的 models/checkpoints 目录，再点「重新检测」。</p><p>RTX 5060 需要支持 Blackwell 的 PyTorch 构建。浏览器与绘图引擎应在同一台电脑上。仅编辑、导出 API 工作流时，可手动填写模型文件名。</p></details>
  </div>
  <div class="fcg-pair">
   <label>画质与速度<select name="quality">
    <option value="lcm" hidden>轻快 · LCM 1.5</option>${pick('sd15', '轻量 · SD 1.5')}${pick('draft', '试拍 · SDXL')}${pick('normal', '标准 · SDXL')}${pick('detail', '精细 · SDXL')}${pick('custom', '自定义参数')}
   </select></label>
   <label>生成张数<select name="count">${[1, 2, 3, 4, 6, 8].map((n) => pick(String(n), n + ' 张' + (n > 1 ? ' · 逐张' : ''))).join('')}</select></label>
  </div>
  <div class="fcg-inline fcg-minor" data-section="summary"></div>
  <p class="fcg-minor" data-section="profile-info" hidden></p>
 </div>
 <div class="fcg-words">
  <div class="fcg-inline"><label for="fcg-text">正向提示词</label><small data-section="clip-size" title="按原版 CLIP 估算。实际以工作流分词为准。"></small>${button('restore-text', '还原', 'rotate-ccw', 'class="fcg-push"')}</div>
  <textarea id="fcg-text" spellcheck="false" name="positive" rows="5" maxlength="12000" placeholder="输入想生成的画面"></textarea>
  <details><summary>负向提示词 <span data-section="negative-size"></span></summary><textarea name="negative" aria-label="负向提示词" maxlength="6000" rows="3" spellcheck="false"></textarea></details>
 </div>
 <div class="fcg-details" data-section="pro" hidden>
  <div class="fcg-inline"><strong>采样与尺寸</strong>${button('lower', '降低配置', 'layers-3', 'class="fcg-push"')}</div>
  <div class="fcg-pair">${number('width', '宽度', 256, 1536, 8)}${number('height', '高度', 256, 1536, 8)}</div>
  <div class="fcg-pair">${number('steps', '步数', 1, 80, 1)}${number('cfg', 'CFG 引导', 0, 25, 0.1)}</div>
  <div class="fcg-pair">${select('sampler', '采样器', samplers)}${select('scheduler', '调度器', schedules)}</div>
  <label>随机种子<input name="seed" type="text" inputmode="numeric" placeholder="留空随机，批量时逐张加 1"></label>
  ${check('tiled', '分块解码 VAE · 降低显存占用')}
  ${model('vae', 'VAE · 默认随基础模型')}
  ${model('lora', 'LoRA · 选择同架构的风格或角色模型')}
  <div data-section="lora-weight" hidden>${number('loraWeight', 'LoRA 权重', -2, 2, 0.05)}</div>
  ${model('upscale', '放大模型 · 输出到两倍尺寸')}
  <p class="fcg-minor" data-section="upscale-note" hidden>模型会先按原生倍率放大，再缩放至两倍尺寸。显存紧张时请先关闭。</p>
 </div>
 <details class="fcg-block" data-section="control-box">
  <summary>动作与深度控制 <span data-section="ctl-status">未启用</span></summary>
  <div class="fcg-control">
  ${model('control', 'ControlNet · 与基础模型和引导图匹配')}
  <div data-section="control-config" hidden>
   <label>引导图<select name="guide">${pick('pose', '当前动作 · OpenPose')}${pick('depth', '当前构图 · 深度图')}${pick('file', '导入已处理的引导图')}</select></label>
   <div class="fcg-inline">${button('guide', '选择引导图', 'upload')}${button('view-guide', '查看引导图', 'eye')}</div>
   <div class="fcg-pair">${number('strength', '控制权重', 0.01, 2, 0.05)}${number('controlEnd', '结束位置', 0.05, 1, 0.05)}</div>
   <p class="fcg-minor">引导图会按输出比例居中裁切。OpenPose 与深度图各自需要对应的控制模型。</p>
  </div>
  </div>
 </details>
 <details class="fcg-block">
  <summary>本机存储与显存</summary>
  <div class="fcg-control">
   ${check('remember', '本机浏览器保留最近 12 份成图、配方和输入图')}
   ${check('release', '队列空闲后请求引擎卸载模型')}
   <p class="fcg-minor">引擎还会独立保存输入图、成图和任务记录。卸载模型会同时释放该 ComfyUI 实例的其他缓存。</p>
  </div>
 </details>
 <div class="fcg-inline fcg-files">${button('import', '导入配方', 'file-input')}${button('export', '导出工作流', 'file-json')}</div>
 <p class="fcg-minor">导入仅提取支持的单阶段 API 参数。启用参考图时，工作流与图片会一起打包。</p>
 ${upload('workflow', '.json,.zip')}${upload('photo')}${upload('guide-file')}
 </div>
 <div class="fcg-viewport">
  <div class="fcg-view-head fcg-inline">
   <div class="fcg-switch">
    ${button('composition', '构图')}${button('guide-preview', '引导图')}${button('original', '原图', '', 'hidden')}${button('result', '成图', '', 'hidden')}
   </div>
   <span class="fcg-name fcg-push" data-section="title"></span>
  </div>
  <div class="fcg-view" data-section="view"></div>
  <div class="fcg-caption" data-section="caption" aria-live="polite"></div>
  <div class="fcg-inline fcg-photo-controls" data-section="actions"></div>
  <div class="fcg-tray">
   <div class="fcg-inline">
    <strong data-section="queue-title">队列与历史</strong>
    ${button('pause', '暂停后续', '', 'class="fcg-push" hidden')}
   </div>
   <div class="fcg-strip" data-section="jobs"></div>
  </div>
 </div>
 </div>
 <div class="fcg-foot"><div class="fcg-hint">
 <span data-section="message" role="status">${gap('点击生成后，文字和启用的参考图将交给本机 ComfyUI。')}</span>
 <small data-section="warning"></small></div>
 ${button('generate', '开始生成', 'sparkles', 'class="fcg-go" disabled')}</div>`
}
