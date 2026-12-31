import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fittingChoice, fittingPlan } from '../src/fitting-plan.ts'
import { fromPreset, applyPose, change, snapshot, readSaved, exportSaved } from '../src/engine.ts'
import { changeColor, currentCloset, changeCloset, pieceFor } from '../src/closet.ts'
import { rigPresets, applyRigPreset } from '../src/rig-presets.ts'
import { mirrorEdits, setDials } from '../src/rig-edits.ts'
import { styleCards, useStyle } from '../src/styling.ts'

test('18 independent #001 recipes keep the original, editable IDs and round-trip as ordinary saves', () => {
  const plans = fittingPlan()
  assert.equal(plans.length, 18)
  assert.equal(new Set(plans.map((x) => x.id)).size, 18)
  const reopened = readSaved(JSON.parse(exportSaved(plans.map((x) => snapshot(x.recipe, 'zh', x.id)))))
  for (const outfit of ['A', 'B', 'C'])
    for (const pose of ['AA01', 'BM00', 'BM08'])
      for (const light of [0, 4]) {
        const id = '001-' + outfit + '-' + pose + '-L' + light
        const entry = plans.find((x) => x.id === id)
        const r = entry.recipe
        assert.deepEqual(entry, { id, outfit, pose, light, recipe: r })
        assert.equal(r.parts.light, light)
        assert.equal(r.parts.frame, 0)
        assert.equal(r.ratio, 0)
        const { top, bottom, outer } = currentCloset(r).pieces
        assert.equal(top.id, { A: 't01', B: 't42', C: 't167' }[outfit])
        assert.equal(bottom.id, 'b01')
        assert.equal(outer?.id, outfit === 'A' ? 'o01' : undefined)
        if (pose === 'AA01') {
          assert.equal(r.custom.pose.code, 'FC2-AA01')
          assert.deepEqual(r.rig, rigPresets.find((p) => p.id === pose).rig)
        } else
          assert.deepEqual(
            r.parts,
            applyPose(change(fromPreset(0), { light }), pose === 'BM00' ? 0 : 8).parts,
          )
        assert.deepEqual(fittingChoice(r), entry)
        assert.equal(fittingChoice(reopened.find((x) => x.title === id).recipe).id, id)
      }
  assert.deepEqual(plans.find((p) => p.id === '001-A-BM00-L0').recipe, fromPreset(0))
})

test('choice keeps camera, crop, mirror, hand draft, color and locks, without sharing mutable data', () => {
  const camera = styleCards.find((x) => x.kind === 'camera')
  const plans = fittingPlan()
  const pristine = structuredClone(plans)
  for (const plan of plans) {
    let r = useStyle(change(plan.recipe, { frame: 3, angle: 1 }), camera)
    r.ratio = 2
    r.environment = { lens: 5, lensFocus: 1 }
    r = changeColor(r, 'top', '#317170')
    r = changeColor(r, 'bottom', '#232323')
    if (plan.outfit === 'A') r = changeColor(r, 'outer', '#7b1402')
    r.closet.locks.push('top')
    r.rig = mirrorEdits(r.rig)
    r.note = '手改备注'
    r.edit = { lang: 'zh', positive: '我的手动稿。', negative: '不要文字' }
    const before = structuredClone(r)
    const choice = fittingChoice(r)
    assert.equal(choice.id, plan.id)
    assert.deepEqual(choice.recipe, before)
    assert.deepEqual(r, before)
    choice.recipe.closet.pieces.top.color = '#000000'
    choice.recipe.edit.positive = 'changed'
    assert.deepEqual(r, before)
    assert.equal(fittingChoice(r).id, plan.id)
  }
  assert.deepEqual(plans, pristine)
  const one = plans.find((x) => x.id === '001-B-AA01-L0')
  one.recipe.parts.head = 3
  one.recipe.rig.body.yaw = 59
  one.recipe.closet.pieces.top.fabric = 'silk'
  assert.deepEqual(
    plans.filter((x) => x !== one),
    pristine.filter((x) => x.id !== one.id),
  )
  assert.deepEqual(fittingPlan(), pristine)
})

test('unsupported people, lighting, materials, shapes and extra layers must fall back to the studio', () => {
  for (const key of [
    'face',
    'hair',
    'build',
    'mood',
    'light',
    'outfit',
    'hosiery',
    'shoes',
    'fabric',
    'cover',
    'panel',
    'prop',
    'scene',
    'style',
  ]) {
    assert.equal(fittingChoice(change(fromPreset(0), { [key]: 1 })), undefined, key)
  }
  for (const extra of [
    { portrait: { height: 1 } },
    { subject: '另一位模特' },
    { styling: { light: 'other' } },
    { accents: { light: 'XL047' } },
    { environment: { fill: 0 } },
    { environment: { source: 0 } },
    { custom: { face: { code: 'BF0' } } },
    { custom: { hair: { code: 'BH0' } } },
    { custom: { scene: { code: 'BS0' } } },
    { custom: { outfit: { code: 'fc-mix' } } },
  ])
    assert.equal(fittingChoice({ ...fromPreset(0), ...extra }), undefined)
  for (const plan of fittingPlan()) {
    for (const alter of [
      (c) => (c.pieces.top.fabric = 'denim'),
      (c) => (c.pieces.bottom.fabric = 'cotton'),
      (c) => (c.pieces.top.fit = 'close'),
      (c) => (c.pieces.top.opacity = 50),
      (c) => (c.pieces.top.sheen = 'polished'),
      (c) => (c.pieces.top.source = { id: 'custom' }),
      (c) => (c.pieces.bottom = pieceFor('b02')),
      (c) => delete c.pieces.bottom,
      (c) => (c.pieces.outer = pieceFor('o02')),
      (c) => c.order.reverse(),
    ]) {
      const c = currentCloset(plan.recipe)
      alter(c)
      assert.equal(fittingChoice({ ...plan.recipe, closet: c }), undefined)
    }
  }
  const a = fromPreset(0),
    c = currentCloset(a)
  c.pieces.outer.fabric = 'satin'
  assert.equal(fittingChoice(changeCloset(a, c)), undefined)
})

test('only exact arm, leg, head and finger values of the approved poses and their mirrors are supported', () => {
  assert.equal(fittingChoice(applyPose(fromPreset(0), 1)), undefined)
  assert.equal(fittingChoice(applyRigPreset(fromPreset(0), rigPresets[1])), undefined)
  for (const { recipe: r } of fittingPlan()) {
    for (const mirror of [false, true]) {
      const rig = mirror ? mirrorEdits(r.rig) : r.rig
      for (const [part, dial] of [
        ['leftArm', 'index'],
        ['rightLeg', 'dx'],
        ['face', 'yaw'],
        ['body', 'roll'],
      ]) {
        const changed = setDials(rig, part, { [dial]: 17 })
        assert.equal(fittingChoice({ ...r, rig: changed }), undefined)
      }
    }
    if (r.custom.pose) {
      assert.equal(fittingChoice({ ...r, rig: undefined }), undefined)
      assert.equal(fittingChoice({ ...r, parts: { ...r.parts, right: 2 } }), undefined)
      assert.equal(
        fittingChoice({ ...r, custom: { ...r.custom, pose: { ...r.custom.pose, view: 'back' } } }),
        undefined,
      )
    }
  }
})
