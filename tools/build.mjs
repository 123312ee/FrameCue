import { attachReferences } from './reference-book.mjs'
import { notices } from './notices.mjs'
import { distribute } from './portraits/distribute.mjs'
import { build } from 'esbuild'
import { gzipSync } from 'node:zlib'
import { prepare, models, root } from './prepare.mjs'
import { readFile, writeFile, copyFile, cp, mkdir, rm, readdir } from 'node:fs/promises'
import { join } from 'node:path'

process.chdir(root)
await prepare()
const dist = 'dist'
await rm(dist, { recursive: true, force: true })
await mkdir(join(dist, 'vision'), { recursive: true })
await cp('assets', 'dist/assets', {
  recursive: true,
  filter: (p) => p !== join('assets', 'portraits'),
})
await distribute('assets/portraits', 'dist/assets/portraits')
await cp('licenses', 'dist/licenses', { recursive: true })
for (const file of ['LICENSE', 'NOTICE.md']) await copyFile(file, join(dist, file))
const mp = 'node_modules/@mediapipe/tasks-vision/wasm'
for (const name of await readdir(mp)) {
  if (!name.match(/^vision_wasm_(nosimd_)?internal\.(wasm|js)$/)) continue
  await copyFile(join(mp, name), join(dist, 'vision', name))
}
for (const [name] of models) await copyFile(join('.cache/models', name), join(dist, 'vision', name))
const shell = await readFile('src/index.html', 'utf8')
const html = process.argv.includes('--private-references') ? await attachReferences(shell, dist) : shell
const js = (
  await build({
    entryPoints: ['src/app.ts'],
    format: 'iife',
    bundle: true,
    platform: 'browser',
    target: 'es2022',
    loader: { '.md': 'text', '.yaml': 'text' },
    write: false,
    minify: true,
    charset: 'utf8',
    // Compress only the bilingual catalogue data. Leave sources readable,
    // avoid a second HTTP request and keep file:// exports self-contained.
    plugins: [
      {
        name: 'gallery-data',
        setup(b) {
          b.onLoad({ filter: /[\\/]art[\\/].*\.json$/ }, async ({ path }) => {
            const data = await readFile(path)
            if (data.length < 10240) return
            const encoded = gzipSync(data, { level: 9 }).toString('base64')
            return {
              loader: 'js',
              contents:
                "import {gunzipSync,strFromU8} from 'fflate';" +
                "const bytes=Uint8Array.from(atob('" +
                encoded +
                "'),c=>c.charCodeAt(0));" +
                'export default JSON.parse(strFromU8(gunzipSync(bytes)))',
            }
          })
        },
      },
    ],
    legalComments: 'inline',
  })
).outputFiles[0].text
const css = await readFile('src/style.css', 'utf8')
await writeFile('dist/app.js', js)
await writeFile('dist/app.css', css)
await writeFile('dist/index.html', html)
console.log('Built static site in dist/')
if (process.argv.includes('--standalone')) {
  const assets = []
  for (const folder of ['vision', 'assets']) {
    for (const entry of await readdir(join(dist, folder), { withFileTypes: true })) {
      // Large optional photographs are loaded with the local folder picker.
      if (!entry.isFile()) continue
      const name = entry.name
      const path = folder + '/' + name
      const data = await readFile(join(dist, path))
      assets.push(
        `<script type="application/octet-stream" data-pack="${path}">${data.toString('base64')}</script>`,
      )
    }
  }
  const markup = await notices()
  const one = html
    .replace('<link rel="stylesheet" href="./app.css">', () => '<style>' + css + '</style>')
    .replace(
      '<script src="./app.js" defer></script>',
      () =>
        assets.join('\n') + markup + '<script>' + js.replaceAll('</script', '<\\/script') + '</script>',
    )
  await writeFile('FrameCue.html', one)
  console.log('Built standalone FrameCue.html')
}
