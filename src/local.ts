import {
  shotSettings,
  checkShot,
  lcmPreset,
  presetSize,
  workflow,
  kitModels,
  previewPoseModel,
  type ComfyModels,
  type ShotSettings,
} from '../tools/comfy-flow.mjs'
import { hasComparablePose } from './pose-check.ts'
import { resultSource, type LocalResult } from './local-result.ts'
export type { LocalResult } from './local-result.ts'
import { measureRun, performanceReport, runSummary } from './run-metrics.ts'
import { bindComparison, compareInput, checkPanel } from './pose-check-view.ts'
import { safe, saveData, standalone } from './assets.ts'
import { decodeBytes } from './decode-bytes.ts'
import { zipSync, strToU8 } from 'fflate'
import { compose, type Frame } from './stage.ts'
import { canvasFor, guideImages } from './shot-guide.ts'
import { detailInput, extendPrompt } from './brief.ts'
import { $, dialog, select, btn, panel, toast } from './ui.ts'
import { type Language } from './engine.ts'
import { actionDraft } from './action-draft.ts'
import { localDraft } from './generation-draft.ts'
import {
  bindPoseGuide,
  possiblePoseModel,
  fitGuide,
  guidePanel,
  guideSource,
  guideTags,
  type PoseGuide,
  type GalleryTransfer,
} from './local-pose.ts'
import { ratios } from './catalog.ts'

export const loopback =
  !standalone &&
  location.protocol === 'http:' &&
  ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
const localHint = '请在 Windows 电脑上用本机启动器打开工作台。当前网页可以复制提示词、下载方案和控制图。'
async function call<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
  if (!loopback) throw Error(localHint)
  const result = await fetch('/api/' + path, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json', 'X-FrameCue': 'writer', 'X-FrameCue-Comfy': '1' },
    body: JSON.stringify(body),
  })
  if (!result.ok)
    throw Error(
      (await result.json().catch(() => null))?.error || '本机服务未连接，请检查本地模型和启动器。',
    )
  if (path.endsWith('output')) return (await result.blob()) as T
  return result.json()
}
function resized(canvas: HTMLCanvasElement, w: number, h: number) {
  const { ctx, c } = canvasFor(w, h)
  ctx.drawImage(canvas, 0, 0, w, h)
  return c
}
export async function polish(lang: Language, draft?: ReturnType<Frame['text']>) {
  const caption = !draft
  const photo = $<HTMLCanvasElement>('#ref canvas')
  const area = $<HTMLTextAreaElement>(caption ? '#observed' : '#positive')
  let pixels: string | undefined
  if (caption) {
    const k = Math.min(1, 960 / Math.max(photo.width, photo.height))
    pixels = resized(photo, Math.round(photo.width * k), Math.round(photo.height * k)).toDataURL(
      'image/jpeg',
      0.88,
    )
  }
  const button = $<HTMLButtonElement>(caption ? '[data-act="caption"]' : '[data-act="writer"]')
  button.disabled = true
  const note = $<HTMLTextAreaElement>('#extra')?.value
  const original = area.value
  const focus = $<HTMLSelectElement>('[data-key=enhance]')?.value
  const { keys, base, style } = detailInput(original, focus, draft)
  const person = $<HTMLSelectElement>('[data-key=person]')?.value
  const abort = new AbortController()
  const onClose = () => abort.abort()
  dialog().addEventListener('close', onClose, { once: true })
  const title = button.innerHTML
  try {
    button.textContent = '处理中…'
    const { fields } = await call<{ fields: Record<string, string> }>(
      'writer/run',
      {
        lang: caption ? 'zh' : lang,
        keys,
        action: caption ? 'caption' : 'detail',
        base: caption ? '' : base,
        request: note,
        style: caption ? '' : style,
        pixels,
      },
      abort.signal,
    )
    if (!area.isConnected) return
    if (
      area.value !== original ||
      note !== $<HTMLTextAreaElement>('#extra')?.value ||
      focus !== $<HTMLSelectElement>('[data-key=enhance]')?.value ||
      person !== $<HTMLSelectElement>('[data-key=person]')?.value
    )
      throw Error('编辑内容或选择已更改，已保留你的改动。')
    const text = caption
      ? keys
          .map((k) => fields[k])
          .filter(Boolean)
          .join('\n\n')
      : extendPrompt(original, fields, lang)
    if (text === original) throw Error('没有找到新的细节，原稿已保留。可指定一项再试。')
    if (!text) throw Error('没有返回描述，请稍后重试')
    if (text.length > area.maxLength) throw Error('模型返回的内容过长，请缩短后重试。')
    area.value = text
    if (!caption) area.scrollTop = area.scrollHeight
    toast(caption ? '已识别参考图，请核对后应用' : '已补充细节，确认后再保存')
  } catch (e) {
    if (!abort.signal.aborted) throw e
  } finally {
    button.disabled = false
    button.innerHTML = title
    dialog().removeEventListener('close', onClose)
  }
}
const value = (name: string) => $<HTMLInputElement>('#modal [data-key="' + name + '"]').value
const options = (ids: string[], off = true) =>
  Object.fromEntries([...(off ? [['', '关闭']] : []), ...ids.map((id) => [id, id])])
