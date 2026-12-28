// Private, optional inference service. Only signed-off catalog IDs and numeric
// controls cross this boundary. No URLs, custom prompts or uploaded photographs.
import accents from '../art/accents.json' with { type: 'json' }
import { spawn } from 'node:child_process'
import { crc32 } from 'node:zlib'
import { randomUUID } from 'node:crypto'
import { readFile, realpath } from 'node:fs/promises'
import { resolve, sep } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import camera from '../art/camera.json' with { type: 'json' }
import phrases from '../art/phrases.json' with { type: 'json' }

const root = fileURLToPath(new URL('../', import.meta.url))
const knownAccents = new Map(accents.map(({ code, kind }) => [code, kind]))
const terminal = new Set(['done', 'blocked', 'cancelled', 'invalid', 'failed'])
const MAX_BODY = 4096
const MAX_PNG = 2300000
const TTL = 10 * 60 * 1000
// Cold startup includes a complete digest check of up to 4.56 GiB on disk.
const STARTUP_LIMIT = 10 * 60 * 1000
const RENDER_LIMIT = 12 * 60 * 1000
const cap = (n, upper) => Number.isInteger(n) && n >= 0 && n < upper
const exact = (obj, keys) =>
  obj !== null &&
  typeof obj === 'object' &&
  !Array.isArray(obj) &&
  Object.keys(obj).length === keys.length &&
  keys.every((k) => Object.hasOwn(obj, k))
const kinds = ['face', 'hair', 'outfit', 'pose', 'scene']

export function allowedCards(more = {}) {
  const mapping = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
  if (
    !mapping(more) ||
    Object.entries(more).some(
      ([kind, data]) => ![...kinds, 'cuts', 'views'].includes(kind) || !mapping(data),
    )
  )
    throw Error('Invalid renderer vocabulary')
  const choices = {}
  for (const kind of kinds) {
    choices[kind] = new Set(Object.keys(phrases[kind]))
    for (const key of Object.keys(more[kind] || {})) {
      if (choices[kind].has(key) || !/^[a-zA-Z0-9_-]{1,42}$/.test(key))
        throw Error('Ambiguous renderer card')
      choices[kind].add(key)
    }
  }
  return choices
}

export function rendererHead(settings, book) {
  const capabilities = [
    'photo',
    settings.pose && 'pose',
    settings.adapter && 'adapter',
    settings.phrases && 'custom',
  ]
    .filter(Boolean)
    .join(' ')
  const head = `<meta name="framecue-render" content="${capabilities}">`
  if (!settings.phrases) return head
  // Only validated extension IDs are needed to match a partially installed pack.
  const added = kinds.flatMap((kind) =>
    [...book[kind]]
      .filter((code) => !Object.hasOwn(phrases[kind], code))
      .map((code) => kind + ':' + code),
  )
  return head + `<meta name="framecue-cards" content="${added.join(' ')}">`
}

export function validRequest(job, book, settings) {
  const properties = ['cards', 'parts', 'ratio', 'pass', 'seed', 'view', 'headEdit', 'adapt', 'joints']
  if (job && Object.hasOwn(job, 'accents')) {
    const choices = job.accents
    if (
      !choices ||
      typeof choices !== 'object' ||
      Array.isArray(choices) ||
      !Object.keys(choices).length ||
      !Object.entries(choices).every(([kind, id]) => knownAccents.get(id) === kind)
    )
      return false
    properties.push('accents')
  }
  if (!exact(job, properties)) return false
  const { parts, cards, joints } = job
  if (
    !exact(parts, Object.keys(camera.ranges)) ||
    !Object.entries(camera.ranges).every(([k, n]) => cap(parts[k], n))
  )
    return false
  if (
    !exact(cards, kinds) ||
    !kinds.every((k) => (k === 'pose' && cards[k] === null) || book[k].has(cards[k]))
  )
    return false
  if (
    !cap(job.ratio, camera.crops.length) ||
    typeof job.pass !== 'string' ||
    !Object.hasOwn(camera.passes, job.pass) ||
    !cap(job.seed, 2 ** 31)
  )
    return false
  if (
    !['front', 'hidden', 'back', 'obscured'].includes(job.view) ||
    (job.view === 'obscured' &&
      (/^QU\d{3}$/.test(cards.pose || '')
        ? ![0, 3].includes(parts.frame)
        : parts.angle !== 3 && !/^QP\d{3}$/.test(cards.pose || ''))) ||
    typeof job.headEdit !== 'boolean' ||
    typeof job.adapt !== 'boolean' ||
    (job.adapt && !settings.adapter)
  )
    return false
  return (
    joints === null ||
    Boolean(
      settings.pose &&
        Array.isArray(joints) &&
        joints.length === 18 &&
        joints.filter((p) => p !== null).length >= 3 &&
        joints.every(
          (pt) =>
            pt === null || (Array.isArray(pt) && pt.length === 2 && pt.every((v) => cap(v, 10001))),
        ),
    )
  )
}

