type Size = { width: number; height: number }
type Format = 'png' | 'jpeg' | 'webp'
class InvalidImage extends Error {}
function invalid(message = '图片不完整或已损坏，请重新下载。'): never {
  throw new InvalidImage(message)
}

function size(width: number, height: number): Size {
  if (!width || !height) invalid()
  if (Math.max(width, height) > 8192 || width * height > 24_000_000)
    invalid('请选长边不超过 8192、总像素不超过 2400 万的图片。')
  return { width, height }
}

const animated = '暂不支持动图，请导入单张静态图片。'
const tag = (d: DataView, p: number) =>
  String.fromCharCode(d.getUint8(p), d.getUint8(p + 1), d.getUint8(p + 2), d.getUint8(p + 3))

// Read container headers before letting the browser allocate pixels. Skip compressed
// payloads, keep a small read window, and bound the work on malformed chunk chains.
async function inspect(file: File): Promise<Size & { format: Format }> {
  let base = 0,
    buffer = new ArrayBuffer(0),
    budget = 8192
  async function at(p: number, n: number) {
    if (p < 0 || p + n > file.size || --budget < 0) invalid()
    if (p < base || p + n > base + buffer.byteLength) {
      base = p
      buffer = await file.slice(p, p + 65536).arrayBuffer()
    }
    return new DataView(buffer, p - base)
  }
  const head = await at(0, 12)
  if (head.getUint32(0) === 0x89504e47 && head.getUint32(4) === 0x0d0a1a0a) {
    const header = await at(8, 25)
    if (header.getUint32(0) !== 13 || tag(header, 4) !== 'IHDR') invalid()
    const dims = size(header.getUint32(8), header.getUint32(12))
    let pixels = false
    for (let p = 33; p < file.size; ) {
      const chunk = await at(p, 12)
      const name = tag(chunk, 4),
        length = chunk.getUint32(0)
      p += length + 12
      if (name === 'acTL' || name === 'fcTL' || name === 'fdAT') invalid(animated)
      if (name === 'IHDR') invalid()
      if (name === 'IDAT' && length) pixels = true
      if (name === 'IEND') {
        if (length || !pixels || p !== file.size) invalid()
        return { format: 'png', ...dims }
      }
    }
    invalid()
  }

  if (head.getUint16(0) === 0xffd8) {
    let dims: Size | undefined
    for (let p = 2; p < file.size; ) {
      const block = await at(p, 4)
      if (block.getUint8(0) !== 0xff) invalid()
      const marker = block.getUint8(1)
      if (marker === 0xff) {
        p++
        continue
      }
      if (!marker || marker === 0xd8 || marker === 0xd9) invalid()
      const length = block.getUint16(2)
      if (length < 2 || p + 2 + length > file.size - 2) invalid()
      // SOF markers, excluding the table and extension markers.
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        if (dims || length < 8) invalid()
        const frame = await at(p, 10)
        dims = size(frame.getUint16(7), frame.getUint16(5))
      }
      if (marker === 0xda) {
        if (!dims || length < 6 || (await at(file.size - 2, 2)).getUint16(0) !== 0xffd9) invalid()
        return { format: 'jpeg', ...dims }
      }
      p += 2 + length
    }
    invalid()
  }

  if (tag(head, 0) === 'RIFF' && tag(head, 8) === 'WEBP') {
    if (head.getUint32(4, true) !== file.size - 8) invalid()
    let canvas: Size | undefined, frame: Size | undefined
    for (let p = 12; p < file.size; ) {
      const chunk = await at(p, 8)
      const name = tag(chunk, 0),
        length = chunk.getUint32(4, true)
      const next = p + 8 + length + (length & 1)
      if (next > file.size) invalid()
      if (name === 'ANIM' || name === 'ANMF') invalid(animated)
      if (name === 'VP8X') {
        if (p !== 12 || length !== 10) invalid()
        const x = await at(p + 8, 10)
        if (x.getUint8(0) & 2) invalid(animated)
        // Two little-endian 24-bit fields store canvas width and height minus one.
        canvas = size((x.getUint32(3, true) >>> 8) + 1, (x.getUint32(6, true) >>> 8) + 1)
      }
      if (name === 'VP8 ' || name === 'VP8L') {
        if (frame) invalid()
        if (name === 'VP8L') {
          const d = await at(p + 8, 5)
          if (length < 5 || d.getUint8(0) !== 0x2f) invalid()
          const bits = d.getUint32(1, true)
          if (bits >>> 29) invalid()
          frame = size((bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1)
        } else {
          const d = await at(p + 8, 10)
          if (length < 10 || d.getUint8(0) & 1 || (d.getUint32(2) & 0xffffff) !== 0x9d012a) invalid()
          frame = size(d.getUint16(6, true) & 0x3fff, d.getUint16(8, true) & 0x3fff)
        }
      }
      p = next
    }
    if (!frame || (canvas && (canvas.width !== frame.width || canvas.height !== frame.height))) invalid()
    return { format: 'webp', ...frame }
  }
  invalid('请选择 PNG、JPEG 或 WebP 图片。')
}

/** The caller owns the returned local URL and must revoke it when replacing the image. */
export async function readResultImage(file: File) {
  if (file.size > 20 * 1024 * 1024) invalid('请选不超过 20 MiB 的图片。')
  let url: string | undefined
  try {
    const meta = await inspect(file)
    const type = 'image/' + meta.format
    const declared = file.type.split(';')[0].trim().toLowerCase()
    if (
      declared &&
      declared !== 'application/octet-stream' &&
      declared !== type &&
      !(declared === 'image/jpg' && meta.format === 'jpeg')
    )
      invalid('文件类型与图片内容不符，请重新导出原图。')
    url = URL.createObjectURL(file.slice(0, file.size, type))
    const img = new Image()
    img.src = url
    await img.decode()
    // EXIF orientation can swap the displayed width and height.
    const { width, height } = size(img.naturalWidth, img.naturalHeight)
    if (
      !(width === meta.width && height === meta.height) &&
      !(width === meta.height && height === meta.width)
    )
      invalid()
    return { url, width, height, bytes: file.size, format: meta.format }
  } catch (e) {
    if (url) URL.revokeObjectURL(url)
    if (e instanceof InvalidImage) throw e
    invalid('无法读取成图，请检查文件后重试。')
  }
}
