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
export function comparePose(map: PoseDocument, people: Point[][], width: number, height: number) {
  if (!people.length) throw Error('未检出人物。请对照原图检查遮挡或裁切。')
  if (people.length !== 1) throw Error('检出多个人物，无法自动选择要对照的人。')
  const measured = fromLandmarks(people[0])
  const ref = map.people[0].pose_keypoints_2d
  const frame = controlFrame(map, width, height)
  const short = Math.min(width, height)
  const points = joints
    .flatMap((name, i) => {
      const j = i + 2,
        p = measured[j]
      if (!(ref[j * 3 + 2] >= 0.55 && p.v >= 0.55 && p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1))
        return []
      const x = ref[3 * j] * frame.scale + frame.x,
        y = ref[3 * j + 1] * frame.scale + frame.y
      const u = p.x * width,
        v = p.y * height
      const distance = Math.hypot(x - u, y - v)
      return [
        {
          name,
          target: [x, y],
          observed: [u, v],
          visibility: p.v,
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
    min_visibility: 0.55,
    median_px: median,
    within_5pct: points.filter((p) => p.short_edge_fraction < 0.05).length,
    points,
  }
}
