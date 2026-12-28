import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fields } from '../src/catalog.ts'
import { direction } from '../src/direction.ts'
import { framedJoints } from '../src/drawing.ts'
import { change } from '../src/engine.ts'
import { catalog } from '../src/library.ts'
import { orbitMotion } from '../src/orbit-motion.ts'
import { Sculpt } from '../src/pose3d-mesh.ts'
import { portrait } from '../src/pose3d-portrait.ts'
import { camera, cameraJoints } from '../src/pose3d-render.ts'
import { dot, local, poseRig, sub } from '../src/pose3d-rig.ts'
import { poseScene } from '../src/pose3d-scene.ts'

const recipes = catalog().recipeBook.map(({ recipe }) => recipe)
const pick = (code) => structuredClone(recipes.find((r) => r.custom.pose?.code === code))

test('the puddle step tracks the leading shoe across outfits and builds in the 3D and COCO projections', () => {
  const looks = recipes.filter((r) => r.custom.pose?.code === 'M41')
  assert.ok(looks.length > 1)
  for (const source of looks) {
    for (const build of fields.build.keys()) {
      const r = change(source, { build })
      const { face, head, legs } = poseRig(r)
      const [x, , z] = sub(local(legs[0].ankle, legs[0].shoe)(0, -6, 26), head)
      assert.ok(Math.abs(Math.atan2(x, z) - Math.atan2(face[2][0], face[2][2])) < 0.04)
      assert.ok(face[2][1] < -0.5 && face[2][1] > -0.66)
      const points = framedJoints(r)
      for (const k of [14, 15, 16, 17]) assert.ok(points[k].v)
      const eyeBelowEar = (points[14].y + points[15].y - points[16].y - points[17].y) / 2
      assert.ok(eyeBelowEar > 0.01)
    }
  }
})

test('a manual head choice, closed eyes and poses with a face basis take precedence', () => {
  const r = pick('M41')
  const straight = change(r, { head: 0 }),
    up = change(r, { head: 4 }),
    down = change(r, { head: 3 })
  assert.ok(Math.abs(poseRig(straight).face[2][1]) < 1e-6)
  assert.ok(poseRig(up).face[2][1] > 0.25)
  assert.ok(poseRig(down).face[2][1] > -0.45 && poseRig(down).face[2][1] < -0.28)
  assert.equal(poseRig(down).downward.step, false)
  for (const q of [straight, up]) {
    assert.equal(poseRig(q).downward, undefined)
    assert.doesNotMatch(direction(q).motion, /鞋尖前|低头确认/)
    assert.doesNotMatch(direction(q, 'sd').motion, /looking down/)
  }
  const imported = structuredClone(r)
  imported.custom.pose.bodyZh += ' (edited)'
  assert.equal(poseRig(imported).downward.step, false)
  assert.equal(poseRig(pick('M54')).downward, undefined)
  const planned = pick('QU015')
  assert.equal(poseRig(planned).downward, undefined)
  assert.ok(poseRig(change(planned, { head: 3 })).downward)
})

test('the lowered eye moves inside the head instead of relying only on a nod', () => {
  function reflectionY(r) {
    const rig = poseRig(r)
    const m = new Sculpt()
    portrait(m, rig, r)
    const { rgb, xyz } = m.finish()
    const heights = []
    for (let i = 0; i < rgb.length; i++) {
      if (rgb[i] !== 0x2fffcf4) continue
      const p = sub(xyz.subarray(3 * i, 3 * i + 3), rig.head)
      heights.push(dot(p, rig.face[1]))
    }
    assert.ok(heights.length > 0)
    return heights.reduce((sum, value) => sum + value, 0) / heights.length
  }
  const r = pick('M41')
  const neutral = reflectionY(change(r, { head: 0 }))
  const generic = reflectionY(change(r, { head: 3 }))
  assert.ok(neutral > generic + 0.2 && generic > reflectionY(r) + 0.1)
})

test('orbit directions keep the lowered gaze only where the eyes and target are visible', () => {
  const r = pick('M41')
  const { mesh, rig } = poseScene(r)
  const front = cameraJoints(mesh, rig, camera(), 600, 800)
  const rear = cameraJoints(mesh, rig, camera(180), 600, 800)
  assert.match(orbitMotion(r, rig, front, 'zh'), /低头.*鞋尖/)
  assert.match(orbitMotion(r, rig, front, 'en'), /looking down.*leading foot/)
  assert.match(orbitMotion(r, rig, front, 'sd'), /looking down/)
  assert.doesNotMatch(orbitMotion(r, rig, rear, 'zh'), /鞋尖|低头|目光/)
  const upper = front.map((p, i) => (i >= 8 && i <= 13 ? { ...p, v: 0 } : p))
  const crop = orbitMotion(r, rig, upper, 'zh')
  assert.match(crop, /目光向下/)
  assert.doesNotMatch(crop, /鞋尖/)
  const up = change(r, { head: 4 })
  assert.match(orbitMotion(up, poseRig(up), front, 'zh'), /目光向上/)
  assert.match(direction(r, 'sd').motion, /looking down/)
})
