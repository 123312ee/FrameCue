import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog } from '../src/library.ts'
import { direction, studioFrame } from '../src/direction.ts'
import { requestFor } from '../src/shoot.ts'
import { poseRig, fittedRig, projectBody } from '../src/pose3d-rig.ts'
import { sampleOrbit } from '../src/sample-view.ts'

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
