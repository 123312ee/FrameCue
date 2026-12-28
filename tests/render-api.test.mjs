import assert from 'node:assert/strict'
import { EventEmitter, once } from 'node:events'
import { createServer } from 'node:http'
import { PassThrough } from 'node:stream'
import test from 'node:test'
import { crc32, deflateSync } from 'node:zlib'
import {
  allowedCards,
  endpoint,
  rendererHead,
  RenderQueue,
  validRequest,
} from '../tools/render-server.mjs'
import { fromPreset } from '../src/engine.ts'
import { catalog } from '../src/library.ts'
import { profile, requestFor } from '../src/shoot.ts'

const book = allowedCards()
const options = { pass: 'quick', seed: 42, pose: false, adapt: false }
const request = () => requestFor(fromPreset(0), options).data
const valid = (data, settings = {}) => validRequest(data, book, settings)

test('published recipes send only recognized IDs and numeric controls to the camera', () => {
  for (const { title, recipe } of catalog().recipeBook) {
    for (const pose of [false, true]) {
      const { data, missed } = requestFor(recipe, { ...options, pose })
      assert.deepEqual(missed, [], title)
      assert.ok(valid(data, { pose }), title)
      assert.equal(Array.isArray(data.joints), pose, title)
    }
  }
  const r = fromPreset(0)
  r.subject = r.note = r.propName = 'local example'
  r.edit = { lang: 'en', positive: 'local example', negative: 'local example' }
  r.custom.outfit = { code: 'T01', name: 'Local', zh: 'local example' }
  const { data, missed } = requestFor(r, options)
  assert.deepEqual(missed, ['服装'])
  assert.equal(data.cards.outfit, 'BW0')
  assert.equal(JSON.stringify(data).includes('local example'), false)
  const installed = allowedCards({ outfit: { MATTE: 'blue cotton jacket' } })
  data.cards.outfit = 'MATTE'
  assert.equal(valid(data), false)
  assert.ok(validRequest(data, installed, {}))
  assert.throws(() => allowedCards({ outfit: { T01: 'other' } }))
  assert.throws(() => allowedCards({ outfit: { 'bad code': 'other' } }))
})

test('a partial vocabulary advertises only installed category IDs, never the phrases or paths', () => {
  const settings = { phrases: 'sample.json', pose: true, adapter: 'example.safetensors' }
  const custom = allowedCards({
    scene: { Sample02: 'garden beside a fountain' },
    face: { Sample01: 'arched brows' },
    outfit: { Sample01: 'blue jacket', 'Jacket-B_2': 'gray blazer' },
    cuts: { Sample01: ['jacket', 'jacket collar', 'lapels'] },
    pose: { P01: ['folding a scarf', 'waving'] },
  })
  assert.equal(rendererHead({}, book), '<meta name="framecue-render" content="photo">')
  assert.equal(
    rendererHead(settings, custom),
    '<meta name="framecue-render" content="photo pose adapter custom">' +
      '<meta name="framecue-cards" content="face:Sample01 outfit:Sample01 outfit:Jacket-B_2 pose:P01 scene:Sample02">',
  )
  for (const bad of [
    null,
    [],
    { outfit: null },
    { scene: [] },
    { other: {} },
    { hair: { 'bad"code': 'bob' } },
  ])
    assert.throws(() => allowedCards(bad))
})

test('the API schema is closed at each level and enforces every option boundary', () => {
  const d = request()
  for (const obj of [d, d.cards, d.parts]) {
    obj.extra = 'unrecognized'
    assert.equal(valid(d), false)
    delete obj.extra
    for (const key of Object.keys(obj)) {
      const original = obj[key]
      delete obj[key]
      assert.equal(valid(d), false, key)
      obj[key] = original
    }
  }
  for (const [key, limit] of Object.entries(profile.ranges)) {
    for (const v of [0, limit - 1, -1, limit, 0.5, '0', null, true]) {
      const parts = { ...d.parts, [key]: v }
      assert.equal(valid({ ...d, parts }), v === 0 || v === limit - 1, key)
    }
  }
  for (const seed of [0, 2 ** 31 - 1]) {
    for (const pass of Object.keys(profile.passes))
      for (const view of ['front', 'back', 'hidden'])
        assert.ok(valid({ ...d, seed, view, pass, ratio: profile.crops.length - 1 }))
  }
  for (const patch of [
    { seed: -1 },
    { seed: 2 ** 31 },
    { seed: 0.1 },
    { ratio: profile.crops.length },
    { ratio: -1 },
    { pass: 'medium' },
    { view: 'side' },
    { headEdit: 'true' },
    { cards: { ...d.cards, outfit: d.cards.face } },
    { cards: { ...d.cards, scene: null } },
    { parts: [] },
    { cards: null },
    { adapt: true },
  ])
    assert.equal(valid({ ...d, ...patch }), false)
  assert.ok(valid({ ...d, cards: { ...d.cards, pose: null } }))
  assert.ok(valid({ ...d, adapt: true }, { adapter: true }))
})

