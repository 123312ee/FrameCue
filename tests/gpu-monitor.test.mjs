import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { correlate, monitor, parseSample, readReport, summarize } from '../tools/gpu-monitor.mjs'

const t0 = Date.parse('2026-05-07T01:02:03.000Z')
const iso = (delta) => new Date(t0 + delta).toISOString()
function smi(ms, used = 1700, gpu = 'N/A') {
  const d = new Date(t0 + ms)
  const stamp = new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, -1)
    .replaceAll('-', '/')
    .replace('T', ' ')
  return stamp + ', 8192, ' + used + ', ' + (8000 - used) + ', ' + gpu
}
function data() {
  const trace = {
    format: 'framecue-gpu/1',
    intervalMs: 500,
    samples: [1300, 1600, 7400, 3500, 2500].map((v, i) => parseSample(smi(500 * i, v, 70))),
  }
  const run = {
    startedAt: iso(100),
    endedAt: iso(1500),
    status: 'done',
    width: 480,
    height: 640,
    guide: 'pose',
    mode: 'text',
    queuedMs: 110,
    elapsedMs: 1400,
    steps: 6,
    resumed: false,
  }
  return { trace, report: { format: 'framecue-perf/1', runs: [run] } }
}

test('driver time is local, unsupported utilization stays null, damaged counters are not samples', () => {
  const s = parseSample(smi(123))
  assert.equal(s.atMs, t0 + 123)
  assert.equal(s.gpuPct, null)
  assert.equal(s.freeMiB, 6300)
  assert.equal(parseSample(smi(0, 1900, 0)).gpuPct, 0)
  for (const line of [
    'warning',
    smi(10) + ', hidden',
    smi(0, 9000),
    smi(1, 1, 101),
    smi(0).replace('1700', 'N/A'),
  ])
    assert.equal(parseSample(line), undefined)
})

test('sampled, partial, missing and interrupted windows remain distinct', () => {
  const {
    trace: { samples },
  } = data()
  const s = summarize(samples, t0 + 100, t0 + 1500)
  assert.deepEqual(
    [s.count, s.coverage, s.peakUsedMiB, s.medianUsedMiB, s.minFreeMiB, s.maxGapMs],
    [3, 'sampled', 7400, 3500, 600, 500],
  )
  assert.equal(summarize(samples, t0 - 5, t0 + 800).coverage, 'partial')
  assert.equal(summarize([samples[0], samples[4]], t0, t0 + 2000).coverage, 'partial')
  const none = summarize(samples, t0 + 50, t0 + 450)
  assert.deepEqual([none.count, none.coverage, none.peakUsedMiB, none.maxGapMs], [0, 'none', null, null])
})

test('stage keys preserve idle, first, repeated, pose, failure and recovery without collecting text', async (t) => {
  let now = t0
  t.mock.method(Date, 'now', () => now)
  const ui = new EventEmitter(),
    child = new EventEmitter()
  child.stdout = new PassThrough()
  child.kill = t.mock.fn()
  const logs = []
  const result = monitor(ui, child, (line) => logs.push(line))
  child.stdout.write('ignored\r\n' + smi(0) + '\r\n' + smi(0) + '\r\n')
  for (const key of ['1', 'C', 'p', 'f', 'r', 'i']) {
    now += 500
    ui.emit('line', 'PRIVATE-MARKER')
    ui.emit('line', key)
    child.stdout.write(smi(now - t0) + '\r\n')
  }
  ui.emit('line', 'q')
  child.emit('close')
  const report = await result
  assert.equal(child.kill.mock.callCount(), 1)
  assert.equal(report.reason, 'manual')
  assert.equal(report.samples.length, 7)
  assert.deepEqual(
    report.phases.map((p) => p.stage),
    ['idle', 'first', 'continuous', 'pose', 'failure', 'recovery', 'idle'],
  )
  assert.ok(report.phases.every((p) => p.count === 1))
  assert.doesNotMatch(JSON.stringify({ report, logs }), /PRIVATE-MARKER/)
})

test('driver errors preserve earlier samples and do not record OS messages', async (t) => {
  t.mock.method(Date, 'now', () => t0)
  const ui = new EventEmitter(),
    child = new EventEmitter()
  child.stdout = new PassThrough()
  child.kill = () => {}
  const pending = monitor(ui, child, () => {})
  child.stdout.write(smi(0) + '\n')
  child.emit('error', Error('PRIVATE-DEVICE'))
  const result = await pending
  assert.equal(result.reason, 'driver')
  assert.equal(result.samples.length, 1)
  assert.doesNotMatch(JSON.stringify(result), /PRIVATE-DEVICE/)
})

