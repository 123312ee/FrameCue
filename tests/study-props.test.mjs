import { test } from 'node:test'
import assert from 'node:assert/strict'
import { change, readRecipe, useProp } from '../src/engine.ts'
import { templates, templateShot, searchTemplates } from '../src/templates.ts'
import { cards, initShelf } from '../src/shelf.ts'
import { direction, shotChecks } from '../src/direction.ts'
import { captureOrbit } from '../src/orbit-shot.ts'
import { handPresets, applyHandPreset } from '../src/rig-presets.ts'
import { mirrorEdits, setDials } from '../src/rig-edits.ts'
import { gestureFile, readGesture, withEdits } from '../src/rig-import.ts'
import { studyProp } from '../src/study-props.ts'
import { fingerPaths } from '../src/rig-hand.ts'
import { initialOrbit, poseRig } from '../src/pose3d-rig.ts'
import { poseScene } from '../src/pose3d-scene.ts'
import { Sculpt } from '../src/pose3d-mesh.ts'
import { drawStudyProp } from '../src/pose3d-study.ts'
import { projectMesh, raster, studioOrbitCamera } from '../src/pose3d-render.ts'
import { ratios } from '../src/catalog.ts'

const fixtures = {
  EP08: [5, /书/, /book/],
  ES04: [5, /书/, /book/],
  E111: [5, /书/, /book/],
  E505: [5, /绿色精装书/, /green (?:book|hardback|hardcover)/],
  E511: [7, /黑色小包|黑色手提小包/, /black handbag/],
  EQ10: [0, /衣架/, /hanger/],
  ER10: [0, /靠垫/, /cushion/],
  EM03: [0, /旅行箱/, /suitcase/],
  E106: [0, /小兔/, /rabbit/],
  E204: [0, /发梳/, /brush/],
  E206: [0, /口红/, /lipstick/],
  E211: [0, /抓夹/, /claw clip/],
  E312: [0, /毛巾/, /towel/],
  E410: [0, /小包/, /bag/],
}
const all = templates(true).filter((t) => Object.hasOwn(fixtures, t.pose.id))
const sample = (id) => templateShot(all.find((t) => t.pose.id === id && !t.variation)).recipe
function shelf(r) {
  const s = initShelf(true)
  s.zone = 'pose'
  s.sub.pose = 'prop'
  return cards({ r, s, night: true })
}

// Give the actual object vertices a white material and depth-test against
// the full figure, clothing, surface and fixtures. Vertex counts alone
// cannot catch a prop hidden behind a knee or outside the selected crop.
function visiblePixels(r, scene = poseScene(r)) {
  const { rig, mesh } = scene
  const { yaw, pitch } = initialOrbit(rig, r.parts.angle)
  const [a, b] = ratios[r.ratio].split(':').map(Number)
  const h = 300,
    w = Math.round((h * a) / b)
  const view = studioOrbitCamera(mesh, rig, r, yaw, pitch)
  const projection = projectMesh(mesh, rig, view, w, h)
  const model = new Sculpt()
  drawStudyProp(model, rig)
  const geo = model.finish()
  const start = mesh.bodyEnd - geo.rgb.length
  assert.ok(geo.rgb.length > 0)
  assert.deepEqual(mesh.xyz.subarray(start * 3, mesh.bodyEnd * 3), geo.xyz)
  const mask = new Float32Array(mesh.xyz.length)
  mask.fill(255, start * 3, mesh.bodyEnd * 3)
  const pixels = new Uint8ClampedArray(4 * w * h)
  raster(mesh, projection, w, h, pixels, new Float32Array(w * h), undefined, mask)
  let count = 0
  for (let i = 0; i < pixels.length; i += 4) if (pixels[i] > 200) count++
  return count
}

test('140 templates retain the item in the working camera, prop shelf and all three prompt languages', () => {
  assert.equal(all.length, 140)
  assert.equal(searchTemplates(all, '无道具').length, 0)
  let registered = 0,
    full = 0
  for (const t of all) {
    const [slot, zh, en] = fixtures[t.pose.id]
    const r = templateShot(t).recipe
    const scene = poseScene(r)
    assert.equal(r.parts.prop, slot, t.id)
    assert.equal(scene.rig.prop, slot, t.id)
    assert.deepEqual(scene.rig.cautions, [], t.id)
    const selected = shelf(r).filter((c) => c.active)
    assert.equal(selected.length, 1, t.id)
    assert.notEqual(selected[0].name, '无道具', t.id)
    assert.equal(selected[0].id, slot ? 'object-' + slot : 'study-' + t.pose.id)
    assert.deepEqual(selected[0].take(), r)
    assert.ok(visiblePixels(r, scene) > 0, t.id)
    for (const lang of ['zh', 'en', 'sd']) {
      const p = direction(r, lang, false)
      assert.equal(p.poseProp, scene.rig.study.name, t.id)
      assert.match(p.motion, lang === 'zh' ? zh : en, t.id)
      assert.equal(p.look.action, p.motion)
    }
    if (slot) registered++
    if (r.parts.frame === 1) full++
  }
  assert.deepEqual([registered, all.length - registered, full, all.length - full], [50, 90, 112, 28])
})

