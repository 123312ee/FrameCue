import test from 'node:test'
import assert from 'node:assert/strict'
import { change, fromPreset, prompt, readRecipe, readSaved } from '../src/engine.ts'
import { fields } from '../src/catalog.ts'
import { mirrorEdits, readRigEdits, setDials } from '../src/rig-edits.ts'
import { baseline, gestureFile, importObservedPose, readGesture, withEdits } from '../src/rig-import.ts'
import { chain, flexion, moveEnd, setFlexion, setPole } from '../src/rig-solve.ts'
import { editedMotion } from '../src/rig-motion.ts'
import { catalog } from '../src/library.ts'
import { selectEntry } from '../src/packs.ts'
import { poseRig, len, sub, add, dot } from '../src/pose3d-rig.ts'
import { fingerPaths } from '../src/rig-hand.ts'
import { poseScene } from '../src/pose3d-scene.ts'
import { camera, cameraJoints, projectMesh } from '../src/pose3d-render.ts'
import { studioPose, poseDocument } from '../src/skeleton.ts'
import { cameraGuide } from '../src/shot-guide.ts'
import { captureOrbit, orbitPrompt, orbitFrame } from '../src/orbit-shot.ts'
const source = () =>
  change(fromPreset(0), { head: 0, torso: 0, left: 0, right: 0, legs: 0, prop: 0, frame: 1 })
const approximately = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, a + ' vs ' + b)
const close = (a, b, tol = 1e-6) => approximately(len(sub(a, b)), 0, tol)
const helpers = {
  version: 1,
  body: { yaw: 14, roll: -8, shift: -3, hipRoll: 4, pelvis: 7 },
  face: { roll: 7, tilt: 15, gazeX: -20, gazeY: 8 },
  leftArm: { dy: 39, dz: 18, dx: 14, yaw: -28, tilt: 23, roll: -20, twist: 65, shape: 4 },
  rightLeg: { dx: -7, dz: 22, twist: 28, tilt: 12 },
}
const presets = () =>
  catalog()
    .entries.filter((e) => e.kind === 'pose')
    .map((c) => selectEntry(source(), c))

