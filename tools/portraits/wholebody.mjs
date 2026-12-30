// Optional independent detector for hard poses. The 133 output positions and scores
// are measured on the real photo, never inferred from the text or a different frame.
import { region, toOriginal, poseFilename } from './poseFrame.mjs'
import * as ort from 'onnxruntime-node'
import sharp from 'sharp'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
const [input, out, modelPath, turns = '0,1,3'] = process.argv.slice(2)
const sha = (b) => createHash('sha256').update(b).digest('hex')
const checksum = 'bd033156e5104c4f5d2edfe0453e02661e30a2f3da453ec93c8764d561b83054'
if (!modelPath || sha(readFileSync(modelPath)) !== checksum) throw Error('Verify RTMW model and digest')
const model = {
  name: 'OpenMMLab RTMW-dw-x-l',
  version: 'simcc-cocktail14_270e-384x288_20231122',
  sha256: checksum,
  normalization: 'RGB (pixel - [123.675,116.28,103.53]) / [58.395,57.12,57.375]',
  decode:
    'COCO WholeBody 133. Peaks of the two SimCC responses with split ratio 2. Score is the smaller peak, not a calibrated probability.',
}
const session = await ort.InferenceSession.create(modelPath, {
  intraOpNumThreads: 2,
  interOpNumThreads: 1,
  executionProviders: ['cpu'],
  logSeverityLevel: 3,
})
const [w, h] = [288, 384]
const scale = 2
const peak = (plane, n, i) => {
  const data = plane.subarray(n * i, n * (i + 1))
  let j = 0
  for (let k = 1; k < n; k++) if (data[k] > data[j]) j = k
  return [j / scale, data[j]]
}
sharp.cache(false)
sharp.concurrency(1)
mkdirSync(out, { recursive: true })
// The workbench saves its original result as PNG. Accept one explicit file
// as well as the existing list of reviewed images. Never alter the input.
const sources = /\.png$/i.test(input)
  ? [{ path: input, local_id: 'result' }]
  : JSON.parse(readFileSync(input, 'utf8'))
for (const row of sources) {
  const img = readFileSync(row.path),
    hash = sha(img)
  if (row.sha256 && row.sha256 !== hash) throw Error('Image checksum')
  if (row.pose_region_px != null && row.sha256 !== hash)
    throw Error('Detection window requires original SHA-256')
  const file = join(out, poseFilename(hash, row.pose_region_px))
  if (existsSync(file)) continue
  const {
    autoOrient: { width: W, height: H },
  } = await sharp(img).metadata()
  const crop = region(row.pose_region_px, W, H)
  const samples = []
  for (const t of turns.split(',').map(Number)) {
    if (![0, 1, 2, 3].includes(t)) throw Error('Bad view')
    // Orthogonal turns are done on the reduced image, independently of the original
    // EXIF transform. Save the rounded resize and padding actually used for decoding.
    const vw = t % 2 ? crop.height : crop.width,
      vh = t % 2 ? crop.width : crop.height,
      k = Math.min(w / vw, h / vh) / 1.18
    const dw = Math.max(1, Math.round(vw * k)),
      dh = Math.max(1, Math.round(vh * k))
    const left = Math.floor((w - dw) / 2),
      top = Math.floor((h - dh) / 2)
    const pixels = sharp(img).autoOrient()
    if (row.pose_region_px) pixels.extract(crop)
    const { data, info } = await pixels
      .removeAlpha()
      .toColourspace('srgb')
      .resize(t % 2 ? dh : dw, t % 2 ? dw : dh, { fit: 'fill' })
      .raw()
      .toBuffer({ resolveWithObject: true })
    const rgb = await sharp(data, { raw: info })
      .rotate(t * 90)
      .extend({ left, top, bottom: h - top - dh, right: w - left - dw, background: 'black' })
      .raw()
      .toBuffer()
    if (rgb.length !== w * h * 3) throw Error('Bad detector input')
    const feed = new Float32Array(w * h * 3)
    const mean = [123.675, 116.28, 103.53],
      std = [58.395, 57.12, 57.375]
    for (let c = 0; c < 3; c++)
      for (let i = 0; i < w * h; i++) feed[c * w * h + i] = (rgb[i * 3 + c] - mean[c]) / std[c]
    const tensor = new ort.Tensor('float32', feed, [1, 3, h, w])
    const output = await session.run({ input: tensor })
    if (output.simcc_x.dims[1] !== 133 || output.simcc_y.dims[1] !== 133)
      throw Error('Unexpected RTMW format')
    const points = Array.from({ length: 133 }, (_, i) => {
      const [a, sx] = peak(output.simcc_x.data, w * scale, i)
      const [b, sy] = peak(output.simcc_y.data, h * scale, i)
      const x = (a - left) / dw,
        y = (b - top) / dh
      const xy = toOriginal(x, y, t, crop, W, H)
      // Padding is not photographic evidence. Keep the peak but do not promote
      // padding to a point on the neighbouring background of a larger frame.
      if (row.pose_region_px && (x < 0 || y < 0 || x > 1 || y > 1)) return [null, null, Math.min(sx, sy)]
      return [...xy, Math.min(sx, sy)]
    })
    samples.push({
      ...(row.pose_region_px ? { pose_region_px: row.pose_region_px } : {}),
      cw_quarter_turns: t,
      input_width: w,
      input_height: h,
      dw,
      dh,
      left,
      top,
      points,
    })
    tensor.dispose()
    for (const value of Object.values(output)) value.dispose()
  }
  writeFileSync(file, JSON.stringify({ model, width: W, height: H, sha256: hash, samples }), {
    flag: 'wx',
  })
  console.log(
    row.local_id || row.id,
    hash.slice(0, 8),
    samples.map((a) => a.points.slice(0, 17).filter((x) => x[2] >= 0.5).length).join('/'),
  )
}
await session.release()
