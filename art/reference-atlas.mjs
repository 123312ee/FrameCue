// Repack the pinned CC0 views from a local Shisei checkout. This never fetches
// data. Explicit paths and hashes keep later catalog or license changes out.
import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import info from '../licenses/Shisei.json' with { type: 'json' }

if (!process.argv[2]) throw Error('Pass a local checkout of Shisei at ' + info.revision)
const root = resolve(process.argv[2])
const out = fileURLToPath(new URL('../assets/', import.meta.url))
const views = {}
const sources = new Set()
let sheet = 0
for (const prefix of ['WC', 'QP', 'QU', 'SE', 'XC', 'XL', 'XT', 'XF']) {
  const entries = Object.entries(info.groups).filter(([id]) => id.startsWith(prefix))
  for (const main of [true, false]) {
    const frames = []
    for (const [id, items] of entries) {
      const row = (views[id] ??= {})
      for (const [position, [angle, name, blob]] of items.entries()) {
        if ((position === 0) !== main) continue
        if (!/^images\/(?:[a-z]+\/)+w300\/[\w]+\.webp$/.test(name) || sources.has(name))
          throw Error('Invalid or duplicate path ' + name)
        const file = resolve(root, name)
        const bytes = await readFile(file)
        const actual = createHash('sha1')
          .update('blob ' + bytes.length + '\0')
          .update(bytes)
          .digest('hex')
        if (actual !== blob) throw Error('Checkout mismatch ' + name)
        sources.add(name)
        frames.push({ file, row, angle })
      }
    }
    for (let i = 0; i < frames.length; i += 16) {
      const cells = frames.slice(i, i + 16)
      const index = sheet++
      // Fixing the geometry of the last partial page keeps all CSS/ZIP offsets equivalent.
      execFileSync(
        'magick',
        [
          'montage',
          ...cells.map((x) => x.file),
          '-tile',
          '4x4',
          '-geometry',
          '300x400+0+0',
          '-background',
          '#eeeeee',
          '-strip',
          '-quality',
          '89',
          resolve(out, 'ref-' + index + '.webp'),
        ],
        { env: { ...process.env, MAGICK_THREAD_LIMIT: '1' } },
      )
      cells.forEach(({ row, angle }, n) => {
        row[angle] = index * 16 + n
      })
    }
  }
}
if (Object.keys(views).length !== Object.keys(info.groups).length) throw Error('Unknown source group')
await writeFile(
  new URL('./angles.json', import.meta.url),
  '{\n' +
    Object.entries(views)
      .map(([key, v]) => '  ' + JSON.stringify(key) + ': ' + JSON.stringify(v))
      .join(',\n') +
    '\n}\n',
)
console.log(Object.keys(views).length, 'groups,', sources.size, 'images,', sheet, 'sheets')
