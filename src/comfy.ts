import { safe as esc, svgIcon as icon, saveData } from './assets.ts'
import { paintIcons } from './icons.ts'
import { clipTokens } from './clip.ts'
import { targetDraft, formatDraft } from './targets.ts'
import { readRecipe, titleFor, type Recipe } from './engine.ts'
import { ratios } from './catalog.ts'
import { unsafeText } from './plan-options.ts'
import type { Pack } from './packs.ts'
import { type PoseDocument, renderSkeleton } from './skeleton.ts'
import { type Guide, guideImages } from './shot-guide.ts'
import {
  checkShot,
  kitModels,
  lcmPreset,
  previewPoseModel,
  presetSize,
  shotSettings,
  type ShotSettings,
  type ComfyModels,
} from '../tools/comfy-flow.mjs'
import {
  ComfyQueue,
  explain,
  finished,
  getComfyInfo,
  phaseLabel,
  type ComfyInfo,
  type Job,
  type Request,
} from './comfy-queue.ts'
import { panel, pick, button } from './comfy-panel.ts'
import { type Loaded, downloadWorkflow, loadWorkflow } from './comfy-package.ts'
import { PaintMask, encode, fit, pixels } from './comfy-editor.ts'

export type ComfyOptions = {
  recipe: Recipe
  pack?: Pack
  guide?: Guide
  positive?: string
  negative?: string
  title?: string
  preview?: HTMLCanvasElement
  pose?: PoseDocument
  depth?: HTMLCanvasElement
  restore?: (recipe: Recipe) => void
  compare?: (image: Blob, recipe: Recipe) => void
}
type View = 'composition' | 'guide-preview' | 'original' | 'result'
type Quality = 'lcm' | 'sd15' | 'draft' | 'normal' | 'detail' | 'custom'
type Control = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
type Pic = HTMLCanvasElement
const modelFields = ['checkpoint', 'vae', 'lora', 'control', 'upscale'] as const
const queue = new ComfyQueue()
// Keep one unsent draft in memory. Never restore a reference image into a
// different recipe, or serialize an unfinished brush stroke to browser storage.
type LastDraft = {
  key: string
  shot: ShotSettings
  seed: string
  count: string
  quality: Quality
  pro: boolean
  source?: Pic
  custom?: Pic
  mask: PaintMask
  alpha: boolean
}
let lastDraft: LastDraft | undefined
function draftKey(o: ComfyOptions) {
  return JSON.stringify([o.recipe, o.positive, o.negative, o.pose || o.guide?.doc])
}
const elapsed = (job: Job) => {
  if (!job.started) return ''
  const seconds = Math.max(0, Math.floor(((job.end || Date.now()) - job.started) / 1000))
  return (seconds >= 60 ? Math.floor(seconds / 60) + ' 分 ' : '') + (seconds % 60) + ' 秒'
}
const sizeText = (s: ShotSettings) => s.width + ' × ' + s.height
const storageKey = 'framecue-comfy-preferences-1'
const modeNames = { text: '文生图', image: '图生图', inpaint: '局部重绘' }
function ratioOf(opts: ComfyOptions) {
  if (opts.pose) return opts.pose.canvas_width / opts.pose.canvas_height
  if (opts.guide) return opts.guide.w / opts.guide.h
  const [w, h] = ratios[opts.recipe.ratio].split(':').map(Number)
  return w / h
}
function sizeValid(s: ShotSettings) {
  return (
    Number.isInteger(s.width) &&
    Number.isInteger(s.height) &&
    s.width >= 256 &&
    s.height >= 256 &&
    s.width <= 1536 &&
    s.height <= 1536 &&
    s.width * s.height <= 1024 * 1024
  )
}
function getProfiles(opts: ComfyOptions) {
  const p =
    opts.recipe.edit?.lang === 'sd'
      ? opts.recipe.edit
      : formatDraft(opts.recipe, 'sd15', targetDraft(opts.recipe, 'sd15', false))
  const [width, height] = presetSize(ratioOf(opts), 'normal')
  return shotSettings({
    width,
    height,
    positive: opts.positive ?? p.positive,
    negative: opts.negative ?? p.negative,
  })
}
class Studio {
  dialog = document.createElement('dialog')
  mask = new PaintMask()
  args: ComfyOptions
  shot: ShotSettings
  baseline: ShotSettings
  info?: ComfyInfo
  view: View = 'composition'
  preview?: Pic
  pose?: Pic
  depth?: Pic
  source?: Pic
  alpha = false
  custom?: Pic
  sourceRevision = 0
  viewRevision = 0
  refreshId = 0
  current?: Job
  urls = new Map<Job, string>()
  processing = false
  fromHistory = false
  changed = () => this.refreshQueue()
  autoProfile = true
  timer?: number
  passage = ''
  constructor(options: ComfyOptions) {
    this.args = { ...options, recipe: structuredClone(options.recipe) }
    this.shot = getProfiles(this.args)
    this.baseline = structuredClone(this.shot)
    const dialog = this.dialog
    dialog.className = 'fcg'
    dialog.setAttribute('aria-label', 'ComfyUI 本地生图')
    dialog.innerHTML = panel()
    dialog.onclose = () => this.end()
    dialog.onclick = (e) => {
      e.stopPropagation()
      const key = (e.target as HTMLElement).closest<HTMLElement>('[data-fcg]')?.dataset.fcg
      if (key) void this.act(key).catch((err) => this.message(explain(err), true))
    }
    dialog.onkeydown = (e) => {
      e.stopPropagation()
      if (
        this.view === 'original' &&
        this.shot.mode === 'inpaint' &&
        (e.ctrlKey || e.metaKey) &&
        !e.shiftKey &&
        e.key.toLowerCase() === 'z' &&
        !(e.target as HTMLElement).matches('textarea,input,select')
      ) {
        e.preventDefault()
        this.mask.undo()
        this.switchView('original')
        this.metrics()
      }
    }
    dialog.oninput = (e) => {
      e.stopPropagation()
      this.change(e.target as Control)
    }
    dialog.onchange = (e) => {
      e.stopPropagation()
      const input = e.target as HTMLInputElement
      if (input.type === 'file') {
        const file = input.files?.[0]
        input.value = ''
        if (file) void this.file(file, input.name).catch((err) => this.message(explain(err), true))
      }
    }
    dialog.onpaste = (e) => {
      e.stopPropagation()
      const file = Array.from(e.clipboardData?.files || []).find((f) => f.type.startsWith('image/'))
      if (file) {
        e.preventDefault()
        void this.file(file, 'photo').catch((err) => this.message(explain(err), true))
      }
    }
    dialog.ondragover = (e) => {
      e.preventDefault()
      e.stopPropagation()
    }
    dialog.ondrop = (e) => {
      e.preventDefault()
      e.stopPropagation()
      const file = e.dataTransfer?.files[0]
      if (file)
        void this.file(file, /\.(json|zip)$/i.test(file.name) ? 'workflow' : 'photo').catch((err) =>
          this.message(explain(err), true),
        )
    }
  }
  section(k: string) {
    return this.dialog.querySelector<HTMLElement>(`[data-section="${k}"]`)!
  }
  field(k: string) {
    return this.dialog.querySelector<Control>(`[name="${k}"]`)!
  }
  input(k: string) {
    return this.field(k) as HTMLInputElement
  }
  action(k: string) {
    return this.dialog.querySelector<HTMLButtonElement>(`[data-fcg="${k}"]`)!
  }
  message(txt: string, error = false) {
    const message = this.section('message')
    message.textContent = txt
    message.dataset.error = error ? 'yes' : 'no'
    message.parentElement!.scrollTop = 0
  }
  show() {
    document.body.append(this.dialog)
    this.dialog.showModal()
    queue.changed = this.changed
    try {
      const prefs = JSON.parse(localStorage.getItem(storageKey) || '{}')
      if (typeof prefs.checkpoint === 'string' && prefs.checkpoint.length < 360)
        this.shot.checkpoint = prefs.checkpoint
      for (const key of ['remember', 'release'])
        if (typeof prefs[key] === 'boolean') this.input(key).checked = prefs[key]
    } catch {}
    if (this.input('remember').checked && lastDraft?.key === draftKey(this.args)) {
      const draft = lastDraft
      this.shot = draft.shot
      this.autoProfile = !draft.shot.checkpoint
      this.source = draft.source
      this.custom = draft.custom
      this.mask = draft.mask
      this.alpha = draft.alpha
      this.input('brush').value = String(draft.mask.brush)
      this.field('count').value = draft.count
      this.view =
        this.shot.mode !== 'text' ? 'original' : this.shot.control ? 'guide-preview' : 'composition'
      this.expert(draft.pro)
      this.fill(draft.quality, !!draft.seed)
      this.field('seed').value = draft.seed
      this.message('已恢复本页上次编辑的参数。请核对文字和启用的输入图。')
    } else this.fill('normal', false)
    lastDraft = undefined
    this.refreshQueue()
    void queue.load()
    if (queue.active) {
      this.current = queue.active
      this.view = 'result'
      this.refreshQueue()
    }
    this.timer = window.setInterval(() => {
      if (this.view === 'result' && this.current && !finished(this.current)) this.caption(this.current)
    }, 1000)
    void this.loadPreview()
    void this.connect()
  }
  end() {
    window.clearInterval(this.timer)
    this.revoke(true)
    if (queue.changed === this.changed) {
      queue.changed = () => {}
      if (
        !this.fromHistory &&
        this.input('remember').checked &&
        !unsafeText(this.shot) &&
        !unsafeText(this.args.recipe)
      ) {
        lastDraft = {
          key: draftKey(this.args),
          shot: structuredClone(this.shot),
          seed: this.field('seed').value,
          count: this.field('count').value,
          quality: this.field('quality').value as Quality,
          pro: !this.section('pro').hidden,
          source: this.source,
          custom: this.custom,
          mask: this.mask,
          alpha: this.alpha,
        }
      }
    }
    this.refreshId++
    this.sourceRevision++
    this.viewRevision++
    this.dialog.remove()
  }
  revoke(all = false) {
    this.urls.forEach((url, job) => {
      if (all || !queue.jobs.includes(job)) {
        URL.revokeObjectURL(url)
        this.urls.delete(job)
      }
    })
  }
  resetPrompt() {
    this.shot.positive = this.baseline.positive
    this.shot.negative = this.baseline.negative
    this.field('positive').value = this.shot.positive
    this.field('negative').value = this.shot.negative
    this.metrics()
  }
  async loadPreview() {
    const token = ++this.viewRevision
    const opts = this.args
    const provided = opts.pose ? renderSkeleton(opts.pose) : undefined
    this.pose = provided
    this.preview = opts.preview
    this.depth = opts.depth
    this.passage = ''
    this.paint()
    if (this.pose && this.preview && this.depth) return
    try {
      const g = await guideImages(opts.recipe, opts.pack, 960, opts.guide)
      if (this.viewRevision !== token) return
      this.pose ??= g.pose
      this.preview ??= g.composition
      this.depth ??= g.matte
    } catch (e) {
      if (this.viewRevision !== token) return
      this.passage = explain(e)
    }
    if (this.view !== 'original') this.paint()
  }
  remember() {
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({
          checkpoint: this.shot.checkpoint,
          remember: this.input('remember').checked,
          release: this.input('release').checked,
        }),
      )
    } catch {}
  }
  async connect() {
    const request = ++this.refreshId
    this.action('connect').disabled = true
    this.action('generate').disabled = true
    const status = this.section('status'),
      gpu = this.section('gpu'),
      native = this.section('native') as HTMLAnchorElement
    status.textContent = '正在检测'
    status.dataset.ready = 'no'
    this.info = undefined
    this.section('setup').hidden = true
    gpu.hidden = native.hidden = true
    try {
      const info = await getComfyInfo()
      if (request !== this.refreshId) return
      this.info = info
      status.textContent = 'ComfyUI ' + info.version
      status.dataset.ready = 'yes'
      native.hidden = false
      native.href = 'http://127.0.0.1:' + info.port + '/'
      const gb = (bytes: number) => (bytes / 2 ** 30).toFixed(1) + ' GB'
      const ram =
        info.deviceType === 'cuda' && info.total
          ? ' · 显存可用 ' + gb(info.free) + ' / ' + gb(info.total)
          : ''
      gpu.hidden = false
      gpu.textContent =
        (info.device.split(' : ')[0] || '本机') +
        ram +
        (info.deviceType === 'cpu' ? ' · 当前使用 CPU，耗时较长。' : '')
      if (!info.models.checkpoint.length) {
        this.section('setup').hidden = false
        this.section('connection').textContent = '引擎已连接，还没有检测到基础模型。'
      } else if (this.autoProfile || !this.shot.checkpoint) {
        const installed = info.models.checkpoint
        const kit = kitModels(info.models)
        if (!installed.includes(this.shot.checkpoint))
          this.shot.checkpoint =
            kit?.checkpoint || installed.find((k) => /sd[-_ ]?xl|xl[-_ ]?base/i.test(k)) || installed[0]
        this.bestQuality()
      }
    } catch (e) {
      if (request !== this.refreshId) return
      this.section('setup').hidden = false
      this.section('connection').textContent = explain(e)
      status.textContent = '引擎未连接'
    } finally {
      if (request === this.refreshId) {
        this.action('connect').disabled = false
        this.models()
        this.metrics()
      }
    }
  }
  bestQuality() {
    const models = this.info?.models
    if (!models) return
    const kit = kitModels(models)
    const selected = this.shot.checkpoint
    if (
      kit &&
      selected !== kit.checkpoint &&
      this.shot.control &&
      this.shot.control === previewPoseModel(models, kit.checkpoint)
    ) {
      this.shot.control = ''
      this.message('已关闭上一套 SD 1.5 的动作控制。可在控制面板选择与新模型匹配的 ControlNet。')
    }
    if (kit && selected === kit.checkpoint) {
      this.shot.vae = kit.vae
      if (!kit.vae) this.message('此基础模型需要独立 VAE。请在专业模式下选择可用的 SD 1.5 VAE。', true)
      this.quality(kit.vae && kit.lora ? 'lcm' : 'sd15')
    } else {
      if (kit && this.shot.vae === kit.vae) this.shot.vae = ''
      this.quality(/sd[-_ ]?1[._]?5|v1[._-]5/i.test(selected) ? 'sd15' : 'normal')
    }
  }
  models() {
    for (const key of modelFields) {
      const target = this.dialog.querySelector<HTMLElement>(`[data-model="${key}"]`)!
      const selected = this.shot[key]
      const list = this.info?.models[key]
      if (!list?.length) {
        target.innerHTML = `<input name="${key}" maxlength="360" placeholder="${list ? '本机未检测到模型' : key === 'checkpoint' ? '请输入模型文件名' : '可选模型文件名'}" value="${esc(selected)}" autocomplete="off">`
      } else {
        const choices = key === 'checkpoint' ? '' : pick('', key === 'vae' ? '跟随基础模型' : '不启用')
        const missing = selected && !list.includes(selected) ? pick(selected, '缺失 · ' + selected) : ''
        target.innerHTML = `<select name="${key}">${choices + missing + list.map((k) => pick(k)).join('')}</select>`
        this.field(key).value = selected
      }
      this.field(key).title = selected
    }
  }
  fill(quality: Quality, seed = true) {
    this.models()
    for (const [key, value] of Object.entries(this.shot)) {
      if (key === 'mode' || modelFields.includes(key as keyof ComfyModels)) continue
      if (typeof value === 'boolean') this.input(key).checked = value
      else this.field(key).value = key === 'seed' && !seed ? '' : String(value)
    }
    this.field('quality').value = quality
    this.section('control-box').toggleAttribute('open', !!this.shot.control)
    this.metrics()
    this.paint()
  }
  metrics() {
    const s = this.shot,
      count = Number(this.field('count').value)
    const kit = this.info && kitModels(this.info.models)
    this.dialog.querySelector<HTMLOptionElement>('option[value="lcm"]')!.hidden = !(
      kit?.vae &&
      kit.lora &&
      kit.checkpoint === s.checkpoint
    )
    const follow = this.action('follow')
    const active = !!this.preview && s.mode === 'image' && this.source === this.preview
    const supported = !!this.info && !!previewPoseModel(this.info.models, s.checkpoint)
    follow.setAttribute('aria-pressed', String(active))
    this.section('follow-tip').textContent = active
      ? s.control && s.guide === 'pose'
        ? '底图与动作骨架已就绪'
        : '构图已用作底图'
      : (this.source && this.source !== this.preview) || this.mask.hasPaint
        ? '先移除自选原图或清空笔触'
        : '保留背景和色块' + (supported ? '，同时启用动作骨架' : '')
    this.section('fidelity').hidden = !active
    this.action('keep-shape').setAttribute('aria-pressed', String(s.denoise === 0.56))
    this.action('more-change').setAttribute('aria-pressed', String(s.denoise === 0.72))
    this.section('source').hidden = s.mode === 'text'
    this.section('brush').hidden = s.mode !== 'inpaint'
    this.action('clear-source').hidden = !this.source
    this.section('image-help').textContent =
      s.mode === 'inpaint'
        ? '在原图上涂抹要重绘的部位。按目标尺寸居中裁切，改变比例会清除新笔触。'
        : '原图按输出比例居中裁切。重绘强度越高，变化越大。'
    this.action('undo-brush').disabled = !this.mask.hasPaint
    this.action('reset-brush').disabled = !this.mask.hasPaint
    this.section('denoise').textContent = s.denoise.toFixed(2)
    this.section('lora-weight').hidden = !s.lora
    this.section('upscale-note').hidden = !s.upscale
    this.section('control-config').hidden = !s.control
    this.action('guide').hidden = s.guide !== 'file'
    this.section('ctl-status').textContent = s.control
      ? { pose: 'OpenPose', depth: '深度图', file: '导入引导图' }[s.guide]
      : '未启用'
    this.section('summary').textContent =
      (sizeValid(s) ? sizeText(s) : '请检查尺寸') +
      ' · ' +
      s.steps +
      ' 步 · CFG ' +
      s.cfg +
      (s.tiled ? ' · 分块 VAE' : '') +
      (s.upscale ? ' · 2× 放大' : '') +
      (this.field('seed').value ? ' · 固定种子' : '')
    const quality = this.field('quality').value
    const sd15 = s.checkpoint === kit?.checkpoint || /sd[-_ ]?1[._]?5|v1[._-]5/i.test(s.checkpoint)
    const xl = /sd[-_ ]?xl|xl[-_ ]?base/i.test(s.checkpoint)
    const mismatch =
      (sd15 && ['draft', 'normal', 'detail'].includes(quality)) || (xl && quality === 'sd15')
    this.section('profile-info').hidden = !mismatch
    this.section('profile-info').textContent = mismatch
      ? '预设只调整尺寸与采样参数。请核对基础模型版本，或切换到匹配的画质选项。'
      : ''
    this.section('clip-size').textContent = 'CLIP ≈ ' + clipTokens(s.positive)
    this.section('negative-size').textContent = s.negative ? String(s.negative.length) + ' 字' : '未填写'
    for (const key of ['text', 'image', 'inpaint'])
      this.action(key).setAttribute('aria-pressed', String(s.mode === key))
    const go = this.action('generate')
    go.disabled = this.processing || this.action('connect').disabled
    const connected = (this.info?.models.checkpoint.length || 0) > 0
    const label = !connected
      ? '导出工作流'
      : queue.active || queue.paused
        ? '加入队列' + (count > 1 ? ' · ' + count + ' 张' : '')
        : '生成 ' + count + ' 张'
    if (go.textContent?.trim() !== label) {
      go.innerHTML = icon(!connected ? 'file-json' : 'sparkles', 16) + label
      paintIcons()
    }
    this.section('warning').textContent = queue.warning
  }
  change(el: Control) {
    const k = el.name,
      s = this.shot
    if (
      [
        'quality',
        'checkpoint',
        'vae',
        'lora',
        'loraWeight',
        'width',
        'height',
        'steps',
        'cfg',
        'sampler',
        'scheduler',
        'tiled',
      ].includes(k)
    )
      this.autoProfile = false
    if (k === 'quality') {
      if (el.value === 'custom') this.expert(true)
      else this.quality(el.value as Quality)
    }
    if (k === 'brush') this.mask.brush = Number(el.value)
    if (k === 'release' || k === 'remember') this.remember()
    if (Object.hasOwn(s, k)) {
      const field = k as keyof ShotSettings
      const old = s[field]
      const value =
        typeof old === 'boolean'
          ? this.input(k).checked
          : typeof old === 'number'
            ? Number(el.value)
            : el.value
      Object.assign(s, { [k]: value })
      if (['steps', 'sampler', 'scheduler', 'width', 'height', 'cfg'].includes(k))
        this.field('quality').value = 'custom'
      if (k === 'width' || k === 'height') {
        if (sizeValid(s) && this.mask.setAspect(s.width / s.height))
          this.message('画幅比例已改变，请重新标注需要重绘的部位。')
        this.paint()
      }
      if (k === 'control' || k === 'guide') this.switchView(s.control ? 'guide-preview' : 'composition')
      if (k === 'checkpoint' && el instanceof HTMLSelectElement) {
        this.bestQuality()
        this.remember()
      } else if (['lora', 'loraWeight', 'vae'].includes(k) && this.field('quality').value === 'lcm') {
        this.field('quality').value = 'custom'
      }
    }
    this.metrics()
  }
  quality(name: Quality) {
    if (name === 'custom') return
    if (name === 'lcm') {
      const preset = this.info && lcmPreset(this.info.models, ratioOf(this.args))
      if (!preset) return
      Object.assign(this.shot, preset)
      if (this.mask.setAspect(this.shot.width / this.shot.height))
        this.message('画幅比例已改变，请重新标注需要重绘的部位。')
      this.fill('lcm', !!this.field('seed').value)
      return
    }
    const kit = this.info && kitModels(this.info.models)
    if (kit && this.shot.lora && this.shot.lora === kit.lora) {
      this.shot.lora = ''
      this.shot.loraWeight = 0.75
    }
    const [width, height] = presetSize(ratioOf(this.args), name)
    const steps = { sd15: 20, draft: 12, normal: 24, detail: 32 }[name]
    const cfg = name === 'sd15' ? 7 : 6
    if (this.mask.setAspect(width / height)) this.message('画幅比例已改变，请重新标注需要重绘的部位。')
    Object.assign(this.shot, {
      width,
      height,
      steps,
      cfg,
      sampler: 'dpmpp_2m',
      scheduler: 'karras',
      tiled: true,
    })
    this.fill(name, !!this.field('seed').value)
  }
  expert(yes: boolean) {
    this.section('pro').hidden = !yes
    this.action('basic').setAttribute('aria-pressed', String(!yes))
    this.action('pro').setAttribute('aria-pressed', String(yes))
  }
  currentGuide() {
    return this.shot.guide === 'pose'
      ? this.pose
      : this.shot.guide === 'depth'
        ? this.depth
        : this.custom
  }
  switchView(view: View) {
    this.view = view
    this.paint()
  }
  drawSource() {
    if (!this.source || !sizeValid(this.shot)) return
    const source = fit(this.source, this.shot)
    this.mask.setAspect(this.shot.width / this.shot.height)
    if (this.shot.mode === 'inpaint') return this.mask.bind(source, () => this.metrics())
    return source
  }

  imageUrl(job: Job) {
    if (!job.image) return ''
    let url = this.urls.get(job)
    if (!url) {
      url = URL.createObjectURL(job.image)
      this.urls.set(job, url)
    }
    return url
  }
  caption(job: Job) {
    this.section('caption').textContent = [
      modeNames[job.shot.mode],
      sizeText(job.shot) + (job.shot.upscale ? ' → 2×' : ''),
      '种子 ' + job.shot.seed,
      phaseLabel[job.phase],
      elapsed(job),
      job.note,
    ]
      .filter(Boolean)
      .join(' · ')
  }
  paint() {
    const view = this.section('view'),
      caption = this.section('caption'),
      actions = this.section('actions')
    if (!this.current && this.view === 'result') this.view = 'composition'
    if (this.shot.mode === 'text' && this.view === 'original') this.view = 'composition'
    this.action('original').hidden = this.shot.mode === 'text'
    this.action('result').hidden = !this.current
    for (const k of ['composition', 'guide-preview', 'original', 'result'])
      this.action(k).setAttribute('aria-pressed', String(k === this.view))
    const item = this.view === 'result' ? this.current : undefined
    const title = this.section('title')
    title.title = title.textContent = item?.title || this.args.title || titleFor(this.args.recipe)
    view.replaceChildren()
    actions.replaceChildren()
    const empty = (text: string, extra = '', glyph = 'box') => {
      view.innerHTML = `<div class="fcg-empty">${icon(glyph, 30)}<p>${esc(text)}</p>${extra}</div>`
    }
    if (item) {
      this.caption(item)
      if (item.image) {
        view.innerHTML = `<img src="${this.imageUrl(item)}" class="fcg-image" role="button" tabindex="0" data-fcg="zoom" alt="放大查看生成结果">`
        view.querySelector('img')!.onkeydown = (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            this.zoom(item)
          }
        }
      } else {
        const action = finished(item)
          ? button('retry', '载入参数', 'refresh-ccw')
          : item.phase === 'receiving'
            ? ''
            : button(
                'cancel',
                '取消这项',
                'x',
                queue.cancelInFlight || item.phase === 'sending' ? 'disabled' : '',
              )
        empty(
          phaseLabel[item.phase] + (item.phase === 'waiting' && queue.paused ? ' · 已暂停后续任务' : ''),
          (item.phase === 'running' && item.progress
            ? `<label class="fcg-progress">采样 ${item.progress.current} / ${item.progress.total} 步<progress max="${item.progress.total}" value="${item.progress.current}"></progress></label>`
            : '') + action,
          item.phase === 'failed' ? 'triangle-alert' : 'aperture',
        )
      }
      const controls = []
      if (item.image) {
        controls.push(
          button('download', '保存图', 'download'),
          button('again', '复用', 'refresh-ccw'),
          button('retouch', '局部改', 'pencil-line'),
        )
        if (this.args.compare) controls.push(button('compare', '对照', 'columns-2'))
      }
      if (finished(item)) {
        if (item.phase === 'failed' && item.note?.includes('显存不足'))
          controls.push(button('recover', '降低配置', 'layers-3'))
        controls.push(button('recipe', '配方', 'file-down'))
        if (this.args.restore) controls.push(button('restore', '回工作台', 'arrow-left'))
        controls.push(
          button('forget', '', 'trash-2', 'title="从浏览器移除" aria-label="从浏览器移除这条记录"'),
        )
      }
      actions.innerHTML = controls.join('')
    } else if (this.view === 'original') {
      if (!this.source)
        empty('拖入原图，或从当前构图开始', button('source', '选择原图', 'image-up'), 'image-up')
      else {
        const canvas = this.drawSource()
        if (canvas) view.append(canvas)
        else empty('请先检查输出尺寸。')
      }
      caption.textContent =
        this.shot.mode === 'inpaint'
          ? '在原图上涂橙色标记。成图会保留标记外的裁切原图。'
          : '按输出尺寸居中裁切，仅将这部分交给本机引擎。'
    } else if (this.view === 'guide-preview') {
      const source = this.currentGuide()
      if (source && sizeValid(this.shot)) view.append(fit(source, this.shot))
      else if (this.shot.guide === 'file')
        empty('请选择已处理好的 ControlNet 引导图。', button('guide', '导入引导图', 'upload'))
      else empty(this.passage || '正在准备引导图…')
      caption.textContent = this.shot.control
        ? '将使用此图约束画面。请确保控制模型与引导图类型一致。'
        : '当前未启用引导。在「动作与深度控制」中选择匹配的 ControlNet。'
      actions.innerHTML =
        button('pose', '骨架', 'person-standing') +
        button('depth', '深度', 'layers-3') +
        button('guide', '导入', 'upload') +
        (source ? button('save-guide', '下载', 'download') : '')
    } else {
      if (this.preview) view.append(sizeValid(this.shot) ? fit(this.preview, this.shot) : this.preview)
      else empty(this.passage || '正在准备构图…')
      caption.textContent =
        this.shot.mode === 'text' && !this.shot.control
          ? '构图示意 · 当前只发送文字。启用 ControlNet 可约束动作或深度。'
          : '构图示意 · 生成时仅发送已选原图或引导图。'
    }
    paintIcons()
  }
  refreshQueue() {
    this.revoke()
    if (this.current && !queue.jobs.includes(this.current)) this.current = undefined
    this.current ??= queue.active || queue.jobs[0]
    const jobs = this.section('jobs')
    const count = queue.pending().length
    this.section('queue-title').textContent =
      '队列与历史' +
      (count ? ' · ' + count + ' 项进行中' : '') +
      (queue.paused ? ' · 已暂停后续任务' : '')
    this.action('pause').hidden = !count && !queue.paused
    this.action('pause').textContent = queue.paused ? '继续队列' : '暂停后续'
    const list = queue.jobs
      .map((job, i) => {
        const text = job.image
          ? `<img src="${this.imageUrl(job)}" alt="">`
          : `<span>${phaseLabel[job.phase]}</span><small>${job.shot.seed}</small>`
        const desc = esc(
          '第 ' +
            (i + 1) +
            ' 项，' +
            job.title +
            '，' +
            phaseLabel[job.phase] +
            '，种子 ' +
            job.shot.seed,
        )
        return `<button type="button" data-fcg="job-${i}" aria-pressed="${job === this.current && this.view === 'result'}" aria-label="${desc}" title="${desc}">${text}</button>`
      })
      .join('')
    if (jobs.innerHTML !== list || !list) {
      const left = jobs.scrollLeft
      const key = jobs.contains(document.activeElement)
        ? (document.activeElement as HTMLElement).dataset.fcg
        : null
      jobs.innerHTML = list || '<p>生成的照片会出现在这里。点选照片可复用种子与参数。</p>'
      jobs.scrollLeft = left
      if (key) this.action(key)?.focus({ preventScroll: true })
    }
    this.metrics()
    this.action('result').hidden = !this.current
    if (this.view === 'result') this.paint()
  }
  zoom(job: Job) {
    const full = document.createElement('dialog')
    full.className = 'fcg-full'
    full.setAttribute('aria-label', '放大查看')
    full.innerHTML = `<img src="${this.imageUrl(job)}" alt="完整成图">${button('close-zoom', '', 'x', 'aria-label="退出放大"')}`
    full.onclick = (e) => {
      e.stopPropagation()
      full.close()
    }
    full.onclose = () => full.remove()
    this.dialog.append(full)
    full.showModal()
    paintIcons()
  }
  async file(file: File, field: string) {
    if (field === 'workflow') {
      const loaded = await loadWorkflow(file)
      await this.apply(loaded)
      this.message(
        loaded.recipe
          ? '配方已载入本地生图。请核对模型和参考图片。'
          : '已提取参数，未执行外部工作流。请核对模型，按需重新选择原图和引导图。',
      )
      return
    }
    const token = ++this.sourceRevision
    const canvas = await pixels(file)
    if (this.sourceRevision !== token) return
    if (field === 'photo') {
      this.source = canvas
      this.alpha = false
      this.mask.clear()
      if (this.shot.mode === 'text') this.shot.mode = 'image'
      this.switchView('original')
    } else {
      this.custom = canvas
      this.field('guide').value = this.shot.guide = 'file'
      this.switchView('guide-preview')
      this.section('control-box').setAttribute('open', '')
    }
    this.metrics()
    this.message('本机预览已更新。点击生成后才会传给本机引擎。')
  }
  async apply(input: Loaded, retouch = false) {
    const token = ++this.sourceRevision
    const mode = input.shot.mode
    const [source, guide] = await Promise.all([
      input.source ? pixels(input.source, mode === 'inpaint' && !retouch) : undefined,
      input.guide ? pixels(input.guide) : undefined,
    ])
    if (token !== this.sourceRevision) return
    this.mask.clear()
    this.source = source
    this.custom = guide
    this.fromHistory = true
    this.autoProfile = false
    this.shot = checkShot(structuredClone(input.shot))
    this.alpha = !!source && mode === 'inpaint' && !retouch
    if (guide) this.shot.guide = 'file'
    if (input.recipe) {
      // Preserve the original camera when returning to the same in-memory
      // selection. The exact guides in a saved generation take precedence.
      this.args = {
        recipe: structuredClone(input.recipe),
        title: input.title,
        pack: this.args.pack,
        compare: this.args.compare,
        restore: this.args.restore,
      }
      this.baseline = structuredClone(this.shot)
      this.preview = undefined
      this.pose = undefined
      this.depth = undefined
    }
    if (retouch) {
      this.shot.mode = 'inpaint'
      this.shot.denoise = 0.85
    }
    this.expert(true)
    this.view =
      this.shot.mode === 'text' ? (this.shot.control ? 'guide-preview' : 'composition') : 'original'
    this.field('count').value = '1'
    this.fill('custom')
    this.dialog.querySelector('.fcg-pane')!.scrollTop = 0
    if (input.recipe) void this.loadPreview()
  }
  lower() {
    this.shot.lora = this.shot.control = this.shot.upscale = ''
    this.quality('sd15')
    this.message('已切到轻量尺寸和分块解码，关闭额外模型。请核对基础模型后生成。')
  }
  async snapshot(real: boolean) {
    const shot = structuredClone(this.shot),
      args = this.args
    const seed = this.field('seed').value.trim()
    if (seed && !/^\d+$/.test(seed)) throw Error('种子需为非负整数，留空可随机。')
    shot.seed = seed ? Number(seed) : crypto.getRandomValues(new Uint32Array(1))[0]
    checkShot(shot, real ? this.info?.models : undefined)
    if (real && !shot.vae && this.info && kitModels(this.info.models)?.checkpoint === shot.checkpoint)
      throw Error('此基础模型不含 VAE。请在专业模式下选择 SD 1.5 VAE。')
    if (unsafeText(args.recipe) || unsafeText(args.title))
      throw Error('搭配中疑似包含凭据或控制字符，请先清理。')
    const body: Request = {
      shot,
      recipe: structuredClone(args.recipe),
      title: args.title || titleFor(args.recipe),
      remember: this.input('remember').checked,
      release: this.input('release').checked,
    }
    let source: Pic | undefined, guide: Pic | undefined
    if (shot.mode !== 'text') {
      if (!this.source) throw Error('请先选择原图。')
      source = fit(this.source, shot)
      if (shot.mode === 'inpaint') {
        if (!this.mask.hasPaint && !this.alpha) throw Error('请在原图上涂抹要重绘的部位。')
        this.mask.apply(source)
      }
    }
    if (shot.control) {
      const image = this.currentGuide()
      if (!image) throw Error('请先准备引导图。')
      guide = fit(image, shot)
    }
    if (source) body.source = await encode(source)
    if (guide) body.guide = await encode(guide)
    return body
  }
  async submit(send: boolean) {
    if (this.processing) return
    const count = Number(this.field('count').value)
    const real = send && !!this.info?.models.checkpoint.length
    this.processing = true
    this.metrics()
    try {
      const request = await this.snapshot(real)
      if (!this.dialog.open) return
      if (!real) {
        await downloadWorkflow(request)
        this.message('已导出单张工作流。请使用兼容的本机模型运行。')
        return
      }
      if (!Number.isSafeInteger(request.shot.seed + count - 1))
        throw Error('批量生成会使种子超出范围，请减小起始值。')
      this.remember()
      this.current = queue.add(request, count)
      this.view = 'result'
      this.refreshQueue()
      this.message(
        queue.paused
          ? '已加入暂停中的队列。点击「继续队列」开始。'
          : '关掉此面板后仍可继续生成。请保持网页和本机引擎运行。',
      )
    } finally {
      this.processing = false
      this.metrics()
    }
  }
  async act(key: string) {
    if (key.startsWith('job-')) {
      this.current = queue.jobs[Number(key.slice(4))]
      this.view = 'result'
      this.refreshQueue()
      return
    }
    const job = this.current
    switch (key) {
      case 'close':
        this.dialog.close()
        return
      case 'connect':
        return this.connect()
      case 'basic':
      case 'pro':
        this.expert(key === 'pro')
        if (key === 'pro') this.section('pro').scrollIntoView({ block: 'start' })
        return
      case 'source':
        this.field('photo').click()
        return
      case 'keep-shape':
      case 'more-change': {
        if (this.shot.mode !== 'image' || this.source !== this.preview) return
        this.shot.denoise = key === 'keep-shape' ? 0.56 : 0.72
        this.field('denoise').value = String(this.shot.denoise)
        this.metrics()
        return
      }
      case 'follow': {
        if (!this.preview) throw Error(this.passage || '构图准备中，请稍等。')
        if ((this.source && this.source !== this.preview) || this.mask.hasPaint)
          throw Error('已保留你的原图与笔触。请在图生图中先移除原图，再切换为跟随构图。')
        if (this.shot.mode === 'image' && this.source === this.preview) {
          this.switchView('original')
          this.message('已用预览作为底图。重绘强度越低，越接近预览，请按需要调整。')
          return
        }
        const control =
          this.info && this.pose && previewPoseModel(this.info.models, this.shot.checkpoint)
        this.sourceRevision++
        this.source = this.preview
        this.alpha = false
        this.shot.mode = 'image'
        const p = this.args.recipe.parts
        // For our 6-step preset, a stronger source signal helps retain
        // small handheld objects. A close-up may have no hands in frame.
        this.shot.denoise =
          p.prop && p.frame !== 3 && this.shot.sampler === 'lcm' && !!control ? 0.56 : 0.72
        const enable = !!control && !this.shot.control
        if (enable)
          Object.assign(this.shot, { control, guide: 'pose', strength: 0.75, controlEnd: 0.85 })
        this.switchView('original')
        this.fill(this.field('quality').value as Quality, !!this.field('seed').value)
        this.message(
          (enable ? '已使用预览底图和配套动作骨架。' : '已使用预览底图，保留当前控制设置。') +
            '重绘强度 ' +
            this.shot.denoise.toFixed(2) +
            '，确认原图后点生成。',
        )
        return
      }
      case 'from-preview':
        if (!this.preview) throw Error('请等待构图加载。')
        this.sourceRevision++
        this.source = this.preview
        this.mask.clear()
        this.alpha = false
        this.switchView('original')
        this.metrics()
        return
      case 'clear-source':
        this.sourceRevision++
        this.source = undefined
        this.alpha = false
        this.mask.clear()
        this.switchView('original')
        this.metrics()
        return
      case 'guide':
        this.field('guide-file').click()
        return
      case 'import':
        this.field('workflow').click()
        return
      case 'restore-text':
        this.resetPrompt()
        return
      case 'generate':
        return this.submit(true)
      case 'export':
        return this.submit(false)
      case 'text':
      case 'image':
      case 'inpaint':
        this.shot.mode = key
        if (key === 'inpaint' && this.shot.denoise < 0.75) {
          this.shot.denoise = 0.85
          this.field('denoise').value = '0.85'
        }
        this.switchView(key === 'text' ? 'composition' : 'original')
        this.metrics()
        return
      case 'undo-brush':
        this.mask.undo()
        this.switchView('original')
        this.metrics()
        return
      case 'reset-brush':
        this.mask.clear()
        this.switchView('original')
        this.metrics()
        return
      case 'view-guide':
        this.switchView('guide-preview')
        return
      case 'pose':
      case 'depth':
        this.field('guide').value = this.shot.guide = key
        this.metrics()
        this.switchView('guide-preview')
        return
      case 'save-guide': {
        const ref = this.currentGuide()
        if (ref && sizeValid(this.shot))
          saveData(
            await encode(fit(ref, this.shot)),
            'image/png',
            'FrameCue-' + this.shot.guide + '.png',
          )
        else throw Error('请先检查输出尺寸。')
        return
      }
      case 'original':
      case 'result':
      case 'guide-preview':
      case 'composition':
        this.switchView(key)
        this.refreshQueue()
        return
      case 'lower':
        this.lower()
        return
      case 'pause':
        queue.togglePause()
        return
    }
    if (!job) return
    switch (key) {
      case 'cancel':
        return queue.cancel(job)
      case 'forget':
        return queue.forget(job)
      case 'zoom':
        if (job.image) this.zoom(job)
        return
      case 'download':
        if (job.image) saveData(job.image, 'image/png', 'FrameCue-' + job.shot.seed + '.png')
        return
      case 'again':
      case 'retry':
      case 'recover':
        await this.apply(job)
        if (key === 'recover') this.lower()
        else this.message('已恢复本次参数、原图和实际使用的引导图。固定种子可用于对照。')
        return
      case 'retouch':
        if (job.image) {
          await this.apply({ ...job, source: job.image }, true)
          this.message('请直接在图片上涂抹要重绘的区域。')
        }
        return
      case 'recipe':
        return downloadWorkflow(job, true)
      case 'restore':
        if (this.args.restore) {
          const recipe = readRecipe(job.recipe)
          this.dialog.close()
          this.args.restore(recipe)
        }
        return
      case 'compare':
        if (job.image && this.args.compare) {
          this.dialog.close()
          this.args.compare(job.image, structuredClone(job.recipe))
        }
    }
  }
}

export function openComfy(options: ComfyOptions) {
  if (document.querySelector('dialog.fcg[open]')) return
  new Studio(options).show()
}
