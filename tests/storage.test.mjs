import test from 'node:test'
import assert from 'node:assert/strict'
import { fromPreset, readSaved, exportSaved, maxSaved, maxBackupMiB } from '../src/engine.ts'
import { LocalList, removeSaved } from '../src/storage.ts'
import { markDuplicates, parseTags, renderTags } from '../src/mix.ts'
const row = (title) => ({ title, recipe: fromPreset(0) })
const make = (raw = null) => {
  let fail = false
  const local = {
    getItem: () => raw,
    setItem: (_key, value) => {
      if (fail) throw Error('quota')
      raw = value
    },
    removeItem: () => {
      raw = null
    },
  }
  const tab = () => new LocalList('data', readSaved, exportSaved, () => local)
  return { a: tab(), b: tab(), view: () => tab().read(), setFailure: (value) => (fail = value) }
}
test('stale tabs preserve other drafts and delete the item shown in the dialog', async () => {
  const { a, b, view } = make()
  assert.equal(a.read().length, 0)
  assert.equal(b.read().length, 0)
  const [chosen] = await a.update((old) => [row('A'), ...old])
  await b.update((old) => [row('B'), ...old])
  assert.deepEqual(
    a.read().map((x) => x.title),
    ['B', 'A'],
  )
  await a.update((old) => removeSaved(old, chosen))
  assert.deepEqual(view(), [row('B')])
  await assert.rejects(
    b.update((old) => removeSaved(old, chosen)),
    /移除/,
  )
  assert.deepEqual(view(), [row('B')])
})
test('a failed write can be backed up without losing an external correction', async () => {
  const { a, b, view, setFailure } = make()
  await a.update((old) => [row('original'), ...old])
  setFailure(true)
  await a.update((old) => [row('backup'), ...old])
  assert.equal(a.temporary, true)
  assert.equal(a.read()[0].title, 'backup')
  setFailure(false)
  await b.update((old) => [row('B'), ...old])
  await a.update((old) => [row('C'), ...old])
  assert.equal(a.temporary, true)
  assert.deepEqual(
    view().map((s) => s.title),
    ['B', 'original'],
  )
  assert.deepEqual(
    a.read().map((s) => s.title),
    ['C', 'backup', 'original'],
  )
})
test('an unreadable prior format stays intact', async () => {
  const { a, b } = make('{"format":"newer"}')
  await a.update((old) => [row('A'), ...old])
  assert.equal(a.temporary, true)
  assert.deepEqual(b.read(), [])
})
test('a full collection of long bilingual edits round trips in a single file', () => {
  const value = row('海边')
  value.recipe.edit = { positive: '霞'.repeat(8000), negative: '树'.repeat(3000), lang: 'zh' }
  const input = Array.from({ length: maxSaved }, (_, i) => ({ ...value, title: String(i + 1) }))
  const raw = exportSaved(input)
  assert.ok(Buffer.byteLength(raw) > 2 * 1024 * 1024)
  assert.ok(Buffer.byteLength(raw) < maxBackupMiB * 1024 * 1024)
  assert.deepEqual(readSaved(JSON.parse(raw)), input)
})
test('deduplication retains the first enabled tag and its adjusted weight', () => {
  const tags = parseTags('city park, double bench, city_park, sunlight, sunlight')
  tags[0].active = false
  tags[2].weight = 1.3
  markDuplicates(tags)
  for (const t of tags) if (t.duplicate) t.active = false
  assert.equal(renderTags(tags), 'double bench, (city_park:1.3), sunlight')
  tags[0].active = true
  assert.equal(markDuplicates(tags)[2].duplicate, true)
})

test('local trial settings survive JSON and storage without image URLs or unknown keys', async () => {
  const shot = { pass: 'fine', seed: 2147483647, adapt: true, pose: false }
  const item = { ...row('试拍'), shot }
  const { a, b } = make()
  await a.update(() => [item])
  assert.deepEqual(b.read(), [item])
  const parse = (extra) => readSaved(JSON.parse(exportSaved([{ ...item, shot: { ...shot, ...extra } }])))
  assert.deepEqual(parse({ url: 'blob:temporary', localFile: 'not-present.png' }), [item])
  assert.equal(parse({ pass: 'quick', seed: 0 })[0].shot.seed, 0)
  for (const bad of [
    { seed: -1 },
    { seed: 2 ** 31 },
    { seed: 0.1 },
    { seed: '5' },
    { pose: 'false' },
    { adapt: 0 },
    { pass: 'test' },
  ]) {
    assert.throws(() => parse(bad), /试拍参数/)
  }
  assert.deepEqual(readSaved(JSON.parse(exportSaved([row('legacy')]))), [row('legacy')])
})
