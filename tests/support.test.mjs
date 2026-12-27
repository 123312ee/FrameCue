import assert from 'node:assert/strict'
import test from 'node:test'
import { fields, poses } from '../src/catalog.ts'
import { applyPose, change, fromPreset, prompt, reviewNotes } from '../src/engine.ts'
import { catalog } from '../src/library.ts'
import { batch } from '../src/mix.ts'
import { readManifest, selectEntry, selectLook } from '../src/packs.ts'
import { compatible, need, place } from '../src/support.ts'

const pack = catalog()
const card = (code) => pack.entries.find((item) => item.data.code === code)
const choose = (...codes) => codes.reduce((r, id) => selectEntry(r, card(id)), fromPreset(0))

test('changing only the gaze keeps every basic pose’s authored support', () => {
  for (const i of poses.keys()) {
    const r = applyPose(fromPreset(0), i)
    const key = 'BM' + String(i).padStart(2, '0')
    const original = card(key).data.requires
    for (const head of fields.head.keys())
      assert.deepEqual(need(change(r, { head }))?.requires, original, key + '/' + head)
  }
  for (const [pose, scene, tag] of [
    ['BM20', 'SC36', 'seat'],
    ['BM02', 'R11', 'outside'],
    ['BM03', 'R11', 'court'],
    ['BM05', 'SC36', 'wall'],
  ]) {
    const r = change(choose(pose, scene), { head: 1 })
    assert.equal(compatible(r), false)
    assert.deepEqual(need(r).requires, [tag])
    assert.ok(reviewNotes(r).some((text) => text.includes('场景没有标注')))
  }
})

test('after leaving a pose card, the new joint configuration governs scene recommendations', () => {
  const r = change(choose('M21', 'SC36'), { left: 12 })
  assert.equal(r.custom.pose, undefined)
  assert.match(prompt(r).positive, /坐在稳固座椅/)
  assert.deepEqual(need(r).requires, ['seat'])
  const pool = batch(r, pack, new Set(), 'chairs', 'scene', 0, 256)
  assert.ok(pool.total > 0)
  assert.ok(pool.list.every((item) => place(item)?.provides?.includes('seat')))
  assert.ok(compatible(selectEntry(r, card('R06'))))
  assert.ok(compatible(change(r, { legs: 0 })))
  assert.deepEqual(need(change(r, { legs: 6 })).requires, ['seat'])
  assert.deepEqual(need(change(r, { legs: 7 })).requires, ['bench'])
})

test('independent edits retain only the remaining equipment and posture requirements', () => {
  const umbrella = change(choose('BM02', 'R11'), { right: 3, legs: 5 })
  assert.deepEqual(need(umbrella).requires, ['seat', 'outside'])
  assert.equal(compatible(umbrella), false)
  assert.equal(compatible(change(umbrella, { prop: 0 })), true)
  const tennis = change(choose('BM03', 'R11'), { left: 0 })
  assert.equal(compatible(tennis), false)
  assert.ok(compatible(change(tennis, { legs: 0 })))
})

test('an imported card can use a sitting sketch without inheriting its furniture requirements', () => {
  const pose = { kind: 'pose', base: 20, file: 'sample.png', name: '坐姿', zh: '坐在床沿' }
  const cards = readManifest({
    format: 'framecue-pack/1',
    entries: [
      { ...pose, code: 'OLD' },
      { ...pose, code: 'BED', bodyZh: '坐在床沿', requires: ['bed'] },
    ],
  })
  const room = choose('R03')
  assert.ok(compatible(selectEntry(room, cards.entries[0])))
  const bed = change(selectEntry(room, cards.entries[1]), { head: 1 })
  assert.deepEqual(need(bed).requires, ['bed'])
  assert.ok(compatible(bed))
  assert.equal(compatible(selectEntry(bed, card('R06'))), false)
  cards.close()
})

test('all published looks remain compatible when only their gaze changes', () => {
  for (const look of pack.looks) {
    const r = selectLook(fromPreset(0), look)
    if (r.custom.pose && !r.custom.pose.bodyZh) continue
    const edited = change(r, { head: (r.parts.head + 1) % fields.head.length })
    assert.ok(compatible(edited), look.pose.data.code + '/' + look.scene.data.code)
  }
})
