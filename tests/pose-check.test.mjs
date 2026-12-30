import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  comparePose,
  detectorDifferences,
  controlFrame,
  independentPose,
  wholeBodyHash,
} from '../src/pose-check.ts'
import { fromLandmarks, poseDocument } from '../src/skeleton.ts'

test('two detectors compare only shared joints on the same canvas, independently of target error', () => {
  const a = {
    width: 480,
    height: 640,
    points: [
      { name: '左肘', observed: [60, 55] },
      { name: '右膝', observed: [200, 230] },
      { name: '左踝', observed: [170, 440] },
      { name: '左腕', observed: [60, 290] },
    ],
  }
  const b = {
    width: 480,
    height: 640,
    points: [
      { name: '右膝', observed: [300, 305] },
      { name: '右肘', observed: [60, 55] },
      { name: '左腕', observed: [84, 290] },
      { name: '左踝', observed: [170, 440] },
    ],
  }
  const before = structuredClone([a, b])
  const d = detectorDifferences(a, b)
  assert.deepEqual(d, {
    tolerance_px: 24,
    points: [
      { name: '右膝', distance_px: 125 },
      { name: '左腕', distance_px: 24 },
      { name: '左踝', distance_px: 0 },
    ],
  })
  assert.deepEqual(detectorDifferences(b, a), d)
  assert.deepEqual(detectorDifferences({ ...a, points: a.points.slice(0, 1) }, b).points, [])
  assert.throws(() => detectorDifferences(a, { ...b, width: 576 }), /画幅/)
  assert.deepEqual([a, b], before)
})

test('opposite shoulder-to-ankle axes flag a conflict without silently reversing the measured person', () => {
  const pts = Array.from({ length: 33 }, (_, i) => ({
    x: i % 2 ? 0.35 : 0.65,
    y: i >= 27 ? 0.9 : i >= 23 ? 0.5 : 0.1,
    v: 0.9,
  }))
  const map = poseDocument(fromLandmarks(pts), 480, 640)
  assert.equal(comparePose(map, [pts], 480, 640, 'studio').direction_conflict, false)
  const flip = pts.map((p) => ({ ...p, y: 1 - p.y, x: 1 - p.x }))
  const r = comparePose(map, [flip], 480, 640, 'studio')
  assert.equal(r.direction_conflict, true)
  assert.equal(r.points.length, 12)
  const ankle = r.points.find((p) => p.name === '右踝')
  assert.ok(ankle.target[1] > 550 && ankle.observed[1] < 70)
  flip[27].v = 0.2
  assert.equal(comparePose(map, [flip], 480, 640, 'studio').direction_conflict, null)
  assert.equal(comparePose(map, [pts.map((p) => ({ ...p, y: 0.5 }))], 480, 640).direction_conflict, null)
  const upsideDown = poseDocument(fromLandmarks(pts.map((p) => ({ ...p, y: 1 - p.y }))), 480, 640)
  assert.equal(
    comparePose(upsideDown, [pts.map((p) => ({ ...p, y: 1 - p.y }))], 480, 640).direction_conflict,
    false,
  )
})

test('a full-frame RTMW measurement stays bound to its exact output, orientation and independent score scale', () => {
  const { map, observed } = reference()
  const indices = [0, 2, 5, 7, 8, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]
  const triples = Array.from({ length: 133 }, (_, i) => {
    const p = observed[indices[i] ?? 0]
    return [p.x, p.y, 3.5]
  })
  const fixture = {
    sha256: 'b'.repeat(64),
    width: 512,
    height: 512,
    model: {
      name: 'OpenMMLab RTMW-dw-x-l',
      version: 'simcc-cocktail14_270e-384x288_20231122',
      sha256: wholeBodyHash,
    },
    samples: [{ input_width: 288, input_height: 384, cw_quarter_turns: 0, points: triples }],
  }
  function check(data = fixture) {
    return independentPose(map, JSON.stringify(data), fixture.sha256, 512, 512, 'photo')
  }
  const original = check()
  assert.equal(original.detector, 'RTMW')
  assert.equal(original.within_5pct, 12)
  assert(
    original.points.every((x) => x.distance_px < 0.01 && !('visibility' in x) && x.simcc_peak === 3.5),
  )
  assert.equal(original.min_simcc_peak, 2.6)
  triples[10][2] = 2.59
  triples[5][0] = -0.1
  assert.deepEqual(
    check().excluded.map((x) => x.name),
    ['右腕', '左肩'],
  )
  const frame = fixture.samples[0]
  for (const obj of [
    { sha256: 'a'.repeat(64) },
    { width: 520 },
    { height: 500 },
    { model: { ...fixture.model, sha256: 'f'.repeat(64) } },
    { samples: [{ ...frame, points: triples.slice(0, 17) }] },
    { samples: [{ ...frame, pose_region_px: [0, 0, 256, 256] }] },
    { samples: [{ ...frame, cw_quarter_turns: 1 }] },
    { samples: [frame, frame] },
  ]) {
    assert.throws(() => check({ ...fixture, ...obj }))
  }
  triples[7] = [null, null, 1]
  assert.throws(() => check(), /全幅/)
})