test('pose guidance requires a supported server and 18 bounded optional points', () => {
  const points = [[0, 10000], [5000, 5000], [10000, 0], ...Array(15).fill(null)]
  const d = { ...request(), joints: points }
  assert.equal(valid(d), false)
  assert.ok(valid(d, { pose: true }))
  for (const joints of [
    points.slice(1),
    [...points, null],
    points.with(0, null),
    points.with(0, [1]),
    points.with(1, [1, 2, 3]),
    points.with(0, [-1, 2]),
    points.with(0, [2, 10001]),
    points.with(1, [1.5, 2]),
    points.with(1, ['3', 4]),
  ])
    assert.equal(valid({ ...d, joints }, { pose: true }), false)
})

// Exercise the actual line protocol with in-memory pipes. No Python, model,
// private collection, saved image or fixed port is needed by these tests.
class Worker extends EventEmitter {
  stdin = new PassThrough()
  stdout = new PassThrough()
  exitCode = null
  commands = []
  constructor() {
    super()
    this.stdin.on('data', (chunk) => this.commands.push(JSON.parse(chunk.toString())))
  }
  send(event, job, fields = {}) {
    if (this.exitCode !== null) return
    this.stdout.write(JSON.stringify({ event, id: job?.id, ...fields }) + '\n')
  }
  kill() {
    this.exitCode = 1
    this.stdout.end()
    this.emit('exit', 1)
  }
}
function harness(t) {
  const workers = []
  const queue = new RenderQueue(() => {
    const worker = new Worker()
    workers.push(worker)
    return worker
  })
  t.after(() => queue.close())
  return { queue, workers }
}

function planFor(data) {
  const mode = profile.passes[data.pass]
  const [width, height] = mode.sizes[data.ratio]
  return {
    text: 'blue jacket',
    negative: 'text',
    tokens: 2,
    omitted: [],
    width,
    height,
    steps: mode.steps,
  }
}
const plan = planFor(request())

// Synthetic RGB fixture with valid PNG structure and checksums.
function png({ width, height }, empty = false) {
  function chunk(type, bytes) {
    const out = Buffer.alloc(12 + bytes.length)
    out.writeUInt32BE(bytes.length)
    out.write(type, 4)
    bytes.copy(out, 8)
    out.writeUInt32BE(crc32(out.subarray(4, -4)), out.length - 4)
    return out
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width)
  header.writeUInt32BE(height, 4)
  header[8] = 8
  header[9] = 2
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', header),
    chunk('IDAT', empty ? Buffer.alloc(0) : deflateSync(Buffer.alloc((1 + width * 3) * height))),
    chunk('IEND', Buffer.alloc(0)),
  ])
}
const rgb = png(plan)
const image = { png: rgb.toString('base64'), ms: 42 }

async function loopback(t, settings = {}) {
  const { queue, workers } = harness(t)
  const serve = endpoint(queue, book, settings)
  const server = createServer((req, res) => serve(req, res, req.url))
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => {
    server.closeAllConnections()
    server.close()
  })
  const origin = 'http://127.0.0.1:' + server.address().port
  const send = (path = '', method = 'GET', body, headers = {}) =>
    fetch(origin + '/api/shot' + path, {
      method,
      body,
      redirect: 'error',
      headers: { origin, 'X-FrameCue': '1', 'Content-Type': 'application/json', ...headers },
    })
  const submit = async () => {
    const res = await send('', 'POST', JSON.stringify(request()))
    assert.equal(res.status, 202)
    return res.json()
  }
  return { send, submit, workers, queue }
}

