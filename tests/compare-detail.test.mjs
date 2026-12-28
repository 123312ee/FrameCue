import test from 'node:test'
import assert from 'node:assert/strict'
import { limitFocus, detailTargets } from '../src/compare-detail.ts'
import { catalog } from '../src/library.ts'
import { poseDocument } from '../src/skeleton.ts'
import { direction, studioFrame } from '../src/direction.ts'
import { requestFor } from '../src/shoot.ts'
import { poseRig, fittedRig, projectBody } from '../src/pose3d-rig.ts'
import { sampleOrbit } from '../src/sample-view.ts'

test('inspection clamps at image edges, and omits missing regions', () => {
  assert.deepEqual(limitFocus({ x: -1, y: 1.5, scale: 4 }), { x: 0.125, y: 0.875, scale: 4 })
  assert.deepEqual(limitFocus({ x: -1, y: 1.5, scale: 0.5 }), { x: 0.5, y: 0.5, scale: 1 })
  const p = Array.from({ length: 18 }, () => ({ x: 0, y: 0, v: 0 }))
  const visible = () => detailTargets(poseDocument(p, 1001, 1001))
  assert.deepEqual(visible(), [])
  p[4] = { x: 0.7, y: 0.6, v: 0.98 }
  assert.deepEqual(
    visible().map((t) => t.id),
    ['hand'],
  )
  assert.equal(visible()[0].focus.x, 0.7)
  p[7] = { x: 0.3, y: 0.3, v: 1 }
  const hands = visible()[0].focus
  assert.equal(hands.x, 0.5)
  assert.ok(hands.scale > 1 && hands.scale <= 2.5)
  p[0] = { x: 0.02, y: 0.02, v: 1 }
  assert.deepEqual(visible()[0].focus, { x: 0.125, y: 0.125, scale: 4 })
})

test('the renderer follows the current pose and the instructions omit unseen eyes across built-in views', () => {
  const pack = catalog()
  const trial = { pose: true, adapt: false, pass: 'quick', seed: 51 }
  let visible = 0,
    hidden = 0
  for (const [i, entry] of pack.recipeBook.entries()) {
    const r = studioFrame(entry.recipe)
    for (const angle of [0, 1, 2, 3]) {
      const a = { ...r, parts: { ...r.parts, angle } }
      const rig = poseRig(a)
      const f = fittedRig(a, rig)
      const lens = sampleOrbit(a, pack)
      const j = lens?.points ?? projectBody(rig, f.w, f.h, f.project, f.half, f.axis)
      const data = requestFor(a, trial).data
      const name = i + 1 + ' camera ' + angle
      assert.deepEqual(
        data.joints,
        j.map((p) => (p.v ? [Math.round(p.x * 10000), Math.round(p.y * 10000)] : null)),
        name,
      )
      assert.ok(data.joints.filter(Boolean).length >= 3, name)
      const d = direction(a, 'zh', true, lens)
      if (j[14].v || j[15].v) {
        visible++
        continue
      }
      hidden++
      assert.equal(d.look.face, undefined, name)
      assert.doesNotMatch(d.positive, /FACE 只参考|眼尾微弯|细眉与浅色唇|直视镜头/, name)
      assert.doesNotMatch(d.motion, /眼神落在镜头上|视线移向画面/, name)
      if (angle === 3) assert.ok(['back', 'obscured'].includes(data.view), name)
    }
  }
  assert.ok(visible > 1000 && hidden > 250)
})
