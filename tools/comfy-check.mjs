// Opt-in check of the live local installation. Run from a terminal with the
// FrameCue app and ComfyUI already started. Only fixed, public text is used.
import { parseArgs } from 'node:util'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { setTimeout as wait } from 'node:timers/promises'
import { lcmPreset, shotSettings } from './comfy-flow.mjs'
import { cleanPng } from './comfy-server.mjs'

const mib = (n) => Math.round(n / 1048576)
const scene =
  'Morning landscape photo of a hillside orchard, a distant lake, white clouds in a blue sky, realistic daylight, detailed bark, natural color'
const signed = (value) => (Number.isFinite(value) ? Math.round(value) : null)
const measure = (info) => ({
  ramFreeMiB: info.ram ? mib(info.ramFree) : null,
  gpuFreeMiB: info.deviceType === 'cuda' && info.total ? mib(info.free) : null,
})
export function checkOptions(argv) {
  const { values } = parseArgs({
    args: argv,
    options: {
      count: { type: 'string', default: '1' },
      port: { type: 'string', default: '17382' },
      'allow-cpu': { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
    },
  })
  if (values.help) return { help: true }
  if (!/^\d{1,5}$/.test(values.port) || Number(values.port) < 1 || Number(values.port) > 65535)
    throw Error('工作台端口必须在 1 至 65535 之间。')
  if (!/^(?:[1-9]|1\d|20)$/.test(values.count)) throw Error('请选择 1 到 20 张。')
  return { count: Number(values.count), port: Number(values.port), cpu: !!values['allow-cpu'] }
}
export function summarize(rows) {
  // Separate the first request from repeated ones; the first one may include
  // model loading. VRAM readings are device-wide, not per-process allocations.
  const rest = rows.slice(1)
  const median = (values) => {
    const a = [...values].sort((a, b) => a - b)
    return a.length
      ? Math.round((a[Math.floor((a.length - 1) / 2)] + a[Math.floor(a.length / 2)]) / 2)
      : null
  }
  const free = rows.map((x) => x.minSampledGpuFreeMiB).filter(Number.isFinite)
  const repeated = rest.map((x) => x.gpuFreeMiB).filter(Number.isFinite)
  return {
    completed: rows.length,
    firstMs: rows[0]?.durationMs ?? null,
    repeatMedianMs: median(rest.map((x) => x.durationMs)),
    minSampledGpuFreeMiB: free.length ? Math.min(...free) : null,
    repeatGpuFreeDeltaMiB: repeated.length >= 2 ? signed(repeated.at(-1) - repeated[0]) : null,
  }
}

export async function exercise({ count, port, cpu }, log = () => {}, stopped = () => false) {
  const report = {
    format: 'framecue-device-check/1',
    started: new Date().toISOString(),
    requested: count,
    ok: false,
    scope:
      'Single local SD 1.5 LCM pipeline at 480 x 640. Sampled engine memory estimates are not exact peaks and do not establish absence of leaks.',
    runs: [],
  }
  const origin = 'http://127.0.0.1:' + port
  const post = async (route, data = {}) => {
    let res
    try {
      res = await fetch(origin + '/api/comfy/' + route, {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(route === 'run' ? 120000 : 40000),
        headers: { Origin: origin, 'Content-Type': 'application/json', 'X-FrameCue-Comfy': '1' },
        body: JSON.stringify(data),
      })
    } catch {
      throw Error('无法连接本机 FrameCue，请核对工作台端口与启动窗口。')
    }
    if (!res.ok) {
      const r = await res.json().catch(() => null)
      throw Error(
        typeof r?.error === 'string' ? r.error : 'FrameCue 检查接口异常，请确认两个程序均已启动。',
      )
    }
    if (route === 'output') {
      if (res.headers.get('content-type') !== 'image/png') throw Error('成图返回类型与预期不符。')
      return Buffer.from(await res.arrayBuffer())
    }
    if (!res.headers.get('content-type')?.includes('application/json')) throw Error('请检查工作台端口。')
    return res.json()
  }
  let job
  try {
    const info = await post('config')
    report.engine = {
      device: info.device,
      deviceType: info.deviceType,
      torch: info.torch,
      comfy: info.version,
      gpuMiB: info.deviceType === 'cuda' && info.total ? mib(info.total) : null,
      ramMiB: info.ram ? mib(info.ram) : null,
    }
    report.before = measure(info)
    if (info.deviceType !== 'cuda' && !(cpu && info.deviceType === 'cpu'))
      throw Error('ComfyUI 当前没有使用 CUDA，已停止测试。请使用显卡启动方式，检查驱动与 PyTorch 构建。')
    const preset = lcmPreset(info.models, 0.75)
    if (!preset) throw Error('需要完整的 Realistic Vision 1.5、VAE 与 LCM 三件套。请检查本地模型安装。')
    report.preset = {
      width: preset.width,
      height: preset.height,
      steps: preset.steps,
      cfg: preset.cfg,
      sampler: preset.sampler,
      scheduler: preset.scheduler,
      tiled: preset.tiled,
    }
    log('检测到 ' + info.device + ' · ' + info.torch + ' · ComfyUI ' + info.version)
    for (let n = 0; n < count; n++) {
      if (stopped()) throw Error('检查已由用户取消。')
      const shot = shotSettings({
        ...preset,
        positive: scene,
        negative: 'text, watermark, illustration',
        seed: 803000 + n,
      })
      log('正在检查第 ' + (n + 1) + ' / ' + count + ' 张，种子 ' + shot.seed)
      const start = performance.now()
      let samples = 0,
        minimum = null
      const sample = async () => {
        const point = measure(await post('health'))
        if (point.gpuFreeMiB !== null) {
          samples++
          minimum = minimum === null ? point.gpuFreeMiB : Math.min(minimum, point.gpuFreeMiB)
        }
        return point
      }
      job = await post('run', { shot, source: '', guide: '' })
      let interval = 250
      while (true) {
        if (stopped() || performance.now() - start > 20 * 60 * 1000) {
          await post('cancel', job).catch(() => {})
          throw Error(stopped() ? '已请求取消当前测试。' : '单张超过 20 分钟，已请求取消。')
        }
        await wait(interval)
        const status = await post('track', job)
        if (status.phase === 'done') break
        if (status.phase === 'failed' || status.phase === 'cancelled')
          throw Error(status.error || '任务已取消。')
        await sample()
        interval = 1000
      }
      const img = cleanPng(await post('output', job), preset.width, preset.height)
      const durationMs = Math.round(performance.now() - start)
      const after = await sample()
      report.runs.push({
        index: n + 1,
        seed: shot.seed,
        durationMs,
        bytes: img.length,
        ...after,
        minSampledGpuFreeMiB: minimum,
        gpuSamples: samples,
      })
      log('成图校验通过，用时 ' + (durationMs / 1000).toFixed(2) + ' 秒')
    }
    report.ok = true
  } catch (e) {
    report.error = e.message
    log('检查中止。' + e.message)
  } finally {
    report.summary = summarize(report.runs)
    if (job) {
      try {
        const result = await post('release', job)
        report.unloadRequestAccepted = !!result.released
        if (result.released) await wait(1500)
        report.after = measure(await post('health'))
      } catch {
        report.unloadNote = '无法确认空闲卸载。请检查引擎窗口和队列。'
      }
    }
    report.ended = new Date().toISOString()
  }
  return report
}
async function main() {
  const options = checkOptions(process.argv.slice(2))
  if (options.help) {
    console.log(
      'node tools/comfy-check.mjs --port 17382 --count 1\n只使用本机服务。每次测试会在 ComfyUI 输出目录保留 1 至 20 张风景图。--allow-cpu 可用于单独诊断 CPU 版本。',
    )
    return
  }
  let stopping = false
  const stop = () => {
    stopping = true
  }
  process.once('SIGINT', stop)
  try {
    const report = await exercise(
      options,
      (s) => console.error(s),
      () => stopping,
    )
    console.log(JSON.stringify(report, null, 2))
    if (!report.ok) process.exitCode = 1
    else console.error('完成 ' + report.summary.completed + ' 张。时间与可用显存为本机采样记录。')
  } finally {
    process.removeListener('SIGINT', stop)
  }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  main().catch((e) => {
    console.error(e.message)
    process.exitCode = 1
  })
