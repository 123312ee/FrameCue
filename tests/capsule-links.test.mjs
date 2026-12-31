import assert from 'node:assert/strict'
import test from 'node:test'
import { templates, templateById, templateShot } from '../src/templates.ts'
import { dayLooks, eveningLooks, firstLook, applyCapsule } from '../src/mixes.ts'
import {
  capsuleRows,
  sourceKey,
  linksFor,
  capsuleFor,
  appliedLook,
  shotPair,
} from '../src/capsule-links.ts'
import { lockSlot, currentCloset, changeCloset } from '../src/closet.ts'
import { catalog } from '../src/library.ts'
import { savedCamera } from '../src/stage.ts'
import { camera } from '../src/pose3d-render.ts'
test('capsule and template links use the entire pose, scene, and sorted wardrobe within a single workspace', () => {
  assert.equal(
    sourceKey(false, 'pose', 'scene', ['A', 'B']),
    sourceKey(false, 'pose', 'scene', ['B', 'A']),
  )
  for (const arg of [
    [true, 'pose', 'scene', ['A', 'B']],
    [false, 'p2', 'scene', ['A', 'B']],
    [false, 'pose', 's2', ['A', 'B']],
    [false, 'pose', 'scene', ['B']],
  ])
    assert.notEqual(sourceKey(...arg), sourceKey(false, 'pose', 'scene', ['A', 'B']))
  for (const night of [false, true]) {
    const source = night ? eveningLooks : dayLooks
    const entries = capsuleRows(night)
    assert.equal(entries.length, night ? 324 : 36)
    assert.equal(new Set(entries.map((x) => x.id)).size, source.length)
    for (const entry of entries) {
      assert.equal(entry.id, 'set-' + Number(night) + '-' + entry.index)
      assert.equal(entry.look, source[entry.index])
    }
    const connected = entries.filter((e) => linksFor(e).length)
    assert.equal(connected.length, night ? 270 : 0)
    assert.equal(entries.length - connected.length, night ? 54 : 36)
    assert.equal(templates(night).filter((t) => !t.variation && capsuleFor(t)).length, night ? 270 : 0)
    for (const entry of connected)
      for (const t of linksFor(entry)) {
        assert.equal(t.variation, 0)
        assert.equal(capsuleFor(t), entry)
        assert.equal(t.pose.id, entry.look.pose)
        assert.equal(t.scene.data.code, entry.look.place)
        assert.deepEqual(
          t.clothing.map((d) => d.id).sort(),
          Object.values(entry.look.closet.pieces)
            .map((p) => p.id)
            .sort(),
        )
      }
  }
})
test('a matching catalogue key preserves both edits, locks and the two distinct application paths', () => {
  const t = templateById('N0011')
  const entry = capsuleFor(t)
  const r = firstLook(true),
    work = {
      recipe: changeCloset(r, lockSlot(currentCloset(r), 'top')),
      orbit: savedCamera(r, camera(29, -7)),
    }
  for (const locks of [new Set(), new Set(['pose']), new Set(['scene', 'face']), new Set(['outfit'])]) {
    const pair = shotPair(t, work, locks, catalog())
    assert.deepEqual(pair.template, templateShot(t, work, locks))
    assert.deepEqual(pair.original.recipe, applyCapsule(work.recipe, entry.look, locks))
    assert.deepEqual(pair.original.orbit, locks.has('pose') ? work.orbit : undefined)
    const only = appliedLook(entry, work, locks, true, catalog())
    assert.deepEqual(only.orbit, work.orbit)
    assert.deepEqual(only.recipe, applyCapsule(work.recipe, entry.look, locks, true))
  }
})