const numberField = (key: string, label: string, n: number, minimum = 0, maximum?: number) =>
  '<label>' +
  label +
  '<input type="number" min="' +
  minimum +
  '"' +
  (maximum == null ? '' : ' max="' + maximum + '"') +
  ' step="any" data-key="' +
  key +
  '" value="' +
  n +
  '"></label>'
const title = '本地生图 · ComfyUI'
function offerMetrics(scope: object, parent: HTMLElement) {
  const { runs } = performanceReport(scope)
  if (!runs.length) return
  const button =
    parent.querySelector<HTMLButtonElement>('[data-perf]') ?? document.createElement('button')
  button.type = 'button'
  button.className = 'plain'
  button.dataset.perf = 'true'
  button.title = '仅保留此窗口最近 50 次任务的时间、尺寸、步数和控制方式。关闭页面即清空。'
  button.textContent = '导出用时记录（' + runs.length + '）'
  button.onclick = () =>
    saveData(JSON.stringify(performanceReport(scope), null, 2), 'application/json', 'FrameCue-perf.json')
  if (!button.isConnected) parent.append(' ', button)
}
type Job = { token: string }
type UseResult = (result: LocalResult) => void
type Trial = { shot: ShotSettings; ref?: PoseGuide; source: ReturnType<typeof resultSource> }
const active = new WeakMap<
  object,
  {
    input: string
    label: string
    job: Promise<Job>
    map?: PoseGuide['map']
    source: Trial['source']
    settings: Pick<ShotSettings, 'width' | 'height' | 'steps' | 'seed'>
    clock: ReturnType<typeof measureRun>
  }