test('loopback rejects wrong sources, media types, malformed bodies and unlisted fields before dispatch', async (t) => {
  const { send, workers } = await loopback(t)
  const raw = JSON.stringify(request())
  for (const [status, body, headers] of [
    [403, raw, { 'X-FrameCue': '' }],
    [403, raw, { origin: 'null' }],
    [403, raw, { origin: 'http://127.0.0.1:1' }],
    [403, raw, { 'Sec-Fetch-Site': 'cross-site' }],
    [400, raw, { 'Content-Type': 'text/plain' }],
    [400, '{'],
    [400, raw.padEnd(4097)],
    [422, JSON.stringify({ ...request(), note: 'only a fixture' })],
  ]) {
    const res = await send('', 'POST', body, headers)
    assert.equal(res.status, status)
    assert.match(res.headers.get('cache-control'), /no-store/)
    assert.equal(res.headers.get('cross-origin-resource-policy'), 'same-origin')
    assert.equal(typeof (await res.json()).error, 'string')
  }
  assert.equal(workers.length, 0)
})

test('configured proxy origin and a 4096-byte JSON body are accepted together', async (t) => {
  // Origin is a header only. The HTTP request stays on the loopback listener.
  const origin = 'https://preview.example.test'
  const { send, workers } = await loopback(t, { origin })
  const body = JSON.stringify(request()).padEnd(4096)
  const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Sec-Fetch-Site': 'same-origin' }
  const denied = await send('', 'POST', body, { ...headers, origin: origin + ':1234' })
  assert.equal(denied.status, 403)
  assert.equal(workers.length, 0)
  const accepted = await send('', 'POST', body, { ...headers, origin })
  assert.equal(accepted.status, 202)
  const job = await accepted.json()
  workers[0].send('ready')
  assert.deepEqual(workers[0].commands, [{ id: job.id, request: request() }])
})

test('a loading job counts once, cancelled waiters disappear and capacity is released', async (t) => {
  const { send, submit, workers } = await loopback(t)
  const first = await submit()
  const second = await submit()
  const third = await submit()
  assert.equal(first.state, 'loading')
  assert.equal(second.state, 'queued')
  assert.equal(second.ahead, 1)
  assert.equal(third.ahead, 2)
  assert.equal((await send('', 'POST', JSON.stringify(request()))).status, 429)
  assert.equal((await send('/' + first.id, 'DELETE')).status, 200)
  assert.equal((await send('/' + first.id)).status, 404)
  assert.equal((await (await send('/' + second.id)).json()).state, 'loading')
  const worker = workers[0]
  assert.deepEqual(worker.commands, [])
  worker.send('ready')
  assert.deepEqual(worker.commands, [{ id: second.id, request: request() }])
  assert.equal((await (await send('/' + third.id)).json()).ahead, 1)
  await send('/' + third.id, 'DELETE')
  const next = await submit()
  assert.equal(next.ahead, 1)
  worker.send('failed', second)
  assert.deepEqual(
    worker.commands.map((x) => x.id),
    [second.id, next.id],
  )
})

function sample(worker, job, expected = plan) {
  worker.send('sampling', job, { plan: expected, step: 0 })
  for (let i = 1; i <= expected.steps; i++) worker.send('sampling', job, { step: i })
}

test('only the checked, completed job returns a PNG, and DELETE removes it', async (t) => {
  const { send, submit, workers } = await loopback(t)
  const job = await submit()
  const worker = workers[0]
  const path = '/' + job.id
  const file = path + '/image'
  assert.equal((await send(file)).status, 409)
  worker.send('ready')
  worker.send('done', { id: 'unrelated' }, image)
  assert.equal((await send(file)).status, 409)
  sample(worker, job)
  const progress = await (await send(path)).json()
  assert.equal(progress.state, 'sampling')
  assert.equal(progress.step, plan.steps)
  assert.equal(progress.plan.width, plan.width)
  assert.equal((await send(file)).status, 409)
  worker.send('checking', job)
  assert.equal((await send(file)).status, 409)
  worker.send('done', job, image)
  const complete = await (await send(path)).json()
  assert.equal(complete.state, 'done')
  assert.equal(complete.ms, image.ms)
  for (const k of ['image', 'png', 'request']) assert.equal(Object.hasOwn(complete, k), false)
  const response = await send(file)
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('content-type'), 'image/png')
  assert.equal(Number(response.headers.get('content-length')), rgb.length)
  assert.match(response.headers.get('cache-control'), /no-store/)
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), rgb)
  assert.equal((await send(file, 'DELETE')).status, 405)
  assert.equal((await send(path, 'DELETE')).status, 200)
  assert.equal((await send(file)).status, 404)
})

