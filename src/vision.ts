import {
  FilesetResolver,
  HandLandmarker,
  ImageSegmenter,
  ObjectDetector,
  PoseLandmarker,
} from '@mediapipe/tasks-vision'
import { asset } from './assets.ts'
import {
  type Point,
  type Detection,
  type Report,
  describePose,
  scenePalette,
  contactDistance,
  contactRadius,
  label,
  areaLabel,
  coarseGesture,
} from './observations.ts'
type ModelSet = { object: ObjectDetector; pose: PoseLandmarker; hand: HandLandmarker }
let pending: Promise<ModelSet> | undefined
let idle: number | undefined
let busy = false
async function resources() {
  const simd = await FilesetResolver.isSimdSupported()
  const prefix = 'vision/vision_wasm_' + (simd ? '' : 'nosimd_') + 'internal'
  const wasm = { wasmLoaderPath: asset(prefix + '.js'), wasmBinaryPath: asset(prefix + '.wasm') }
  async function opts(file: string) {
    const res = await fetch(asset('vision/' + file))
    if (!res.ok) throw Error('模型文件未就绪')
    return { modelAssetBuffer: new Uint8Array(await res.arrayBuffer()), delegate: 'CPU' as const }
  }
  return { wasm, opts }
}
async function openPose({ wasm, opts }: Awaited<ReturnType<typeof resources>>) {
  return PoseLandmarker.createFromOptions(wasm, {
    baseOptions: await opts('pose.task'),
    runningMode: 'IMAGE',
    numPoses: 3,
    minPoseDetectionConfidence: 0.43,
    minPosePresenceConfidence: 0.45,
  })
}
function landmarks(pose: PoseLandmarker, input: HTMLCanvasElement): Point[][] {
  return pose
    .detect(input)
    .landmarks.map((row) => row.map(({ x, y, visibility }) => ({ x, y, v: visibility ?? 1 })))
}
// The result check needs only the local body model. Do not start the
// accessory detector or send the photo to a model server.
export async function measureResult(image: HTMLImageElement) {
  await image.decode()
  const k = Math.min(1, 1440 / Math.max(image.naturalWidth, image.naturalHeight))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.naturalWidth * k))
  canvas.height = Math.max(1, Math.round(image.naturalHeight * k))
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
  const pose = await openPose(await resources())
  try {
    return pose
      .detect(canvas)
      .landmarks.map((row) => row.map(({ x, y, visibility }) => ({ x, y, v: visibility ?? 0 })))
  } finally {
    pose.close()
  }
}
async function openModels(progress: (text: string) => void) {
  const files = await resources()
  const { wasm, opts } = files
  let object: ObjectDetector | undefined, pose: PoseLandmarker | undefined
  try {
    progress('读取物品模型')
    object = await ObjectDetector.createFromOptions(wasm, {
      baseOptions: await opts('objects.tflite'),
      runningMode: 'IMAGE',
      scoreThreshold: 0.3,
      maxResults: 18,
    })
    progress('读取姿势模型')
    pose = await openPose(files)
    progress('读取手部模型')
    const hand = await HandLandmarker.createFromOptions(wasm, {
      baseOptions: await opts('hands.task'),
      runningMode: 'IMAGE',
      numHands: 4,
      minHandDetectionConfidence: 0.4,
      minHandPresenceConfidence: 0.48,
    })
    return { object, pose, hand }
  } catch (e) {
    object?.close()
    pose?.close()
    throw e
  }
}
function release(models: ModelSet) {
  if (busy) return
  pending = undefined
  models.pose.close()
  models.object.close()
  models.hand.close()
}
const frame = () => new Promise<void>((r) => setTimeout(r, 22))
export async function inspect(
  input: HTMLCanvasElement,
  progress: (text: string) => void = () => {},
): Promise<Report> {
  if (busy) throw Error('上一张图片仍在解析')
  const palette = scenePalette(input)
  busy = true
  clearTimeout(idle)
  try {
    const width = input.width,
      height = input.height
    pending ??= openModels(progress).catch((err) => {
      pending = undefined
      throw err
    })
    const kit = await pending
    try {
      progress('定位画面中的物品')
      await frame()
      const detected = kit.object.detect(input).detections
      const boxes: Detection[] = []
      for (const det of detected) {
        const cat = det.categories[0],
          b = det.boundingBox
        if (!b || !cat) continue
        const type = cat.categoryName || cat.displayName
        if (!type) continue
        const rect = [b.originX / width, b.originY / height, b.width / width, b.height / height] as [
          number,
          number,
          number,
          number,
        ]
        const [x, y, w, h] = rect
        boxes.push({
          type,
          name: label(type),
          score: cat.score,
          box: rect,
          position: areaLabel(x + w / 2, y + h / 2),
          near: false,
        })
      }
      progress('分析肩、肘、腕和腿部姿势')
      await frame()
      const poses = landmarks(kit.pose, input)
      const area = (row: Point[]) =>
        Math.abs(row[11].x - row[12].x) * Math.abs((row[23].y + row[24].y - row[11].y - row[12].y) / 2)
      poses.sort((a, b) => area(b) - area(a))
      progress('检查手指和道具的相对位置')
      await frame()
      const hands = kit.hand
        .detect(input)
        .landmarks.map((row) => row.map(({ x, y }) => ({ x, y, v: 1 })))
      const contacts = [
        ...hands.flatMap((h) => [h[0], h[8], h[12], h[9]]),
        ...poses.flatMap((p) => p.slice(15, 17)),
      ]
      const canHold = [
        'cup',
        'wine glass',
        'bottle',
        'book',
        'cell phone',
        'suitcase',
        'fork',
        'spoon',
        'banana',
        'apple',
        'orange',
        'handbag',
        'sports ball',
        'umbrella',
        'tennis racket',
        'remote',
        'scissors',
        'toothbrush',
        'baseball bat',
        'baseball glove',
        'knife',
        'frisbee',
        'donut',
        'sandwich',
        'hot dog',
      ]
      for (const b of boxes) {
        b.near =
          canHold.includes(b.type) &&
          contacts.some((p) => contactDistance(p, b, width / height) < contactRadius)
      }
      const action = poses[0]
        ? describePose(
            poses[0],
            width / height,
            boxes.filter((b) => b.score >= 0.5),
          )
        : null
      return {
        palette,
        boxes,
        poses,
        hands,
        action,
        gestures: hands.map((h) => coarseGesture(h, width / height)),
      }
    } finally {
      idle = window.setTimeout(() => release(kit), 150000)
    }
  } catch (error) {
    const graphics = /webgl|activeTexture|GLctx|context lost/i.test(String(error))
    const unavailable = graphics
      ? '此设备的 WebGL 不可用，请检查硬件加速。'
      : '本地识别模型未加载，请检查离线文件。'
    return { palette, boxes: [], poses: [], hands: [], action: null, gestures: [], unavailable }
  } finally {
    busy = false
  }
}
export async function decode(file: File): Promise<HTMLCanvasElement> {
  if (file.size > 24 * 1024 * 1024) throw Error('每张图片最大 24 MB')
  if (!['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(file.type))
    throw Error('请选择 JPG、PNG、WebP 或 AVIF 图片')
  const blobURL = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = blobURL
    try {
      await img.decode()
    } catch {
      throw Error('无法解码该文件，请检查图片格式')
    }
    const w = img.naturalWidth,
      h = img.naturalHeight,
      scale = Math.min(1, 1440 / Math.max(w, h))
    if (Math.min(w, h) < 48 || w * h > 55_000_000)
      throw Error('图片尺寸不合适，请使用边长至少 48 像素、总像素低于 5500 万的图片')
    const c = document.createElement('canvas')
    c.width = Math.round(w * scale)
    c.height = Math.round(h * scale)
    c.getContext('2d', { willReadFrequently: true })!.drawImage(img, 0, 0, c.width, c.height)
    return c
  } finally {
    URL.revokeObjectURL(blobURL)
  }
}

// The background channel excludes hair, skin, clothes and accessories.
// Copy it before closing the graph. The rest of the editor only needs a matte.
export async function separate(input: HTMLCanvasElement) {
  const { wasm, opts } = await resources()
  const net = await ImageSegmenter.createFromOptions(wasm, {
    baseOptions: await opts('matte.tflite'),
    outputConfidenceMasks: true,
  })
  try {
    const res = net.segment(input)
    try {
      const bg = res.confidenceMasks?.[0]
      if (!bg || bg.width !== input.width || bg.height !== input.height) throw Error('无法识别人物')
      return bg.getAsFloat32Array().slice()
    } finally {
      res.close()
    }
  } finally {
    net.close()
  }
}

export function matte(input: HTMLCanvasElement, background: Float32Array, threshold = 0.5) {
  const { width, height } = input
  const data = input.getContext('2d')!.getImageData(0, 0, width, height)
  for (let i = 0; i < background.length; i++) {
    const k = Math.min(1, Math.max(0, (threshold - background[i]) * 2.6 + 0.5))
    data.data[i * 4 + 3] *= k * k * (3 - 2 * k)
  }
  const out = input.cloneNode() as HTMLCanvasElement
  out.getContext('2d')!.putImageData(data, 0, 0)
  return out
}
