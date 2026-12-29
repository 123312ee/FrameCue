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
import { safe, saveData } from './assets.ts'
import { zipSync, strToU8 } from 'fflate'
import { type Frame } from './stage.ts'
import { canvasFor, guideImages } from './shot-guide.ts'
import { detailInput, extendPrompt } from './brief.ts'
import { $, dialog, select, btn, panel, toast } from './ui.ts'
import { type Language } from './engine.ts'
import { localTags } from './direction.ts'
import { ratios } from './catalog.ts'

const loopback =
  location.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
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
const numberField = (key: string, label: string, n: number) =>
  '<label>' +
  label +
  '<input type="number" min="0" step="any" data-key="' +
  key +
  '" value="' +
  n +
  '"></label>'
const title = '本地生图 · ComfyUI'
type Job = { token: string }
const active = new WeakMap<object, Promise<Job>>()
export async function localPanel(f: Frame, lang: Language, scope: object) {
  if (active.has(scope)) return submit(scope, f)
  if (!loopback)
    return panel(
      title,
      '<p>' +
        localHint +
        '</p><p>启动本机版后可选择检查点和姿势控制模型，单张输出按 8 GB 显存配置。</p>',
      btn('export', '导出生成素材', 'Download', 'primary'),
    )
  panel(title, '<p id="localStatus">正在读取本机模型…</p>')
  const start = $('#localStatus')
  try {
    const { models, device } = await call<{ models: ComfyModels; device: string }>('comfy/config', {})
    if (!start.isConnected) return
    if (!models.checkpoint.length) throw Error('在 ComfyUI 的 checkpoints 文件夹中没有找到模型。')
    const [a, b] = ratios[f.work.recipe.ratio].split(':').map(Number)
    const aspect = f.work.orbit ? f.work.orbit.width / f.work.orbit.height : a / b
    const fast = lcmPreset(models, aspect)
    const [width, height] = presetSize(aspect, 'sd15')
    const base = shotSettings({
      width,
      height,
      checkpoint: models.checkpoint[0],
      ...kitModels(models),
      ...fast,
      seed: crypto.getRandomValues(new Uint32Array(1))[0],
    })
    const control = previewPoseModel(models, base.checkpoint)
    const tags = (lang === 'zh' || lang === 'sd') && f.work.recipe.edit?.lang !== lang
    const text = f.text(tags ? 'sd' : lang)
    panel(
      title,
      '<div id="config" class="controls"><p class="caption">' +
        safe(device) +
        ' · 单张低显存预设' +
        (tags ? ' · SD 英文标签，优先还原穿搭' : '') +
        '</p>' +
        select('checkpoint', '基础模型', options(models.checkpoint, false), base.checkpoint) +
        select(
          'quality',
          '分辨率',
          Object.fromEntries(
            ['sd15', 'draft', 'normal', 'detail'].map((k) => [
              k,
              presetSize(aspect, k as 'sd15').join(' × '),
            ]),
          ),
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
        numberField('denoise', '重绘强度', base.denoise) +
        '</details>' +
        '<label>正面提示词<textarea id="pos" rows="4">' +
        safe(tags ? localTags(text) : text.positive) +
        '</textarea></label><label>负面提示词<textarea id="neg" rows="2">' +
        safe(text.negative) +
        '</textarea></label></div>',
      '<button class="secondary" id="flow">导出工作流</button><button class="primary" id="create">开始生成</button>',
      'wide',
    )
    const model = $<HTMLSelectElement>('[data-key=checkpoint]')
    model.addEventListener('change', () => {
      for (const k of ['lora', 'vae', 'control'] as const)
        $<HTMLSelectElement>('[data-key=' + k + ']').value =
          model.value === base.checkpoint ? (k === 'control' ? control : base[k]) : ''
    })
    const pick = () => {
      const [width, height] = presetSize(aspect, value('quality') as 'sd15')
      const selected = value('checkpoint')
      const shot = {
        ...base,
        width,
        height,
        tiled: base.tiled || Math.max(width, height) > 768,
        checkpoint: selected,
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
      if (fast && (selected !== base.checkpoint || shot.lora !== base.lora)) {
        const defaults = shotSettings()
        Object.assign(shot, {
          sampler: defaults.sampler,
          scheduler: defaults.scheduler,
          steps: Math.max(16, shot.steps),
          cfg: Math.max(4, shot.cfg),
        })
      }
      return checkShot(shot, models)
    }
    const flow = $<HTMLButtonElement>('#flow')
    flow.onclick = async () => {
      try {
        flow.disabled = true
        const shot = pick()
        const data = await payload(f, shot)
        if (!flow.isConnected) return
        const graph = JSON.stringify(workflow(shot), null, 2)
        if (!data.guide && !data.source) return saveData(graph, 'application/json', 'FrameCue-flow.json')
        const files: Record<string, Uint8Array> = { 'workflow.json': strToU8(graph) }
        for (const name of ['source', 'guide'] as const)
          if (data[name]) {
            files['input/framecue-' + name + '.png'] = Uint8Array.from(atob(data[name]), (c) =>
              c.charCodeAt(0),
            )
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
        void submit(scope, f, pick())
      } catch (e) {
        toast(e)
      }
    }
  } catch (error) {
    if (start.isConnected)
      panel(
        title,
        '<p>' + safe(error instanceof Error ? error.message : '无法连接本机 ComfyUI') + '</p>',
        btn('export', '导出控制图', 'Download', 'secondary') +
          btn('local', '重试', 'RefreshCw', 'primary'),
      )
  }
}
async function payload(f: Frame, shot: ShotSettings) {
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
async function submit(scope: object, f: Frame, shot?: ShotSettings) {
  panel(
    title,
    '<p id="progress">正在准备输入图…</p><p class="caption">任务提交后，关闭面板仍会生成。重新打开本地生图可继续查看。</p>',
    '<button id="stop" class="secondary">取消任务</button>',
  )
  const status = $('#progress'),
    stop = $<HTMLButtonElement>('#stop')
  let queued = active.get(scope)
  let token: Job | undefined
  let finished = false
  let cancelled = false
  const end = () => {
    cancelled = true
  }
  dialog().addEventListener('close', end, { once: true })
  try {
    stop.disabled = true
    if (shot) {
      const body = await payload(f, shot)
      if (!status.isConnected || cancelled) return
      status.textContent = '正在提交本机队列…'
      queued = call<Job>('comfy/run', body)
      active.set(scope, queued)
    }
    if (!queued) return
    token = await queued
    if (cancelled || !status.isConnected) return
    stop.disabled = false
    stop.onclick = async () => {
      stop.disabled = true
      try {
        const res = await call<{ cancelled: boolean }>('comfy/cancel', token)
        if (res.cancelled) {
          status.textContent = '任务已取消'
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
      finished = ['failed', 'cancelled'].includes(state.phase)
      if (state.phase === 'done') break
      if (state.phase === 'failed') throw Error(state.error)
      if (state.phase === 'cancelled') {
        status.textContent = '已取消'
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
    const url = URL.createObjectURL(blob)
    dialog().addEventListener('close', () => URL.revokeObjectURL(url), { once: true })
    panel(
      '生成结果',
      '<img class="result" src="' + url + '" alt="本机生成结果">',
      '<a class="primary" href="' + url + '" download="FrameCue-result.png">保存图片</a>',
    )
  } catch (e) {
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
    }
  } finally {
    if ((finished || !token) && active.get(scope) === queued) active.delete(scope)
    if (finished && token) void call('comfy/release', token).catch(() => {})
    stop.hidden = stop.textContent !== '停止跟踪'
    dialog().removeEventListener('close', end)
  }
}