function reference() {
  const points = Array.from({ length: 33 }, (_, i) => ({
    x: (22 + i) / 100,
    y: (8 + i * 2) / 100,
    v: 0.93,
  }))
  const map = poseDocument(fromLandmarks(points), 1001, 501)
  const f = controlFrame(map, 512, 512)
  const observed = points.map(({ x, y, v }) => ({
    x: (x * 1000 * f.scale + f.x) / 512,
    y: (y * 500 * f.scale + f.y) / 512,
    v,
  }))
  return { points, map, f, observed }
}
test('projection uses the same scale and centre padding as the 2D guide, preserving anatomical left/right', () => {
  const { map, f, observed } = reference()
  assert.equal(f.x, 0)
  assert.ok(f.y > 120 && f.y < 130)
  const exact = comparePose(map, [observed], 512, 512)
  assert.equal(exact.points.length, 12)
  assert.equal(exact.within_5pct, 12)
  assert.ok(exact.median_px < 0.01)
  observed[16].x += 0.1
  observed[27].y += 0.07
  const moved = comparePose(map, [observed], 512, 512)
  assert.deepEqual(
    moved.points.slice(0, 2).map((s) => s.name),
    ['右腕', '左踝'],
  )
  assert.ok(Math.abs(moved.points[0].distance_px - 51.2) < 1e-5)
  assert.equal(moved.within_5pct, 10)
  assert.equal(moved.axes, 'top-left origin, x right, y down, pixels')
})
test('a missing joint is never counted as a successful match; ambiguous or empty results are rejected', () => {
  const { map, observed } = reference()
  assert.throws(() => comparePose(map, [], 512, 512), /未检出/)
  assert.throws(() => comparePose(map, [observed, observed], 512, 512), /多个/)
  observed[23].x = 1.1
  observed[14].v = 0.54
  observed[13].y = NaN
  observed[16].v = 0.55
  map.people[0].pose_keypoints_2d.splice(12, 3, 0, 0, 0)
  const report = comparePose(map, [observed], 512, 512)
  assert.equal(report.points.length, 8)
  assert.deepEqual(report.excluded, [
    { name: '右肘', reason: 'detection' },
    { name: '右腕', reason: 'reference' },
    { name: '左肘', reason: 'detection' },
    { name: '左髋', reason: 'detection' },
  ])
  map.people[0].pose_keypoints_2d[3 * 8] = -1
  observed[24].v = 0
  assert.deepEqual(
    comparePose(map, [observed], 512, 512).excluded.find((x) => x.name === '右髋'),
    { name: '右髋', reason: 'both' },
  )
  assert.ok(report.points.every((e) => !['左髋', '左肘', '右肘', '右腕'].includes(e.name)))
  map.people[0].pose_keypoints_2d.fill(0)
  assert.throws(() => comparePose(map, [observed], 512, 512), /没有/)
})

test('studio guides use direct independent x and y scaling without the photo importer’s padding', () => {
  const { points, map } = reference()
  const observed = points.map(({ x, y, v }) => ({ x: (x * 1000) / 1001, y: (y * 500) / 501, v }))
  const r = comparePose(map, [observed], 480, 640, 'studio')
  assert.equal(r.reference, 'studio')
  assert.equal(r.within_5pct, 12)
  assert(r.points.every((p) => p.distance_px < 0.01))
  const padded = comparePose(map, [observed], 480, 640)
  assert.equal(padded.reference, 'photo')
  assert(padded.median_px > 5)
})
