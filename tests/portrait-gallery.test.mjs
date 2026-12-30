import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm, stat, writeFile, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { distribute, credits } from '../tools/portraits/distribute.mjs'
import { choiceId, portraitChoices } from '../src/portrait-picks.ts'
import { portraitFolders, portraitIndex, searchPortraits, portraitGesture } from '../src/portraits.ts'
import { coordinates } from '../tools/portraits/keypoints.mjs'

const root = fileURLToPath(new URL('../assets/portraits/', import.meta.url))
const sha = (b) => createHash('sha256').update(b).digest('hex')
const json = await readFile(join(root, 'index.jsonl'), 'utf8')
const { rows, invalid } = portraitIndex(json)

function entry(path, bytes) {
  const file = new File([bytes], path.split('/').at(-1))
  return Object.defineProperty(file, 'webkitRelativePath', { value: path })
}

async function folder(name, row) {
  const parts = await Promise.all(
    Object.values(row.files).map(async (path) =>
      entry(name + '/' + path, await readFile(join(root, path))),
    ),
  )
  return [entry(name + '/index.jsonl', JSON.stringify(row)), ...parts]
}

test('expanded portrait packs merge by actual SHA-256 and retain local downloads and poses', async () => {
  const one = await folder('参考/FrameCue-portrait-pack-000', rows[0])
  const two = await folder('参考/FrameCue-portrait-pack-001', rows[1])
  const copy = await folder('参考/副本 (1)', rows[0])
  const {
    files,
    rows: found,
    invalid,
    duplicates,
    copies,
    packs,
  } = await portraitFolders([...two, ...copy, ...one])
  assert.equal(packs, 3)
  assert.equal(invalid, 0)
  assert.equal(duplicates, 1)
  assert.equal(copies.get(rows[0].asset_id).length, 1)
  assert.equal(found.length, 2)
  assert.equal(files.size, 10)
  for (const r of found) {
    assert.deepEqual(searchPortraits(found, r.asset_id), [r])
    const k = JSON.parse(await files.get(r.files.keypoints).text())
    assert.equal(portraitGesture(k, r).canvas_width, r.width)
    assert.equal(sha(Buffer.from(await files.get(r.files.original).arrayBuffer())), r.sha256)
  }
  const single = await portraitFolders(await folder('我的写真', rows[0]))
  assert.deepEqual(single.rows, [rows[0]])
})

test('pack paths stay scoped and no unrelated document is opened', async () => {
  const a = await folder('资料/A', rows[0])
  const b = await folder('资料/B', rows[0])
  let opened = 0
  const privateFile = (path) => {
    const file = entry(path, 'private')
    file.text = file.arrayBuffer = () => {
      opened++
      throw Error('unrelated file')
    }
    return file
  }
  const unrelated = [
    '资料/账单.pdf',
    '资料/公司/内部/index.jsonl',
    '资料/../index.jsonl',
    '资料/%2e%2e/index.jsonl',
    '资料/..\\private/index.jsonl',
    '资料/．．/index.jsonl',
    '资料/：/index.jsonl',
    '资料/.git/index.jsonl',
    '资料/A/别的系列/别的照片/original.jpg',
  ].map(privateFile)
  const partial = await portraitFolders([...a.slice(0, -1), b.at(-1), ...unrelated])
  assert.equal(partial.invalid, 1)
  assert.equal(partial.rows.length, 0)
  const forged = { ...rows[0], files: { ...rows[0].files, action: '../B/' + rows[0].files.action } }
  const mixed = await portraitFolders([
    entry('资料/A/index.jsonl', JSON.stringify(forged)),
    ...a.slice(1),
    ...b,
    ...unrelated,
  ])
  assert.equal(mixed.invalid, 1)
  assert.equal(mixed.rows.length, 1)
  assert(mixed.files.get(rows[0].files.action).webkitRelativePath.startsWith('资料/B/'))
  assert.equal(opened, 0)
  await assert.rejects(portraitFolders(unrelated), /index.jsonl/)
  await assert.rejects(portraitFolders([...a, entry('别的目录/index.jsonl', json)]), /index.jsonl/)
})

test('conflicting IDs are quarantined, tampering is not counted as a duplicate, and reads can stop', async () => {
  const files = await folder('照片/甲', rows[0])
  const replacement = await folder('照片/乙', rows[0])
  const pos = replacement.findIndex((file) => file.name.startsWith('original.'))
  const original = replacement[pos]
  const bytes = new Uint8Array(await original.arrayBuffer())
  bytes[bytes.length - 1] ^= 1
  replacement[pos] = entry(original.webkitRelativePath, bytes)
  const bad = await portraitFolders([...files, ...replacement])
  assert.equal(bad.rows.length, 0)
  assert.equal(bad.invalid, 2)
  assert.equal(bad.duplicates, 0)
  const revised = {
    ...rows[0],
    sha256: sha(bytes),
    checksums: { ...rows[0].checksums, original: sha(bytes) },
  }
  replacement[0] = entry(replacement[0].webkitRelativePath, JSON.stringify(revised))
  const conflict = await portraitFolders([...files, ...replacement])
  assert.equal(conflict.invalid, 2)
  assert.equal(conflict.files.size, 0)
  const stop = new AbortController()
  stop.abort()
  await assert.rejects(portraitFolders(files, stop.signal), { name: 'AbortError' })
})

