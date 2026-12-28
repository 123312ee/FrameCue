import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog } from '../src/library.ts'
import { selectEntry } from '../src/packs.ts'
import { bodice, wardrobe } from '../src/pose3d-clothes.ts'
import { Sculpt } from '../src/pose3d-mesh.ts'
import { dot, len, sub } from '../src/pose3d-rig.ts'
import { poseScene } from '../src/pose3d-scene.ts'

const { entries, recipeBook } = catalog()
const skin = 0xf4c4ae
const wear = (r, code) =>
  selectEntry(
    r,
    entries.find((x) => x.data.code === code),
  )
const start = recipeBook[174].recipe

test('the cross collar covers the shoulders and the outer front wraps to the right hip of the wearer', () => {
  for (const card of ['BM01', 'BM22', 'QU010']) {
    const r = wear(start, card)
    const coat = wardrobe(r, skin)
    assert.ok(coat.quju)
    assert.equal(coat.trim, 0x26252a)
    const { rig, mesh } = poseScene(r)
    const shell = new Sculpt()
    bodice(shell, rig, coat, skin)
    const { xyz, rgb } = shell.finish()
    const trim = []
    for (let j = 0; j < rgb.length; j++) {
      const p = sub(xyz.subarray(3 * j, 3 * j + 3), rig.root)
      const [x, y, z] = rig.body.map((axis) => dot(axis, p))
      if (rgb[j] === skin) assert.ok(Math.abs(x) < 9 && y > 44, card + ' shoulder')
      if (rgb[j] === coat.trim) trim.push([x, y, z])
    }
    assert.ok(trim.some(([x, y, z]) => x > 3 && y > 50 && z > 0))
    assert.ok(trim.some(([x, y, z]) => x < -3 && y > 50 && z > 0))
    assert.ok(trim.some(([x, y, z]) => x < -6 && y > 20 && y < 30 && z > 3))
    assert.ok(trim.some(([x, y, z]) => Math.abs(x) < 1 && y > 15 && y < 18 && z > 8))
    for (const { wrist } of rig.arms) {
      let cuff = 0
      for (let i = 0; i < mesh.bodyEnd; i++) {
        if (mesh.rgb[i] === coat.trim && len(sub(mesh.xyz.subarray(i * 3, i * 3 + 3), wrist)) < 5) cuff++
      }
      assert.ok(cuff > 20, card + ' sleeve')
    }
  }
})

test('the border follows garment construction and leaves unrelated gowns alone', () => {
  const r = structuredClone(start)
  r.custom.outfit.code = 'LOCAL'
  assert.ok(wardrobe(r, skin).quju)
  const red = wardrobe(wear(start, 'WC004'), skin)
  assert.ok(red.quju)
  assert.notEqual(red.trim, wardrobe(r, skin).trim)
  for (const n of [413, 425]) assert.equal(wardrobe(recipeBook[n - 1].recipe, skin).quju, false)
})
