// Build a portable pack from a JSON manifest and an image directory.
import { readFile, writeFile, realpath } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, resolve, sep } from 'node:path'
import { zipSync, strToU8 } from 'fflate'
import { imageFiles } from './collection-files.mjs'
import { readManifest, readPack } from '../src/packs.ts'

const [manifest, output, base] = process.argv.slice(2)
if (!manifest || !output || !output.endsWith('.zip'))
  throw Error('Usage: npm run pack:cards -- <manifest.json> <new-output.zip> [image-directory]')
const folder = await realpath(base || dirname(manifest))
const json = JSON.parse(await readFile(manifest, 'utf8'))
readManifest(json)
const files = { 'manifest.json': strToU8(JSON.stringify(json)) }
const paths = imageFiles(json)
for (const file of paths) {
  const current = await realpath(resolve(folder, file))
  if (!current.startsWith(folder + sep)) throw Error('Image outside input directory')
  files[file] = new Uint8Array(await readFile(current))
}
// When publishing the built-in art, keep attribution in the same ZIP.
// Extra text and JSON files are ignored by the loader.
const root = fileURLToPath(new URL('../', import.meta.url))
if ((await realpath(manifest)) === resolve(root, 'art/studio.json')) {
  for (const file of [
    'LICENSE',
    'NOTICE.md',
    'licenses/Shisei-CC0.txt',
    'licenses/Shisei.json',
    'licenses/Scenes.md',
    'licenses/Scenes.json',
  ]) {
    files[file] = new Uint8Array(await readFile(resolve(root, file)))
  }
}
const archive = zipSync(files, { level: 0 })
const check = readPack(archive)
check.close()
await writeFile(output, archive, { flag: 'wx' })
console.log('Saved', output, 'with', check.entries.length, 'cards and', paths.size, 'images.')
