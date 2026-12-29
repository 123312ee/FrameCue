import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readManifest, selectLook } from '../src/packs.ts'
import { fromPreset, readCustom } from '../src/engine.ts'
import { studioJoints } from '../src/drawing.ts'
import { poseScene } from '../src/pose3d-scene.ts'

const data = JSON.parse(readFileSync(new URL('../art/studio.json', import.meta.url)))
const cards = data.entries.filter((c) => c.kind === 'outfit' && /^[VWL]\d\d$/.test(c.code))
function recipe(code, patch = {}) {
  const r = fromPreset(0)
  r.custom.outfit = readCustom(cards.find((c) => c.code === code))
  Object.assign(
    r.parts,
    { frame: 1, torso: 0, left: 0, right: 0, build: 0, legs: 0, angle: 0, prop: 0 },
    patch,
  )
  return r
}
const validMesh = (r, code) => {
  const { mesh } = poseScene(r)
  assert.ok(
    mesh.xyz.length > 300 && mesh.xyz.every(Number.isFinite) && mesh.normal.every(Number.isFinite),
    code,
  )
}
test('the public looks render with finite geometry and unchanged pose exports', () => {
  const pack = readManifest(data)
  for (const look of pack.looks) {
    const r = selectLook(fromPreset(0), look)
    const before = structuredClone(r)
    validMesh(r, look.outfit.data.code)
    assert.deepEqual(r, before)
    const joints = studioJoints(r)
    delete r.custom.outfit
    assert.deepEqual(studioJoints(r), joints)
  }
  for (let legs = 0; legs < 10; legs++)
    for (const code of ['V25', 'V29', 'W16', 'V18', 'V30', 'W38']) {
      validMesh(recipe(code, { legs, build: legs % 4, torso: legs % 6 }), code)
    }
})
