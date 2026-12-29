import test from 'node:test'
import assert from 'node:assert/strict'
import { poseRig } from '../src/pose3d-rig.ts'
import { applyRigPreset, rigPresets } from '../src/rig-presets.ts'
import { fromPreset, change, applyPose, readRecipe } from '../src/engine.ts'
import { poseScene } from '../src/pose3d-scene.ts'
import { pose3dPanel, poseViewport } from '../src/pose3d.ts'
import { camera } from '../src/pose3d-render.ts'
import { orbitPrompt, captureOrbit, orbitFrame } from '../src/orbit-shot.ts'
import { orbitMotion } from '../src/orbit-motion.ts'
import { editedMotion } from '../src/rig-motion.ts'
import { clearAdjustments, withEdits } from '../src/rig-import.ts'
import { mirrorEdits } from '../src/rig-edits.ts'

const actor = (legs = 2) => ({
  ...change(fromPreset(0), { head: 0, torso: 0, left: 0, right: 0, legs, frame: 1, prop: 0, angle: 0 }),
  ratio: 0,
})

test('a new camera follows the workbench aspect ratio before any viewport choice', () => {
  const r = actor()
  assert.match(pose3dPanel(r), /value="selected" aria-pressed="true"/)
  for (const [w, h] of [
    [592, 640],
    [1255, 769],
    [320, 569],
  ]) {
    const output = poseViewport(w, h, r.ratio)
    assert.equal(output.w, 1350)
    assert.equal(output.h, 1800)
    assert.ok(output.screenW <= w && output.screenH <= h)
    assert.notEqual(3 / 4, poseViewport(w, h).w / poseViewport(w, h).h)
  }
})

test('beach walk retains stride, leading foot and camera-relative gaze in direct 3D prompts', () => {
  const r = actor()
  const { mesh, rig } = poseScene(r)
  for (const yaw of [0, 90, 180]) {
    const view = camera(yaw, 5)
    const shot = captureOrbit(
      r,
      mesh,
      rig,
      { view, follow: true, bones: false, move: false, depth: false },
      1350,
      1800,
    )
    for (const lang of ['zh', 'en', 'sd']) {
      const output = orbitPrompt(orbitFrame(r, shot), r, shot, lang, false)
      const words = output.blocks.find((b) => b.name === '动作').text
      assert.match(
        words,
        lang === 'zh' ? /迈步.*右脚.*脚跟.*左脚/ : /walking mid-stride.*right foot.*heel.*left foot/i,
      )
      assert.equal(/直视镜头|directly into the lens/.test(words), yaw === 0, words)
      assert.match(words, lang === 'zh' ? /人物右手.*人物左手/ : /her right hand.*her left hand/i)
      assert.doesNotMatch(words, /hand arm|站稳|standing|undefined|NaN/)
      assert.ok(output.positive.includes(words))
    }
    const upper = shot.points.map((p, i) => (i >= 8 && i <= 13 ? { ...p, v: 0 } : p))
    const cropped = orbitMotion(r, rig, upper, 'sd', shot.guide.projection.basis[2])
    assert.match(cropped, /walking/)
    assert.doesNotMatch(cropped, /foot|heel|knee/)
  }
})

test('gait survives a hand edit or mirror and updates when a user moves the feet', () => {
  const edits = { version: 1, leftArm: { shape: 4 } }
  const walk = withEdits(actor(), edits)
  for (const lang of ['en', 'sd']) {
    assert.match(editedMotion(walk, lang), /walking mid-stride.*right foot forward.*left foot behind/i)
    assert.match(
      editedMotion(withEdits(walk, mirrorEdits(edits)), lang),
      /walking mid-stride.*left foot forward.*right foot behind/i,
    )
    assert.doesNotMatch(
      editedMotion(withEdits(walk, { ...edits, rightLeg: { dz: -26 }, leftLeg: { dz: 27 } }), lang),
      /walking mid-stride/i,
    )
  }
})

test('standing, walking, running and three seat bases remain distinct even for short tag prompts', () => {
  const all = Array.from({ length: 10 }, (_, leg) => editedMotion(actor(leg), 'sd'))
  assert.equal(new Set(all).size, 10)
  assert.match(all[1], /ankles crossed/)
  assert.match(all[3], /knees bent/)
  assert.match(all[4], /lifted back/)
  assert.match(all[6], /angled to one side/)
  assert.match(all[7], /left knee crossed over her right/)
  assert.match(all[8], /jogging/)
  assert.match(all[9], /wider than shoulder/)
})

