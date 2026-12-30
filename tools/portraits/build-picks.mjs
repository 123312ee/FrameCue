// Rebuild the small offline contact sheets from the published archives. An input
// directory is accepted only if its entire index matches the pinned catalogue.
import sharp from 'sharp'
import { withPortraitNotices } from './pick-notices.mjs'
import { readFile, writeFile, realpath } from 'node:fs/promises'
import { resolve, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { pickReview } from '../../src/portrait-search.mjs'
import picks from './picks.json' with { type: 'json' }
import packs from './packs.json' with { type: 'json' }

const here = dirname(fileURLToPath(import.meta.url))
const hash = (b) => createHash('sha256').update(b).digest('hex')
const packsByIndex = new Map(packs.map((p) => [p.index_sha256, p]))
const wanted = new Map(picks)
assert.equal(picks.length, wanted.size)
const approved = new Map()
for (const path of process.argv.slice(2)) {
  const root = await realpath(path)
  const bytes = await readFile(join(root, 'index.jsonl'))
  const pack = packsByIndex.get(hash(bytes))
  assert(pack, 'Expected a published pack index')
  const rows = bytes
    .toString()
    .trim()
    .split(/\r?\n/)
    .map((s) => JSON.parse(s))
  assert.deepEqual(
    rows.map((r) => r.asset_id),
    pack.ids,
  )
  for (const row of rows) {
    if (wanted.has(row.asset_id)) approved.set(row.asset_id, { root, row })
  }
}
const previews = []
sharp.concurrency(1)
sharp.cache(false)
for (const [id, category] of picks) {
  assert(approved.has(id), 'Missing published pack for ' + id)
  const { root, row } = approved.get(id)
  const { author, page, license, license_url, attribution, provider_url, permission_note } = row.source
  assert(row.status === 'accepted' && /^(CC0|CC BY(-SA)? [234]\.0)$/.test(license))
  assert(license_url.startsWith('https://creativecommons.org/') && page.startsWith('https://'))
  assert.equal(id, 'FC' + row.sha256.slice(0, 16).toUpperCase())
  const file = resolve(root, row.files.original)
  assert.equal(file, await realpath(file))
  const data = await readFile(file)
  assert.equal(hash(data), row.sha256)
  const { data: tile, info } = await sharp(data, { failOn: 'error' })
    .rotate()
    .resize(440, 520, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82, effort: 5 })
    .toBuffer({ resolveWithObject: true })
  previews.push({
    id,
    category,
    author,
    page,
    license,
    license_url,
    ...(attribution && author !== attribution ? { attribution } : {}),
    ...(provider_url ? { provider_url } : {}),
    ...(permission_note ? { permission_note } : {}),
    width: info.width,
    height: info.height,
    image: tile.toString('base64'),
  })
}
// A verified cross-pack selection does not depend on installing every
// neighbour in the source series. Derive each entry only from pinned indices.
const rows = packs.flatMap((p) => p.ids).filter((id) => wanted.has(id) && !pickReview(id)?.pending)
const canonical = rows.map((id) => JSON.stringify(approved.get(id).row) + '\n')
const selection = {
  index_sha256: hash(canonical.join('')),
  rows: Object.fromEntries(rows.map((id, i) => [id, hash(canonical[i])])),
}
await writeFile(join(here, 'selection.json'), JSON.stringify(selection, null, 2) + '\n')
const notice = resolve(here, '../../NOTICE.md')
await writeFile(notice, withPortraitNotices(await readFile(notice, 'utf8'), previews))
const dest = resolve(here, '../../art/portrait-picks.json')
await writeFile(dest, '[\n' + previews.map((x) => '  ' + JSON.stringify(x)).join(',\n') + '\n]\n')
console.log(previews.length, 'credited WebP previews from', process.argv.length - 2, 'published packs')
