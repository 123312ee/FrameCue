import assert from 'node:assert/strict'
import { test } from 'node:test'
import { addPlanProps } from '../src/pose3d-plan-props.ts'
import { Sculpt } from '../src/pose3d-mesh.ts'
import { projectMesh, raster } from '../src/pose3d-render.ts'
import { add, clamp, cross, dot, len, local, mix, mul, poseRig, sub, unit } from '../src/pose3d-rig.ts'
import { poseScene } from '../src/pose3d-scene.ts'
import { mirrorEdits } from '../src/rig-edits.ts'
import { fingerPaths } from '../src/rig-hand.ts'
import { planShot } from '../src/shoot-plans.ts'

const additions = [2, 3, 4, 5, 6, 8, 9, 10, 12, 14, 17]
const grip = (a) => add(add(a.palm, mul(a.forward, 1.8)), mul(a.inside, 2.75))
const pinch = (a) => {
  const [thumb, index] = fingerPaths(a)
  return mix(thumb[3], index[3])
}

// Measure triangle surfaces, not just vertices. A hand can rest midway
// along a rail or a shoe on the interior of a broad, flat tread.
function gap(mesh, p) {
  const v = (i) => mesh.xyz.subarray(i * 3, i * 3 + 3)
  let best = Infinity
  for (let i = 0; i < mesh.index.length; i += 3) {
    const a = v(mesh.index[i]),
      b = v(mesh.index[i + 1]),
      c = v(mesh.index[i + 2])
    const u = sub(b, a),
      w = sub(c, a),
      h = sub(p, a),
      n = cross(u, w)
    const den = dot(n, n),
      x = dot(cross(h, w), n),
      y = dot(cross(u, h), n)
    if (den > 1e-10 && x >= 0 && y >= 0 && x + y <= den) {
      best = Math.min(best, Math.abs(dot(n, h)) / Math.sqrt(den))
      continue
    }
    for (const [s, t] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      const axis = sub(t, s)
      const fraction = clamp(dot(sub(p, s), axis) / (dot(axis, axis) || 1), 0, 1)
      best = Math.min(best, len(sub(p, mix(s, t, fraction))))
    }
  }
  return best
}

function props(id, mirror = false, change) {
  const { recipe } = planShot(id)
  change?.(recipe)
  if (mirror) recipe.rig = mirrorEdits(recipe.rig)
  const rig = poseRig(recipe)
  const m = new Sculpt()
  addPlanProps(m, rig, id, recipe)
  const mesh = m.finish()
  const sides = (parts) => (mirror ? [...parts].reverse() : parts)
  return { rig, mesh, arms: sides(rig.arms), legs: sides(rig.legs), distance: (p) => gap(mesh, p) }
}

test('only missing props are added and their geometry remains bounded in every plan', () => {
  for (let id = 1; id <= 17; id++) {
    const { mesh } = props(id)
    assert.equal(mesh.index.length > 0, additions.includes(id), 'plan ' + id)
    assert.ok(mesh.index.length / 3 < 4500)
    assert.ok(mesh.index.every((i) => i < mesh.rgb.length))
    assert.ok(mesh.xyz.every(Number.isFinite) && mesh.normal.every(Number.isFinite))
  }
})

test('two curtains, sloped rails, a window pull, the car door and microphone remain inside their grips after reflection', () => {
  for (const mirror of [false, true]) {
    for (const [id, ...hands] of [
      [3, 0, 1],
      [4, 0],
      [5, 1],
      [10, 1],
      [12, 0],
      [17, 0],
    ]) {
      const { rig, arms, distance } = props(id, mirror)
      for (const i of hands) {
        const a = arms[i],
          center = grip(a)
        assert.ok(Math.abs(distance(center) - 1.35) < 0.16, 'grip ' + id)
        assert.ok(distance(a.palm) > 1.5 && distance(a.wrist) > 4, 'hand ' + id)
        if (id === 4 || id === 5) {
          const axis = unit([0, id === 4 ? 17 : -17, 37])
          for (const s of [-1, 1])
            assert.ok(Math.abs(distance(add(center, mul(axis, s * 12))) - 1.4) < 0.12)
        }
        if (id === 17) {
          const target = local(rig.head, rig.face)(mirror ? 1 : -1, -9, 16)
          // Sample both edges of the grille rather than an internal cap.
          for (const s of [-1, 1]) assert.ok(distance(add(target, mul(a.inside, s * 3))) < 0.16)
          assert.ok(distance(rig.head) > 12)
        }
      }
    }
  }
})

