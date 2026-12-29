// Deterministic local transport fixture. Its PNG is a solid color, not a generated photo.
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { crc32, deflateSync } from 'node:zlib'
import { createComfyBridge } from '../tools/comfy-server.mjs'

export function png(width, height, alpha = true) {
  const chunk = (name, data) => {
    const bytes = Buffer.alloc(data.length + 12)
    bytes.writeUInt32BE(data.length)
    bytes.write(name, 4)
    data.copy(bytes, 8)
    bytes.writeUInt32BE(crc32(bytes.subarray(4, -4)), bytes.length - 4)
    return bytes
  }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(width)
  head.writeUInt32BE(height, 4)
  head[8] = 8
  head[9] = alpha ? 6 : 2
  const line = width * (alpha ? 4 : 3) + 1,
    raw = Buffer.alloc(line * height)
  const pix = Buffer.from(alpha ? [55, 122, 161, 252] : [55, 122, 161])
  for (let row = 0; row < height; row++) raw.fill(pix, row * line + 1, row * line + line)
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', head),
    chunk('tEXt', Buffer.from('prompt\0do not pass this metadata')),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}
async function serve(fn) {
  const server = createServer(fn)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  return server
}
export async function fixture(options = {}, fallback) {
  const prompts = [],
    calls = [],
    uploads = []
  const phases = new Map()
  let last
  const engine = await serve(async (req, res) => {
    const url = new URL(req.url, 'http://localhost')
    const path = url.pathname
    let bytes = []
    for await (const chunk of req) bytes.push(chunk)
    const raw = Buffer.concat(bytes)
    const payload =
      req.headers['content-type'] === 'application/json' ? JSON.parse(raw.toString()) : null
    calls.push({ path, payload })
    const send = (obj, status = 200) => {
      res.writeHead(status, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(obj))
    }
    if (path === '/system_stats')
      return send({
        system: { comfyui_version: 'fixture', pytorch_version: 'fixture', argv: ['not-for-export'] },
        devices: [
          options.cuda
            ? { name: 'Mock CUDA adapter', type: 'cuda', vram_total: 8 * 2 ** 30, vram_free: 2 ** 30 }
            : { name: 'mock device', type: 'cpu', vram_total: 1234 },
        ],
      })
    if (path.startsWith('/object_info/')) {
      const key = path.split('/').pop()
      const table = {
        CheckpointLoaderSimple: [
          'ckpt_name',
          ['sdxl_mock.safetensors', 'sd15_mock.safetensors', '../no'],
        ],
        VAELoader: ['vae_name', ['vae.safetensors']],
        ControlNetLoader: ['control_net_name', ['pose.safetensors', 'depth.safetensors']],
        LoraLoader: ['lora_name', ['wardrobe\\linen.safetensors']],
        UpscaleModelLoader: ['model_name', ['2x.pth']],
      }
      if (options.kit) {
        table.CheckpointLoaderSimple[1].push('Realistic_Vision_V6.0_NV_B1_fp16.safetensors')
        table.VAELoader[1].push('FrameCue-VAE.safetensors')
        table.LoraLoader[1].push('FrameCue-LCM15.safetensors')
        table.ControlNetLoader[1].push('FrameCue-OpenPose.safetensors')
      }
      const [name, values] = table[key] || []
      if (!name) return send({}, 404)
      return send({ [key]: { input: { required: { [name]: [values] } } } })
    }
    if (path === '/upload/image') {
      const name = raw.toString('latin1').match(/filename="([^"]+)"/)?.[1]
      uploads.push({ name, raw })
      return send({ name, subfolder: '', type: 'input' })
    }
    if (path === '/prompt') {
      last = randomUUID()
      prompts.push(payload.prompt)
      phases.set(last, options.initial || 'done')
      return send({ prompt_id: last })
    }
    if (path === '/queue') {
      if (payload?.delete) payload.delete.forEach((id) => phases.delete(id))
      const forPhase = (p) => [...phases.keys()].filter((k) => phases.get(k) === p).map((k) => [0, k])
      return send({ queue_running: forPhase('running'), queue_pending: forPhase('pending') })
    }
    if (path.startsWith('/api/jobs/') && path.endsWith('/cancel')) {
      const id = path.split('/')[3]
      if (options.legacy) return send({}, 404)
      const cancelled = phases.get(id) === 'running' || phases.get(id) === 'pending'
      if (cancelled) phases.delete(id)
      return send({ cancelled })
    }
    if (path.startsWith('/history/')) {
      const id = path.split('/').pop()
      const state = phases.get(id)
      if (state === 'failed')
        return send({
          [id]: {
            status: {
              status_str: 'error',
              messages: [
                [
                  'execution_error',
                  { exception_type: 'OutOfMemoryError', exception_message: 'private traceback' },
                ],
              ],
            },
          },
        })
      if (state !== 'done') return send({})
      const g = prompts.at(-1)
      const filename = g['19'].inputs.filename_prefix.split('/')[1] + '_00001_.png'
      return send({
        [id]: {
          outputs: {
            19: {
              images: [
                { type: 'output', subfolder: options.foreign ? 'Elsewhere' : 'FrameCue', filename },
              ],
            },
          },
        },
      })
    }
    if (path === '/view') {
      const g = prompts.at(-1),
        shape = (g['18'] || g['9'] || g['11']).inputs
      res.writeHead(200, { 'Content-Type': 'image/png' })
      return res.end(png(shape.width, shape.height, false))
    }
    if (path === '/free') return send({})
    send({}, 404)
  })
  const bridge = createComfyBridge({ port: engine.address().port, host: options.host })
  const web = await serve((req, res) =>
    req.url.startsWith('/api/comfy/') || !fallback ? bridge.route(req, res) : fallback(req, res),
  )
  const origin = 'http://127.0.0.1:' + web.address().port
  const post = (action, data = {}, headers = {}) =>
    fetch(origin + '/api/comfy/' + action, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-FrameCue-Comfy': '1',
        Origin: origin,
        ...headers,
      },
      body: JSON.stringify(data),
    })
  return {
    phases,
    latest: () => last,
    origin,
    prompts,
    calls,
    uploads,
    post,
    close: () => {
      web.close()
      web.closeAllConnections()
      engine.close()
      engine.closeAllConnections()
    },
  }
}
