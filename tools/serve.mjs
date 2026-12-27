// Static distribution server. Uploaded files are handled entirely inside browsers.
import { createServer } from 'node:http'
import { readFile, realpath } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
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
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.wasm': 'application/wasm',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.json': 'application/json',
}
async function inside(root, path) {
  const actual = await realpath(resolve(root, path))
  if (!actual.startsWith(root + sep)) throw Error('invalid path')
  return actual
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
  for (const item of [...info.entries, ...(info.examples || [])]) {
    if (!/^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(png|webp|jpg|jpeg)$/.test(item.file))
      throw Error('Unsupported image')
    listed.set('/collection/' + item.file, await inside(base, item.file))
  }
  console.log('Serving the selected collection. Use only on trusted networks or behind authentication.')
}
const server = createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
  res.setHeader('Cache-Control', extra ? 'private, no-store' : 'no-cache')
  if (!['GET', 'HEAD'].includes(req.method)) {
    res.writeHead(405)
    return res.end()
  }
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
    if (path.includes('\\') || path.includes('\0')) throw Error('invalid path')
    const file =
      listed.get(path) || (await inside(directory, '.' + (path === '/' ? '/index.html' : path)))
    let data = await readFile(file)
    if (extra && file === resolve(directory, 'index.html'))
      data = Buffer.from(
        data.toString().replace('</head>', '<meta name="framecue-collection" content="enabled"></head>'),
      )
    res.setHeader(
      'Content-Type',
      types[extname(file)] ||
        (path === '/LICENSE' ? 'text/plain; charset=utf-8' : 'application/octet-stream'),
    )
    res.setHeader('Content-Length', data.length)
    res.end(req.method === 'HEAD' ? undefined : data)
  } catch {
    res.writeHead(404)
    res.end('Not found')
  }
})
server.listen(port, host, () => console.log('FrameCue • http://' + host + ':' + port))
