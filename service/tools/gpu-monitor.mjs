// Optional local Windows sampler. Never opens a socket or reads a Comfy/UI project.
import { spawn } from 'node:child_process'
import { lstatSync, readFileSync, writeFileSync } from 'node:fs'
import { freemem } from 'node:os'
import { resolve, win32 } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { fileURLToPath } from 'node:url'

const intervalMs = 500
const stages = new Map(
  Object.entries({ i: 'idle', 1: 'first', c: 'continuous', p: 'pose', f: 'failure', r: 'recovery' }),
)
const help = '回车确认 · i 空闲 · 1 首张 · c 连续 · p 姿势控制 · f 失败或取消 · r 恢复 · q 停止并保存'
const iso = (ms) => new Date(ms).toISOString()
const integer = (n, min = 0, max = 2147483647) => Number.isSafeInteger(n) && n >= min && n <= max
function requireValid(ok) {
  if (!ok) throw Error('Invalid performance data')
}

function validSample(s) {
  return (
    integer(s?.atMs, 1, 8640000000000000) &&
    integer(s.totalMiB, 1) &&
    integer(s.usedMiB, 0, s.totalMiB) &&
    integer(s.freeMiB, 0, s.totalMiB) &&
    (s.gpuPct === null || integer(s.gpuPct, 0, 100)) &&
    integer(s.ramFreeMiB)
  )
}

export function parseSample(line) {
  // Use the driver's local query time. Piped stdout can arrive in batches on Windows.
  const [stamp, ...fields] = line.split(',').map((x) => x.trim())
  if (!/^\d{4}\/\d\d\/\d\d \d\d:\d\d:\d\d\.\d{3}$/.test(stamp) || fields.length !== 4) return
  const atMs = Date.parse(stamp.replaceAll('/', '-').replace(' ', 'T'))
  const [totalMiB, usedMiB, freeMiB, gpuPct] = fields.map((x) => (/^\d+$/.test(x) ? Number(x) : null))
  const sample = {
    atMs,
    totalMiB,
    usedMiB,
    freeMiB,
    gpuPct,
    ramFreeMiB: Math.floor(freemem() / 1048576),
  }
  if (validSample(sample)) return sample
}

export function summarize(samples, start, end) {
  const rows = samples.filter((s) => s.atMs >= start && s.atMs <= end)
  const used = rows.map((s) => s.usedMiB).sort((a, b) => a - b)
  const gpu = rows.map((s) => s.gpuPct).filter(Number.isFinite)
  const n = rows.length
  const maxGapMs = n
    ? Math.max(end - rows.at(-1).atMs, ...rows.map((s, i) => s.atMs - (rows[i - 1]?.atMs ?? start)))
    : null
  const covers = samples[0]?.atMs <= start && samples.at(-1)?.atMs >= end && maxGapMs <= intervalMs * 2
  return {
    count: n,
    coverage: !n ? 'none' : covers ? 'sampled' : 'partial',
    maxGapMs,
    peakUsedMiB: used.at(-1) ?? null,
    medianUsedMiB: n ? (used[Math.floor(n / 2)] + used[Math.floor((n - 1) / 2)]) / 2 : null,
    minFreeMiB: n ? Math.min(...rows.map((s) => s.freeMiB)) : null,
    peakGpuPct: gpu.length ? Math.max(...gpu) : null,
    minRamFreeMiB: n ? Math.min(...rows.map((s) => s.ramFreeMiB)) : null,
  }
}

function validTime(value) {
  const t = typeof value === 'string' ? Date.parse(value) : NaN
  requireValid(Number.isFinite(t) && t > 0 && iso(t) === value)
  return t
}

export function correlate(trace, report) {
  const samples = trace?.samples
  requireValid(
    trace?.format === 'framecue-gpu/1' &&
      trace.intervalMs === intervalMs &&
      Array.isArray(samples) &&
      integer(samples.length, 1, 7200) &&
      samples.every((s, i) => validSample(s) && (!i || s.atMs > samples[i - 1].atMs)),
  )
  requireValid(
    report?.format === 'framecue-perf/1' &&
      Array.isArray(report.runs) &&
      integer(report.runs.length, 1, 50),
  )
  const runs = report.runs.map(
    (
      { startedAt, endedAt, status, width, height, guide, mode, queuedMs, elapsedMs, steps, resumed },
      i,
    ) => {
      const start = validTime(startedAt),
        end = validTime(endedAt)
      requireValid(
        end >= start &&
          ['done', 'failed', 'cancelled'].includes(status) &&
          integer(width, 1, 16384) &&
          integer(height, 1, 16384) &&
          ['pose', 'depth', 'none'].includes(guide) &&
          ['text', 'image'].includes(mode) &&
          integer(queuedMs) &&
          integer(elapsedMs) &&
          integer(steps, 1, 1000) &&
          typeof resumed === 'boolean',
      )
      return {
        row: i + 1,
        startedAt,
        endedAt,
        status,
        width,
        height,
        guide,
        mode,
        queuedMs,
        elapsedMs,
        steps,
        resumed,
        overlaps: report.runs.some((r, j) => i !== j && r.startedAt < endedAt && r.endedAt > startedAt),
        gpu: summarize(samples, start, end),
      }
    },
  )
  return { format: 'framecue-perf-gpu/1', intervalMs, runs }
}

