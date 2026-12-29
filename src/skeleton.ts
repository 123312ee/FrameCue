import { ratios } from './catalog.ts'
import { studioJoints } from './drawing.ts'
import type { Point } from './observations.ts'
import type { Recipe } from './engine.ts'

/** COCO body order as read by OpenPose editors. An empty triple means unobserved. */
export function fromLandmarks(points: Point[]) {
  if (points.length < 33) throw Error('需要 33 个人体关键点')
  const p = points[11],
    q = points[12]
  const neck = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, v: Math.min(p.v, q.v) }
  return [0, -1, 12, 14, 16, 11, 13, 15, 24, 26, 28, 23, 25, 27, 5, 2, 8, 7].map((i) =>
    i < 0 ? neck : points[i],
  )
}
export function poseDocument(points: Point[], width: number, height: number) {
  if (
    points.length !== 18 ||
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1 ||
    width > 4096 ||
    height > 4096
  )
    throw Error('无效的姿势画幅')
  const triples = (list: Point[]) =>
    list.flatMap(({ x, y, v }) =>
      x >= 0 && x <= 1 && y >= 0 && y <= 1 && v >= 0.55
        ? [
            Math.round(x * (width - 1) * 100) / 100,
            Math.round(y * (height - 1) * 100) / 100,
            Math.round(Math.min(v, 1) * 1000) / 1000,
          ]
        : [0, 0, 0],
    )
  const hand = (i: number) => {
    const hand = (points[i] as Point & { hand?: Point[] }).hand
    return hand?.length === 21 ? triples(hand) : []
  }
  return {
    version: 1.3,
    canvas_width: width,
    canvas_height: height,
    people: [
      {
        pose_keypoints_2d: triples(points),
        face_keypoints_2d: [],
        hand_left_keypoints_2d: hand(7),
        hand_right_keypoints_2d: hand(4),
      },
    ],
  }
}
export function studioPose(r: Recipe) {
  const [a, b] = ratios[r.ratio].split(':').map(Number)
  const z = Math.floor(1024 / Math.max(a, b) / 8) * 8
  return poseDocument(studioJoints(r), a * z, b * z)
}
export type PoseDocument = ReturnType<typeof poseDocument>
/** Some editors display only points with confidence exactly equal to 1.
 * Convert a copy. Never synthesize a location for an unobserved point. */
export function binaryPose(doc: PoseDocument) {
  const copy = structuredClone(doc)
  for (const person of copy.people) {
    for (const v of [
      person.pose_keypoints_2d,
      person.hand_left_keypoints_2d,
      person.hand_right_keypoints_2d,
    ])
      for (let i = 2; i < v.length; i += 3) v[i] = v[i] >= 0.55 ? 1 : 0
  }
  return copy
}
const edges = [
  [1, 2],
  [1, 5],
  [2, 3],
  [3, 4],
  [5, 6],
  [6, 7],
  [1, 8],
  [8, 9],
  [9, 10],
  [1, 11],
  [11, 12],
  [12, 13],
  [1, 0],
  [0, 14],
  [14, 16],
  [0, 15],
  [15, 17],
]
const palette = [
  '#ff0000',
  '#ff5500',
  '#ffaa00',
  '#ffff00',
  '#aaff00',
  '#55ff00',
  '#00ff00',
  '#00ff55',
  '#00ffaa',
  '#00ffff',
  '#00aaff',
  '#0055ff',
  '#0000ff',
  '#5500ff',
  '#aa00ff',
  '#ff00ff',
  '#ff00aa',
  '#ff0055',
]
export function renderSkeleton(doc: PoseDocument) {
  const c = document.createElement('canvas')
  c.width = doc.canvas_width
  c.height = doc.canvas_height
  const pen = c.getContext('2d')!
  pen.fillStyle = '#000'
  pen.fillRect(0, 0, c.width, c.height)
  const a = doc.people[0].pose_keypoints_2d
  const radius = Math.max(2, Math.min(c.width, c.height) / 105)
  pen.lineWidth = radius * 2
  pen.lineCap = 'round'
  pen.globalAlpha = 0.66
  edges.forEach(([u, v], i) => {
    if (!a[u * 3 + 2] || !a[v * 3 + 2]) return
    pen.strokeStyle = palette[i]
    pen.beginPath()
    pen.moveTo(a[3 * u], a[3 * u + 1])
    pen.lineTo(a[3 * v], a[3 * v + 1])
    pen.stroke()
  })
  pen.globalAlpha = 1
  for (let i = 0; i < 18; i++) {
    if (!a[i * 3 + 2]) continue
    pen.beginPath()
    pen.fillStyle = palette[i]
    pen.arc(a[3 * i], a[3 * i + 1], radius, 0, Math.PI * 2)
    pen.fill()
  }
  for (const hand of [doc.people[0].hand_left_keypoints_2d, doc.people[0].hand_right_keypoints_2d]) {
    if (hand?.length !== 63) continue
    pen.lineWidth = Math.max(1, radius * 0.36)
    for (let j = 0; j < 20; j++) {
      const a = j % 4 ? j * 3 : 0,
        b = (j + 1) * 3
      if (!hand[a + 2] || !hand[b + 2]) continue
      pen.strokeStyle = 'hsl(' + 18 * j + ' 100% 50%)'
      pen.beginPath()
      pen.moveTo(hand[a], hand[a + 1])
      pen.lineTo(hand[b], hand[b + 1])
      pen.stroke()
      pen.fillStyle = '#0000ff'
      pen.beginPath()
      pen.arc(hand[b], hand[b + 1], Math.max(0.75, radius * 0.26), 0, Math.PI * 2)
      pen.fill()
    }
  }
  return c
}
