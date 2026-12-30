import { tune } from '../src/tune.ts'
import { actionDraft } from '../src/action-draft.ts'
import { localDraft } from '../src/generation-draft.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { catalog } from '../src/library.ts'
import { planShot, matchPlans, preservePlanView } from '../src/shoot-plans.ts'
import {
  plans,
  planLens,
  planNotes,
  hasContact,
  planIntact,
  directedPlan,
  currentPlan,
} from '../src/plan-card.ts'
import { compose, rotate } from '../src/stage.ts'
import { change, readSaved, exportSaved } from '../src/engine.ts'
import { changeCloset, slotEdit } from '../src/closet.ts'
import { mirrorEdits, setDials } from '../src/rig-edits.ts'
import { withEdits } from '../src/rig-import.ts'
import previews from '../art/shoot-previews.json' with { type: 'json' }

const pack = catalog()
const shot = (i, k = 0) => planShot(i, k)
const mirror = (r) => withEdits(r, mirrorEdits(r.rig))
const frame = (s) => compose(s, pack, 640)
const roundTrip = (s) => readSaved(JSON.parse(exportSaved([{ title: '试拍', ...s, language: 'zh' }])))[0]
const swap = (s, i, part) => planShot(i, 0, s, new Set(), part)

test('all 17 editable directions have two distinct cameras, authentic WebP previews and replayable text', () => {
  assert.equal(plans.length, 17)
  assert.equal(new Set(previews).size, 34)
  const texts = { zh: new Set(), en: new Set(), sd: new Set() }
  let full = 0,
    knees = 0,
    shoes = 0
  for (const p of plans)
    for (const j of [0, 1]) {
      const s = shot(p.id, j),
        r = s.recipe
      assert.equal(planIntact(r), p)
      assert(hasContact(r, p))
      assert.deepEqual(matchPlans(p.code), [p])
      const thumb = Buffer.from(previews[2 * (p.id - 1) + j], 'base64')
      assert.equal(thumb.toString('ascii', 8, 12), 'WEBP')
      assert.equal(thumb.readUInt32LE(4) + 8, thumb.length)
      const f = frame(s),
        lens = planLens(r, f.view)
      assert.equal(lens?.side, j ? 'b' : 'a', p.name)
      const replay = roundTrip(s)
      assert.deepEqual(replay.orbit, s.orbit)
      const copy = frame(replay)
      assert.deepEqual(copy.guide().doc, f.guide().doc)
      for (const lang of ['zh', 'en', 'sd']) {
        const draft = f.text(lang)
        assert.equal(copy.text(lang).positive, draft.positive)
        assert(!/undefined|NaN|object Object/.test(draft.positive))
        assert(draft.motion.length > 24 && draft.positive.length > 100)
        texts[lang].add(draft.positive)
      }
      if (lens.crop === 'shoes') {
        shoes++
        assert(!f.view.head && f.view.cut.top && !f.view.cut.bottom)
        assert.match(f.text('zh').motion, /鞋带/)
        assert.doesNotMatch(f.text('zh').motion, /眼神|视线|目光/)
      } else if (lens.crop === 'knees') {
        knees++
        assert(f.view.cut.bottom && !f.view.cut.top)
        assert.doesNotMatch(f.text('zh').motion, /脚尖|脚跟|脚掌|脚踩/)
      } else {
        full++
        assert(f.view.complete)
      }
    }
  for (const t of Object.values(texts)) assert.equal(t.size, 34)
  assert.deepEqual([full, knees, shoes], [27, 6, 1])
})

