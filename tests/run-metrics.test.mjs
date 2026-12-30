import { test } from 'node:test'
import assert from 'node:assert/strict'
import { performanceReport, measureRun, runSummary } from '../src/run-metrics.ts'
import { shotSettings } from '../tools/comfy-flow.mjs'

test('local generation measurements count observed queue intervals only, including pause and resume', () => {
  const scope = {},
    secret = 'not an exported field'
  let time = 1784000000000
  const start = time
  const shot = shotSettings({
    mode: 'image',
    positive: secret,
    negative: secret,
    width: 480,
    height: 640,
    steps: 6,
    control: secret,
    checkpoint: secret,
  })
  const job = measureRun(scope, shot, () => time)
  time += 35
  job.observe('pending')
  time += 1200
  job.observe('pending')
  time += 808
  job.pause()
  time += 60000
  job.resume()
  time += 20
  job.observe('pending')
  time += 1000
  job.observe('running')
  time += 10000
  const row = job.finish('done')
  assert.deepEqual(row, {
    startedAt: new Date(start).toISOString(),
    endedAt: new Date(time).toISOString(),
    elapsedMs: time - start,
    queuedMs: 3008,
    resumed: true,
    width: 480,
    height: 640,
    steps: 6,
    mode: 'image',
    guide: 'pose',
    status: 'done',
  })
  assert.match(runSummary(row), /离开窗口/)
  assert.equal(job.finish('failed'), row)
  const report = performanceReport(scope)
  assert.deepEqual(report, { format: 'framecue-perf/1', runs: [row] })
  assert(!JSON.stringify(report).includes(secret))
  assert.equal(performanceReport({}).runs.length, 0)
})
test('record cancellation and recovery, retaining only the last 50 completed runs', () => {
  const scope = {}
  for (let i = 0; i < 53; i++) {
    const task = measureRun(scope, shotSettings({ steps: i, mode: 'text', control: '' }))
    task.finish(i === 50 ? 'failed' : i === 51 ? 'cancelled' : 'done')
  }
  const data = performanceReport(scope)
  assert.equal(data.runs.length, 50)
  assert.equal(data.runs[0].steps, 3)
  assert.deepEqual(
    data.runs.slice(-3).map((r) => r.status),
    ['failed', 'cancelled', 'done'],
  )
  assert(data.runs.every((r) => !r.resumed && r.queuedMs === 0 && r.guide === 'none'))
})
