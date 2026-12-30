import assert from 'node:assert/strict'
import { test } from 'node:test'
import { exportSaved, readSaved, snapshot } from '../src/engine.ts'
import { catalog } from '../src/library.ts'
import { batch, randomFor } from '../src/mix.ts'
import { applyCapsule, dayLooks, eveningLooks } from '../src/mixes.ts'
import { poseRig } from '../src/pose3d-rig.ts'
import { cards, initShelf } from '../src/shelf.ts'
import { templateById, templateShot } from '../src/templates.ts'
import { tune } from '../src/tune.ts'
import { fixed, nightBatch, Studio, surprise } from '../src/workspace.ts'

const pack = catalog()
const cases = [
  [false, 'D0001', 'D0008', 'AA02', 'leftLeg'],
  [true, 'N0001', 'N0008', 'EV01', 'rightLeg'],
]

function choose(r, night, target, id) {
  const s = initShelf(night)
  s.zone = 'pose'
  s.sub.pose = id ? 'rig' : 'pose'
  s.target = target
  const list = cards({ r, night, s, pack, locks: new Set(), hearts: new Set() })
  return (id ? list.find((card) => card.id === id) : list[1]).take()
}

test('a pinned ankle blocks full pose replacement while leaving unrelated parts editable', () => {
  for (const [night, first, second, id, leg] of cases) {
    const r = tune(templateShot(templateById(first)).recipe, leg, 'locked', 1)
    const before = structuredClone(r)
    const next = templateById(second)
    const look = (night ? eveningLooks : dayLooks)[2]
    assert.throws(() => choose(r, night, 'all', id), /解锁脚踝/)
    assert.throws(() => choose(r, night, 'all'), /解锁脚踝/)
    assert.throws(() => choose(r, night, ['face', leg], id), /解锁/)
    assert.throws(() => applyCapsule(r, look), /解锁脚踝/)
    for (const part of ['all', 'pose'])
      assert.throws(() => templateShot(next, { recipe: r }, new Set(), part), /解锁脚踝/)
    const arms = choose(r, night, ['face', 'rightArm', 'leftArm'], id)
    assert.deepEqual(poseRig(arms).legs, poseRig(r).legs)
    assert.notDeepEqual(arms.rig, r.rig)
    const other = choose(r, night, leg === 'leftLeg' ? 'rightLeg' : 'leftLeg', id)
    assert.deepEqual(other.rig[leg], r.rig[leg])
    for (const changed of [
      applyCapsule(r, look, new Set(), true),
      templateShot(next, { recipe: r }, new Set(), 'outfit').recipe,
      templateShot(next, { recipe: r }, new Set(['pose'])).recipe,
    ]) {
      assert.deepEqual(changed.rig, r.rig)
      assert.deepEqual(poseRig(changed).legs, poseRig(r).legs)
      assert.notDeepEqual(changed.closet, r.closet)
    }
    assert.deepEqual(r, before)
    const unlocked = tune(r, leg, 'locked', 0)
    assert.equal(choose(unlocked, night, 'all', id).custom.pose.code, 'FC2-' + id)
  }
})

test('random and batch outfits preserve pinned ankles without changing explicit locks', () => {
  for (const [night, first, , , leg] of cases) {
    const r = tune(templateShot(templateById(first)).recipe, leg, 'locked', 1)
    const locks = new Set()
    const keep = (next) => {
      assert.deepEqual(next.rig, r.rig)
      assert.deepEqual(poseRig(next).legs, poseRig(r).legs)
      assert.deepEqual(next.custom.pose, r.custom.pose)
    }
    for (const seed of [0.02, 0.7]) keep(surprise(r, pack, night, locks, () => seed))
    for (const mode of ['all', 'pose', 'outfit', 'scene']) {
      const list = night
        ? nightBatch(r, locks, mode, randomFor('ankle'))
        : batch(r, pack, fixed(locks), 'ankle', mode).list
      if (mode === 'pose') assert.deepEqual(list, [])
      else assert.ok(list.length, first + ' ' + mode)
      list.forEach(keep)
    }
    assert.equal(locks.size, 0)
  }
})

test('opening a complete backup restores its own ankle locks independently of the current shot', () => {
  const studio = new Studio(false, pack)
  const first = tune(templateShot(templateById('D0001')).recipe, 'rightLeg', 'locked', 1)
  const second = templateShot(templateById('D0008')).recipe
  const saved = [first, second].map((r) => snapshot(r, 'zh'))
  const [locked, free] = readSaved(JSON.parse(exportSaved(saved)))
  studio.open(locked, false)
  assert.equal(studio.r.rig.rightLeg.locked, 1)
  studio.open(free, false)
  assert.deepEqual(studio.r.rig, second.rig)
  studio.open(locked, false)
  assert.deepEqual(studio.r.rig, first.rig)
})
