import type { Point } from './observations.ts'
import { fromLandmarks, type PoseDocument } from './skeleton.ts'

export type PoseDifferencePoint = {
  id: number
  name: string
  x: number
  y: number
  tx: number
  ty: number
  dx: number
  dy: number
  error: number
}

export type PoseDifference = {
  points: PoseDifferencePoint[]
  available: number
  median: number | null
  aspectMismatch: boolean
}

// COCO-18 indices 2–13 use the subject's own left and right, even in a rear view.
const names = [
  '右肩',
  '右肘',
  '右腕',
  '左肩',
  '左肘',
  '左腕',
  '右髋',
  '右膝',
  '右踝',
  '左髋',
  '左膝',
  '左踝',
]
const dimension = (n: number) => Number.isSafeInteger(n) && n > 1
const inside = (n: number, max = 1) => Number.isFinite(n) && n >= 0 && n <= max
const trusted = (v: number) => Number.isFinite(v) && v >= 0.65 && v <= 1

export type Corrections = ReadonlyMap<number, Pick<Point, 'x' | 'y'> | null>
export type TargetPoint = Pick<PoseDifferencePoint, 'tx' | 'ty' | 'name' | 'id'>

export function positionTargets(doc: PoseDocument): TargetPoint[] {
  const w = doc?.canvas_width,
    h = doc?.canvas_height
  const a = doc?.people?.[0]?.pose_keypoints_2d
  if (
    !dimension(w) ||
    !dimension(h) ||
    !Array.isArray(doc?.people) ||
    doc.people.length !== 1 ||
    !Array.isArray(a) ||
    a.length !== 54
  )
    return []
  const targets: TargetPoint[] = []
  for (const [index, name] of names.entries()) {
    const id = index + 2,
      j = id * 3
    if (!trusted(a[j + 2]) || !inside(a[j], w - 1) || !inside(a[j + 1], h - 1)) continue
    // poseDocument uses the last pixel, not the off-canvas outer boundary.
    targets.push({ id, name, tx: a[j] / (w - 1), ty: a[j + 1] / (h - 1) })
  }
  return targets
}

/** Compare positions in the original frames. No translation, scale fitting or mirroring.
 * Explicit corrections affect a single comparison, never the pose template or detector. */
export function poseDifference(
  doc: PoseDocument,
  detected: Point[],
  photoWidth: number,
  photoHeight: number,
  marks?: Corrections,
): PoseDifference {
  const w = doc?.canvas_width,
    h = doc?.canvas_height
  const targetValid = dimension(w) && dimension(h)
  const photoValid = dimension(photoWidth) && dimension(photoHeight)
  // Cross multiplication keeps exactly ±3% inside the accepted interval.
  const aspectMismatch =
    !targetValid || !photoValid || 100 * Math.abs(photoWidth * h - photoHeight * w) > 3 * photoHeight * w
  const result: PoseDifference = { points: [], available: 0, median: null, aspectMismatch }
  const targets = positionTargets(doc)
  result.available = targets.length
  if (!photoValid || !targets.length) return result

  // fromLandmarks also computes a neck from the shoulders. A missing or malformed
  // shoulder must not prevent comparison of the other joints.
  const observed =
    photoValid && Array.isArray(detected) && detected.length === 33
      ? fromLandmarks(
          Array.from({ length: 33 }, (_, i) => {
            const p = detected[i]
            return p && trusted(p.v) && inside(p.x) && inside(p.y) ? p : { x: 0, y: 0, v: 0 }
          }),
        )
      : []

  for (const { id, name, tx, ty } of targets) {
    const position = marks?.has(id) ? marks.get(id) : observed[id]?.v ? observed[id] : undefined
    if (!position || !inside(position.x) || !inside(position.y)) continue
    const { x, y } = position
    const dx = x - tx,
      dy = y - ty
    const error = Math.hypot(dx * w, dy * h) / Math.max(w, h)
    result.points.push({ id, name, x, y, tx, ty, dx, dy, error })
  }
  const n = result.points.length
  if (!aspectMismatch && n >= 4) {
    const errors = result.points.map((p) => p.error).sort((a, b) => a - b)
    const m = Math.floor(n / 2)
    result.median = n % 2 ? errors[m] : (errors[m - 1] + errors[m]) / 2
  }
  return result
}