>()
export async function localPanel(
  f: Frame,
  lang: Language,
  scope: object,
  gallery?: GalleryTransfer,
  onResult?: UseResult,
) {
  if (gallery && !gallery.current()) return
  if (gallery && !loopback) throw Error('请使用本机启动器，或先导出姿态包。')
  if (gallery && active.has(scope)) throw Error('本机已有生成任务，请先查看本地生图进度。')
  if (active.has(scope)) return submit(scope, f, onResult)
  if (!loopback)
    return panel(
      title,
      '<p>' +
        localHint +
        '</p><p>启动本机版后可选择检查点和姿势控制模型，单张输出按 8 GB 显存配置。</p>',
      btn('export', '导出生成素材', 'Download', 'primary'),
    )
  if (!gallery) panel(title, '<p id="localStatus">正在读取本机模型…</p>')
  const start = gallery ? $('#modal section') : $('#localStatus')
  let opened = false
  try {
    const { models, device } = await call<{ models: ComfyModels; device: string }>('comfy/config', {})
    if (!start.isConnected || !dialog().open || (gallery && !gallery.current())) return
    if (!models?.checkpoint?.length) throw Error('在 ComfyUI 的 checkpoints 文件夹中没有找到模型。')
    if (gallery && !models.control?.some(possiblePoseModel))
      throw Error('请先在 ComfyUI 的 controlnet 文件夹安装匹配的 OpenPose 模型。')
    // Output must not inherit viewport height or device pixel ratio from the
    // interactive preview. Use this same frame for the guide and its score.
    f = compose(f.work, f.pack, 1024)
    const [a, b] = ratios[f.work.recipe.ratio].split(':').map(Number)
    const aspect = f.work.orbit ? f.work.orbit.width / f.work.orbit.height : a / b
    const kit = kitModels(models)
    const fast = lcmPreset(models, aspect)
    const [width, height] = presetSize(aspect, 'sd15')
    const base = shotSettings({
      width,
      height,
      checkpoint: models.checkpoint[0],
      ...(kit?.vae ? kit : {}),
      ...fast,
      seed: crypto.getRandomValues(new Uint32Array(1))[0],
    })
    const control = previewPoseModel(models, base.checkpoint)
    const text = localDraft(f, lang)
    const action = gallery ? undefined : actionDraft(f, lang)
    const qualities = ['sd15', 'draft', 'normal', 'detail'] as const
    const sizes = (ratio: number) => qualities.map((k) => presetSize(ratio, k).join(' × '))
    opened = true
    panel(
      title,
      '<div id="config" class="controls"><div class="comfy-settings"><p class="caption">' +
        safe(device) +
        ' · 单张低显存预设</p>' +
        select('checkpoint', '基础模型', options(models.checkpoint, false), base.checkpoint) +
        '<small id="samplerNote" role="status"></small>' +
        select(
          'quality',
          '分辨率',
          Object.fromEntries(qualities.map((k, i) => [k, sizes(aspect)[i]])),
          'sd15',
        ) +
        select(
          'source',
          '生成方式',
          { image: '沿用 3D 构图和配色', text: '文生图' },
          fast ? 'image' : 'text',
        ) +
        select('control', '姿势控制', options(models.control), control) +
        select('guide', '控制图', { pose: '骨架图', depth: '深度图' }, 'pose') +
        '<small>骨架图配 OpenPose 模型，深度图配 Depth 模型。工作流包会包含所需的输入图。</small>' +
        '<details><summary>采样与权重</summary>' +
        select('vae', 'VAE', options(models.vae), base.vae) +
        select('lora', 'LoRA', options(models.lora), base.lora) +
        numberField('steps', '步数', base.steps) +
        numberField('cfg', '引导系数', base.cfg) +
        numberField('seed', '种子', base.seed) +
        numberField('denoise', '重绘强度', base.denoise, 0.01, 1) +
        '<div class="control-tuning">' +
        numberField('strength', '控制强度', base.strength, 0.01, 2) +
        numberField('controlEnd', '停止控制的进度', base.controlEnd, 0.05, 1) +
        '<small>控制强度为 0.01 到 2。进度为 0.05 到 1，设为 1 时全程生效。一次只改一项，观察手、衣料和支点。</small></div>' +
        '</details></div><div class="comfy-text">' +
        guidePanel +
        '<p class="caption" id="textOrigin">' +
        (action
          ? '<span class="draft-switch" role="group" aria-label="切换正面提示词"><button type="button" class="quiet" data-draft="full" aria-pressed="true">完整标签</button><button type="button" class="quiet" data-draft="action" aria-pressed="false">动作短稿</button></span>'
          : '') +
        '<span id="draftNote" role="status">' +
        safe(text.notice) +
        '</span>' +
        '生成与导出均使用下方文字。</p>' +
        '<label>正面提示词<textarea id="pos" rows="4">' +
        safe(text.positive) +
        '</textarea></label><label>负面提示词<textarea id="neg" rows="2">' +
        safe(text.negative) +
        '</textarea></label></div></div>',
      (gallery
        ? gallery.template
          ? '<button class="plain" id="guideBack">返回模板</button>'
          : '<button class="plain" id="guideBack" title="返回写真并保留进入本机生图前的稿件">返回写真</button>'
        : '') +
        '<button class="secondary" id="flow" title="在 ComfyUI 中载入工作流，ZIP 内的输入图放入 input 目录">导出工作流</button><button class="primary" id="create">开始生成</button>',
      'wide',
    )
    if (action) {
      const pos = $<HTMLTextAreaElement>('#pos')
      const drafts = { full: text.positive, action }
      let selected: keyof typeof drafts = 'full'
      const switches = document.querySelectorAll<HTMLButtonElement>('#textOrigin [data-draft]')
      switches.forEach(
        (button) =>
          (button.onclick = () => {
            const next = button.dataset.draft as keyof typeof drafts
            if (next === selected) return
            drafts[selected] = pos.value
            pos.value = drafts[next]
            pos.scrollTop = 0
            selected = next
            switches.forEach((b) => b.setAttribute('aria-pressed', String(b === button)))
            $('#draftNote').textContent =
              next === 'full'
                ? text.notice
                : '精简外貌与环境，优先保留动作、支点和服装。两稿分别保留本次修改。'
          }),
      )
    }
    offerMetrics(scope, $('#config .comfy-settings .caption'))
    const field = (key: string) =>
      $<HTMLInputElement | HTMLSelectElement>('#config [data-key=' + key + ']')
    const defaults = shotSettings()
    const accelerated = () =>
      !!fast && value('checkpoint') === base.checkpoint && value('lora') === base.lora && !!value('vae')
    let previous = accelerated()
    const updateSampler = () => {
      const lcm = accelerated()
      if (previous !== lcm) {
        // Move only the preset values. A user can still tune either sampler.
        for (const key of ['steps', 'cfg'] as const) {
          const input = field(key)
          if (Number(input.value) === (previous ? base : defaults)[key])
            input.value = String((lcm ? base : defaults)[key])
        }
        previous = lcm
      }
      $('#samplerNote').textContent =
        !value('vae') && kit?.checkpoint === value('checkpoint')
          ? '此模型需要外置 VAE。请在「采样与权重」选择配套 VAE，或更换基础模型。'
          : lcm
            ? '已启用配套 LCM 快速采样。'
            : '使用常规采样。请在「采样与权重」核对步数、引导系数和模型搭配。'
    }
    field('checkpoint').addEventListener('change', () => {
      for (const k of ['lora', 'vae', 'control'] as const)
        field(k).value =
          value('checkpoint') === base.checkpoint ? (k === 'control' ? control : base[k]) : ''
      updateSampler()
    })
    for (const key of ['lora', 'vae']) field(key).addEventListener('change', updateSampler)
    updateSampler()
    const sourceGuide = bindPoseGuide(
      $('#config'),
      aspect,
      sizes,
      () => previewPoseModel(models, value('checkpoint')),
      async (base, signal) => {
        const keys = ['person', 'wardrobe', 'pose', 'scene', 'camera']
        const { fields } = await call<{ fields: Record<string, string> }>(
          'writer/run',
          {
            action: 'translate',
            lang: 'sd',
            keys,
            base: guideSource(base),
            request: '保留人物自身的左右和画面方向。只翻译稿件已有的要点，服装、动作和支点优先。',
          },
          signal,
        )
        return guideTags(fields, base)
      },
      f.pack,
      gallery,
    )
    const pick = () => {
      const { ref, promptEdited } = sourceGuide()
      const [width, height] = presetSize(
        ref ? ref.map.canvas_width / ref.map.canvas_height : aspect,
        value('quality') as 'sd15',
      )
      const sampling = accelerated() ? base : defaults
      const shot = {
        ...sampling,
        width,
        height,
        tiled: sampling.tiled || Math.max(width, height) > 768,
        checkpoint: value('checkpoint'),
        control: value('control'),
        mode: value('source'),
        guide: value('guide'),
        vae: value('vae'),
        lora: value('lora'),
        positive: $<HTMLTextAreaElement>('#pos').value,
        negative: $<HTMLTextAreaElement>('#neg').value,
      }
      for (const key of ['steps', 'cfg', 'seed', 'denoise'])
        Object.assign(shot, { [key]: Number(value(key)) })
      if (shot.control) {
        shot.strength = Number(value('strength'))
        shot.controlEnd = Number(value('controlEnd'))
        if (!Number.isFinite(shot.strength) || shot.strength < 0.01 || shot.strength > 2)
          throw Error('控制强度应在 0.01 至 2 之间。')
        if (!Number.isFinite(shot.controlEnd) || shot.controlEnd < 0.05 || shot.controlEnd > 1)
          throw Error('停止控制的进度应在 0.05 至 1 之间。')
      }
      if (control && shot.control === control && shot.guide === 'depth')
        throw Error('配套 OpenPose 需要骨架图。请改选骨架图或对应的深度控制模型。')
      return { shot: checkShot(shot, models), ref, promptEdited }
    }
    const flow = $<HTMLButtonElement>('#flow')
    flow.onclick = async () => {
      try {
        flow.disabled = true
        const { shot, ref } = pick()
        const data = await payload(f, shot, ref)
        if (!flow.isConnected) return
        const graph = JSON.stringify(workflow(shot), null, 2)
        if (!data.guide && !data.source) return saveData(graph, 'application/json', 'FrameCue-flow.json')
        const files: Record<string, Uint8Array> = { 'workflow.json': strToU8(graph) }
        if (ref) files['ATTRIBUTION.txt'] = strToU8(ref.credit + '\n')
        for (const name of ['source', 'guide'] as const)
          if (data[name]) {
            files['input/framecue-' + name + '.png'] = decodeBytes(data[name])
          }
        saveData(new Blob([zipSync(files, { level: 0 })]), 'application/zip', 'FrameCue-flow.zip')
        toast('将 input 内的图片放入 ComfyUI 的 input 目录，再载入工作流。', 4800)
      } catch (e) {
        toast(e)
      } finally {
        flow.disabled = false
      }
    }
    $('#create').onclick = () => {
      try {
        const { shot, ref, promptEdited } = pick()
        const source = resultSource(f.work, ref, gallery, promptEdited)
        void submit(scope, f, onResult, { shot, ref, source })
      } catch (e) {
        toast(e)
      }
    }
  } catch (error) {
    if (gallery) {
      // A delayed response must never bring back a page the user already left.
      if (!dialog().open || (!opened && (!start.isConnected || !gallery.current()))) return
      if (opened) gallery.back()
      const message = error instanceof Error ? error.message : '本机服务未连接。'
      throw Error(message + ' 可先导出姿态包，连接后再试。')
    }
    if (start.isConnected && dialog().open)
      panel(
        title,
        '<p>' + safe(error instanceof Error ? error.message : '无法连接本机 ComfyUI') + '</p>',
        btn('export', '导出控制图', 'Download', 'secondary') +
          btn('local', '重试', 'RefreshCw', 'primary'),
      )
  }
}
async function payload(f: Frame, shot: ShotSettings, ref?: PoseGuide) {
  if (ref) {
    if (shot.mode !== 'text' || shot.guide !== 'pose' || !shot.control)
      throw Error('请使用文生图和 OpenPose 姿势控制。')
    const pixels = fitGuide(ref.map, shot.width, shot.height)
    return { shot, source: '', guide: pixels.toDataURL('image/png').split(',')[1] }
  }
  const render =
    shot.control || shot.mode === 'image'
      ? await guideImages(f.work.recipe, f.pack, 1024, f.guide())
      : undefined
  const png = (c: HTMLCanvasElement) =>
    resized(c, shot.width, shot.height).toDataURL('image/png').split(',')[1]
  return {
    shot,
    source: shot.mode === 'image' ? png(render!.composition) : '',
    guide: shot.control ? png(shot.guide === 'pose' ? render!.pose : render!.matte) : '',
  }
}
// Keep the actual form while the user is comparing one run. Reconstructing
// from the workbench would lose seed, edited prompt and a photo-only guide.
// Closing the dialog explicitly releases the form, including local previews.
function rememberForm(scope: object) {
  const modal = dialog()
  const cls = modal.className
  const page = [...modal.childNodes]
  const section = modal.querySelector('section')!
  const top = section.scrollTop
  const discard = () => {
    page.length = 0
  }
  modal.addEventListener('close', discard, { once: true })
  return (anchor: Element, release?: () => void) => {
    if (!page.length || !anchor.isConnected || !modal.open || modal.querySelector('#reviseLocal')) return
    const edit = document.createElement('button')
    edit.type = 'button'
    edit.id = 'reviseLocal'
    edit.className = 'secondary'
    edit.textContent = '返回调整'
    edit.onclick = () => {
      if (!page.length || !edit.isConnected) return
      release?.()
      modal.removeEventListener('close', discard)
      modal.className = cls
      modal.replaceChildren(...page)
      offerMetrics(scope, $('#config .comfy-settings .caption'))
      discard()
      section.scrollTop = top
      modal.querySelector<HTMLTextAreaElement>('#pos')?.focus({ preventScroll: true })
    }
    anchor.before(edit)
  }
}
async function submit(scope: object, f: Frame, onResult?: UseResult, trial?: Trial) {
  const revise = trial ? rememberForm(scope) : undefined
  panel(
    title,
    '<p id="progress">正在准备输入图…</p><p class="caption">留在此窗口可返回调整。提交后关闭窗口，任务仍会继续。再次打开本机生图可查看进度与成图。</p>',
    '<button id="stop" class="secondary">取消任务</button>',
  )
  const status = $('#progress'),
    stop = $<HTMLButtonElement>('#stop')
  let queued = active.get(scope)
  if (!trial) queued?.clock.resume()
  let token: Job | undefined
  let finished = false
  let cancelled = false
  const end = () => {
    queued?.clock.pause()
    cancelled = true
  }
  dialog().addEventListener('close', end, { once: true })
  try {
    stop.disabled = true
    if (trial) {
      const { shot, ref, source } = trial
      const body = await payload(f, shot, ref)
      if (!status.isConnected || cancelled) return
      status.textContent = '正在提交本机队列…'
      const map = ref?.map ?? (shot.control && shot.guide === 'pose' ? f.guide().doc : undefined)
      queued = {
        input: body.source || body.guide,
        label: body.source ? '3D 构图' : shot.guide === 'pose' ? '骨架图' : '深度图',
        clock: measureRun(scope, shot),
        job: call<Job>('comfy/run', body),
        map: hasComparablePose(map) ? map : undefined,
        source,
        settings: { width: shot.width, height: shot.height, steps: shot.steps, seed: shot.seed },
      }
      active.set(scope, queued)
    }
    if (!queued) return
    token = await queued.job
    if (cancelled || !status.isConnected) return
    stop.disabled = false
    stop.onclick = async () => {
      stop.disabled = true
      try {
        const res = await call<{ cancelled: boolean }>('comfy/cancel', token)
        if (cancelled || !status.isConnected) return
        if (res.cancelled) {
          queued?.clock.finish('cancelled')
          revise?.(stop)
          status.textContent = '任务已取消'
          offerMetrics(scope, status)
          if (active.get(scope) === queued) active.delete(scope)
          cancelled = true
          stop.hidden = true
          void call('comfy/release', token).catch(() => {})
        } else {
          status.textContent = '请在 ComfyUI 中确认队列状态'
          stop.disabled = false
        }
      } catch (e) {
        stop.disabled = false
        toast(e)
      }
    }
    while (!cancelled && status.isConnected) {
      const state = await call<{ phase: string; error?: string; ahead?: number; progress?: number }>(
        'comfy/track',
        token,
      )
      if (cancelled || !status.isConnected) return
      queued.clock.observe(state.phase)
      finished = ['failed', 'cancelled'].includes(state.phase)
      if (state.phase === 'done') break
      if (state.phase === 'failed') throw Error(state.error)
      if (state.phase === 'cancelled') {
        revise?.(stop)
        queued.clock.finish('cancelled')
        status.textContent = '已取消'
        offerMetrics(scope, status)
        return
      }
      status.textContent =
        state.phase === 'pending' ? '等待中，前面还有 ' + (state.ahead ?? 0) + ' 项' : '正在生成…'
      await new Promise((ok) => setTimeout(ok, 1400))
    }
    if (cancelled || !status.isConnected) return
    const blob = await call<Blob>('comfy/output', token)
    if (cancelled || !status.isConnected) return
    finished = true
    const run = queued.clock.finish('done')
    const url = URL.createObjectURL(blob)
    const release = () => {
      URL.revokeObjectURL(url)
      dialog().removeEventListener('close', release)
    }
    dialog().addEventListener('close', release, { once: true })
    const { source, settings, map } = queued
    const kind = source.origin === 'portrait' ? 'photo' : source.origin
    const label = {
      studio: '工作台试拍',
      photo: '写真动作参考',
      import: '导入姿态包',
      template: '模板试拍 ' + (source.templateId ?? ''),
    }[kind]
    const received = new Date()
    panel(
      '生成结果',
      '<div class="result-stage"><img class="result" src="' +
        url +
        '" alt="本机生成结果">' +
        (map ? '<canvas hidden aria-label="姿态关节偏移对照图"></canvas>' : '') +
        '</div>' +
        checkPanel(!!map) +
        '<p class="caption" id="resultSource">' +
        safe(label) +
        (source.promptEdited ? ' · 本次稿件已改' : '') +
        ' · 收到于 <time datetime="' +
        received.toISOString() +
        '">' +
        safe(received.toLocaleString()) +
        '</time> · ' +
        settings.width +
        ' × ' +
        settings.height +
        ' · ' +
        settings.steps +
        ' 步 · 种子 ' +
        settings.seed +
        '</p><p class="caption" id="runTime">' +
        runSummary(run) +
        '</p>',
      '<a class="primary" href="' +
        url +
        '" download="FrameCue-result.png">保存图片</a>' +
        (onResult
          ? '<button type="button" class="secondary" id="useResult" disabled>在工作台查看</button>'
          : ''),
      'wide',
    )
    offerMetrics(scope, $('#runTime'))
    if (queued.input) compareInput($('#modal section'), queued.input, queued.label)
    bindComparison($('#modal section'), map, kind, blob)
    revise?.($('#modal footer a[download]'), release)
    if (onResult) {
      const img = $<HTMLImageElement>('#modal .result')
      const use = $<HTMLButtonElement>('#useResult')
      const current = () => img.isConnected && dialog().open
      void img
        .decode()
        .then(() => {
          if (current() && img.naturalWidth && img.naturalHeight) use.disabled = false
        })
        .catch(() => {
          if (current()) toast('无法解码本次成图，请返回调整或下载后检查。')
        })
      use.onclick = () => {
        if (!current() || use.disabled) return
        use.disabled = true
        dialog().close()
        onResult({
          ...source,
          blob,
          createdAt: received.getTime(),
          width: img.naturalWidth,
          height: img.naturalHeight,
        })
      }
    }
  } catch (e) {
    if (finished || !token) queued?.clock.finish('failed')
    if (status.isConnected) {
      status.textContent = e instanceof Error ? e.message : '生成失败'
      if (!finished && token) {
        stop.textContent = '停止跟踪'
        stop.disabled = false
        stop.onclick = () => {
          active.delete(scope)
          dialog().close()
        }
        return
      }
      offerMetrics(scope, status)
      if (revise) revise(stop)
      else stop.insertAdjacentHTML('afterend', btn('local', '返回本地生图', 'RefreshCw', 'secondary'))
    }
  } finally {
    if ((finished || !token) && active.get(scope) === queued) active.delete(scope)
    if (finished && token) void call('comfy/release', token).catch(() => {})
    stop.hidden = stop.textContent !== '停止跟踪'
    dialog().removeEventListener('close', end)
  }
}
