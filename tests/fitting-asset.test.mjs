import test from 'node:test'
import assert from 'node:assert/strict'
import { fixture } from '../tools/fitting-fixture.mjs'
import { inspectGlb } from '../src/fitting-asset.ts'

function edit(update) {
  const original = fixture()
  const len = original.readUInt32LE(12)
  const data = JSON.parse(original.toString('utf8', 20, 20 + len))
  const buffer = original.subarray(20 + len)
  update(data, buffer.subarray(8))
  const text = Buffer.from(JSON.stringify(data))
  const chunk = Buffer.alloc((text.length + 3) & ~3, 32)
  text.copy(chunk)
  const out = Buffer.concat([original.subarray(0, 20), chunk, buffer])
  out.writeUInt32LE(out.length, 8)
  out.writeUInt32LE(chunk.length, 12)
  return out
}
const inspect = (buf) => inspectGlb(Uint8Array.from(buf).buffer)
test('the engineering mannequin has a shared skin, fingers and a hard scope for #001', () => {
  const spec = inspect(fixture())
  assert.equal(spec.fixture, true)
  assert.equal(spec.joints, 53)
  assert.equal(spec.vertices, 3645)
  assert.deepEqual(spec.combinations.length, 18)
  assert.equal(spec.model, 'fc-rig-test')
})
test('local model import requires an adult rights statement, approved wardrobe, pose and lighting combinations', () => {
  const local = (r) =>
    edit((doc) =>
      Object.assign(
        doc.asset.extras.framecue,
        { model: 'fc-coast-001', fixture: false, combinations: ['001-A-BM00-L0'] },
        r,
      ),
    )
  assert.deepEqual(inspect(local({})).combinations, ['001-A-BM00-L0'])
  for (const bad of [
    { license: '' },
    { author: '' },
    { adult: false },
    { model: 'x' },
    { combinations: ['001-D-AA01-L0'] },
    { combinations: [] },
    { unit: 'ft' },
    { rest: 'A' },
    { front: '-Z' },
  ])
    assert.throws(() => inspect(local(bad)))
})
test('reject ignored, duplicated or empty eyelid targets before the loader can lose their names', () => {
  const cases = [
    (m) => m.extras.targetNames.push('unused'),
    (m) => {
      m.extras.targetNames.push('BlinkLeft')
      m.primitives[0].targets.push(m.primitives[0].targets[0])
    },
    (m) => (m.primitives[0].targets[1] = m.primitives[0].targets[0]),
    (m, d, bin) => {
      const id = m.primitives[0].targets[0].POSITION
      const v = d.bufferViews[d.accessors[id].bufferView]
      bin.fill(0, v.byteOffset, v.byteOffset + v.byteLength)
    },
  ]
  for (const bad of cases) {
    const data = edit((d, b) =>
      bad(
        d.meshes.find((m) => m.name === 'Body'),
        d,
        b,
      ),
    )
    assert.throws(() => inspect(data), /形变|眼睑/, String(bad))
  }
})
test('reject external references and malformed mesh data before GLTFLoader or WebGL', () => {
  const cases = [
    (d) => (d.images = [{ uri: 'https://invalid.local/image.png' }]),
    (d) => (d.buffers[0].uri = 'file:///image.bin'),
    (d) => (d.extensionsUsed = ['EXT_meshopt_compression']),
    (d) => (d.materials[0].extensions = { KHR_materials_clearcoat: {} }),
    (d) => (d.materials[0].normalTexture = { index: 0 }),
    (d) => (d.materials[0].pbrMetallicRoughness.baseColorTexture = { index: -1 }),
    (d) => (d.materials[0].occlusionTexture = { texCoord: 2, index: 0 }),
    (d) => d.nodes[2].children.push(0),
    (d) => (d.nodes[0].name = 'Pelvis'),
    (d) => (d.nodes.find((n) => n.name === 'LeftHand').name = 'LeftPalm'),
    (d) => (d.nodes.find((n) => n.name === 'TopA').name = 'MissingGarment'),
    (d) => (d.accessors[2].count = 1e9),
    (d) => (d.bufferViews[1].byteOffset = -3),
    (d) => (d.meshes[0].primitives[0].attributes.WEIGHTS_0 = 999),
    (d, b) => b.writeFloatLE(NaN, d.bufferViews[1].byteOffset),
    (d, b) => b.writeUInt16LE(900, d.bufferViews[3].byteOffset),
    (d, b) => b.writeFloatLE(20, d.bufferViews[4].byteOffset),
    (d, b) => b.writeUInt16LE(65534, d.bufferViews[5].byteOffset),
  ]
  for (const bad of cases) assert.throws(() => inspect(edit(bad)), undefined, String(bad))
  assert.throws(() => inspect(fixture().subarray(0, 55)))
})
