import { readFile } from 'node:fs/promises'
import { build } from 'esbuild'
import { fixture } from './comfy-fixture.mjs'

// Isolate the generation panel with real assets + bridge, but no model or GPU.
const bundle = await build({
  stdin: {
    contents: `import { openComfy } from './src/comfy.ts'
 import { fromPreset } from './src/engine.ts'
 document.querySelector('button').onclick=()=>openComfy({recipe:fromPreset(0),restore:()=>{},compare:()=>{}})
 `,
    resolveDir: process.cwd(),
    loader: 'ts',
  },
  bundle: true,
  write: false,
  platform: 'browser',
  format: 'iife',
  target: 'es2022',
  loader: { '.md': 'text', '.yaml': 'text' },
})
const css = await Promise.all(
  ['style', 'details', 'comfy'].map((k) => readFile('src/' + k + '.css', 'utf8')),
)
const web = await fixture({ kit: true }, async (req, res) => {
  let body
  if (req.url === '/') {
    body =
      '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>' +
      css.join('\n') +
      '</style><button id="entry">生图测试</button><script src="/test.js"></script></html>'
  } else if (req.url === '/test.js') {
    res.setHeader('content-type', 'application/javascript')
    body = bundle.outputFiles[0].contents
  } else if (/^\/assets\/[a-z0-9\-]+\.(png|jpg|webp)$/.test(req.url)) {
    body = await readFile('.' + req.url).catch(() => null)
  } else if (req.url === '/submitted') {
    body = JSON.stringify(web.prompts)
  }
  if (!body) res.statusCode = 404
  res.end(body)
})
console.log(web.origin)
process.once('SIGTERM', () => web.close())
process.once('SIGINT', () => web.close())
