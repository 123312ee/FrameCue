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
  if (name === '/finish') {
    web.phases.set(web.latest(), 'done')
    return send({ ok: true })
  }
  const file = /^\/(?:index\.html|app\.js|app\.css|assets\/[-\w]+\.(?:png|jpg|webp))$/.test(name)
    ? await readFile('dist' + name).catch(() => null)
    : null
  if (!file) res.statusCode = 404
  else
    res.setHeader(
      'Content-Type',
      { html: 'text/html;charset=utf-8', js: 'application/javascript', css: 'text/css' }[
        name.split('.').pop()
      ] || 'image/' + name.split('.').pop(),
    )
  res.end(file)
})
console.log(web.origin)
process.once('SIGTERM', web.close)
process.once('SIGINT', web.close)
