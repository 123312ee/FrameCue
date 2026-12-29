import test from 'node:test'
import assert from 'node:assert/strict'
import { fromPreset, change } from '../src/engine.ts'
import { poseScene } from '../src/pose3d-scene.ts'
import { initialOrbit } from '../src/pose3d-rig.ts'
import { studioOrbitCamera } from '../src/pose3d-render.ts'
import { captureOrbit, orbitPrompt, orbitFrame } from '../src/orbit-shot.ts'
const source = fromPreset(0)
function shot(r, editing = false) {
  const { mesh, rig } = poseScene(r)
  const { yaw, pitch } = initialOrbit(rig, r.parts.angle)
  const view = studioOrbitCamera(mesh, rig, r, yaw, pitch, editing)
  const o = captureOrbit(
    r,
    mesh,
    rig,
    { view, follow: true, bones: false, depth: false, move: false },
    480,
    640,
  )
  assert.ok(o)
  const blocks = orbitPrompt(r, orbitFrame(r, o), o, 'sd', false).blocks
  return { o, view, text: blocks.map((x) => x.text).join(' ') }
}
test('the ordinary 3D launch respects all five chosen crops; joint editing keeps the full rig accessible', () => {
  for (const [frame, expected] of [
    /waist-up/,
    /entire silhouette|full figure/,
    /near the knees/,
    /close framing/,
    /mid-thigh/,
  ].entries()) {
    const { o, text } = shot(change(source, { frame }, new Set()))
    assert.equal(o.frame, frame)
    assert.match(text, expected)
  }
  assert.equal(shot(source, true).o.frame, 1)
})
test('a tailored shirt surrounds the neck, with outward-facing left and right folded panels', async () => {
  const { turnedCollar, shirtOpening } = await import('../src/pose3d-shirt.ts')
  const { Sculpt } = await import('../src/pose3d-mesh.ts')
  assert.ok(shirtOpening(Math.PI / 2) > 50 && shirtOpening(Math.PI) > 50)
  assert.ok(shirtOpening(0) < 44)
  const m = new Sculpt()
  const basis = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ]
  turnedCollar(
    m,
    { body: basis },
    (y, t, d) => [(12 + d) * Math.sin(t), y, (12 + d) * Math.cos(t)],
    () => [12, 12, 0],
    13,
    0xffffff,
  )
  const mesh = m.finish()
  const directions = [[], []]
  for (let i = 0; i < mesh.xyz.length; i += 3) {
    const x = mesh.xyz[i],
      y = mesh.xyz[i + 1]
    if (y > 44 && mesh.rgb[i / 3] === 0xffffff && mesh.normal[i + 2] > 0.2)
      directions[Number(x > 0)].push(y)
  }
  assert.ok(directions[0].length > 50)
  assert.ok(
    Math.abs(directions[0].length - directions[1].length) < 4,
    JSON.stringify(directions.map((x) => x.length)),
  )
})