function reply(res, code, body) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(body))
}
async function readBody(req) {
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) throw Error('type')
  if (Number(req.headers['content-length']) > MAX_BODY) throw Error('body')
  let bytes = 0
  const chunks = []
  for await (const block of req) {
    bytes += block.length
    if (bytes > MAX_BODY) throw Error('body')
    chunks.push(block)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

function status(job, queue) {
  const position = queue.waiting.indexOf(job)
  return {
    id: job.id,
    state: job.state,
    reason: job.reason,
    step: job.step,
    plan: job.plan,
    ms: job.ms,
    ahead: position < 0 ? 0 : position + Number(!!queue.current),
  }
}
function verifyImage(bytes, job) {
  if (
    job.state !== 'checking' ||
    !job.plan ||
    bytes.length < 57 ||
    bytes.length > MAX_PNG ||
    bytes.toString('hex', 0, 8) !== '89504e470d0a1a0a'
  )
    return false
  const [w, h] = camera.passes[job.request.pass].sizes[job.request.ratio]
  if (
    job.plan.width !== w ||
    job.plan.height !== h ||
    bytes.readUInt32BE(16) !== w ||
    bytes.readUInt32BE(20) !== h
  )
    return false
  let offset = 8,
    body = false
  while (offset + 12 <= bytes.length) {
    const size = bytes.readUInt32BE(offset)
    const tag = bytes.toString('latin1', offset + 4, offset + 8)
    if (offset + size + 12 > bytes.length) return false
    if (crc32(bytes.subarray(offset + 4, offset + 8 + size)) !== bytes.readUInt32BE(offset + 8 + size))
      return false
    if (offset === 8 && (size !== 13 || tag !== 'IHDR')) return false
    if (offset !== 8 && tag === 'IHDR') return false
    if (tag === 'IDAT' && size > 0) body = true
    offset += size + 12
    if (tag === 'IEND') return body && size === 0 && offset === bytes.length
  }
  return false
}
export class RenderQueue {
  constructor(start) {
    this.start = start
    this.waiting = []
    this.jobs = new Map()
    this.ready = false
    this.disposed = false
  }
  launch() {
    if (this.child || this.disposed) return
    let child
    try {
      child = this.start()
    } catch {
      for (const job of this.waiting) this.finish(job, 'failed')
      this.waiting = []
      return
    }
    this.child = child
    this.ready = false
    const failure = () => {
      if (this.child !== child) return
      this.child = null
      this.ready = false
      clearTimeout(this.watch)
      this.watch = null
      this.timeout = null
      for (const job of [this.current, ...this.waiting]) {
        if (job) this.finish(job, job.state === 'stopping' ? 'cancelled' : 'failed')
      }
      this.current = null
      this.waiting = []
      if (child.exitCode === null) child.kill()
    }
    child.on('error', failure)
    child.on('exit', failure)
    child.stdin.on('error', failure)
    child.stdout.on('error', failure)
    createInterface({ input: child.stdout, crlfDelay: Infinity })
      .on('error', failure)
      .on('line', (line) => {
        if (child !== this.child) return
        try {
          if (line.length > MAX_PNG * 1.4) throw Error()
          const message = JSON.parse(line)
          if (message.event === 'ready') {
            if (this.ready) return
            clearTimeout(this.watch)
            this.ready = true
            this.dispatch()
            return
          }
          const job = this.current
          if (!job || job.id !== message.id) return
          if (message.event === 'sampling' || message.event === 'checking') {
            if (job.state !== 'stopping') {
              job.state = message.event
              if (message.plan) job.plan = message.plan
              if (Number.isInteger(message.step)) job.step = message.step
            }
            return
          }
          if (!terminal.has(message.event)) return
          if (job.state === 'stopping') this.finish(job, 'cancelled')
          else if (message.event === 'done') {
            const bytes = Buffer.from(message.png, 'base64')
            if (!verifyImage(bytes, job)) throw Error('Invalid output')
            job.image = bytes
            job.ms = message.ms
            this.finish(job, 'done')
          } else this.finish(job, message.event)
          this.current = null
          clearTimeout(this.watch)
          this.dispatch()
        } catch {
          failure()
        }
      })
    this.timeout = (id) => {
      if (this.child !== child) return
      if (id === undefined) {
        if (this.ready) return
        console.error(
          'FrameCue renderer: startup timed out after 10 minutes. Check disk speed and memory.',
        )
        for (const job of this.waiting) job.reason = 'startup_timeout'
      } else {
        if (this.current?.id !== id) return
        console.error('FrameCue renderer: rendering timed out after 12 minutes.')
        if (this.current.state !== 'stopping') this.current.reason = 'render_timeout'
        for (const job of this.waiting) job.reason = 'worker_stopped'
      }
      failure()
    }
    this.watch = setTimeout(this.timeout, STARTUP_LIMIT)
    this.watch.unref()
  }
  finish(job, state) {
    job.state = state
    delete job.request
    if (state !== 'done') delete job.image
    const id = job.id
    job.expiration = setTimeout(() => this.release(id), TTL)
    job.expiration.unref()
  }
  release(id) {
    const job = this.jobs.get(id)
    if (!job) return
    clearTimeout(job.expiration)
    delete job.expiration
    delete job.request
    delete job.plan
    delete job.image
    this.jobs.delete(id)
  }
  dispatch() {
    if (this.current || !this.waiting.length || this.disposed) return
    this.launch()
    if (!this.ready) {
      if (this.waiting[0]) this.waiting[0].state = 'loading'
      return
    }
    clearTimeout(this.watch)
    const job = (this.current = this.waiting.shift())
    job.state = 'starting'
    this.watch = setTimeout(this.timeout, RENDER_LIMIT, job.id)
    this.watch.unref()
    this.child.stdin.write(JSON.stringify({ id: job.id, request: job.request }) + '\n')
  }
  submit(request) {
    if (this.waiting.length >= 3 || this.disposed) return
    // Bound completed images independently of the expiration timers.
    if (this.jobs.size >= 12) {
      const old = [...this.jobs.values()].find((j) => terminal.has(j.state))
      if (old) this.release(old.id)
    }
    const job = { id: randomUUID(), state: 'queued', request, step: 0 }
    this.jobs.set(job.id, job)
    this.waiting.push(job)
    this.dispatch()
    return job
  }
  remove(job) {
    if (job === this.current) {
      if (job.state !== 'stopping') {
        job.state = 'stopping'
        this.child.stdin.write(JSON.stringify({ id: job.id, cancel: true }) + '\n')
      }
      return
    }
    this.waiting = this.waiting.filter((j) => j !== job)
    this.release(job.id)
    if (!this.ready && this.waiting[0]) this.waiting[0].state = 'loading'
  }
  close() {
    this.disposed = true
    const child = this.child
    this.child = null
    this.ready = false
    this.current = null
    this.waiting = []
    clearTimeout(this.watch)
    this.watch = null
    this.timeout = null
    for (const id of this.jobs.keys()) this.release(id)
    child?.kill()
  }
}

export function endpoint(queue, book, settings) {
  return async (req, res, pathname) => {
    res.setHeader('Cache-Control', 'private, no-store')
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    const source = req.headers.origin
    const site = req.headers['sec-fetch-site']
    if (
      req.headers['x-framecue'] !== '1' ||
      (site && site !== 'same-origin') ||
      (source &&
        source !== settings.origin &&
        source !== 'http://' + req.headers.host &&
        source !== 'https://' + req.headers.host)
    )
      return reply(res, 403, { error: 'origin' })
    if (pathname === '/api/shot' && req.method === 'POST') {
      let data
      try {
        data = await readBody(req)
      } catch {
        return reply(res, 400, { error: 'input' })
      }
      if (!validRequest(data, book, settings)) return reply(res, 422, { error: 'selection' })
      const job = queue.submit(data)
      return job ? reply(res, 202, status(job, queue)) : reply(res, 429, { error: 'busy' })
    }
    const m = pathname.match(/^\/api\/shot\/([a-f0-9-]{36})(\/image)?$/)
    const job = m && queue.jobs.get(m[1])
    if (!job) return reply(res, 404, { error: 'expired' })
    if (req.method === 'DELETE' && !m[2]) {
      queue.remove(job)
      return reply(res, 200, { ok: true })
    }
    if (req.method !== 'GET') return reply(res, 405, { error: 'method' })
    if (!m[2]) return reply(res, 200, status(job, queue))
    if (job.state !== 'done' || !job.image) return reply(res, 409, { error: 'pending' })
    res.writeHead(200, { 'Content-Type': 'image/png', 'Content-Length': job.image.length })
    res.end(job.image)
  }
}

export async function renderer(settings) {
  if (
    !['cpu', 'cuda'].includes(settings.device) ||
    !/^([1-9]|[1-5][0-9]|6[0-4])$/.test(settings.threads)
  )
    throw Error('Use --device cpu or cuda and an integer --threads value between 1 and 64')
  for (const key of ['model', 'adapter', 'phrases'])
    if (settings[key]) {
      const path = await realpath(settings[key])
      if (path === resolve(root, 'dist') || path.startsWith(resolve(root, 'dist') + sep))
        throw Error('Renderer files must be outside dist')
      settings[key] = path
    }
  const book = allowedCards(settings.phrases ? JSON.parse(await readFile(settings.phrases, 'utf8')) : {})
  const args = [
    '-u',
    '-m',
    'renderer.worker',
    '--model',
    settings.model,
    '--device',
    settings.device,
    '--threads',
    settings.threads,
  ]
  if (settings.pose) args.push('--pose')
  if (settings.phrases) args.push('--phrases', settings.phrases)
  if (settings.adapter) args.push('--adapter', settings.adapter)
  const queue = new RenderQueue(() =>
    spawn(settings.python, args, {
      cwd: root,
      env: {
        ...process.env,
        OMP_NUM_THREADS: settings.threads,
        MKL_NUM_THREADS: settings.threads,
        HF_HUB_OFFLINE: '1',
      },
      stdio: ['pipe', 'pipe', 'inherit'],
      windowsHide: true,
    }),
  )
  if (settings.warm) queue.launch()
  return {
    head: rendererHead(settings, book),
    route: endpoint(queue, book, settings),
    close: () => queue.close(),
  }
}
