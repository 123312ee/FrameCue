import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog } from '../src/library.ts'
import { poseScene } from '../src/pose3d-scene.ts'
import { camera, cameraJoints } from '../src/pose3d-render.ts'
import { captureOrbit } from '../src/orbit-shot.ts'
import { poseDocument } from '../src/skeleton.ts'
import { direction } from '../src/direction.ts'
import { productionZip } from '../src/production-assets.ts'
import { unzipSync, strFromU8 } from 'fflate'
import { fromPreset } from '../src/engine.ts'
import { selectEntry } from '../src/packs.ts'
import { poseViewport } from '../src/pose3d.ts'
const pack = catalog()
const park = () => structuredClone(pack.recipeBook[424].recipe)
const settings = (view, follow = true) => ({ view, follow, move: false, depth: false, bones: false })
function shot(r, v, follow = true) {
  const { mesh, rig } = poseScene(r)
  const { w, h } = poseViewport(512, 635, follow ? r.ratio : undefined)
  return captureOrbit(r, mesh, rig, settings(v, follow), w, h)
}

test('an orbit capture uses the exported camera without stale facial features or image-relative labels', () => {
  const r = park()
  const saved = structuredClone(r)
  const front = shot(r, camera(0, 9)),
    back = shot(r, camera(180, 9))
  const a = direction(r, 'zh', true, front)
  const b = direction(r, 'zh', true, back)
  assert.equal(a.look.face, '柔线鹅蛋')
  assert.equal(b.look.face, undefined)
  assert.match(a.motion, /左脚悬空在画面.*左/)
  assert.match(b.motion, /左脚悬空在画面.*右/)
  for (const d of [a, b]) {
    assert.equal(d.ratio, '3:4')
    assert.match(d.motion, /左膝叠在右膝/)
    assert.match(d.motion, /人物右手轻搭在上方的膝盖/)
    assert.match(d.motion, /人物左手轻撑在身旁座面/)
    assert.match(d.look.camera, /自然遮挡/)
    assert.match(d.positive, /细密平纹/)
    assert.ok(!d.positive.includes('脸微转向画面右侧'))
  }
  assert.match(b.look.camera, /背面/)
  assert.doesNotMatch(b.positive, /FACE|HAIR|闭唇浅笑|焦点落在双眼/)
  assert.deepEqual(saved, r)
})
test('a free crop captures actual size, pan and zoom, away from any saved recipe', async () => {
  const r = park()
  const view = { ...camera(-51, 22), zoom: 1.44, panX: 0.03, panY: -0.1 }
  const snap = shot(r, view, false)
  view.yaw = 0
  assert.equal(snap.settings.view.yaw, -51)
  assert.notEqual(snap.ratio, '3:4')
  const result = unzipSync(await productionZip(r, 'en', false, undefined, snap))
  const info = JSON.parse(strFromU8(result['shot.json']))
  const text = strFromU8(result['prompt.txt'])
  assert.equal(info.orbit.width, snap.guide.w)
  assert.equal(info.orbit.panX, 0.03)
  assert.equal(info.orbit.zoom, 1.44)
  assert.equal(info.aspectRatio, snap.ratio)
  assert.ok(text.includes(snap.ratio))
  assert.doesNotMatch(text, /reference sheet|from head to toe|FACE|\p{Script=Han}/u)
  assert.match(text, /22°/)
  r.edit = { lang: 'en', positive: 'The saved manual prompt.', negative: 'drawing' }
  const manual = unzipSync(await productionZip(r, 'en', false, undefined, snap))
  assert.equal(strFromU8(manual['prompt.txt']), r.edit.positive)
  assert.ok(!JSON.parse(strFromU8(manual['shot.json'])).shot)
})
test('ignore an empty camera and avoid back-to-front contradictions in translated directions', () => {
  const r = park()
  const { mesh, rig } = poseScene(r)
  const none = captureOrbit(r, mesh, rig, settings({ ...camera(), panX: 2 }), 900, 1200)
  assert.equal(none, undefined)
  const orbit = shot(r, camera(180, 6))
  const en = direction(r, 'en', true, orbit),
    sd = direction(r, 'sd', true, orbit)
  assert.match(en.positive, /rear view/)
  assert.doesNotMatch(en.positive, /FACE|HAIR|smile|facing the camera|looking at the camera/)
  assert.match(sd.positive, /rear view/)
  assert.doesNotMatch(sd.positive, /FACE|HAIR|smile|reference sheet|frontal view/)
})
test('all 216 rigged poses can change camera and retain the original COCO-18 projection', () => {
  const entries = pack.entries.filter((e) => e.kind === 'pose')
  assert.equal(entries.length, 216)
  for (const [i, e] of entries.entries()) {
    const r = selectEntry(fromPreset(i % 6), e)
    const { mesh, rig } = poseScene(r)
    const v = camera([180, -67, 24, 130][i % 4], [14, 0, -4, 29, 77][i % 5], rig.id?.startsWith('U'))
    const { w, h } = poseViewport(512, 640, r.ratio)
    const o = captureOrbit(r, mesh, rig, settings(v), w, h)
    assert.ok(o, e.data.code)
    assert.deepEqual(o.guide.doc, poseDocument(cameraJoints(mesh, rig, v, w, h), w, h), e.data.code)
    for (const lang of ['zh', 'en', 'sd']) {
      const data = direction(r, lang, true, o)
      assert.ok(data.look.action)
      assert.ok(data.positive.includes(data.look.action), e.data.code)
      assert.ok(data.positive.includes(data.look.camera), e.data.code)
      assert.doesNotMatch(data.positive, /NaN|undefined|\[object Object\]/, e.data.code)
      if (lang !== 'zh') assert.doesNotMatch(data.positive, /\p{Script=Han}/u, e.data.code)
      if (!o.face) assert.ok(!data.look.face)
    }
  }
})
