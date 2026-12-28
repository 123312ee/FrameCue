import { build } from 'esbuild'
import { prepare, models, root } from './prepare.mjs'
import { readFile, writeFile, copyFile, cp, mkdir, rm, readdir } from 'node:fs/promises'
import { join } from 'node:path'

process.chdir(root)
await prepare()
const dist = 'dist'
await rm(dist, { recursive: true, force: true })
await mkdir(join(dist, 'vision'), { recursive: true })
await cp('assets', 'dist/assets', { recursive: true })
await cp('licenses', 'dist/licenses', { recursive: true })
for (const file of ['LICENSE', 'NOTICE.md']) await copyFile(file, join(dist, file))
const mp = 'node_modules/@mediapipe/tasks-vision/wasm'
for (const name of await readdir(mp)) {
  if (!name.match(/^vision_wasm_(nosimd_)?internal\.(wasm|js)$/)) continue
  await copyFile(join(mp, name), join(dist, 'vision', name))
}
for (const [name] of models) await copyFile(join('.cache/models', name), join(dist, 'vision', name))
const html = await readFile('src/index.html', 'utf8')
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
    legalComments: 'inline',
  })
).outputFiles[0].text
const css = (
  await Promise.all(
    ['src/style.css', 'src/details.css', 'src/camera.css', 'src/plan.css', 'src/first-run.css'].map(
      (n) => readFile(n, 'utf8'),
    ),
  )
).join('\n')
await writeFile('dist/app.js', js)
await writeFile('dist/app.css', css)
await writeFile('dist/index.html', html)
console.log('Built static site in dist/')
if (process.argv.includes('--standalone')) {
  const assets = []
  for (const folder of ['vision', 'assets']) {
    for (const name of await readdir(join(dist, folder))) {
      const path = folder + '/' + name
      const data = await readFile(join(dist, path))
      assets.push(
        `<script type="application/octet-stream" data-pack="${path}">${data.toString('base64')}</script>`,
      )
    }
  }
  const notices = (
    await Promise.all(
      [
        'LICENSE',
        'NOTICE.md',
        'licenses/Apache-2.0.txt',
        'licenses/Lucide.txt',
        'licenses/Fflate.txt',
        'licenses/Scenes.md',
        'licenses/Scenes.json',
      ].map((n) => readFile(n, 'utf8')),
    )
  ).join('\n\n')
  const markup =
    '<script type="text/plain" id="notices">' +
    notices.replaceAll('</script', '<\\/script') +
    '</script>'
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