test('cancelling active work sends one command and a late completion cannot restore its image', async (t) => {
  const { send, submit, workers } = await loopback(t)
  const job = await submit()
  const worker = workers[0]
  worker.send('ready')
  const next = await submit()
  sample(worker, job)
  worker.send('checking', job)
  const path = '/' + job.id
  for (let i = 0; i < 2; i++) assert.equal((await send(path, 'DELETE')).status, 200)
  assert.deepEqual(worker.commands.slice(1), [{ id: job.id, cancel: true }])
  worker.send('done', job, image)
  assert.equal((await (await send(path)).json()).state, 'cancelled')
  assert.equal((await send(path + '/image')).status, 409)
  assert.equal(worker.commands.at(-1).id, next.id)
  worker.send('done', job, image)
  assert.equal((await (await send('/' + next.id)).json()).state, 'starting')
})

test('non-success terminal states never publish image bytes', async (t) => {
  const { send, submit, workers } = await loopback(t)
  for (const state of ['blocked', 'cancelled', 'invalid', 'failed']) {
    const job = await submit()
    const worker = workers[0]
    if (job.state === 'loading') worker.send('ready')
    sample(worker, job)
    worker.send('checking', job)
    worker.send(state, job, image)
    const path = '/' + job.id
    assert.equal((await (await send(path)).json()).state, state)
    assert.equal((await send(path + '/image')).status, 409)
  }
})

test('both rendering passes accept a complete RGB PNG for every published crop', (t) => {
  const { queue, workers } = harness(t)
  for (const pass of Object.keys(profile.passes)) {
    for (const ratio of profile.crops.keys()) {
      const data = { ...request(), pass, ratio }
      const expected = planFor(data)
      const bytes = png(expected)
      const job = queue.submit(data)
      const worker = workers[0]
      if (job.state === 'loading') worker.send('ready')
      sample(worker, job, expected)
      worker.send('checking', job)
      worker.send('done', job, { png: bytes.toString('base64'), ms: 1 })
      assert.equal(job.state, 'done', pass + '/' + ratio)
      assert.deepEqual(job.image, bytes)
    }
  }
})

test('incomplete, out-of-order or incorrectly sized worker results fail closed', async (t) => {
  const other = planFor({ ...request(), ratio: (request().ratio + 1) % profile.crops.length })
  const wrongPass = planFor({ ...request(), pass: 'fine' })
  function damaged(offset) {
    const bytes = Buffer.from(rgb)
    bytes[offset] ^= 1
    return bytes
  }
  for (const [name, bytes, expected = plan, checked = true] of [
    ['missing plan', rgb, null],
    ['no check phase', rgb, plan, false],
    ['wrong signature', Buffer.alloc(128)],
    ['header only', rgb.subarray(0, 33)],
    ['damaged IHDR checksum', damaged(29)],
    ['damaged IDAT payload', damaged(41)],
    ['damaged IEND checksum', damaged(rgb.length - 1)],
    ['empty IDAT', png(plan, true)],
    ['missing IEND', rgb.subarray(0, -12)],
    ['trailing bytes', Buffer.concat([rgb, Buffer.alloc(1)])],
    ['wrong dimensions', png(other)],
    ['another crop in both plan and image', png(other), other],
    ['another pass in both plan and image', png(wrongPass), wrongPass],
  ]) {
    await t.test(name, (sub) => {
      const { queue, workers } = harness(sub)
      const job = queue.submit(request())
      const worker = workers[0]
      worker.send('ready')
      if (expected) sample(worker, job, expected)
      if (checked) worker.send('checking', job)
      worker.send('done', job, { png: bytes.toString('base64'), ms: 1 })
      assert.equal(job.state, 'failed')
      assert.equal(job.image, undefined)
      assert.equal(job.request, undefined)
    })
  }
})

