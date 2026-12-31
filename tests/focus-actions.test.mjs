import test from 'node:test'
import assert from 'node:assert/strict'
import { initShelf, shelfRows } from '../src/shelf.ts'
import { stepSelection } from '../src/focus-actions.ts'
import { catalog } from '../src/library.ts'
import { fromPreset } from '../src/engine.ts'
import { currentCloset, lockSlot, changeCloset } from '../src/closet.ts'
import { eveningPieces } from '../src/closet-catalog.ts'

const init = (night = false) => ({
  r: fromPreset(0),
  s: initShelf(night),
  night,
  locks: new Set(),
  pack: catalog(),
  hearts: new Set(),
})
test('one-handed edit replaces the current top only, then steps back without changing the search or crop', () => {
  const ctx = init(),
    old = currentCloset(ctx.r)
  const next = stepSelection(ctx, 'piece', 1)
  assert.notEqual(next.recipe.closet.pieces.top.id, old.pieces.top.id)
  assert.deepEqual(next.recipe.closet.pieces.bottom, old.pieces.bottom)
  assert.deepEqual(next.recipe.closet.pieces.outer, old.pieces.outer)
  ctx.r = next.recipe
  const prev = stepSelection(ctx, 'piece', -1)
  assert.deepEqual(prev.recipe.closet.pieces.top, old.pieces.top)
  ctx.s.zone = 'outfit'
  ctx.s.sub.outfit = 'piece'
  ctx.s.search = '短袖'
  ctx.s.group = '上衣'
  ctx.s.page = 2
  const oldFilter = JSON.stringify(ctx.s)
  const change = stepSelection(ctx, 'piece', 1)
  assert.equal(change.group, '上衣')
  const pose = stepSelection(ctx, 'rig', 1)
  assert.equal(pose.recipe.parts.frame, ctx.r.parts.frame)
  assert.equal(pose.recipe.parts.angle, ctx.r.parts.angle)
  assert.deepEqual(pose.recipe.closet, ctx.r.closet)
  assert.equal(JSON.stringify(ctx.s), oldFilter)
})
test('large view honors category, single item and ankle locks, favorite filters and private boundary', () => {
  const ctx = init()
  ctx.locks.add('outfit')
  assert.throws(() => stepSelection(ctx, 'piece', 1), /解锁穿搭/)
  ctx.locks.clear()
  ctx.r = changeCloset(ctx.r, lockSlot(currentCloset(ctx.r), 'top'))
  const change = stepSelection(ctx, 'piece', 1)
  assert.deepEqual(change.recipe.closet.pieces.top, ctx.r.closet.pieces.top)
  ctx.s.zone = 'outfit'
  ctx.s.sub.outfit = 'piece'
  ctx.s.group = '上衣'
  assert.throws(() => stepSelection(ctx, 'piece', 1), /锁定/)
  ctx.s.favorites = true
  assert.throws(() => stepSelection(ctx, 'piece', 1), /筛选/)
  ctx.r.rig = { leftLeg: { locked: true } }
  assert.throws(() => stepSelection(ctx, 'rig', 1), /脚踝/)
  ctx.locks.add('pose')
  assert.throws(() => stepSelection(ctx, 'rig', 1), /解锁动作/)
  const evening = stepSelection(init(true), 'piece', 1).id,
    day = stepSelection(init(), 'piece', 1).id
  assert.ok(eveningPieces.some((x) => 'wear-' + x.id === evening))
  assert.ok(!eveningPieces.some((x) => 'wear-' + x.id === day))
})
test('both desktop movement lists and the large view keep a handpicked crop, scene and character', () => {
  const ctx = init()
  ctx.r.parts.frame = 3
  ctx.r.parts.angle = 2
  ctx.r.ratio = 1
  ctx.s.zone = 'pose'
  const before = structuredClone(ctx.r)
  for (const key of ['rig', 'pose']) {
    ctx.s.sub.pose = key
    const rows = shelfRows(ctx).found
    assert.ok(rows.length > 5)
    for (const card of rows.slice(0, 12)) {
      const next = card.take()
      assert.equal(next.parts.frame, 3, card.id)
      assert.equal(next.parts.angle, 2, card.id)
      assert.equal(next.parts.scene, before.parts.scene)
      assert.equal(next.parts.face, before.parts.face)
      assert.equal(next.ratio, 1)
    }
  }
  assert.deepEqual(ctx.r, before)
})
