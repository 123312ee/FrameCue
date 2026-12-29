import { safe as esc, svgIcon as icon, saveData } from './assets.ts'
import { recoverable } from './writer-recovery.ts'
import { critique, imageCaution, crossCheck, blindFocus } from './writer-check.ts'
import { clipTokens } from './clip.ts'
import { interpretIdea, matchParagraphs } from './compose.ts'
import type { Pack } from './packs.ts'
import { guideImages } from './shot-guide.ts'
import { paintIcons } from './icons.ts'
import { type Recipe, type Language, type Lock } from './engine.ts'
import { type SectionId, type Paragraphs, sectionIds, sectionNames } from './brief.ts'
import {
  applyDraft,
  defaultTarget,
  formatDraft,
  lockedSections,
  reviewDraft,
  targetDraft,
  targets,
  targetIds,
  type Draft,
  type TargetId,
} from './targets.ts'
import { readResultImage } from './result-image.ts'
import { unsafeText } from './plan-options.ts'

const actions = {
  detail: [
    '按搭配扩写',
    '只为选中的段落补细节。固定项始终保留，可以逐段对照。',
    '例如，强调布料质感、步幅和侧光方向',
  ],
  create: [
    '一句话构思',
    '写下想法，从空白生成分段草稿。已锁定的段落沿用当前搭配。',
    '例如，夏天傍晚，22 岁亚洲成年女生在海边散步，手机随手拍',
  ],
  modify: [
    '局部改写',
    '选择允许改动的段落，再说说想怎样调整。',
    '比如，只把衣服换成白针织衫和浅色直筒裤',
  ],
  caption: [
    '参考图反推',
    '每张图可单独指定用途。不同照片按段落组合，同一段可以选择补充细节。',
    '例如，只参考衣服的面料和版型',
  ],
  inspect: [
    '检查文字',
    '检查搭配、取景和重复内容，模型可进一步给出修改建议。',
    '比如，检查握杯的手是否符合重心',
  ],
  review: [
    '对比成图',
    '先独立读图，再与原稿核对常见物品、动作和景别。未确认的细节请在原图检查。',
    '例如，只检查动作、服装和光线',
  ],
}
export type WriterAction = keyof typeof actions
type WriterOptions = {
  recipe: Recipe
  lang: Language
  locks: Set<Lock>
  apply: (r: Recipe, lang: Language) => void
  send?: (text: ReturnType<typeof formatDraft>, recipe: Recipe) => void
  image?: Blob | HTMLCanvasElement
  mode?: WriterAction
  idea?: string
  pack?: Pack
}
type Status = {
  ready: boolean
  vision: boolean
  model: string
  external: boolean
  busy: boolean
  loaded: boolean
}
type RefPic = { url: string; key: SectionId | 'all'; append: boolean }
const selector = (v: string, on: boolean) =>
  '<option value="' + esc(v) + '" ' + (on ? 'selected' : '') + '>'
const button = (cmd: string, label: string, glyph = '', className = '') =>
  `<button type="button" data-w="${cmd}" class="${className}">${glyph ? icon(glyph, 16) : ''}${label}</button>`
