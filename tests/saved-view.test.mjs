import { test } from 'node:test'
import assert from 'node:assert/strict'
import { catalog, findRecipes, changesFromBook } from '../src/library.ts'
import { readSaved, snapshot, exportSaved, change } from '../src/engine.ts'
import { ratios } from '../src/catalog.ts'
import { direction } from '../src/direction.ts'
import { poseViewport } from '../src/pose3d.ts'
import { readSavedView, resumeView, saveView, frameSize } from '../src/saved-view.ts'
import { replayOrbit } from '../src/sample-view.ts'
import { addSaved } from '../src/saving.ts'

const recipe = structuredClone(catalog().recipeBook[46].recipe)
recipe.ratio = 0
const fromFile = (entry) => readSaved(JSON.parse(exportSaved([entry])))[0]
const view = { yaw: -22, pitch: 9, zoom: 1.08, panX: 0.03, panY: -0.02, upper: false }
const original = { width: 1350, height: 1800, follow: true, view, references: false }

test('a saved lens restores its joint grid and prompt, without a bitmap, mesh or inspector mode', () => {
  const entry = snapshot(recipe, 'en', 'After the rain', ['left', 'ratio'])
  const before = replayOrbit(recipe, original)
  assert.ok(before)
  before.settings.bones = true
  before.settings.move = true
  entry.orbit = saveView(before, false)
  before.settings.view.yaw = 33
  const saved = fromFile(entry)
  assert.deepEqual(saved.orbit, original)
  assert.deepEqual(saved, entry)
  assert.ok(
    !/canvas|data:image|projection|canvas_width|points|move|bones/.test(JSON.stringify(saved.orbit)),
  )
  const after = replayOrbit(saved.recipe, saved.orbit)
  assert.ok(after)
  assert.deepEqual(after.guide.doc, before.guide.doc)
  assert.equal(after.settings.bones, false)
  assert.equal(after.settings.move, false)
  assert.equal(
    direction(saved.recipe, 'en', false, after).positive,
    direction(recipe, 'en', false, replayOrbit(recipe, original)).positive,
  )
  assert.equal(findRecipes([saved], '机位').length, 1)
  assert.equal(addSaved([saved], entry).length, 1)
  const moved = structuredClone(saved)
  moved.orbit.view.panX = 0
  assert.equal(addSaved([saved], moved).length, 2)
})

test('free viewport and selected ratio cameras keep the saved pixel grid on another display', () => {
  for (const [i, ratio] of ratios.entries()) {
    const [a, b] = ratio.split(':').map(Number)
    const { w, h } = frameSize(a, b)
    const value = readSavedView({ ...original, width: w, height: h }, i)
    assert.ok(resumeView(value, i).follow)
    assert.deepEqual(resumeView(value, (i + 1) % ratios.length).size, { w, h })
  }
  for (const [width, height] of [
    [1289, 741],
    [390, 456],
    [576, 659],
  ]) {
    const { w, h } = poseViewport(width, height)
    const row = {
      title: 'Free view',
      recipe,
      orbit: { ...original, follow: false, width: w, height: h },
    }
    const stored = fromFile(row).orbit
    const settings = resumeView(stored, 4)
    const phone = poseViewport(278, 348, undefined, settings.size)
    assert.equal(phone.w, w)
    assert.equal(phone.h, h)
    assert.ok(phone.screenW <= 265 && phone.screenH <= 335)
    assert.ok(Math.abs(phone.screenW / phone.screenH - w / h) < 1e-7)
    assert.deepEqual(saveView(replayOrbit(recipe, stored), false), row.orbit)
  }
})

test('borrowing a camera changes the photographed look, keeps the lens and leaves both recipes alone', () => {
  const first = structuredClone(recipe)
  const second = { ...change(first, { shoes: 2 }), ratio: 1 }
  const saved = structuredClone(original)
  const untouched = JSON.stringify([first, second, saved])
  const A = replayOrbit(first, saved)
  const B = replayOrbit(second, saved)
  assert.deepEqual(B.settings.view, A.settings.view)
  assert.equal(A.ratio, B.ratio)
  assert.equal(B.settings.follow, false)
  assert.deepEqual([B.guide.w, B.guide.h], [1350, 1800])
  assert.equal(JSON.stringify([first, second, saved]), untouched)
  const copy = fromFile({ title: 'Another', recipe: second, orbit: saveView(B, true) })
  assert.equal(copy.orbit.references, true)
  assert.equal(copy.orbit.follow, false)
  assert.deepEqual(replayOrbit(copy.recipe, copy.orbit).guide.doc, B.guide.doc)
})

