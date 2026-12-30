// A small same-origin bridge, not an HTTP proxy. No client-controlled hosts,
// paths, execution graphs, output folders, arbitrary inputs or global interrupt.
import { randomUUID } from 'node:crypto'
import { setTimeout as wait } from 'node:timers/promises'
import { crc32, inflateSync } from 'node:zlib'
import { checkShot, safeModel, workflow } from './comfy-flow-core.mjs'

const MiB = 1 << 20
const uuid = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/
const loopback = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1', 'localhost'])
const modelInputs = {
  checkpoint: ['CheckpointLoaderSimple', 'ckpt_name'],
  vae: ['VAELoader', 'vae_name'],
  lora: ['LoraLoader', 'lora_name'],
  control: ['ControlNetLoader', 'control_net_name'],
  upscale: ['UpscaleModelLoader', 'model_name'],
}
class Issue extends Error {
  constructor(message, status = 400) {
    super(message)
    this.status = status
  }
}
function assert(test, message, status = 400) {
  if (!test) throw new Issue(message, status)
}
function record(o) {
  return typeof o === 'object' && o !== null && !Array.isArray(o)
}
function exact(o, keys) {
  return record(o) && Object.keys(o).length === keys.length && keys.every((k) => Object.hasOwn(o, k))
}
function validClient(req, host) {
  const { localPort, remoteAddress } = req.socket
  const name = req.headers.host
  return (
    loopback.has(host) &&
    loopback.has(remoteAddress) &&
    ['localhost', '127.0.0.1', '[::1]'].some(
      (h) => name === h + (localPort === 80 ? '' : ':' + localPort),
    ) &&
    req.headers.origin === 'http://' + name &&
    (!req.headers['sec-fetch-site'] || req.headers['sec-fetch-site'] === 'same-origin') &&
    req.headers['x-framecue-comfy'] === '1'
  )
}
async function read(stream, max) {
  const chunks = []
  let size = 0
  for await (const chunk of stream) {
    size += chunk.length
    assert(size <= max, '数据量过大。请降低分辨率，或减少参考图片。', 413)
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}
function decode(bytes) {
  try {
    return JSON.parse(bytes.toString('utf8'))
  } catch {
    throw new Issue('无法识别 JSON 数据。')
  }
}
// Only accept bounded, non-interlaced 8-bit RGB(A) canvas images at the
// expected dimensions. No paths or camera metadata ever travel with them.
export function cleanPng(data, width, height, needAlpha = false) {
  const pngError = '图片格式或尺寸异常，需使用当前画幅的静态 PNG。'
  const sig = data.subarray(0, 8)
  assert(data.length >= 45 && sig.toString('hex') === '89504e470d0a1a0a', pngError)
  const keep = [sig],
    pixels = []
  let channels = 0,
    ended = false,
    count = 0
  for (let p = 8; p < data.length; ) {
    assert(++count <= 8192 && p + 12 <= data.length, pngError)
    const len = data.readUInt32BE(p),
      end = p + len + 12
    assert(
      end <= data.length && crc32(data.subarray(p + 4, end - 4)) === data.readUInt32BE(end - 4),
      pngError,
    )
    const kind = data.toString('latin1', p + 4, p + 8)
    if (p === 8) {
      assert(
        kind === 'IHDR' &&
          len === 13 &&
          data.readUInt32BE(16) === width &&
          data.readUInt32BE(20) === height &&
          data[24] === 8 &&
          data[26] === 0 &&
          data[27] === 0 &&
          data[28] === 0,
        pngError,
      )
      channels = data[25] === 6 ? 4 : data[25] === 2 ? 3 : 0
      assert(channels && (!needAlpha || channels === 4), pngError)
    } else if (kind === 'IDAT') pixels.push(data.subarray(p + 8, end - 4))
    else if (kind === 'IEND') {
      assert(!len && end === data.length, pngError)
      ended = true
    } else {
      assert(
        [
          'sRGB',
          'gAMA',
          'cHRM',
          'iCCP',
          'eXIf',
          'tEXt',
          'tIME',
          'zTXt',
          'iTXt',
          'pHYs',
          'sBIT',
          'bKGD',
        ].includes(kind),
        pngError,
      )
      p = end
      continue
    }
    keep.push(data.subarray(p, end))
    p = end
  }
  assert(ended && pixels.length, pngError)
  const decoded = (width * channels + 1) * height
  assert(decoded > 0 && decoded <= 17 * MiB, pngError)
  try {
    const raw = inflateSync(Buffer.concat(pixels), { maxOutputLength: decoded })
    assert(raw.length === decoded, pngError)
  } catch {
    throw new Issue(pngError)
  }
  return Buffer.concat(keep)
}
function fromBrowser(value, shot, alpha) {
  assert(
    typeof value === 'string' &&
      value.length > 0 &&
      value.length <= 7 * MiB &&
      /^[a-z\d+/]+={0,2}$/i.test(value),
    '请先添加参考图片。',
  )
  return cleanPng(Buffer.from(value, 'base64'), shot.width, shot.height, alpha)
}
function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(body))
}
function historyIssue(item) {
  const messages = item?.status?.messages
  const error = Array.isArray(messages) ? messages.find((m) => m?.[0] === 'execution_error')?.[1] : null
  if (Array.isArray(messages) && messages.some((m) => m?.[0] === 'execution_interrupted'))
    return '任务已在 ComfyUI 中停止。'
  const data = String(error?.exception_type) + ' ' + String(error?.exception_message)
  if (/out of memory|OutOfMemory|CUDA error: memory allocation|allocation on device/i.test(data))
    return '显存不足。请关闭占用显存的软件，在「本地生图」选择最低分辨率。Windows 便携版可退出后用 Low-VRAM.cmd 重启，并行升级版用 Core-Low-VRAM.cmd。'
  if (/VAE is invalid|does not contain a valid VAE/i.test(data))
    return '基础模型没有可用的 VAE。请在「采样与权重」选择匹配的外置 VAE，或改用含 VAE 的基础模型。'
  if (/no kernel image|unsupported gpu architecture|sm_120/i.test(data))
    return '当前 PyTorch 未适配此显卡。RTX 5060 需使用支持 Blackwell 的 CUDA 12.8 或更新版本构建。'
  if (/size mismatch|must match|cannot be multiplied|shapes|channels/i.test(data))
    return '模型或图层尺寸不匹配。请检查基础模型、LoRA、VAE 与控制模型的架构。'
  return '生成失败。请在本机 ComfyUI 窗口检查模型、节点和运行日志。'
}
const truncated = (value) => (typeof value === 'string' ? value.slice(0, 120) : '')
const capacity = (n) => (Number.isSafeInteger(n) && n > 0 ? n : 0)
function modelChoices(data, node, field) {
  const schema = data?.[node]?.input?.required?.[field]
  const list = Array.isArray(schema?.[0]) ? schema[0] : schema?.[1]?.options
  return Array.isArray(list) ? list.filter(safeModel).slice(0, 6000) : []
}
// Only forward sampler counts from this exact job. ComfyUI can also send
// binary thumbnails, workflow graphs and metadata on this channel.
export function sampleProgress(frame, id) {
  if (typeof frame !== 'string' || frame.length > 16384) return
  let event
  try {
    event = JSON.parse(frame)
  } catch {
    return
  }
  const d = event?.data
  if (event?.type !== 'progress' || d?.prompt_id !== id || String(d?.node) !== '13') return
  if (
    !Number.isSafeInteger(d.max) ||
    !Number.isSafeInteger(d.value) ||
    d.max < 1 ||
    d.max > 80 ||
    d.value < 0 ||
    d.value > d.max
  )
    return
  return { current: d.value, total: d.max }
}
function watch(port, client, job) {
  if (typeof WebSocket !== 'function') return
  try {
    const socket = new WebSocket('ws://127.0.0.1:' + port + '/ws?clientId=' + client)
    let timer
    const close = () => {
      clearInterval(timer)
      try {
        socket.close()
      } catch {}
    }
    timer = setInterval(() => {
      if (job.finished || Date.now() - job.touched > 120000) close()
    }, 30000)
    timer.unref()
    socket.onmessage = (event) => {
      const p = sampleProgress(event.data, job.id)
      if (p) job.progress = p
    }
    socket.onclose = () => clearInterval(timer)
    socket.onerror = () => clearInterval(timer)
    return close
  } catch {
    return
  }
}
export function createComfyBridge({ host = '127.0.0.1', port = 8188 } = {}) {
  assert(Number.isInteger(port) && port > 0 && port <= 65535, 'ComfyUI 端口无效。')
  const jobs = new Map()
  const endpoint = 'http://127.0.0.1:' + port
  let modern = false
  const unreachable =
    '未连接到本机 ComfyUI（' +
    port +
    '）。' +
    (port === 18188
      ? '请检查启动窗口。便携版请先用 Download-Models.cmd 补齐模型，再用 Full.cmd 启动，并行升级版用 Core.cmd。'
      : '请检查本机引擎是否已启动，端口是否正确。') +
    '连接就绪后点「重试」。'
  async function call(path, body, optional = false, kind = 'json') {
    const multipart = body instanceof FormData
    let res
    try {
      res = await fetch(endpoint + (modern && !path.startsWith('/api/') ? '/api' : '') + path, {
        redirect: 'error',
        signal: AbortSignal.timeout(path === '/prompt' || multipart ? 60000 : 15000),
        ...(body !== undefined
          ? {
              method: 'POST',
              headers: multipart ? {} : { 'Content-Type': 'application/json' },
              body: multipart ? body : JSON.stringify(body),
            }
          : {}),
      })
    } catch {
      throw new Issue(unreachable, 503)
    }
    if (!res.ok) {
      await res.body?.cancel().catch(() => {})
      if (optional && [404, 405].includes(res.status)) return null
      if (path === '/prompt' && res.status === 400)
        throw new Issue('ComfyUI 未通过工作流检查。请确认已安装对应节点，模型文件和采样器均可用。', 422)
      throw new Issue('本机 ComfyUI 返回 HTTP ' + res.status + '。请检查版本和日志。', 502)
    }
    if (kind === 'empty') {
      await res.body?.cancel().catch(() => {})
      return
    }
    const data = await read(res.body, kind === 'png' ? 24 * MiB : path === '/queue' ? 16 * MiB : 5 * MiB)
    return kind === 'png' ? data : decode(data)
  }
  async function health() {
    // Probe a read-only endpoint, never retry an upload or submission against
    // a second path. Older installations predate the /api prefix.
    let stats = await call('/api/system_stats', undefined, true)
    modern = stats != null
    if (!modern) stats = await call('/system_stats')
    assert(record(stats?.system) && Array.isArray(stats.devices), '端口未运行兼容的 ComfyUI 服务。', 502)
    const system = stats.system,
      device = stats.devices[0] || {}
    return {
      port,
      ram: capacity(system.ram_total),
      ramFree: capacity(system.ram_free),
      device: truncated(device.name),
      deviceType: truncated(device.type),
      torch: truncated(system.pytorch_version),
      version: truncated(system.comfyui_version),
      total: capacity(device.vram_total),
      free: capacity(device.vram_free),
    }
  }
  async function catalog() {
    const system = await health()
    const models = Object.fromEntries(
      await Promise.all(
        Object.entries(modelInputs).map(async ([k, [node, field]]) => {
          return [k, modelChoices(await call('/object_info/' + node, undefined, true), node, field)]
        }),
      ),
    )
    return { ...system, models }
  }
  async function upload(data, key) {
    const form = new FormData(),
      filename = 'framecue-' + randomUUID() + '-' + key + '.png'
    form.set('image', new Blob([data], { type: 'image/png' }), filename)
    form.set('type', 'input')
    const result = await call('/upload/image', form)
    assert(
      result?.name === filename && result.type === 'input' && result.subfolder === '',
      'ComfyUI 没有按预期保存参考图。',
      502,
    )
    return filename
  }
  async function submit(body) {
    assert(
      record(body) && record(body.shot) && exact(body, ['shot', 'source', 'guide']),
      '生成参数不完整。',
    )
    let shot
    try {
      shot = checkShot(body.shot)
    } catch (e) {
      throw new Issue(e.message)
    }
    const source = shot.mode !== 'text' ? fromBrowser(body.source, shot, shot.mode === 'inpaint') : null
    const guide = shot.control ? fromBrowser(body.guide, shot, false) : null
    assert((source || body.source === '') && (guide || body.guide === ''), '未启用的参考图不会上传。')
    const { models } = await catalog()
    try {
      checkShot(shot, models)
    } catch (e) {
      throw new Issue(e.message)
    }
    const files = {}
    if (source) files.source = await upload(source, 'source')
    if (guide) files.guide = await upload(guide, 'guide')
    const token = randomUUID(),
      stamp = randomUUID(),
      graph = workflow(shot, files, stamp)
    const client = randomUUID()
    const result = await call('/prompt', { prompt: graph, client_id: client })
    assert(
      typeof result?.prompt_id === 'string' && uuid.test(result.prompt_id),
      '未获得任务编号。请在本机 ComfyUI 中检查队列。',
      502,
    )
    const factor = shot.upscale ? 2 : 1
    const job = {
      id: result.prompt_id,
      stamp,
      touched: Date.now(),
      width: shot.width * factor,
      height: shot.height * factor,
      misses: 0,
    }
    job.stop = watch(port, client, job)
    jobs.set(token, job)
    return { token }
  }
  async function queue() {
    const q = await call('/queue')
    assert(Array.isArray(q?.queue_running) && Array.isArray(q.queue_pending), '无法确认队列状态。', 502)
    return q
  }
  async function poll(job) {
    if (job.finished) return job.finished
    const h = await call('/history/' + job.id),
      item = h?.[job.id]
    if (!item) {
      const q = await queue()
      if (q.queue_running.some((v) => v[1] === job.id)) {
        job.misses = 0
        return { phase: 'running', progress: job.progress }
      }
      const pos = q.queue_pending.findIndex((v) => v[1] === job.id)
      if (pos >= 0) {
        job.misses = 0
        return { phase: 'pending', ahead: q.queue_running.length + pos }
      }
      // A job can finish between history and queue snapshots.
      if (++job.misses < 4) return { phase: 'checking' }
      return (job.finished = {
        phase: 'failed',
        error: '任务已不在本机队列中。请查看 ComfyUI 历史或输出目录。',
      })
    }
    if (item.status?.status_str === 'error' || !item.outputs?.['19']?.images?.length)
      return (job.finished = { phase: 'failed', error: historyIssue(item) })
    const out = item.outputs['19'].images[0],
      prefix = 'FrameCue-' + job.stamp + '_'
    assert(
      out?.type === 'output' &&
        out.subfolder === 'FrameCue' &&
        typeof out.filename === 'string' &&
        out.filename.startsWith(prefix) &&
        /^\d+_\.png$/.test(out.filename.slice(prefix.length)),
      '本机服务返回了未知的输出位置。',
      502,
    )
    job.output = out.filename
    return (job.finished = { phase: 'done', name: job.output })
  }
  async function cancel(job) {
    if (job.finished) return { cancelled: job.finished.phase === 'cancelled' }
    // Newer ComfyUI performs an atomic, ID-specific interruption. Older
    // versions can safely drop just this pending ID. Never fall back to /interrupt.
    const result = await call('/api/jobs/' + job.id + '/cancel', {}, true)
    if (result === null) {
      const q = await queue()
      if (q.queue_pending.some((v) => v[1] === job.id)) {
        await call('/queue', { delete: [job.id] }, false, 'empty')
        const left = await queue()
        if (
          !left.queue_pending.concat(left.queue_running).some((v) => v[1] === job.id) &&
          !(await call('/history/' + job.id))?.[job.id]
        )
          job.finished = { phase: 'cancelled' }
      }
    } else if (result?.cancelled === true) job.finished = { phase: 'cancelled' }
    return { cancelled: job.finished?.phase === 'cancelled', legacy: result === null }
  }
  async function release(job) {
    let q = await queue()
    // An interrupted sampler may need a moment to leave the running list.
    // Never wait for or operate on another creator's work.
    if (job.finished.phase === 'cancelled') {
      for (
        let n = 0;
        n < 4 &&
        !q.queue_pending.length &&
        q.queue_running.length === 1 &&
        q.queue_running[0][1] === job.id;
        n++
      ) {
        await wait(300)
        q = await queue()
      }
    }
    if (q.queue_running.length || q.queue_pending.length) return { released: false }
    await call('/free', { unload_models: true, free_memory: true }, false, 'empty')
    return { released: true }
  }
  async function handle(req, res) {
    assert(
      validClient(req, host),
      '此功能仅供本机使用。请在电脑上启动 FrameCue，打开 localhost 或 127.0.0.1 地址。',
      403,
    )
    assert(req.method === 'POST', '只接受本机 POST 请求。', 405)
    assert(/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || ''), '请使用 JSON。', 415)
    const action = req.url.slice('/api/comfy/'.length)
    assert(
      ['config', 'health', 'run', 'track', 'cancel', 'output', 'release'].includes(action) &&
        req.url === '/api/comfy/' + action,
      '未知的操作。',
      404,
    )
    const max = action === 'run' ? 15 * MiB : 2048
    assert(Number(req.headers['content-length'] || 0) <= max, '请求体过大。', 413)
    const data = decode(await read(req, max))
    for (const [token, job] of jobs)
      if (job.touched < Date.now() - 2 * 60 * 60 * 1000) jobs.delete(token)
    if (action === 'config' || action === 'health') {
      assert(exact(data, []), '检测无需额外参数。')
      return json(res, 200, action === 'health' ? await health() : await catalog())
    }
    if (action === 'run') {
      if (jobs.size >= 128) {
        const oldest = [...jobs].find(([, j]) => j.finished)
        if (oldest) jobs.delete(oldest[0])
        else throw new Issue('请等待现有任务完成。', 429)
      }
      return json(res, 202, await submit(data))
    }
    assert(
      exact(data, ['token']) && typeof data.token === 'string' && uuid.test(data.token),
      '缺少任务编号。',
    )
    const job = jobs.get(data.token)
    assert(job, '此任务已经过期。请在 ComfyUI 输出目录中查找成图。', 404)
    job.touched = Date.now()
    if (action === 'track' || action === 'cancel') {
      const result = action === 'track' ? await poll(job) : await cancel(job)
      if (job.finished) {
        job.stop?.()
        job.stop = undefined
      }
      return json(res, 200, result)
    }
    if (action === 'release') {
      assert(job.finished, '请等待当前任务结束。', 409)
      return json(res, 200, await release(job))
    }
    assert(job.output, '尚未生成图片。', 409)
    const query = new URLSearchParams({ filename: job.output, type: 'output', subfolder: 'FrameCue' })
    const bytes = cleanPng(await call('/view?' + query, undefined, false, 'png'), job.width, job.height)
    res.writeHead(200, { 'Content-Type': 'image/png', 'Content-Length': bytes.length })
    res.end(bytes)
  }
  return {
    async route(req, res) {
      try {
        res.setHeader('Cache-Control', 'private, no-store')
        res.setHeader('X-Content-Type-Options', 'nosniff')
        await handle(req, res)
      } catch (e) {
        if (res.headersSent || res.destroyed) return
        const known = e instanceof Issue
        json(res, known ? e.status : 500, {
          error: known ? e.message : '本机生成服务遇到问题。请检查 ComfyUI 控制台。',
          port,
        })
      }
    },
  }
}
