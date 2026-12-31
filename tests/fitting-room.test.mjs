import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fittingRoom, planShot } from '../src/fitting-room.ts'
import { fittingChoice, fittingPlan } from '../src/fitting-plan.ts'
import { change } from '../src/engine.ts'
import { catalog } from '../src/library.ts'
import { changeCloset, currentCloset, orderSlot } from '../src/closet.ts'
import { useStyle, styleCards } from '../src/styling.ts'
import { accents, changeAccents } from '../src/accents.ts'

const plans = fittingPlan()
const row = (id) => plans.find((p) => p.id === id)
const a = row('001-A-BM00-L0')
const room = (r, ...locks) => ({ r, work: { recipe: r }, locks: new Set(locks), pack: catalog() })

test('the plan chooser respects coverage, fabric, panel and visible layer locks without a GLB', () => {
  for (const key of ['cover', 'fabric', 'panel']) {
    const before = change(a.recipe, { [key]: 1 })
    assert.throws(() => planShot(a, room(before, 'outfit')), /解锁穿搭/, key)
    assert.equal(before.parts[key], 1)
  }
  const closet = currentCloset(a.recipe)
  const reversed = changeCloset(a.recipe, orderSlot(closet, 'outer', 'top'))
  assert.throws(() => planShot(a, room(reversed, 'outfit')), /解锁穿搭/)
  const pinned = currentCloset(a.recipe)
  pinned.locks.push('top')
  pinned.pieces.top = Object.fromEntries(Object.entries(pinned.pieces.top).reverse())
  const before = changeCloset(a.recipe, pinned)
  assert.throws(() => planShot(row('001-C-BM00-L0'), room(before)), /单品已锁定/)
  const next = planShot(row('001-A-BM08-L0'), room(before, 'outfit'))
  assert.deepEqual(next.recipe.closet.locks, ['top'])
  assert.equal(fittingChoice(next.recipe).id, '001-A-BM08-L0')
})

test('a locked camera survives re-entry from an unsupported recipe and a supported light switch', () => {
  for (const cover of [1, 0]) {
    const before = change(a.recipe, { cover, frame: 3, angle: 1 })
    before.ratio = 2
    before.environment = { lens: 0, lensFocus: 1 }
    const app = room(before, 'pose')
    const next = planShot(row('001-A-BM00-L4'), app)
    assert.equal(next.recipe.parts.frame, 3)
    assert.equal(next.recipe.parts.angle, 1)
    assert.equal(next.recipe.ratio, 2)
    assert.deepEqual(next.recipe.environment, before.environment)
    assert.notEqual(next.recipe.environment, before.environment)
    assert.equal(fittingChoice(next.recipe).id, '001-A-BM00-L4')
    assert.throws(() => planShot(row('001-A-BM08-L0'), app), /解锁动作/)
  }
  const card = styleCards.find((x) => x.kind === 'camera')
  const camera = useStyle(a.recipe, card)
  assert.equal(planShot(a, room(camera, 'pose')).recipe.styling.camera, card.id)
})

test('a card cannot replace locked accents, character styling or an ankle', () => {
  for (const [kind, zone, message] of [
    ['light', 'scene', /解锁场景/],
    ['accessory', 'outfit', /解锁穿搭/],
  ]) {
    const card = accents.find((x) => x.kind === kind)
    const before = changeAccents(a.recipe, { [kind]: card.code })
    assert.throws(() => planShot(a, room(before, zone)), message)
  }
  const person = useStyle(
    a.recipe,
    styleCards.find((x) => x.kind === 'makeup'),
  )
  assert.throws(() => planShot(a, room(person, 'face')), /解锁人物/)
  const ankle = { ...a.recipe, rig: { version: 1, leftLeg: { locked: 1 } } }
  assert.throws(() => planShot(a, room(ankle)), /脚踝/)
})

test('a restored page refreshes its canvas after unloading the local model', (t) => {
  const old = globalThis.window
  t.after(() => {
    if (old) globalThis.window = old
    else delete globalThis.window
  })
  globalThis.window = new EventTarget()
  let refreshes = 0
  const view = fittingRoom(() => ++refreshes)
  window.dispatchEvent(new Event('pageshow'))
  assert.equal(refreshes, 0)
  window.dispatchEvent(Object.assign(new Event('pagehide'), { persisted: true }))
  window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }))
  assert.equal(refreshes, 1)
  assert.equal(view.hint(a.recipe), '')
})
