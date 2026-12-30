// Inspect previously authenticated bodies only. Never modify a photo, its
// annotation, the signed pack manifest or a local user's directory.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { firstLook } from '../../src/mixes.ts'
import { portraitGesture } from '../../src/portraits.ts'
import { photoGuideStatus } from '../../src/portrait-brief.ts'
import { gestureLimbs, readGesture } from '../../src/rig-import.ts'
import { catalog, verifiedRows } from './install.mjs'

const args = process.argv.slice(2)
const write = args[0] === '--write'
const dirs = write ? args.slice(1) : args
assert(dirs.length, '请指定一个或多个原始分包目录')
const initial = firstLook(true)
const counts = [0, 0, 0, 0, 0]
const totals = { pose: 0, wrist: 0, none: 0, isolated: 0 }
const byID = new Map(catalog.map((pack) => [pack.ids[0], pack]))
const seen = new Set()
for (const dir of dirs) {
  const rows = verifiedRows(await readFile(join(dir, 'index.jsonl')))
  const pack = byID.get(rows[0].asset_id)
  assert(pack && !seen.has(pack.tag), '重复的分包')
  seen.add(pack.tag)
  const masks = [],
    guides = []
  for (const row of rows) {
    const raw = await readFile(join(dir, row.files.keypoints))
    assert.equal(createHash('sha256').update(raw).digest('hex'), row.checksums.keypoints, row.asset_id)
    const pose = portraitGesture(JSON.parse(raw), row)
    const mask = gestureLimbs(pose)
    if (mask) readGesture(initial, pose)
    else assert.throws(() => readGesture(initial, pose), /肩、肘、腕/)
    counts[mask.toString(2).replaceAll('0', '').length]++
    masks.push(mask)
    const guide = photoGuideStatus(pose)
    guides.push(guide)
    totals[guide]++
  }
  assert.deepEqual(
    rows.map((r) => [r.width, r.height]),
    pack.cards.map((c) => [c.width, c.height]),
    pack.tag + ' 画幅与索引不符',
  )
  const sizes = rows.map((row) => Object.values(row.bytes).reduce((a, n) => a + n, 0))
  if (write) {
    pack.limbs = masks
    pack.shotBytes = sizes
    pack.guides = guides
  } else {
    assert.deepEqual(masks, pack.limbs, pack.tag + ' 导入标记与实测不符')
    assert.deepEqual(guides, pack.guides, pack.tag + ' 二维姿态标记与实测不符')
    assert.deepEqual(sizes, pack.shotBytes, pack.tag + ' 单张大小与清单不符')
  }
}
if (write)
  await writeFile(new URL('./packs.json', import.meta.url), JSON.stringify(catalog, null, 2) + '\n')
console.log(
  '控制图',
  totals.pose + totals.wrist,
  '腕点复核',
  totals.wrist + totals.isolated,
  '无连线',
  totals.none + totals.isolated,
)
console.log(seen.size + ' 个分包，各有 0–4 条可用肢体的照片数', counts)
