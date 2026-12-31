import test from 'node:test'
import assert from 'node:assert/strict'
import { Camera, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { fixture } from '../tools/fitting-fixture.mjs'
import { fittingChoice, fittingPlan } from '../src/fitting-plan.ts'
import { alignCamera, bindAvatar } from '../src/fitting-rig.ts'
import { inspectGlb } from '../src/fitting-asset.ts'
import { compose, rotate, startLens } from '../src/stage.ts'
import { cameraGuide } from '../src/shot-guide.ts'
import { fromPreset, change } from '../src/engine.ts'
import { mirrorEdits } from '../src/rig-edits.ts'
import { catalog } from '../src/library.ts'

async function testBody(edit) {
  const buf = Uint8Array.from(fixture()).buffer
  const info = inspectGlb(buf)
  const asset = await new GLTFLoader().parseAsync(buf, '')
  edit?.(asset.scene)
  const bound = bindAvatar(asset.scene, info)
  return { ...bound, info }
}
const vec = (p) => new Vector3(...p)
test('a missing runtime eyelid binding cannot silently pass the blink check', async () => {
  await assert.rejects(
    testBody((root) => {
      delete root.getObjectByName('Body').morphTargetDictionary.BlinkLeft
    }),
    /眼睑/,
  )
})

test('a blended sole reaches the ground on both sides and cannot pull a leg beyond the limit', async () => {
  const mixed = (weight) =>
    testBody((root) => {
      const shoes = root.getObjectByName('Shoes')
      const { position, skinIndex, skinWeight } = shoes.geometry.attributes
      for (let i = 0; i < position.count; i++) {
        const side = position.getX(i) > 0 ? 'Left' : 'Right'
        const joint = (name) => shoes.skeleton.bones.findIndex((b) => b.name === side + name)
        skinIndex.setXYZW(i, joint('Foot'), joint('LowerLeg'), 0, 0)
        skinWeight.setXYZW(i, weight, 1 - weight, 0, 0)
        position.setY(i, position.getY(i) + 0.01)
      }
    })
  const row = fittingPlan().find((p) => p.id === '001-A-BM00-L0')
  const g = cameraGuide(row.recipe, 264)
  const rig = await mixed(0.8)
  rig.pose(g, row)
  const shoe = rig.meshes.get('Shoes')
  const { position } = shoe.geometry.attributes
  for (const left of [false, true]) {
    let min = Infinity
    for (let i = 0; i < position.count; i++)
      if (position.getX(i) > 0 === left)
        min = Math.min(min, shoe.getVertexPosition(i, new Vector3()).applyMatrix4(shoe.matrixWorld).y)
    assert.ok(Math.abs(min - g.rig.ground) < 1e-4, 'blended sole ' + min)
  }
  const impossible = await mixed(0.001)
  assert.throws(() => impossible.pose(g, row), /鞋底|脚踝/)
})

function points(g) {
  const r = g.rig
  return [
    r.root,
    r.head,
    r.collar,
    ...r.arms.flatMap((a) => [a.shoulder, a.elbow, a.wrist, a.palm]),
    ...r.legs.flatMap((l) => [l.hip, l.knee, l.ankle]),
  ]
}
test('asymmetric sensor agrees at half length, full length, close crop, oblique views and behind', () => {
  const c = new Camera()
  let max = 0,
    n = 0
  for (const frame of [0, 1, 3]) {
    const first = compose({ recipe: change(fromPreset(0), { frame }) }, catalog(), 703)
    for (const yaw of [null, -45, 45, 90, -90, 180]) {
      const g =
        yaw === null
          ? first.guide()
          : compose(
              rotate(
                first.work,
                { ...startLens(first), panX: 0.03, panY: -0.01, yaw: 0 },
                -yaw / 200,
                0.02,
              ),
              first.pack,
              703,
            ).guide()
      alignCamera(c, g)
      for (const p of points(g)) {
        const screen = vec(p).project(c)
        const [x, y] = g.projection.project(p)
        const error = Math.hypot(x - ((1 + screen.x) * g.w) / 2, y - ((1 - screen.y) * g.h) / 2)
        max = Math.max(max, error)
        n++
        assert.ok(error < 1e-6, JSON.stringify({ frame, yaw, error }))
      }
    }
  }
  console.log('projection', n, 'max px', max)
})

test('retarget all 18 supported looks, mirror, hands, garment regions, eyelids and soles without mutating the guide', async () => {
  const rig = await testBody()
  const { bones, meshes } = rig
  let max = 0,
    touch = 0
  for (const preset of fittingPlan()) {
    for (const mirror of [false, true]) {
      const choice = fittingChoice(
        mirror ? { ...preset.recipe, rig: mirrorEdits(preset.recipe.rig) } : preset.recipe,
      )
      assert.equal(choice?.id, preset.id)
      const g = cameraGuide(choice.recipe, 264, undefined, true)
      const snap = JSON.stringify([choice, g.rig, g.doc])
      rig.pose(g, choice)
      const at = (name, p) => {
        const distance = bones[name].getWorldPosition(new Vector3()).distanceTo(vec(p))
        max = Math.max(max, distance)
        assert.ok(distance < 1e-5, name + ' ' + distance)
      }
      for (const [index, side] of ['Right', 'Left'].entries()) {
        const a = g.rig.arms[index],
          l = g.rig.legs[index]
        at(side + 'UpperArm', a.shoulder)
        at(side + 'LowerArm', a.elbow)
        at(side + 'Hand', a.wrist)
        at(side + 'UpperLeg', l.hip)
        at(side + 'LowerLeg', l.knee)
        const foot = bones[side + 'Foot'].getWorldPosition(new Vector3())
        assert.ok(foot.distanceTo(vec(l.ankle)) <= 6.01)
        const shoe = meshes.get('Shoes'),
          polygon = shoe.geometry.attributes.position
        let min = Infinity
        for (let i = 0; i < polygon.count; i++)
          if (polygon.getX(i) > 0 === (index === 1))
            min = Math.min(
              min,
              shoe.getVertexPosition(i, new Vector3()).applyMatrix4(shoe.matrixWorld).y,
            )
        touch = Math.max(touch, Math.abs(min - g.rig.ground))
        assert.ok(Math.abs(min - g.rig.ground) < 1e-4, 'sole ' + min)
        assert.equal(meshes.get('Hand' + side[0]).visible, a.hand !== 2)
        assert.equal(meshes.get('Thumb' + side[0]).visible, true)
        // q and -q represent the same rotation.
        assert.ok(Math.abs(bones[side + 'Hand'].quaternion.w) >= Math.cos((105 * Math.PI) / 360) - 1e-6)
      }
      const eye = alignCamera(new Camera(), g).position
      rig.gaze(g, eye, 1)
      assert.deepEqual(meshes.get('Body').morphTargetInfluences, [1, 1])
      rig.gaze(g, eye, 0)
      assert.ok(meshes.get('Body').morphTargetInfluences.every((x) => x < 0.21))
      assert.equal(meshes.get('Cardigan').visible, preset.outfit === 'A')
      assert.deepEqual(
        ['A', 'B', 'C'].filter((x) => meshes.get('Top' + x).visible),
        [preset.outfit],
      )
      for (const bone of Object.values(bones)) assert.ok(Math.abs(bone.quaternion.length() - 1) < 1e-6)
      assert.equal(JSON.stringify([choice, g.rig, g.doc]), snap)
    }
  }
  console.log('max mapped cm', max, 'max contact cm', touch)
})
