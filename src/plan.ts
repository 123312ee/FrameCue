import { enrichTiles } from './shot-guide.ts'
import { safe as esc, saveData, svgIcon as icon } from './assets.ts'
import { ratios } from './catalog.ts'
import { body } from './dialogs.ts'
import {
  readSaved,
  savedLanguage,
  snapshot,
  titleFor,
  type Saved,
  type PlanSettings,
  type Recipe,
  type Language,
} from './engine.ts'
import { plate, btn, glyph, active, type Workspace } from './studio.ts'
import { comparisonFor, identifyExample, type Example } from './packs.ts'
import { readResultImage } from './result-image.ts'
import {
  planDraft,
  imageText,
  imageRoutes,
  instruction,
  pixels,
  planLimit,
  planKeys,
  type PlanKey,
  qwenConfig,
  serializeTask,
  sensitiveText,
  unsafeText,
  taskIssue,
  type Client,
  type ImageTask,
  type ImageModel,
} from './token-plan.ts'
import { downloadSkill, setup, terms } from './plan-setup.ts'

type Services = {
  studio: Workspace
  modal: HTMLDialogElement
  show: (markup: string) => void
  copy: (text: string, message?: string, current?: () => boolean) => Promise<void>
  choose: (accept: string, callback: (file: File) => void) => void
  notice: (text: string) => void
  savePlan: (entry: Saved) => Promise<boolean>
  stateOf: (entry: Saved) => 'stored' | 'temporary' | 'missing'
  scan: () => { text: string; canvas?: HTMLCanvasElement } | undefined
}
type Draft = {
  recipe?: Recipe
  adoptedFrom?: { recipe: Recipe; lang: Language }
  saved?: Saved & { plan: PlanSettings }
  initialInclude?: boolean
  title: string
  origin: string
  ratio: number
  positive: string
  negative: string
  lang: Language
  text: string
  include: boolean
}
type Imported = Awaited<ReturnType<typeof readResultImage>>
type Slot = {
  sourceId?: number
  number?: number
  title: string
  recipe?: Recipe
  task: ImageTask
  result?: Imported
}
type View = 'draft' | 'setup' | 'compare' | 'zoom' | 'save'
const accepts = 'image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp'
const describeSize = (size: string) => size.replace('*', ' × ')
function nearest(aspect: number) {
  const distance = ratios.map((t) => {
    const [w, h] = t.split(':').map(Number)
    return Math.abs(Math.log((aspect * h) / w))
  })
  return distance.indexOf(Math.min(...distance))
}
function initial(s: Workspace, sc: ReturnType<Services['scan']>): Draft {
  if (sc) {
    const ratio = sc.canvas ? nearest(sc.canvas.width / sc.canvas.height) : s.recipe.ratio
    return {
      title: sc.canvas ? '图像解析' : '文字创作',
      origin: sc.canvas ? '解析文字' : '自填文字',
      ratio,
      lang: 'zh',
      positive: sc.text,
      text: sc.text,
      negative: '',
      include: false,
    }
  }
  const r = structuredClone(s.recipe)
  const { positive, negative, lang, edited } = planDraft(r, s.lang)
  const origin = edited ? '手改稿' : s.lang === 'sd' ? 'SD 转中文' : lang === 'en' ? 'English' : '中文'
  return {
    recipe: r,
    title: identifyExample(r, s.pack)?.title ?? titleFor(r),
    origin,
    ratio: r.ratio,
    lang,
    positive,
    text: positive,
    negative,
    include: false,
  }
}
function modelName(id: ImageModel) {
  return imageRoutes.find((v) => v.id === id)!.label
}

