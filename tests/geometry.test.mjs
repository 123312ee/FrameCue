import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ratios } from '../src/catalog.ts'
import { readManifest, selectLook } from '../src/packs.ts'
import { change, fixSome, fromPreset, problems, prompt } from '../src/engine.ts'
import { studioJoints, effectiveFrame } from '../src/drawing.ts'
import { studioPose } from '../src/skeleton.ts'

const pack = readManifest(JSON.parse(readFileSync(new URL('../art/studio.json', import.meta.url))))
const recipe = (code) =>
  selectLook(
    fromPreset(0),
    pack.looks.find((l) => l.pose.data.code === code),
  )
import { fittedRig, poseRig } from '../src/pose3d-rig.ts'
const box = (r) => {
  const framed = change(r, { frame: effectiveFrame(r) })
  const { w, h } = fittedRig(framed, poseRig(framed))
  return [0, 0, w, h]
}
const joint = (doc, index) => doc.people[0].pose_keypoints_2d.slice(index * 3, index * 3 + 3)

test('a fixed crop limits the preview, wording and COCO export without changing the requested framing', () => {
  const original = recipe('I21')
  assert.equal(original.custom.pose.fixedShot, true)
  assert.equal(original.parts.frame, 0)
  for (const frame of [4, 2, 1]) {
    const r = change(original, { frame })
    const before = structuredClone(r)
    assert.equal(effectiveFrame(r), 0)
    assert.deepEqual(box(r), box(original))
    assert.deepEqual(studioPose(r), studioPose(original))
    for (const lang of ['zh', 'en', 'sd'])
      assert.equal(prompt(r, lang).positive, prompt(original, lang).positive)
    assert.match(problems(r)[0].title, /固定景别/)
    assert.deepEqual(fixSome(r, new Set(['frame'])), before)
    assert.deepEqual(r, before)
  }
})

test('portrait width adjustments never uncover knees or ankles behind a sofa', () => {
  const source = recipe('I21')
  for (const ratio of ratios.keys())
    for (const angle of [0, 1, 2])
      for (const frame of [0, 1]) {
        const r = change(source, { frame, angle })
        r.ratio = ratio
        const pose = studioPose(r)
        const [x, y, w, h] = box(r)
        assert.ok([x, y, w, h].every(Number.isFinite))
        assert.ok(Math.abs(w / h - pose.canvas_width / pose.canvas_height) < 1e-8)
        for (const index of [4, 7]) assert.equal(joint(pose, index)[2], 1)
        for (const index of [9, 10, 12, 13]) assert.deepEqual(joint(pose, index), [0, 0, 0])
      }
})

test('a tighter portrait stays tight and a suggested wider crop remains optional', () => {
  const close = change(recipe('I21'), { frame: 3 })
  assert.equal(effectiveFrame(close), 3)
  assert.ok(
    studioJoints(close).filter((x) => x.v).length <
      studioJoints(recipe('I21')).filter((x) => x.v).length,
  )
  const r = change(recipe('M08'), { frame: 3 })
  r.ratio = 0
  assert.equal(effectiveFrame(r), 3)
  assert.match(problems(r)[0].title, /更宽的取景/)
  const locked = fixSome(r, new Set(['frame']))
  const widened = fixSome(r, new Set())
  assert.equal(locked.parts.frame, 3)
  assert.equal(widened.parts.frame, 2)
  for (const index of [4, 7]) {
    assert.deepEqual(joint(studioPose(locked), index), [0, 0, 0])
    assert.equal(joint(studioPose(widened), index)[2], 1)
  }
})
