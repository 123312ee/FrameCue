import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { zipSync, strToU8 } from 'fflate'
import { catalog, install, installed } from '../tools/portraits/install.mjs'
import { archiveUrl, select, download, unpack, packList } from '../tools/portraits/download.mjs'
import { findPacks, packCard } from '../src/portrait-search.mjs'
import { publicationLicense } from '../tools/portraits/distribute.mjs'

const base = fileURLToPath(new URL('../assets/portraits/', import.meta.url))
const first = catalog[0]
async function temp(t) {
  const dir = await mkdtemp(join(tmpdir(), 'framecue-test-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  return dir
}

test('only registered, unique public portrait packs can be requested', async () => {
  assert.deepEqual(select(['all']), catalog)
  assert.deepEqual(select(['000', first.tag]), [first])
  assert.throws(() => select([]))
  assert.throws(() => select(['all', '001']))
  assert.throws(() => select(['../../local']))
  assert.throws(() => select(['https://example.com']))
  await assert.rejects(
    download({ ...first }, base, () => assert.fail('unexpected HTTP request')),
    /登记/,
  )
  const ids = new Set()
  for (const pack of catalog) {
    assert.match(
      archiveUrl(pack),
      /^https:\/\/codeload\.github\.com\/123312ee\/FrameCue\/zip\/refs\/tags\/portrait-pack-\d{3,}$/,
    )
    assert.match(pack.index_sha256, /^[0-9a-f]{64}$/)
    assert.match(pack.commit, /^[0-9a-f]{40}$/)
    assert(pack.count > 0 && pack.ids.length === pack.count)
    assert(pack.expanded >= pack.bytes && pack.bytes > 0)
    for (const id of pack.ids) {
      assert(!ids.has(id))
      ids.add(id)
    }
  }
})

test('catalogue queries search verified photo cards and do not stage a download', async () => {
  assert.deepEqual(
    findPacks(catalog).map((x) => x.pack),
    catalog,
  )
  assert.match(packList('000 泳装＋侧坐＋支撑＋全身'), /FC00E79E4D0DA24686/)
  assert.match(packList('050＋沙发＋交腿＋话筒'), /FC094D66BBD045A8D2/)
  assert.match(packList('___nonsense___'), /没有匹配/)
  assert.match(packList('000'), /未下载/)
  for (const pack of catalog) {
    assert(pack.title)
    assert.equal(pack.cards.length, pack.ids.length)
    for (const card of pack.cards) {
      assert.deepEqual(Object.keys(card).sort(), [
        'action',
        'clothing',
        'framing',
        'scene',
        'series_id',
        'terms',
        'view',
      ])
      assert.match(card.series_id, /^[\w-]+$/)
      assert(Object.values(card).every((x) => typeof x === 'string' && x.trim()))
    }
  }
  const data = (await readFile(join(base, 'index.jsonl'), 'utf8'))
    .trim()
    .split('\n')
    .map((x) => JSON.parse(x))
  assert.deepEqual(
    first.ids.map((id) => packCard(data.find((r) => r.asset_id === id))),
    first.cards,
  )
  assert.throws(() => archiveUrl({ tag: 'portrait-pack-000/..' }))
})

test('verified built-in photo files skip the network, including after installing other packs', async () => {
  assert(await installed(first, base))
  const res = await download(first, base, () => assert.fail('unexpected download'))
  assert.equal(res.unchanged, first.count)
  assert.equal(res.files, 0)
  assert.equal(res.skipped, true)
})

test('a malformed manifest or missing file cannot write a photo or replace a note', async (t) => {
  const root = await temp(t)
  const source = join(root, 'FrameCue-portrait-pack-000')
  const dest = join(root, 'current')
  await mkdir(source)
  await mkdir(dest)
  const manual = join(dest, 'ATTRIBUTION.md')
  await writeFile(manual, '人工保留')
  const manifest = join(source, 'index.jsonl')
  await writeFile(manifest, '{"status":"accepted","files":{"original":"../../example.jpg"}}\n')
  await assert.rejects(install([root], dest), /未登记/)
  const lookup = new Map(
    (await readFile(join(base, 'index.jsonl'), 'utf8'))
      .trim()
      .split(/\r?\n/)
      .map((s) => [JSON.parse(s).asset_id, s]),
  )
  const json = first.ids.map((id) => lookup.get(id) + '\n').join('')
  await writeFile(manifest, json)
  await assert.rejects(install([source], dest), /缺少/)
  assert.deepEqual(await readdir(dest), ['ATTRIBUTION.md'])
  assert.equal(await readFile(manual, 'utf8'), '人工保留')
  assert(!(await installed(first, dest)))
})

test('an invalid ZIP or oversized response is rejected before writing a catalog', async (t) => {
  const out = await temp(t)
  const zip = zipSync({
    ['FrameCue-' + first.tag + '/index.jsonl']: strToU8('{}\n'),
    'wrong.txt': strToU8('not a photo'),
  })
  await assert.rejects(unpack(zip, first, out), /摘要不符/)
  await assert.rejects(
    download(first, out, async () => new Response(zip, { headers: { 'Content-Length': '2147483648' } })),
    /下载大小异常/,
  )
  await assert.rejects(
    download(first, out, async () => new Response(null, { status: 404 })),
    /404/,
  )
  assert.deepEqual(await readdir(out), [])
})

test('a public license must match the cited terms and allow redistribution and derivatives', () => {
  const cc = 'https://creativecommons.org/'
  assert(publicationLicense('CC0', cc + 'publicdomain/zero/1.0/deed.en'))
  assert(publicationLicense('CC0 1.0', cc + 'publicdomain/zero/1.0/'))
  assert(publicationLicense('CC BY 2.0', cc + 'licenses/by/2.0/'))
  assert(publicationLicense('CC BY-SA 4.0', cc + 'licenses/by-sa/4.0/'))
  assert(publicationLicense('CC BY-SA 2.0 fr', cc + 'licenses/by-sa/2.0/fr/'))
  assert(!publicationLicense('CC BY-SA 2.0', cc + 'licenses/by-sa/2.0/fr/'))
  assert(!publicationLicense('CC BY-SA 2.0 fr', cc + 'licenses/by-sa/2.0/'))
  assert(!publicationLicense('CC BY-SA 2.0 fr', cc + 'licenses/by-sa/2.0/fr/?x'))
  assert(!publicationLicense('CC BY 4.0', cc + 'licenses/by-sa/4.0/'))
  assert(!publicationLicense('CC BY-ND 4.0', cc + 'licenses/by-nd/4.0/'))
  assert(!publicationLicense('CC0', 'https://example.org/publicdomain/zero/1.0/'))
  assert(!publicationLicense('CC0', cc + 'publicdomain/zero/1.0/?url=example.org'))
})