test('legacy N0008, manual finger controls, mirror and explicit removal are independent', () => {
  const r = sample('EP08')
  assert.equal(r.parts.prop, 5)
  assert.deepEqual(useProp(r, 5), r)
  const old = readRecipe({ ...r, parts: { ...r.parts, prop: 0 } })
  assert.equal(poseRig(old).prop, 5)
  assert.equal(shelf(old).find((c) => c.active).id, 'object-5')
  assert.match(direction(old).motion, /翻页/)
  for (const id of Object.keys(fixtures)) {
    const base = sample(id)
    const changed = applyHandPreset(
      applyHandPreset(base, 'rightArm', handPresets[7]),
      'leftArm',
      handPresets[7],
    )
    const edited = structuredClone(changed)
    const loaded = readGesture(base, JSON.parse(gestureFile(changed))).recipe
    const g = poseRig(loaded)
    assert.deepEqual(g.arms[1].adjusted, changed.rig.leftArm, id)
    assert.deepEqual(g.arms[1].wrist, poseRig(base).arms[1].wrist, id)
    assert.equal(g.study.id, id)
    assert.equal(poseRig(withEdits(loaded, mirrorEdits(loaded.rig))).study.id, id)
    const removed = shelf(changed)
      .find((c) => c.id === 'object-0')
      .take()
    assert.equal(studyProp(removed), undefined)
    assert.equal(poseRig(removed).prop, 0)
    assert.equal(direction(removed).poseProp, undefined)
    for (const replacement of [removed, useProp(changed, 1)]) {
      for (const side of ['leftArm', 'rightArm']) {
        for (const key of Object.keys(handPresets[7].dials))
          assert.equal(
            replacement.rig[side]?.[key],
            changed.rig[side]?.[key],
            id + ' ' + side + ' ' + key,
          )
      }
    }
    assert.deepEqual(changed, edited)
  }
  for (const id of ['EP08', 'ES04']) {
    for (let build = 0; build < 8; build++) {
      const g = poseRig(change(sample(id), { build }))
      for (const arm of g.arms.slice(id === 'EP08' ? 1 : 0)) {
        const tip = fingerPaths(arm)[1][3]
        assert.ok(Math.abs(tip[0] - g.anchor[0]) < 18 && Math.abs(tip[2] - g.anchor[2]) < 12)
        assert.ok(tip[1] - g.ground > 1 && tip[1] - g.ground < 2.5)
        assert.ok(arm.elbow[1] > g.ground + 3)
      }
    }
  }
})

test('registered and action-specific props follow the camera crop, including after orbit', () => {
  for (const id of ['EP08', 'E111', 'E505', 'E511', 'EQ10', 'EM03', 'E410']) {
    const r = sample(id)
    const tight = change(r, { frame: 3 })
    for (const lang of ['zh', 'en', 'sd']) {
      const p = direction(tight, lang, false)
      assert.equal(p.poseProp, undefined, id)
      assert.doesNotMatch(p.motion, fixtures[id][lang === 'zh' ? 1 : 2], id)
    }
    assert.ok(
      shotChecks(tight).some((t) => t.includes('取景外')),
      id,
    )
    const { rig, mesh } = poseScene(r)
    const { yaw, pitch } = initialOrbit(rig, tight.parts.angle)
    const view = studioOrbitCamera(mesh, rig, tight, yaw, pitch)
    const orbit = captureOrbit(
      r,
      mesh,
      rig,
      { view, follow: true, depth: false, bones: false, move: false },
      300,
      400,
    )
    assert.ok(orbit, id)
    assert.equal(direction(r, 'zh', false, orbit).poseProp, undefined, id)
    assert.equal(direction(r).poseProp, studyProp(r).name, id)
  }
  for (const id of ['E204', 'E206', 'E211']) {
    const tight = change(sample(id), { frame: 3 })
    assert.ok(visiblePixels(tight) > 0, id)
    assert.equal(direction(tight).poseProp, studyProp(tight).name, id)
  }
  const bag = sample('E511')
  const low = withEdits(bag, setDials(bag.rig, 'rightArm', { dy: -25 }))
  assert.ok(poseRig(low).studyHidden)
  assert.equal(direction(low).poseProp, undefined)
  assert.ok(shotChecks(low).some((t) => t.includes('支撑面太近')))
})
