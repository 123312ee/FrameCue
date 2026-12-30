import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { zipSync, strToU8 } from 'fflate'
import { catalog, install, installed } from '../tools/portraits/install.mjs'
import {
  archiveUrl,
  select,
  download,
  downloadOnly,
  unpack,
  packList,
} from '../tools/portraits/download.mjs'
import { findPacks, packCard } from '../src/portrait-search.mjs'
import { publicationLicense } from '../tools/portraits/distribute.mjs'

const base = fileURLToPath(new URL('../assets/portraits/', import.meta.url))
const first = catalog[0]
const builtIn = (await readFile(join(base, 'index.jsonl'), 'utf8')).trim().split(/\r?\n/).map(JSON.parse)
const rows = first.ids.map((id) => builtIn.find((r) => r.asset_id === id))
const index = Buffer.from(rows.map((r) => JSON.stringify(r) + '\n').join(''))
const query = '000＋泳装＋侧坐＋支撑＋全身'
const seated = rows.find((r) => r.asset_id === 'FC00E79E4D0DA24686')
const rawRoot = 'https://raw.githubusercontent.com/123312ee/FrameCue/'

function mockFiles(calls, override) {
  const prefix = rawRoot + first.commit + '/'
  return async (url, options) => {
    assert.equal(options.redirect, 'error')
    assert.equal(options.credentials, 'omit')
    assert.equal(options.body, undefined)
    assert(url.startsWith(prefix))
    const rel = url.slice(prefix.length)
    assert(rel === 'index.jsonl' || Object.values(seated.files).includes(rel), '未选中的文件 ' + rel)
    calls.push(rel)
    const bytes = rel === 'index.jsonl' ? index : await readFile(join(base, rel))
    return override?.(rel, bytes) ?? new Response(bytes, { headers: { 'Content-Length': bytes.length } })
  }
}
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
        'height',
        'scene',
        'series_id',
        'terms',
        'view',
        'width',
      ])
      assert.match(card.series_id, /^[\w-]+$/)
      const { width, height, ...words } = card
      assert(Number.isInteger(width) && width > 0 && Number.isInteger(height) && height > 0)
      assert(Object.values(words).every((x) => typeof x === 'string' && x.trim()))
    }
  }
  assert.deepEqual(rows.map(packCard), first.cards)
  assert.throws(() => archiveUrl({ tag: 'portrait-pack-000/..' }))
})

test('verified built-in photo files skip the network, including after installing other packs', async () => {
  assert(await installed(first, base))
  const res = await download(first, base, () => assert.fail('unexpected download'))
  assert.equal(res.unchanged, first.count)
  assert.equal(res.files, 0)
  assert.equal(res.skipped, true)
  const offline = () => assert.fail('unexpected HTTP request')
  assert.equal((await downloadOnly(query, base, offline)).unchanged, 1)
  for (const q of ['', ' ＋,、 ', '___nonsense___', 'https://example.com/../index.jsonl']) {
    assert.deepEqual(await downloadOnly(q, base, offline), {
      added: 0,
      repaired: 0,
      unchanged: 0,
      files: 0,
    })
  }
})

function personal(id) {
  const row = structuredClone(seated)
  row.asset_id = id
  row.source = { author: '摄影师', license: '个人授权', permission_note: '仅限本人查看' }
  for (const key of Object.keys(row.files)) row.files[key] = row.files[key].replace(seated.asset_id, id)
  delete row.sha256
  delete row.checksums
  return row
}

test('both download paths reject duplicate local records in either order before skipping a pack', async (t) => {
  const dest = await temp(t)
  const file = join(dest, 'index.jsonl')
  const note = { ...seated, action: '本地备注' }
  const alias = personal('alias')
  const offline = () => assert.fail('unexpected HTTP request')
  for (const duplicate of [
    note,
    { ...alias, sha256: seated.sha256.toUpperCase() },
    { ...alias, checksums: { original: seated.sha256 } },
  ]) {
    for (const order of [
      [duplicate, ...rows],
      [...rows, duplicate],
    ]) {
      const text = order.map((r) => JSON.stringify(r) + '\n').join('')
      await writeFile(file, text)
      await assert.rejects(download(first, dest, offline), /重复/)
      await assert.rejects(downloadOnly(query, dest, offline), /重复/)
      assert.equal(await readFile(file, 'utf8'), text)
    }
  }
})

