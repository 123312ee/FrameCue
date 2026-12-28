import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveObjectURL } from 'node:buffer'
import { readResultImage } from '../src/result-image.ts'

// Small synthetic container headers. Image.decode is the browser's job, stubbed below.
const bytes = (...parts) => Buffer.concat(parts.map((p) => Buffer.from(p)))
function int(n, len = 4, le = false) {
  const b = Buffer.alloc(len)
  if (le) b.writeUIntLE(n, 0, len)
  else b.writeUIntBE(n, 0, len)
  return b
}
const pngChunk = (name, payload = []) => bytes(int(payload.length), name, payload, int(0))
const png = (w = 2, h = 3, extra = []) =>
  bytes(
    [137, 80, 78, 71, 13, 10, 26, 10],
    pngChunk('IHDR', bytes(int(w), int(h), [8, 2, 0, 0, 0])),
    extra,
    pngChunk('IDAT', [1, 2, 3]),
    pngChunk('IEND'),
  )
const jpeg = (w = 2, h = 3, header = []) =>
  bytes(
    [255, 216],
    header,
    [255, 194, 0, 11, 8],
    int(h, 2),
    int(w, 2),
    [1, 1, 17, 0, 255, 218, 0, 8, 1, 1, 0, 0, 0, 0, 14, 255, 217],
  )
const chunk = (name, payload = []) =>
  bytes(name, int(payload.length, 4, true), payload, payload.length % 2 ? [0] : [])
function webp(...chunks) {
  const data = bytes('WEBP', ...chunks)
  return bytes('RIFF', int(data.length, 4, true), data)
}
const canvas = (w = 2, h = 3, flags = 0) =>
  chunk('VP8X', bytes([flags, 0, 0, 0], int(w - 1, 3, true), int(h - 1, 3, true)))
const lossless = (w = 2, h = 3) => chunk('VP8L', bytes([47], int(w - 1 + (h - 1) * 16384, 4, true)))
const lossy = chunk('VP8 ', [0, 0, 0, 157, 1, 42, 2, 0, 3, 0])
const file = (data, type = '') => new File([data], 'example.png', { type })

function decoder(t, width = 2, height = 3) {
  const old = globalThis.Image,
    urls = []
  globalThis.Image = class {
    naturalWidth = width
    naturalHeight = height
    async decode() {
      urls.push(this.src)
      if (!width) throw Error('untrusted diagnostic')
    }
  }
  t.after(() => {
    for (const url of urls) URL.revokeObjectURL(url)
    if (old) globalThis.Image = old
    else delete globalThis.Image
  })
  return urls
}

test('result files keep the original bytes and get a typed local URL owned by the caller', async (t) => {
  decoder(t)
  for (const [format, data, type] of [
    ['png', png(), 'image/png'],
    ['jpeg', jpeg(), 'application/octet-stream'],
    ['jpeg', jpeg(2, 3, bytes([255, 225, 255, 255], Buffer.alloc(65533))), 'image/jpeg'],
    ['webp', webp(lossless()), ''],
    ['webp', webp(lossy), 'image/webp'],
    ['webp', webp(canvas(), chunk('XMP ', [1, 2, 3]), lossless()), 'image/webp'],
  ]) {
    const { url, ...meta } = await readResultImage(file(data, type))
    assert.deepEqual(meta, { width: 2, height: 3, format, bytes: data.length })
    assert.match(url, /^blob:/)
    const blob = resolveObjectURL(url)
    assert.equal(blob.type, 'image/' + format)
    assert.deepEqual(Buffer.from(await blob.arrayBuffer()), data)
    URL.revokeObjectURL(url)
  }
})

test('spoofed, mismatched, truncated and animated containers never reach the decoder', async (t) => {
  const seen = decoder(t)
  for (const fake of [
    file('<svg onload="evil()"/>', 'image/png'),
    file('<html><script>evil()</script>'),
    file('GIF89a'),
    file(png(), 'image/svg+xml'),
    file(png(), 'image/jpeg'),
    file(jpeg(), 'text/html'),
    file(png().subarray(0, -1)),
    file(jpeg().subarray(0, -2)),
    file(webp(lossless()).subarray(0, -1)),
    file(png(2, 3, pngChunk('acTL'))),
    file(png(2, 3, pngChunk('fcTL'))),
    file(webp(canvas(2, 3, 2), lossy)),
    file(webp(lossy, chunk('ANMF'))),
    file(webp(chunk('ANIM'), lossless())),
    file(webp(canvas())),
    file(webp(canvas(2, 3), lossless(3, 2))),
    file(webp(lossy, lossless())),
    file(jpeg(2, 3, [255, 225, 0, 0])),
  ])
    await assert.rejects(readResultImage(fake), /图片|动图/)
  assert.deepEqual(seen, [])
})

test('byte, edge and pixel limits apply before decode including WebP frame and canvas sizes', async (t) => {
  const seen = decoder(t)
  for (const data of [
    png(8193, 1),
    png(8000, 3001),
    jpeg(5000, 5000),
    webp(canvas(8193, 3), lossy),
    webp(canvas(), lossless(9999, 1)),
    webp(lossless(6001, 4000)),
  ]) {
    await assert.rejects(readResultImage(file(data)), /8192/)
  }
  await assert.rejects(readResultImage({ size: 20 * 1024 * 1024 + 1 }), /20 MiB/)
  assert.deepEqual(seen, [])
})

test('EXIF quarter-turns return displayed dimensions', async (t) => {
  decoder(t, 3, 2)
  const result = await readResultImage(file(jpeg()))
  assert.equal(result.width, 3)
  assert.equal(result.height, 2)
})

test('failed decodes and inconsistent dimensions revoke the temporary URL', async (t) => {
  for (const width of [0, 4, 8193]) {
    await t.test(String(width), async (t) => {
      const urls = decoder(t, width)
      await assert.rejects(readResultImage(file(png())), /成图|图片/)
      assert.equal(urls.length, 1)
      assert.equal(resolveObjectURL(urls[0]), undefined)
    })
  }
})

test('a 24 MP image at the file limit is probed in windows, skipping the large data chunk', async (t) => {
  decoder(t, 6000, 4000)
  const limit = 20 * 1024 * 1024
  const head = png(6000, 4000)
  const payload = limit - 33 - 12 - 12
  const reads = []
  class LargeFile extends File {
    slice(start, end, type) {
      if (!type) reads.push([start, end - start])
      return super.slice(start, end, type)
    }
    arrayBuffer() {
      assert.fail('avoid buffering the whole file')
    }
  }
  const input = new LargeFile(
    [
      head.subarray(0, 33),
      int(payload),
      'IDAT',
      new Blob([new Uint8Array(payload)]),
      int(0),
      pngChunk('IEND'),
    ],
    'full.png',
  )
  const result = await readResultImage(input)
  assert.equal(result.bytes, limit)
  assert.deepEqual(reads, [
    [0, 65536],
    [limit - 12, 65536],
  ])
})
