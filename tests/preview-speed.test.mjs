import test from 'node:test'
import assert from 'node:assert/strict'
import { fromPreset } from '../src/engine.ts'
import { camera } from '../src/pose3d-render.ts'
import { compose, savedCamera } from '../src/stage.ts'

test('one turn reuses only its moving geometry, never its projected joints or the settled mesh', () => {
  const recipe = fromPreset(0)
  const session = new WeakMap()
  const frame = (value, yaw, moving = true, cache = session) =>
    compose(
      { recipe: value, orbit: savedCamera(value, camera(yaw, 3)) },
      undefined,
      380,
      moving,
      cache,
    ).guide()
  const a = frame(recipe, -45)
  const b = frame(recipe, 45)
  assert.ok(b.mesh === a.mesh, 'camera motion should reuse one interaction mesh')
  assert.ok(b.rig === a.rig)
  assert.notDeepEqual(b.doc, a.doc)
  assert.deepEqual(b.doc, frame(recipe, 45, true, new WeakMap()).doc)
  assert.ok(frame(recipe, 45, false).mesh !== a.mesh)
  assert.ok(frame(recipe, 45, true, new WeakMap()).mesh !== a.mesh)
  const edited = { ...recipe, parts: { ...recipe.parts, hair: 1 } }
  assert.ok(frame(edited, 45).mesh !== a.mesh)
})

test('the archive decoder preserves zero bytes, non-ASCII and chunk boundaries with either API', async () => {
  const { decodeBytes } = await import('../src/decode-bytes.ts')
  const native = Object.getOwnPropertyDescriptor(Uint8Array, 'fromBase64')
  try {
    for (const length of [0, 1, 2, 3, 196607, 196608, 196609]) {
      const expected = Uint8Array.from({ length }, (_, i) => i & 255)
      const value = Buffer.from(expected).toString('base64')
      Object.defineProperty(Uint8Array, 'fromBase64', { configurable: true, value: undefined })
      assert.deepEqual(decodeBytes(value), expected)
      let called = false
      Object.defineProperty(Uint8Array, 'fromBase64', {
        configurable: true,
        value(s) {
          called = true
          return Uint8Array.from(Buffer.from(s, 'base64'))
        },
      })
      assert.deepEqual(decodeBytes(value), expected)
      assert.ok(called)
    }
  } finally {
    if (native) Object.defineProperty(Uint8Array, 'fromBase64', native)
    else delete Uint8Array.fromBase64
  }
})
