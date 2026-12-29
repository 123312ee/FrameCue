// Pin public model files by version AND digest to keep repeat builds reproducible.
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile, rename, rm } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

export const root = fileURLToPath(new URL('..', import.meta.url))
export const models = [
  [
    'matte.tflite',
    'image_segmenter/selfie_multiclass_256x256/float32/1/selfie_multiclass_256x256.tflite',
    'c6748b1253a99067ef71f7e26ca71096cd449baefa8f101900ea23016507e0e0',
  ],
  [
    'pose.task',
    'pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
    '59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a',
  ],
  [
    'objects.tflite',
    'object_detector/efficientdet_lite0/int8/1/efficientdet_lite0.tflite',
    '0720bf247bd76e6594ea28fa9c6f7c5242be774818997dbbeffc4da460c723bb',
  ],
  [
    'hands.task',
    'hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
    'fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1',
  ],
]
const digest = (data) => createHash('sha256').update(data).digest('hex')
export async function prepare() {
  const base = resolve(root, '.cache/models')
  await mkdir(base, { recursive: true })
  for (const [name, key, hash] of models) {
    const dst = resolve(base, name)
    const existing = await readFile(dst).catch(() => null)
    if (existing && digest(existing) === hash) continue
    if (process.env.FRAMECUE_OFFLINE === '1') throw new Error('Missing or invalid cached model: ' + name)
    const url = 'https://storage.googleapis.com/mediapipe-models/' + key
    console.log('Downloading', name)
    let raw
    // curl respects the OS proxy and certificate store when present.
    try {
      raw = execFileSync('curl', ['-fLsS', '--retry', '2', '--max-time', '160', url], {
        maxBuffer: 32 * 1024 * 1024,
      })
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
      const response = await fetch(url, { signal: AbortSignal.timeout(160000) })
      if (!response.ok) throw new Error('Download returned ' + response.status)
      raw = Buffer.from(await response.arrayBuffer())
    }
    if (digest(raw) !== hash) throw new Error('Model checksum mismatch: ' + name)
    const tmp = dst + '.' + process.pid + '.part'
    try {
      await writeFile(tmp, raw)
      await rename(tmp, dst)
    } finally {
      await rm(tmp, { force: true })
    }
  }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await prepare()