export function createPlan(services: Services) {
  const { modal, studio: s, show, notice, copy, choose } = services
  let model: ImageModel = imageRoutes[0].id
  let envKey: PlanKey = planKeys[0]
  let client: Client = 'qwen'
  let view: View = 'draft'
  let draft: Draft
  let high = false,
    starter = true,
    diagram = false
  let serial = 0,
    number = 0,
    selected = -1
  let scanId = 0
  // Opening the bundled pair is read-only until the user explicitly adopts
  // its instruction. It has no history entry and owns no object URL.
  let example: Example | undefined
  function clearSource() {
    scanId++
    if (draft && !draft.recipe) {
      draft.negative = draft.positive = draft.text = ''
      draft.origin = ''
    }
  }
  const recent: Slot[] = []
  const open = () => modal.open && !!modal.querySelector('.plan-window')
  const task = (): ImageTask => ({
    model,
    size: pixels(draft.ratio, high),
    prompt: imageText(draft.text, draft.include ? draft.negative : '', draft.lang),
  })
  function currentSlot(): Slot {
    if (example?.comparison)
      return { recipe: example.recipe, title: example.title, task: example.comparison.task }
    return {
      sourceId: draft.recipe ? undefined : scanId,
      title: draft.title,
      recipe: draft.recipe,
      task: task(),
    }
  }
  function pin(slot: Slot) {
    slot.number = ++number
    recent.unshift(slot)
    const removed = recent.length > 4 ? recent.pop() : undefined
    if (removed?.result) URL.revokeObjectURL(removed.result.url)
    selected = 0
  }
  function matchingSlot(value: Slot, unpaired = false) {
    return recent.findIndex(
      (v) =>
        (!unpaired || !v.result) &&
        v.sourceId === value.sourceId &&
        v.task.model === value.task.model &&
        v.task.size === value.task.size &&
        v.task.prompt === value.task.prompt &&
        JSON.stringify(v.recipe) === JSON.stringify(value.recipe),
    )
  }
  function remember() {
    const value = currentSlot()
    const existing = matchingSlot(value, true)
    if (existing < 0) pin(value)
    else if (existing > 0) recent.unshift(...recent.splice(existing, 1))
    selected = 0
  }
  function label(v: Slot) {
    const summary = Array.from(v.task.prompt.replace(/\s+/g, ' ')).slice(0, 14).join('')
    return '#' + v.number + ' · ' + (v.result ? '已配图 · ' : '') + v.title + ' · ' + summary
  }
  function selectedSlot() {
    if (example) return currentSlot()
    return recent[selected] || currentSlot()
  }
  function preview(r: Recipe | undefined, title: string) {
    if (!r)
      return `<div class="view-mat plan-mat plan-placeholder">${icon('file-text', 42)}<strong>${esc(title)}</strong><small>仅保留文字描述</small></div>`
    const sample = plate(r, 'auto', s.camera, false, s.pack)
    const photo = !sample.diagram
    const visual = diagram && photo ? plate(r, 'diagram', s.camera, false, s.pack) : sample
    return `<div class="view-mat plan-mat">${visual.markup}<div class="plan-caption">${photo ? btn('plan/diagram', visual.diagram ? '看样片' : '看构图', visual.diagram ? 'image' : 'pencil-ruler', 'plan-badge', active(visual.diagram)) : '<span class="plan-badge">构图示意</span>'}</div></div>`
  }
  function sizeField() {
    return `<label class="plan-field"><span>图片尺寸 · ${ratios[draft.ratio]}</span><select id="plan-quality" aria-label="图片尺寸">${['标准', '高清'].map((t, i) => `<option value="${i}" ${high === !!i ? 'selected' : ''}>${t} ${describeSize(pixels(draft.ratio, !!i))}</option>`).join('')}</select></label>`
  }
  function composition() {
    return `<div class="plan-compose">
     <div class="plan-view${!draft.recipe && !services.scan()?.canvas ? ' plan-empty' : ''}">${preview(draft.recipe, draft.title)}
     <div class="plan-selection"><strong>${esc(draft.title)}</strong><small>${draft.recipe ? '选款参考 · 只传文字' : '出图单只含文字、模型和尺寸，不含照片'} · ${ratios[draft.ratio]}</small></div></div>
     <div class="plan-fields">
      <div class="plan-clients"><div class="seg" role="group" aria-label="接收指令的工具">${btn('plan/qwen', 'Qwen Code', '', '', active(client === 'qwen'))}${btn('plan/codex', 'Codex', '', '', active(client === 'codex'))}</div>${btn('plan/setup', '首次配置', 'circle-help', 'link small')}</div>
      <div class="plan-selects">
       <label class="plan-field"><span>图像模型</span><select id="plan-model">${imageRoutes.map((m) => `<option value="${m.id}" ${m.id === model ? 'selected' : ''}>${m.label}</option>`).join('')}</select></label>
       ${sizeField()}
      </div>
      <div class="plan-heading"><label for="plan-text">画面描述 <small id="plan-status" aria-live="polite"></small></label>${btn('plan/restore', '还原', 'rotate-ccw', 'link small', 'disabled')}</div>
      <textarea id="plan-text" rows="6" placeholder="写下希望画出的场景、光线和构图…" aria-describedby="plan-error" spellcheck="false"></textarea>
      <div class="plan-edits">${draft.negative ? `<label><input type="checkbox" id="plan-negative" ${draft.include ? 'checked' : ''}>把负面词写进描述</label>` : draft.recipe ? '<span>未设置负面词</span>' : '<span>可下载出图单保留文字</span>'}<span id="plan-count"></span></div>
      <p id="plan-error" role="alert" hidden></p>
      <details class="plan-command"><summary>预览完整指令</summary><pre id="plan-payload" tabindex="0"></pre>
       ${client === 'qwen' ? '<p>切换模型时，先在 Qwen Code 终端输入 <code>/model --image</code> 并选套餐地址。网页端请用 Settings → Image Model。</p>' : ''}</details>
      <div class="plan-info"><p>${icon('arrow-up-right', 16)}<span>复制不会出图或扣费。粘贴到 <b>${client === 'qwen' ? 'Qwen Code' : 'Codex'}</b> 对话，确认后生成一张。${client === 'qwen' ? '请同步选择图像模型。' : '需先安装 FrameCue 技能。'}</span></p>
      <small>对话与出图会消耗额度，个人版内容会用于模型优化。${terms}</small></div>
     </div>
    </div>`
  }

  function refresh() {
    if (!open() || view !== 'draft') return
    const t = task()
    const issue = taskIssue(t.prompt)
    const warning = modal.querySelector<HTMLElement>('#plan-error')!
    warning.hidden = !issue
    warning.textContent = issue
    modal.querySelector('#plan-count')!.textContent = Array.from(t.prompt).length + ' / ' + planLimit
    modal.querySelector('#plan-payload')!.textContent = issue
      ? '请先检查画面描述。'
      : instruction(client, t)
    modal.querySelector<HTMLTextAreaElement>('#plan-text')!.setAttribute('aria-invalid', String(!!issue))
    modal
      .querySelectorAll<HTMLButtonElement>(
        '[data-do="plan/copy"],[data-do="plan/task"],[data-do="plan/save"]',
      )
      .forEach((b) => (b.disabled = !!issue))
    const changed = draft.positive !== draft.text || draft.include !== !!draft.initialInclude
    modal.querySelector<HTMLButtonElement>('[data-do="plan/restore"]')!.disabled = !changed
    const saved = draft.saved
    const matches =
      saved &&
      saved.recipe.edit?.positive === draft.text &&
      saved.recipe.edit.negative === draft.negative &&
      saved.plan.model === t.model &&
      saved.plan.size === t.size &&
      saved.plan.client === client &&
      saved.plan.include === draft.include
    const badge = modal.querySelector<HTMLElement>('#plan-status')!
    const state = matches ? services.stateOf(saved) : 'missing'
    const status =
      state === 'stored'
        ? '已存方案'
        : state === 'temporary'
          ? '暂存在本页'
          : saved || changed
            ? '改动仅在本页'
            : draft.origin + ' · 仅在本页'
    if (badge.textContent !== status) badge.textContent = status
    badge.classList.toggle('changed', !!(saved || changed) && state !== 'stored')
  }
  function displayResult(v: Slot) {
    if (v.result)
      return { url: v.result.url, caption: '本机图片 · ' + v.result.width + ' × ' + v.result.height }
    const pair = example?.comparison ?? (v.recipe && comparisonFor(v.recipe, v.task, s.pack))
    if (pair && example)
      return {
        url: pair.photo.url,
        caption: pair.task.model.startsWith('qwen-') ? '千问成图' : '万相成图',
      }
    if (pair) return { url: pair.photo.url, caption: '配套成图 · ' + describeSize(pair.task.size) }
    return undefined
  }
  function picture(img: { url: string; caption: string }) {
    return `<img class="plan-output" src="${esc(img.url)}" alt="${esc(img.caption)}">`
  }
  function comparison() {
    const v = selectedSlot()
    const size = displayResult(v)
    const now = currentSlot()
    const live = matchingSlot(now) === -1 && !taskIssue(now.task.prompt)
    const selector = example
      ? `<div class="plan-pair-head"><strong>${esc(example.title)}</strong><small>${modelName(v.task.model)} · ${describeSize(v.task.size)}</small></div>`
      : recent.length
        ? `<label class="plan-field plan-history"><span>对照哪一条指令</span><select id="plan-previous" aria-label="对照哪一条指令">${live ? `<option value="-1" ${selected === -1 ? 'selected' : ''}>当前草稿 · ${esc(now.title)}</option>` : ''}${recent.map((slot, i) => `<option value="${i}" ${selected === i ? 'selected' : ''}>${esc(label(slot))}</option>`).join('')}</select></label>`
        : size
          ? '<p>当前选款 · 这条指令有配套成图</p>'
          : '<p>当前选款 · 导入图片后可在本页对照</p>'
    return `<div class="plan-results">
     ${selector}
     <div class="plan-pair">
       <figure>${preview(v.recipe, v.title)}<figcaption>${example ? '选款参考' : '选款 · ' + esc(v.title)}</figcaption></figure>
       <figure><button class="plan-result ${size ? '' : 'empty'}" type="button" data-do="plan/${size ? 'zoom' : 'image'}" aria-label="${size ? '放大成图' : '选择已保存的成图'}">${size ? picture(size) + icon('maximize-2') : icon('image-up', 28) + '<b>导入成图</b><small>选择、拖入或粘贴</small>'}</button>
       <figcaption>${size ? esc(size.caption) : 'PNG / JPEG / WebP · 20 MiB 内'}</figcaption></figure>
     </div>
     <details><summary>${example ? '查看本次提示词 · ' + Array.from(v.task.prompt).length + ' 字' : modelName(v.task.model) + ' · ' + describeSize(v.task.size) + ' · 查看描述'}</summary>
     <pre>${esc(taskIssue(v.task.prompt) || v.task.prompt)}</pre></details>
     <p class="plan-fine">${example ? '两张图片均来自图卡包。采用指令后可编辑文字，查看和保存图片不消耗额度。' : (v.result ? '右侧为你选择的本机图片。' : size ? '配套成图来自图卡包。' : '从智能体保存图片后，选择对应的指令再导入。') + '最近 4 条只在当前页面保留，刷新后清空。'}</p>
    </div>`
  }

  function render(next: View = view, keepPosition = false) {
    const before = keepPosition ? modal.querySelector('.plan-scroll')?.scrollTop || 0 : 0
    const focus =
      keepPosition && document.activeElement instanceof HTMLElement ? document.activeElement : null
    view = next
    const slot = selectedSlot()
    const result = view === 'zoom' ? displayResult(slot) : undefined
    const codex = client === 'codex'
    const isSetup = view === 'setup'
    const isCompare = view === 'compare'
    const content = isSetup
      ? setup(client, model, starter, envKey)
      : isCompare
        ? comparison()
        : view === 'zoom' && result
          ? picture(result)
          : composition()
    const actions = isSetup
      ? btn('plan/draft', '返回', 'arrow-left', 'plain') +
        btn(
          'plan/get-config',
          codex ? '下载技能 ZIP' : starter ? '下载首次配置' : '下载合并片段',
          'download',
          'primary',
        )
      : view === 'zoom'
        ? btn('plan/compare', '返回对照', 'arrow-left', 'plain')
        : isCompare && example
          ? btn('plan/save-example', '保存原图', 'download', 'plain') +
            btn('plan/use-example', '采用指令', 'arrow-up-right', 'primary')
          : isCompare
            ? btn('plan/draft', '回到指令', 'arrow-left', 'plain') +
              (recent[selected] ? glyph('plan/remove', '移除此条记录', 'trash-2') : '') +
              btn('plan/image', slot.result ? '更换成图' : '导入成图', 'image-up', 'primary')
            : btn('plan/compare', '对照成图', 'columns-2', 'plain') +
              (draft.recipe
                ? glyph('plan/task', '导出单张出图单 JSON', 'file-json', 'plan-task') +
                  btn('plan/save', '存为方案', 'bookmark-plus', 'plain plan-save-button')
                : btn(
                    'plan/task',
                    '下载出图单',
                    'file-json',
                    'plain plan-task',
                    'title="导出单张出图单 JSON"',
                  )) +
              btn('plan/copy', '复制指令', 'copy', 'primary')
    const head = isSetup
      ? '首次配置'
      : isCompare
        ? '对照成图'
        : view === 'zoom'
          ? slot.result
            ? '本机成图'
            : '配套成图'
          : '千问生图'
    show(
      body(
        head + ' · Token Plan',
        `<div class="plan-scroll">${content}</div><div class="dialog-foot plan-foot">${actions}</div>`,
        'plan-window plan-' + view,
      ),
    )
    if (view === 'draft') {
      // Assigning the value preserves a leading newline that HTML parsing drops.
      modal.querySelector<HTMLTextAreaElement>('#plan-text')!.value = draft.text
      refresh()
    }
    if (view === 'draft' || view === 'compare') {
      const source = view === 'draft' ? draft.recipe : slot.recipe
      if (source) enrichTiles(modal, '.plan-mat', [source], s.pack)
      const cn = services.scan()?.canvas
      const available = view === 'draft' ? !draft.recipe : slot.sourceId === scanId
      if (cn && available) {
        const thumb = document.createElement('canvas')
        const scale = Math.min(1, 510 / Math.max(cn.width, cn.height))
        thumb.width = Math.max(1, Math.round(scale * cn.width))
        thumb.height = Math.max(1, Math.round(scale * cn.height))
        thumb.getContext('2d')?.drawImage(cn, 0, 0, thumb.width, thumb.height)
        thumb.setAttribute('aria-label', '本机参考图')
        modal.querySelector('.plan-placeholder')?.replaceChildren(thumb)
      }
    }
    if (before) modal.querySelector('.plan-scroll')!.scrollTop = before
    if (focus?.id)
      modal.querySelector<HTMLElement>('#' + CSS.escape(focus.id))?.focus({ preventScroll: true })
    else if (focus?.dataset.do)
      modal
        .querySelector<HTMLElement>(`[data-do="${CSS.escape(focus.dataset.do)}"]`)
        ?.focus({ preventScroll: true })
  }
  function edit(el: HTMLTextAreaElement | HTMLSelectElement | HTMLInputElement) {
    if (!open()) return
    if (el.id === 'plan-env' && view === 'setup' && client === 'qwen') {
      const name = planKeys.find((k) => k === el.value)
      if (name) {
        envKey = name
        const preview = modal.querySelector('.plan-setup details pre')
        if (preview) preview.textContent = qwenConfig(model, starter, envKey)
      }
      return
    }
    if (el.id === 'plan-previous' && (el.value === '-1' || recent[Number(el.value)])) {
      ++serial
      selected = Number(el.value)
      diagram = false
      render('compare', true)
    }
    if (view !== 'draft') return
    if (el.id === 'plan-text') draft.text = el.value
    else if (el.id === 'plan-negative' && el instanceof HTMLInputElement) draft.include = el.checked
    else if (el.id === 'plan-model') {
      const replacement = imageRoutes.find((m) => m.id === el.value)
      if (replacement) model = replacement.id
    } else if (el.id === 'plan-quality') high = el.value === '1'
    else return
    ++serial
    refresh()
  }

  function namePlan() {
    if (view !== 'draft' || !draft.recipe) return
    const request = task()
    const issue = taskIssue(request.prompt)
    if (issue) return notice(issue)
    // Save a separate editable copy. The combined prompt is only for handoff,
    // so re-opening the plan cannot append the negative text twice.
    const { lang, text, negative, include } = draft
    const source = snapshot(draft.recipe, lang, undefined, s.locks)
    source.recipe.edit = { lang, positive: text, negative }
    if (unsafeText(source.recipe)) return notice('搭配或负面词中含有疑似密钥或控制字符，请先检查。')
    const plan: PlanSettings = { client, model, size: request.size, include }
    const suggested = draft.saved?.title ?? (draft.title + ' · 千问').slice(0, 50)
    ++serial
    const editor = modal.querySelector<HTMLElement>('.plan-draft')!
    view = 'save'
    show(
      body(
        '存为方案',
        `<form data-form="plan">
      <label>方案名称<input id="plan-title" name="name" required maxlength="50" autofocus value="${esc(suggested)}"></label>
      <p>将搭配、画面描述、负面词和出图设置另存到本浏览器的「我的方案」。不保存图片。</p>
      <div class="row gap">${btn('plan/draft', '返回编辑', '', 'plain')}<button class="primary flex1" type="submit">${icon('bookmark-plus')}保存到我的方案</button></div>
    </form>`,
        'plan-window plan-naming',
      ),
    )
    const naming = modal.querySelector<HTMLElement>('.plan-naming')!
    const form = naming.querySelector<HTMLFormElement>('form')!
    const field = form.querySelector<HTMLInputElement>('#plan-title')!
    const submit = form.querySelector<HTMLButtonElement>('button[type="submit"]')!
    field.select()
    form.addEventListener('submit', async (e) => {
      e.preventDefault()
      e.stopPropagation()
      if (submit.disabled || !form.isConnected) return
      const title = field.value.trim()
      if (!title) return notice('请输入方案名称')
      if (sensitiveText(title)) return notice('名称中含有疑似密钥或控制字符，请换一个名称。')
      submit.disabled = field.disabled = true
      try {
        const entry = readSaved({ format: 'framecue/1', items: [{ ...source, title, plan }] })[0]
        if ((await services.savePlan(entry)) && form.isConnected) {
          draft.saved = { ...entry, plan }
          // Keep the storage notice (including temporary-only warnings) in
          // the modal's top layer and preserve the editor's scroll position.
          naming.replaceWith(editor)
          view = 'draft'
          refresh()
          editor
            .querySelector<HTMLButtonElement>('[data-do="plan/save"]')!
            .focus({ preventScroll: true })
        }
      } catch (err) {
        if (form.isConnected) notice(err instanceof Error ? err.message : '未能保存方案，请重试。')
      } finally {
        submit.disabled = field.disabled = false
      }
    })
  }
  function recall(item: Saved, show = true) {
    ++serial
    example = undefined
    diagram = false
    selected = -1
    const { plan } = item
    client = plan?.client ?? 'qwen'
    model = plan?.model ?? imageRoutes[0].id
    high = plan?.size === pixels(item.recipe.ratio, true)
    draft = initial({ ...s, recipe: item.recipe, lang: savedLanguage(item, s.lang) }, undefined)
    if (!plan) return
    draft.include = draft.initialInclude = plan.include
    draft.saved = { ...item, plan }
    if (show) render('draft')
  }

  async function accept(file: File) {
    if (!open()) return
    if (example) return notice('先点「采用指令」，再导入自己的成图。')
    if (view !== 'compare' && view !== 'draft') return notice('请先回到「对照成图」。')
    // A paste on the draft belongs to that draft. Replacing an earlier photo
    // is only meaningful when viewing that particular comparison.
    const now = currentSlot()
    const editing = view === 'draft'
    const choice = editing ? now : selectedSlot()
    const issue = taskIssue(choice.task.prompt)
    if (issue) return notice(issue)
    const id = ++serial
    const context = modal.querySelector('.plan-window')
    const stale = () => id !== serial || !open() || modal.querySelector('.plan-window') !== context
    try {
      const result = await readResultImage(file)
      if (stale()) {
        URL.revokeObjectURL(result.url)
        return
      }
      // While decoding, copying can move the slot to the start of the list.
      const destination = editing ? matchingSlot(now, true) : recent.indexOf(choice)
      const value = recent[destination] || choice
      if (value.result) URL.revokeObjectURL(value.result.url)
      value.result = result
      if (destination < 0) pin(value)
      else selected = destination
      render('compare')
      if (result.width + '*' + result.height !== value.task.size)
        notice('图片尺寸与指令不同，已按原图显示。')
    } catch (e) {
      if (!stale()) notice(e instanceof Error ? e.message : '打开成图失败。')
    }
  }
  function showExample(chosen: Example | undefined) {
    if (!chosen?.comparison) return
    example = chosen
    diagram = false
    render('compare')
  }
  async function act(action: string) {
    if (action === 'example') return showExample(identifyExample(s.recipe, s.pack))
    if (action === 'open') {
      example = undefined
      const sc = services.scan()
      const next = initial(s, sc)
      const adopted = draft?.adoptedFrom
      const same = adopted
        ? !sc && adopted.lang === s.lang && JSON.stringify(adopted.recipe) === JSON.stringify(s.recipe)
        : draft &&
          draft.title === next.title &&
          draft.origin === next.origin &&
          draft.lang === next.lang &&
          draft.positive === next.positive &&
          draft.negative === next.negative &&
          draft.ratio === next.ratio &&
          JSON.stringify(draft.recipe) === JSON.stringify(next.recipe)
      if (!same || sensitiveText(draft.text)) draft = next
      diagram = false
      render('draft')
      return
    }
    if (!open()) return
    if (example?.comparison) {
      if (action === 'save-example') {
        const a = document.createElement('a')
        a.href = example.comparison.photo.url
        a.download = 'FrameCue-' + example.comparison.task.model + example.comparison.extension
        document.body.append(a)
        a.click()
        a.remove()
        return
      }
      if (action === 'use-example') {
        const { recipe, comparison } = example
        draft = initial({ ...s, recipe, lang: recipe.edit!.lang }, undefined)
        draft.text = draft.positive = comparison.task.prompt
        draft.adoptedFrom = { recipe: structuredClone(s.recipe), lang: s.lang }
        model = comparison.task.model
        high = pixels(recipe.ratio, true) === comparison.task.size
        diagram = false
        example = undefined
        return render('draft')
      }
      if (!['diagram', 'zoom', 'compare'].includes(action)) return
    }
    if (action === 'qwen' || action === 'codex') {
      client = action
      return render('draft', true)
    }
    if (action === 'diagram') {
      diagram = !diagram
      return render(view, true)
    }
    if (action === 'compare' && view === 'draft') {
      const now = currentSlot()
      const issue = taskIssue(now.task.prompt)
      if (issue && !recent.length) return notice(issue)
      selected = issue ? 0 : matchingSlot(now)
    }
    if (action === 'draft' || action === 'zoom' || action === 'setup' || action === 'compare')
      return render(action)
    if (action === 'starter' || action === 'merge') {
      starter = action === 'starter'
      return render('setup', true)
    }
    if (action === 'get-config') {
      if (client === 'codex') downloadSkill()
      else
        saveData(
          qwenConfig(model, starter, envKey),
          'application/json',
          starter ? 'FrameCue-Qwen-settings.json' : 'FrameCue-Qwen-merge.json',
        )
      return
    }
    if (action === 'save') return namePlan()
    if (action === 'restore') {
      draft.text = draft.positive
      draft.include = !!draft.initialInclude
      return render('draft', true)
    }
    if (action === 'image') {
      const current = modal.querySelector('.plan-window')
      return choose(accepts, (file) => {
        if (current === modal.querySelector('.plan-window')) void accept(file)
      })
    }
    if (action === 'remove' && recent[selected]) {
      ++serial
      const removed = recent.splice(selected, 1)[0]
      if (removed?.result) URL.revokeObjectURL(removed.result.url)
      selected = taskIssue(task().prompt) ? 0 : matchingSlot(currentSlot())
      if (!recent.length && taskIssue(task().prompt)) return render('draft')
      return render('compare')
    }
    if (action === 'copy' || action === 'task') {
      const request = task()
      const issue = taskIssue(request.prompt)
      if (issue) return notice(issue)
      remember()
      if (action === 'task') {
        saveData(serializeTask(request) + '\n', 'application/json', 'FrameCue-image-task.json')
        notice('已导出 model、size 和 prompt，不含密钥和照片。')
      } else {
        const message = instruction(client, request)
        const payload = modal.querySelector('#plan-payload')
        const current = () => !!payload?.isConnected && payload.textContent === message
        await copy(
          message,
          '已复制，去 ' + (client === 'qwen' ? 'Qwen Code' : 'Codex') + ' 对话中粘贴。',
          current,
        )
      }
    }
  }
  return { act, open, edit, accept, clearSource, showExample, recall, refresh }
}
