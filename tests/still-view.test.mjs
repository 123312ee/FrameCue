import { test } from 'node:test'
import assert from 'node:assert/strict'
import { accents, selected } from '../src/accents.ts'
import { direction } from '../src/direction.ts'
import { prompt } from '../src/engine.ts'
import { catalog } from '../src/library.ts'
import { captureOrbit } from '../src/orbit-shot.ts'
import { camera, raster } from '../src/pose3d-render.ts'
import { poseScene } from '../src/pose3d-scene.ts'
import { stillContacts } from '../src/pose3d-still.ts'
import { stillInFrame } from '../src/pose3d-still-view.ts'
import { requestFor } from '../src/shoot.ts'

const pack = catalog()
const recipe = (n) => structuredClone(pack.recipeBook[n - 1].recipe)
const options = { seed: 89, pose: false, adapt: false, pass: 'quick' }

test('every authored still is included, while a waist crop excludes only the off-camera props', () => {
  for (const { recipe: r } of pack.recipeBook)
    assert.equal(stillInFrame(r), !!r.accents?.prop, r.accents?.prop)
  const r = recipe(175)
  const excluded = []
  for (const item of accents.filter((a) => a.kind === 'prop')) {
    r.accents.prop = item.code
    if (!stillInFrame(r)) excluded.push(item.code)
  }
  assert.deepEqual(excluded.sort(), ['XT002', 'XT003', 'XT004', 'XT005', 'XT018', 'XT032', 'XT033'])
})

test('a cropped still stays selected but is absent from prompts and the trial request', () => {
  const r = recipe(175)
  r.accents.prop = 'XT004'
  const original = structuredClone(r)
  const item = selected(r, 'prop')
  for (const [lang, text] of [
    ['zh', item.zh],
    ['en', item.en],
    ['sd', item.cue],
  ]) {
    assert.ok(!prompt(r, lang).positive.includes(text))
    const plan = direction(r, lang)
    assert.ok(!plan.positive.includes(text))
    assert.equal(plan.details?.prop, undefined)
  }
  assert.equal(requestFor(r, options, pack).data.accents?.prop, undefined)
  assert.deepEqual(r, original)
  r.parts.frame = 1
  assert.ok(stillInFrame(r))
  assert.ok(prompt(r).positive.includes(item.zh))
  assert.equal(requestFor(r, options, pack).data.accents?.prop, item.code)
})

const w = 225,
  h = 300
function orbitFor(r) {
  const { mesh, rig } = poseScene(r)
  const noProp = structuredClone(r)
  delete noProp.accents.prop
  const { mesh: base } = poseScene(noProp)
  const shadows = stillContacts(rig)
  return (view, expected) => {
    const settings = { view, follow: true, bones: false, depth: false, move: false }
    const orbit = captureOrbit(r, mesh, rig, settings, w, h)
    const { projection } = orbit.guide
    const depth = (m) => {
      const z = new Float32Array(w * h)
      raster(m, projection, w, h, new Uint8ClampedArray(w * h * 4), z)
      return z
    }
    const full = depth(mesh),
      empty = depth(base)
    const visible = full.some((d, i) => d > empty[i] + 0.00001)
    assert.equal(visible, expected)
    assert.equal(stillInFrame(r, orbit), visible)
    const plan = direction(r, 'zh', true, orbit)
    const item = selected(r, 'prop')
    assert.equal(plan.positive.includes(item.zh), visible)
    assert.equal(plan.details?.prop, visible ? item.code : undefined)
    assert.equal(stillContacts(rig), shadows)
    return orbit
  }
}

test('orbit pan, zoom and an under-floor camera use the projection while keeping the live scene intact', () => {
  const r = recipe(413)
  const shot = orbitFor(r)
  const view = camera(-38, 5)
  shot(view, true)
  shot({ ...view, panX: 0.375, panY: 0.05 }, false)
  const close = { ...view, zoom: 2.5, panX: -0.36 }
  assert.equal(shot({ ...close, panY: 0.75 }, true).frame, 3)
  assert.equal(shot({ ...close, panY: 0.86 }, false).frame, 3)
  shot(camera(-38, -28), false)
  shot(view, true)
})

test('zooming out can recover a still excluded by the standard camera', () => {
  const r = recipe(175)
  r.accents.prop = 'XT004'
  assert.equal(stillInFrame(r), false)
  const shot = orbitFor(r)
  shot(camera(), true)
  assert.equal(stillInFrame(r), false)
})
