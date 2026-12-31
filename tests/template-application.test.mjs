import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readSaved, exportSaved } from '../src/engine.ts'
import { catalogueShot, templateById, templateShot, templates } from '../src/templates.ts'
import { matchingTemplateTags, templateFrame, templateGuide, kitText } from '../src/template-kit.ts'
import { compose, rotate } from '../src/stage.ts'
import { photoMotion } from '../src/rig-presets.ts'
import { matchesTemplateTurn, matchesTurnLens } from '../src/template-turn.ts'
import { localDraft } from '../src/generation-draft.ts'
import { Studio } from '../src/workspace.ts'
import { tune } from '../src/tune.ts'
import { dot, sub } from '../src/rig-vectors.ts'

const looks = ['N0011', 'N0013', 'N0023', 'N0050', 'N0058', 'N0062', 'N0093', 'N0112', 'N2584']

function sameProjection(expected, actual, label) {
  const a = expected.people[0].pose_keypoints_2d
  const b = actual.people[0].pose_keypoints_2d
  for (let i = 0; i < a.length; i += 3) {
    assert.equal(b[i + 2], a[i + 2], label)
    if (!a[i + 2]) continue
    const delta = ['canvas_width', 'canvas_height'].map(
      (edge, k) => a[i + k] / (expected[edge] - 1) - b[i + k] / (actual[edge] - 1),
    )
    const error = Math.hypot(...delta)
    assert.ok(error <= 0.005, label + ' joint ' + i / 3 + ' error ' + error)
  }
}

test('a gallery turn is one portable gesture and camera across apply, export, history and reopen', () => {
  for (const id of looks) {
    const app = new Studio(true)
    const t = templateById(id)
    const raw = structuredClone(t)
    const source = catalogueShot(t)
    assert.deepEqual(source.recipe.rig, raw.pose.rig, id)
    assert.equal(source.orbit, undefined)
    const detail = templateFrame(t, app.pack)
    const ref = detail.guide().doc
    const pack = templateGuide(t, app.pack)
    sameProjection(ref, pack.map, id + ' guide')
    sameProjection(ref, templateFrame(t, app.pack, 1200).guide().doc, id + ' kit')
    const full = templateShot(t, app.work, app.locks, 'all')
    app.commit(full)
    const exported = compose(app.work, app.pack, 1800)
    sameProjection(ref, exported.guide().doc, id + ' export')
    assert.ok(full.orbit, id)
    assert.deepEqual(detail.work.orbit, full.orbit, id)
    assert.deepEqual(detail.work.recipe.rig, full.recipe.rig, id)
    assert.notDeepEqual(full.recipe.rig, t.pose.rig, id)
    assert.equal(full.recipe.custom.pose.code, 'FC2-' + t.pose.id, id)
    assert.ok(!full.recipe.rig.mirror, id)
    assert.deepEqual(templateShot(t, full), full, id)
    assert.ok(matchesTemplateTurn(full.recipe, t.pose), id)
    assert.ok(matchesTurnLens(full.recipe, exported.view), id)
    const docs = kitText(t)
    for (const lang of ['zh', 'en', 'sd']) {
      const words = photoMotion(source.recipe, lang).text
      assert.ok(detail.text(lang).motion.includes(words), id)
      assert.ok(exported.text(lang).motion.includes(words), id)
      assert.ok(docs[lang + '.txt'].includes(words), id)
      if (lang !== 'sd') assert.equal(full.recipe.custom.pose[lang], words, id)
    }
    const [kit] = readSaved(JSON.parse(docs['FrameCue.json']))
    assert.deepEqual(kit.orbit, full.orbit, id)
    assert.deepEqual(JSON.parse(docs['gesture.json']).rig, full.recipe.rig, id)
    const [saved] = readSaved(JSON.parse(exportSaved([app.capture()])))
    const next = new Studio(true)
    next.open(saved)
    app.history(true)
    app.history(false)
    for (const [name, work] of Object.entries({ history: app.work, kit, reopened: next.work })) {
      const frame = compose(work, app.pack, 1800)
      const { rig, projection, doc } = frame.guide()
      const axis = projection.basis[2]
      const [right, left] = rig.arms
      assert.ok(dot(rig.body[2], axis) < -0.35, id)
      assert.ok(dot(rig.face[2], axis) > 0.45, id)
      assert.ok(dot(sub(right.shoulder, left.shoulder), axis) > 0, id)
      assert.equal(frame.view.label, '斜后方', id)
      assert.ok(doc.people[0].pose_keypoints_2d[6] > doc.people[0].pose_keypoints_2d[15], id)
      sameProjection(ref, doc, id + ' ' + name)
    }
    assert.deepEqual(t, raw, id)
    assert.deepEqual(catalogueShot(t), source, id)
  }
})

