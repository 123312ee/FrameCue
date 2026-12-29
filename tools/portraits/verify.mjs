// Expensive checks run during curation or on request, never in the browser app.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, realpathSync } from 'node:fs'
import { resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { scanBitmap } from '../../src/scan-preview.mjs'
import { svg } from './layers.mjs'

export const sha = (b) => createHash('sha256').update(b).digest('hex')
export const parts = ['original', 'cutout', 'skeleton', 'action', 'keypoints']
export const safeID = (s) =>
  typeof s === 'string' && /^[A-Za-z0-9_-][A-Za-z0-9._-]{0,109}$/.test(s) && !s.endsWith('.')
// Official batches record the age supported by the evidence at the time of the
// photograph. A documented birth year sometimes determines only two possible ages.
export function checkAge(source) {
  const { age_at_shoot: age, age_min: lo, age_max: hi, age_sources: links } = source
  const allowed = (n) => Number.isInteger(n) && n >= 22 && n <= 25
  assert(
    Array.isArray(links) &&
      links.length &&
      links.every((s) => typeof s === 'string' && /^https:\/\/\S+$/.test(s)),
  )
  if (age === null) {
    assert(allowed(lo) && allowed(hi) && hi === lo + 1, 'Age interval outside the reviewed range')
    assert(
      new Set(links.map((link) => new URL(link).origin)).size >= 2,
      'Age interval needs two independent sources',
    )
    assert(typeof source.age_evidence === 'string' && source.age_evidence.trim(), 'Missing age evidence')
  } else {
    assert(allowed(age) && lo === undefined && hi === undefined, 'Missing or conflicting age at capture')
  }
}
export function filenames(series, id, extension) {
  assert(
    safeID(series) && safeID(id) && /^(jpe?g|webp|png|tiff?)$/i.test(extension),
    'Unsafe portrait path',
  )
  const prefix = series + '/' + id + '/'
  return {
    original: prefix + 'original.' + extension,
    cutout: prefix + 'cutout.png',
    skeleton: prefix + 'skeleton.png',
    action: prefix + 'action_zh.txt',
    keypoints: prefix + 'keypoints.json',
  }
}
export function readIndex(file) {
  return readFileSync(file, 'utf8')
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((x) => x.trim())
    .map((s) => JSON.parse(s))
}
export function readFiles(root, r) {
  const base = realpathSync(root)
  assert.deepEqual(r.files, filenames(r.series_id, r.asset_id, r.files.original.split('.').at(-1)))
  const out = {}
  for (const p of parts) {
    const file = resolve(base, r.files[p])
    assert(lstatSync(file).isFile() && realpathSync(file).startsWith(base + sep))
    out[p] = readFileSync(file)
    assert(out[p].length > 0)
  }
  return out
}

function validatePoints(d) {
  const { width: W, height: H, body, hands, mediapipe_33: pose, skeleton, openpose } = d
  assert.equal(body.length, 18)
  assert.equal(pose.length, 33)
  assert.equal(hands.left.points.length, 21)
  assert.equal(hands.right.points.length, 21)
  assert.equal(skeleton.order.length, 18)
  assert.deepEqual(
    body.map((p) => p.name),
    skeleton.order,
  )
  assert.equal(openpose.canvas_width, W)
  assert.equal(openpose.canvas_height, H)
  assert.equal(openpose.people.length, 1)
  assert(
    skeleton.edges.every(
      (edge) => edge.length === 2 && edge.every((n) => Number.isInteger(n) && n >= 0 && n < 18),
    ),
  )
  assert(
    skeleton.hand_edges.every(
      (edge) => edge.length === 2 && edge.every((n) => Number.isInteger(n) && n >= 0 && n < 21),
    ),
  )
  const face = d.wholebody?.face || [],
    feet = d.wholebody?.feet || []
  for (const p of [...body, ...pose, ...hands.left.points, ...hands.right.points, ...face, ...feet]) {
    const { x, y, x_px: u, y_px: v, state, confidence, visibility } = p
    assert(confidence === null || Number.isFinite(confidence))
    assert(visibility === null || (Number.isFinite(visibility) && visibility >= 0 && visibility <= 1))
    if (['visible', 'derived'].includes(state)) {
      assert(
        [x, y, u, v].every(Number.isFinite) &&
          u >= 0 &&
          u < W &&
          v >= 0 &&
          v < H &&
          (u !== 0 || v !== 0),
        p.name,
      )
      assert(Math.abs(u / W - x) <= 1e-8 && Math.abs(v / H - y) <= 1e-8, p.name)
      assert(typeof p.from === 'string' && p.from.length > 0)
    } else {
      assert(['out_of_frame', 'occluded', 'not_detected'].includes(state), p.name)
      assert(
        [x, y, u, v].every((k) => k === null),
        p.name,
      )
    }
  }
  const op = openpose.people[0]
  for (const [pts, arr] of [
    [body, op.pose_keypoints_2d],
    [hands.left.points, op.hand_left_keypoints_2d],
    [hands.right.points, op.hand_right_keypoints_2d],
    [face, op.face_keypoints_2d],
  ]) {
    assert.equal(arr.length, pts.length * 3)
    pts.forEach((p, i) => {
      assert.equal(arr[i * 3], p.x_px)
      assert.equal(arr[i * 3 + 1], p.y_px)
      if (p.x_px === null) assert.equal(arr[i * 3 + 2], null)
      else assert(arr[i * 3 + 2] >= 0 && arr[i * 3 + 2] <= 1)
    })
  }
  assert(body.some((p) => p.state === 'visible'))
}
async function rgba(b, W, H) {
  const m = await sharp(b).metadata()
  assert(m.format === 'png' && m.channels === 4 && m.hasAlpha && m.width === W && m.height === H)
  return sharp(b).raw().toBuffer()
}
export async function inspect(r, files) {
  const { width: W, height: H } = r
  checkAge(r.source)
  const m = await sharp(files.original).metadata()
  assert.equal(m.autoOrient.width, W)
  assert.equal(m.autoOrient.height, H)
  assert.equal(m.orientation || 1, r.exif_orientation)
  assert.equal(m.width, r.storage_width)
  assert.equal(m.height, r.storage_height)
  assert.equal(m.format, r.format)
  if (m.format === 'tiff') {
    const file = files.original
    const bmp = scanBitmap(file.buffer.slice(file.byteOffset, file.byteOffset + file.length))
    const header = new DataView(bmp.buffer)
    assert.equal(header.getInt32(18, true), W)
    assert.equal(header.getInt32(22, true), -H)
  }
  assert.equal(sha(files.original), r.sha256)
  if (r.source.sha1) assert.equal(createHash('sha1').update(files.original).digest('hex'), r.source.sha1)
  for (const k of parts) {
    assert.equal(sha(files[k]), r.checksums[k], r.asset_id + ' ' + k + ' digest')
    assert.equal(files[k].length, r.bytes[k])
  }
  const d = JSON.parse(files.keypoints.toString())
  assert.equal(d.original_sha256, r.sha256)
  assert.equal(d.asset_id, r.asset_id)
  assert.equal(d.width, W)
  assert.equal(d.height, H)
  assert.equal(d.exif_orientation, r.exif_orientation)
  assert.equal(d.orientation_transform, r.orientation_transform)
  assert.equal(d.coordinates.origin, 'top-left')
  validatePoints(d)
  const desc = new TextDecoder('utf-8', { fatal: true }).decode(files.action)
  assert(/[\u4e00-\u9fff]/u.test(desc) && desc.trim().length >= 50 && desc.includes(r.occlusion))
  const fg = await rgba(files.cutout, W, H)
  const rgb = await sharp(files.original)
    .autoOrient()
    .removeAlpha()
    .toColourspace('srgb')
    .raw()
    .toBuffer()
  let empty = 0,
    soft = 0,
    opaque = 0
  for (let n = 0, idx = 0; n < fg.length; n += 4, idx += 3) {
    const a = fg[n + 3]
    if (!a) {
      empty++
      continue
    }
    if (a < 255) soft++
    else opaque++
    if (fg[n] !== rgb[idx] || fg[n + 1] !== rgb[idx + 1] || fg[n + 2] !== rgb[idx + 2])
      throw Error('RGBA versus original RGB mismatch at pixel ' + n / 4)
  }
  assert(
    empty > 0 && soft > 0 && opaque > 0,
    'Expected a non-empty foreground, background and alpha edge',
  )
  const bones = await rgba(files.skeleton, W, H)
  let ink = 0
  for (let n = 3; n < bones.length; n += 4) if (bones[n]) ink++
  assert(ink && ink < W * H * 0.5, 'Expected transparent line art')
  // Compare decoded pixels. Compression differences between PNG encoders are immaterial.
  assert.equal(d.format, 'framecue-portrait/1')
  const redrawn = await sharp(svg(d)).ensureAlpha().raw().toBuffer()
  assert(bones.equals(redrawn), 'Skeleton does not match final keypoints')
  const count = (pts) => pts.filter((p) => p.state === 'visible').length
  return {
    asset_id: r.asset_id,
    original_sha256: r.sha256,
    verified_files: 5,
    opaque,
    soft,
    empty,
    skeleton_pixels: ink,
    observed_body: count(d.body),
    observed_l: count(d.hands.left.points),
    observed_r: count(d.hands.right.points),
  }
}
export async function verify(root) {
  const keys = new Set(),
    hashes = new Set(),
    actions = new Set()
  const rows = readIndex(resolve(root, 'index.jsonl'))
  assert(rows.length > 0, 'No photo entries')
  let ok = 0
  for (const r of rows) {
    try {
      assert(
        r.status === 'accepted' &&
          r.source.page &&
          r.source.license &&
          r.source.license_url &&
          r.source.author,
      )
      assert(!keys.has(r.asset_id) && !hashes.has(r.sha256), 'Repeated photo or ID')
      assert(!actions.has(r.checksums.action), 'Identical description')
      keys.add(r.asset_id)
      hashes.add(r.sha256)
      actions.add(r.checksums.action)
      console.log(JSON.stringify(await inspect(r, readFiles(root, r))))
      ok++
    } catch (error) {
      console.error(r.asset_id, error.message.slice(0, 300))
      process.exitCode = 1
    }
  }
  console.error(ok + '/' + rows.length + ' five-part sets passed')
}
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1]))
  await verify(process.argv[2] || 'assets/portraits')
