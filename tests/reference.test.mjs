import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { zipSync, strToU8 } from 'fflate'
import { areaLabel, labels, describePose, bend, distToBox } from '../src/observations.ts'
import { startDraft, describe, transfer } from '../src/interpret.ts'
import { fromLandmarks, poseDocument } from '../src/skeleton.ts'
import { fromPreset } from '../src/engine.ts'
import { readPack, readManifest, selectEntry, shuffleWithCards } from '../src/packs.ts'

const p = (x, y, v = 1) => ({ x, y, v })
function figure() {
  const blank = Array.from({ length: 33 }, () => p(0, 0, 0))
  return Object.assign(blank, {
    0: p(0.5, 0.11),
    2: p(0.54, 0.09),
    5: p(0.46, 0.09),
    7: p(0.57, 0.12),
    8: p(0.43, 0.12),
    11: p(0.63, 0.21),
    12: p(0.37, 0.21),
    13: p(0.71, 0.37),
    14: p(0.29, 0.37),
    15: p(0.59, 0.38),
    16: p(0.41, 0.38),
    23: p(0.6, 0.5),
    24: p(0.4, 0.5),
    25: p(0.6, 0.66),
    26: p(0.4, 0.66),
    27: p(0.7, 0.94),
    28: p(0.3, 0.94),
  })
}
const cup = {
  name: '杯子',
  type: 'cup',
  position: '中央',
  near: true,
  box: [0.39, 0.32, 0.23, 0.12],
  score: 0.86,
}
const palette = {
  colors: [{ name: '米白', hex: '#fff6ed' }],
  vertical: '方形构图',
  contrast: '明暗层次适中',
  light: '左右亮度接近',
}
const report = () => ({
  palette,
  boxes: [{ ...cup }],
  poses: [figure()],
  hands: [],
  gestures: [],
  action: null,
})

test('object vocabulary, directions and geometry use the viewer as origin', () => {
  assert.equal(labels.size, 80)
  assert.equal(labels.get('tennis racket'), '网球拍')
  assert.equal(areaLabel(0.25, 0.8), '左下方')
  assert.equal(areaLabel(0.6, 0.44), '中央')
  assert.equal(distToBox(p(0.45, 0.4), cup.box), 0)
  assert.ok(Math.abs(bend(p(0, 0), p(0.2, 0), p(0.2, 0.7), 2) - 90) < 1e-6)
  const a = describePose(figure(), 1, [cup])
  assert.deepEqual([a.left, a.right, a.legs, a.frame], [6, 6, 3, 1])
  const points = figure()
  points[16] = p(0.4, 0.12)
  assert.equal(describePose(points, 1, []).left, 1)
  points[16] = p(0.3, -0.02)
  points[28].v = 0.11
  const missing = describePose(points, 1, [])
  assert.equal(missing.left, null)
  assert.equal(missing.legs, null)
  assert.ok(missing.notes.some((s) => s.includes('下肢')))
})
test('de-selecting low certainty candidates excludes them from still life copy', () => {
  const r = report()
  r.poses = []
  r.boxes[0].near = false
  r.boxes.push({ ...cup, type: 'bird', name: '鸟', score: 0.49, near: false })
  const d = startDraft(r, 1)
  assert.deepEqual(d.enabled, [true, false])
  let a = describe(r, d)
  assert.match(a, /杯子/)
  assert.doesNotMatch(a, /人物|亚洲|鸟|手部/)
  d.names[0] = '白色搪瓷杯'
  d.color = false
  a = describe(r, d)
  assert.match(a, /白色搪瓷杯/)
  assert.doesNotMatch(a, /米白/)
  const original = fromPreset(0)
  assert.equal(transfer(original, r, d, 1, new Set()), original)
})
test('estimated body respects locked fields and does not infer a grip after object removal', () => {
  const r = report(),
    d = startDraft(r, 1)
  const n = transfer(fromPreset(0), r, d, 1, new Set(['legs']))
  assert.equal(n.parts.legs, 0)
  assert.equal(n.parts.prop, 1)
  assert.deepEqual([n.parts.left, n.parts.right], [6, 7])
  d.enabled[0] = false
  const noCup = transfer(fromPreset(0), r, d, 1, new Set())
  assert.equal(noCup.parts.prop, 0)
  assert.ok(![6, 7].includes(noCup.parts.left))
})
test('COCO body mapping retains anatomical order, zeros hidden joints and omits hand details', () => {
  const a = figure()
  a[14].v = 0.11
  const joints = fromLandmarks(a)
  assert.equal(joints[2], a[12])
  assert.equal(joints[5], a[11])
  assert.deepEqual(joints[1], p(0.5, 0.21))
  const b = poseDocument(joints, 501, 1001).people[0]
  assert.deepEqual(b.pose_keypoints_2d.slice(6, 12), [185, 210, 1, 0, 0, 0])
  assert.deepEqual(b.hand_left_keypoints_2d, [])
  assert.throws(() => fromLandmarks([]))
  assert.throws(() => poseDocument(joints, 9000, 1000))
})
const card = {
  kind: 'outfit',
  code: 'out-1',
  name: '红开衫',
  zh: '红色的羊毛针织上衣',
  file: 'art.png',
  base: 0,
}
const manifest = { format: 'framecue-pack/1', entries: [card], examples: [] }
test('imported image packs stay local, preserve explicit locks and release blob URLs', () => {
  const pack = readPack(
    zipSync(
      {
        'manifest.json': strToU8(JSON.stringify(manifest)),
        'art.png': readFileSync('assets/coast.png'),
      },
      { level: 0 },
    ),
  )
  try {
    assert.match(pack.entries[0].visual.url, /^blob:/)
    const a = fromPreset(1)
    assert.equal(selectEntry(a, pack.entries[0]).custom.outfit.code, card.code)
    assert.equal(shuffleWithCards(a, pack, new Set(['outfit'])).parts.outfit, 1)
    assert.equal(shuffleWithCards(a, pack, new Set()).custom.outfit.code, card.code)
  } finally {
    pack.close()
  }
})
test('invalid packages, foreign image URLs, out-of-grid selections and unknown categories are rejected', () => {
  for (const bad of [
    { file: '//other.invalid/a.png' },
    { file: '../a.png' },
    { file: 'https://other.invalid/a.webp' },
    { file: 'x.svg' },
    { kind: '__proto__' },
    { base: 65 },
    { cols: 0 },
    { index: 1 },
    { aspect: 55 },
  ]) {
    assert.throws(() => readManifest({ ...manifest, entries: [{ ...card, ...bad }] }))
  }
  assert.throws(() => readManifest({ ...manifest, entries: [card, card] }))
  assert.throws(() => readPack(zipSync({ 'art.jpg': strToU8('bad') })))
  assert.throws(() =>
    readPack(
      zipSync({ 'manifest.json': strToU8(JSON.stringify(manifest)), 'art.png': strToU8('<svg/>') }),
    ),
  )
  assert.equal(readManifest(manifest).entries[0].visual.url, './collection/art.png')
})

