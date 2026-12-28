import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog } from '../src/library.ts'
import { fromPreset, change } from '../src/engine.ts'
import { selectEntry } from '../src/packs.ts'
import { wardrobe } from '../src/pose3d-clothes.ts'
import { skin } from '../src/pose3d-portrait.ts'
import { clothTile, weaveTypes, satinLight } from '../src/pose3d-clothes-texture.ts'
import { poseScene } from '../src/pose3d-scene.ts'
import { mix, dot, sub, axes } from '../src/pose3d-rig.ts'
import { camera, projectMesh, raster } from '../src/pose3d-render.ts'

const { recipeBook, entries } = catalog()
const outfits = entries.filter((e) => e.kind === 'outfit')
const outfit = (code, r = fromPreset(0)) =>
  selectEntry(
    r,
    outfits.find((x) => x.data.code === code),
  )
const seated = recipeBook.find(
  ({ recipe: r }) => r.custom.outfit?.code === 'N13' && r.accents?.furniture === 'XF013',
)?.recipe
const labels = (mesh) => {
  const set = new Set()
  if (mesh.fabric)
    for (let i = 0; i < mesh.fabric.length; i += 3) if (mesh.fabric[i]) set.add(mesh.fabric[i] >> 8)
  return set
}

test('outfit cards yield finite, bounded cuts and independent body, sleeve and skirt materials', () => {
  for (const entry of outfits) {
    const c = wardrobe(selectEntry(fromPreset(0), entry), skin)
    for (const n of [c.top, c.lower, c.leather, c.trim, c.stocking])
      assert.ok(Number.isInteger(n) && n >= 0 && n <= 0xffffff, entry.data.code)
    for (const id of [c.upperTexture, c.sleeveTexture, c.skirtTexture])
      assert.ok(Object.values(weaveTypes).includes(id), entry.data.code)
    assert.ok(c.hem > 0 && c.hem <= 2, entry.data.code)
    assert.notEqual(c.skirted && c.pants, true, entry.data.code)
  }
  const n = wardrobe(outfit('N13'), skin)
  assert.ok(n.straps && n.off && n.puff && n.full && n.pleats && n.stripes)
  assert.equal(n.upperTexture, weaveTypes.check)
  const q = wardrobe(outfit('WC053'), skin)
  assert.ok(q.qipao && q.stand && q.fitted && q.hem > 1)
  const v = wardrobe(outfit('T01'), skin)
  assert.ok(v.deep && v.vneck && v.sleeve === 'bare')
  const suit = wardrobe(outfit('W09'), skin)
  assert.ok(suit.lapel && suit.coat && suit.pants)
})

test('mipmapped cloth changes color while preserving the exact depth and opaque silhouette', () => {
  assert.ok(seated)
  const { mesh, rig } = poseScene(seated)
  assert.ok(labels(mesh).has(weaveTypes.check))
  assert.ok(labels(mesh).has(weaveTypes.lace))
  assert.ok(mesh.bodyEnd < mesh.rgb.length)
  for (const id of Object.values(weaveTypes)) {
    for (const level of [0, 3, 6]) {
      const tile = clothTile(id, level)
      assert.equal(tile.length, 4 * (64 >> level) ** 2)
      assert.ok(tile.every(Number.isFinite))
    }
  }
  for (const yaw of [0, 72, -133]) {
    const w = 280,
      h = 338,
      view = projectMesh(mesh, rig, camera(yaw, 7), w, h)
    function draw(input) {
      const rgba = new Uint8ClampedArray(w * h * 4),
        z = new Float32Array(w * h)
      raster(input, view, w, h, rgba, z)
      return { rgba, z }
    }
    const cloth = draw(mesh),
      plain = draw({ ...mesh, fabric: undefined })
    assert.deepEqual(cloth.z, plain.z)
    let changed = 0
    for (let i = 0; i < cloth.z.length; i++) {
      const k = i * 4
      if (Math.abs(cloth.rgba[k] - plain.rgba[k]) > 10) changed++
      assert.equal(cloth.rgba[k + 3], cloth.z[i] > 0 ? 255 : 0)
    }
    assert.ok(changed > 350)
  }
})

test('a long seated hem wraps the raised shin at the knee crossing in front and side views', () => {
  const { mesh, rig } = poseScene(outfit('WC053', seated))
  const leg = rig.legs.reduce((a, b) => (a.knee[1] > b.knee[1] ? a : b))
  const w = 300,
    h = 370
  for (const yaw of [-67, 0, 39]) {
    const view = projectMesh(mesh, rig, camera(yaw, 4), w, h)
    const pixels = new Uint8ClampedArray(w * h * 4),
      depth = new Float32Array(w * h)
    raster(mesh, view, w, h, pixels, depth)
    for (const f of [0.21, 0.32, 0.43]) {
      const [x, y] = view.project(mix(leg.knee, leg.ankle, f))
      const k = 4 * (Math.round(y) * w + Math.round(x))
      assert.ok(pixels[k] > pixels[k + 1] * 1.75, 'wine red fabric must cover the upper shin')
    }
  }
})

test('panel, sock and shoe choices keep all geometry finite, textured panels retain the original checks', () => {
  for (const panel of [1, 2, 3, 4, 5]) {
    const r = change(seated, { fabric: 5, panel })
    const { mesh } = poseScene(r)
    assert.ok(labels(mesh).has(weaveTypes.mesh))
    assert.ok(labels(mesh).has(weaveTypes.check))
  }
  for (const shoes of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) {
    const r = change(seated, { shoes, hosiery: shoes % 12 })
    const { mesh } = poseScene(r)
    assert.ok(mesh.xyz.every(Number.isFinite) && mesh.normal.every(Number.isFinite))
    assert.ok(mesh.fabric?.every(Number.isFinite))
    assert.ok(mesh.index.every((i) => i < mesh.rgb.length))
  }
})

test('fitted satin sleeves slope down from the shoulder instead of forming puff caps', () => {
  for (const build of [0, 3, 5, 7]) {
    const r = change(outfit('WC053', fromPreset(5)), { build })
    const c = wardrobe(r, skin)
    const { mesh, rig } = poseScene(r)
    assert.equal(c.upperTexture, weaveTypes.silk)
    assert.equal(c.skirtTexture, weaveTypes.silk)
    let top = -Infinity
    for (let i = 0; i < mesh.bodyEnd; i++) {
      if (mesh.rgb[i] !== c.top) continue
      const p = sub(mesh.xyz.slice(i * 3, i * 3 + 3), rig.root)
      if (Math.abs(dot(p, rig.body[0])) < rig.fit.shoulders) continue
      top = Math.max(top, dot(p, rig.body[1]))
    }
    const socket = dot(sub(rig.arms[0].shoulder, rig.root), rig.body[1])
    assert.ok(top >= socket && top < socket + 2.5)
  }
})

test('a satin highlight follows the camera and never alters untextured skin', () => {
  const normal = new Float32Array([-0.55, 0.189, 0.809, -0.55, 0.189, 0.809])
  const uv = new Float32Array([weaveTypes.silk << 8, 0, 0, 0, 0, 0])
  const a = new Float32Array(6),
    b = new Float32Array(6)
  satinLight(uv, normal, a, axes(0))
  satinLight(uv, normal, b, axes(180))
  assert.ok(a[0] > b[0] + 20)
  assert.ok(a.subarray(3).every((x) => x === 0))
})
