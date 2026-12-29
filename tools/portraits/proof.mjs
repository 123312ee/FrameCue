// Ephemeral contact proofs, not original photographs. No source file is rewritten.
import sharp from 'sharp'
import { readFileSync, mkdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { coordinates, checkedSource } from './keypoints.mjs'
import { svg, readMask } from './layers.mjs'

const [src, dir, ids, layout = 'grid'] = process.argv.slice(2)
const j = (path) => JSON.parse(readFileSync(path, 'utf8'))
const rows = j(src)
const marks = existsSync(join(dir, 'marks.json')) ? j(join(dir, 'marks.json')) : {}
const out = join(dir, 'proofs')
mkdirSync(out, { recursive: true })
const targets = ids && ids !== '*' ? new Set(ids.split(',')) : null
const set = rows.filter((x) => !targets || targets.has(x.local_id || x.id))
const W = layout === 'grid' ? 238 : 472,
  H = layout === 'grid' ? 298 : 580
function bg(name, width, height) {
  const flat = ['white', 'black'].includes(name) ? name : 'url(#grid)'
  return Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      width +
      '" height="' +
      height +
      '"><defs><pattern id="grid" width="22" height="22" patternUnits="userSpaceOnUse"><rect width="22" height="22" fill="#fff"/><path d="M0 0h11v11H0zM11 11h11v11H11z" fill="#ccc"/></pattern></defs><rect width="100%" height="100%" fill="' +
      flat +
      '"/></svg>',
  )
}
let sequence = []
async function sheet() {
  if (!sequence.length) return
  const n = sequence.length,
    cols = layout === 'grid' ? Math.min(n, 3) : 1
  const sections = layout === 'grid' ? 2 : 5,
    dx = W * sections + 3,
    dy = H + 19
  const pieces = []
  for (const [k, img] of sequence.entries()) {
    const x = (k % cols) * dx,
      y = Math.floor(k / cols) * dy,
      s = img.id
    pieces.push({
      left: x,
      top: y,
      input: Buffer.from(
        '<svg width="' +
          dx +
          '" height="18" xmlns="http://www.w3.org/2000/svg"><rect x="0" y="0" width="100%" height="18" fill="black"/><text x="7" y="14" font-family="sans-serif" fill="white" font-size="14">' +
          s +
          '  ' +
          img.note +
          '</text></svg>',
      ),
    })
    for (const [index, buf] of img.views.entries())
      pieces.push({ input: buf, left: x + index * W, top: y + 18 })
  }
  const target = join(out, layout + '-' + sequence[0].id + '.jpg')
  await sharp({
    create: { width: cols * dx, height: Math.ceil(n / cols) * dy, channels: 3, background: '#aaa' },
  })
    .composite(pieces)
    .jpeg({ quality: 92, chromaSubsampling: '4:4:4' })
    .toFile(target)
  console.log(target)
  sequence = []
}
for (const row of set) {
  const id = row.local_id || row.id
  const { data, hash } = checkedSource(row)
  const source = j(join(dir, 'model', hash + '.json'))
  const settings = marks[id] || {}
  const enhanced =
    settings.whole != null || layout === 'compare' ? j(join(dir, 'rtmw', hash + '.json')) : null
  const doc = coordinates(id, source, settings, enhanced)
  const scale = Math.min(W / doc.width, H / doc.height)
  const width = Math.round(scale * doc.width),
    height = Math.round(scale * doc.height)
  const raw = { width, height, channels: 3 }
  const original = await sharp(data)
    .autoOrient()
    .removeAlpha()
    .toColourspace('srgb')
    .resize(width, height, { fit: 'fill' })
    .raw()
    .toBuffer()
  const mask = await readMask(join(dir, 'segments'), doc, settings.mask, data)
  const alpha = await sharp(mask, { raw: { width: doc.width, height: doc.height, channels: 1 } })
    .resize(width, height, { fit: 'fill' })
    .greyscale()
    .raw()
    .toBuffer()
  const fg = await sharp(original, { raw })
    .joinChannel(alpha, { raw: { width, height, channels: 1 } })
    .png()
    .toBuffer()
  const views = []
  async function view(image) {
    const buf = await image.png().toBuffer()
    views.push(await sharp(buf).resize(W, H, { fit: 'contain', background: '#9b9b9b' }).png().toBuffer())
  }
  const info = doc.body.map((k, i) => (k.state === 'visible' ? i : null)).filter((i) => i !== null)
  if (layout === 'compare') {
    await view(sharp(original, { raw }))
    await view(sharp(original, { raw }).composite([{ input: svg(doc, width, height, true) }]))
    const alt = coordinates(id, source, { whole: { all: true, hands: ['left', 'right'] } }, enhanced)
    await view(sharp(original, { raw }).composite([{ input: svg(alt, width, height, true) }]))
    const al = await readMask(join(dir, 'segments'), doc, { model: 'modnet' })
    const reduced = await sharp(al, { raw: { width: doc.width, height: doc.height, channels: 1 } })
      .resize(width, height, { fit: 'fill' })
      .greyscale()
      .raw()
      .toBuffer()
    const transparent = await sharp(original, { raw })
      .joinChannel(reduced, { raw: { width, height, channels: 1 } })
      .png()
      .toBuffer()
    await view(sharp(bg('checker', width, height)).composite([{ input: transparent }]))
  } else if (layout === 'turns') {
    await view(sharp(original, { raw }))
    for (const a of source.samples.slice(0, 3)) {
      const alt = coordinates(id, source, { turn: a.cw_quarter_turns })
      await view(sharp(original, { raw }).composite([{ input: svg(alt, width, height, true) }]))
    }
  } else {
    if (layout !== 'grid') await view(sharp(original, { raw }))
    await view(sharp(original, { raw }).composite([{ input: svg(doc, width, height, true) }]))
  }
  for (const col of layout === 'grid' || layout === 'turns' || layout === 'compare'
    ? ['checker']
    : ['black', 'white', 'checker']) {
    await view(sharp(bg(col, width, height)).composite([{ input: fg }]))
  }
  const n = Object.values(doc.hands).map((h) => h.points.filter((a) => a.x_px !== null).length)
  sequence.push({
    id,
    views,
    note: 'visible ' + info.length + '  hands L:' + n[0] + ' R:' + n[1] + '  ' + hash.slice(0, 8),
  })
  if (sequence.length === (layout === 'grid' ? 12 : 2)) await sheet()
}
await sheet()
