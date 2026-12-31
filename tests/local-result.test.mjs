import { test } from 'node:test'
import assert from 'node:assert/strict'
import { resultSource } from '../src/local-result.ts'
import { comparePose, hasComparablePose } from '../src/pose-check.ts'
import { fromLandmarks, poseDocument } from '../src/skeleton.ts'

test('a trial remembers only its submitted work, even if the studio changes while tracking is closed', () => {
  const work = { recipe: { ratio: 3 }, orbit: { width: 480, height: 640 } }
  const template = { id: 'N0011', work: { recipe: { ratio: 1 } } }
  const guide = { prompt: 'draft', credit: 'credits' }
  const transfer = { guide, template }
  const direct = resultSource(work, guide, transfer, true)
  const studio = resultSource(work, undefined, transfer, false)
  work.recipe.ratio = 0
  work.orbit.width = 99
  template.work.recipe.ratio = 5
  assert.deepEqual(direct, {
    origin: 'template',
    templateId: 'N0011',
    work: { recipe: { ratio: 1 } },
    promptEdited: true,
  })
  assert.deepEqual(studio, {
    origin: 'studio',
    work: { recipe: { ratio: 3 }, orbit: { width: 480, height: 640 } },
    promptEdited: false,
  })
})

test('an imported or portrait guide never inherits template identity, photo pixels or studio work', () => {
  const work = { recipe: { note: 'private text' } }
  const template = { id: 'N0011', work }
  const guide = { prompt: 'draft', credit: 'FrameCue · N0011 · demo' }
  const transfer = { guide, preview: 'private pixels' }
  assert.deepEqual(resultSource(work, guide, transfer, false), {
    origin: 'portrait',
    promptEdited: false,
  })
  for (const gallery of [undefined, transfer, { ...transfer, template }]) {
    assert.deepEqual(resultSource(work, { ...guide }, gallery, true), {
      origin: 'import',
      promptEdited: true,
    })
  }
})

test('only usable shoulder-to-ankle references permit comparison, with missing points excluded', () => {
  const pts = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.75, v: 0.93 }))
  const map = poseDocument(fromLandmarks(pts), 480, 640)
  const ref = map.people[0].pose_keypoints_2d
  ref.fill(0, 6, 42) // A face and neck alone give no body joints.
  assert.equal(hasComparablePose(undefined), false)
  assert.equal(hasComparablePose(map), false)
  assert.throws(() => comparePose(map, [pts], 480, 640), /没有可可靠对照/)
  for (const triple of [
    [10, 21, 0.54],
    [480, 0, 1],
    [0, 640, 1],
    [1, Infinity, 1],
    [1, 5, NaN],
  ]) {
    ref.splice(6, 3, ...triple)
    assert.equal(hasComparablePose(map), false)
  }
  ref.splice(6, 3, 240, 480, 0.55)
  assert.equal(hasComparablePose(map), true)
  assert.equal(hasComparablePose({ ...map, people: [...map.people, ...map.people] }), false)
  for (const kind of ['template', 'photo', 'import']) {
    const out = comparePose(map, [pts], 640, 640, kind)
    assert.equal(out.reference, kind)
    assert.equal(out.points.length, 1)
    assert.deepEqual(out.points[0].target, [320, 480])
    assert.equal(out.excluded.length, 11)
    assert.equal(out.within_5pct, 1)
  }
})
