// Loaded by measure.py in an isolated, local Chromium page. No remote model service.
import { FilesetResolver, PoseLandmarker, HandLandmarker } from './vision_bundle.mjs'

import { scanBitmap } from './scan-preview.mjs'

const files = await FilesetResolver.forVisionTasks('/wasm')
const pose = await PoseLandmarker.createFromOptions(files, {
  baseOptions: { modelAssetPath: '/pose.task', delegate: 'CPU' },
  runningMode: 'IMAGE',
  numPoses: 2,
  minPoseDetectionConfidence: 0.36,
  minPosePresenceConfidence: 0.4,
})
const hands = await HandLandmarker.createFromOptions(files, {
  baseOptions: { modelAssetPath: '/hands.task', delegate: 'CPU' },
  runningMode: 'IMAGE',
  numHands: 4,
  minHandDetectionConfidence: 0.37,
  minHandPresenceConfidence: 0.43,
})
// Coordinates always come back in the EXIF-upright source frame, including retries on a
// rotated detector input. No rotation, resizing or compositing is applied to the source.
function run(image, turn, maxEdge) {
  const scale = Math.min(1, maxEdge / Math.max(image.naturalWidth, image.naturalHeight))
  const w = Math.round(image.naturalWidth * scale),
    h = Math.round(image.naturalHeight * scale)
  const c = document.createElement('canvas')
  c.width = turn % 2 ? h : w
  c.height = turn % 2 ? w : h
  const g = c.getContext('2d', { willReadFrequently: true })
  g.translate(c.width / 2, c.height / 2)
  g.rotate((turn * Math.PI) / 2)
  g.drawImage(image, -w / 2, -h / 2, w, h)
  const map = (p) => {
    const { x, y } = p
    const position = [
      [x, y],
      [y, 1 - x],
      [1 - x, 1 - y],
      [1 - y, x],
    ][turn]
    return position
  }
  const body = pose.detect(c)
  const hand = hands.detect(c)
  const legs = body.landmarks.map((row) =>
    row.map((p) => [...map(p), Number.isFinite(p.visibility) ? p.visibility : null]),
  )
  const fingers = hand.landmarks.map((row, i) => ({
    classifier: hand.handedness[i]?.[0]?.categoryName ?? null,
    handedness_score: hand.handedness[i]?.[0]?.score ?? null,
    points: row.map((p) => map(p)),
  }))
  return {
    cw_quarter_turns: turn,
    input_width: c.width,
    input_height: c.height,
    body: legs,
    hands: fingers,
  }
}
window.measure = async ({ url, turns, edge }) => {
  const im = new Image()
  const file = document.getElementById('source').files[0]
  const scan = /\.tiff?$/i.test(file.name)
  im.src = scan
    ? URL.createObjectURL(new Blob([scanBitmap(await file.arrayBuffer())], { type: 'image/bmp' }))
    : url
  try {
    await im.decode()
  } finally {
    if (scan) URL.revokeObjectURL(im.src)
  }
  const samples = turns.map((turn) => run(im, turn, edge))
  if (!samples[0].body.length && samples.length === 1) {
    for (const n of [1, 3, 2]) samples.push(run(im, n, edge))
  }
  return { width: im.naturalWidth, height: im.naturalHeight, samples }
}