test('borrowing only a pose keeps the recipient camera and describes its actual view', () => {
  const app = new Studio(true)
  const prior = templateShot(templateById('N0008'))
  const donor = templateById('N0011')
  const authored = photoMotion(catalogueShot(donor).recipe, 'zh').text
  assert.match(authored, /背部朝向镜头/)
  const borrowed = templateShot(donor, prior, new Set(), 'pose', app.pack)
  const frame = compose(borrowed, app.pack, 768)
  const { rig, projection } = frame.guide()
  assert.ok(dot(rig.body[2], projection.basis[2]) > 0.5)
  assert.deepEqual(borrowed.recipe.rig, donor.pose.rig)
  assert.deepEqual(borrowed.recipe.closet, prior.recipe.closet)
  for (const key of ['angle', 'frame']) assert.equal(borrowed.recipe.parts[key], prior.recipe.parts[key])
  for (const lang of ['zh', 'en', 'sd']) {
    const draft = frame.text(lang)
    for (const value of [draft.motion, draft.photo, localDraft(frame, lang).positive]) {
      assert.doesNotMatch(value, /背部朝向镜头|back (to|toward) (the )?camera|looking over shoulder/i)
    }
  }
  assert.match(frame.text('zh').motion, /上身向人物左侧/)
  const turned = compose(templateShot(donor), app.pack, 768)
  assert.match(turned.text('zh').motion, /背部朝向镜头/)
  assert.match(localDraft(turned, 'zh').positive, /back to camera/)
})

test('turns respect canonical membership, partial borrowing and pinned ankles', () => {
  const t = templateById('N0011')
  const other = templates(true).find((row) => row.pose === t.pose && row.variation)
  for (const control of [templateById('N0008'), templateById('D0001'), other, { ...t }]) {
    const work = templateShot(control)
    assert.equal(work.orbit, undefined)
    assert.deepEqual(work.recipe.rig, control.pose.rig)
  }
  const before = templateShot(templateById('N0008'))
  const pose = templateShot(t, before, new Set(), 'pose')
  assert.deepEqual(pose.recipe.rig, t.pose.rig)
  assert.deepEqual(pose.recipe.closet, before.recipe.closet)
  assert.equal(pose.orbit, undefined)
  const faceLock = templateShot(t, before, new Set(['face']))
  assert.deepEqual(faceLock.recipe.custom.face, before.recipe.custom.face)
  assert.deepEqual(faceLock.recipe.rig, t.pose.rig)
  assert.equal(faceLock.orbit, undefined)
  const turned = templateShot(t)
  const changed = templateShot(templateById('N0008'), turned, new Set(), 'outfit')
  assert.deepEqual(changed.recipe.rig, turned.recipe.rig)
  assert.deepEqual(changed.orbit, turned.orbit)
  const pinned = { ...turned, recipe: tune(turned.recipe, 'rightLeg', 'locked', 1) }
  for (const part of ['all', 'pose'])
    assert.throws(() => templateShot(t, pinned, new Set(), part), /解锁脚踝/)
  const locked = templateShot(t, pinned, new Set(['pose']))
  assert.deepEqual(locked.recipe.rig, pinned.recipe.rig)
  assert.deepEqual(locked.orbit, pinned.orbit)
})

test('an altered camera, hand, garment or exported guide cannot replay stale contacts', () => {
  const t = templateById('N0093')
  const turned = templateShot(t)
  const lens = turned.orbit.view
  const text = (shot) => compose(shot, undefined, 900).text('zh').motion
  assert.match(text(turned), /系带/)
  const moved = rotate(turned, lens, 0.04, 0, true)
  assert.ok(!matchesTurnLens(moved.recipe, compose(moved).view))
  assert.doesNotMatch(text(moved), /系带/)
  const hand = { ...turned, recipe: tune(turned.recipe, 'rightArm', 'dx', -10) }
  assert.ok(!matchesTemplateTurn(hand.recipe, t.pose))
  assert.doesNotMatch(text(hand), /系带/)
  const swap = templateShot(templateById('N0001'), turned, new Set(), 'outfit')
  assert.doesNotMatch(text(swap), /系带/)
  const guide = templateGuide(t)
  assert.ok(matchingTemplateTags(guide))
  const edited = structuredClone(guide)
  edited.map.people[0].pose_keypoints_2d[6] += 1
  for (const changed of [
    edited,
    { ...guide, prompt: guide.prompt + '。' },
    { ...guide, credit: guide.credit + '。' },
  ])
    assert.equal(matchingTemplateTags(changed), undefined)
})
