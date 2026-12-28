import test from 'node:test'
import assert from 'node:assert/strict'
import { accents } from '../src/accents.ts'
import { fromPreset } from '../src/engine.ts'
import { catalog } from '../src/library.ts'
import { selectEntry } from '../src/packs.ts'
import { headpiece, headwear } from '../src/pose3d-headwear.ts'
import { Sculpt } from '../src/pose3d-mesh.ts'
import { neck, portrait } from '../src/pose3d-portrait.ts'
import { dot, poseRig, sub } from '../src/pose3d-rig.ts'

const { entries } = catalog()
const choose = (kind, code, recipe = fromPreset(0)) =>
  selectEntry(
    recipe,
    entries.find((e) => e.kind === kind && e.data.code === code),
  )

function makeHead(recipe) {
  const rig = poseRig(recipe)
  const m = new Sculpt()
  neck(m, rig)
  portrait(m, rig, recipe)
  return m.finish()
}

function checkMesh(mesh, label) {
  assert.ok(mesh.index.length > 0 && mesh.index.length % 3 === 0, label)
  assert.equal(mesh.rgb.length * 3, mesh.xyz.length, label)
  assert.equal(mesh.xyz.length, mesh.normal.length, label)
  assert.ok(mesh.xyz.every(Number.isFinite) && mesh.normal.every(Number.isFinite), label)
  assert.ok(
    mesh.index.every((i) => i < mesh.rgb.length),
    label,
  )
}

function localPoints(recipe, material) {
  const { head, face } = poseRig(recipe)
  const { xyz, rgb } = makeHead(recipe)
  const points = []
  for (let i = 0; i < rgb.length; i++) {
    if (rgb[i] >>> 24 !== material) continue
    const v = sub(xyz.subarray(i * 3, i * 3 + 3), head)
    points.push(face.map((axis) => dot(axis, v)))
  }
  return points
}

test('the 18 face and 18 hair choices each change geometry, including variations in the same family', () => {
  for (const [kind, pattern] of [
    ['face', /^(BF[0-5]|A0[1-9]|A1[0-2])$/],
    ['hair', /^(BH[0-5]|H0[1-9]|H1[0-2])$/],
  ]) {
    const shapes = new Map()
    for (const entry of entries.filter((e) => e.kind === kind && pattern.test(e.data.code))) {
      const recipe = selectEntry(fromPreset(0), entry)
      const before = structuredClone(recipe)
      const mesh = makeHead(recipe)
      assert.deepEqual(recipe, before)
      const code = entry.data.code
      checkMesh(mesh, code)
      const positions = Buffer.from(mesh.xyz.buffer)
      for (const [id, previous] of shapes)
        assert.ok(!positions.equals(previous), code + ' shares the geometry of ' + id)
      shapes.set(code, positions)
    }
    assert.equal(shapes.size, 18)
  }
})

test('the bridge, lips and chin have real depth in profile even on a tilted head', () => {
  for (const id of ['A04', 'A08', 'A11', 'BF4']) {
    const recipe = choose('face', id, choose('pose', 'M24'))
    const skin = localPoints(recipe, 1)
    const makeup = localPoints(recipe, 2)
    const front = (points) => points.reduce((a, b) => (a[2] > b[2] ? a : b))
    const nose = front(skin)
    const lips = front(makeup.filter((p) => p[1] < -4))
    const chin = front(skin.filter((p) => p[1] < -7))
    assert.ok(Math.abs(nose[0]) < 0.5 && nose[1] < -2 && nose[1] > -3.5, id)
    assert.ok(nose[2] > lips[2] + 1 && lips[2] > chin[2] + 0.5, id)
  }
})

test('closed-eye poses omit the whites and catchlights until the head is manually changed', () => {
  const recipe = choose('pose', 'M24')
  const whiteInk = () =>
    makeHead(recipe).rgb.some(
      (c) => c >>> 24 === 2 && ((c >> 16) & 255) > 230 && ((c >> 8) & 255) > 230 && (c & 255) > 218,
    )
  assert.equal(whiteInk(), false)
  recipe.custom.pose.headEdited = true
  assert.equal(whiteInk(), true)
})

test('a laugh opens the mouth and concentration lowers the inner brows', () => {
  const recipe = choose('face', 'A01')
  const expression = (mood) => {
    recipe.parts.mood = mood
    const ink = localPoints(recipe, 2)
    const mouth = ink.filter((p) => p[1] < -4).map((p) => p[1])
    const inner = ink.filter(([x, y]) => Math.abs(x) < 2 && y > 1.35).map((p) => p[1])
    return {
      lips: Math.max(...mouth) - Math.min(...mouth),
      brow: Math.max(...inner),
    }
  }
  const [smile, calm, laugh, focused, cool] = [0, 1, 2, 3, 4].map(expression)
  assert.ok(laugh.lips > smile.lips + 0.5)
  assert.ok(calm.brow > cool.brow && cool.brow > focused.brow)
})

test('only catalog headwear produces a headpiece and a fedora tucks a high bun under its crown', () => {
  const recipe = choose('hair', 'BH4')
  const rig = poseRig(recipe)
  const hats = accents.filter((e) => /^XC4\d\d$/.test(e.code) && Number(e.code.slice(2)) <= 443)
  assert.equal(hats.length, 25)
  for (const { code } of hats) {
    const id = headpiece({ ...recipe, accents: { accessory: code } })
    assert.equal(id, Number(code.slice(2)))
    const m = new Sculpt()
    headwear(m, rig, id)
    checkMesh(m.finish(), code)
  }
  for (const code of ['XC409', 'XC445', 'XC600', 'http://invalid/', 'constructor'])
    assert.equal(headpiece({ ...recipe, accents: { accessory: code } }), 0)
  const crownHeight = (r) => Math.max(...localPoints(r, 3).map((p) => p[1]))
  const withHat = { ...recipe, accents: { accessory: 'XC406' } }
  assert.ok(crownHeight(recipe) > 16)
  assert.ok(crownHeight(withHat) < 14)
})
