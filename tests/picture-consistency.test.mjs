import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog } from '../src/library.ts'
import { selectEntry } from '../src/packs.ts'
import { change, fromPreset, prompt } from '../src/engine.ts'
import { cameraGuide, surface } from '../src/shot-guide.ts'
import { raster } from '../src/pose3d-render.ts'
import { wardrobe } from '../src/pose3d-clothes.ts'
import { clothFlats } from '../src/wardrobe.ts'
const { entries, recipeBook } = catalog()

test('inherited cloth shoes follow traditional outfits, framing and manual shoe selection', () => {
  const robes = entries.filter((e) => e.kind === 'outfit' && e.group === '历代汉服')
  assert.equal(robes.length, 18)
  for (const entry of robes) {
    const r = change(selectEntry(fromPreset(0), entry), { frame: 1, shoes: 0 })
    assert.equal(wardrobe(r, 0).clothFlats, true)
    assert.match(prompt(r).positive, /玄色圆头布履/)
    assert.match(prompt(r, 'en').positive, /black cloth flats/)
    assert.match(prompt(r, 'sd').positive, /black cloth flats/)
    assert.doesNotMatch(prompt(change(r, { frame: 0 })).positive, /玄色圆头布履/)
    const explicit = change(r, { shoes: 2 })
    assert.equal(wardrobe(explicit, 0).clothFlats, false)
    assert.doesNotMatch(prompt(explicit).positive, /玄色圆头布履/)
    assert.match(prompt(explicit).positive, /玛丽珍/)
    const other = structuredClone(r)
    other.custom.outfit.zh = '其他品牌的黑色连衣裙'
    assert.equal(clothFlats(other), false)
  }
})

test('portrait supersampling follows the subpixel projection and preserves native depth and alpha', () => {
  for (const number of [425, 413, 175]) {
    const g = cameraGuide(recipeBook[number - 1].recipe, 426)
    const { w, h, mesh, projection: pr } = g
    const [cx, cy, z] = pr.project(g.rig.head)
    const radius = Math.ceil(13 * pr.scale * z)
    assert.ok(radius < 85)
    const screen = pr.screen.slice()
    for (let i = 0; i < screen.length; i++) if (i % 3 !== 2) screen[i] = 3 * screen[i] + 1
    const raw = new Uint8ClampedArray(w * h * 4)
    const z0 = new Float32Array(w * h)
    raster(mesh, pr, w, h, raw, z0, g.rig.head)
    const large = new Uint8ClampedArray(9 * w * h * 4)
    raster(mesh, { ...pr, screen }, 3 * w, 3 * h, large, new Float32Array(w * h * 9))
    const base = surface(g)
    const detail = surface(g, true)
    assert.deepEqual(z0, detail.depth)
    assert.deepEqual(base.depth, detail.depth)
    let changed = 0,
      checked = 0,
      error = 0
    for (let i = 0; i < w * h; i++) {
      const x = i % w,
        y = Math.floor(i / w)
      const k = i * 4
      const inside = Math.max(Math.abs(x - cx), Math.abs(y - cy)) < radius - 1
      assert.equal(detail.pixels[k + 3], base.pixels[k + 3])
      if (!inside || !z0[i]) continue
      for (let c = 0; c < 3; c++) {
        let sum = 0,
          n = 0
        for (let dy = 0; dy < 3; dy++)
          for (let dx = 0; dx < 3; dx++) {
            const q = ((y * 3 + dy) * w * 3 + x * 3 + dx) * 4
            if (large[q + 3]) {
              sum += large[q + c]
              n++
            }
          }
        if (!n) continue
        if (base.pixels[k + c] !== detail.pixels[k + c]) changed++
        error += Math.abs(Math.round(sum / n) - raw[k + c])
        checked++
      }
    }
    assert.ok(checked > 300 && changed > checked * 0.04)
    assert.ok(error / checked < 0.25, 'subpixel location drift for ' + number)
  }
})
