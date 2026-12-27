// Build a portable pack from a JSON manifest and an image directory.
import { readFile, writeFile, realpath } from 'node:fs/promises'
import { dirname, resolve, sep } from 'node:path'
import { zipSync, strToU8 } from 'fflate'
import { readManifest, readPack } from '../src/packs.ts'

const [manifest, output, base] = process.argv.slice(2)
if (!manifest || !output || !output.endsWith('.zip'))
  throw Error('Usage: npm run pack:cards -- <manifest.json> <new-output.zip> [image-directory]')
const folder = await realpath(base || dirname(manifest))
const json = JSON.parse(await readFile(manifest, 'utf8'))
readManifest(json)
const files = { 'manifest.json': strToU8(JSON.stringify(json)) }
const paths = new Set([...json.entries, ...(json.examples || [])].map((entry) => entry.file))
for (const file of paths) {
  const current = await realpath(resolve(folder, file))
  if (!current.startsWith(folder + sep)) throw Error('Image outside input directory')
  files[file] = new Uint8Array(await readFile(current))
}
const archive = zipSync(files, { level: 0 })
const check = readPack(archive)
check.close()
await writeFile(output, archive, { flag: 'wx' })
console.log('Saved', output, 'with', check.entries.length, 'cards and', paths.size, 'images.')
