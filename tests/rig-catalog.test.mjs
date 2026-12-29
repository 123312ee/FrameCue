import test from 'node:test'
import assert from 'node:assert/strict'
import { change, fromPreset, readRecipe } from '../src/engine.ts'
import { applyRigPreset, rigPresets, handPresets, applyHandPreset } from '../src/rig-presets.ts'
import { selectedHand } from '../src/rig-hand-presets.ts'
import { handModel } from '../src/rig-gallery.ts'
import { gestureFile, readGesture, withEdits } from '../src/rig-import.ts'
import { mirrorEdits } from '../src/rig-edits.ts'
import { editedMotion } from '../src/rig-motion.ts'
import { fingerPaths } from '../src/rig-hand.ts'
import { poseRig, len, sub } from '../src/pose3d-rig.ts'
import { poseScene } from '../src/pose3d-scene.ts'
import { castEntries } from '../src/cast.ts'
import { castHair } from '../src/rig-hair.ts'
import { selectEntry } from '../src/packs.ts'
import { wardrobe } from '../src/pose3d-clothes.ts'
import { clothTile, weaveTypes } from '../src/pose3d-clothes-texture.ts'
import { layerStack, pieceWeave } from '../src/rig-clothes.ts'
import {
  closetPieces,
  emptyCloset,
  pieceFor,
  applyCloset,
  orderSlot,
  closetSlots,
} from '../src/closet.ts'

const source = fromPreset(0)
const coordinates = (rig) =>
  [...rig.arms.flatMap((a) => [a.wrist, a.elbow]), ...rig.legs.flatMap((l) => [l.knee, l.ankle])].flat()
function meshCheck(mesh) {
  assert.ok(mesh.xyz.length > 1000)
  assert.ok(mesh.xyz.every(Number.isFinite))
  assert.ok(mesh.normal.every(Number.isFinite))
  assert.ok(mesh.index.every((i) => i * 3 < mesh.xyz.length))
}
test('200 original body studies have distinct joint layouts and transfer independently of appearance', () => {
  assert.equal(rigPresets.length, 200)
  assert.equal(new Set(rigPresets.map((p) => p.group)).size, 20)
  const layouts = new Set(),
    modes = new Set()
  const original = structuredClone(source)
  for (const preset of rigPresets) {
    const result = applyRigPreset(
      { ...source, propName: 'old item', edit: { lang: 'zh', positive: 'old text' } },
      preset,
    )
    const next = readRecipe(result)
    assert.ok(!next.propName && !next.edit)
    assert.equal(next.custom.pose.code, 'FC2-' + preset.id)
    assert.equal(next.parts.outfit, source.parts.outfit)
    assert.equal(next.parts.scene, source.parts.scene)
    const decoded = readGesture(source, JSON.parse(gestureFile(result))).recipe
    assert.deepEqual(decoded.rig, result.rig)
    const rig = poseRig(next)
    assert.deepEqual(rig.cautions, [], preset.id)
    modes.add(rig.mode)
    const positions = coordinates(rig)
    assert.ok(positions.every(Number.isFinite), preset.id)
    assert.deepEqual(positions, coordinates(poseRig(decoded)), preset.id)
    layouts.add(positions.map((n) => Math.round(n / 2)).join('/'))
    for (const lang of ['zh', 'en', 'sd']) {
      const motion = editedMotion(next, lang)
      assert.ok(motion.length > 10, preset.id)
      assert.doesNotMatch(motion, /NaN|undefined|Infinity/)
      if (lang !== 'zh') assert.doesNotMatch(motion, /\p{Script=Han}/u, preset.id)
    }
  }
  assert.equal(layouts.size, rigPresets.length)
  for (const mode of ['stand', 'seat', 'squat', 'mat', 'lunge', 'kneel', 'tall'])
    assert.ok(modes.has(mode), mode)
  assert.deepEqual(original, source)
})

test('each of the 150 finger poses is independently selectable, keeps the wrist and maps to 21 joints', () => {
  assert.equal(handPresets.length, 150)
  assert.equal(new Set(handPresets.map((h) => h.group)).size, 15)
  const src = withEdits(change(source, { frame: 1 }), {
    version: 1,
    leftArm: { dy: 20, dz: 13, yaw: -13, tilt: 9, roll: 11, shape: 3, touch: 1 },
    rightArm: { shape: 4 },
  })
  const base = poseRig(src),
    signatures = new Set()
  for (const pose of handPresets) {
    const item = applyHandPreset(src, 'leftArm', pose)
    const saved = readRecipe(item)
    const rig = poseRig(saved)
    const current = rig.arms[1]
    assert.equal(selectedHand(saved.rig.leftArm)?.id, pose.id)
    assert.equal(saved.rig.leftArm.touch, pose.dials.touch)
    assert.equal(saved.rig.leftArm.shape, undefined)
    assert.deepEqual(current.wrist, base.arms[1].wrist)
    assert.deepEqual(current.forward, base.arms[1].forward)
    assert.deepEqual(current.inside, base.arms[1].inside)
    assert.deepEqual(rig.arms[0], base.arms[0])
    const paths = fingerPaths(current)
    assert.equal(paths.flat().length + 1, 21)
    const points = paths.flat(2)
    assert.ok(points.every(Number.isFinite))
    signatures.add(points.map((v) => v.toFixed(2)).join('/'))
    if (pose.dials.touch) {
      const distance = len(sub(paths[0][3], paths[pose.dials.touch][3]))
      assert.ok(distance < 1.55, pose.id + ': ' + distance)
    }
    const mirrored = mirrorEdits(saved.rig)
    assert.equal(selectedHand(mirrored.rightArm)?.id, pose.id)
    assert.deepEqual(mirrorEdits(mirrored), saved.rig)
  }
  assert.equal(signatures.size, 150)
  const detail = handModel(src, 'leftArm', handPresets[0]).mesh
  meshCheck(detail)
  assert.notDeepEqual(detail.xyz, handModel(src, 'rightArm', handPresets[0]).mesh.xyz)
})

