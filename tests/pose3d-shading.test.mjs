import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog } from '../src/library.ts'
import { poseScene } from '../src/pose3d-scene.ts'
import { camera, cameraJoints, projectMesh, raster, depthImage, finish } from '../src/pose3d-render.ts'

function field(distance, gray = () => 180) {
  const w = 97,
    h = 89,
    depth = new Float32Array(w * h),
    pixels = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const p = y * w + x
      const level = gray(x, y)
      depth[p] = distance(x, y)
      pixels.set([level, level, level, depth[p] ? 255 : 0], 4 * p)
    }
  const before = pixels.slice()
  finish({ scale: 4 }, w, h, pixels, depth)
  return { pixels, before, at: (x, y) => pixels[(x + y * w) * 4] }
}

test('contact light cancels on tilted planes and fades across large depth gaps and holes', () => {
  for (const distance of [
    () => 1,
    (x, y) => 1 + x * 0.0004 - y * 0.00015,
    (x) => (x < 48 ? 1.15 : 1),
    (x) => (x < 48 ? 0 : 1),
  ]) {
    const { pixels, before } = field(distance)
    assert.deepEqual(pixels, before)
  }
  const { at } = field((x) => (x < 48 ? 1.014 : 1))
  assert.equal(at(46, 44), 180, 'the occluder stays lit')
  assert.ok(at(50, 44) <= 162, 'the receiver darkens at the contact')
  assert.ok(at(50, 44) > 127, 'local shadow remains bounded')
  assert.ok(at(60, 44) > at(50, 44), 'shadow softens with distance')
  assert.equal(at(82, 44), 180, 'distant flat areas keep their swatches')
})

test('diagonal anti-aliasing preserves fine straight trim and does not blend background', () => {
  const gray = (x, y) => (x < y ? 50 : 230)
  const { at } = field(() => 1, gray)
  assert.ok(at(43, 44) > 50 && at(43, 44) < 125)
  assert.ok(at(44, 44) < 230 && at(44, 44) > 155)
  assert.equal(at(45, 44), 230)
  assert.equal(at(42, 44), 50)
  for (const { pixels, before } of [
    field(
      () => 1,
      (x) => (x === 38 ? 255 : 45),
    ),
    field((x, y) => (x < y ? 0 : 1), gray),
    field(
      () => 1,
      (x, y) => (x === y ? 0 : 230),
    ),
  ])
    assert.deepEqual(pixels, before)
})

test('still lighting is deterministic and keeps raw depth, matte, joints and material IDs intact', () => {
  const { recipe } = catalog().recipeBook.find(
    ({ recipe: r }) => r.custom.outfit?.code === 'N13' && r.accents?.furniture === 'XF013',
  )
  const { mesh, rig } = poseScene(recipe)
  const w = 272,
    h = 333,
    view = camera(-16, 5)
  const projection = projectMesh(mesh, rig, view, w, h)
  const depth = new Float32Array(w * h),
    pixels = new Uint8ClampedArray(w * h * 4)
  raster(mesh, projection, w, h, pixels, depth)
  const first = pixels.slice(),
    other = pixels.slice(),
    raw = depth.slice(),
    tones = mesh.rgb.slice()
  const joints = cameraJoints(mesh, rig, view, w, h)
  const before = new Uint8ClampedArray(pixels.length),
    after = before.slice()
  depthImage(depth, projection.screen, before)
  finish(projection, w, h, first, depth)
  finish(projection, w, h, other, depth)
  depthImage(depth, projection.screen, after)
  assert.deepEqual(first, other)
  assert.deepEqual(raw, depth)
  assert.deepEqual(before, after)
  assert.deepEqual(tones, mesh.rgb)
  assert.deepEqual(joints, cameraJoints(mesh, rig, view, w, h))
  let changed = 0
  for (let i = 0; i < pixels.length; i++) {
    if (i % 4 === 3 || !depth[i >> 2]) assert.equal(first[i], pixels[i])
    else if (i % 4 === 0 && Math.abs(pixels[i] - first[i]) > 5) changed++
  }
  assert.ok(changed > 500)
})

import { cameraGuide, surface } from '../src/shot-guide.ts'
test('stationary finish changes lighting without moving any exported joint or depth sample', () => {
  const g = cameraGuide(catalog().recipeBook[0].recipe, 420)
  const doc = structuredClone(g.doc)
  const raw = surface(g, true, true),
    final = surface(g, true, false)
  assert.deepEqual(raw.depth, final.depth)
  assert.notDeepEqual(raw.pixels, final.pixels)
  assert.deepEqual(g.doc, doc)
  assert.deepEqual(surface(g, true).pixels, final.pixels)
})
