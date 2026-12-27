// Optional personal offline copies are created outside the public distribution.
import { open, readFile, realpath, unlink } from 'node:fs/promises'
import { dirname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { extractPack, readManifest } from '../src/packs.ts'

const [archive, output] = process.argv.slice(2)
if (!archive || !output?.endsWith('.local.html'))
  throw Error('Usage: npm run pack:offline -- <pack.zip> <new-copy.local.html>')
const root = fileURLToPath(new URL('../', import.meta.url))
const folder = await realpath(dirname(resolve(output)))
for (const destination of ['dist', 'assets', 'licenses', 'docs', 'examples', 'src', 'art']) {
  if ((folder + sep).startsWith(resolve(root, destination) + sep))
    throw Error('Choose an output directory outside public project folders.')
}
const { manifest, files } = extractPack(await readFile(archive))
const check = readManifest(manifest, files)
check.close()
const images = new Set([...manifest.entries, ...(manifest.examples || [])].map((e) => e.file))
const source = await readFile(resolve(root, 'FrameCue.html'), 'utf8')
const marker = source.indexOf('<script type="application/octet-stream" data-pack="')
if (marker < 0 || source.slice(0, source.indexOf('</head>')).includes('name="framecue-collection"'))
  throw Error('Run npm run build:offline before embedding a collection.')
const out = await open(output, 'wx', 0o600)
try {
  await out.writeFile(
    source
      .slice(0, marker)
      .replace('</head>', '<meta name="framecue-collection" content="embedded"></head>'),
  )
  for (const path of ['manifest.json', ...images]) {
    // Only filenames accepted by readManifest are inserted. Text and images are encoded as data.
    await out.writeFile(
      `<script type="application/octet-stream" data-pack="collection/${path}">${Buffer.from(files[path]).toString('base64')}</script>`,
    )
  }
  await out.writeFile(source.slice(marker))
} catch (error) {
  await out.close()
  await unlink(output)
  throw error
}
await out.close()
console.log('Embedded', check.entries.length, 'cards in', output, 'Keep this local copy private.')
