import { test } from 'node:test'
import assert from 'node:assert/strict'
import { correctedTemplateFrame } from '../src/template-camera.ts'
import { templateById, templateShot, templates } from '../src/templates.ts'
import { compose } from '../src/stage.ts'
import { dot, len, sub } from '../src/rig-vectors.ts'

test('the nine original shoulder looks show the back, near shoulder and turned face together', () => {
  for (const id of ['N0011', 'N0013', 'N0023', 'N0050', 'N0058', 'N0062', 'N0093', 'N0112', 'N2584']) {
    const t = templateById(id)
    const source = templateShot(t)
    const frame = correctedTemplateFrame(t)
    const { rig, projection, doc, w, h } = frame.guide()
    const axis = projection.basis[2]
    assert.ok(dot(rig.body[2], axis) < -0.35, id)
    assert.ok(dot(rig.face[2], axis) > 0.45, id)
    assert.equal(frame.view.frame, source.recipe.parts.frame, id)
    assert.equal(frame.view.pitch, '近平视', id)
    assert.deepEqual(frame.work, source)
    assert.equal(frame.text('zh').positive, compose(source).text('zh').positive)
    const [right, left] = rig.arms
    assert.ok(dot(sub(right.shoulder, left.shoulder), axis) > 0, id)
    const points = doc.people[0].pose_keypoints_2d
    assert.ok(points[2 * 3] > points[5 * 3], id)
    for (const i of [0, 2, 3, 4, 5, 6, 7, 14, 15]) assert.ok(points[i * 3 + 2], id)
    for (const [i, arm] of rig.arms.entries()) {
      const [x, y] = projection.project(arm.wrist)
      const k = (i ? 7 : 4) * 3
      assert.ok(Math.abs(points[k] / (w - 1) - x / w) < 0.0001, id)
      assert.ok(Math.abs(points[k + 1] / (h - 1) - y / h) < 0.0001, id)
    }
    if (id === 'N0023') assert.ok(len(sub(right.palm, rig.head)) < 20)
    if (id === 'N0050') assert.ok(left.wrist[1] > rig.head[1])
    if (id === 'N0093') assert.ok(rig.arms.every((a) => len(sub(a.palm, rig.head)) < 20))
    if (id === 'N0112') assert.ok(Math.abs(right.palm[1] - left.palm[1]) < 3)
    if (id === 'N0011' || id === 'N0093') {
      const large = correctedTemplateFrame(t, undefined, 1200).guide()
      const alt = large.doc.people[0].pose_keypoints_2d
      assert.equal(Math.max(large.w, large.h), 1200)
      for (let i = 0; i < points.length; i += 3) {
        assert.equal(alt[i + 2], points[i + 2])
        assert.ok(Math.abs(points[i] / (w - 1) - alt[i] / (large.w - 1)) < 0.0001)
        assert.ok(Math.abs(points[i + 1] / (h - 1) - alt[i + 1] / (large.h - 1)) < 0.0001)
      }
    }
  }
})

test('other poses, wardrobe variations and external copies keep the standard projection', () => {
  const other = templates(true).find((t) => t.variation && t.pose.id === 'EP11')
  for (const t of [templateById('D0001'), templateById('N0008'), other, { ...templateById('N0011') }]) {
    const frame = correctedTemplateFrame(t)
    assert.deepEqual(frame.guide().doc, compose(templateShot(t), undefined, 1024, true).guide().doc)
  }
})
