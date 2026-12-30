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
  for (let k = 0, c = 0; k < alpha.length; k++, c += 3)
    if (!alpha[k]) data[c] = data[c + 1] = data[c + 2] = 0
  return sharp(data, { raw: { width, height, channels: 3 } })
    .joinChannel(alpha, { raw: { width, height, channels: 1 } })
    .png({ compressionLevel: 6, adaptiveFiltering: true })
    .toBuffer()
}
// In a manually reviewed region, reduce only alpha where the measured image
// matches a saturated backdrop. RGB values are never decontaminated or painted.
export function suppressBackdrop(alpha, rgb, width, height, regions) {
  if (alpha.length !== width * height || rgb.length !== alpha.length * 3)
    throw Error('Backdrop size mismatch')
  for (const { color, box = [0, 0, width, height], limits } of regions) {
    const [x0, y0, x1, y1] = box
    const [lo, hi] = limits
    if (
      !['blue', 'magenta', 'green'].includes(color) ||
      ![x0, y0, x1, y1, lo, hi].every(Number.isSafeInteger) ||
      !(
        x0 >= 0 &&
        y0 >= 0 &&
        x1 > x0 &&
        x1 <= width &&
        y1 > y0 &&
        y1 <= height &&
        lo >= 0 &&
        hi <= 255 &&
        lo < hi
      )
    )
      throw Error('Invalid backdrop selection')
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        const k = y * width + x
        if (!alpha[k]) continue
        const r = rgb[3 * k],
          g = rgb[3 * k + 1],
          b = rgb[3 * k + 2]
        const value =
          color === 'blue'
            ? Math.min(b - r, 2 * (b - g))
            : color === 'magenta'
              ? Math.min(r - g, 1.7 * (b - g))
              : g - Math.max(r, b)
        if (value <= lo) continue
        const p = Math.min(1, (value - lo) / (hi - lo))
        alpha[k] = Math.round(alpha[k] * (1 - p * p * (3 - 2 * p)))
      }
  }
  return alpha
}

