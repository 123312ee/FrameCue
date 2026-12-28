import { test } from 'node:test'
import assert from 'node:assert/strict'
import { accents } from '../src/accents.ts'
import { catalog } from '../src/library.ts'
import { cameraDistance, initialOrbit, poseRig, fittedRig } from '../src/pose3d-rig.ts'
import { Sculpt } from '../src/pose3d-mesh.ts'
import { camera, projectMesh, raster, depthImage } from '../src/pose3d-render.ts'
import { poseScene } from '../src/pose3d-scene.ts'
import { stillContacts, stillLife } from '../src/pose3d-still.ts'
import { cameraGuide } from '../src/shot-guide.ts'

const pack = catalog()
const recipe = (n) => structuredClone(pack.recipeBook[n - 1].recipe)
const stills = accents.filter((a) => a.kind === 'prop')
const standalone = (rig, r) => {
  const model = new Sculpt()
  stillLife(model, rig, r)
  return model.finish()
}
test('each still card has a distinct finite mesh in centimetres, grounded or hung by a chain', () => {
  const r = recipe(7)
  const rig = poseRig(r),
    before = structuredClone(rig)
  const forms = new Set()
  assert.ok(stills.length >= 32)
  for (const { code } of stills) {
    r.accents = { prop: code }
    const { xyz, normal, rgb, index } = standalone(rig, r)
    assert.equal(xyz.length, normal.length, code)
    assert.equal(xyz.length, rgb.length * 3, code)
    assert.ok(index.length > 0 && index.length % 3 === 0, code)
    assert.ok(
      index.every((i) => i < rgb.length),
      code,
    )
    assert.ok(normal.every(Number.isFinite), code)
    const lens = fittedRig(r, rig)
    let floor = Infinity,
      top = -Infinity,
      extent = 0,
      inside = 0
    const bases = []
    for (let i = 0; i < xyz.length; i += 3) {
      const x = xyz[i],
        y = xyz[i + 1],
        z = xyz[i + 2]
      const [u, v] = lens.project([x, y, z])
      if (u > 0 && u < lens.w && v > 0 && v < lens.h) inside++
      floor = Math.min(floor, y)
      top = Math.max(top, y)
      extent = Math.max(extent, Math.hypot(x - rig.root[0], y - rig.root[1], z - rig.root[2]))
      if (y < 1.9) bases.push([x, z])
    }
    assert.ok(extent < cameraDistance - 15, code)
    assert.ok(inside > rgb.length * 0.25, code)
    forms.add([top, rgb.length, new Set(rgb).size].join('/'))
    const contacts = stillContacts(rig)
    if (code === 'XT016') {
      assert.ok(floor > 60 && top > rig.head[1], code)
      assert.equal(contacts.length, 0)
      continue
    }
    assert.ok(Math.abs(floor) < 0.04, code + ' floor ' + floor)
    assert.ok(contacts.length > 0, code)
    for (const {
      point: [x, y, z],
      a,
      b,
      alpha,
    } of contacts) {
      assert.ok(y === 0 && a > 0 && b > 0 && alpha > 0 && alpha < 1, code)
      assert.ok(
        bases.some(([u, v]) => Math.hypot((x - u) / a, (z - v) / b) < 1),
        code,
      )
    }
  }
  assert.equal(forms.size, stills.length)
  assert.deepEqual(rig, before)
})

test('portrait crops and unrelated or malformed references add no prop or stale shadow', () => {
  const r = recipe(413),
    rig = poseRig(r)
  assert.ok(standalone(rig, r).index.length > 0)
  r.parts.frame = 3
  for (const item of stills) {
    r.accents = { prop: item.code }
    assert.equal(standalone(rig, r).index.length, 0, item.code)
    assert.deepEqual(stillContacts(rig), [])
  }
  r.parts.frame = 1
  for (const prop of [undefined, 'XT010', 'XT004-extra', 'XF013', 'XC406', 'constructor']) {
    r.accents = { prop }
    assert.equal(standalone(rig, r).index.length, 0)
    assert.deepEqual(stillContacts(rig), [])
  }
})

function pair(r) {
  const original = structuredClone(r)
  const withObject = poseScene(r)
  assert.deepEqual(r, original)
  delete original.accents.prop
  return { withObject, base: poseScene(original) }
}

test('adding a still preserves the held object, chair, actor extent and fitted camera at every angle', () => {
  const r = recipe(179)
  assert.ok(r.parts.prop)
  const {
    withObject: { mesh, rig },
    base,
  } = pair(r)
  assert.deepEqual(rig, base.rig)
  assert.equal(mesh.bodyEnd, base.mesh.bodyEnd)
  assert.ok(mesh.bodyEnd < base.mesh.rgb.length)
  assert.ok(mesh.rgb.length > base.mesh.rgb.length)
  for (const field of ['xyz', 'normal', 'rgb', 'index']) {
    assert.ok(
      base.mesh[field].every((x, i) => x === mesh[field][i]),
      field,
    )
  }
  for (const angle of [-160, -38, 0, 74, 158]) {
    const settings = camera(angle, 5)
    const after = projectMesh(mesh, rig, settings, 300, 400)
    const before = projectMesh(base.mesh, rig, settings, 300, 400)
    assert.equal(after.scale, before.scale)
    assert.ok(
      before.screen.every((x, i) => x === after.screen[i]),
      String(angle),
    )
  }
})

const w = 225,
  h = 300
function measure(mesh, base, view) {
  const buffer = new Uint8ClampedArray(w * h * 4)
  function paint(index) {
    const z = new Float32Array(w * h)
    raster({ ...mesh, index }, view, w, h, buffer, z)
    return z
  }
  const actor = paint(base.index.filter((i) => i < mesh.bodyEnd))
  const empty = paint(base.index)
  const full = paint(mesh.index)
  assert.ok(depthImage(full, view.screen, buffer))
  let count = 0,
    over = 0,
    left = w,
    right = 0
  for (let i = 0; i < full.length; i++) {
    if (full[i] <= empty[i] + 0.00001) continue
    count++
    if (actor[i] > 0) over++
    left = Math.min(left, i % w)
    right = Math.max(right, i % w)
    assert.ok(buffer[4 * i] >= 32)
  }
  return { count, over, left: left / w, right: right / w }
}

test('the cello and bicycle stay visible to the side in 3D, the production crop and depth pass', () => {
  for (const [id, margin] of [
    [413, 0.69],
    [440, 0.4],
  ]) {
    const r = recipe(id)
    const {
      withObject: { mesh, rig },
      base,
    } = pair(r)
    const { yaw, pitch } = initialOrbit(rig, r.parts.angle)
    const lens = id === 413 ? camera(-38, 5) : camera(yaw, pitch)
    const stage = cameraGuide(r, h, pack)
    assert.deepEqual([stage.w, stage.h], [w, h])
    const views = [projectMesh(mesh, rig, lens, w, h), stage.projection]
    for (const view of views) {
      const { count, over, left, right } = measure(mesh, base.mesh, view)
      assert.ok(count > 1200 && count < w * h * 0.14, id)
      assert.equal(over, 0, String(id))
      assert.ok(left > margin && right > 0.88 && right < 0.997, id)
    }
  }
})

test('low props are seen beside the mat and sofa with no overlap on the posed limbs', () => {
  for (const id of [235, 448]) {
    const r = recipe(id)
    const {
      withObject: { mesh },
      base,
    } = pair(r)
    const guide = cameraGuide(r, h, pack)
    const { count, over } = measure(mesh, base.mesh, guide.projection)
    assert.ok(count > 300, String(id))
    assert.equal(over, 0, String(id))
  }
})
