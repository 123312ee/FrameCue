import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog } from '../src/library.ts'
import { cameraGuide, surface } from '../src/shot-guide.ts'
import { raster, finish, depthImage, smoothContours } from '../src/pose3d-render.ts'

test('fractional coverage crosses word and tile boundaries without internal seams or black halos', () => {
  const w = 69,
    h = 27
  const screen = new Float32Array([31.25, 7.25, 1, 64.25, 7.25, 1, 31.25, 16.25, 1, 64.25, 16.25, 1])
  for (const indices of [
    [0, 1, 2, 1, 3, 2],
    [2, 1, 0, 2, 3, 1],
  ]) {
    const mesh = { index: new Uint32Array(indices), bodyEnd: 4 }
    const pixels = new Uint8ClampedArray(w * h * 4),
      depth = new Float32Array(w * h)
    const at = (x, y) => Array.from(pixels.subarray((y * w + x) * 4, (y * w + x + 1) * 4))
    for (let y = 8; y <= 16; y++)
      for (let x = 32; x <= 64; x++) {
        depth[y * w + x] = 1
        pixels.set([86, 41, 59, 255], 4 * (y * w + x))
      }
    const raw = depth.slice()
    smoothContours(mesh, { screen, underFloor: false }, w, h, pixels, depth)
    assert.deepEqual(raw, depth)
    assert.deepEqual(at(30, 10), [0, 0, 0, 0])
    assert.deepEqual(at(31, 10), [86, 41, 59, 64])
    assert.deepEqual(at(64, 10), [86, 41, 59, 191])
    assert.deepEqual(at(44, 7), [86, 41, 59, 64])
    assert.deepEqual(at(44, 16), [86, 41, 59, 191])
    for (let y = 8; y < 16; y++)
      for (let x = 32; x < 64; x++) assert.deepEqual(at(x, y), [86, 41, 59, 255])
  }
})

test('static guide contours approximate dense coverage while preserving eyes, weave, depth and mask', () => {
  const { recipeBook } = catalog()
  for (const code of ['N13', 'N01']) {
    const { recipe } = recipeBook.find(({ recipe: r }) => r.custom.outfit?.code === code)
    const g = cameraGuide(recipe, 337)
    const { projection: pr, mesh, w, h } = g
    const raw = new Uint8ClampedArray(w * h * 4),
      z = new Float32Array(w * h)
    raster(mesh, pr, w, h, raw, z)
    finish(pr, w, h, raw, z)
    const { pixels, depth } = surface(g)
    assert.deepEqual(z, depth)
    const before = new Uint8ClampedArray(raw.length),
      after = before.slice()
    depthImage(z, pr.screen, before)
    depthImage(depth, pr.screen, after)
    assert.deepEqual(before, after)

    // Independent reference: rasterize a 4 × 4 pixel grid over the same
    // projected mesh. The native CPU raster samples at integer centers.
    const screen = pr.screen.slice()
    for (let i = 0; i < screen.length; i++) if (i % 3 !== 2) screen[i] = 4 * screen[i] + 1.5
    const high = new Uint8ClampedArray(16 * raw.length)
    raster(mesh, { ...pr, screen }, 4 * w, 4 * h, high, new Float32Array(16 * w * h))
    let oldError = 0,
      error = 0
    for (let p = 0; p < depth.length; p++) {
      const k = p * 4,
        x = p % w,
        y = Math.floor(p / w)
      assert.equal(pixels[k + 3] >= 128, z[p] > 0)
      if (z[p]) {
        assert.equal(pixels[k], raw[k])
        assert.equal(pixels[k + 1], raw[k + 1])
        assert.equal(pixels[k + 2], raw[k + 2])
        if (z[p - w] && z[p + w] && z[p - 1] && z[p + 1]) assert.equal(pixels[k + 3], 255)
      }
      let alpha = 0
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 4; i++) alpha += high[((4 * y + j) * 4 * w + 4 * x + i) * 4 + 3] / 16
      oldError += Math.abs(raw[k + 3] - alpha)
      error += Math.abs(pixels[k + 3] - alpha)
    }
    assert.ok(error < oldError * 0.58, 'coverage error must drop by at least 42%')
  }
})
