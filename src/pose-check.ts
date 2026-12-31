import type { Point } from './observations.ts'
import { fromLandmarks, type PoseDocument } from './skeleton.ts'

// The same transform drives both the generated control PNG and the check
// against the returned frame, including any letterboxing on narrow shots.
export function controlFrame(map: PoseDocument, width: number, height: number) {
  const scale = Math.min(width / map.canvas_width, height / map.canvas_height)
  const w = map.canvas_width * scale,
    h = map.canvas_height * scale
  return { scale, w, h, x: (width - w) / 2, y: (height - h) / 2 }
}
const joints = [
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
// A cropped person may be detected upside down. Compare directions, never
// swap sides or rotate the measurement to improve a score. With either end
// hidden or foreshortened, the axis does not support a decision.
export function directionConflict(
  points: { name: string; target: number[]; observed: number[] }[],
  short: number,
) {
  const axis = (kind: 'target' | 'observed') => {
    const [ls, rs, la, ra] = ['左肩', '右肩', '左踝', '右踝'].map(
      (n) => points.find((p) => p.name === n)?.[kind],
    )
    if (!ls || !rs || !la || !ra) return
    const x = (la[0] + ra[0] - ls[0] - rs[0]) / 2,
      y = (la[1] + ra[1] - ls[1] - rs[1]) / 2
    const length = Math.hypot(x, y)
    if (!Number.isFinite(length) || length < 0.4 * short) return
    return [x / length, y / length]
  }
  const ref = axis('target'),
    result = axis('observed')
  if (!ref || !result) return null
  return ref[0] * result[0] + ref[1] * result[1] < -0.65
}
function visibleReference(map: PoseDocument, j: number) {
  const ref = map.people[0].pose_keypoints_2d
  const x = ref[j * 3],
    y = ref[j * 3 + 1],
    v = ref[j * 3 + 2]
  return (
    Number.isFinite(v) &&
    v >= 0.55 &&
    Number.isFinite(x) &&
    x >= 0 &&
    x < map.canvas_width &&
    Number.isFinite(y) &&
    y >= 0 &&
    y < map.canvas_height
  )
}

export function hasComparablePose(map?: PoseDocument): map is PoseDocument {
  return (
    !!map &&
    map.people.length === 1 &&
    Number.isSafeInteger(map.canvas_width) &&
    Number.isSafeInteger(map.canvas_height) &&
    joints.some((_, i) => visibleReference(map, i + 2))
  )
}

export type ReferenceKind = 'photo' | 'studio' | 'template' | 'import'
export function comparePose(
  map: PoseDocument,
  people: Point[][],
  width: number,
  height: number,
  reference: ReferenceKind = 'photo',
) {
  if (!people.length) throw Error('未检出人物。请对照原图检查遮挡或裁切。')
  if (people.length !== 1) throw Error('检出多个人物，无法自动选择要对照的人。')
  return compareMeasured(
    map,
    fromLandmarks(people[0]).slice(2, 14),
    width,
    height,
    reference,
    'MediaPipe',
  )
}
// Use the project's pinned wholebody.mjs output. SimCC peaks and MediaPipe
// visibility are different quantities. There is no per-joint model selection.
export const wholeBodyHash = 'bd033156e5104c4f5d2edfe0453e02661e30a2f3da453ec93c8764d561b83054'
const wholeIndices = [6, 8, 10, 5, 7, 9, 12, 14, 16, 11, 13, 15]
export function independentPose(
  map: PoseDocument,
  raw: string,
  sha: string,
  width: number,
  height: number,
  reference: ReferenceKind,
) {
  if (raw.length > 1024 * 1024) throw Error('复测文件过大，请使用单张成图的原始 JSON。')
  const row = JSON.parse(raw)
  if (!/^[a-f0-9]{64}$/.test(sha) || row?.sha256 !== sha || row.width !== width || row.height !== height)
    throw Error('文件与当前成图的 SHA-256 或画幅不符。')
  if (
    row.model?.sha256 !== wholeBodyHash ||
    row.model?.name !== 'OpenMMLab RTMW-dw-x-l' ||
    row.model?.version !== 'simcc-cocktail14_270e-384x288_20231122' ||
    !Array.isArray(row.samples)
  )
    throw Error('请使用项目指定的 RTMW 版本。')
  const views = row.samples.filter((s: { cw_quarter_turns: number }) => s?.cw_quarter_turns === 0)
  const input = views[0]
  if (
    views.length !== 1 ||
    input.pose_region_px != null ||
    input.input_width !== 288 ||
    input.input_height !== 384 ||
    !Array.isArray(input.points) ||
    input.points.length !== 133 ||
    !input.points.every(
      (pt: unknown) => Array.isArray(pt) && pt.length === 3 && pt.every(Number.isFinite),
    )
  )
    throw Error('需要未裁切且方向正常的全幅 133 点复测数据。')
  const measured = wholeIndices.map((i) => {
    const [x, y, v] = input.points[i]
    return { x, y, v }
  })
  return compareMeasured(map, measured, width, height, reference, 'RTMW')
}

function compareMeasured(
  map: PoseDocument,
  measured: Point[],
  width: number,
  height: number,
  reference: ReferenceKind,
  detector: 'MediaPipe' | 'RTMW',
) {
  if (!hasComparablePose(map)) throw Error('没有可可靠对照的同侧关节。请检查参考骨架。')
  const rtmw = detector === 'RTMW'
  const threshold = rtmw ? 2.6 : 0.55
  const ref = map.people[0].pose_keypoints_2d
  // Transferred and imported guides are letterboxed. Studio images use canvas.drawImage over the
  // entire output, including short-edge rounding to ComfyUI's eight-pixel grid.
  const frame = controlFrame(map, width, height)
  const sx = reference !== 'studio' ? frame.scale : width / map.canvas_width
  const sy = reference !== 'studio' ? frame.scale : height / map.canvas_height
  const short = Math.min(width, height)
  const excluded: { name: string; reason: 'reference' | 'detection' | 'both' }[] = []
  const points = joints
    .flatMap((name, i) => {
      const j = i + 2,
        p = measured[i]
      const visible = visibleReference(map, j)
      const found =
        p &&
        Number.isFinite(p.v) &&
        p.v >= threshold &&
        Number.isFinite(p.x) &&
        p.x >= 0 &&
        p.x <= 1 &&
        Number.isFinite(p.y) &&
        p.y >= 0 &&
        p.y <= 1
      if (!visible || !found) {
        excluded.push({ name, reason: visible ? 'detection' : found ? 'reference' : 'both' })
        return []
      }
      const x = ref[3 * j] * sx + (reference !== 'studio' ? frame.x : 0),
        y = ref[3 * j + 1] * sy + (reference !== 'studio' ? frame.y : 0)
      const u = p.x * width,
        v = p.y * height
      const distance = Math.hypot(x - u, y - v)
      return [
        {
          name,
          target: [x, y],
          observed: [u, v],
          ...(rtmw ? { simcc_peak: p.v } : { visibility: p.v }),
          distance_px: distance,
          short_edge_fraction: distance / short,
        },
      ]
    })
    .sort((a, b) => b.distance_px - a.distance_px)
  if (!points.length) throw Error('没有可可靠对照的同侧关节。请直接对照原片，或换用全身照。')
  const median =
    (points[Math.floor((points.length - 1) / 2)].distance_px +
      points[Math.floor(points.length / 2)].distance_px) /
    2
  return {
    width,
    height,
    axes: 'top-left origin, x right, y down, pixels',
    reference,
    detector,
    ...(rtmw ? { min_simcc_peak: threshold } : { min_visibility: threshold }),
    direction_conflict: directionConflict(points, short),
    median_px: median,
    within_5pct: points.filter((p) => p.short_edge_fraction < 0.05).length,
    points,
    excluded,
  }
}

// Compare two detections of one already verified image. Each observation must
// be from a joint accepted by both detectors. Never merge scores or coordinates.
type Observations = Pick<ReturnType<typeof comparePose>, 'width' | 'height'> & {
  points: { name: string; observed: number[] }[]
}
export function detectorDifferences(a: Observations, b: Observations) {
  if (a.width !== b.width || a.height !== b.height) throw Error('两次测量的画幅不一致。')
  const tolerance_px = Math.min(a.width, a.height) * 0.05
  const points = a.points
    .flatMap(({ name, observed: [x, y] }) => {
      const other = b.points.find((p) => p.name === name)
      if (!other) return []
      const [u, v] = other.observed
      return [{ name, distance_px: Math.hypot(u - x, v - y) }]
    })
    .sort((x, y) => y.distance_px - x.distance_px)
  return { tolerance_px, points }
}
