import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fromPreset } from '../src/engine.ts'
import { textileSample } from '../src/textile-sample.ts'

// This surface accepts only freshly rendered pixels. No image, external card,
// portrait or text can be drawn by the cloth sample generator.
function canvasFixture(t) {
  const original = globalThis.document
  t.after(() => {
    if (original === undefined) delete globalThis.document
    else globalThis.document = original
  })
  globalThis.document = {
    createElement(tag) {
      assert.equal(tag, 'canvas')
      return {
        getContext(type) {
          assert.equal(type, '2d')
          return {
            createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
            putImageData: ({ data }, x, y) => {
              assert.deepEqual([x, y], [0, 0])
              this.pixels = Buffer.from(data.buffer)
            },
          }
        },
      }
    },
  }
}

test('an untouched fabric needs no canvas, including when shoes and hosiery change', () => {
  const r = fromPreset(0)
  Object.assign(r.parts, { shoes: 3, hosiery: 6 })
  assert.equal(textileSample(r), undefined)
})

test('five cloth references preserve the dye, include a neutral ground and differ at thread scale', (t) => {
  canvasFixture(t)
  const r = fromPreset(0)
  r.custom.outfit = { swatch: '#205782' }
  const textures = []
  const edges = []
  for (const fabric of [1, 2, 3, 4, 5]) {
    r.parts.fabric = fabric
    const before = structuredClone(r)
    const { width, height, pixels } = textileSample(r)
    assert.deepEqual(r, before)
    assert.equal(pixels.length, width * height * 4)
    assert.ok(width >= 360 && height >= 300)
    assert.ok(!textures.some((other) => other.equals(pixels)))
    textures.push(pixels)
    let blue = 0,
      neutral = 0,
      roughness = 0
    for (let k = 0; k < pixels.length; k += 4) {
      assert.equal(pixels[k + 3], 255)
      const tint = pixels[k + 2] - pixels[k]
      if (tint >= 26) blue++
      if (Math.abs(tint) <= 10) neutral++
      if (k) roughness += Math.abs(pixels[k + 1] - pixels[k - 3])
    }
    assert.ok(blue > (width * height) / 5)
    assert.ok(neutral > (width * height) / 40)
    edges.push(roughness / (width * height))
  }
  const [voile, chiffon, lace, organza, mesh] = edges
  const smooth = Math.max(voile, chiffon, organza)
  assert.ok(lace > smooth && mesh > smooth)
})

test('implicit inserts use chiffon, transparent overlays use mesh and styling cannot change the swatch', (t) => {
  canvasFixture(t)
  const r = fromPreset(0)
  r.parts.panel = 4
  const chiffon = textileSample(r).pixels
  Object.assign(r.parts, { panel: 0, fabric: 2, frame: 3, hair: 5 })
  r.note = 'irrelevant text'
  r.custom.outfit = { swatch: 'bad color', zh: '不使用这段文字' }
  assert.ok(textileSample(r).pixels.equals(chiffon))
  Object.assign(r.parts, { cover: 3, fabric: 0 })
  const mesh = textileSample(r).pixels
  assert.ok(!mesh.equals(chiffon))
  Object.assign(r.parts, { cover: 0, fabric: 5 })
  assert.ok(textileSample(r).pixels.equals(mesh))
  r.custom.outfit.swatch = '#fffefa'
  assert.ok(!textileSample(r).pixels.equals(mesh))
})
