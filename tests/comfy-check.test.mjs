import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checkOptions, exercise, summarize } from '../tools/comfy-check.mjs'
import { fixture } from './comfy-fixture.mjs'

test('hardware check runs only against one local port, with a bounded count', () => {
  assert.deepEqual(checkOptions([]), { port: 17382, count: 1, cpu: false })
  assert.deepEqual(checkOptions(['--count', '20', '--port', '19010', '--allow-cpu']), {
    port: 19010,
    count: 20,
    cpu: true,
  })
  for (const args of [
    ['--count', '0'],
    ['--count', '21'],
    ['--port', '0'],
    ['--port', '1234@host'],
    ['--port', '88888'],
    ['--url', 'http://localhost'],
  ]) {
    assert.throws(() => checkOptions(args))
  }
})
test('memory and timing report separates the first image and excludes unavailable counters', () => {
  const rows = [
    { durationMs: 2100, minSampledGpuFreeMiB: 500, gpuFreeMiB: 900 },
    { durationMs: 650, minSampledGpuFreeMiB: 480, gpuFreeMiB: 850 },
    { durationMs: 600, minSampledGpuFreeMiB: 450, gpuFreeMiB: 870 },
  ]
  assert.deepEqual(summarize(rows), {
    completed: 3,
    firstMs: 2100,
    repeatMedianMs: 625,
    minSampledGpuFreeMiB: 450,
    repeatGpuFreeDeltaMiB: 20,
  })
  assert.equal(summarize([{ durationMs: 32 }]).minSampledGpuFreeMiB, null)
})
test('CPU tests require explicit opt-in and never imply CUDA memory was measured', async (t) => {
  const f = await fixture({ kit: true })
  t.after(f.close)
  const port = Number(new URL(f.origin).port)
  const blocked = await exercise({ port, count: 1, cpu: false })
  assert.equal(blocked.ok, false)
  assert.equal(f.prompts.length, 0)
  assert.match(blocked.error, /CUDA/)
  const report = await exercise({ port, count: 2, cpu: true })
  assert.ok(report.ok, report.error)
  assert.equal(report.summary.completed, 2)
  assert.equal(report.summary.minSampledGpuFreeMiB, null)
  assert.equal(report.unloadRequestAccepted, true)
  assert.equal(f.calls.filter((c) => c.path === '/free').length, 1)
  assert.equal(f.prompts[0][13].inputs.sampler_name, 'lcm')
  assert.deepEqual(
    f.prompts.map((g) => g[13].inputs.seed),
    [803000, 803001],
  )
  assert.doesNotMatch(JSON.stringify(report), /safetensors|argv|localhost|not-for-export|landscape/)
})
test('device check stops after first GPU failure and still requests idle unloading', async (t) => {
  const f = await fixture({ kit: true, initial: 'failed', cuda: true })
  t.after(f.close)
  const port = Number(new URL(f.origin).port)
  const report = await exercise({ port, count: 20, cpu: false })
  assert.equal(report.ok, false)
  assert.equal(report.engine.deviceType, 'cuda')
  assert.equal(report.summary.completed, 0)
  assert.equal(f.prompts.length, 1)
  assert.match(report.error, /显存/)
  assert.equal(report.unloadRequestAccepted, true)
})