export function monitor(ui, child, log = console.log) {
  return new Promise((resolve) => {
    const samples = [],
      marks = []
    const output = createInterface({ input: child.stdout, crlfDelay: Infinity })
    const stall = setTimeout(() => stop('stalled'), 12000)
    const limit = setTimeout(() => stop('limit'), 3600000)
    let stopped = false
    function stop(reason) {
      if (stopped) return
      stopped = true
      clearTimeout(stall)
      clearTimeout(limit)
      output.close()
      child.kill()
      const phases = marks.map(({ stage, at }, i) => {
        const end = marks[i + 1]?.at ?? samples.at(-1).atMs
        const until = marks[i + 1] ? end - 1 : end
        return {
          stage,
          startedAt: iso(at),
          endedAt: iso(Math.max(end, at)),
          ...summarize(samples, at, until),
        }
      })
      resolve({ format: 'framecue-gpu/1', intervalMs, reason, phases, samples })
    }
    output.on('line', (line) => {
      const s = parseSample(line)
      if (
        stopped ||
        !s ||
        Math.abs(Date.now() - s.atMs) > 12000 ||
        s.atMs <= (samples.at(-1)?.atMs ?? 0)
      )
        return
      stall.refresh()
      if (!samples.length) {
        marks.push({ stage: 'idle', at: s.atMs })
        log('已开始记录整卡显存，请先空闲 30 秒。最多记录 60 分钟。\n' + help)
      }
      samples.push(s)
      if (samples.length === 7200) stop('limit')
    })
    child.once('error', () => stop('driver'))
    child.once('close', () => stop('driver'))
    ui.on('line', (line) => {
      const key = line.trim().toLowerCase()
      if (key === 'q') return stop('manual')
      const stage = stages.get(key)
      if (stopped || !samples.length || !stage || marks.length >= 100) return log(help)
      marks.push({ stage, at: Date.now() })
      log('已标记 ' + stage)
    })
    ui.once('SIGINT', () => stop('manual'))
    ui.once('close', () => stop('manual'))
  })
}

export function readReport(name, maxBytes) {
  // No paths, devices, alternate data streams, directory scans or symlinks.
  requireValid(
    /^[\p{L}\p{N} _().-]{1,128}\.json$/iu.test(name) &&
      !/^(con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³]) *\./i.test(name),
  )
  const st = lstatSync(name)
  requireValid(st.isFile() && integer(st.size, 1, maxBytes))
  return JSON.parse(readFileSync(name, 'utf8'))
}

function save(tag, data) {
  const name = tag + '-' + iso(Date.now()).replace(/[-:.]/g, '') + '.json'
  writeFileSync(name, JSON.stringify(data) + '\n', { flag: 'wx', mode: 0o600 })
  console.log('已保存 ' + name)
}

async function main(args) {
  if (args.length === 1 && args[0] === '--help')
    return console.log('gpu-monitor.mjs [--gpu 0..31 | --join [采样.json 性能.json]]\n' + help)
  if (process.platform === 'win32') requireValid(/^[a-z]:\\/i.test(process.cwd()))
  const ui = createInterface({ input: process.stdin, output: process.stdout })
  try {
    if (args[0] === '--join' && [1, 3].includes(args.length)) {
      const lines = ui[Symbol.asyncIterator]()
      async function ask(label) {
        process.stdout.write(label)
        const { value, done } = await lines.next()
        requireValid(!done)
        return value.trim()
      }
      const trace = readReport(args[1] ?? (await ask('同目录的 GPU 采样文件名（含 .json） ')), 2097152)
      const report = readReport(args[2] ?? (await ask('同目录的工作台性能文件名（含 .json） ')), 262144)
      const data = correlate(trace, report)
      save('GPU-Runs', data)
      console.table(
        data.runs.map((r) => ({
          row: r.row,
          status: r.status,
          guide: r.guide,
          elapsedMs: r.elapsedMs,
          coverage: r.gpu.coverage,
          peakUsedMiB: r.gpu.peakUsedMiB,
          minFreeMiB: r.gpu.minFreeMiB,
        })),
      )
      return
    }
    requireValid(
      process.platform === 'win32' &&
        (!args.length ||
          (args.length === 2 && args[0] === '--gpu' && /^(?:[0-9]|[12]\d|3[01])$/.test(args[1]))),
    )
    const root = process.env.SystemRoot || 'C:\\Windows'
    requireValid(/^[a-z]:\\/i.test(root))
    const system32 = win32.join(root, 'System32')
    const child = spawn(
      win32.join(system32, 'nvidia-smi.exe'),
      [
        '-i',
        args[1] ?? '0',
        '--query-gpu=timestamp,memory.total,memory.used,memory.free,utilization.gpu',
        '--format=csv,noheader,nounits',
        '-lms',
        String(intervalMs),
      ],
      {
        windowsHide: true,
        cwd: system32,
        env: { SystemRoot: root, windir: root, Path: system32 },
        stdio: ['ignore', 'pipe', 'ignore'],
      },
    )
    const trace = await monitor(ui, child)
    if (trace.samples.length) {
      save('GPU', trace)
      console.table(
        trace.phases.map((p) => ({
          stage: p.stage,
          count: p.count,
          medianUsedMiB: p.medianUsedMiB,
          peakUsedMiB: p.peakUsedMiB,
          minFreeMiB: p.minFreeMiB,
        })),
      )
    }
    requireValid(trace.samples.length && ['manual', 'limit'].includes(trace.reason))
  } finally {
    ui.close()
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch(() => {
    console.error(
      process.argv[2] === '--join'
        ? '关联失败，请检查同目录 JSON 文件名、格式及写入权限。'
        : '采样未完成。请检查 Windows、NVIDIA 驱动、显卡序号和本地目录写入权限。',
    )
    process.exitCode = 1
  })
}
