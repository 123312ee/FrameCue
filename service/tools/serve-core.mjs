// Static distribution server. Uploaded files are handled entirely inside browsers.
import { createServer } from 'node:http'
import { createReadStream } from 'node:fs'
import { readFile, realpath, stat } from 'node:fs/promises'
import { pipeline } from 'node:stream/promises'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createWriter } from './writer-core.mjs'
import { createComfyBridge } from './comfy-server-core.mjs'
import { imageFiles } from './collection-files.mjs'

// The interactive agent runs separately. Keep these out of the web service
// and its optional renderer even if both were launched from the same shell.
delete process.env.QWEN_TOKEN_PLAN_API_KEY
delete process.env.QWEN_TOKEN_PLAN_APIKEY

function arg(name, fallback) {
  const n = process.argv.indexOf('--' + name)
  if (n < 0) return fallback
  if (!process.argv[n + 1] || process.argv[n + 1].startsWith('--'))
    throw new Error('Missing value for --' + name)
  return process.argv[n + 1]
}
const directory = await realpath(fileURLToPath(new URL('../dist/', import.meta.url)))
const port = Number(arg('port', process.env.PORT || '3000'))
const host = arg('host', process.env.HOST || '127.0.0.1')
const types = {
  '.js': 'text/javascript; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.tif': 'image/tiff',
  '.tiff': 'image/tiff',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.wasm': 'application/wasm',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.json': 'application/json',
  '.jsonl': 'application/x-ndjson; charset=utf-8',
  '.zip': 'application/zip',
}
async function inside(root, path) {
  const actual = await realpath(resolve(root, path))
  if (!actual.startsWith(root + sep)) throw Error('invalid path')
  return actual
}
// A phone can resume an interrupted ZIP without buffering the entire archive
// in the same process as the camera queue. Unknown range units, multipart
// requests and stale validators intentionally fall back to a full response.
function downloadRange(req, res, meta) {
  const { size, mtime } = meta
  const date = mtime.toUTCString()
  res.setHeader('Last-Modified', date)
  res.setHeader('Accept-Ranges', 'bytes')
  res.setHeader('Content-Disposition', 'attachment')
  const guard = req.headers['if-range']
  if (req.method !== 'GET' || (guard && guard !== date)) return
  const match = /^bytes=(\d*)-(\d*)$/i.exec(req.headers.range || '')
  if (!match || !(match[1] || match[2])) return
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]))
  const end = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1
  if (start > end || start >= size) {
    res.setHeader('Content-Range', 'bytes */' + size)
    res.statusCode = 416
    return null
  }
  res.statusCode = 206
  res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`)
  return { start, end }
}
const extra = arg('collection', '')
const listed = new Map()
if (extra) {
  const base = await realpath(extra)
  const manifest = await inside(base, 'manifest.json')
  const info = JSON.parse(await readFile(manifest, 'utf8'))
  if (info.format !== 'framecue-pack/1' || !Array.isArray(info.entries))
    throw Error('Not a FrameCue collection')
  listed.set('/collection/manifest.json', manifest)
  for (const file of imageFiles(info)) {
    listed.set('/collection/' + file, await inside(base, file))
  }
  console.log('Serving the selected collection. Use only on trusted networks or behind authentication.')
}
const model = arg('model', '')
const writer = createWriter({
  host,
  exe: arg('writer', ''),
  file: arg('writer-model', ''),
  projector: arg('writer-vision', ''),
  external: Number(arg('writer-port', '0')),
  alias: arg('writer-id', ''),
})
const comfy = createComfyBridge({ host, port: Number(arg('comfy-port', '8188')) })
const camera = model
  ? await (
      await import('./render-server.mjs')
    ).renderer({
      model,
      pose: process.argv.includes('--pose'),
      warm: process.argv.includes('--warm'),
      adapter: arg('adapter', ''),
      phrases: arg('phrases', ''),
      origin: arg('public-origin', ''),
      python: arg('python', 'python3'),
      device: arg('device', 'cpu'),
      threads: arg('threads', '4'),
    })
  : null
if (camera) console.log('FrameCue camera enabled. Keep this service private or behind authentication.')
const server = createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
  res.setHeader('Cache-Control', extra || camera ? 'private, no-store' : 'no-cache')
  if (req.url.startsWith('/api/writer/')) return await writer.route(req, res)
  if (req.url.startsWith('/api/comfy/')) return await comfy.route(req, res)
  if (camera && req.url.startsWith('/api/')) {
    try {
      return await camera.route(req, res, new URL(req.url, 'http://localhost').pathname)
    } catch {
      if (!res.headersSent) res.writeHead(500)
      return res.end()
    }
  }
  if (!['GET', 'HEAD'].includes(req.method)) {
    res.writeHead(405)
    return res.end()
  }
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
    if (path.includes('\\') || path.includes('\0')) throw Error('invalid path')
    const file =
      listed.get(path) || (await inside(directory, '.' + (path === '/' ? '/core.html' : path)))
    const meta = await stat(file)
    if (!meta.isFile()) throw Error('not a file')
    res.setHeader(
      'Content-Type',
      types[extname(file)] ||
        (path === '/LICENSE' ? 'text/plain; charset=utf-8' : 'application/octet-stream'),
    )
    if (file === resolve(directory, 'core.html')) {
      const head =
        '<meta name="framecue-local" content="bridge">' +
        (extra ? '<meta name="framecue-collection" content="enabled">' : '') +
        (camera?.head || '')
      const data = Buffer.from((await readFile(file, 'utf8')).replace('</head>', head + '</head>'))
      res.setHeader('Content-Length', data.length)
      return res.end(req.method === 'HEAD' ? undefined : data)
    }
    const range = extname(file) === '.zip' ? downloadRange(req, res, meta) : undefined
    if (range === null) return res.end()
    res.setHeader('Content-Length', range ? range.end - range.start + 1 : meta.size)
    if (req.method === 'HEAD') return res.end()
    await pipeline(createReadStream(file, range), res)
  } catch {
    if (res.destroyed || res.headersSent) return
    res.writeHead(404)
    res.end('Not found')
  }
})
server.listen(port, host, () => console.log('FrameCue • http://' + host + ':' + server.address().port))
process.once('exit', writer.close)
{
  const stop = () => {
    writer.close()
    camera?.close()
    server.close()
    server.closeAllConnections()
  }
  process.once('SIGINT', stop)
  process.once('SIGTERM', stop)
}
