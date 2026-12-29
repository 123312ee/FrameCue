import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fields, ratios } from '../src/catalog.ts'
import { studioJoints } from '../src/drawing.ts'
import { change } from '../src/engine.ts'
import { catalog } from '../src/library.ts'
import { orbitMotion } from '../src/orbit-motion.ts'
import { cross, dot, fittedRig, len, local, poseRig, projectBody, sub } from '../src/pose3d-rig.ts'
import { poseScene } from '../src/pose3d-scene.ts'

const recipes = catalog().recipeBook.map((entry) => entry.recipe)
const pick = (code) => structuredClone(recipes.find((r) => r.custom.pose?.code === code))
function projected(recipe, rig) {
  const { w, h, project, half, axis } = fittedRig(recipe, rig)
  return projectBody(rig, w, h, project, half, axis)
}

test('hand frame, covered ears and a call use distinct contacts even with the same coarse controls', () => {
  for (const [code, gesture, word] of [
    ['M51', 'frame', /取景框/],
    ['M54', 'ears', /耳朵/],
    ['M52', 'call', /嘴角/],
    ['M20', 'clap', /击掌/],
  ]) {
    const r = pick(code)
    const rig = poseRig(r)
    assert.ok(rig.arms.every((a) => a.gesture === gesture))
    assert.match(orbitMotion(r, rig, projected(r, rig), 'zh'), word)
    assert.equal(poseRig(change(r, { left: 0 })).contact, undefined)
    r.custom.pose.bodyZh += ' (edited)'
    assert.equal(poseRig(r).contact, undefined, 'an imported card can reuse a code')
  }
})

test('the table, vase and flower stems use a common vertical axis', () => {
  const r = pick('I29')
  const { mesh, rig } = poseScene(r)
  const [support, flowers] = rig.arms
  assert.equal(support.gesture, 'vase')
  assert.ok(len(sub(flowers.palm, rig.anchor)) < 3)
  assert.ok(Math.abs(support.palm[1] - rig.anchor[1] + 16) < 1)
  assert.ok(Math.abs(Math.hypot(...sub(support.palm, rig.anchor).filter((_, i) => i !== 1)) - 7) < 1)
  assert.ok(mesh.xyz.every(Number.isFinite))
  const points = projected(r, rig)
  assert.ok(Math.abs(points[4].x - points[7].x) < 0.28)
  const zh = orbitMotion(r, rig, points, 'zh')
  assert.match(zh, /扶住桌上的矮花瓶/)
  assert.match(zh, /茎端悬在瓶口/)
  assert.doesNotMatch(zh, /牛皮纸|贴腰/)
  assert.match(orbitMotion(r, rig, points, 'en'), /vase opening/)
})

test('the index fingertip touches the string bed and the entire racket fits the selected lens', () => {
  for (const code of ['M48', 'M49', 'M50']) {
    const r = pick(code)
    const rig = poseRig(r)
    const along = local(rig.anchor, rig.racket)
    if (code === 'M48') {
      const { forward, inside, palm } = rig.arms[1]
      const tip = local(palm, [cross(forward, inside), forward, inside])(1.4, 10.3, -1.5)
      assert.ok(len(sub(tip, along((13 * 4) / 6, 38 - (17 * 2) / 6, 0))) < 1)
      assert.match(orbitMotion(r, rig, projected(r, rig), 'zh'), /食指轻压/)
    }
    for (const ratio of ratios.keys()) {
      const { w, h, project } = fittedRig({ ...r, ratio }, rig)
      for (let i = 0; i < 32; i++) {
        const angle = (Math.PI * i) / 16
        const [x, y] = project(along(13 * Math.cos(angle), 38 + 17 * Math.sin(angle), 0))
        assert.ok(x > 0 && x < w && y > 0 && y < h, code + ' / ' + ratio)
      }
    }
  }
})

test('side of the face rests on the forearms with the eyes still visible', () => {
  const r = pick('QP056')
  const rig = poseRig(r)
  assert.ok(dot(rig.face[1], rig.body[1]) > 0.86)
  const points = projected(r, rig)
  assert.ok(points[0].v && points[14].v && points[15].v)
})

test('studio and production keep the authored contacts in frame across builds and aspect ratios', () => {
  for (const source of recipes) {
    if (!poseRig(source).contact) continue
    const r = structuredClone(source)
    assert.ok(studioJoints(r).every((p) => [p.x, p.y].every(Number.isFinite)))
    for (const build of fields.build.keys()) {
      r.parts.build = build
      const rig = poseRig(r)
      for (const ratio of ratios.keys()) {
        r.ratio = ratio
        for (const points of [studioJoints(r), projected(r, rig)]) {
          for (const i of [4, 7, 14, 15])
            assert.ok(points[i].v, [r.custom.pose.code, build, ratio, i].join(' / '))
        }
      }
    }
  }
})