test('optional template locks are validated and retained by gallery randomization', () => {
  const pack = readManifest({ ...manifest, defaultLocks: ['face', 'ratio', 'face'] })
  assert.deepEqual(pack.defaultLocks, ['face', 'ratio'])
  const r = fromPreset(2)
  const result = shuffleWithCards(r, pack, new Set(pack.defaultLocks), () => 0.01)
  assert.equal(result.parts.face, 2)
  assert.equal(result.ratio, r.ratio)
  assert.equal(result.custom.outfit.code, 'out-1')
  assert.throws(() => readManifest({ ...manifest, defaultLocks: ['unknown'] }))
})

test('gallery chooses curated outfit, pose and location as a unit when unlocked', () => {
  const pose = { ...card, kind: 'pose', code: 'move', base: 4 }
  const scene = { ...card, kind: 'scene', code: 'florist', base: 4 }
  const items = {
    ...manifest,
    entries: [card, pose, scene],
    looks: [{ outfit: card.code, pose: 'move', scene: 'florist' }],
  }
  const pack = readManifest(items)
  const n = shuffleWithCards(fromPreset(0), pack, new Set(), () => 0.83)
  assert.equal(n.parts.prop, 4)
  assert.equal(n.parts.scene, 4)
  assert.equal(n.parts.light, 4)
  assert.equal(n.custom.pose.code, 'move')
  assert.equal(n.custom.outfit.code, card.code)
  assert.equal(shuffleWithCards(n, pack, new Set(['scene', 'left'])).custom.scene.code, 'florist')
  assert.throws(() =>
    readManifest({ ...items, looks: [{ outfit: 'move', pose: 'move', scene: 'florist' }] }),
  )
  const textScene = { base: 1, code: 'office', name: '书房', zh: '优雅简约的书房' }
  const more = readManifest({ ...items, looks: [{ ...items.looks[0], scene: textScene }] })
  assert.equal(shuffleWithCards(n, more, new Set()).custom.scene.code, 'office')
})