test('wardrobe changes retain the projected root, including replay of a hand-adjusted crop', () => {
  for (const [i, k, j] of [
    [3, 10, 0],
    [1, 7, 0],
    [13, 10, 1],
    [6, 3, 1],
    [2, 7, 1],
  ]) {
    const initial = shot(i, j)
    for (const a of [initial, rotate(initial, initial.orbit.view, 0.02, -0.015, true)]) {
      const original = structuredClone(a),
        b = swap(a, k, 'outfit')
      const f = frame(a),
        g = frame(b)
      assert.deepEqual(a, original)
      assert.deepEqual(b.recipe.rig, a.recipe.rig)
      assert.notDeepEqual(b.recipe.closet, a.recipe.closet)
      assert.deepEqual(g.guide().doc, f.guide().doc, 'shift after changing ' + i + ' to ' + k)
      assert.deepEqual(frame(roundTrip(b)).guide().doc, f.guide().doc)
      assert.deepEqual(preservePlanView(a, b.recipe), b.orbit)
      if (a === initial && i === 3) assert.equal(planLens(b.recipe, g.view).side, 'a')
    }
  }
})
test('scene-only, action-only and locked portions respect the editor, including prop warnings', () => {
  const a = shot(3),
    b = swap(a, 1, 'scene'),
    c = swap(b, 6, 'pose')
  assert.notDeepEqual(a.recipe.custom.scene, b.recipe.custom.scene)
  assert.deepEqual(b.recipe.closet, a.recipe.closet)
  assert.deepEqual(b.orbit, a.orbit)
  assert.deepEqual(frame(b).guide().doc, frame(a).guide().doc)
  assert.match(planNotes(b.recipe, plans[2]).join(''), /窗帘/)
  assert.equal(currentPlan(c.recipe), plans[5])
  assert.deepEqual(c.recipe.closet, b.recipe.closet)
  assert.deepEqual(c.recipe.custom.scene, b.recipe.custom.scene)
  const d = planShot(10, 0, a, new Set(['pose', 'face', 'scene']))
  assert.deepEqual(frame(a).guide().doc, frame(d).guide().doc)
  assert.equal(d.recipe.custom.scene.code, a.recipe.custom.scene.code)
  assert.throws(() => planShot(1, 0, a, new Set(['outfit']), 'outfit'), /解锁/)
  assert.deepEqual(
    matchPlans('靠窗＋袖扣').map((p) => p.id),
    [14],
  )
  assert(matchPlans('窗边  拨发').some((p) => p.id === 10))
})
test('replacing contact garments removes stale instructions in both views, manual sleeves are respected', () => {
  for (const i of [2, 5, 6, 8, 11, 13, 14, 15, 16])
    for (const j of [0, 1]) {
      const a = shot(i, j),
        p = plans[i - 1],
        b = swap(a, 1, 'outfit')
      assert(!hasContact(b.recipe, p), 'unexpected garment ' + i)
      assert(planNotes(b.recipe, p).some((t) => t.includes('接触')))
      const f = frame(b)
      assert.notEqual(f.text('zh').motion, frame(a).text('zh').motion)
      if (i === 14)
        for (const lang of ['zh', 'en', 'sd']) assert.doesNotMatch(f.text(lang).motion, /袖扣|cufflink/i)
    }
  const r = shot(14).recipe
  const cropped = changeCloset(r, slotEdit(r.closet, 'top', { ...r.closet.pieces.top, sleeve: 'bare' }))
  assert(!hasContact(cropped, plans[13]))
})
test('changing build before or after reflection gives the same arm controls for all 1088 transitions', () => {
  for (const p of plans) {
    const s = shot(p.id)
    for (let i = 0; i < 8; i++) {
      const before = change(s.recipe, { build: i })
      for (let k = 0; k < 8; k++) {
        const a = mirror(change(before, { build: k })),
          b = change(mirror(before), { build: k })
        assert.deepEqual(a.rig, b.rig)
        assert.equal(planIntact(a), p)
      }
    }
  }
})
test('manual fingers and gaze take priority over the book pose while mirroring swaps the anatomical sides', () => {
  const s = shot(1),
    r = s.recipe
  assert.match(frame(s).text('zh').motion, /右掌托住书脊.*左手/)
  assert.match(frame({ ...s, recipe: mirror(r) }).text('zh').motion, /左掌托住书脊.*右手/)
  const moved = withEdits(r, setDials(r.rig, 'leftArm', { dx: -9 }))
  assert.equal(directedPlan(moved), undefined)
  assert.doesNotMatch(frame({ ...s, recipe: moved }).text('zh').motion, /捏起书页/)
  assert.equal(change(moved, { build: 6 }).rig.leftArm.dx, -9)
  const face = withEdits(r, setDials(r.rig, 'face', { yaw: 30 }))
  assert.equal(directedPlan(face), plans[0])
  assert.equal(planIntact(face), undefined)
  assert.doesNotMatch(frame({ ...s, recipe: face }).text('zh').motion, /看向掀起的那一页/)
})

test('action draft is optional, identifies supports and keeps the chosen clothing and crop', () => {
  for (const p of plans)
    for (const j of [0, 1]) {
      const f = frame(shot(p.id, j))
      const action = actionDraft(f, 'zh')
      assert(action && action.includes('adult') && action.includes(':1.2)'), p.name)
      assert.equal(actionDraft(f, 'sd'), action)
      assert.equal(actionDraft(f, 'en'), undefined)
      assert(action.length < localDraft(f, 'zh').positive.length, p.name)
      if (!f.view.head) assert(!/hair|chin|eyes/.test(action), action)
      if (f.view.frame === 2) assert.doesNotMatch(action, /foot|feet|heel|toe/)
    }
  const base = shot(3),
    a = frame(base),
    b = frame(swap(base, 10, 'outfit'))
  assert.match(actionDraft(a, 'zh'), /drawing two curtains.*cobalt blue/)
  assert.match(actionDraft(b, 'zh'), /drawing two curtains.*caramel brown/)
  assert.doesNotMatch(actionDraft(b, 'zh'), /cobalt blue/)
  assert.equal(actionDraft(frame(swap(shot(14), 1, 'outfit')), 'zh'), undefined)
  assert.equal(actionDraft(frame({ ...base, recipe: mirror(base.recipe) }), 'zh'), undefined)
  const user = structuredClone(base)
  user.recipe.edit = { lang: 'sd', positive: 'draft', negative: 'negative' }
  assert.equal(actionDraft(frame(user), 'zh'), undefined)
  const book = actionDraft(frame(swap(shot(1), 2, 'scene')), 'zh')
  assert.match(book, /bed edge/)
  assert.doesNotMatch(book, /sofa edge/)
})

test('opening a fist moves the edited fingers without moving the body or the other hand', () => {
  const a = shot(3),
    recipe = tune(a.recipe, 'leftArm', 'shape', 2)
  const b = { recipe, orbit: preservePlanView(a, recipe) }
  const before = compose(a, pack, 1024).guide().doc.people[0]
  const after = compose(roundTrip(b), pack, 1024).guide().doc.people[0]
  assert.deepEqual(before.pose_keypoints_2d, after.pose_keypoints_2d)
  assert.deepEqual(before.hand_right_keypoints_2d, after.hand_right_keypoints_2d)
  assert.notDeepEqual(before.hand_left_keypoints_2d, after.hand_left_keypoints_2d)
  assert.equal(preservePlanView(a, tune(a.recipe, 'leftArm', 'dy', -10)), a.orbit)
})
