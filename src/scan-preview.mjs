// A display-only bridge for the Nationaal Archief's uncompressed, upright
// grayscale TIFF scans. Both the offline browser and local detector use the same
// raster. Never change the file handed to download, hashing or archival export.
const invalid = () => {
  throw Error('不支持的 TIFF 扫描格式或文件不完整')
}
export function scanBitmap(buffer, edge = Infinity) {
  if (!(buffer instanceof ArrayBuffer) || buffer.byteLength < 8) invalid()
  const b = new DataView(buffer)
  const le = b.getUint16(0) === 0x4949
  const u16 = (p) => b.getUint16(p, le)
  const u32 = (p) => b.getUint32(p, le)
  if ((!le && u16(0) !== 0x4d4d) || u16(2) !== 42) invalid()
  const dir = u32(4)
  if (dir < 8 || dir > b.byteLength - 6) invalid()
  const count = u16(dir)
  if (count > 512 || dir + 6 + count * 12 > b.byteLength || u32(dir + 2 + count * 12) !== 0) invalid()
  const tags = new Map()
  for (let i = 0; i < count; i++) {
    const p = dir + 2 + 12 * i
    const tag = u16(p)
    if (tags.has(tag)) invalid()
    tags.set(tag, p)
  }
  function values(tag, n = 1, fallback) {
    const p = tags.get(tag)
    if (!p) {
      if (fallback !== undefined) return [fallback]
      invalid()
    }
    const size = { 3: 2, 4: 4 }[u16(p + 2)]
    if (!size || u32(p + 4) !== n) invalid()
    const base = n * size <= 4 ? p + 8 : u32(p + 8)
    if (base > b.byteLength - n * size) invalid()
    return Array.from({ length: n }, (_, i) => (size === 2 ? u16 : u32)(base + size * i))
  }
  const scalar = (k, d) => values(k, 1, d)[0]
  const w = scalar(256),
    h = scalar(257),
    rowCount = scalar(278, h)
  const bits = scalar(258),
    white = scalar(262)
  if (
    !w ||
    !h ||
    w > 16384 ||
    h > 16384 ||
    w * h > 32000000 ||
    !rowCount ||
    !(edge === Infinity || (Number.isInteger(edge) && edge > 0)) ||
    bits !== 8 ||
    ![0, 1].includes(white) ||
    [259, 266, 274, 277, 284, 317, 339].some((tag) => scalar(tag, 1) !== 1) ||
    tags.has(322) ||
    tags.has(324) ||
    tags.has(338)
  )
    invalid()
  const strips = Math.ceil(h / rowCount)
  const offsets = values(273, strips),
    sizes = values(279, strips)
  const pitch = (w * bits) / 8
  for (let n = 0; n < strips; n++) {
    if (
      sizes[n] !== pitch * Math.min(rowCount, h - n * rowCount) ||
      offsets[n] > b.byteLength - sizes[n]
    )
      invalid()
  }
  // These scans carry a single-component Gray Gamma profile. Its kTRC is
  // big-endian even in a little-endian TIFF. Convert the palette to sRGB.
  let gamma
  const profile = tags.get(34675)
  if (profile) {
    const base = u32(profile + 8),
      size = u32(profile + 4)
    if (
      u16(profile + 2) !== 7 ||
      size < 132 ||
      base > b.byteLength - size ||
      b.getUint32(base + 16) !== 0x47524159
    )
      invalid() // GRAY
    const count = b.getUint32(base + 128)
    if (count > 256 || 132 + count * 12 > size) invalid()
    for (let i = 0; i < count; i++) {
      const p = base + 132 + 12 * i
      if (b.getUint32(p) !== 0x6b545243) continue // kTRC
      const offset = b.getUint32(p + 4)
      if (
        offset > size - 14 ||
        b.getUint32(base + offset) !== 0x63757276 ||
        b.getUint32(base + offset + 8) !== 1
      )
        invalid() // curv, one exponent
      gamma = b.getUint16(base + offset + 12) / 256
    }
    if (!gamma) invalid()
  }
  // Indexed 8-bit BMP, top-down. The full-size raster does not resample pixels.
  const step = Math.max(1, Math.ceil(Math.max(w, h) / edge))
  const width = Math.ceil(w / step),
    height = Math.ceil(h / step)
  const stride = (width + 3) & ~3
  const start = 54 + 256 * 4
  const bytes = new Uint8Array(start + stride * height)
  const out = new DataView(bytes.buffer)
  bytes.set([66, 77])
  for (const [pos, value] of [
    [2, bytes.length],
    [10, start],
    [14, 40],
    [18, width],
    [22, -height],
    [34, stride * height],
    [46, 256],
  ]) {
    out.setInt32(pos, value, true)
  }
  out.setUint16(26, 1, true)
  out.setUint16(28, 8, true)
  for (let i = 0; i < 256; i++) {
    let k = white === 0 ? 255 - i : i
    if (gamma) {
      const linear = (k / 255) ** gamma
      k = Math.round(255 * (linear <= 0.0031308 ? 12.92 * linear : 1.055 * linear ** (1 / 2.4) - 0.055))
    }
    out.setUint32(54 + 4 * i, k * 0x010101, true)
  }
  for (let y = 0; y < height; y++) {
    const line = y * step
    const base = offsets[Math.floor(line / rowCount)] + (line % rowCount) * pitch
    let dest = start + y * stride
    let source = base
    for (let x = 0; x < width; x++, source += step) bytes[dest++] = b.getUint8(source)
  }
  return bytes
}
