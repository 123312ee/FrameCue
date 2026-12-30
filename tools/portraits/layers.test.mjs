// Run with node --test tools/portraits/layers.test.mjs after installing the
// optional tools/portraits dependencies. Everything here is synthetic test data.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import sharp from 'sharp'
import { cutout, readMask } from './layers.mjs'

async function setup(t) {
  const dir = await mkdtemp(join(tmpdir(), 'framecue-matte-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const width = 130,
    height = 84
  const original = Buffer.alloc(width * height * 3)
  for (let i = 0; i < original.length; i += 3) {
    original[i] = i % width < 55 ? 241 : 77
    original[i + 1] = i % width < 55 ? 184 : 77
    original[i + 2] = 77
  }
  const src = await sharp(original, { raw: { width, height, channels: 3 } })
    .png()
    .toBuffer()
  const hash = createHash('sha256').update(src).digest('hex')
  const doc = { width, height, original_sha256: hash }
  const raw = { width, height, channels: 1 }
  const png = await sharp(Buffer.alloc(width * height), { raw })
    .toColourspace('b-w')
    .png()
    .toBuffer()
  await writeFile(join(dir, hash + '-isnet.png'), png)
  return { dir, doc, original, src, hash }
}

test('local matte edits keep the exact whole-canvas pixel grid including corners', async (t) => {
  const { dir, doc, hash } = await setup(t)
  const { width, height } = doc
  for (const polygon of [
    [
      [14.25, 25.1],
      [42.6, 13],
      [55, 46],
      [33.8, 50],
    ],
    [
      [-2, 0],
      [14, 0],
      [10, 15],
      [0, 14],
    ],
    [
      [123, 70],
      [130, 67],
      [131, 84],
      [120, 84],
    ],
  ]) {
    const feather = 1.5
    const full = await sharp(
      Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" width="' +
          width +
          '" height="' +
          height +
          '"><rect width="100%" height="100%" fill="black"/><polygon points="' +
          polygon.map((x) => x.join(',')).join(' ') +
          '" fill="white"/></svg>',
      ),
    )
      .greyscale()
      .blur(feather)
      .raw()
      .toBuffer()
    const actual = await readMask(dir, doc, {
      sha256: hash,
      patches: [{ polygon, mode: 'retain', feather }],
    })
    assert.deepEqual(actual, full)
  }
})

test('a reviewed patch may use a second model only on the same source canvas', async (t) => {
  const { dir, doc, hash } = await setup(t)
  const { width, height } = doc
  const alternate = Buffer.alloc(width * height, 240)
  alternate[width * 56 + 67] = 18
  const file = join(dir, hash + '-modnet.png')
  const save = (h) =>
    sharp(alternate, { raw: { width, height: h, channels: 1 } })
      .toColourspace('b-w')
      .png()
      .toFile(file)
  await save(height)
  const polygon = [
    [54, 35],
    [95, 35],
    [95, 79],
    [54, 79],
  ]
  const patch = { mode: 'remask', model: 'modnet', polygon }
  const run = (p = {}, sha256 = hash) => readMask(dir, doc, { sha256, patches: [{ ...patch, ...p }] })
  const actual = await run()
  assert.equal(actual[width * 56 + 67], 0)
  assert.equal(actual[width * 56 + 68], 255)
  assert.equal(actual[width * 56 + 41], 0)
  assert(actual[width * 56 + 54] > 0 && actual[width * 56 + 54] < 255)
  await assert.rejects(run({}, 'wrong'), /another photo/)
  for (const p of [{ model: 'isnet' }, { model: '../x' }, { mode: 'erase' }, { levels: [5, 6] }])
    await assert.rejects(run(p), /Invalid alternate mask/)
  await save(height - 1)
  await assert.rejects(run(), /Wrong alternate mask dimensions/)
})

test('a light photographer signature can be retained without restoring the entire background', async (t) => {
  const { dir, doc, hash, src } = await setup(t)
  const patch = {
    mode: 'retain',
    polygon: [
      [10, 10],
      [100, 10],
      [100, 62],
      [10, 62],
    ],
    chroma: { channel: 'light', min: 60, max: 77 },
  }
  const alpha = await readMask(dir, doc, { sha256: hash, patches: [patch] }, src)
  assert.equal(alpha[31 * doc.width + 34], 255)
  assert.equal(alpha[31 * doc.width + 113], 0)
  patch.chroma.min = 80
  patch.chroma.max = 180
  assert.ok(!(await readMask(dir, doc, { sha256: hash, patches: [patch] }, src)).some(Boolean))
})

test('dark ink retains neutral signature pixels but leaves nearby coloured surfaces untouched', async (t) => {
  const { dir, doc, hash, src } = await setup(t)
  const patch = {
    mode: 'retain',
    polygon: [
      [10, 10],
      [100, 10],
      [100, 62],
      [10, 62],
    ],
    chroma: { channel: 'dark', min: 100, max: 175 },
  }
  const alpha = await readMask(dir, doc, { sha256: hash, patches: [patch] }, src)
  assert.equal(alpha[31 * doc.width + 34], 255)
  assert.equal(alpha[31 * doc.width + 14], 0)
  assert.equal(alpha[3 * doc.width + 34], 0)
})

test('gold detail recovery is local, source-bound and never recolours the original', async (t) => {
  const { dir, doc, hash, src, original } = await setup(t)
  const patch = {
    mode: 'retain',
    polygon: [
      [10, 10],
      [100, 10],
      [100, 62],
      [10, 62],
    ],
    chroma: { channel: 'gold', min: 22, max: 76 },
  }
  const params = { sha256: hash, patches: [patch] }
  const alpha = await readMask(dir, doc, params, src)
  assert(alpha.some((x) => x === 255))
  assert(alpha.some((x) => x > 0 && x < 255))
  const pixels = await sharp(await cutout(src, alpha))
    .raw()
    .toBuffer()
  for (let i = 0; i < alpha.length; i++) {
    const p = i * 3,
      q = i * 4
    assert.equal(pixels[q + 3], alpha[i])
    if (original[p] === 77 || i % doc.width > 110) assert.equal(alpha[i], 0)
    if (alpha[i]) assert.deepEqual(pixels.subarray(q, q + 3), original.subarray(p, p + 3))
  }
  await assert.rejects(readMask(dir, doc, params), /source mismatch/)
  await assert.rejects(readMask(dir, doc, { ...params, sha256: 'wrong' }, src), /mismatch/)
  await assert.rejects(
    readMask(dir, doc, { ...params, patches: [{ ...patch, mode: 'erase' }] }, src),
    /chroma/,
  )
  await assert.rejects(
    readMask(
      dir,
      doc,
      {
        ...params,
        patches: [
          {
            ...patch,
            polygon: [
              [false, 0],
              [0, 0],
              [10, 10],
            ],
          },
        ],
      },
      src,
    ),
    /vertex/,
  )
})

test('thin bright strings leave the court and broad markings transparent', async (t) => {
  const { dir, doc } = await setup(t)
  const { width, height } = doc
  const data = Buffer.alloc(width * height, 48)
  for (let y = 0; y < height; y++) {
    data[y * width + 19] = 206
    data[y * width + 27] = 255
    data.fill(255, y * width + 50, y * width + 100)
  }
  const raw = { width, height, channels: 1 }
  const source = await sharp(data, { raw }).png().toBuffer()
  const hash = createHash('sha256').update(source).digest('hex')
  await writeFile(
    join(dir, hash + '-isnet.png'),
    await sharp(Buffer.alloc(data.length), { raw }).png().toBuffer(),
  )
  const cfg = (distance) => ({
    sha256: hash,
    patches: [
      {
        mode: 'retain',
        polygon: [
          [0, 0],
          [130, 0],
          [130, 84],
          [0, 84],
        ],
        chroma: { channel: 'filament', min: 35, max: 120, distance },
      },
    ],
  })
  const mask = (distance) => readMask(dir, { ...doc, original_sha256: hash }, cfg(distance), source)
  const alpha = await mask(3)
  assert.ok(alpha[width * 4 + 19] > 250 && alpha[width * 4 + 27] > 250)
  for (let i = 0; i < alpha.length; i++) if (![19, 27].includes(i % width)) assert.equal(alpha[i], 0)
  for (const d of [undefined, 0, -1, 1.2, 33]) await assert.rejects(mask(d), /chroma/)
})

test('a reviewed sheer region can retain translucent fabric without painting over it', async (t) => {
  const { dir, doc, src, hash, original } = await setup(t)
  const polygon = [
    [12, 11],
    [112, 11],
    [112, 64],
    [12, 64],
  ]
  const bound = { mode: 'bound', polygon, alphaRange: [68, 152] }
  const read = (...patches) => readMask(dir, doc, { sha256: hash, patches }, src)
  const inside = doc.width * 22 + 27
  const a = await read(bound)
  assert.equal(a[0], 0)
  assert.equal(a[inside], 68)
  const b = await read({ mode: 'retain', polygon }, bound)
  assert.equal(b[inside], 152)
  assert.equal((await read(bound, bound))[inside], 68)
  const rgba = await sharp(await cutout(src, a))
    .raw()
    .toBuffer()
  assert.deepEqual(
    rgba.subarray(inside * 4, inside * 4 + 3),
    original.subarray(inside * 3, inside * 3 + 3),
  )
  assert.equal(rgba[inside * 4 + 3], 68)
  for (const alphaRange of [[0], [-1, 255], [0, 256], [15, 12], [1.5, 12], undefined, null])
    await assert.rejects(read({ ...bound, alphaRange }), /alpha range/)
  await assert.rejects(read({ ...bound, mode: 'erase' }), /alpha range/)
  await assert.rejects(read({ ...bound, levels: [0, 100] }), /alpha range/)
  await assert.rejects(readMask(dir, doc, { sha256: 'wrong', patches: [bound] }, src), /another photo/)
})

test('green recovery distinguishes mesh from equally bright neutral pixels', async (t) => {
  const { dir, doc, original, hash } = await setup(t)
  const { width, height } = doc,
    point = width * 21 + 33
  original.set([29, 156, 34, 156, 156, 156, 221, 212, 100], point * 3)
  const src = await sharp(original, { raw: { width, height, channels: 3 } })
    .png()
    .toBuffer()
  const sourceHash = createHash('sha256').update(src).digest('hex')
  const empty = await sharp(Buffer.alloc(width * height), { raw: { width, height, channels: 1 } })
    .toColourspace('b-w')
    .png()
    .toBuffer()
  await writeFile(join(dir, sourceHash + '-isnet.png'), empty)
  const patch = {
    polygon: [
      [25, 12],
      [53, 12],
      [53, 30],
      [25, 30],
    ],
    mode: 'retain',
    chroma: { channel: 'green', min: 12, max: 91 },
  }
  assert.notEqual(hash, sourceHash)
  const a = await readMask(
    dir,
    { ...doc, original_sha256: sourceHash },
    { sha256: sourceHash, patches: [patch] },
    src,
  )
  assert.deepEqual([...a.subarray(point, point + 3)], [255, 0, 0])
})