test('worker exits, pipe errors and malformed replies release the queue for a new worker', async (t) => {
  const failure = () => new Error('mock worker stopped')
  for (const [name, stop] of [
    ['exit', (child) => child.kill()],
    ['process error', (child) => child.emit('error', failure())],
    ['input error', (child) => child.stdin.emit('error', failure())],
    ['output error', (child) => child.stdout.emit('error', failure())],
    ['malformed reply', (child) => child.stdout.write('incomplete\n')],
  ]) {
    await t.test(name, (sub) => {
      const { queue, workers } = harness(sub)
      const current = queue.submit(request())
      workers[0].send('ready')
      const waiting = queue.submit(request())
      stop(workers[0])
      for (const job of [current, waiting]) {
        assert.equal(job.state, 'failed')
        assert.equal(job.request, undefined)
        assert.equal(job.image, undefined)
      }
      const retry = queue.submit(request())
      assert.equal(workers.length, 2)
      assert.equal(retry.state, 'loading')
      workers[0].emit('exit', 1)
      workers[1].send('ready')
      assert.equal(workers[1].commands[0].id, retry.id)
      queue.close()
      assert.equal(queue.jobs.size, 0)
      assert.equal(queue.submit(request()), undefined)
    })
  }
})

test('a synchronous worker start failure cannot strand a job ahead of the next request', (t) => {
  const child = new Worker()
  let attempts = 0
  const queue = new RenderQueue(() => {
    if (!attempts++) throw Error('model unavailable')
    return child
  })
  t.after(() => queue.close())
  const initial = queue.submit(request())
  if (initial) assert.equal(initial.state, 'failed')
  assert.equal(queue.waiting.length, 0)
  const next = queue.submit(request())
  child.send('ready')
  assert.equal(child.commands[0].id, next.id)
})

const startupLimit = 10 * 60 * 1000
const renderLimit = 12 * 60 * 1000

test('a slow cold start hands off to a fresh render deadline and leaves a ready worker idle', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { queue, workers } = harness(t)
  queue.launch()
  t.mock.timers.tick(startupLimit - 1)
  const job = queue.submit(request())
  assert.equal(job.state, 'loading')
  workers[0].send('ready')
  t.mock.timers.tick(renderLimit - 1)
  assert.equal(job.state, 'starting')
  workers[0].send('ready')
  assert.equal(workers[0].commands.length, 1)
  sample(workers[0], job)
  workers[0].send('checking', job)
  workers[0].send('done', job, image)
  assert.equal(job.state, 'done')
  t.mock.timers.tick(renderLimit + 1)
  const next = queue.submit(request())
  assert.equal(workers.length, 1)
  assert.equal(workers[0].commands[1].id, next.id)
})

test('prewarming with no requests has a deadline only until ready', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { queue, workers } = harness(t)
  const log = t.mock.method(console, 'error', () => {})
  queue.launch()
  t.mock.timers.tick(startupLimit)
  assert.equal(workers[0].exitCode, 1)
  assert.match(log.mock.calls[0].arguments[0], /startup.*10 minutes/)
  queue.launch()
  workers[1].send('ready')
  t.mock.timers.tick(startupLimit + 1)
  assert.equal(workers[1].exitCode, null)
  assert.equal(log.mock.callCount(), 1)
})

test('a startup timeout fails all waiters, reports the cause and allows a clean retry', async (t) => {
  const { queue, workers, send } = await loopback(t)
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const log = t.mock.method(console, 'error', () => {})
  const first = queue.submit(request())
  t.mock.timers.tick(startupLimit - 1)
  assert.equal(first.state, 'loading')
  const second = queue.submit(request())
  t.mock.timers.tick(1)
  assert.equal(log.mock.callCount(), 1)
  assert.equal(workers[0].exitCode, 1)
  for (const job of [first, second]) {
    assert.equal(job.state, 'failed')
    assert.equal(job.reason, 'startup_timeout')
    assert.equal(job.request, undefined)
  }
  t.mock.timers.reset()
  const response = await send('/' + first.id)
  assert.equal((await response.json()).reason, 'startup_timeout')
  const retry = queue.submit(request())
  workers[0].emit('exit', 1)
  workers[1].send('ready')
  assert.equal(workers[1].commands[0].id, retry.id)
  assert.equal(retry.reason, undefined)
})

test('a hung render distinguishes active and waiting jobs without restarting on duplicate ready', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { queue, workers } = harness(t)
  const log = t.mock.method(console, 'error', () => {})
  const active = queue.submit(request())
  workers[0].send('ready')
  const waiting = queue.submit(request())
  t.mock.timers.tick(renderLimit - 1)
  workers[0].send('ready')
  t.mock.timers.tick(1)
  assert.equal(active.state, 'failed')
  assert.equal(active.reason, 'render_timeout')
  assert.equal(waiting.state, 'failed')
  assert.equal(waiting.reason, 'worker_stopped')
  assert.match(log.mock.calls[0].arguments[0], /rendering.*12 minutes/)
  assert.equal(workers[0].exitCode, 1)
})

