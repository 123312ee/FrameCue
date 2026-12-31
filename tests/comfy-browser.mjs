import { readFile } from 'node:fs/promises'
import { fixture } from './comfy-fixture.mjs'

// Serve the actual built client over the same bridge as the Windows app.
const web = await fixture({ kit: true, cuda: true, initial: 'pending' }, async (req, res) => {
  const name = req.url === '/' ? '/index.html' : req.url
  const send = (x) => {
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify(x))
  }
  if (name === '/submitted') return send(web.prompts)
  if (name === '/finish' || name === '/fail') {
    web.phases.set(web.latest(), name === '/finish' ? 'done' : 'failed')
    return send({ ok: true })
  }
  const portraits =
    /^\/assets\/portraits\/(?:index\.jsonl|[A-Za-z0-9_-]+\/FC[A-Z0-9]+\/[\w-]+\.(?:jpg|png|json|txt))$/.test(
      name,
    )
  const file =
    portraits || /^\/(?:index\.html|app\.js|app\.css|assets\/[-\w]+\.(?:png|jpg|webp))$/.test(name)
      ? await readFile('dist' + name).catch(() => null)
      : null
  if (!file) res.statusCode = 404
  else
    res.setHeader(
      'Content-Type',
      {
        jsonl: 'application/x-ndjson',
        json: 'application/json',
        txt: 'text/plain;charset=utf-8',
        html: 'text/html;charset=utf-8',
        js: 'application/javascript',
        css: 'text/css',
      }[name.split('.').pop()] || 'image/' + name.split('.').pop(),
    )
  // Mirror the marker the loopback server adds to its own HTML. A plain
  // static copy on localhost must not offer local model actions.
  res.end(
    file && name.endsWith('.html')
      ? file.toString('utf8').replace('</head>', '<meta name="framecue-local" content="bridge"></head>')
      : file,
  )
})
console.log(web.origin)
process.once('SIGTERM', web.close)
process.once('SIGINT', web.close)
