import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog } from '../src/library.ts'
import { compose, exampleFor, startLens, savedCamera } from '../src/stage.ts'
import { surface } from '../src/shot-guide.ts'
import { exportSaved, readSaved, fromPreset } from '../src/engine.ts'
import { camera } from '../src/pose3d-render.ts'
import { sampleView, matchesLens } from '../src/sample-view.ts'
import { currentCloset, changeCloset } from '../src/closet.ts'

const book = catalog()
const recipe = structuredClone(book.recipeBook[412].recipe)
const edit = { lang: 'zh', positive: '保留构图。', negative: '' }
const original = { recipe }
const frame = (work) => compose(work, book, 320)
const reload = (work) => readSaved(JSON.parse(exportSaved([{ ...work, title: '复核' }])))[0]

test('a manual draft keeps the implicit lens without matching the published sample or its seed', () => {
  const before = frame(original)
  const controls = before.guide().doc
  const depth = surface(before.guide()).depth
  assert.equal(startLens(before).yaw, -38)
  for (const delta of [
    { edit },
    { edit: { ...edit, positive: edit.positive + '！' } },
    { note: '一行补充' },
  ]) {
    const work = reload({ recipe: { ...recipe, ...delta } })
    assert.equal(exampleFor(work, book), undefined)
    assert.equal(sampleView(work.recipe, book), undefined)
    assert.equal(work.shot, undefined)
    const after = frame(work)
    assert.deepEqual(startLens(after), startLens(before))
    assert.ok(!matchesLens(work.recipe, book, after.view))
    assert.deepEqual(after.guide().doc, controls)
    assert.deepEqual(surface(after.guide()).depth, depth)
  }
})
test('an explicitly chosen lens always wins and a book number cannot supply a camera', () => {
  const orbit = savedCamera(recipe, camera(37, -10))
  const work = reload({ recipe: { ...recipe, edit }, orbit })
  assert.deepEqual(startLens(frame(work)), orbit.view)
  assert.equal(exampleFor(work, book), undefined)
  const unrelated = { recipe: { ...fromPreset(0), basedOn: 413, edit } }
  assert.equal(frame(unrelated).view, undefined)
})
test('changing a garment after punctuation keeps the original orbit, and restoring the source can match again', async () => {
  const { editingLens } = await import('../src/editing-view.ts')
  const typed = { recipe: { ...recipe, edit } }
  const next = changeCloset(typed.recipe, currentCloset(fromPreset(0)))
  const work = reload({ recipe: next, orbit: editingLens(typed, next, book) })
  assert.deepEqual(startLens(frame(work)), startLens(frame(original)))
  assert.equal(exampleFor(work, book), undefined)
  assert.equal(editingLens(work, recipe, book), undefined)
  assert.ok(exampleFor(original, book))
})
test('partial templates preserve the sample lens, hand-picked framing and comparison target across saves', async () => {
  const { templateById, templateShot } = await import('../src/templates.ts')
  const { anchorFor } = await import('../src/editing-view.ts')
  const { comparisonShots } = await import('../src/template-previews.ts')
  const donor = templateById('D0001')
  const shot = { recipe: { ...recipe, edit }, reference: anchorFor(original, book, 123456789) }
  for (const scope of ['outfit', 'pose', 'scene', 'all']) {
    const locks = new Set(scope === 'all' ? ['pose'] : [])
    const next = templateShot(donor, shot, locks, scope, book)
    assert.deepEqual(startLens(frame(next)), startLens(frame(original)), scope)
    assert.equal(next.recipe.parts.frame, recipe.parts.frame)
    assert.deepEqual(next.reference, shot.reference)
    assert.deepEqual(reload(next).orbit, next.orbit)
    if (scope === 'all') {
      const options = comparisonShots(donor, { work: shot, locks, pack: book }).options
      assert.deepEqual(options.find((o) => o.name === '模板套用').work, next)
    }
  }
  const first = { recipe: fromPreset(0) }
  first.orbit = savedCamera(first.recipe, camera(58, 4))
  first.reference = anchorFor({ recipe: first.recipe }, book, 987654321)
  const pose = templateShot(donor, first, new Set(), 'pose', book)
  assert.deepEqual(pose.orbit, first.orbit)
  assert.deepEqual(pose.reference, first.reference)
  assert.equal(pose.recipe.parts.frame, first.recipe.parts.frame)
  assert.equal(pose.recipe.parts.angle, first.recipe.parts.angle)
  assert.equal(pose.recipe.ratio, first.recipe.ratio)
  assert.equal(templateShot(donor, first).reference, undefined)
  assert.equal(templateShot(donor, first).orbit, undefined)
})
test('persisting the same action cannot mark a draft or result as a pose edit', async () => {
  const { templateById, templateShot } = await import('../src/templates.ts')
  const { anchorFor, sourceFor, differences } = await import('../src/editing-view.ts')
  const { describeResult } = await import('../src/result-layer.ts')
  const { sameData } = await import('../src/same-data.ts')
  const typed = { recipe: { ...recipe, edit }, reference: anchorFor(original, book, 123456789) }
  const loaded = reload(typed)
  assert.deepEqual(differences(original, loaded), ['文稿'])
  assert.deepEqual(sourceFor(loaded, book).changes, ['文稿'])
  for (const id of ['D0001', 'N0008']) {
    const work = templateShot(templateById(id))
    const reread = reload(work)
    assert.deepEqual(differences(work, reread), [], id)
    assert.doesNotMatch(describeResult({ origin: 'studio', work, createdAt: 1 }, reread), /旧结果/)
    const changed = structuredClone(work)
    changed.recipe.closet.order.reverse()
    assert.deepEqual(differences(work, changed), ['穿搭'])
  }
  assert.ok(sameData({ b: [1, 2], a: 7, optional: undefined }, { a: 7, b: [1, 2] }))
  assert.ok(!sameData({ b: [1, 2], a: 7 }, { a: 7, b: [2, 1] }))
  assert.ok(!sameData({ x: undefined }, { x: 1 }))
})
