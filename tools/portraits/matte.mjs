// Optional local prepress. Writes masks only. All full-canvas cutouts are exported
// from the original RGB channels after review, never from a pre-existing thumbnail.
import * as ort from 'onnxruntime-node'
import sharp from 'sharp'
import { createHash } from 'node:crypto'
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
const specs = {
  biref: {
    sha256: '5600024376f572a557870a5eb0afb1e5961636bef4e1e22132025467d0f03333',
    size: 1024,
    mean: [0.485, 0.456, 0.406],
    std: [0.229, 0.224, 0.225],
  },
  isnet: {
    sha256: '60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a',
    size: 1024,
    scale: 1,
  },
  modnet: {
    sha256: '07c308cf0fc7e6e8b2065a12ed7fc07e1de8febb7dc7839d7b7f15dd66584df9',
    size: 640,
    scale: 2,
  },
}
const [input, output, model, kind = 'isnet'] = process.argv.slice(2)
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex')
const spec = specs[kind]
if (!spec || !model || sha(readFileSync(model)) !== spec.sha256)
  throw Error('Verify the ONNX model version and digest')
const network = await ort.InferenceSession.create(model, {
  // Keep BiRefNet's large intermediate tensors out of the long-lived CPU arena.
  ...(kind === 'biref' ? { enableCpuMemArena: false, enableMemPattern: false } : {}),
  intraOpNumThreads: 2,
  interOpNumThreads: 1,
  executionProviders: ['cpu'],
})
sharp.concurrency(1)
sharp.cache(false)
mkdirSync(output, { recursive: true })
const dim = spec.size,
  n = dim * dim
for (const row of JSON.parse(readFileSync(input, 'utf8'))) {
  const file = readFileSync(row.path)
  const digest = sha(file)
  if (row.sha256 && digest !== row.sha256) throw Error('Source changed ' + row.path)
  const target = join(output, digest + '-' + kind + '.png')
  if (existsSync(target)) continue
  const p = sharp(file, { limitInputPixels: 65e6 }).autoOrient().removeAlpha().toColourspace('srgb')
  const metadata = await p.metadata()
  const { width, height } = metadata.autoOrient
  const { data, info } = await p
    .resize(dim, dim, { fit: 'fill' })
    .raw()
    .toBuffer({ resolveWithObject: true })
  if (info.channels !== 3) throw Error('Expected three color channels')
  const inputTensor = new Float32Array(3 * n)
  for (let i = 0; i < n; i++)
    for (let c = 0; c < 3; c++)
      inputTensor[c * n + i] = spec.mean
        ? (data[3 * i + c] / 255 - spec.mean[c]) / spec.std[c]
        : (data[3 * i + c] / 255 - 0.5) * spec.scale
  const feed = new ort.Tensor('float32', inputTensor, [1, 3, dim, dim])
  const inference = await network.run({ [network.inputNames[0]]: feed })
  const values = inference[network.outputNames[0]].data
  if (values.length !== n) throw Error('Unexpected output plane')
  let lo = Infinity,
    hi = -Infinity
  for (const x of values) {
    lo = Math.min(lo, x)
    hi = Math.max(hi, x)
  }
  const sigmoid = lo < -0.001 || hi > 1.001
  const mask = Buffer.alloc(n)
  for (let i = 0; i < n; i++) {
    const prob = sigmoid ? 1 / (1 + Math.exp(-values[i])) : values[i]
    mask[i] = Math.max(0, Math.min(255, Math.round((prob - 0.012) * 261)))
  }
  const result = await sharp(mask, { raw: { width: dim, height: dim, channels: 1 } })
    .resize(width, height, { fit: 'fill', kernel: 'cubic' })
    .toColourspace('b-w')
    .png({ compressionLevel: 3 })
    .toBuffer()
  writeFileSync(target, result, { flag: 'wx' })
  console.log(row.local_id || row.id || digest.slice(0, 12), width, height, result.length)
  feed.dispose()
  for (const value of Object.values(inference)) value.dispose()
}
await network.release()
