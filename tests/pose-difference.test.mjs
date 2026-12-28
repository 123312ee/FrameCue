import test from 'node:test'
import assert from 'node:assert/strict'
import { poseDocument } from '../src/skeleton.ts'
import { poseDifference } from '../src/pose-difference.ts'

// Independent MediaPipe indices for shoulders, elbows, wrists, hips, knees and ankles.
const body = [12, 14, 16, 11, 13, 15, 24, 26, 28, 23, 25, 27]
const point = (x = 0, y = 0, v = 1) => ({ x, y, v })
const photo = () => Array.from({ length: 33 }, () => point())
const target = (w = 1001, h = 1001) =>
  poseDocument(
    Array.from({ length: 18 }, () => point()),
    w,
    h,
  )
const near = (actual, expected) =>
  assert.ok(Math.abs(actual - expected) < 1e-12, 'expected ' + expected + ', received ' + actual)

test('body joints retain anatomical sides and COCO order, ignoring the face and neck', () => {
  const guide = Array.from({ length: 18 }, () => point(1, 1))
  const detected = photo()
  for (const [i, id] of body.entries()) {
    guide[i + 2] = detected[id] = point((i + 1) / 20, (12 - i) / 20, 0.65)
  }
  const doc = poseDocument(guide, 1001, 1001)
  const before = structuredClone({ doc, detected })
  const result = poseDifference(doc, detected, 900, 900)
  assert.equal(result.available, 12)
  assert.equal(result.median, 0)
  assert.equal(result.aspectMismatch, false)
  assert.deepEqual(
    result.points.map((p) => p.id),
    body.map((_, i) => i + 2),
  )
  assert.deepEqual(
    result.points.map((p) => p.name),
    '右肩 右肘 右腕 左肩 左肘 左腕 右髋 右膝 右踝 左髋 左膝 左踝'.split(' '),
  )
  assert.deepEqual({ doc, detected }, before)
  for (const p of guide.slice(2, 14)) p.v = 0
  const faceOnly = poseDifference(poseDocument(guide, 1001, 1001), photo(), 900, 900)
  assert.deepEqual(faceOnly, { points: [], available: 0, median: null, aspectMismatch: false })
})

test('wrist displacement uses the guide long edge without fitting or mirror correction', () => {
  const guide = Array.from({ length: 18 }, () => point())
  guide[4] = point(0.75, 0.25)
  guide[7] = point(0.25, 0.45)
  const detected = photo()
  detected[16] = guide[7]
  detected[15] = guide[4]
  for (const [w, h] of [
    [600, 800],
    [800, 600],
  ]) {
    const result = poseDifference(poseDocument(guide, w, h), detected, 2 * w, 2 * h)
    const right = result.points.find((p) => p.id === 4)
    assert.equal(right.name, '右腕')
    near(right.x, 0.25)
    near(right.y, 0.45)
    near(right.tx, 0.75)
    near(right.ty, 0.25)
    near(right.dx, -0.5)
    near(right.dy, 0.2)
    near(right.error, w < h ? 0.425 : Math.hypot(0.5, 0.15))
    near(result.points.find((p) => p.id === 7).dx, 0.5)
  }
  detected[12] = point(1, 1)
  near(poseDifference(target(), detected, 100, 100).points[0].error, Math.SQRT2)
})

test('the median requires four pairs and never counts undetected joints as perfect matches', () => {
  const doc = target()
  const detected = new Array(33)
  for (const [i, x] of [0.9, 0.2, 1].entries()) detected[body[i]] = point(x)
  const sparse = poseDifference(doc, detected, 100, 100)
  assert.equal(sparse.available, 12)
  assert.equal(sparse.points.length, 3)
  assert.equal(sparse.median, null)
  detected[body[3]] = point(0.1, 0, 0.65)
  near(poseDifference(doc, detected, 100, 100).median, 0.55)
  detected[body[4]] = point(0.25)
  near(poseDifference(doc, detected, 100, 100).median, 0.25)
})