test('the footrest and both stairs sit under the raised foot, laces and fasteners reach the correct fingertips', () => {
  for (const mirror of [false, true]) {
    for (const id of [4, 5, 6]) {
      const { arms, legs, distance } = props(id, mirror)
      const [low, high] = legs
      const sole = local(high.ankle, high.shoe)(0, -7, 5)
      assert.ok(Math.abs(sole[1] - 17) < 0.1 && distance(sole) < 0.15)
      if (id === 6) {
        for (const arm of arms) assert.ok(distance(pinch(arm)) < 0.35)
      } else {
        const [x, y, z] = local(low.ankle, low.shoe)(0, -7, 17)
        assert.ok(Math.abs(y - (id === 4 ? 0 : 1.5)) < 0.1 && distance([x, 0, z]) < 0.1)
      }
    }
    for (const id of [2, 14]) {
      const { arms, distance } = props(id, mirror)
      assert.ok(distance(pinch(arms[0])) < 0.6)
    }
  }
})

test('the loose sleeve hangs behind the exposed arm, and the towel keeps both hands clear', () => {
  for (const mirror of [false, true]) {
    const sleeve = props(8, mirror)
    const arm = sleeve.arms[0]
    assert.ok(sleeve.distance(arm.shoulder) < 5 && sleeve.distance(arm.elbow) > 12)
    assert.ok(sleeve.mesh.xyz.some((v, i) => i % 3 === 1 && v < arm.shoulder[1] - 45))
    const towel = props(9, mirror)
    for (const a of towel.arms) {
      assert.ok(towel.distance(grip(a)) < 1.45)
      assert.ok(towel.distance(a.palm) > 1.5 && towel.distance(a.wrist) > 3.8)
    }
  }
  const { mesh } = props(9, false, (r) => {
    r.parts.hair = 0
    delete r.custom.hair
  })
  assert.ok(mesh.index.length && !mesh.rgb.some((c) => c >>> 24 === 3))
})

test('removing clothing removes attached trim and keeps the window, steps and footrest', () => {
  for (const id of [2, 5, 6, 8, 14]) {
    const { mesh, arms, distance } = props(id, false, (r) => {
      delete r.closet
    })
    assert.equal(mesh.index.length > 0, [5, 6, 14].includes(id))
    if (id === 6 || id === 14) assert.ok(distance(pinch(arms[0])) > 6)
  }
})

test('both supplied cameras keep the fixtures outside the framing bounds without obscuring the pose', () => {
  const w = 144,
    h = 192
  const pixels = new Uint8ClampedArray(4 * w * h)
  for (const id of additions) {
    const { recipe, orbit } = planShot(id)
    const { rig, mesh } = poseScene(recipe)
    assert.ok(mesh.bodyEnd < mesh.rgb.length)
    const actor = { ...mesh, index: mesh.index.filter((i) => i < mesh.bodyEnd) }
    for (const { view } of [orbit, planShot(id, 1).orbit]) {
      const projection = projectMesh(mesh, rig, view, w, h)
      assert.ok(!projection.underFloor)
      const depth = (m) => {
        const buffer = new Float32Array(w * h)
        raster(m, projection, w, h, pixels, buffer)
        return buffer
      }
      const before = depth(actor),
        after = depth(mesh)
      let visible = 0,
        covered = 0
      for (let i = 0; i < before.length; i++)
        if (before[i]) {
          visible++
          if (after[i] > before[i] + 1e-5) covered++
        }
      // The unworn sleeve intentionally lies over the back of the shirt.
      assert.ok(covered / visible < (id === 8 ? 0.16 : 0.05), 'plan ' + id + ' at ' + view.yaw)
    }
  }
})