test('joins only whitelisted task fields and flags overlaps, retries and uncovered intervals', () => {
  const { trace, report } = data()
  const [r] = report.runs
  r.prompt = 'PRIVATE-PROMPT'
  trace.samples[0].uuid = 'PRIVATE-GPU'
  report.runs.push(
    { ...r, status: 'cancelled', startedAt: iso(850), endedAt: iso(1900), resumed: true },
    { ...r, status: 'failed', startedAt: iso(3000), endedAt: iso(3100) },
  )
  const out = correlate(trace, report)
  assert.equal(out.format, 'framecue-perf-gpu/1')
  assert.deepEqual(
    out.runs.map((x) => x.overlaps),
    [true, true, false],
  )
  assert.deepEqual(
    out.runs.map((x) => x.gpu.peakUsedMiB),
    [7400, 7400, null],
  )
  assert.equal(out.runs[1].resumed, true)
  assert.doesNotMatch(JSON.stringify(out), /PRIVATE/)
})

test('rejects excess rows, clock ambiguity, injected labels, malformed values and duplicate timestamps', () => {
  const { trace, report } = data()
  const [r] = report.runs
  for (const bad of [
    { guide: 'other' },
    { mode: null },
    { status: 'running' },
    { width: '480' },
    { steps: 0 },
    { resumed: 'yes' },
    { elapsedMs: -1 },
    { queuedMs: -1 },
    { startedAt: iso(1800) },
    { endedAt: iso(1000).slice(0, -1) },
  ]) {
    assert.throws(() => correlate(trace, { ...report, runs: [{ ...r, ...bad }] }))
  }
  assert.throws(() => correlate(trace, { ...report, runs: Array(51).fill(r) }))
  assert.throws(() => correlate({ ...trace, samples: [trace.samples[0], trace.samples[0]] }, report))
  assert.throws(() => correlate({ ...trace, format: 'unknown' }, report))
  for (const name of [
    '../GPU.json',
    'C:\\GPU.json',
    '\\\\server\\file.json',
    'NUL.json',
    'g:stream.json',
    'lpt1.bin.json',
  ])
    assert.throws(() => readReport(name, 100), /Invalid performance data/)
})

test('offline command writes a separate sanitized report, leaves inputs intact and fails closed on bad files', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'fc-sample-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const { trace, report } = data()
  report.runs[0].notes = 'PRIVATE-NOTES'
  const tool = fileURLToPath(new URL('../tools/gpu-monitor.mjs', import.meta.url))
  const run = (file) =>
    spawnSync(process.execPath, [tool, '--join', 'GPU.json', file], { cwd, encoding: 'utf8' })
  const web = '性能记录 (1).json'
  writeFileSync(join(cwd, 'GPU.json'), JSON.stringify(trace))
  writeFileSync(join(cwd, web), JSON.stringify(report))
  const result = run(web)
  assert.equal(result.status, 0, result.stderr)
  const [output] = readdirSync(cwd).filter((f) => f.startsWith('GPU-Runs-'))
  const text = readFileSync(join(cwd, output), 'utf8')
  assert.deepEqual(JSON.parse(text), correlate(trace, report))
  assert.doesNotMatch(text + result.stdout + result.stderr, /PRIVATE/)
  assert.equal(readFileSync(join(cwd, web), 'utf8'), JSON.stringify(report))
  assert.equal(readFileSync(join(cwd, 'GPU.json'), 'utf8'), JSON.stringify(trace))
  writeFileSync(join(cwd, 'bad.json'), '{PRIVATE')
  const failed = run('bad.json')
  assert.equal(failed.status, 1)
  assert.doesNotMatch(failed.stderr, /PRIVATE|bad.json/)
  const interactive = (input) =>
    spawnSync(process.execPath, [tool, '--join'], { cwd, encoding: 'utf8', input })
  assert.equal(interactive('GPU.json\r\n').status, 1)
  assert.equal(readdirSync(cwd).length, 4)
  assert.equal(interactive('GPU.json\r\n' + web + '\r\n').status, 0)
  assert.equal(readdirSync(cwd).length, 5)
})
