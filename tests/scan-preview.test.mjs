import test from 'node:test'
import assert from 'node:assert/strict'
import { scanBitmap } from '../src/scan-preview.mjs'
import { isArchiveScan, publicationLicense } from '../tools/portraits/distribute.mjs'
import { readFile } from 'node:fs/promises'
import { portraitIndex } from '../src/portraits.ts'

// Two 3-pixel rows, stored as separate, deliberately non-contiguous strips.
function scan(le, changes = {}, gamma) {
  const b = new ArrayBuffer(448),
    d = new DataView(b)
  const u16 = (o, v) => d.setUint16(o, v, le)
  const u32 = (o, v) => d.setUint32(o, v, le)
  const entries = Object.entries({
    256: 3,
    257: 2,
    258: 8,
    259: 1,
    262: 1,
    273: 196,
    274: 1,
    277: 1,
    278: 1,
    279: 204,
    ...(gamma ? { 34675: 260 } : {}),
    ...changes,
  })
  u16(0, le ? 0x4949 : 0x4d4d)
  u16(2, 42)
  u32(4, 8)
  u16(8, entries.length)
  for (const [i, [tag, v]] of entries.entries()) {
    const p = 10 + i * 12
    const type = tag === '34675' ? 7 : ['273', '279'].includes(tag) ? 4 : 3
    u16(p, Number(tag))
    u16(p + 2, type)
    u32(p + 4, type === 7 ? 160 : type === 4 ? 2 : 1)
    if (type === 3) u16(p + 8, v)
    else u32(p + 8, v)
  }
  u32(196, 235)
  u32(200, 215)
  u32(204, 3)
  u32(208, 3)
  new Uint8Array(b, 235, 3).set([0, 128, 255])
  new Uint8Array(b, 215, 3).set([1, 2, 3])
  if (gamma) {
    d.setUint32(276, 0x47524159)
    d.setUint32(388, 1)
    d.setUint32(392, 0x6b545243)
    d.setUint32(396, 144)
    d.setUint32(400, 14)
    d.setUint32(404, 0x63757276)
    d.setUint32(412, 1)
    d.setUint16(416, gamma * 256)
  }
  return b
}
test('TIFF raster respects endianness, strip order, white point and top-down stride without touching the original', () => {
  for (const le of [true, false]) {
    const f = scan(le),
      before = f.slice(0),
      bmp = scanBitmap(f)
    assert.deepEqual(f, before)
    const d = new DataView(bmp.buffer)
    assert.equal(d.getInt32(18, true), 3)
    assert.equal(d.getInt32(22, true), -2)
    assert.deepEqual([...bmp.slice(1078)], [0, 128, 255, 0, 1, 2, 3, 0])
    assert.equal(bmp[54], 0)
    assert.equal(scanBitmap(scan(le, { 262: 0 }))[54], 255)
    assert.equal(scanBitmap(scan(le, {}, 1))[54 + 128 * 4], 188)
    assert.deepEqual([...scanBitmap(f, 2).slice(1078)], [0, 255, 0, 0])
  }
})
test('TIFF preview rejects unhandled orientations, multiple pages, malformed profiles and unsafe dimensions', () => {
  const pages = scan(true)
  new DataView(pages).setUint32(130, 16, true)
  const curve = scan(false, {}, 1)
  new DataView(curve).setUint32(396, 159)
  for (const f of [
    pages,
    curve,
    ...[0, 7, 9, 12, 132, 235].map((n) => scan(true).slice(0, n)),
    ...[
      { 258: 16 },
      { 274: 8 },
      { 259: 8 },
      { 262: 2 },
      { 277: 4 },
      { 256: 16385 },
      { 256: 8192, 257: 8192 },
      { 273: 445 },
      { 274: 0 },
      { 322: 2 },
    ].map((v) => scan(true, v)),
  ]) {
    assert.throws(() => scanBitmap(f), /TIFF/)
  }
  for (const edge of [-1, 0, 0.5]) assert.throws(() => scanBitmap(scan(true), edge), /TIFF/)
})
test('archive originals have narrowly scoped source links and remain downloadable as TIFF', async () => {
  const first = (
    await readFile(new URL('../assets/portraits/index.jsonl', import.meta.url), 'utf8')
  ).split('\n')[0]
  const row = JSON.parse(first)
  const uuid = '12345678-abcd-45af-1234-123456789abc'
  const s = {
    ...row.source,
    license: 'CC0',
    license_url: 'https://creativecommons.org/publicdomain/zero/1.0/',
    page: 'https://www.nationaalarchief.nl/onderzoeken/fotocollectie/' + uuid,
    original_url: 'https://service.archief.nl/gaf/api/file/v1/original/' + uuid,
  }
  assert.ok(isArchiveScan(s))
  assert.ok(publicationLicense(s.license, s.license_url))
  assert.ok(!publicationLicense('CC BY 2.0', s.license_url))
  assert.ok(!isArchiveScan({ ...s, original_url: s.original_url + '?spoof' }))
  assert.ok(!isArchiveScan({ ...s, page: s.page.replace('.nl/', '.nl.invalid/') }))
  for (const ext of ['tif', 'tiff']) {
    row.source = s
    row.files.original = row.files.original.replace(/\.[^.]+$/, '.' + ext)
    assert.equal(portraitIndex(JSON.stringify(row)).rows.length, 1)
  }
})
