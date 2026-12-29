import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm, stat, writeFile, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { distribute, credits } from '../tools/portraits/distribute.mjs'
import { portraitIndex, searchPortraits, portraitGesture } from '../src/portraits.ts'
import { coordinates } from '../tools/portraits/keypoints.mjs'

const root = fileURLToPath(new URL('../assets/portraits/', import.meta.url))
const sha = (b) => createHash('sha256').update(b).digest('hex')
const json = await readFile(join(root, 'index.jsonl'), 'utf8')
const { rows, invalid } = portraitIndex(json)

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