test('a legacy digest alias or inconsistent original hashes cannot be silently imported', async (t) => {
  const dest = await temp(t)
  const file = join(dest, 'index.jsonl')
  for (const hashes of [
    { sha256: seated.sha256.toUpperCase() },
    { checksums: { original: seated.sha256.toUpperCase() } },
    { sha256: 'a'.repeat(64), checksums: { original: seated.sha256 } },
  ]) {
    const text = JSON.stringify({ ...personal('other'), ...hashes })
    await writeFile(file, text)
    const calls = []
    await assert.rejects(downloadOnly(query, dest, mockFiles(calls)), /冲突/)
    assert.deepEqual(calls, hashes.sha256 && hashes.checksums ? [] : ['index.jsonl'])
    assert.equal(await readFile(file, 'utf8'), text)
    assert.deepEqual(await readdir(dest), ['index.jsonl'])
  }
})

test('imports preserve personal records without hashes and credit only the verified photos once', async (t) => {
  const dest = await temp(t)
  const file = join(dest, 'index.jsonl')
  const notices = join(dest, 'ATTRIBUTION.md')
  const note = '本地私人授权说明，保留原文。'
  const personalRows = [
    personal('old-a'),
    personal('old-b'),
    { ...personal('owner'), sha256: 'a'.repeat(64), checksums: { original: 'A'.repeat(64) } },
  ]
  const previous = personalRows.map((r) => JSON.stringify(r) + '\n').join('')
  await writeFile(file, previous)
  await writeFile(notices, note)
  assert.equal((await downloadOnly(query, dest, mockFiles([]))).added, 1)
  const official = JSON.stringify(seated) + '\n'
  assert.equal(await readFile(file, 'utf8'), previous + official)
  const credited = await readFile(notices, 'utf8')
  assert(credited.startsWith(note) && credited.includes(seated.source.author))
  assert(!credited.includes('**owner**'))

  // A single-frame offline fixture keeps the test independent of full-pack disk usage.
  const source = await temp(t)
  await writeFile(join(source, 'index.jsonl'), official)
  await mkdir(join(source, seated.series_id, seated.asset_id), { recursive: true })
  for (const rel of Object.values(seated.files))
    await writeFile(join(source, rel), await readFile(join(base, rel)))
  const pack = {
    ...first,
    tag: 'portrait-pack-999',
    count: 1,
    ids: [seated.asset_id],
    cards: [packCard(seated)],
    index_sha256: createHash('sha256').update(official).digest('hex'),
  }
  catalog.push(pack)
  t.after(() => catalog.splice(catalog.indexOf(pack), 1))
  const local = { ...structuredClone(seated), action: '本地备注', sha256: seated.sha256.toUpperCase() }
  for (const key of Object.keys(local.checksums))
    local.checksums[key] = local.checksums[key].toUpperCase()
  const updated = previous + JSON.stringify(local) + '\n'
  await writeFile(file, updated)
  await writeFile(notices, note)
  assert.deepEqual(await install([source, source], dest), {
    added: 0,
    repaired: 0,
    unchanged: 1,
    files: 0,
  })
  assert.equal(await readFile(file, 'utf8'), updated)
  assert.equal(await readFile(notices, 'utf8'), credited)
  const calls = []
  assert.equal((await downloadOnly(query, dest, mockFiles(calls))).unchanged, 1)
  assert.deepEqual(calls, ['index.jsonl'])
  assert.equal(await readFile(file, 'utf8'), updated)
  local.checksums.action = '0'.repeat(64)
  await writeFile(file, previous + JSON.stringify(local) + '\n')
  await assert.rejects(install([source], dest), /保留本地标注/)
})

