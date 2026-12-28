import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog } from '../src/library.ts'
import { selectEntry } from '../src/packs.ts'
import { change } from '../src/engine.ts'
import { wardrobe } from '../src/pose3d-clothes.ts'
import { petalSleeve } from '../src/pose3d-clothes-petal-sleeve.ts'
import { weaveTypes } from '../src/pose3d-clothes-texture.ts'
import { Sculpt } from '../src/pose3d-mesh.ts'
import { add, apply, clamp, dot, len, mul, poseRig, sub, unit } from '../src/pose3d-rig.ts'
import { poseScene } from '../src/pose3d-scene.ts'

const { entries, recipeBook } = catalog()
const look = recipeBook.find(({ recipe }) => recipe.custom.outfit?.code === 'N18').recipe
const choose = (code, r = look) =>
  selectEntry(
    r,
    entries.find((e) => e.data.code === code),
  )
const card = (r) => wardrobe(r, 0)

test('petal sleeves are cut from the garment description and respect the selected shoulder weave', () => {
  const local = structuredClone(look)
  local.custom.outfit.code = 'LOCAL'
  assert.equal(card(local).petalSleeve, true)
  for (const code of ['N01', 'N13', 'WC053']) assert.equal(card(choose(code)).petalSleeve, false)
  const lace = change(local, { panel: 1, cover: 1, fabric: 3 })
  const a = poseScene(local).mesh,
    b = poseScene(lace).mesh
  assert.equal(card(local).sleeveTexture, weaveTypes.organza)
  assert.equal(card(lace).sleeveTexture, weaveTypes.lace)
  assert.equal(card(lace).upperTexture, card(local).upperTexture)
  // The shoulder panel can extend onto the bodice. Compare just the
  // two sleeve panels, which must keep their cut under the new finish.
  const surfaces = (mesh, weave) => {
    const layers = new Map()
    for (let i = 0; i < mesh.fabric.length; i += 3) {
      if (mesh.fabric[i] >> 8 !== weave) continue
      const color = mesh.rgb[i / 3]
      if (!layers.has(color)) layers.set(color, [])
      layers.get(color).push(...mesh.xyz.subarray(i, i + 3))
    }
    return layers
  }
  const layers = surfaces(a, weaveTypes.organza)
  const revised = surfaces(b, weaveTypes.lace)
  assert.equal(layers.size, 2)
  for (const [color, points] of layers) assert.deepEqual(revised.get(color), points)
})

test('both curved edges clear the forearm when raised, folded back, extended or lowered', () => {
  for (const code of ['QP035', 'QP005', 'QU035', 'QP073', 'QU013', null]) {
    const r = code ? choose(code) : look
    const rig = poseRig(r)
    const before = structuredClone(rig.arms)
    for (const a of rig.arms) {
      const shoulder = add(a.shoulder, apply(rig.body, [-a.side * 1.43, -1.12, -0.24]))
      const axis = unit(sub(a.elbow, shoulder))
      const m = new Sculpt()
      petalSleeve(m, rig, a, shoulder, card(r))
      const { xyz, normal, rgb, fabric } = m.finish()
      assert.ok(xyz.every(Number.isFinite) && normal.every(Number.isFinite))
      const fore = sub(a.wrist, a.elbow),
        dir = unit(fore)
      const reach = new Map()
      for (let i = 0; i < xyz.length; i += 3) {
        const p = xyz.subarray(i, i + 3)
        const offset = sub(p, a.elbow)
        const q = clamp(dot(offset, dir), 0, len(fore))
        assert.ok(len(sub(offset, mul(dir, q))) > 3.8 * rig.fit.girth, code)
        if (!fabric[i]) continue
        const color = rgb[i / 3],
          depth = dot(sub(p, shoulder), axis)
        reach.set(color, Math.max(depth, reach.get(color) || 0))
      }
      const [short, long] = [...reach.values()].sort((a, b) => a - b)
      assert.ok(short > 5 && long - short > 1.5 && long < 19, code)
    }
    assert.deepEqual(rig.arms, before)
  }
})
