import assert from 'node:assert/strict'
import test from 'node:test'
import { region, poseFilename, toOriginal } from './poseFrame.mjs'
import { coordinates } from './keypoints.mjs'

test('window plus all 4 view rotations round-trip to full displayed pixels', () => {
  const box = region([126, 230, 320, 456], 1080, 1640)
  for (const [t, xy] of [
    [0.25, 0.75],
    [0.25, 0.25],
    [0.75, 0.25],
    [0.75, 0.75],
  ].entries()) {
    assert.deepEqual(toOriginal(...xy, t, box, 1080, 1640), [206 / 1080, 572 / 1640])
  }
  assert.deepEqual(toOriginal(0.25, 0.75, 0, region(null, 1200, 800), 1200, 800), [0.25, 0.75])
})
test('detection cache entries are bound to the photograph and the exact displayed window', () => {
  const digest = 'f'.repeat(64)
  assert.equal(poseFilename(digest), digest + '.json')
  assert.notEqual(poseFilename(digest, [0, 0, 61, 78]), poseFilename(digest, [0, 1, 61, 78]))
  for (const r of [
    [],
    [0, 0, 0, 1],
    [1, 2, 90, 240],
    [1, 1, 120, 3],
    [0, 0, 1.5, 2],
    [-1, 2, 3, 4],
    ['.', 3, 5, 2],
  ])
    assert.throws(() => region(r, 120, 240))
  assert.throws(() => poseFilename('../pose', [0, 0, 5, 5]))
  const base = {
    width: 120,
    height: 240,
    sha256: digest,
    samples: [{ cw_quarter_turns: 0, body: [], hands: [] }],
  }
  const box = [1, 2, 50, 100]
  const raw = {
    ...base,
    samples: [
      {
        cw_quarter_turns: 0,
        pose_region_px: box,
        points: Array.from({ length: 133 }, (_, i) => (i === 0 ? [null, null, 7] : [0.125, 0.25, 8])),
      },
    ],
  }
  assert.throws(() => coordinates('id', base, { whole: { all: true } }, raw), /window/)
  const doc = coordinates('id', base, { whole: { all: true, region: box } }, raw)
  assert.equal(doc.body[0].state, 'not_detected')
  assert.equal(doc.body[0].x_px, null)
  assert.deepEqual(doc.wholebody.inputs[0].pose_region_px, box)
  assert.equal(doc.body[2].x_px, 15)
  assert.equal(doc.body[2].y_px, 60)
})
