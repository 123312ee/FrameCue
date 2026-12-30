import type { Pack } from './packs.ts'
import type { Template } from './templates.ts'
import { surface, layer } from './shot-guide.ts'
import { depthImage } from './pose3d-render.ts'
import { edges } from './skeleton.ts'
import { templateFrame } from './template-kit.ts'

// Same pose, camera and coordinate space as the template's control map.
// Omit the floor and props so the background cannot hide the limb paths.
// These teaching colours and the depth silhouette never enter the export.
export function templateDiagram(t: Template, pack: Pack) {
  const g = templateFrame(t, pack).guide()
  const { w, h, projection, doc } = g
  const { pixels, depth } = surface(
    { ...g, projection: { ...projection, underFloor: true } },
    false,
    true,
  )
  depthImage(depth, projection.screen, pixels)
  for (let i = 0; i < pixels.length; i += 4) {
    const z = pixels[i]
    if (!z) {
      pixels[i + 3] = 0
      continue
    }
    pixels[i] = 94 + z * 0.53
    pixels[i + 1] = 81 + z * 0.57
    pixels[i + 2] = 113 + z * 0.4
  }
  const c = layer(pixels, w, h)
  const pen = c.getContext('2d')!
  const person = doc.people[0]
  const body = person.pose_keypoints_2d
  const right = '#ac2954',
    left = '#006b75'
  const side = (i: number) =>
    i === 0 || i === 1
      ? '#654769'
      : (i >= 2 && i <= 4) || (i >= 8 && i <= 10) || i === 14 || i === 16
        ? right
        : left
  const width = Math.max(w, h) / 120
  pen.lineCap = 'round'
  function line(a: number[], i: number, j: number, color: string, scale: number) {
    if (!a[3 * i + 2] || !a[3 * j + 2]) return
    pen.beginPath()
    pen.moveTo(a[3 * i], a[3 * i + 1])
    pen.lineTo(a[3 * j], a[3 * j + 1])
    pen.strokeStyle = '#ffffffb8'
    pen.lineWidth = width * scale * 1.65
    pen.stroke()
    pen.strokeStyle = color
    pen.lineWidth = width * scale
    pen.stroke()
  }
  for (const [i, j] of edges) line(body, i, j, side(j), j >= 14 ? 0.5 : 1)
  for (const [hand, colour] of [
    [person.hand_left_keypoints_2d, left],
    [person.hand_right_keypoints_2d, right],
  ] as const)
    for (let i = 0; i < 20; i++) line(hand, i % 4 ? i : 0, i + 1, colour, 0.5)
  for (let i = 0; i < 18; i++) {
    if (!body[3 * i + 2]) continue
    pen.beginPath()
    pen.arc(body[3 * i], body[3 * i + 1], width * (i >= 14 ? 0.65 : 1.35), 0, Math.PI * 2)
    pen.fillStyle = side(i)
    pen.fill()
    pen.strokeStyle = '#fff'
    pen.lineWidth = width * 0.48
    pen.stroke()
  }
  c.setAttribute('role', 'img')
  c.setAttribute('aria-label', t.pose.name + ' · 模板关节投影')
  return c
}
