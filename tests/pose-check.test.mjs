import { test } from 'node:test'
import assert from 'node:assert/strict'
import { comparePose, controlFrame } from '../src/pose-check.ts'
import { fromLandmarks, poseDocument } from '../src/skeleton.ts'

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
  assert.ok(report.points.every((e) => !['左髋', '左肘', '右肘', '右腕'].includes(e.name)))
  map.people[0].pose_keypoints_2d.fill(0)
  assert.throws(() => comparePose(map, [observed], 512, 512), /没有/)
})
