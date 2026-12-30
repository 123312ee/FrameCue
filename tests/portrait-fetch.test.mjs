import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { unzipSync, zipSync } from 'fflate'
import packs from '../tools/portraits/packs.json' with { type: 'json' }
import { publicShot, photoArchive } from '../src/portrait-fetch.ts'
import { portraitFolders } from '../src/portraits.ts'
const root = new URL('../assets/portraits/', import.meta.url)
const read = (p) => readFileSync(new URL(p, root))
const sha = (b) => createHash('sha256').update(b).digest('hex')
const pack = packs[0],
  index = read('index.jsonl')
const row = JSON.parse(index.toString().split('\n')[0])
const base = 'https://raw.githubusercontent.com/123312ee/FrameCue/' + pack.commit + '/'
function source(replace = (p, b) => b) {
  const calls = []
  async function fetch(url, options) {
    assert.ok(url.startsWith(base))
    assert.equal(options.credentials, 'omit')
    assert.equal(options.referrerPolicy, 'no-referrer')
    assert.equal(options.redirect, 'error')
    assert.equal(options.method, 'GET')
    assert.equal(options.cache, 'no-store')
    assert.equal(options.body, undefined)
    const path = url.slice(base.length)
    assert.ok(path === 'index.jsonl' || Object.values(row.files).includes(path))
    calls.push(path)
    return new Response(replace(path, read(path)))
  }
  return { fetch, calls }
}
test('one requested public set makes six bounded reads and extracts to the existing local importer', async () => {
  const { fetch, calls } = source()
  const controller = new AbortController(),
    status = []
  const set = await publicShot(row.asset_id, controller.signal, (s) => status.push(s), fetch)
  assert.equal(status.length, 6)
  assert.deepEqual(calls.slice(1).sort(), Object.values(row.files).sort())
  assert.equal(calls[0], 'index.jsonl')
  assert.equal(set.files.size, 5)
  assert.equal(
    pack.shotBytes[0],
    Object.values(row.bytes).reduce((a, n) => a + n, 0),
  )
  for (const p of packs) assert.equal(p.ids.length, p.shotBytes.length)
  const zip = await photoArchive(set)
  const direct = await portraitFolders(zip)
  assert.deepEqual(direct.rows, [row])
  assert.equal(direct.invalid, 0)
  assert.equal(direct.files.size, 5)
  const stored = unzipSync(new Uint8Array(await zip.arrayBuffer()))
  const prefix = 'FrameCue-' + row.asset_id + '/'
  assert.equal(Object.keys(stored).length, 7)
  for (const [kind, path] of Object.entries(row.files)) {
    assert.equal(sha(stored[prefix + path]), row.checksums[kind])
  }
  const attribution = Buffer.from(stored[prefix + 'ATTRIBUTION.md']).toString()
  for (const info of [row.source.author, row.source.page, row.source.license_url, row.source.notice])
    if (info) assert.ok(attribution.includes(info))
  const imported = await portraitFolders(
    Object.entries(stored).map(([path, bytes]) =>
      Object.assign(new File([bytes], path.split('/').at(-1)), { webkitRelativePath: path }),
    ),
  )
  assert.equal(imported.invalid, 0)
  assert.deepEqual(imported.rows, [row])
})
test('photo ZIP import accepts compressed top-level albums and checks all five files before switching', async () => {
  const data = { 'index.jsonl': Buffer.from(JSON.stringify(row) + '\n') }
  for (const path of Object.values(row.files)) data[path] = read(path)
  const pack = (d, level = 0) => new Blob([zipSync(d, { level })])
  const zip = pack(data, 1)
  let progress = 0
  const opened = await portraitFolders(zip, undefined, (i, n) => {
    if (!n) progress = i
  })
  assert.equal(progress, 100)
  assert.deepEqual(opened.rows, [row])
  for (const [part, path] of Object.entries(row.files)) {
    assert.equal(sha(Buffer.from(await opened.files.get(path).arrayBuffer())), row.checksums[part])
    const modified = Buffer.from(data[path])
    modified[modified.length - 1] ^= 1
    await assert.rejects(portraitFolders(pack({ ...data, [path]: modified })), /校验失败/)
  }
  for (const bad of [
    zip.slice(0, -20),
    pack({ 'FrameCue.json': Buffer.from('[]') }),
    pack({ ...data, '../other/index.jsonl': data['index.jsonl'] }),
  ])
    await assert.rejects(portraitFolders(bad), /ZIP/)
  const cancel = new AbortController()
  await assert.rejects(
    portraitFolders(zip, cancel.signal, () => cancel.abort()),
    { name: 'AbortError' },
  )
})
test('unknown IDs, pre-cancelled clicks and wrong bytes cannot produce a gallery entry', async () => {
  const { fetch, calls } = source()
  const c = new AbortController()
  for (const id of ['私人记录', '/etc/example', 'https://example.org/', 'FC0123456789ABCDEF'])
    await assert.rejects(
      publicShot(id, c.signal, () => {}, fetch),
      /公开分包/,
    )
  c.abort()
  await assert.rejects(publicShot(row.asset_id, c.signal, () => {}, fetch))
  assert.equal(calls.length, 0)
  for (const [target, requests] of [
    ['index.jsonl', 1],
    [row.files.original, 2],
    [row.files.action, 3],
  ]) {
    const fake = source((p, bytes) => {
      if (p === target) bytes[0] ^= 1
      return bytes
    })
    await assert.rejects(
      publicShot(row.asset_id, new AbortController().signal, () => {}, fake.fetch),
      /完整性校验/,
    )
    assert.equal(fake.calls.length, requests)
  }
  const stopped = new AbortController()
  const late = source((path, b) => {
    if (path === 'index.jsonl') stopped.abort()
    return b
  })
  await assert.rejects(publicShot(row.asset_id, stopped.signal, () => {}, late.fetch))
  assert.equal(late.calls.length, 1)
  await assert.rejects(
    publicShot(
      row.asset_id,
      new AbortController().signal,
      () => {},
      async () => new Response('not found', { status: 404 }),
    ),
    /无法读取 GitHub/,
  )
})
