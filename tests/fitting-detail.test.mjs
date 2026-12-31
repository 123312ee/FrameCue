import test from 'node:test'
import assert from 'node:assert/strict'
import { fromPreset } from '../src/engine.ts'
import { changeColor, wearPiece } from '../src/closet.ts'
import { cameraGuide, surface } from '../src/shot-guide.ts'
import { projectMesh, camera } from '../src/pose3d-render.ts'
import { dot, sub } from '../src/rig-vectors.ts'
import { fittingGuide } from '../src/fitting-detail.ts'
import { fittingPlan } from '../src/fitting-plan.ts'
import { weaveTypes as w } from '../src/pose3d-clothes-texture.ts'

function palm(g) {
  const { mesh, rig } = g
  let below = 0,
    thumb = 0
  for (const i of new Set(mesh.index)) {
    if (mesh.rgb[i] !== 0xf4c4ae) continue
    const d = sub(mesh.xyz.subarray(i * 3, i * 3 + 3), rig.root)
    const x = dot(d, rig.body[0]),
      y = dot(d, rig.body[1]),
      z = dot(d, rig.body[2])
    if (x < -6 && x > -20 && y < 2.5 && z > 0) below++
    if (x < -8 && x > -10 && y > 4 && y < 7 && z > 8) thumb++
  }
  return { below, thumb }
}

test('the opening model adds pocket contact without changing source pixels, depth or camera', () => {
  const recipe = fromPreset(0)
  const g = cameraGuide(recipe, 240)
  const before = structuredClone({
    recipe,
    mesh: g.mesh,
    rig: g.rig,
    doc: g.doc,
    screen: g.projection.screen,
  })
  const sampled = surface(g, true)
  const d = fittingGuide(g, recipe)
  assert.ok(palm(g).below > 0)
  assert.equal(palm(d).below, 0)
  assert.ok(palm(d).thumb > 0)
  assert.notEqual(d.mesh, g.mesh)
  assert.equal(d.rig, g.rig)
  assert.equal(d.doc, g.doc)
  assert.equal(d.projection.project, g.projection.project)
  assert.ok(d.projection.screen.every(Number.isFinite))
  assert.ok(d.mesh.index.every((i) => i < d.mesh.rgb.length))
  assert.notDeepEqual(surface(d, true).pixels, sampled.pixels)
  const side = { ...g, projection: projectMesh(g.mesh, g.rig, camera(63, 0, true), g.w, g.h) }
  const turned = fittingGuide(side, recipe)
  assert.deepEqual(turned.mesh.xyz, d.mesh.xyz)
  assert.notDeepEqual(turned.projection.screen, d.projection.screen)
  assert.deepEqual(surface(g, true), sampled)
  assert.deepEqual({ recipe, mesh: g.mesh, rig: g.rig, doc: g.doc, screen: g.projection.screen }, before)
})

test('the short outer layer stays open after a tee swap and in the drag preview', () => {
  const light = wearPiece(fromPreset(0), 'top', 'day03')
  const dark = changeColor(light, 'top', '#22597b')
  for (const quick of [true, false])
    for (const recipe of [light, dark]) {
      const before = structuredClone(recipe)
      const g = cameraGuide(recipe, 200, undefined, quick)
      const original = g.mesh.rgb.slice()
      const d = fittingGuide(g, recipe, quick)
      const { top, outer, bottom } = recipe.closet.pieces
      for (const p of [top, outer, bottom])
        assert.ok(d.mesh.rgb.includes(parseInt(p.color.slice(1), 16)))
      assert.equal(d.rig, g.rig)
      assert.equal(d.doc, g.doc)
      assert.deepEqual(g.mesh.rgb, original)
      assert.deepEqual(recipe, before)
    }
  const other = fromPreset(1)
  const normal = cameraGuide(other, 200)
  assert.equal(fittingGuide(normal, other), normal)
})

test('the cotton and satin alternatives keep their own top and share the jeans pocket', () => {
  for (const { recipe: r, outfit } of fittingPlan().filter(
    (p) => p.pose === 'BM00' && p.light === 0 && p.outfit !== 'A',
  )) {
    const before = structuredClone(r)
    const g = cameraGuide(r, 200)
    const source = structuredClone(g.mesh)
    const d = fittingGuide(g, r)
    const top = parseInt(r.closet.pieces.top.color.slice(1), 16)
    assert.ok(
      d.mesh.index.some(
        (i) =>
          d.mesh.rgb[i] === top && d.mesh.fabric[i * 3] >> 8 === (outfit === 'B' ? w.plain : w.silk),
      ),
    )
    assert.equal(palm(d).below, 0)
    assert.ok(palm(d).thumb > 0)
    assert.deepEqual(g.mesh, source)
    assert.deepEqual(r, before)
  }
})

test('the inner pocket binding ends at the open placket, including after a camera turn', () => {
  const tee = wearPiece(fromPreset(0), 'top', 'day03')
  const source = cameraGuide(tee, 330)
  for (const yaw of [0, -58, 58]) {
    const g = {
      ...source,
      projection: projectMesh(source.mesh, source.rig, camera(yaw, 4, true), source.w, source.h),
    }
    const { mesh, rig } = fittingGuide(g, tee)
    const positions = [...new Set(mesh.index)]
      .filter((i) => mesh.rgb[i] === 0x999ba1)
      .map((i) => {
        const point = mesh.xyz.subarray(3 * i, 3 * i + 3)
        return dot(sub(point, rig.root), rig.body[0])
      })
    assert.ok(positions.length > 12)
    assert.ok(Math.max(...positions) < 5.3, 'binding past placket at ' + Math.max(...positions) + ' cm')
    assert.ok(Math.min(...positions) > 1)
  }
})