test('--only installs a single matching frame, preserves credit and repairs only the missing file', async (t) => {
  const dest = await temp(t)
  const calls = []
  const request = mockFiles(calls)
  assert.deepEqual(await downloadOnly(query, dest, request), {
    added: 1,
    repaired: 0,
    unchanged: 0,
    files: 5,
  })
  assert.equal(calls.shift(), 'index.jsonl')
  assert.deepEqual(calls.sort(), Object.values(seated.files).sort())
  assert.deepEqual(await readdir(join(dest, seated.series_id)), [seated.asset_id])
  for (const rel of calls)
    assert.deepEqual(await readFile(join(dest, rel)), await readFile(join(base, rel)))
  const manifest = join(dest, 'index.jsonl')
  const credits = join(dest, 'ATTRIBUTION.md')
  const before = await readFile(credits, 'utf8')
  assert(before.includes(seated.source.author) && before.includes(seated.source.license_url))
  assert.equal(before.match(/\*\*FC/g).length, 1)
  assert.equal(await readFile(manifest, 'utf8'), JSON.stringify(seated) + '\n')

  calls.length = 0
  assert.deepEqual(await downloadOnly(query, dest, request), {
    added: 0,
    repaired: 0,
    unchanged: 1,
    files: 0,
  })
  assert.deepEqual(calls, ['index.jsonl'])
  calls.length = 0
  await rm(join(dest, seated.files.keypoints))
  assert.deepEqual(await downloadOnly(query, dest, request), {
    added: 0,
    repaired: 1,
    unchanged: 0,
    files: 1,
  })
  assert.deepEqual(calls, ['index.jsonl', seated.files.keypoints])
  assert.equal(await readFile(credits, 'utf8'), before)
  assert.equal(await readFile(manifest, 'utf8'), JSON.stringify(seated) + '\n')

  calls.length = 0
  const note = join(dest, seated.files.action)
  await writeFile(note, '手写说明')
  await assert.rejects(downloadOnly(query, dest, request), /登记值不符/)
  assert.deepEqual(calls, ['index.jsonl'])
  assert.equal(await readFile(note, 'utf8'), '手写说明')
})

test('--only rechecks for local edits made while the request was running', async (t) => {
  const dest = await temp(t)
  const dir = join(dest, seated.series_id, seated.asset_id)
  const note = join(dest, seated.files.action)
  const request = mockFiles([], async (rel, bytes) => {
    if (rel === seated.files.keypoints) {
      assert.deepEqual(await readdir(dest), [])
      await mkdir(dir, { recursive: true })
      await writeFile(note, '保留这条笔记')
    }
    return new Response(bytes, { headers: { 'Content-Length': bytes.length } })
  })
  await assert.rejects(downloadOnly(query, dest, request), /登记值不符/)
  assert.deepEqual(await readdir(dir), ['action_zh.txt'])
  assert.equal(await readFile(note, 'utf8'), '保留这条笔记')
})

test('--only checks the requested commit and pinned index before fetching any asset', async (t) => {
  const dest = await temp(t)
  const terms = '中国＋私房写真＋俯卧'
  const [hit] = findPacks(catalog, terms)
  const calls = []
  await assert.rejects(
    downloadOnly(terms, dest, async (url) => {
      calls.push(url)
      return new Response(index)
    }),
    /摘要不符/,
  )
  assert.deepEqual(calls, [rawRoot + hit.pack.commit + '/index.jsonl'])
  const fake = { ...seated, files: { ...seated.files, original: '../../elsewhere.jpg' } }
  for (const reply of [new Response(JSON.stringify(fake)), Response.redirect('https://example.com/')]) {
    const seen = []
    await assert.rejects(
      downloadOnly(
        query,
        dest,
        mockFiles(seen, () => reply),
      ),
      /摘要不符|302/,
    )
    assert.deepEqual(seen, ['index.jsonl'])
  }
  assert.deepEqual(await readdir(dest), [])
})

test('--only rejects a changed, oversized or redirected file before writing any part of a photo', async (t) => {
  const dest = await temp(t)
  for (const [alter, error] of [
    [(bytes) => new Response(Buffer.alloc(bytes.length)), /登记值不符/],
    [(bytes) => new Response(bytes.subarray(1)), /登记值不符/],
    [(bytes) => new Response(Buffer.alloc(bytes.length + 1)), /大小限制/],
    [() => Response.redirect('https://example.com/'), /302/],
  ]) {
    const request = mockFiles([], (rel, bytes) => (rel === seated.files.keypoints ? alter(bytes) : null))
    await assert.rejects(downloadOnly(query, dest, request), error)
    assert.deepEqual(await readdir(dest), [])
  }
})

test(
  '--only never follows an existing directory link outside the library',
  { skip: process.platform === 'win32' },
  async (t) => {
    const dest = await temp(t)
    const other = await temp(t)
    await symlink(other, join(dest, seated.series_id), 'dir')
    await assert.rejects(downloadOnly(query, dest, mockFiles([])), /不允许链接/)
    assert.deepEqual(await readdir(other), [])
    assert.deepEqual(await readdir(dest), [seated.series_id])
  },
)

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
  await writeFile(manifest, index)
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
