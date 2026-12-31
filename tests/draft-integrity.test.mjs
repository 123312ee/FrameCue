import assert from 'node:assert/strict'
import test from 'node:test'
import { change, fromPreset, readRecipe } from '../src/engine.ts'
import { catalog } from '../src/library.ts'
import { selectLook } from '../src/packs.ts'
import { compose, savedCamera, startLens } from '../src/stage.ts'
import { localDraft } from '../src/generation-draft.ts'
import { localTags } from '../src/direction.ts'
import { hiddenPalms } from '../src/contact-visibility.ts'
import { templateById, templateShot } from '../src/templates.ts'
import { mirrorEdits } from '../src/rig-edits.ts'
import { withEdits } from '../src/rig-import.ts'

const pack = catalog()
const frame = (recipe) => compose({ recipe }, pack, 540)
const turn = (recipe, yaw, pitch = 0) => {
  const lens = { ...startLens(frame(recipe)), yaw, pitch }
  return compose({ recipe, orbit: savedCamera(recipe, lens) }, pack, 540)
}
const flowers = pack.examples.find((e) => e.publicInput === 430).recipe
const reading = templateShot(templateById('N0008')).recipe
const symmetric = change(fromPreset(0), { torso: 0, head: 0, left: 0, right: 0, frame: 3 })
const mirrorRecipe = (id, patch) =>
  change(
    selectLook(
      fromPreset(0),
      pack.looks.find((p) => p.pose.data.code === id),
    ),
    patch,
  )

test('mirror-only, edge and outside each survive the photographic draft and a new camera', () => {
  for (const [id, patch, zh, en, sd] of [
    [
      'I07',
      { frame: 1 },
      /镜中只留一道倒影.*手机.*取景外/,
      /single reflection.*photographer.*phone/i,
      /mirror-only portrait, single reflection/,
    ],
    [
      'I10',
      { angle: 1 },
      /镜中只留一道倒影/,
      /single reflection/i,
      /mirror-only portrait, single reflection/,
    ],
    [
      'I09',
      { angle: 0 },
      /镜框.*没有第二道人影/,
      /sliver of the mirror frame/i,
      /direct portrait, edge of mirror frame/,
    ],
    [
      'I28',
      { angle: 1 },
      /镜面留在取景外/,
      /mirror out of frame/i,
      /direct portrait, mirror outside frame/,
    ],
  ]) {
    const recipe = mirrorRecipe(id, patch)
    for (const f of [frame(recipe), turn(recipe, 0), turn(recipe, 180)]) {
      assert.match(f.text('zh').photo, zh, id)
      assert.match(f.text('en').photo, en, id)
      const tags = localDraft(f, 'zh').positive
      assert.match(tags, sd, id)
      assert.equal(tags.split(sd).length, 2, id)
      if (f.view?.rear && !f.view.face) {
        assert.match(tags, /rear view|face not visible/)
        assert.doesNotMatch(f.text('zh').photo, /双眼直视镜头|眼尾微弯/)
      }
    }
  }
})

test('a matching SD paragraph stays literal locally and stays out of another language', () => {
  const r = fromPreset(0)
  const source = frame(r).text('sd').look.wardrobe
  const manual = 'ivory, ivory, (blue, midnight:1.4), hand-tailored'
  const script = { lang: 'sd', source: { wardrobe: source }, edits: { wardrobe: manual }, pins: [] }
  const saved = readRecipe({ ...r, script })
  const f = frame(saved)
  const sd = f.text('sd')
  assert.ok(sd.positive.includes(manual))
  assert.equal(sd.photo, sd.positive)
  assert.equal(localTags(sd), sd.positive)
  assert.equal(localDraft(f, 'sd').positive, sd.positive)
  assert.equal(localDraft(f, 'zh').positive, localDraft(frame(r), 'zh').positive)
  assert.deepEqual(saved.script, script)
  const stale = frame({ ...saved, script: { ...script, source: { wardrobe: 'unrelated old jacket' } } })
  assert.equal(localDraft(stale, 'sd').positive, localDraft(frame(r), 'sd').positive)
})

test('the photographed shoulder and SD angle distinguish opposite three-quarter views', () => {
  for (const [yaw, zh, en] of [
    [-45, /人物右肩靠近镜头/, /her right shoulder closer to the camera/],
    [45, /人物左肩靠近镜头/, /her left shoulder closer to the camera/],
  ]) {
    const f = turn(symmetric, yaw)
    assert.match(f.text('zh').photo, zh)
    assert.match(f.text('en').photo, en)
    assert.match(f.text('sd').look.camera, en)
    assert.match(localDraft(f, 'zh').positive, en)
  }
  for (const yaw of [0, 180]) assert.doesNotMatch(turn(symmetric, yaw).text('zh').photo, /肩靠近镜头/)
})

test('N0008 masks the actual palm behind the body without deleting an in-frame wrist', () => {
  const mirrored = withEdits(reading, mirrorEdits(reading.rig))
  for (const [r, yaw, masks] of [
    [reading, 180, [true, true]],
    [mirrored, 135, [false, true]],
  ]) {
    const f = turn(r, yaw),
      g = f.guide()
    const saved = structuredClone(g.doc)
    assert.deepEqual(hiddenPalms(g), masks)
    assert.ok(f.view.points[4].v && f.view.points[7].v)
    const zh = masks[0] ? /双掌受遮挡/ : /人物左掌受遮挡/
    const en = masks[0] ? /both palms occluded/ : /left palm occluded/
    assert.match(f.text('zh').motion, zh)
    assert.match(f.text('zh').photo, zh)
    assert.match(f.text('en').photo, en)
    assert.match(localDraft(f, 'zh').positive, en)
    if (!masks[0]) {
      assert.match(f.text('zh').photo, /左掌托住下巴.*右手指腹/)
      assert.doesNotMatch(f.text('sd').motion, /right palm occluded/)
    }
    assert.deepEqual(g.doc, saved)
  }
  const front = turn(reading, 0)
  assert.doesNotMatch(front.text('zh').photo, /受遮挡/)
  assert.doesNotMatch(front.text('sd').motion, /occluded/)
})

test('the default #430 front draft keeps its camera and gesture ordering', () => {
  const text = localDraft(frame(flowers), 'zh').positive
  assert.match(text, /frame left hand gripping.*bouquet.*frame right hand gathering.*ear/)
  assert.doesNotMatch(text, /shoulder closer to the camera|palm occluded|mirror-only/)
})
