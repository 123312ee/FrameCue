import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog } from '../src/library.ts'
import { fromPreset, change } from '../src/engine.ts'
import { selectEntry } from '../src/packs.ts'
import { wardrobe } from '../src/pose3d-clothes.ts'
import { shoes } from '../src/pose3d-clothes-shoes.ts'
import { skirt } from '../src/pose3d-clothes-skirt.ts'
import { weaveTypes as weave, satinLight } from '../src/pose3d-clothes-texture.ts'
import { poseScene } from '../src/pose3d-scene.ts'
import { Sculpt } from '../src/pose3d-mesh.ts'
import { axes, sub, dot } from '../src/pose3d-rig.ts'
import { camera, projectMesh, raster } from '../src/pose3d-render.ts'

const { entries, recipeBook } = catalog()
const seated = recipeBook.find(
  ({ recipe: r }) => r.custom.outfit?.code === 'N13' && r.accents?.furniture === 'XF013',
).recipe
const wear = (code, r = fromPreset(5)) =>
  selectEntry(
    r,
    entries.find((e) => e.kind === 'outfit' && e.data.code === code),
  )
const look = (r) => wardrobe(r, 0xf4c4ae)

test('the narrow heel, square toe and instep strap follow both planted and lifted feet', () => {
  for (const r of [fromPreset(5), seated]) {
    const { rig } = poseScene(r)
    for (const leg of rig.legs)
      for (const id of [2, 5]) {
        const m = new Sculpt(),
          before = structuredClone(leg)
        const recipe = change(r, { shoes: id, hosiery: 0 })
        shoes(m, leg, look(recipe), recipe.parts, rig.fit.girth)
        const { xyz, fabric } = m.finish()
        assert.deepEqual(leg, before)
        let heel = 0,
          tip = 0,
          width = 0,
          instep = false
        for (let i = 0; i < xyz.length; i += 3) {
          const v = sub(xyz.subarray(i, i + 3), leg.ankle)
          const [x, y, z] = leg.shoe.map((axis) => dot(v, axis))
          if (z < 0 && y < -6.3) heel = Math.max(heel, Math.abs(x))
          if (z > (id === 5 ? 17.36 : 16.68)) tip = Math.max(tip, Math.abs(x))
          if (z > 11) {
            width = Math.max(width, Math.abs(x))
            assert.ok(y < -2, 'low toe box')
          }
          if (z > 3 && z < 6 && y > 0 && fabric[i] >> 8 === weave.patent) instep = true
          assert.ok(y >= -6.91)
        }
        assert.ok(width > 3.9 && width < 4.4)
        assert.equal(instep, id === 2)
        assert.ok(id === 5 ? heel > 0.5 && heel < 1 : heel > 2.6 && heel < 3.1)
        assert.ok(id === 5 ? tip > 2.25 : tip < 2)
      }
  }
})

test('heavy satin has a directional, pigment-tinted sheen distinct from hosiery and leather', () => {
  for (const code of ['WC053', 'N01', 'WC208']) {
    const c = look(change(wear(code), { hosiery: 4 }))
    assert.equal(c.upperTexture, weave.silk)
    assert.equal(c.skirtTexture, weave.silk)
    assert.equal(c.legTexture, weave.sheen)
  }
  assert.equal(look(wear('V01')).upperTexture, weave.sheen)
  const light = (type, yaw) => {
    const rgb = new Float32Array([128, 28, 49])
    satinLight(
      new Float32Array([type << 8, 0, 0]),
      new Float32Array([-0.51, 0.19, 0.84]),
      rgb,
      axes(yaw),
    )
    return rgb
  }
  const red = light(weave.silk, 0)
  assert.ok(red[0] > light(weave.silk, 130)[0] + 35)
  assert.ok(red[0] > red[2] && red[2] > red[1])
  assert.notDeepEqual(red, light(weave.patent, 0))
  assert.deepEqual(Array.from(light(weave.check, 0)), [128, 28, 49])
})

test('a seated long hem clears the raised instep without lifting the whole skirt', () => {
  const r = change(wear('N01', seated), { shoes: 5 })
  const { rig } = poseScene(r)
  const [low, high] = [...rig.legs].sort((a, b) => a.ankle[1] - b.ankle[1])
  const m = new Sculpt()
  skirt(m, rig, look(r))
  const { xyz } = m.finish()
  const near = []
  for (let i = 0; i < xyz.length; i += 3) {
    if (xyz[i + 2] < high.ankle[2] + 3) continue
    if (Math.abs(xyz[i] - high.ankle[0]) < 7) near.push(xyz[i + 1])
  }
  assert.ok(near.length)
  assert.ok(Math.min(...near) > high.ankle[1] - 1.8)
  assert.ok(xyz.some((y, i) => i % 3 === 1 && y < low.ankle[1] + 10))
})

test('satin folds leave no holes in the body panel at small and large viewing scales', () => {
  for (const code of ['WC053', 'N01']) {
    const recipe = wear(code),
      { rig, mesh } = poseScene(recipe)
    const model = new Sculpt()
    skirt(model, rig, look(recipe))
    const cloth = model.finish()
    for (const [w, yaw] of [
      [152, 0],
      [304, -55],
      [648, 118],
    ]) {
      const h = Math.round((w * 4) / 3),
        v = camera(yaw, 4)
      const view = projectMesh(mesh, rig, v, w, h)
      const screen = cloth.xyz.slice()
      for (let i = 0; i < screen.length; i += 3) screen.set(view.project(screen.subarray(i, i + 3)), i)
      const pixels = new Uint8ClampedArray(w * h * 4),
        depth = new Float32Array(w * h)
      raster(cloth, { ...view, screen }, w, h, pixels, depth)
      const [x, y] = view.project(rig.root).map(Math.round)
      for (let j = y; j < y + 0.14 * h; j++)
        for (let i = x - 0.02 * w; i < x + 0.02 * w; i++) {
          const p = Math.round(i) + w * j
          assert.ok(depth[p] > 0 && pixels[p * 4 + 3] === 255)
        }
    }
  }
})