test('a cancelled job stays cancelled if the worker never responds', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { queue, workers } = harness(t)
  t.mock.method(console, 'error', () => {})
  const job = queue.submit(request())
  workers[0].send('ready')
  queue.remove(job)
  t.mock.timers.tick(renderLimit)
  assert.equal(job.state, 'cancelled')
  assert.equal(job.reason, undefined)
  assert.equal(job.image, undefined)
  assert.equal(workers[0].exitCode, 1)
})

test('the ten-minute image lifetime begins at completion, not submission', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { queue, workers } = harness(t)
  const job = queue.submit(request())
  const worker = workers[0]
  worker.send('ready')
  const ttl = 10 * 60 * 1000
  t.mock.timers.tick(ttl + 1)
  assert.ok(queue.jobs.has(job.id))
  sample(worker, job)
  worker.send('checking', job)
  worker.send('done', job, image)
  t.mock.timers.tick(ttl - 1)
  assert.equal(queue.jobs.get(job.id).state, 'done')
  t.mock.timers.tick(2)
  assert.equal(queue.jobs.has(job.id), false)
  released(job)
})

function released(job) {
  for (const key of ['request', 'plan', 'image', 'expiration'])
    assert.equal(Object.hasOwn(job, key), false, key)
}

function finishImage(queue, workers) {
  const job = queue.submit(request())
  const worker = workers[0]
  if (job.state === 'loading') worker.send('ready')
  sample(worker, job)
  worker.send('checking', job)
  worker.send('done', job, image)
  assert.equal(job.state, 'done')
  assert.deepEqual(job.image, rgb)
  return job
}

test('removing a finished job cancels its expiration and drops all payload references', (t) => {
  const { queue, workers } = harness(t)
  const job = finishImage(queue, workers)
  const timer = job.expiration
  assert.ok(timer)
  const clear = t.mock.method(globalThis, 'clearTimeout')
  queue.remove(job)
  assert.ok(clear.mock.calls.some((call) => call.arguments[0] === timer))
  assert.equal(queue.jobs.has(job.id), false)
  released(job)
})

test('the thirteenth result immediately releases the oldest image before expiry', (t) => {
  const { queue, workers } = harness(t)
  const results = Array.from({ length: 13 }, () => finishImage(queue, workers))
  assert.deepEqual(
    [...queue.jobs.keys()],
    results.slice(1).map((job) => job.id),
  )
  released(results[0])
  assert.ok(results.slice(1).every((job) => job.image && job.plan))
})

test('closing releases completed, active and queued work even before the worker exits', (t) => {
  const { queue, workers } = harness(t)
  const done = finishImage(queue, workers)
  const worker = workers[0]
  const active = queue.submit(request())
  sample(worker, active)
  const pending = queue.submit(request())
  const stopped = t.mock.method(worker, 'kill', () => true)
  queue.close()
  assert.equal(stopped.mock.callCount(), 1)
  assert.equal(queue.jobs.size, 0)
  assert.equal(queue.current, null)
  assert.deepEqual(queue.waiting, [])
  for (const job of [done, active, pending]) released(job)
  worker.send('done', active, image)
  worker.emit('exit', 1)
  queue.close()
  assert.equal(stopped.mock.callCount(), 1)
  assert.equal(queue.jobs.size, 0)
  released(active)
})

test('a partial custom vocabulary only recognizes codes advertised for that category', () => {
  const recipe = fromPreset(0)
  const item = { code: 'EXTRA', name: 'Other shirt', zh: '蓝色衬衫' }
  recipe.custom.outfit = item
  const custom = { entries: [{ kind: 'outfit', data: item }], examples: [] }
  for (const installed of [new Set(), new Set(['hair:EXTRA'])]) {
    const fallback = requestFor(recipe, options, custom, installed)
    assert.deepEqual(fallback.missed, ['服装'])
    assert.equal(fallback.data.cards.outfit, 'BW0')
  }
  const matched = requestFor(recipe, options, custom, new Set(['outfit:EXTRA']))
  assert.deepEqual(matched.missed, [])
  assert.equal(matched.data.cards.outfit, 'EXTRA')
  assert.ok(!JSON.stringify(matched.data).includes('蓝色'))
})