test('the visible portions of a horizontal arm pose survive a waist crop', () => {
  const posed = applyRigPreset(
    change(actor(), { frame: 0 }),
    rigPresets.find((x) => x.id === 'AL05'),
  )
  const zh = editedMotion(posed, 'zh')
  assert.match(zh, /人物右上臂.*人物左上臂/)
  assert.doesNotMatch(zh, /人物左手|人物右手|手腕|脚踝/)
  assert.match(editedMotion(posed, 'sd'), /right upper arm.*left upper arm/)
})
test('a local card edit changes only its anatomical socket and respects the mirror and lock', () => {
  const rig = {
    version: 1,
    face: { gazeX: 19 },
    body: { tilt: 15 },
    leftArm: { dx: 4, shape: 4 },
    rightArm: { dy: 30, shape: 1 },
    leftLeg: { dy: 4 },
    rightLeg: { yaw: -7 },
  }
  const before = withEdits(actor(), rig)
  const head = change(before, { head: 0 })
  const expected = structuredClone(rig)
  delete expected.face
  assert.deepEqual(head.rig, expected)
  assert.deepEqual(change(before, { head: 0, left: 6 }, new Set(['head', 'left'])).rig, rig)
  assert.deepEqual(change(before, { scene: 3, hair: 3 }).rig, rig)
  const leg = change(before, { legs: 5 })
  assert.equal(leg.rig.leftLeg, undefined)
  assert.equal(leg.rig.rightLeg, undefined)
  assert.deepEqual(leg.rig.leftArm, rig.leftArm)
  assert.deepEqual(leg.rig.face, rig.face)
  const body = change(before, { torso: 2 })
  assert.equal(body.rig.body, undefined)
  assert.deepEqual(body.rig.rightArm, rig.rightArm)
  const arm = change(before, { left: 1 })
  assert.equal(arm.rig.rightArm, undefined)
  assert.deepEqual(arm.rig.leftArm, rig.leftArm)
  const second = change(withEdits(before, mirrorEdits(rig)), { left: 1 })
  assert.equal(second.rig.leftArm, undefined)
  assert.deepEqual(second.rig.rightArm, mirrorEdits(rig).rightArm)
  const prop = change(before, { prop: 1, left: 6, right: 0 })
  assert.deepEqual(prop.rig.leftArm, rig.leftArm)
  assert.equal(prop.rig.rightArm, undefined)
  assert.equal(applyPose(before, 2).rig, undefined)
  assert.deepEqual(before.rig, rig)
})
test('changing the lead arm or the gaze does not replace a kneeling or floor base with a chair', () => {
  for (const base of ['mat', 'squat', 'kneel', 'lunge', 'tall']) {
    const p = rigPresets.find((x) => poseRig(applyRigPreset(actor(), x, false)).mode === base)
    const r = applyRigPreset(actor(), p)
    const head = change(r, { head: 4 })
    assert.deepEqual(head.rig.leftArm, r.rig.leftArm)
    assert.deepEqual(head.rig.body, r.rig.body)
    assert.equal(head.rig.face, undefined)
    assert.equal(poseRig(head).mode, base)
    const arm = readRecipe(change(head, { left: 4 }))
    assert.equal(arm.rig.rightArm, undefined)
    assert.equal(poseRig(arm).mode, base)
    assert.equal(poseRig(arm).arms[0].hand, 4)
    assert.equal(poseRig(change(arm, { legs: 0 })).mode, 'stand')
  }
})

test('clearing offsets also clears obsolete shelf captions without losing floor support', () => {
  const posed = applyRigPreset(
    actor(),
    rigPresets.find((p) => p.id === 'AA06'),
  )
  const base = clearAdjustments(posed)
  assert.equal(base.rig, undefined)
  assert.equal(base.custom.pose, undefined)
  assert.equal(posed.custom.pose.code, 'FC2-AA06')
  const mat = applyRigPreset(
    actor(),
    rigPresets.find((p) => p.id === 'AO01'),
  )
  const neutral = readRecipe(clearAdjustments(mat))
  assert.equal(neutral.rig, undefined)
  assert.equal(poseRig(neutral).mode, 'mat')
  assert.notEqual(neutral.custom.pose.zh, mat.custom.pose.zh)
  assert.doesNotMatch(neutral.custom.pose.zh, /向人物.*侧转约/)
})
