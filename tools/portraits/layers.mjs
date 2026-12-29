import sharp from 'sharp'
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join, resolve } from 'node:path'

sharp.cache(false)
sharp.concurrency(1)
const visible = (p) => Number.isFinite(p?.x_px) && Number.isFinite(p?.y_px)
const rgbp = (h) => {
  const rem = h % 60
  const y = Math.round((255 * rem) / 60)
  return [
    [255, y, 0],
    [255 - y, 255, 0],
    [0, 255, y],
    [0, 255 - y, 255],
    [y, 0, 255],
    [255, 0, 255 - y],
  ][Math.floor(h / 60)]
}
export function svg(doc, w = doc.width, h = doc.height, debug = false) {
  const { width: W, height: H, skeleton, body, hands } = doc
  const radius = Math.max(2, Math.min(W, H) / 105)
  const layers = []
  const line = (a, b, color, size, alpha = 1) => {
    if (!visible(a) || !visible(b)) return
    layers.push(
      '<line x1="' +
        a.x_px +
        '" x2="' +
        b.x_px +
        '" y1="' +
        a.y_px +
        '" y2="' +
        b.y_px +
        '" stroke="' +
        color +
        '" stroke-opacity="' +
        alpha +
        '" stroke-width="' +
        size +
        '" stroke-linecap="round"/>',
    )
  }
  const dot = (p, color, r, label) => {
    if (!visible(p)) return
    layers.push('<circle cx="' + p.x_px + '" cy="' + p.y_px + '" r="' + r + '" fill="' + color + '"/>')
    if (debug && label)
      layers.push(
        '<text x="' +
          p.x_px +
          '" y="' +
          (p.y_px + r * 0.5) +
          '" text-anchor="middle" paint-order="stroke" stroke="black" stroke-width="' +
          radius * 0.26 +
          '" font-family="sans-serif" font-weight="bold" font-size="' +
          radius * 2 +
          '" fill="white">' +
          label +
          '</text>',
      )
  }
  skeleton.edges.forEach(([a, b], i) => line(body[a], body[b], skeleton.palette[i], radius * 2, 0.66))
  body.forEach((p, i) => dot(p, skeleton.palette[i], radius, i >= 2 && i <= 13 ? String(i) : ''))
  for (const k of ['left', 'right']) {
    const pts = hands[k].points
    skeleton.hand_edges.forEach(([a, b], j) => {
      if (!visible(pts[a]) || !visible(pts[b])) return
      line(pts[a], pts[b], 'rgb(' + rgbp(j * 18).join(',') + ')', Math.max(1, radius * 0.36))
      dot(pts[b], '#0000ff', Math.max(0.75, radius * 0.26))
    })
  }
  return Buffer.from(
    '<svg width="' +
      w +
      '" height="' +
      h +
      '" viewBox="0 0 ' +
      W +
      ' ' +
      H +
      '" xmlns="http://www.w3.org/2000/svg">' +
      layers.join('') +
      '</svg>',
  )
}
export function skeletonPNG(doc) {
  if (doc.format !== 'framecue-portrait/1' || !doc.body.some(visible))
    throw Error('Invalid data or empty skeleton')
  return sharp(svg(doc)).ensureAlpha().png({ compressionLevel: 7 }).toBuffer()
}

export async function cutout(original, alpha) {
  const { data, info } = await sharp(original)
    .autoOrient()
    .removeAlpha()
    .toColourspace('srgb')
    .raw()
    .toBuffer({ resolveWithObject: true })
  const { width, height } = info
  if (alpha.length !== width * height || data.length !== alpha.length * 3)
    throw Error('Matte size mismatch')
  // Discard invisible background RGB. All partially or fully visible pixels must keep original RGB.
  for (let k = 0; k < alpha.length; k++) if (!alpha[k]) data.fill(0, k * 3, k * 3 + 3)
  return sharp(data, { raw: { width, height, channels: 3 } })
    .joinChannel(alpha, { raw: { width, height, channels: 1 } })
    .png({ compressionLevel: 6, adaptiveFiltering: true })
    .toBuffer()
}
export async function readMask(dir, doc, config = {}) {
  const { width, height, original_sha256: key } = doc
  const name = config.model ?? 'isnet'
  const { data, info } = await sharp(join(dir, key + '-' + name + '.png'))
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true })
  if (info.width !== width || info.height !== height || info.channels !== 1)
    throw Error('Wrong mask dimensions')
  const [min, max] = config.levels ?? [18, 222]
  const levels = (m, n) =>
    Array.from({ length: 256 }, (_, v) =>
      Math.min(255, Math.max(0, Math.round(((v - m) * 255) / (n - m)))),
    )
  const curve = levels(min, max)
  const raw = Buffer.from(data)
  for (let i = 0; i < data.length; i++) data[i] = curve[data[i]]
  // Optional hand retouching affects alpha only. Each polygon is defined on this
  // photograph and cannot be reused on another photo with a different digest.
  for (const patch of config.patches ?? []) {
    if (config.sha256 !== key) throw Error('The retouch file is for another photo')
    const { polygon, mode, levels: local, feather = 0.85 } = patch
    const p = polygon.map((pair) => pair.join(',')).join(' ')
    const layer = await sharp(
      Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" width="' +
          width +
          '" height="' +
          height +
          '"><rect width="100%" height="100%" fill="black"/><polygon points="' +
          p +
          '" fill="white"/></svg>',
      ),
    )
      .greyscale()
      .blur(feather)
      .raw()
      .toBuffer()
    const ramp = local ? levels(...local) : null
    for (let k = 0; k < layer.length; k++)
      if (layer[k]) {
        const next = ramp ? ramp[raw[k]] : mode === 'retain' ? 255 : 0
        data[k] = Math.round((next * layer[k] + data[k] * (255 - layer[k])) / 255)
      }
  }
  return data
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [src, target] = process.argv.slice(2)
  if (!src || !target || existsSync(target))
    throw Error('Usage: node layers.mjs keypoints.json NEW_FILE.png')
  const doc = JSON.parse(readFileSync(src, 'utf8'))
  writeFileSync(target, await skeletonPNG(doc), { flag: 'wx' })
}
