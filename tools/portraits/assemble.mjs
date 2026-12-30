import { poseFilename } from './poseFrame.mjs'
// Explicit, local-only promotion. No crawl or listing can set review to 'approved'.
// Source manifests and raw masks belong outside the repository. Public index paths
// are generated here and contain no workstation paths, model prompts or secrets.
import assert from 'node:assert/strict'
import {
  existsSync,
  readFileSync,
  mkdirSync,
  writeFileSync,
  appendFileSync,
  unlinkSync,
  statSync,
  realpathSync,
  lstatSync,
  openSync,
  closeSync,
} from 'node:fs'
import { resolve, join, sep } from 'node:path'
import { extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { isArchiveScan, isFortepan, publicationLicense } from './distribute.mjs'
import { coordinates, checkedSource } from './keypoints.mjs'
import { cutout, readMask, skeletonPNG } from './layers.mjs'
import { checkAge, inspect, sha, parts, filenames, safeID, readIndex, readFiles } from './verify.mjs'
const load = (path) => JSON.parse(readFileSync(path, 'utf8'))
const line = (x) => JSON.stringify(x) + '\n'
const themes = { A: '室内与居家', B: '泳装与度假', C: '成熟时装与礼服', D: '舞台与运动' }
const labels = [
  'source',
  'adult',
  'solo',
  'clothed',
  'original',
  'black',
  'white',
  'checker',
  'overlay',
  'hands',
  'action',
]
const changes = '原片未经修改。衍生文件包括同画布透明分割、姿态测量与标注、透明骨架和中文动作说明。'
const notice = '按原片所列摄影许可提供，衍生文件沿用同一许可。摄影许可未授予肖像代言或其他人格权。'
function uri(value) {
  assert(typeof value === 'string' && /^https:\/\/[^ \n<>]+$/.test(value))
  const u = new URL(value)
  assert(!u.username && !u.password && u.port === '')
  return u
}
function sourceInfo(r) {
  const url = uri(r.url)
  const raw = { ...r, original_url: r.url }
  const archive = isArchiveScan(raw) || isFortepan(raw)
  assert(
    archive ||
      (url.hostname === 'upload.wikimedia.org' &&
        url.pathname.startsWith('/wikipedia/commons/') &&
        !url.pathname.includes('/thumb/')),
  )
  url.search = ''
  const page = uri(r.page),
    license = uri(r.license_url)
  assert(
    archive || (page.hostname === 'commons.wikimedia.org' && page.pathname.startsWith('/wiki/File:')),
  )
  assert(publicationLicense(r.license, license.href), 'Unsupported or inconsistent license')
  assert(r.author && r.filename && /^[a-f0-9]{40}$/.test(r.sha1))
  return {
    page: r.page,
    ...(r.provider_url ? { provider_url: uri(r.provider_url).href } : {}),
    original_url: url.href,
    filename: r.filename,
    author: r.author,
    ...(isFortepan(raw) && r.donor && r.donor !== r.author ? { donor: r.donor } : {}),
    sha1: r.sha1,
    license: r.license,
    license_url: license.href,
    attribution: r.attribution || r.author,
    changes,
    notice,
    shot_date: r.taken,
    ...(r.taken.length === 4
      ? {
          shot_min: r.taken_min,
          shot_max: r.taken_max,
          ...(r.date_clock_error ? { camera_clock_uncertain: true, exif_time: r.exif_time } : {}),
        }
      : {}),
    shot_evidence: r.taken_source || r.taken_time || r.taken,
    age_at_shoot: r.age,
    ...(r.age === null ? { age_min: r.age_min, age_max: r.age_max } : {}),
    age_sources: r.age_sources,
    ...(r.permission_note ? { permission_note: r.permission_note } : {}),
    ...(r.age_evidence ? { age_evidence: r.age_evidence } : {}),
    ...(r.frame_evidence ? { frame_evidence: r.frame_evidence } : {}),
  }
}
const validDate = (day) =>
  typeof day === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(day) &&
  Number.isFinite(Date.parse(day)) &&
  new Date(day).toISOString().slice(0, 10) === day

function checkReview(r, marks, hash) {
  assert(r.sha256 === hash && marks?.sha256 === hash, 'Review/source mismatch')
  assert(r.review?.sha256 === hash && r.review.decision === 'approved', 'No per-photo approval')
  assert(
    labels.every((tag) => r.review[tag] === true),
    'Unfinished visual review',
  )
  checkCaptureAge(r)
  assert(
    [
      r.action,
      r.description,
      r.view,
      r.framing,
      r.occlusion,
      r.clothing,
      r.scene,
      r.filename,
      r.author,
    ].every((s) => typeof s === 'string' && s.trim().length > 0),
  )
  assert(r.description.length >= 50 && Object.hasOwn(themes, r.theme))
  assert(r.frame_index == null || (Number.isSafeInteger(r.frame_index) && r.frame_index >= 0))
  assert(safeID(r.series))
}
export function checkCaptureAge(r) {
  checkAge({ ...r, age_at_shoot: r.age })
  r.age_sources.forEach(uri)
  if (/^\d{4}$/.test(r.taken)) {
    assert(typeof r.taken_source === 'string' && r.taken_source.trim())
    const bounds = [r.taken_min, r.taken_max]
    assert(bounds.every((day) => validDate(day) && day.startsWith(r.taken + '-')))
    assert(r.taken_min <= r.taken_max)
    const ages = r.age === null ? [r.age_min, r.age_max] : [r.age, r.age]
    assert(
      validDate(r.birth) &&
        bounds.every(
          (day, i) =>
            Number(day.slice(0, 4)) -
              Number(r.birth.slice(0, 4)) -
              Number(day.slice(5) < r.birth.slice(5)) ===
            ages[i],
        ),
    )
    if (r.date_clock_error) assert(typeof r.exif_time === 'string' && r.exif_time.trim())
  } else assert(validDate(r.taken))
}
export async function create(row, dir, settings, id) {
  const { data, hash } = checkedSource(row)
  checkReview(row, settings, hash)
  const source = sourceInfo(row)
  const measurement = load(join(dir, 'model', hash + '.json'))
  assert(measurement.sha256 === hash)
  const d = coordinates(
    id,
    measurement,
    settings,
    settings.whole ? load(join(dir, 'rtmw', poseFilename(hash, settings.whole?.region))) : null,
  )
  const { width, height } = d
  const m = await sharp(data).metadata()
  assert.deepEqual([row.width, row.height], [width, height])
  assert.deepEqual([m.autoOrient.width, m.autoOrient.height], [width, height])
  const extension = extname(row.filename).slice(1).toLowerCase()
  assert.equal(extension === 'jpg' ? 'jpeg' : extension === 'tif' ? 'tiff' : extension, m.format)
  const mask = await readMask(join(dir, 'segments'), d, settings.mask, data)
  const action = row.description.trim() + '\n\n遮挡与画面边界\n' + row.occlusion.trim() + '\n'
  const content = {
    original: data,
    action: Buffer.from(action),
    keypoints: Buffer.from(JSON.stringify(d, null, 1) + '\n'),
    skeleton: await skeletonPNG(d),
    cutout: await cutout(data, mask),
  }
  assert(d.original_sha256 === hash)
  const record = {
    asset_id: id,
    series_id: row.series,
    frame_index: row.frame_index ?? null,
    title: row.title_zh || row.action,
    theme: row.theme,
    theme_zh: themes[row.theme],
    clothing: row.clothing,
    scene: row.scene,
    action: row.action,
    details: row.details,
    view: row.view,
    framing: row.framing,
    occlusion: row.occlusion,
    tags: row.tags,
    files: filenames(row.series, id, extension),
    sha256: hash,
    format: m.format,
    storage_width: m.width,
    storage_height: m.height,
    width,
    height,
    exif_orientation: d.exif_orientation,
    ...(Object.hasOwn(d, 'source_exif_orientation')
      ? { source_exif_orientation: d.source_exif_orientation }
      : {}),
    orientation_transform: d.orientation_transform,
    source,
    quality: {
      below_2000: Math.max(width, height) < 2000,
      note: [...new Set([row.quality_note, row.source_note].filter(Boolean))].join(' ') || null,
      ...(row.possible_upstream_resize ? { possible_upstream_resize: true } : {}),
      ...(row.camera_spec ? { camera_spec: uri(row.camera_spec).href } : {}),
    },
    matte: {
      model: settings.mask?.model || 'isnet',
      ...(settings.mask?.patches?.some((p) => p.mode === 'remask')
        ? {
            local_models: [
              ...new Set(settings.mask.patches.filter((p) => p.mode === 'remask').map((p) => p.model)),
            ],
          }
        : {}),
      alpha_only_corrections:
        (settings.mask?.patches?.length || 0) + (settings.mask?.backdrop?.length || 0),
    },
    checksums: Object.fromEntries(parts.map((k) => [k, sha(content[k])])),
    bytes: Object.fromEntries(parts.map((k) => [k, content[k].length])),
    status: 'accepted',
    pending_reason: null,
  }
  await inspect(record, content)
  return { record, content }
}
function safeOutput(root, series, id) {
  let dest = realpathSync(root)
  for (const segment of [series, id]) {
    assert(safeID(segment))
    dest = join(dest, segment)
    if (!existsSync(dest)) mkdirSync(dest)
    assert(lstatSync(dest).isDirectory() && realpathSync(dest) === dest)
  }
}
function store(base, record, content) {
  const prefix = realpathSync(base) + sep
  safeOutput(base, record.series_id, record.asset_id)
  const missing = []
  for (const key of parts) {
    const path = join(prefix, record.files[key])
    if (existsSync(path)) {
      assert(lstatSync(path).isFile() && realpathSync(path).startsWith(prefix))
      assert.equal(
        sha(readFileSync(path)),
        record.checksums[key],
        'Existing file differs, will not replace ' + key,
      )
    } else missing.push([path, key])
  }
  for (const [path, key] of missing)
    writeFileSync(path, content[key], { flag: 'wx', mode: key === 'original' ? 0o444 : 0o644 })
  const reread = readFiles(base, record)
  for (const k of parts) assert.equal(sha(reread[k]), record.checksums[k])
  return missing.length
}
export async function ingest(manifest, dir, root) {
  const rows = load(manifest),
    marks = load(join(dir, 'marks.json'))
  mkdirSync(root, { recursive: true })
  const index = join(root, 'index.jsonl')
  if (existsSync(index)) assert(lstatSync(index).isFile(), 'Index must be a regular file')
  const lock = join(root, '.writing')
  const fd = openSync(lock, 'wx')
  let failed = 0
  try {
    const saved = existsSync(index) ? readIndex(index) : []
    const byHash = new Map(saved.map((x) => [x.sha256, x])),
      byId = new Map(saved.map((x) => [x.asset_id, x]))
    const counts = { added: 0, completed: 0, already_present: 0 }
    for (const row of rows) {
      try {
        const previous = byHash.get(row.sha256)
        const id = previous?.asset_id || row.asset_id || 'FC' + row.sha256.slice(0, 16).toUpperCase()
        assert(!byId.has(id) || byId.get(id).sha256 === row.sha256, 'ID is already assigned')
        if (previous) {
          assert.equal(previous.status, 'accepted', 'Do not promote a legacy or pending record')
          assert.equal(
            previous.source.page,
            row.page,
            'Record alternate source separately for exact duplicate',
          )
          assert.deepEqual(
            previous.files,
            filenames(previous.series_id, id, previous.files.original.split('.').pop()),
          )
          if (parts.every((k) => existsSync(join(root, previous.files[k])))) {
            const files = readFiles(root, previous)
            for (const k of parts)
              assert.equal(sha(files[k]), previous.checksums[k], 'Existing file changed')
            counts.already_present++
            continue
          }
        }
        const { record, content } = await create(row, dir, marks[row.local_id], id)
        if (previous) {
          assert.deepEqual(record.files, previous.files)
          assert.deepEqual(record.checksums, previous.checksums, 'Cannot reproduce prior files safely')
        }
        const amount = store(root, previous || record, content)
        if (!previous) {
          let newline = ''
          if (existsSync(index) && statSync(index).size > 0 && readFileSync(index).at(-1) !== 10)
            newline = '\n'
          appendFileSync(index, newline + line(record))
          byHash.set(record.sha256, record)
          byId.set(id, record)
          counts.added++
        } else counts.completed++
        console.log(
          row.local_id,
          id,
          amount,
          Object.values(record.bytes).reduce((a, b) => a + b, 0),
        )
      } catch (error) {
        failed++
        console.error(row.local_id, error.stack.slice(0, 580))
      }
    }
    console.log({ ...counts, failed })
  } finally {
    closeSync(fd)
    unlinkSync(lock)
  }
  if (failed) process.exitCode = 1
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [manifest, dir, root] = process.argv.slice(2)
  if (!manifest || !dir || !root)
    throw Error('Usage: node --experimental-strip-types assemble.mjs REVIEWED.json WORKDIR ALBUM')
  await ingest(manifest, dir, root)
}