test('published album has resolvable unique sets and an actual searchable sample', async () => {
  assert.equal(invalid, 0)
  assert(rows.length > 0)
  assert.equal(new Set(rows.map((r) => r.sha256)).size, rows.length)
  assert.equal(new Set(rows.map((r) => r.checksums.action)).size, rows.length)
  assert.equal(await readFile(join(root, 'ATTRIBUTION.md'), 'utf8'), credits(rows))
  for (const r of rows) {
    for (const [key, rel] of Object.entries(r.files)) {
      const path = resolve(root, rel)
      assert.equal((await stat(path)).size, r.bytes[key])
    }
    const doc = JSON.parse(await readFile(join(root, r.files.keypoints), 'utf8'))
    assert.equal(doc.asset_id, r.asset_id)
    assert.equal(doc.original_sha256, r.sha256)
    assert.deepEqual([doc.width, doc.height], [r.width, r.height])
    assert.equal(doc.body.length, 18)
    assert.equal(doc.hands.left.points.length, 21)
    assert.equal(doc.hands.right.points.length, 21)
    assert(r.source.author && r.source.license && r.source.age_sources?.length)
  }
  const match = searchPortraits(rows, '泳装＋侧坐＋支撑＋全身').find(
    (r) => r.asset_id === 'FC00E79E4D0DA24686',
  )
  assert(match)
  const doc = JSON.parse(await readFile(join(root, match.files.keypoints), 'utf8'))
  assert.doesNotThrow(() => portraitGesture(doc, match))
  assert.equal(sha(await readFile(join(root, match.files.original))), match.sha256)
})

test('packaging ignores private files, pending records and non-indexed photos', async (t) => {
  const temp = await mkdtemp(join(tmpdir(), 'fc-review-'))
  t.after(() => rm(temp, { recursive: true, force: true }))
  const r = rows[0]
  const pending = { ...r, status: 'review', asset_id: 'HOLD' }
  await mkdir(join(temp, r.series_id, r.asset_id), { recursive: true })
  for (const path of Object.values(r.files))
    await writeFile(join(temp, path), await readFile(join(root, path)))
  await writeFile(join(temp, 'index.jsonl'), JSON.stringify(r) + '\n' + JSON.stringify(pending) + '\n')
  await writeFile(join(temp, 'candidates.csv'), 'private')
  await writeFile(join(temp, 'unknown.jpg'), 'private')
  const to = join(temp, 'site')
  await distribute(temp, to)
  assert.equal(await readFile(join(to, 'index.jsonl'), 'utf8'), JSON.stringify(r) + '\n')
  for (const name of ['candidates.csv', 'unknown.jpg'])
    await assert.rejects(stat(join(to, name)), { code: 'ENOENT' })
  await writeFile(join(temp, r.files.action), 'changed')
  await assert.rejects(distribute(temp, join(temp, 'altered')), /invalid action/)
})

test('occlusion, detector visibility and image coordinates stay distinct', () => {
  const row = rows[0]
  const points = Array.from({ length: 33 }, () => [0.4, 0.25, 0.925])
  points[11] = [0.6, 0.5, 0.95]
  points[12] = [0.3, 0.6, 0.95]
  points[16] = [0.1, 0.1, 0.08]
  points[27] = [0.3, 1.1, 0.95]
  const input = {
    width: 600,
    height: 900,
    sha256: row.sha256,
    exif_orientation: 6,
    model: {},
    samples: [{ cw_quarter_turns: 0, body: [points], hands: [] }],
  }
  const d = coordinates('TEST', input, { hide: ['left_ear', 'left_wrist'] })
  assert.equal(d.orientation_transform, 'rotate-90-cw')
  assert.equal(d.body[1].state, 'derived')
  assert.equal(d.body[1].x_px, 270)
  assert.equal(d.body[1].y_px, 495)
  assert.equal(d.body[4].state, 'occluded')
  assert.equal(d.body[13].state, 'out_of_frame')
  assert.equal(d.body[17].x_px, null)
  assert(d.hands.left.points.every((p) => p.x_px === null && p.y_px === null))
  assert.deepEqual(d.openpose.people[0].pose_keypoints_2d.slice(12, 15), [null, null, null])
  assert.throws(
    () => coordinates('TEST', input, { whole: { all: true } }, { sha256: 'other' }),
    /Different photograph/,
  )
})

test('a separate publisher credit stays linked without allowing Markdown injection', () => {
  const record = structuredClone(rows[0])
  record.source.provider_url = 'https://photos.example/author/work(2)/'
  const text = credits([record])
  assert.match(text, /摄影方原页\]\(https:\/\/photos\.example\/author\/work%282%29\/\)/)
  assert.equal(
    portraitIndex(JSON.stringify(record)).rows[0].source.provider_url,
    record.source.provider_url,
  )
  for (const bad of [
    'javascript:alert()',
    'https://user@photos.example/a',
    'https://photos.example/\nX',
  ]) {
    record.source.provider_url = bad
    assert.throws(() => credits([record]))
  }
  record.source.provider_url = {}
  assert.equal(portraitIndex(JSON.stringify(record)).invalid, 1)
})

test('verified legacy folders can open local picks without adding digests to the original manifest', async () => {
  const row = structuredClone(rows.find((r) => r.asset_id === 'FC3A0A611AC2977BF0'))
  const digest = row.sha256
  delete row.sha256
  for (const checksums of [true, false]) {
    if (!checksums) delete row.checksums
    const album = await portraitFolders(await folder('本机旧版', row))
    assert.equal(album.rows.length, 1)
    const picked = album.rows[0]
    assert.equal(picked.sha256, undefined)
    assert.equal(choiceId(picked), row.asset_id)
    assert(!Object.keys(picked).includes('sha256'))
    assert.equal(portraitChoices(album.rows).find((c) => c.id === row.asset_id).local, picked)
    const ref = JSON.parse(await readFile(join(root, row.files.keypoints), 'utf8'))
    assert.equal(ref.original_sha256, digest)
    assert.throws(() => portraitGesture({ ...ref, original_sha256: '0'.repeat(64) }, picked), /原片/)
  }
})
