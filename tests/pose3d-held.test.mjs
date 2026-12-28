import { test } from 'node:test'
import { fields } from '../src/catalog.ts'
import assert from 'node:assert/strict'
import { catalog } from '../src/library.ts'
import { heldBouquet, heldCup } from '../src/pose3d-held.ts'
import { Sculpt, tau } from '../src/pose3d-mesh.ts'
import { add, fittedRig, len, mul, poseRig, sub } from '../src/pose3d-rig.ts'
import { poseScene } from '../src/pose3d-scene.ts'

const recipes = catalog().recipeBook.filter(({ recipe }) => [1, 4].includes(recipe.parts.prop))
const points = (mesh) => Array.from(mesh.rgb, (_, i) => mesh.xyz.subarray(3 * i, 3 * i + 3))
const mean = (vs) => mul(vs.reduce(add, [0, 0, 0]), 1 / vs.length)

test('cups and bouquets touch the grip without running through the palm or wrist', () => {
  for (const { recipe, title } of recipes) {
    const rig = poseRig(recipe)
    const sculpt = new Sculpt()
    const cup = rig.prop === 1
    if (cup) heldCup(sculpt, rig)
    else heldBouquet(sculpt, rig)
    const mesh = sculpt.finish()
    const max = cup ? 1200 : rig.contact === 'vase' ? 3600 : 3000
    assert.ok(mesh.index.length > 0 && mesh.index.length / 3 <= max, title)
    assert.ok(mesh.xyz.every(Number.isFinite) && mesh.normal.every(Number.isFinite), title)
    const vs = points(mesh)
    const gap = (pt) => Math.min(...vs.map((v) => len(sub(v, pt))))
    for (const arm of rig.arms.filter((a) => [6, 7, 14].includes(a.hand))) {
      assert.ok(gap(arm.palm) > 1.3, title)
      assert.ok(gap(arm.wrist) > (arm.hand === 6 ? 4 : 1.2), title)
      const pad = add(add(arm.palm, arm.forward), mul(arm.inside, 2))
      assert.ok(gap(pad) < 1.3, title)
    }
  }
})

test('the level ceramic lip encloses a recessed drink and the foot sits on the supporting palm', () => {
  const cups = recipes.filter(({ recipe }) => recipe.parts.prop === 1)
  assert.ok(cups.length)
  for (const { recipe, title } of cups) {
    const rig = poseRig(recipe)
    const sculpt = new Sculpt()
    heldCup(sculpt, rig)
    const vs = points(sculpt.finish())
    const top = Math.max(...vs.map((v) => v[1]))
    const rim = vs.filter((v) => top - v[1] < 0.16)
    const [x, , z] = mean(rim)
    const radius = (v) => Math.hypot(v[0] - x, v[2] - z)
    assert.ok(rim.length >= 32 && rim.every((v) => radius(v) > 3.8 && radius(v) < 4.6), title)
    const drink = Math.max(...vs.filter((v) => radius(v) < 0.1).map((v) => v[1]))
    assert.ok(top - drink > 0.6 && top - drink < 1.6, title)
    const support = rig.arms.find((a) => a.hand === 7 || a.hand === 14)
    if (support) {
      const foot = Math.min(...vs.map((v) => v[1]))
      const clearance = foot - support.palm[1]
      assert.ok(clearance > 1.2 && clearance < 2, title)
    }
  }
})

test('the wrapped and vase arrangements retain identifiable petal outlines and exposed stems', () => {
  // Count peaks on each flower rim geometrically. A round solid or a
  // painted disc cannot substitute for a scalloped silhouette.
  class Outlines extends Sculpt {
    flowers = 0
    rings(rows, n, sample, paint) {
      if (n >= 24 && rows > 2) {
        const edge = Array.from({ length: n }, (_, i) => sample(0, (i * tau) / n))
        const center = mean(edge)
        const r = edge.map((p) => len(sub(p, center)))
        const peaks = r.filter((d, i) => d > r[(i + 1) % n] && d > r[(i + n - 1) % n])
        if (peaks.length >= 6 && Math.max(...r) > Math.min(...r) * 1.4) this.flowers++
      }
      super.rings(rows, n, sample, paint)
    }
  }
  for (const code of ['I29', 'M39', 'M40', 'M29']) {
    const { recipe, title } = recipes.find(({ recipe }) => recipe.custom.pose?.code === code)
    const rig = poseRig(recipe)
    const sculpt = new Outlines()
    heldBouquet(sculpt, rig)
    assert.ok(sculpt.flowers >= 6, title)
    const ys = points(sculpt.finish()).map((v) => v[1] - rig.anchor[1])
    if (code === 'I29') {
      const ends = Math.min(...ys.filter((h) => h > -9))
      assert.ok(ends > -8.3 && ends < -6.5, title)
    } else if (code === 'M39') {
      assert.ok(Math.min(...ys) > -5.5 && Math.min(...ys) < -3.5, title)
    } else assert.ok(Math.min(...ys) < -8, title)
  }
})

test('a single arm across the chest leaves the pearl neckline visible and the stem ends below the fist', () => {
  const source = recipes.find(({ recipe }) => recipe.custom.outfit?.code === 'N18').recipe
  for (const build of fields.build.keys()) {
    const recipe = { ...source, parts: { ...source.parts, build } }
    const { rig, mesh } = poseScene(recipe)
    const { project, h } = fittedRig(recipe, rig)
    const pearls = []
    for (let i = 0; i < mesh.rgb.length; i++) {
      if (mesh.rgb[i] === 0xfff6e7) pearls.push(project(mesh.xyz.subarray(3 * i, 3 * i + 3))[1])
    }
    assert.ok(pearls.length, 'the test outfit must include its pearl trim')
    const sculpt = new Sculpt()
    heldBouquet(sculpt, rig)
    const vs = points(sculpt.finish())
    const top = Math.min(...vs.map((p) => project(p)[1]))
    const gap = (top - Math.max(...pearls)) / h
    assert.ok(gap > 0.003 && gap < 0.03, 'neckline clearance at build ' + build)
    const grip = rig.arms.find((a) => a.hand === 6)
    const tail = grip.palm[1] - Math.min(...vs.map((p) => p[1]))
    assert.ok(tail > 9.5 && tail < 11, 'exposed stems at build ' + build)
  }
})