test('a relative aspect error over 3% suppresses the aggregate without rescaling the points', () => {
  const doc = target(600, 800)
  const detected = photo().map(() => point(0.4))
  for (const w of [582, 600, 618, 581, 619, 1600]) {
    const difference = poseDifference(doc, detected, w, 800)
    const mismatch = w < 582 || w > 618
    assert.equal(difference.aspectMismatch, mismatch)
    assert.equal(difference.points.length, 12)
    near(difference.points[0].error, 0.3)
    if (mismatch) assert.equal(difference.median, null)
    else near(difference.median, 0.3)
  }
})

test('missing shoulders, out-of-frame coordinates and invalid confidences drop only those pairs', () => {
  const bad = [
    null,
    undefined,
    point(-0.1),
    point(0, 1.01),
    point(NaN),
    point(0, Infinity),
    point(0, 0, 0),
    point(0, 0, 0.64999),
    point(0, 0, 1.1),
    point('0'),
    point(0, 0, '0.8'),
  ]
  for (const p of bad) {
    const doc = target()
    const detected = photo()
    detected[12] = p
    const v = doc.people[0].pose_keypoints_2d
    v.splice(3 * 5, 3, p?.x, p?.y * 1000, p?.v)
    const result = poseDifference(doc, detected, 100, 100)
    assert.equal(result.available, 11)
    assert.equal(result.points.length, 10)
    assert.ok(result.points.every(({ id }) => id !== 2 && id !== 5))
    assert.equal(result.median, 0)
  }
})

test('empty detections and invalid frames cannot produce a numeric estimate', () => {
  const doc = target()
  for (const missing of [null, undefined, [], new Array(32), new Array(33), new Array(34), {}]) {
    assert.deepEqual(poseDifference(doc, missing, 100, 100), {
      points: [],
      available: 12,
      median: null,
      aspectMismatch: false,
    })
  }
  for (const n of [0, -1, 1, 1.5, Infinity, NaN, '512', Number.MAX_VALUE]) {
    const invalid = poseDifference(doc, photo(), 100, n)
    assert.equal(invalid.available, 12)
    assert.equal(invalid.median, null)
    assert.deepEqual(invalid.points, [])
    assert.equal(poseDifference({ ...doc, canvas_width: n }, photo(), 100, 100).available, 0)
  }
  for (const invalid of [
    null,
    {},
    { ...doc, people: [] },
    { ...doc, people: [null] },
    { ...doc, people: [...doc.people, ...doc.people] },
    { ...doc, people: [{ pose_keypoints_2d: [1, 2, 1] }] },
  ]) {
    const result = poseDifference(invalid, photo(), 100, 100)
    assert.equal(result.available, 0)
    assert.equal(result.median, null)
    assert.deepEqual(result.points, [])
  }
})

test('manual positions fill real omissions, can exclude a false positive and stay separate from detection', () => {
  const doc = target()
  const source = photo()
  const before = structuredClone([doc, source])
  const marks = new Map([
    [2, { x: 0.2, y: 0.8 }],
    [3, null],
    [4, { x: 0.33, y: 0.22 }],
    [5, { x: 0.22, y: 0.11 }],
    [6, { x: 0.32, y: 0.51 }],
    [7, { x: 1.3, y: 0 }],
    [19, { x: 0, y: 0 }],
  ])
  const manual = poseDifference(doc, [], 900, 900, marks)
  assert.equal(manual.points.length, 4)
  assert.ok(manual.median > 0)
  assert.deepEqual(
    manual.points.map((p) => p.id),
    [2, 4, 5, 6],
  )
  const mixed = poseDifference(doc, source, 900, 900, marks)
  assert.equal(mixed.points.length, 10)
  assert.equal(mixed.points[0].x, 0.2)
  assert.equal(poseDifference(doc, source, 900, 900).points.length, 12)
  assert.deepEqual([doc, source], before)
  assert.equal(poseDifference(doc, source, 1, 2, marks).points.length, 0)
  doc.people[0].pose_keypoints_2d[8] = 0
  const clipped = poseDifference(doc, [], 900, 900, marks)
  assert.equal(clipped.points.length, 3)
  assert.equal(clipped.median, null)
})