test('a finger preset never creates a new prop, costume or face contact in the generated text', () => {
  const neutral = change(fromPreset(0), {
    head: 0,
    torso: 0,
    left: 0,
    right: 0,
    legs: 0,
    frame: 1,
    prop: 0,
  })
  for (const id of ['H10', 'F09', 'G06', 'A05', 'B01']) {
    const item = applyHandPreset(
      neutral,
      'leftArm',
      handPresets.find((h) => h.id === id),
    )
    assert.doesNotMatch(editedMotion(item, 'zh'), /后颈|唇|水瓶|键盘|裙边/)
    assert.doesNotMatch(editedMotion(item, 'en'), /neck|lips|bottle|keyboard|skirt/)
  }
})

test('wardrobe honors stack order, open jacket lining, footwear colors, motif and length overrides', () => {
  const c = emptyCloset()
  for (const k of closetSlots) {
    if (k !== 'dress') c.pieces[k] = pieceFor(closetPieces.find((p) => p.slot === k).id)
  }
  Object.assign(c.pieces.top, { color: '#3300aa', pattern: 'rope', neck: 'deep' })
  Object.assign(c.pieces.bottom, { color: '#113366', length: 'knee', pattern: 'twill' })
  Object.assign(c.pieces.outer, { color: '#558899', wear: 'open', pattern: 'stars' })
  c.pieces.shoes.color = '#caa188'
  c.pieces.socks.color = '#ba6677'
  const r = applyCloset(source, c)
  const w = wardrobe(r, 0)
  assert.ok(w.open)
  assert.equal(w.innerColor, '#3300aa')
  assert.equal(w.innerWeave, weaveTypes.cables)
  assert.equal(w.upperTexture, weaveTypes.stars)
  assert.equal(w.skirtTexture, weaveTypes.chevron)
  assert.equal(w.hem, 0.99)
  assert.equal(w.leather, 0xcaa188)
  assert.equal(w.sockColor, '#ba6677')
  assert.ok(w.beltPiece && w.neckPiece)
  meshCheck(poseScene(r).mesh)
  const reordered = applyCloset(source, orderSlot(c, 'outer', 'top'))
  assert.equal(layerStack(reordered).upper.id, c.pieces.top.id)
  assert.equal(wardrobe(reordered, 0).upperTexture, weaveTypes.cables)
  assert.ok(wardrobe(reordered, 0).deep)
  for (const style of ['water', 'quilt', 'twill', 'rope', 'stars', 'net']) {
    const id = pieceWeave({ ...c.pieces.top, pattern: style })
    const tile = clothTile(id, 0)
    assert.ok(tile.every(Number.isFinite))
    assert.ok(new Set(tile).size > 2, style)
  }
})

test('cast faces and all hair families reach the actual renderer without invalid vertices', () => {
  const faces = castEntries.filter((c) => c.kind === 'face')
  const profiles = castEntries.filter((c) => c.kind === 'hair')
  assert.equal(faces.length, 96)
  assert.equal(profiles.length, 144)
  const families = new Set()
  for (const e of profiles) {
    const r = selectEntry(source, e)
    const style = castHair(r)
    families.add(style.family)
    assert.equal(style.id, Number(e.data.code.slice(3)))
    if (style.j === 0 || style.twin) meshCheck(poseScene(r).mesh)
  }
  assert.equal(families.size, 12)
  for (const c of faces.filter((_, i) => i % 12 === 0)) {
    const r = selectEntry(source, c)
    const { mesh } = poseScene(r)
    meshCheck(mesh)
    assert.ok(mesh.rgb.some((v) => v >>> 24 === 1))
  }
  const front = poseScene({ ...source, portrait: { skin: 0 } }).mesh
  const warmer = poseScene({ ...source, portrait: { skin: 6 } }).mesh
  assert.notDeepEqual(front.rgb, warmer.rgb)
  assert.deepEqual(front.xyz, warmer.xyz)
})