test('reject malformed or conflicting lens metadata before allocating a canvas', () => {
  const row = { title: 'Lens', recipe, orbit: original }
  for (const patch of [
    { width: 0 },
    { height: 1801 },
    { width: 1400 },
    { width: 1350.25 },
    { follow: 1 },
    { references: null },
    { view: [] },
    { width: '1350' },
    { height: -1, follow: false },
    { height: 1450, follow: false },
  ]) {
    assert.throws(() => fromFile({ ...row, orbit: { ...original, ...patch } }), /机位/)
  }
  for (const patch of [
    { yaw: 181 },
    { pitch: 91 },
    { pitch: -41 },
    { zoom: 0.54 },
    { zoom: 3.01 },
    { panX: -0.451 },
    { panY: NaN },
    { yaw: null },
    { upper: 0 },
  ]) {
    assert.throws(
      () => fromFile({ ...row, orbit: { ...original, view: { ...view, ...patch } } }),
      /机位/,
    )
  }
  for (const other of [{ shot: {} }, { plan: {} }])
    assert.throws(() => fromFile({ ...row, ...other }), /机位/)
  const sanitized = fromFile({
    ...row,
    orbit: { ...original, src: 'bad', view: { ...view, extra: 123 } },
  })
  assert.deepEqual(sanitized.orbit, original)
  assert.equal(fromFile({ title: 'Old recipe', recipe }).orbit, undefined)
})

test('full-frame card gestures make frame sides and canopy margins explicit without altering hand edits', () => {
  const r = structuredClone(recipe)
  const before = JSON.stringify(r)
  const shot = direction(r, 'zh', false)
  assert.match(shot.motion, /画面左侧的手在肩旁/)
  assert.match(shot.motion, /画面右侧空出的手臂/)
  assert.match(shot.look.camera, /保留完整伞顶，伞沿外留出空间/)
  assert.equal(JSON.stringify(r), before)
  const direct = { ...r, edit: { lang: 'zh', positive: '画面左手撑伞。', negative: '' } }
  assert.equal(direction(direct, 'zh', true).positive, direct.edit.positive)
  assert.doesNotMatch(direction(change(r, { frame: 3 }), 'zh', false).look.camera, /保留完整伞顶/)
})

test('book provenance survives a foreign look of the same number and detects translated and tag edits', () => {
  const image = { ...structuredClone(recipe), basedOn: 47, builtInBook: true }
  const foreign = {
    recipeBook: [
      { title: '047 · another', recipe: change(image, { shoes: image.parts.shoes === 7 ? 0 : 7 }) },
    ],
  }
  assert.deepEqual(changesFromBook(image, foreign), [])
  assert.ok(changesFromBook({ ...image, builtInBook: undefined }, foreign).length > 0)
  const revised = structuredClone(image)
  revised.custom.pose.keywords += ', looking up'
  assert.deepEqual(changesFromBook(revised, foreign), ['动作图卡'])
  if (revised.custom.outfit) {
    revised.custom.outfit.en += ', pink pockets'
    assert.equal(changesFromBook(revised, foreign).length, 2)
  }
})

test('the borrowed phone portrait format stays 9:16 despite the rounded 1013px width', () => {
  const shot = replayOrbit({ ...recipe, ratio: 0 }, { ...original, width: 1013 })
  assert.equal(shot.settings.follow, false)
  assert.equal(shot.guide.doc.canvas_width, 1013)
  assert.equal(shot.ratio, '9:16')
  assert.match(direction(recipe, 'en', false, shot).positive, /9:16/)
})

test('SD motion tags keep the gaze at the pavement until a manual change', () => {
  assert.match(direction(recipe, 'sd', false).motion, /looking down/)
  assert.doesNotMatch(direction(change(recipe, { head: 0 }), 'sd', false).motion, /looking down/)
})