test('only declared values persist, including explicit fully straight fingers', () => {
  const edits = { version: 1, rightArm: { thumb: 0, shape: 3 } }
  assert.deepEqual(readRigEdits({ ...edits, body: { yaw: 0 }, mirror: false }), edits)
  assert.equal(readRigEdits({ version: 1, body: {} }), undefined)
  for (const invalid of [
    true,
    1,
    'bone',
    [],
    {},
    { version: 2 },
    { version: 1, mirror: 'yes' },
    { version: 1, rightArm: [] },
    { version: 1, leftArm: { __unexpected: 0 } },
    { version: 1, face: { tilt: 50 } },
    { version: 1, leftArm: { shape: 0.5 } },
    { version: 1, leftArm: { dy: Infinity } },
    { version: 1, body: { sway: NaN } },
    { version: 1, rightLeg: { index: 0 } },
    { version: 1, leftArm: { shape: 9 } },
    { version: 1, leftArm: { dx: '3' } },
  ]) {
    assert.throws(() => readRigEdits(invalid))
  }
  const saved = readSaved({
    format: 'framecue/1',
    items: [{ title: '我的姿势', recipe: withEdits(source(), edits) }],
  })
  assert.deepEqual(saved[0].recipe.rig, edits)
  assert.deepEqual(change(saved[0].recipe, { scene: 1, outfit: 2 }).rig, edits)
  assert.deepEqual(readRecipe({ ...source(), rig: helpers }).rig, helpers)
  assert.throws(() => readRecipe({ ...source(), rig: { version: 1, body: { sink: -1 } } }))
})
test('a unilateral adjustment carries the attached hand, leaves all other limbs unchanged and cannot stretch bones', () => {
  const r = source(),
    base = poseRig(r)
  const a = withEdits(r, { version: 1, leftArm: { dy: 24, dx: 9, dz: 24 } })
  const solved = poseRig(a)
  assert.deepEqual(base.arms[0], solved.arms[0])
  assert.deepEqual(base.legs, solved.legs)
  close(add(base.arms[1].wrist, [9, 24, 24]), solved.arms[1].wrist)
  const parts = ['rightArm', 'leftArm', 'rightLeg', 'leftLeg']
  const edits = {
    ...helpers,
    rightArm: { dx: -111, dy: 114, dz: 110, twist: -152 },
    leftLeg: { dx: 170, dz: -80, dy: 150, twist: 47 },
  }
  for (const card of presets()) {
    for (const build of [0, fields.build.length - 1]) {
      const start = change(card, { build })
      const before = poseRig(start),
        after = poseRig(withEdits(start, edits))
      for (const key of parts) {
        const chain0 = chain(before, key),
          chain1 = chain(after, key)
        for (let i = 0; i < 2; i++)
          approximately(len(sub(chain0[i + 1], chain0[i])), len(sub(chain1[i + 1], chain1[i])))
        assert.ok(flexion(chain1) <= Math.max(151, flexion(chain0)) + 1e-5)
      }
      for (const arm of after.arms) {
        approximately(len(sub(arm.palm, arm.wrist)), 4.2)
        approximately(dot(arm.forward, arm.inside), 0)
        approximately(len(arm.forward), 1)
      }
    }
  }
})
test('mirroring acts on the anatomical sockets and all edited vectors, then reverses exactly', () => {
  assert.equal(mirrorEdits(mirrorEdits()), undefined)
  assert.deepEqual(mirrorEdits(mirrorEdits(helpers)), helpers)
  const flip = ([x, y, z]) => [-x, y, z]
  for (const r of [source(), ...presets().filter((_, i) => i % 9 === 0)]) {
    const first = poseRig(withEdits(r, helpers)),
      other = poseRig(withEdits(r, mirrorEdits(helpers)))
    for (let i = 0; i < 2; i++) {
      for (const k of ['shoulder', 'elbow', 'wrist', 'palm', 'inside', 'forward'])
        close(flip(first.arms[i][k]), other.arms[1 - i][k])
      for (const k of ['hip', 'knee', 'ankle']) close(flip(first.legs[i][k]), other.legs[1 - i][k])
    }
    close(flip(first.face[2]), other.face[2])
    close(flip(first.body[1]), other.body[1])
    close(flip(first.anchor), other.anchor)
  }
})
test('actual elbow bend, pivot rotation, locked ankles and reach warnings', () => {
  const r = source(),
    base = poseRig(r),
    key = 'leftArm',
    origin = baseline(r, key)
  const ed = setFlexion(undefined, key, chain(base, key), origin, 97)
  const changed = poseRig(withEdits(r, ed)),
    a = chain(changed, key)
  approximately(flexion(a), 97, 0.03)
  const spin = setPole(ed, key, a, add(a[1], [12, 3, 6]))
  const rolled = chain(poseRig(withEdits(r, spin)), key)
  close(a[2], rolled[2])
  assert.ok(len(sub(a[1], rolled[1])) > 7)
  const lock = { version: 1, rightLeg: { locked: 1 }, body: { shift: 18, pelvis: 27, sway: 15 } }
  const result = poseRig(withEdits(r, lock))
  close(result.legs[0].ankle, base.legs[0].ankle, 0.001)
  assert.ok(result.cautions.join().includes('脚踝锁定'))
  assert.deepEqual(moveEnd(lock, 'rightLeg', result.legs[0].ankle, [0, 0, 0]), lock)
})
test('fingers share actual mesh paths, studio, camera and OpenPose projection including rear cameras', () => {
  const r = withEdits(source(), helpers)
  const { rig, mesh } = poseScene(r)
  const digits = fingerPaths(rig.arms[1])
  assert.equal(digits.flat().length, 20)
  for (const yaw of [0, 45, 180]) {
    const view = camera(yaw, -6)
    const points = cameraJoints(mesh, rig, view, 800, 1100)
    const { project } = projectMesh(mesh, rig, view, 800, 1100)
    const doc = poseDocument(points, 800, 1100)
    const hand = doc.people[0].hand_left_keypoints_2d
    assert.equal(hand.length, 63)
    assert.equal(doc.people[0].hand_right_keypoints_2d.length, 0)
    assert.deepEqual(hand.slice(0, 3), doc.people[0].pose_keypoints_2d.slice(21, 24))
    for (const [i, joint] of digits.flat().entries()) {
      const [x, y] = project(joint)
      approximately(hand[3 + 3 * i], (x * 799) / 800, 0.006)
      approximately(hand[4 + 3 * i], (y * 1099) / 1100, 0.006)
    }
    const shot = captureOrbit(
      r,
      mesh,
      rig,
      { view, move: false, bones: false, depth: false, follow: false },
      800,
      1100,
    )
    assert.deepEqual(shot.guide.doc, doc)
    const text = orbitPrompt(orbitFrame(r, shot), r, shot, 'zh', false).positive
    assert.match(text, /人物左手[^。]*比 V/)
    assert.equal(text.includes('眼睛相对面部'), yaw !== 180)
  }
  const studio = studioPose(r),
    g = cameraGuide(r, Math.max(studio.canvas_width, studio.canvas_height))
  assert.deepEqual(studio, g.doc)
})
test('edited movement is present in each prompt language; an off-frame hand gets no contradictory cues', () => {
  const r = withEdits(source(), helpers)
  for (const lang of ['zh', 'en', 'sd']) {
    const text = editedMotion(r, lang)
    const phrase = lang === 'zh' ? /人物左手[^。]*比 V/ : /her left hand[^.]*V sign/
    assert.match(text, phrase)
    assert.match(prompt(r, lang).positive, phrase)
    assert.doesNotMatch(text, /undefined|NaN|Infinity/)
  }
  const tight = change(r, { frame: 3 })
  assert.doesNotMatch(editedMotion(tight, 'zh'), /人物左手|右膝/)
  const changed = withEdits(r, setDials(r.rig, 'leftArm', { ring: 28, index: 0 }))
  assert.match(editedMotion(changed, 'zh'), /食指伸直.*无名指轻弯/)
})
test('portable gesture files transfer only the action and keep the target look intact', () => {
  const before = selectEntry(
    source(),
    catalog().entries.find((e) => e.kind === 'pose' && e.data.code === 'M41'),
  )
  const r = withEdits({ ...before, subject: 'private subject', note: 'private note' }, helpers)
  const target = fromPreset(4),
    saved = gestureFile(r)
  assert.doesNotMatch(saved, /private (subject|note)/)
  const { recipe, estimated } = readGesture(target, JSON.parse(saved))
  assert.ok(!estimated)
  assert.deepEqual(recipe.rig, helpers)
  assert.equal(recipe.custom.pose.code, 'M41')
  assert.equal(recipe.parts.outfit, target.parts.outfit)
  assert.equal(recipe.parts.scene, target.parts.scene)
  assert.equal(recipe.parts.hair, target.parts.hair)
  assert.throws(() => readGesture(target, { format: 'framecue-gesture/1', parts: { __bad: true } }))
  assert.throws(() => readGesture(target, { people: [{}, {}] }))
})
test('reference import leaves occluded limbs alone, does not fabricate depth provenance, rejects unreliable joints', () => {
  const target = source()
  const r = withEdits(target, { version: 1, leftArm: { dx: 20, dy: 42, dz: 11 } })
  const doc = studioPose(r),
    raw = doc.people[0].pose_keypoints_2d
  const points = Array.from({ length: 33 }, () => ({ x: 0, y: 0, v: 0 }))
  const mm = [0, -1, 12, 14, 16, 11, 13, 15, 24, 26, 28, 23, 25, 27, 5, 2, 8, 7]
  const aspect = doc.canvas_width / doc.canvas_height
  assert.throws(() => importObservedPose(target, points, aspect))
  mm.forEach((j, i) => {
    if (j >= 0 && ![3, 4].includes(i))
      points[j] = {
        x: raw[3 * i] / (doc.canvas_width - 1),
        y: raw[3 * i + 1] / (doc.canvas_height - 1),
        v: raw[3 * i + 2],
      }
  })
  const fitted = importObservedPose(target, points, aspect)
  assert.equal(fitted.rig?.rightArm, undefined)
  assert.ok(fitted.rig?.leftArm)
  const x = poseRig(fitted).arms[1].wrist,
    y = poseRig(target).arms[1].wrist
  assert.ok(x[1] > y[1] + 30)
  const estimate = readGesture(target, doc)
  assert.equal(estimate.estimated, true)
  assert.ok(estimate.recipe.rig)
})