// A bright narrow strand has background on opposite sides. Compare both sides
// to avoid restoring wide light regions and the edge of a solid object.
function lineContrast(rgb, k, x, y, width, height, d) {
  const pixel = (i) => Math.min(rgb[3 * i], rgb[3 * i + 1], rgb[3 * i + 2])
  const centre = pixel(k)
  const horizontal = x >= d && x + d < width
  const vertical = y >= d && y + d < height
  let contrast = 0
  for (const delta of [
    horizontal && d,
    vertical && d * width,
    horizontal && vertical && d * (width + 1),
    horizontal && vertical && d * (width - 1),
  ]) {
    if (delta) contrast = Math.max(contrast, centre - Math.max(pixel(k - delta), pixel(k + delta)))
  }
  return contrast
}
export async function readMask(dir, doc, config = {}, source) {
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
  const raw = config.patches?.some((p) => p.levels) ? Buffer.from(data) : null
  for (let i = 0; i < data.length; i++) data[i] = curve[data[i]]
  // Optional hand retouching affects alpha only. Each polygon is defined on this
  // photograph and cannot be reused on another photo with a different digest.
  let rgb
  if (config.patches?.some((p) => p.chroma) || config.backdrop?.length) {
    if (config.sha256 !== key || !source) throw Error('Backdrop review/source mismatch')
    rgb = await sharp(source).autoOrient().removeAlpha().toColourspace('srgb').raw().toBuffer()
    if (rgb.length !== 3 * data.length) throw Error('Wrong original dimensions')
  }
  for (const patch of config.patches ?? []) {
    if (config.sha256 !== key) throw Error('The retouch file is for another photo')
    const { polygon, mode, levels: local, feather = 0.85 } = patch
    // Rasterize only the annotation and the full support of its blur kernel.
    // The integer offset keeps the original canvas pixel grid and edge extension.
    if (!Array.isArray(polygon) || polygon.length < 3 || !Number.isFinite(feather) || feather < 0.3)
      throw Error('Invalid matte correction')
    let x0 = width,
      y0 = height,
      x1 = 0,
      y1 = 0
    for (const pair of polygon) {
      if (!Array.isArray(pair) || pair.length !== 2 || !pair.every(Number.isFinite))
        throw Error('Invalid matte vertex')
      x0 = Math.min(x0, pair[0])
      y0 = Math.min(y0, pair[1])
      x1 = Math.max(x1, pair[0])
      y1 = Math.max(y1, pair[1])
    }
    const pad = Math.ceil(5 * feather) + 4
    x0 = Math.max(0, Math.floor(x0) - pad)
    y0 = Math.max(0, Math.floor(y0) - pad)
    x1 = Math.min(width, Math.ceil(x1) + pad)
    y1 = Math.min(height, Math.ceil(y1) + pad)
    const pw = x1 - x0,
      ph = y1 - y0
    const p = polygon.map(([x, y]) => [x - x0, y - y0].join(',')).join(' ')
    const layer = await sharp(
      Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" width="' +
          pw +
          '" height="' +
          ph +
          '"><rect width="100%" height="100%" fill="black"/><polygon points="' +
          p +
          '" fill="white"/></svg>',
      ),
    )
      .greyscale()
      .blur(feather)
      .raw()
      .toBuffer()
    // Recover narrow coloured details (e.g. pins) within a reviewed polygon.
    // Only strengthen the mask, and only at pixels showing the specified hue.
    const { chroma, alphaRange } = patch
    if (
      alphaRange !== undefined &&
      (!Array.isArray(alphaRange) ||
        alphaRange.length !== 2 ||
        !Number.isInteger(alphaRange[0]) ||
        !Number.isInteger(alphaRange[1]) ||
        alphaRange[0] < 0 ||
        alphaRange[1] > 255 ||
        alphaRange[0] > alphaRange[1] ||
        chroma ||
        local ||
        mode !== 'bound')
    )
      throw Error('Invalid local alpha range')
    if (mode === 'bound' && !alphaRange) throw Error('Missing local alpha range')
    if (
      chroma &&
      (mode !== 'retain' ||
        local ||
        !['gold', 'red', 'blue', 'green', 'light', 'dark', 'filament'].includes(chroma.channel) ||
        (chroma.channel === 'filament' &&
          (!Number.isSafeInteger(chroma.distance) || chroma.distance < 1 || chroma.distance > 32)) ||
        !Number.isSafeInteger(chroma.min) ||
        !Number.isSafeInteger(chroma.max) ||
        chroma.min < 0 ||
        chroma.max > 255 ||
        chroma.min >= chroma.max)
    )
      throw Error('Invalid chroma recovery')
    const recovery = chroma && levels(chroma.min, chroma.max)
    const ramp = local ? levels(...local) : null
    // A second segmentation of this exact frame can separate fingers from a prop
    // where the main mask fails. Never read a caller-supplied file or rescale it.
    let alternate
    if (mode === 'remask' || patch.model !== undefined) {
      if (
        mode !== 'remask' ||
        !['biref', 'modnet', 'isnet'].includes(patch.model) ||
        patch.model === name ||
        local ||
        chroma ||
        alphaRange
      )
        throw Error('Invalid alternate mask')
      const other = sharp(join(dir, key + '-' + patch.model + '.png'))
      const meta = await other.metadata()
      if (meta.width !== width || meta.height !== height || meta.channels !== 1)
        throw Error('Wrong alternate mask dimensions')
      alternate = await other
        .extract({ left: x0, top: y0, width: pw, height: ph })
        .greyscale()
        .raw()
        .toBuffer()
    }
    if (layer.length !== pw * ph) throw Error('Invalid matte patch size')
    for (let y = y0, i = 0; y < y1; y++) {
      const end = y * width + x1
      for (let k = y * width + x0; k < end; k++, i++) {
        if (!layer[i]) continue
        let next = ramp ? ramp[raw[k]] : mode === 'retain' ? 255 : 0
        if (alternate) next = curve[alternate[i]]
        // Bound the existing alpha in a measured strip of sheer fabric without
        // painting the source or changing the rest of its folds.
        if (alphaRange) next = Math.max(alphaRange[0], Math.min(alphaRange[1], data[k]))
        if (recovery) {
          const r = rgb[k * 3],
            g = rgb[k * 3 + 1],
            b = rgb[k * 3 + 2]
          // Recover light or dark ink only in its reviewed area. Neutral
          // marks must be bright or dark in all three source channels.
          const value =
            chroma.channel === 'filament'
              ? lineContrast(rgb, k, k % width, y, width, height, chroma.distance)
              : chroma.channel === 'light'
                ? Math.min(r, g, b)
                : chroma.channel === 'dark'
                  ? 255 - Math.max(r, g, b)
                  : chroma.channel === 'gold'
                    ? Math.min(r - b, 2 * (g - b))
                    : chroma.channel === 'green'
                      ? g - Math.max(r, b)
                      : chroma.channel === 'blue'
                        ? b - Math.max(r, g)
                        : r - Math.max(g, b)
          next = Math.max(data[k], recovery[Math.max(0, value)])
        }
        data[k] = Math.round((next * layer[i] + data[k] * (255 - layer[i])) / 255)
      }
    }
  }
  if (config.backdrop?.length) {
    suppressBackdrop(data, rgb, width, height, config.backdrop)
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