const dataKey = 'framecue-writer-settings-2'
function preferences() {
  try {
    const p = JSON.parse(localStorage.getItem(dataKey) || '{}')
    return {
      system: typeof p?.system === 'string' ? p.system.slice(0, 600) : '',
      template: typeof p?.template === 'string' ? p.template.slice(0, 600) : '{全文}',
    }
  } catch {
    return { system: '', template: '{全文}' }
  }
}
const compact = (text: string) => text.replace(/[\s，。,.、:：]/gu, '').toLowerCase()
export function checkAddition(source: string, addition: string) {
  const original = compact(source)
  const phrases = addition
    .split(/[，。,.、\n]/u)
    .map((t) => t.trim())
    .filter((t) => t && !original.includes(compact(t)))
  if (phrases.length === 0) return ''
  return (
    phrases.join(/[\u4e00-\u9fa5]/u.test(addition) ? '，' : ', ') +
    (/[。.]$/.test(addition) ? addition.slice(-1) : '')
  )
}
export async function referencePixels(file: Blob | HTMLCanvasElement) {
  let canvas: HTMLCanvasElement | HTMLImageElement
  if (file instanceof HTMLCanvasElement) canvas = file
  else {
    const pic = await readResultImage(
      file instanceof File ? file : new File([file], 'render.png', { type: file.type }),
    )
    try {
      const img = new Image()
      img.src = pic.url
      await img.decode()
      canvas = img
    } finally {
      URL.revokeObjectURL(pic.url)
    }
  }
  const result = document.createElement('canvas')
  const scale = Math.min(1, 544 / Math.max(canvas.width, canvas.height))
  result.width = Math.max(1, Math.round(canvas.width * scale))
  result.height = Math.max(1, Math.round(canvas.height * scale))
  const ctx = result.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, result.width, result.height)
  ctx.drawImage(canvas, 0, 0, result.width, result.height)
  return result.toDataURL('image/jpeg', 0.91)
}
async function writerRequest(path: string, signal: AbortSignal, data?: object) {
  if (location.protocol !== 'http:' || !['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname))
    throw Error('当前页面仅提供离线排版。请在电脑用 Full.cmd 打开本机模型。')
  const response = await fetch('/api/writer/' + path, {
    method: data ? 'POST' : 'GET',
    signal,
    cache: 'no-store',
    redirect: 'error',
    headers: data ? { 'X-FrameCue': 'writer', 'Content-Type': 'application/json' } : {},
    body: data ? JSON.stringify(data) : undefined,
  })
  const out = await response.json().catch(() => ({ error: '没有检测到本机提示词服务。' }))
  if (!response.ok || out.error) throw Error(out.error || '无法连接本机模型。')
  return out
}

export function openWriter(opts: WriterOptions) {
  const r = structuredClone(opts.recipe)
  const dialog = document.createElement('dialog')
  dialog.className = 'fc-writer fc-window'
  dialog.setAttribute('aria-label', '提示词工坊')
  let target = defaultTarget(opts.lang),
    mode: WriterAction = opts.mode || 'detail',
    rich = target === 'sd15' ? false : (r.rich ?? true)
  const settings = preferences()
  const sheet = r.edit?.lang === opts.lang ? r.edit.workshop : undefined
  if (sheet && Object.hasOwn(targets, sheet.id)) {
    target = sheet.id as TargetId
    rich = sheet.rich
    if (target === 'custom') settings.template = sheet.template
  }
  let original: { id: TargetId; fields: Paragraphs } | undefined
  let fitting: Recipe | undefined,
    fittedKey = '',
    fitSerial = 0
  const fitKey = () => JSON.stringify([target, rich, draft.fields])
  const pins = new Set<SectionId>(sheet?.pins ?? r.script?.pins ?? lockedSections(opts.locks))
  let draft: Draft = sheet
    ? { fields: structuredClone(sheet.fields), note: sheet.note, negative: sheet.negative }
    : targetDraft(r, target, rich)
  const autosave = recoverable(
    JSON.stringify([opts.lang, draft.fields, draft.note, draft.negative, r.edit?.positive]),
  )
  let recover = autosave.read()
  const onArchived = !!(r.edit && r.edit.lang === opts.lang)
  const cache = new Map<string, Draft>()
  let suggestions: Paragraphs = {},
    recommendations: Paragraphs = {},
    observations: Paragraphs = {},
    busy: AbortController | undefined,
    status: Status | undefined
  const refs: RefPic[] = []
  const inferred = new Set<SectionId>()
  const previous: Draft[] = []
  const life = new AbortController()
  let changed = false,
    elapsed = 0,
    clock = 0
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => dialog.querySelector<T>(s)!
  const cmd = (s: string) => $<HTMLButtonElement>('[data-w="' + s + '"]')
  const draftKey = () => target + '-' + Number(rich)
  const note = (s: string, error = false) => {
    const el = $('.fw-result')
    el.textContent = s
    el.classList.toggle('is-error', error)
  }
  dialog.innerHTML = `<div class="fw-top"><h2>${icon('sparkles', 21)} 提示词工坊</h2><div class="fw-status" role="status">正在检查本机模型…</div>
 ${button('exit', '关闭', 'x', 'fw-close')}</div>
 <div class="fw-grid">
 <section class="fw-side">
 <h3>这次想做什么</h3>
 <div class="fw-actions">${Object.entries(actions)
   .map(([k, v]) => button('mode/' + k, v[0]))
   .join('')}</div>
 <p class="fw-intro"></p>
 <textarea class="fw-idea" maxlength="1600" rows="4" aria-label="想法与修改要求">${esc(opts.idea || '')}</textarea>
 <div class="fw-images"><input type="file" accept="image/png,image/jpeg,image/webp" multiple hidden>
 <div class="fw-refs"></div>${button('image', '选择或拖入图片', 'image-up', 'fw-add')}<small>可粘贴，最多 5 张。图片缩小后只交给本机服务，关闭即清除。</small></div>
 <div class="fw-run">${button('run', '本机模型生成', 'wand-sparkles', 'primary')}${button('cancel', '停止', 'x')}</div>
 <p class="fw-offline" hidden>当前使用素材与规则试写。读图和自由改写请用 Writer.cmd 或 Full.cmd 启动。</p>
 <p class="fw-result" role="status"></p><div class="fw-reviews"></div>
 <details class="fw-config"><summary>模型与写作偏好 ${icon('chevron-down', 15)}</summary>
 <p class="fw-about"></p><textarea aria-label="自定义写作偏好" placeholder="例如，真实手机摄影，减少形容词，保留动作支点" rows="3" maxlength="600" class="fw-system">${esc(settings.system)}</textarea>
 <div>${button('remember', '保存偏好')}${button('unload', '释放模型')}</div>
 <p>Windows 完整版使用本机 CPU 运行语言与视觉模型，为绘图保留显存。也可在启动参数中选择本机兼容服务。</p></details>
 </section>
 <section class="fw-editor"><div class="fw-tools"><h3>分段编辑</h3>
 ${button('all', '全选')}${button('undo', '撤销', 'undo-2')}${button('reset', '重置', 'rotate-ccw')}</div>
 <div class="fw-resume" hidden><span></span>${button('recover', '找回草稿')}${button('forget', '丢弃')}</div>
 <div class="fw-fields"></div>
 <label class="fw-notes">补充描述<textarea maxlength="600" aria-label="工坊补充描述" rows="2"></textarea></label>
 <label class="fw-avoid">负向提示词<textarea maxlength="3000" rows="3" aria-label="工坊负向提示词"></textarea></label></section>
 <section class="fw-preview">
 <label class="fw-model">绘图模型<select aria-label="适配目标模型">${targetIds.map((id) => selector(id, id === target) + targets[id].name + '</option>').join('')}</select></label>
 <div class="fw-density">${button('rich', '细节稿')}${button('short', '精简稿')}</div>
 <p class="fw-why"></p>
 ${button('translate', '用本机转写上一稿', 'file-text', 'fw-translate')}
 <textarea class="fw-template" aria-label="自定义模板" rows="3" maxlength="600">${esc(settings.template)}</textarea>
 <div class="fw-fit">${button('fit', '按改稿试搭', 'shirt')}<div hidden></div></div>
 <details class="fw-checks"><summary></summary><div></div></details>
 <div class="fw-stats"><strong>最终正文</strong><span></span></div>
 <div class="fw-output" role="textbox" aria-label="最终正文" aria-readonly="true" tabindex="0"></div>

 </section></div>
 <div class="fw-bottom"><span>锁定段落不会被 AI 改动。手改文字暂存于本标签页。</span>
 ${button('copy', '复制正文', 'copy')}${button('save', '导出', 'download')}${opts.send ? button('comfy', '交给 ComfyUI', 'aperture', 'dark') : ''}${button('apply', '应用到创作台', 'check', 'primary')}</div>`
  document.body.append(dialog)
  const template = () => $<HTMLTextAreaElement>('.fw-template').value
  const current = () => formatDraft(r, target, draft, template())
  const needsImage = () => mode === 'caption' || mode === 'review'
  const selected = () => sectionIds.filter((k) => !pins.has(k))
  const isReview = () => mode === 'review' || mode === 'inspect'
  const runTitle = () => {
    const label = busy
      ? '处理中 · ' + elapsed + 's'
      : status?.ready
        ? isReview()
          ? '本机模型检查'
          : needsImage()
            ? '本机读图'
            : '本机模型生成'
        : needsImage()
          ? '查看本机读图说明'
          : mode === 'inspect'
            ? '检查当前稿'
            : '按素材试写'
    cmd('run').lastChild!.textContent = label
    $('.fw-offline').hidden = !!status?.ready
  }
  const statusLabel = () => {
    runTitle()
    $('.fw-status').textContent = status?.ready
      ? (status.external ? '本机外接 · ' : '本机 · ') + status.model.replace(/-Instruct.*$/i, '')
      : '离线排版 · 未连接模型'
    $('.fw-status').classList.toggle('ok', !!status?.ready)
    $('.fw-about').textContent = status?.ready
      ? status.external
        ? '已选外接本机模型，读图能力取决于该模型。'
        : status.vision
          ? '文本和视觉组件已找到，首次使用时载入。'
          : '已配置文本模型，未检测到视觉组件。'
      : '在本地完整版用 Full.cmd 启动。未连接模型时仍能分段编辑、扩充细节、切换模板、检查并复制。'
    cmd('translate').hidden = !status?.ready || !original
    cmd('unload').hidden = !status?.ready || status?.external
  }
  const storeDraft = () => {
    const saved = autosave.save({
      id: target,
      fields: draft.fields,
      note: draft.note,
      negative: draft.negative,
      pins: [...pins],
      rich,
      template: target === 'custom' ? template() : '',
    })
    $('.fw-bottom span').textContent = saved
      ? '本标签页已暂存这份文字，不含参考图。'
      : '文字暂存失败。请检查隐私内容或导出备份。'
    if (saved) {
      recover = undefined
      $('.fw-resume').hidden = true
    }
  }
  const preview = () => {
    const val = current()
    if (fittedKey !== fitKey()) {
      fitting = undefined
      fitSerial++
      $('.fw-fit div').hidden = true
      cmd('fit').setAttribute('aria-pressed', 'false')
    }
    $('.fw-output').textContent = val.positive
    $('.fw-stats span').textContent =
      (['sd15', 'pony', 'illustrious', 'sdxl'].includes(target)
        ? 'CLIP 约 ' + clipTokens(val.positive) + ' 词元'
        : Array.from(val.positive).length + ' 字') + (val.negative ? ' · 另有负向词' : '')
    const warnings = reviewDraft(r, target, draft, template())
    $('.fw-checks').hidden = !warnings.length
    $('.fw-checks summary').textContent = '有 ' + warnings.length + ' 条检查建议，展开核对'
    $('.fw-resume').hidden = !recover
    if (recover) $('.fw-resume span').textContent = '有未应用的' + targets[recover.id as TargetId].name
    $('.fw-checks div').innerHTML = warnings.map((t) => '<p>' + esc(t) + '</p>').join('')
    $('.fw-why').textContent = targets[target].guide
    $('.fw-template').hidden = target !== 'custom'
    $('.fw-avoid').hidden = !targets[target].negative && target !== 'qwen' && target !== 'gpt'
    $('.fw-density').hidden = ['mj', 'sdxl'].includes(target)
    for (const key of ['short', 'rich'])
      cmd(key).setAttribute('aria-pressed', String(rich === (key === 'rich')))
    cmd('undo').disabled = !previous.length || !!busy
    cmd('apply').disabled = !!busy
  }
  async function tryFit() {
    if (Object.keys(suggestions).length) {
      note('请先采用或忽略候选内容。', true)
      return
    }
    fittedKey = fitKey()
    const serial = ++fitSerial
    const box = $('.fw-fit div')
    const output = matchParagraphs(
      r,
      targetDraft(r, target, rich).fields,
      draft.fields,
      opts.locks,
      opts.pack,
    )
    const selected = output.changed.length > 0
    fitting = selected ? output.recipe : undefined
    cmd('fit').setAttribute('aria-pressed', String(selected))
    box.hidden = false
    box.textContent = selected
      ? '识别到 ' + output.hits.join('、') + '。'
      : '未识别出可更改的选项。可在中文稿中改写服装、动作、场景等段落后重试。'
    if (output.skipped.length) box.append('保留原值的项目有' + output.skipped.join('、') + '。')
    $('.fw-preview').scrollTop = 0
    if (!selected) return
    const line = document.createElement('label')
    line.innerHTML = '<input type="checkbox" checked>应用时同步更改搭配'
    box.append(line)
    try {
      const data = await guideImages(output.recipe, opts.pack, 440)
      if (!dialog.open || serial !== fitSerial) return
      data.composition.setAttribute('aria-label', '匹配到的局部变化，未识别的细节仅保留文字')
      box.prepend(data.composition)
    } catch {
      if (serial === fitSerial) box.append('预览暂时不可用。')
    }
  }
  const writeBoxes = () => {
    $('.fw-fields').innerHTML =
      sectionIds
        .map((k) => {
          const text = draft.fields[k] || ''
          const proposal = suggestions[k]
          return `<div class="fw-field" data-section="${k}">
    <div><strong>${sectionNames[k]}</strong><span>${pins.has(k) ? 'AI 保留' : '允许改写'}</span>${button('pin/' + k, pins.has(k) ? '解锁' : '锁定', pins.has(k) ? 'lock-keyhole' : 'lock-keyhole-open')}</div>
    <textarea aria-label="${sectionNames[k]}段落" data-text="${k}" rows="${Math.min(6, Math.max(2, Math.ceil(text.length / (targets[target].lang === 'zh' ? 29 : 53))))}" maxlength="3000">${esc(text)}</textarea>
    ${proposal != null ? `<div class="fw-proposal"><p>${esc(proposal)}</p>${inferred.has(k) ? '<small class="fw-caution">' + esc(imageCaution(k, proposal)) + '</small>' : ''}${button('take/' + k, '采用此段', 'check')}${button('discard/' + k, '忽略')}</div>` : ''}
    ${observations[k] ? '<div class="fw-observation"><strong>本机读图 · 请核对</strong><p>' + esc(observations[k]) + '</p></div>' : ''}
    ${recommendations[k] ? '<p class="fw-advice">' + esc(recommendations[k]) + '</p>' : ''}</div>`
        })
        .join('') +
      (Object.keys(suggestions).length ? button('accept', '采用全部建议', 'check-check', 'fw-all') : '')
    $<HTMLTextAreaElement>('.fw-notes textarea').value = draft.note
    $<HTMLTextAreaElement>('.fw-avoid textarea').value = draft.negative
    cmd('all').textContent = pins.size ? '全选' : '全部锁定'
    preview()
    paintIcons()
  }
  const refList = () => {
    $('.fw-refs').innerHTML = refs
      .map(
        (ref, i) =>
          `<div><img src="${ref.url}" alt="参考图 ${i + 1}"><div><select data-ref="${i}" aria-label="参考图 ${i + 1} 的用途">${selector('all', ref.key === 'all')}全部段落</option>${sectionIds.map((k) => selector(k, ref.key === k) + sectionNames[k] + '</option>').join('')}</select><label><input type="checkbox" data-append="${i}" ${ref.append ? 'checked' : ''}> 追加细节</label></div>${button('remove/' + i, '移除')}</div>`,
      )
      .join('')
    cmd('image').disabled = !!busy || refs.length >= 5
  }
  const refresh = () => {
    for (const k of Object.keys(actions))
      cmd('mode/' + k).setAttribute('aria-pressed', String(mode === k))
    $('.fw-intro').textContent = actions[mode][1]
    $<HTMLTextAreaElement>('.fw-idea').placeholder = actions[mode][2]
    $('.fw-images').hidden = !needsImage()
    cmd('cancel').hidden = !busy
    runTitle()
    for (const el of dialog.querySelectorAll<HTMLInputElement>('button,input,textarea,select')) {
      if (!['exit', 'cancel'].includes(el.getAttribute('data-w') || '')) el.disabled = !!busy
    }
    refList()
    writeBoxes()
  }
  const addRef = async (file: Blob | HTMLCanvasElement) => {
    if (refs.length >= 5 || busy) return
    try {
      const url = await referencePixels(file)
      if (refs.length >= 5 || !dialog.open) return
      if (!needsImage()) mode = 'caption'
      if (refs.length === 1 && refs[0].key === 'all') refs[0].key = 'person'
      refs.push({ url, key: refs.length ? sectionIds[refs.length] : 'all', append: false })
      refresh()
    } catch (e) {
      note((e as Error).message, true)
    }
  }
  const snapshot = () => {
    previous.push(structuredClone(draft))
    if (previous.length > 14) previous.shift()
  }
  const clearDiff = () => {
    suggestions = {}
    recommendations = {}
    observations = {}
    inferred.clear()
  }
  function accept(keys: readonly SectionId[]) {
    snapshot()
    for (const k of keys) {
      if (!pins.has(k) && suggestions[k] != null) draft.fields[k] = suggestions[k]
      delete suggestions[k]
    }
    changed = true
    storeDraft()
    writeBoxes()
  }
  function offline(request: string, keys: SectionId[]) {
    if (needsImage()) {
      $<HTMLDetailsElement>('.fw-config').open = true
      $('.fw-config').scrollIntoView({ block: 'nearest' })
      note('读图需要本机视觉模型。也可回到「图像解析」，离线提取关节和物品。')
      return
    }
    if (mode === 'inspect') {
      const hints = reviewDraft(r, target, draft, template())
      $<HTMLDetailsElement>('.fw-checks').open = true
      $('.fw-checks').scrollIntoView({ block: 'nearest' })
      return note(
        hints.length
          ? '本地规则找到 ' + hints.length + ' 条检查建议，见右侧。'
          : '本地规则没有发现常见冲突。',
      )
    }
    const now = targetDraft(r, target, rich)
    const matched = interpretIdea(r, request, opts.locks, opts.pack)
    const next = targetDraft(matched.recipe, target, mode === 'detail' ? true : rich)
    if (!matched.changed.length && mode !== 'detail') {
      return note('没有匹配到可调整的素材。可写具体颜色、服饰、地点或编号，检查是否已锁定。')
    }
    clearDiff()
    for (const k of keys) {
      if (
        next.fields[k] &&
        next.fields[k] !== draft.fields[k] &&
        (next.fields[k] !== now.fields[k] || !draft.fields[k]?.trim())
      )
        suggestions[k] = next.fields[k]
    }
    writeBoxes()
    const n = Object.keys(suggestions).length
    note(
      n
        ? '已用素材生成 ' +
            n +
            ' 段候选，采用前请核对。' +
            (matched.hits.length ? ' 匹配到 ' + matched.hits.slice(0, 6).join('、') : '')
        : '这些段落已使用当前素材。试着指定新的细节或解锁要改的段落。',
    )
  }
  const run = async (translate = false) => {
    const keys = selected()
    if (!keys.length) return note('段落都已锁定。请先解锁想调整的部分。', true)
    const request = $<HTMLTextAreaElement>('.fw-idea').value.trim()
    const style = $<HTMLTextAreaElement>('.fw-system').value
    if (!translate && (mode === 'create' || mode === 'modify') && !request)
      return note('请先写一句想法或修改要求。', true)
    if (!translate && needsImage() && !refs.length) return note('请先添加图片。', true)
    if (unsafeText({ style, request, draft })) return note('请移除提示词中的凭据或隐藏控制字符。', true)
    if (!status?.ready && !translate) return offline(request, keys)
    if (!status?.ready) return note('当前没有可用的本机转写模型。', true)
    if (!translate && needsImage() && !status.vision)
      return note('请在本机配置与模型匹配的视觉组件。', true)
    if (busy) return
    clearDiff()
    const controller = new AbortController()
    busy = controller
    elapsed = 0
    refresh()
    clock = window.setInterval(() => {
      elapsed++
      cmd('run').lastChild!.textContent = '处理中 · ' + elapsed + 's'
    }, 1000)
    try {
      const tasks =
        !translate && needsImage()
          ? refs.filter((ref) => ref.key === 'all' || keys.includes(ref.key))
          : [undefined]
      const reviewInput = current().positive
      if (!tasks.length) throw Error('这些图片对应的段落已锁定。请更改用途或解锁后再试。')
      for (const [index, pic] of tasks.entries()) {
        const subset = pic && pic.key !== 'all' ? [pic.key] : keys
        note(
          (translate
            ? '正在转换已解锁的段落'
            : needsImage()
              ? '读图 ' + (index + 1) + ' / ' + tasks.length
              : '正在本机处理') + '，首次加载可能稍慢。',
        )
        const base = translate
          ? JSON.stringify(original?.fields)
          : mode === 'caption'
            ? ''
            : mode === 'create'
              ? sectionIds
                  .filter((k) => pins.has(k))
                  .map((k) => draft.fields[k])
                  .join(' ')
              : current().positive
        // An independent caption needs no access to the intended scene. Supplying
        // it here can induce a 2B VLM to echo the prompt even for a different photo.
        const reading = !translate && mode === 'review'
        const response = await writerRequest(
          'run',
          controller.signal,
          reading
            ? {
                action: 'caption',
                lang: 'zh',
                keys: subset,
                base: '',
                style: '',
                request: blindFocus(request),
                pixels: pic?.url,
              }
            : {
                action: translate ? 'translate' : mode,
                lang: targets[target].lang,
                keys: subset,
                base,
                style,
                request: translate ? '' : request,
                pixels: pic?.url,
              },
        )
        for (const k of subset) {
          let generated = response.fields[k]?.trim()
          if (!generated || pins.has(k)) continue
          if (reading) {
            const label = tasks.length > 1 ? '图 ' + (index + 1) + '　' : ''
            observations[k] = [observations[k], label + generated].filter(Boolean).join('\n')
            const evidence =
              k === 'pose' ? [generated, response.fields.person].filter(Boolean).join('。') : generated
            const hint = crossCheck(k, draft.fields[k] || '', evidence)
            if (hint) recommendations[k] = [recommendations[k], label + hint].filter(Boolean).join('\n')
          } else if (!translate && isReview()) {
            const suggestion = critique(generated, reviewInput)
            if (suggestion) recommendations[k] = suggestion
          } else {
            const before = suggestions[k] ?? draft.fields[k] ?? ''
            if (!translate && (mode === 'detail' || pic?.append)) {
              generated = checkAddition(before, generated)
              if (!generated) continue
              generated =
                before +
                (targets[target].lang === 'sd' ? ', ' : targets[target].lang === 'zh' ? '' : ' ') +
                generated
            }
            if (generated !== before) {
              if (pic) inferred.add(k)
              suggestions[k] = generated
            }
          }
        }
      }
      const count = Object.keys(!translate && isReview() ? recommendations : suggestions).length
      if (!translate && mode === 'review') {
        const read = Object.keys(observations).length
        return note(
          read
            ? '已独立读图 ' +
                read +
                ' 段。' +
                (count
                  ? '其中 ' + count + ' 段有未确认的细节，请在下方核对。'
                  : '请逐段对照。简短的读图描述可能漏掉细节。')
            : '模型未返回可核对的图像细节。',
        )
      }
      if (!translate && mode === 'inspect') {
        const n = reviewDraft(r, target, draft, template()).length
        if (n) {
          $<HTMLDetailsElement>('.fw-checks').open = true
          $('.fw-checks').scrollIntoView({ block: 'nearest' })
          return note(
            '本地规则有 ' +
              n +
              ' 条检查建议。' +
              (count ? '另有 ' + count + ' 条模型建议，见对应段落下方。' : '右侧可展开核对。'),
          )
        }
      }
      note(
        count
          ? !translate && isReview()
            ? '有 ' + count + ' 条复核建议，见对应段落下方。'
            : '已生成 ' + count + ' 段候选。采用前请核对服饰、左右方向和遮挡。'
          : !translate && isReview()
            ? '模型没有给出具体修正。可结合右侧的检查建议和原图核对。'
            : '没有新增建议。可以更具体地说明要求。',
      )
    } catch (e) {
      note(
        controller.signal.aborted ? '已停止。尚未采用的内容不会替换原稿。' : (e as Error).message,
        !controller.signal.aborted,
      )
    } finally {
      clearInterval(clock)
      busy = undefined
      if (dialog.open) {
        refresh()
        $('.fw-editor').scrollTop = 0
      }
    }
  }
  const swap = (id: TargetId, newRich: boolean) => {
    if (Object.keys(suggestions).length) {
      $<HTMLSelectElement>('.fw-model select').value = target
      return note('请先采用或忽略候选，切换模板后再继续。', true)
    }
    if (targets[target].lang !== targets[id].lang)
      original = { id: target, fields: structuredClone(draft.fields) }
    else if (target !== id) original = undefined
    cmd('translate').hidden = !status?.ready || !original
    if (original) cmd('translate').textContent = '从「' + targets[original.id].name + '」本机转写'
    const prior = target
    const before = draft
    const wasRich = rich
    cache.set(draftKey(), draft)
    target = id
    rich = newRich
    const cached = cache.get(draftKey())
    draft = cached ?? targetDraft(r, target, rich)
    const sameLanguage = targets[prior].lang === targets[id].lang
    let carried = false
    // Never translate edits silently or replace a draft already held for a
    // different target. New templates can reuse deliberate edits verbatim.
    if (!cached && sameLanguage) {
      const expected = targetDraft(r, prior, wasRich)
      for (const k of sectionIds) {
        if (before.fields[k] !== expected.fields[k]) {
          draft.fields[k] = before.fields[k]
          carried = true
        }
      }
      if (before.negative !== expected.negative) {
        draft.negative = before.negative
        carried = true
      }
      if (before.note !== expected.note) {
        draft.note = before.note
        carried = true
      }
    }
    previous.length = 0
    clearDiff()
    refresh()
    note(
      cached
        ? '已恢复这个模板上一次的编辑。'
        : carried
          ? '已保留手改内容，其余部分按新模板排版。'
          : original && status?.ready
            ? '原稿已保留。点「本机转写」把修改转到新的语言。'
            : '已按搭配切换，原模板的编辑保留到关闭窗口。',
    )
  }
  dialog.addEventListener('input', (e) => {
    const el = e.target as HTMLTextAreaElement
    if (!el.matches('textarea')) return
    if (el.dataset.text) {
      const k = el.dataset.text as SectionId
      draft.fields[k] = el.value
      changed = true
      if (recommendations[k]) {
        delete recommendations[k]
        el.parentElement?.querySelector('.fw-advice')?.remove()
      }
      if (suggestions[k]) {
        delete suggestions[k]
        el.parentElement?.querySelector('.fw-proposal')?.remove()
      }
    }
    if (el.matches('.fw-notes textarea')) draft.note = el.value
    if (el.matches('.fw-avoid textarea')) draft.negative = el.value
    if (el.dataset.text || el.matches('.fw-notes textarea,.fw-avoid textarea,.fw-template')) storeDraft()
    preview()
  })
  dialog.addEventListener('change', async (e) => {
    const el = e.target as HTMLInputElement
    if (el.matches('.fw-model select'))
      swap(el.value as TargetId, el.value === 'sd15' ? false : target === 'sd15' ? true : rich)
    if (el.matches('input[type=file]')) {
      for (const f of Array.from(el.files || [])) await addRef(f)
      el.value = ''
    }
    if (el.dataset.ref != null) refs[Number(el.dataset.ref)].key = el.value as RefPic['key']
    if (el.dataset.append != null) refs[Number(el.dataset.append)].append = el.checked
  })
  dialog.addEventListener('click', async (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-w]')
    if (!b || b.disabled) return
    const [code, arg] = b.dataset.w!.split('/'),
      k = arg as SectionId
    try {
      if (code === 'exit') dialog.close()
      if (code === 'forget') {
        if (!autosave.forget()) return note('当前浏览器不允许清除暂存。', true)
        recover = undefined
        $('.fw-resume').hidden = true
      }
      if (code === 'recover' && recover) {
        if (Object.keys(suggestions).length) return note('请先采用或忽略候选，再找回草稿。', true)
        const restored = recover
        if (target !== restored.id || rich !== restored.rich)
          swap(restored.id as TargetId, restored.rich)
        $<HTMLSelectElement>('.fw-model select').value = target
        snapshot()
        if (target === 'custom') $<HTMLTextAreaElement>('.fw-template').value = restored.template
        draft = {
          fields: structuredClone(restored.fields),
          note: restored.note,
          negative: restored.negative,
        }
        pins.clear()
        for (const key of restored.pins) pins.add(key)
        changed = true
        recover = undefined
        clearDiff()
        refresh()
        note('已找回暂存的文字。点「应用到创作台」保存到方案。')
      }
      if (code === 'mode') {
        mode = arg as WriterAction
        refresh()
        note('')
      }
      if (code === 'all') {
        if (pins.size) pins.clear()
        else for (const key of sectionIds) pins.add(key)
        writeBoxes()
      }
      if (code === 'pin') {
        if (pins.has(k)) pins.delete(k)
        else pins.add(k)
        delete suggestions[k]
        writeBoxes()
      }
      if (code === 'image') $('.fw-images input[type=file]').click()
      if (code === 'remove') {
        refs.splice(Number(arg), 1)
        observations = {}
        recommendations = {}
        refList()
        writeBoxes()
      }
      if (code === 'fit') await tryFit()
      if (code === 'translate' && original) await run(true)
      if (code === 'run') await run()
      if (code === 'cancel') busy?.abort()
      if (code === 'unload') {
        await writerRequest('unload', life.signal, {})
        note('已释放本机模型，下次按需加载。')
      }
      if (code === 'rich' || code === 'short') swap(target, code === 'rich')
      if (code === 'take') accept([k])
      if (code === 'discard') {
        delete suggestions[k]
        writeBoxes()
      }
      if (code === 'accept') accept(sectionIds)
      if (code === 'reset') {
        snapshot()
        draft = targetDraft(r, target, rich)
        clearDiff()
        writeBoxes()
        note('已恢复方案文字，支持撤销。')
      }
      if (code === 'undo') {
        const old = previous.pop()
        if (old) {
          draft = old
          clearDiff()
          writeBoxes()
        }
      }
      if (code === 'remember') {
        const system = $<HTMLTextAreaElement>('.fw-system').value
        if (unsafeText({ system, t: template() })) throw Error('偏好中包含隐藏字符或凭据，请移除。')
        localStorage.setItem(dataKey, JSON.stringify({ system, template: template() }))
        note('已保存到这个浏览器。')
      }
      if (code === 'copy') {
        const { positive } = current()
        try {
          await navigator.clipboard.writeText(positive)
          note('已复制正文。')
        } catch {
          const range = document.createRange()
          range.selectNodeContents($('.fw-output'))
          const sel = getSelection()
          sel?.removeAllRanges()
          sel?.addRange(range)
          note('已选中正文，请按 Ctrl+C 复制。')
        }
      }
      if (code === 'save') {
        const { positive, negative } = current()
        saveData(
          positive + (negative ? '\n\nNegative prompt\n' + negative : ''),
          'text/plain;charset=utf-8',
          'FrameCue-' + target + '.txt',
        )
      }
      if (code === 'comfy' || code === 'apply') {
        if (Object.keys(suggestions).length) {
          note('请先采用或忽略候选内容。', true)
          return
        }
        const useFit =
          fitting &&
          fittedKey === fitKey() &&
          dialog.querySelector<HTMLInputElement>('.fw-fit input')?.checked
        const n = applyDraft(useFit ? fitting! : r, target, draft, [...pins], template(), rich)
        autosave.forget()
        dialog.close()
        if (code === 'comfy' && opts.send) opts.send(current(), n)
        else opts.apply(n, targets[target].lang)
      }
    } catch (err) {
      note((err as Error).message, true)
    }
  })
  dialog.addEventListener('paste', async (e) => {
    const f = Array.from(e.clipboardData?.files || []).find((x) => x.type.startsWith('image/'))
    if (f) {
      e.stopPropagation()
      e.preventDefault()
      await addRef(f)
    }
  })
  dialog.addEventListener('dragover', (e) => {
    e.stopPropagation()
    e.preventDefault()
  })
  dialog.addEventListener('drop', async (e) => {
    e.stopPropagation()
    e.preventDefault()
    document.body.classList.remove('dragging')
    for (const f of Array.from(e.dataTransfer?.files || [])) await addRef(f)
  })
  dialog.addEventListener(
    'close',
    () => {
      life.abort()
      busy?.abort()
      clearInterval(clock)
      refs.length = 0
      dialog.remove()
    },
    { once: true },
  )
  dialog.showModal()
  cmd('translate').hidden = true
  refresh()
  if (onArchived && !changed && !sheet)
    note('当前有整段手改稿。这里按原搭配分段，应用后可撤销找回手改稿。')
  if (opts.image) void addRef(opts.image)
  void writerRequest('status', life.signal)
    .then((x) => {
      status = x
      statusLabel()
    })
    .catch(() => statusLabel())
}
