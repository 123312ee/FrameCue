import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog } from '../src/library.ts'
import { change } from '../src/engine.ts'
import { Sculpt } from '../src/pose3d-mesh.ts'
import { poseRig, len, sub, dot } from '../src/pose3d-rig.ts'
import { wardrobe, bodice } from '../src/pose3d-clothes.ts'

const page = (n) => catalog().recipeBook[n - 1].recipe

test('a pearl row follows both sides of the collar and the floral spray stays on the front panel', () => {
  for (let build = 0; build < 8; build++) {
    const recipe = change(page(430), { build })
    const r = poseRig(recipe),
      c = wardrobe(recipe, 0)
    assert.equal(c.pearlNeck, true)
    assert.equal(c.applique, true)
    const pearls = [],
      blooms = []
    class Trim extends Sculpt {
      ball(p, sz, color, ...rest) {
        if (color === 0xfff6e7) pearls.push(p)
        if (color === 0xe2aa52) blooms.push(p)
        super.ball(p, sz, color, ...rest)
      }
    }
    const m = new Trim()
    bodice(m, r, c, 0xf2c3a0)
    const mesh = m.finish()
    assert.ok(mesh.xyz.every(Number.isFinite) && mesh.normal.every(Number.isFinite))
    assert.ok(pearls.length >= 45)
    for (let i = 0; i < pearls.length; i++) {
      const d = len(sub(pearls[i], pearls[(i + 1) % pearls.length]))
      assert.ok(d > 0.9 && d < 1.48, 'bead spacing ' + d)
    }
    assert.ok(pearls.some((p) => dot(sub(p, r.root), r.body[2]) < -4))
    assert.ok(pearls.some((p) => dot(sub(p, r.root), r.body[2]) > 7))
    assert.equal(blooms.length, 5)
    for (const [i, p] of blooms.entries()) {
      assert.ok(dot(sub(p, r.root), r.body[2]) > 4)
      if (i > 0) assert.ok(dot(sub(p, blooms[i - 1]), r.body[1]) < -2)
    }
  }
})
test('a single pearl clasp or fan brooch never adds the scalloped outfit trim', () => {
  for (const n of [413, 425, 433, 434]) {
    const c = wardrobe(page(n), 0)
    assert.ok(!c.pearlNeck && !c.applique && !c.petalHem && !c.petalSleeve)
  }
})
