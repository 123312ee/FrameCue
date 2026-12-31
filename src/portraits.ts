import {
  fitFilters,
  purposeFilters,
  limbLabel,
  limbNames,
  matchesPhoto,
  portraitCamera,
  ratingHint,
  shootLabel,
  shotNumber,
  splitTerms,
  viewGroups,
  distances,
} from './portrait-search.mjs'
import { catalogPose, openPackDirectory } from './portraitPacks.ts'
import { readPortraitZip } from './portrait-zip.ts'
import {
  portraitMarks,
  portraitChoices,
  visibleChoices,
  openingId,
  choiceId,
  verifiedOriginal,
} from './portrait-picks.ts'
import { markTools, changeMark, newWall, photoHint } from './portrait-pick-view.ts'
import { portraitThumbnails } from './portrait-thumbnails.ts'
import { photoDigest, type PublicShot } from './portrait-fetch.ts'
import { gestureLimbs } from './rig-import.ts'
import {
  fitPortrait,
  lockedLimbs,
  poseBases,
  suggestedBase,
  suggestedDoubleSupport,
} from './portrait-pose.ts'
import {
  checkedBrief,
  controlWrists,
  type WristMode,
  photoControl,
  photoGuideStatus,
  photoPrompt,
  referenceStyling,
  photoDependencies,
  preparePhotoGuide,
  savePhotoGuide,
} from './portrait-brief.ts'
import type { GalleryTransfer } from './local-pose.ts'
import type { Recipe } from './engine.ts'
import type { Target } from './mixes.ts'
import { scanBitmap } from './scan-preview.mjs'
import { safe, standalone } from './assets.ts'
import { $, copy, dialog, icon, panel, select, toast, type Icon } from './ui.ts'

const attachments = {
  original: '原片',
  cutout: '抠图 PNG',
  action: '动作 TXT',
  skeleton: '骨架 PNG',
  keypoints: '关键点 JSON',
}
type Part = keyof typeof attachments
const parts = Object.keys(attachments) as Part[]
const layers = { original: '原片', cutout: '抠图', skeleton: '骨架', overlay: '叠加' }
type Layer = keyof typeof layers
type RecordRow = {
  limbs?: number
  guide?: string
  asset_id: string
  series_id: string
  frame_index: number | null
  title: string
  theme: string
  theme_zh: string
  clothing: string
  scene: string
  action: string
  details: string[]
  view: string
  framing: string
  occlusion: string
  tags: string[]
  width: number
  height: number
  quality?: { note?: string | null; possible_upstream_resize?: boolean }
  sha256?: string
  bytes?: Record<Part, number>
  checksums?: Record<Part, string>
  files: Record<Part, string>
  source: {
    page: string
    provider_url?: string
    author: string
    license: string
    license_url: string
    attribution?: string
    changes?: string
    notice?: string
    permission_note?: string
  }
  status: string
}
const base = './assets/portraits/'
const index = 'index.jsonl'
const packsUrl = 'https://github.com/123312ee/FrameCue/releases/tag/portrait-packs-v1'
const pickHint = '可直接打开写真 ZIP，或选择已解压的素材目录。'
const pageSize = 8
const id = /^[\p{L}\d_-][\p{L}\d._-]{0,109}$/u
const basename = {
  original: /^original\.(?:jpe?g|webp|png|avif|tiff?)$/i,
  cutout: /^cutout\.png$/,
  action: /^action_zh\.txt$/,
  skeleton: /^skeleton\.png$/,
  keypoints: /^keypoints\.json$/,
}
export function portraitAnchor(hash: string) {
  if (hash === '#portraits') return ''
  if (hash.startsWith('#portraits=')) {
    try {
      const code = decodeURIComponent(hash.slice('#portraits='.length))
      if (id.test(code)) return code
    } catch {
      /* Ignore invalid URI escapes. */
    }
  }
  return undefined
}

export function portraitSeries(rows: RecordRow[], series: string) {
  const group = rows.filter((r) => r.series_id === series)
  // Retain archive order when the photographer didn't supply a full sequence.
  return group.every((r) => Number.isSafeInteger(r.frame_index))
    ? group.sort((a, b) => a.frame_index! - b.frame_index!)
    : group
}

// Reject bad lines individually. Nothing in a directory selection can refer to the
// network, a second album or an arbitrary local path.
export function portraitIndex(text: string, files?: Map<string, File>) {
  return parseIndex(text, files, false)
}

function parseIndex(text: string, files: Map<string, File> | undefined, merging: boolean) {
  const rows: RecordRow[] = []
  const seen = new Set<string>()
  let invalid = 0
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue
    try {
      const r: RecordRow = JSON.parse(line.trim())
      if (r.status !== 'accepted') continue
      if (
        ![r.asset_id, r.series_id].every((k) => typeof k === 'string' && id.test(k)) ||
        (!merging && seen.has(r.asset_id)) ||
        (r.sha256 != null && (typeof r.sha256 !== 'string' || !/^[a-f0-9]{64}$/i.test(r.sha256))) ||
        ![r.width, r.height].every((n) => Number.isSafeInteger(n) && n > 0) ||
        (r.frame_index != null && (!Number.isSafeInteger(r.frame_index) || r.frame_index < 0)) ||
        ![r.tags, r.details].every((s) => s == null || Array.isArray(s)) ||
        ![
          r.scene,
          r.clothing,
          r.occlusion,
          r.view,
          r.theme_zh,
          r.framing,
          r.source.page,
          r.source.provider_url,
          r.source.license_url,
          r.source.attribution,
          r.source.changes,
          r.source.notice,
          r.source.permission_note,
          r.quality?.note,
          ...[r.tags, r.details].flat(),
        ].every((s) => s == null || typeof s === 'string') ||
        ![r.theme, r.title, r.source.author, r.source.license, r.action].every(
          (s) => typeof s === 'string' && !!s.trim(),
        ) ||
        !parts.every((k) => {
          const file = r.files[k]
          const prefix = r.series_id + '/' + r.asset_id + '/'
          return (
            typeof file === 'string' &&
            file.startsWith(prefix) &&
            basename[k].test(file.slice(prefix.length)) &&
            (!files ||
              (!!files.get(file)?.size && (r.bytes == null || r.bytes[k] === files.get(file)!.size)))
          )
        })
      )
        throw Error()
      // Never trust a suitability flag in a third-party index.
      delete r.limbs
      delete r.guide
      rows.push(r)
      seen.add(r.asset_id)
    } catch {
      invalid++
    }
  }
  return { rows, invalid }
}

// A selection can contain a root album and/or immediate child albums. Never
// search deeper for manifests, follow links in a manifest or read unrelated files.
function folder(s: string) {
  const clean = s.normalize('NFKC')
  return (
    clean.length > 0 &&
    clean === clean.trim() &&
    !clean.startsWith('.') &&
    !clean.endsWith('.') &&
    clean !== '__MACOSX' &&
    !/[\\/<>:"|?*\p{Cc}\p{Cf}]|%[a-f\d]{2}/iu.test(clean)
  )
}

export async function portraitFolders(
  selection: Iterable<File> | Blob,
  signal?: AbortSignal,
  progress?: (done: number, count: number) => void,
) {
  const entries = new Map<string, File>()
  const repeated = new Set<string>()
  const manifests = new Set<string>()
  const roots = new Set<string>()
  const archive = selection instanceof Blob
  if (archive && !globalThis.crypto?.subtle) throw Error('请在本机或 HTTPS 页面校验写真 ZIP。')
  const source = archive
    ? await readPortraitZip(selection, signal, (pc) => progress?.(pc, 0))
    : selection
  for (const item of source) {
    const file = 'file' in item ? item.file : item
    const path = 'file' in item ? item.path : item.webkitRelativePath
    if (!path || path.length > 1024) continue
    const fields = path.split('/')
    if (fields.at(-1) !== file.name || !folder(fields[0])) continue
    if (file.name === index) {
      if (fields.length !== 2 && !(fields.length === 3 && folder(fields[1]))) continue
      roots.add(fields[0])
      manifests.add(path)
    } else if (fields.length !== 4 && fields.length !== 5) continue
    if (entries.has(path)) repeated.add(path)
    entries.set(path, file)
  }
  if (roots.size !== 1) throw Error('请选择含 index.jsonl 的素材包或直接存放这些包的目录。')
  for (const path of repeated) entries.delete(path)
  const records: { row: RecordRow; prefix: string }[] = []
  let invalid = 0
  for (const path of [...manifests].sort()) {
    signal?.throwIfAborted()
    const manifest = entries.get(path)
    const prefix = path.slice(0, -index.length)
    try {
      if (!manifest?.size || manifest.size > 32 * 1024 ** 2) throw Error()
      const parsed = parseIndex(await manifest.text(), undefined, !!globalThis.crypto?.subtle)
      invalid += parsed.invalid
      for (const row of parsed.rows) {
        if (
          parts.every((k) => {
            const file = entries.get(prefix + row.files[k])
            return file?.size && (row.bytes == null || file.size === row.bytes[k])
          })
        )
          records.push({ row, prefix })
        else invalid++
      }
    } catch {
      invalid++
    }
  }

  // Check one original at a time. Never trust the ID, filename or declared
  // digest as proof that two photos contain the same bytes.
  const digests = new Map<RecordRow, string>()
  const byId = new Map<string, string>()
  const conflicts = new Set<string>()
  if (!globalThis.crypto?.subtle && manifests.size > 1)
    throw Error('请用本机离线版或 HTTPS 页面校验多个包的原片。')
  for (const [i, { row, prefix }] of records.entries()) {
    signal?.throwIfAborted()
    progress?.(i, records.length)
    if (!globalThis.crypto?.subtle) continue
    try {
      const sha = await photoDigest(entries.get(prefix + row.files.original)!)
      const uid = row.asset_id
      if (byId.has(uid) && byId.get(uid) !== sha) conflicts.add(uid)
      byId.set(uid, sha)
      if (
        (row.sha256 && row.sha256.toLowerCase() !== sha) ||
        (row.checksums && row.checksums.original?.toLowerCase() !== sha)
      )
        throw Error()
      if (archive) {
        if (!row.checksums?.original) throw Error()
        for (const k of parts) {
          if (k === 'original') continue
          signal?.throwIfAborted()
          if (
            (await photoDigest(entries.get(prefix + row.files[k])!)) !== row.checksums[k]?.toLowerCase()
          )
            throw Error()
        }
      }
      digests.set(row, sha)
    } catch {
      invalid++
    }
  }
  signal?.throwIfAborted()
  if (archive && (invalid || conflicts.size))
    throw Error('ZIP 内有配套文件缺失或校验失败。原有目录已保留。')
  const rows: RecordRow[] = []
  const files = new Map<string, File>()
  const albums = new Set<string>()
  const primary = new Map<string, RecordRow>()
  const aliases = new Map<string, string>()
  const copies = new Map<string, RecordRow[]>()
  let duplicates = 0
  for (const { row, prefix } of records) {
    signal?.throwIfAborted()
    const sha = digests.get(row)
    if (globalThis.crypto?.subtle && !sha) continue
    if (conflicts.has(row.asset_id)) {
      invalid++
      continue
    }
    albums.add(prefix)
    const match = sha && primary.get(sha)
    if (match) {
      duplicates++
      aliases.set(row.asset_id, match.asset_id)
      const other = copies.get(match.asset_id) ?? []
      other.push(row)
      copies.set(match.asset_id, other)
      continue
    }
    if (files.has(row.files.original)) {
      invalid++
      continue
    }
    if (sha) {
      primary.set(sha, row)
      verifiedOriginal.set(row, sha)
    }
    const poseFile = entries.get(prefix + row.files.keypoints)!
    let measured = 0,
      guide: string | undefined
    try {
      const pose = await checkedGesture(row, poseFile)
      measured = gestureLimbs(pose)
      guide = photoGuideStatus(pose)
    } catch {
      // Preserve the photo and caption for review even with unusable joints.
    }
    // This is a session hint, never an addition to a user's original manifest.
    Object.defineProperties(row, { limbs: { value: measured }, guide: { value: guide } })
    rows.push(row)
    for (const k of parts) files.set(row.files[k], entries.get(prefix + row.files[k])!)
  }
  return { rows, files, invalid, packs: albums.size, duplicates, copies, aliases }
}

export { portraitCamera } from './portrait-search.mjs'

function cameraChoice(r: RecordRow, field: 'theme_zh' | 'view' | 'framing', selected: string) {
  if (field === 'theme_zh') return r.theme_zh === selected
  const { angle, elevation, distance } = portraitCamera(r)
  const groups = field === 'framing' ? [distance] : [angle, elevation]
  return selected === '未标明' ? groups.every((s) => !s) : groups.includes(selected)
}

export function searchPortraits(rows: RecordRow[], query: string, copies?: Map<string, RecordRow[]>) {
  const terms = splitTerms(query)
  if (!terms.length) return rows
  return rows.filter((r) => {
    return matchesPhoto(
      r,
      terms,
      [
        r.asset_id,
        r.series_id,
        r.title,
        r.theme_zh,
        r.clothing,
        r.scene,
        r.action,
        r.details,
        r.view,
        r.framing,
        r.occlusion,
        r.tags,
        r.source.author,
        ...(copies?.get(r.asset_id) ?? []).flatMap((v) => [v.asset_id, v.source.author]),
      ]
        .flat()
        .join(' '),
      r.asset_id,
      r.limbs,
      r.guide,
    )
  })
}

const obj = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v)
// Keep unobserved joints null on disk. Convert only in the compatibility copy
// sent to readGesture, whose OpenPose reader uses a zero confidence sentinel.
export function portraitGesture(input: unknown, row?: RecordRow) {
  if (!row && (!obj(input) || !('openpose' in input))) return input
  if (!obj(input) || !obj(input.openpose) || !input.asset_id) throw Error('缺少照片编号或 OpenPose 数据')
  const { canvas_width, canvas_height, people } = input.openpose
  if (
    typeof input.asset_id !== 'string' ||
    !id.test(input.asset_id) ||
    ![canvas_width, canvas_height].every(
      (n) => typeof n === 'number' && Number.isSafeInteger(n) && n > 0,
    )
  )
    throw Error('关键点编号或原片尺寸无效')
  if (
    row &&
    (row.asset_id !== input.asset_id || row.width !== canvas_width || row.height !== canvas_height)
  )
    throw Error('关键点与所选原片的编号或尺寸不符')
  const digest =
    row?.sha256 ?? (row && input.original_sha256 != null ? verifiedOriginal.get(row) : undefined)
  if (
    digest &&
    (typeof input.original_sha256 !== 'string' ||
      digest.toLowerCase() !== input.original_sha256.toLowerCase())
  )
    throw Error('关键点所标记的原片与索引不符')
  if (!Array.isArray(people) || people.length !== 1 || !obj(people[0])) throw Error('需要单人骨架')
  const person = { ...people[0] }
  if (!Array.isArray(person.pose_keypoints_2d) || person.pose_keypoints_2d.length !== 54)
    throw Error('需要 COCO 18 点身体关键点')
  for (const key of [
    'pose_keypoints_2d',
    'hand_left_keypoints_2d',
    'hand_right_keypoints_2d',
    'face_keypoints_2d',
  ]) {
    const a = person[key]
    if (a == null) continue
    if (
      !Array.isArray(a) ||
      a.length % 3 ||
      (key.startsWith('hand') && a.length && a.length !== 63) ||
      !a.every((v, i) => v === null || (Number.isFinite(v) && (i % 3 !== 2 || (v >= 0 && v <= 1))))
    )
      throw Error('关键点坐标或置信度无效')
    person[key] = a.map((v, i) => {
      const j = i - (i % 3)
      return a[j] === null || a[j + 1] === null || a[j + 2] === null ? 0 : v
    })
  }
  return { canvas_width, canvas_height, people: [person] }
}

async function checkedGesture(r: RecordRow, file: Blob) {
  if (file.size > 2 * 1024 ** 2) throw Error('关键点文件过大，请检查格式。')
  if (
    globalThis.crypto?.subtle &&
    r.checksums?.keypoints &&
    (await photoDigest(file)) !== r.checksums.keypoints.toLowerCase()
  )
    throw Error('关键点文件摘要不符，请核对标注。')
  return portraitGesture(JSON.parse(await file.text()), r)
}

const control = (op: string, label: string, symbol?: Icon, cls = '') =>
  '<button type="button" data-rp="' +
  safe(op) +
  '" class="' +
  cls +
  '">' +
  (symbol ? icon(symbol, 16) : '') +
  safe(label) +
  '</button>'

function source(url: string, name: string) {
  return /^https?:\/\/[^/]/i.test(url)
    ? '<a href="' + safe(url) + '" target="_blank" rel="noopener noreferrer">' + safe(name) + ' ↗</a>'
    : safe(name)
}
function choices(rows: RecordRow[], key: 'theme_zh' | 'view' | 'framing', title: string) {
  const values =
    key === 'theme_zh'
      ? [...new Set(rows.map((r) => r[key]).filter(Boolean))]
      : [...(key === 'view' ? viewGroups : distances), '未标明'].filter((value) =>
          rows.some((r) => cameraChoice(r, key, value)),
        )
  return select(
    'rp-' + key,
    title,
    Object.fromEntries(['', ...values].map((s) => [s, s || title])),
    '',
    'inline',
  )
}

type Album = {
  files?: Map<string, File>
  copies?: Map<string, RecordRow[]>
  urls: Map<string, string>
}

export function openPortraits(
  recipe: Recipe,
  locked: boolean,
  targetParts: Target,
  importRecipe: (next: Recipe, sourceBase: string, parts: string[]) => void,
  toStudio?: (transfer: GalleryTransfer) => Promise<void>,
) {
  panel(
    '真人动作参考',
    '<div class="rp-tools"><label class="rp-query">' +
      icon('Search') +
      '<input type="search" id="rp-search" aria-label="按动作、穿搭、场景或编号组合搜索" placeholder="动作＋穿搭＋场景" title="可指定字段，例如 动作=侧坐＋场景=池畔"></label>' +
      '<div class="rp-filters"></div>' +
      control('folder', '本机目录', 'FolderOpen', 'quiet') +
      control('archive', '打开 ZIP', undefined, 'quiet') +
      '<input id="rp-zip" type="file" accept=".zip,application/zip" hidden>' +
      '<input id="rp-dir" type="file" webkitdirectory multiple hidden></div>' +
      '<div class="rp-packs"><span role="status">' +
      pickHint +
      '</span>' +
      control('picks', '精选', 'Heart', 'plain') +
      control('catalog', '查找分包', 'Search', 'plain') +
      source(packsUrl, '下载扩展包') +
      '</div>' +
      '<div class="rp-catalog" hidden></div>' +
      '<div class="rp-grid"><div class="rp-index"><div class="rp-stats"></div><div class="rp-list"></div><div class="rp-pages"></div></div>' +
      '<article class="rp-detail"></article><div class="rp-notice" role="status">正在读取写真目录…</div></div>',
    '',
    'real-portraits',
  )
  const modal = dialog()
  const root = $('#modal section'),
    list = $('.rp-list'),
    detail = $('.rp-detail')
  const query = $<HTMLInputElement>('#rp-search'),
    input = $<HTMLInputElement>('#rp-dir'),
    archiveInput = $<HTMLInputElement>('#rp-zip')
  const notice = $('.rp-notice'),
    packStatus = $('.rp-packs span')
  let album: Album = { urls: new Map() }
  const thumbnails = portraitThumbnails()
  const prefs = portraitMarks()
  const wall = newWall()
  let dismissWall: (() => void) | undefined
  // A directly opened photo may be hidden or under review. An automatic
  // suggestion must still be eligible when the user leaves the contact sheet.
  let opened: RecordRow | undefined
  let all: RecordRow[] = [],
    rows: RecordRow[] = [],
    invalid = 0,
    at = 0
  let layer: Layer = 'original',
    background = 'check',
    opacity = 90
  let load = 0,
    series = '',
    target = portraitAnchor(location.hash),
    packInfo = pickHint
  let reading: AbortController | undefined
  const current = () => root.isConnected && modal.open
  const controller = new AbortController()
  function release() {
    for (const url of album.urls.values()) URL.revokeObjectURL(url)
    album.urls.clear()
  }
  function closed() {
    if (current()) return
    thumbnails.clear()
    controller.abort()
    reading?.abort()
    release()
    modal.removeEventListener('close', closed)
  }
  modal.addEventListener('close', closed)
  function href(file: string) {
    if (!album.files) return base + file
    if (!album.urls.has(file)) album.urls.set(file, URL.createObjectURL(album.files.get(file)!))
    return album.urls.get(file)!
  }
  function imageSource(file: string) {
    return /\.tiff?$/i.test(file) ? 'data-scan="' + safe(file) + '"' : 'src="' + safe(href(file)) + '"'
  }
  // Only the current page and stage need previews. Local originals never
  // leave the user's browser. Download links always point at the TIFF itself.
  async function decodeImage(image: HTMLImageElement, edge = Infinity) {
    const file = image.dataset.scan
    if (!file) return image.decode()
    const local = album.files?.get(file)
    let bytes: ArrayBuffer
    if (local) {
      if (local.size > 64 * 1024 ** 2) throw Error('扫描件过大')
      bytes = await local.arrayBuffer()
    } else {
      const response = await fetch(href(file), {
        mode: 'same-origin',
        redirect: 'error',
        signal: controller.signal,
      })
      if (!response.ok) throw Error('无法读取扫描件')
      bytes = await response.arrayBuffer()
    }
    if (!current() || !image.isConnected) return
    const preview = URL.createObjectURL(new Blob([scanBitmap(bytes, edge)], { type: 'image/bmp' }))
    try {
      image.loading = 'eager'
      image.src = preview
      await image.decode()
    } finally {
      URL.revokeObjectURL(preview)
    }
  }
  async function readFile(file: string): Promise<Blob> {
    if (album.files) return album.files.get(file)!
    const res = await fetch(href(file), {
      mode: 'same-origin',
      redirect: 'error',
      cache: 'no-store',
      signal: controller.signal,
    })
    if (!res.ok) throw Error('无法读取 ' + file)
    return res.blob()
  }
  async function read(file: string) {
    return (await readFile(file)).text()
  }
  function message(title: string, body: string) {
    thumbnails.pause()
    root.classList.remove('show-photo')
    notice.innerHTML =
      '<b>' +
      safe(title) +
      '</b><p>' +
      safe(body) +
      '</p>' +
      (all.length
        ? control('clear', '清除筛选', 'RotateCcw', 'secondary')
        : control('folder', '选择写真目录', 'FolderOpen', 'primary'))
    notice.hidden = false
  }
  async function loadAlbum(selection?: File[] | File, resumeWall = false) {
    const catalogButton = $<HTMLButtonElement>('[data-rp="catalog"]')
    const picksButton = $<HTMLButtonElement>('[data-rp="picks"]')
    picksButton.disabled = true
    catalogButton.disabled = true
    const request = ++load
    const initial = !selection && !target
    if (initial) root.classList.add('opening-wall')
    reading?.abort()
    reading = new AbortController()
    try {
      if (!selection && (standalone || location.protocol === 'file:')) throw Error()
      const local = selection
        ? await portraitFolders(selection, reading.signal, (i, n) => {
            if (current() && request === load)
              packStatus.textContent = n
                ? '正在校验本机写真 ' + (i + 1) + ' / ' + n
                : '正在读取 ZIP ' + i + '%'
          })
        : undefined
      const library = local ?? portraitIndex(await read(index))
      if (!current() || request !== load) return
      if (!library.rows.length) {
        if (all.length)
          return toast(
            library.invalid
              ? '索引、文件或原片校验失败，仍在浏览原目录'
              : '所选目录没有可用写真，仍在浏览原目录',
          )
        return message(
          '暂无已验收写真',
          library.invalid
            ? '索引或配套文件不完整。请选择包含 index.jsonl 和全部原片的目录。'
            : '可以从本机选择含 index.jsonl 的写真目录，文件只在当前窗口中读取。',
        )
      }
      release()
      album.files = local?.files
      album.copies = local?.copies
      packInfo = local
        ? [
            '本机 ' + local.packs + ' 个包',
            local.duplicates && '合并重复 ' + local.duplicates + ' 张',
            local.invalid && '跳过异常 ' + local.invalid + ' 项',
            '仅在此窗口读取',
          ]
            .filter(Boolean)
            .join(' · ')
        : pickHint
      all = library.rows
      if (!local) for (const r of all) Object.assign(r, catalogPose(r.asset_id))
      invalid = local ? 0 : library.invalid
      $('.rp-filters').innerHTML =
        choices(all, 'theme_zh', '全部题材') +
        choices(all, 'view', '全部机位') +
        choices(all, 'framing', '全部景别') +
        select(
          'rp-fit',
          '用途与部位',
          Object.fromEntries(
            ['', ...purposeFilters, ...fitFilters].map((f) => [
              f,
              f === '仅供参考' ? '无法导入 3D' : f === '可导入' ? '可导入 3D' : f || '用途与部位',
            ]),
          ),
          '',
          'inline',
        )
      query.value = ''
      layer = 'original'
      const requested = local?.aliases.get(target ?? '') ?? target
      // In the offline viewer a link may point at a different unzipped pack.
      // Keep the deep link pending, but make the selected folder usable now.
      if (local && requested && !all.some((r) => r.asset_id === requested)) {
        packInfo += ' · 此目录不含链接中的照片，已显示本机照片'
        filter(true)
      } else {
        // Keep the complete index accessible. Opening a specific link must
        // still work when the photo has been hidden from suggestions.
        filter(true, requested || openingId(all, prefs, !!local) || null)
        if (!requested) {
          opened = undefined
          root.classList.remove('show-photo')
        }
        if (notice.hidden) target = undefined
      }
      if (local && resumeWall) {
        // Loading missing photos must not discard a hand-picked list. A plain
        // folder import with no overlap should show the newly loaded album.
        const unfiltered =
          wall.mode === 'picks' &&
          wall.scope === 'focus' &&
          !wall.view &&
          !wall.category &&
          !wall.area &&
          !wall.quality &&
          !wall.series &&
          !wall.query.trim()
        if (requested) resumeWall = false
        else if (
          unfiltered &&
          !visibleChoices(portraitChoices(all), prefs, 'picks').some((item) => item.local)
        ) {
          resumeWall = false
          toast('已载入 ' + all.length + ' 张，首选中没有匹配项。已显示本机目录。')
        } else toast('已载入本机目录 ' + all.length + ' 张，保留当前筛选。')
      }
    } catch (error) {
      if (!current() || request !== load) return
      const reason = selection && error instanceof Error ? error.message : ''
      if (all.length) return toast(reason || '目录读取失败，仍在浏览原目录')
      message(
        '选择本机写真目录',
        reason || '每个包须含 index.jsonl 和配套文件。保持解压后的目录结构，文件只在本机读取。',
      )
    } finally {
      if (current() && request === load) {
        packStatus.textContent = packInfo
        catalogButton.disabled = false
        picksButton.disabled = false
        root.classList.remove('opening-wall')
        if (initial || resumeWall) void run(resumeWall ? 'resume' : 'picks', picksButton)
      }
    }
  }

  async function caption(row: RecordRow, p: HTMLElement) {
    try {
      const value = (await read(row.files.action)).trim()
      if (!value) throw Error()
      if (!p.isConnected) return
      p.textContent = value
      if (row.occlusion && value.includes(row.occlusion))
        for (const note of detail.querySelectorAll('.rp-occlusion')) note.remove()
      $<HTMLButtonElement>('[data-rp="copy"]').disabled = false
      $<HTMLButtonElement>('[data-rp="compose"]').disabled = false
      updateBrief()
      updateGuide()
    } catch {
      if (p.isConnected) p.textContent = '无法读取动作文字，请核对当前目录。'
    }
  }
  // Local to the open dialog. A change of photograph or substitution must
  // never silently replace a hand-edited draft or send it to a service.
  const drafts = new WeakMap<RecordRow, Map<string, string>>()
  let composing = false,
    swapOutfit = false,
    swapHair = false,
    swapScene = false
  let controlMap: ReturnType<typeof photoControl>
  let wristMode: WristMode = 'source'
  const choiceKey = () =>
    [swapOutfit, swapScene, swapHair && !!referenceStyling(rows[at])].map(Number).join(':')
  function updateBrief() {
    const r = rows[at],
      box = $('.rp-brief'),
      raw = $('.rp-action')
    const show = composing && !$<HTMLButtonElement>('[data-rp="compose"]').disabled
    box.hidden = !show
    raw.hidden = show
    for (const el of root.querySelectorAll<HTMLButtonElement>('.rp-tabs [data-rp]'))
      el.ariaPressed = String((el.dataset.rp === 'compose') === show)
    if (!show) return
    const text = $<HTMLTextAreaElement>('.rp-brief textarea')
    const switches = box.querySelectorAll<HTMLInputElement>('input')
    switches[0].checked = swapOutfit
    switches[1].checked = swapScene
    switches[2].checked = swapHair
    switches[2].parentElement!.hidden = !referenceStyling(r)
    for (const field of switches)
      field.onchange = () => {
        swapOutfit = switches[0].checked
        swapScene = switches[1].checked
        swapHair = switches[2].checked
        updateBrief()
      }
    const key = choiceKey()
    const saved = drafts.get(r)?.get(key)
    const refresh = $<HTMLButtonElement>('[data-rp="redraft"]')
    refresh.disabled = saved === undefined
    const links = $('.rp-match')
    const dependencies = () => {
      const cues = photoDependencies(raw.textContent || '', text.value, swapOutfit, swapScene)
      links.hidden = !cues.length
      links.textContent = cues.length ? '核对支点、道具和遮挡 ' : ''
      for (const cue of cues) {
        const b = document.createElement('button')
        b.type = 'button'
        b.className = 'quiet'
        b.textContent = cue
        b.title = '定位「' + cue + '」，核对新搭配里的支撑物和遮挡'
        b.onclick = () => {
          const at = text.value.lastIndexOf(cue)
          if (at < 0) return
          text.focus()
          text.setSelectionRange(at, at + cue.length)
          const after = text.value.slice(at)
          text.scrollTop = Math.max(
            0,
            text.scrollHeight * (1 - after.length / text.value.length) - text.clientHeight / 2,
          )
        }
        links.append(b)
      }
    }
    text.oninput = () => {
      dependencies()
      if (!drafts.has(r)) drafts.set(r, new Map())
      drafts.get(r)!.set(key, text.value)
      refresh.disabled = false
    }
    try {
      text.value =
        saved ?? photoPrompt(recipe, r, raw.textContent || '', swapOutfit, swapScene, swapHair)
    } catch {
      text.value = saved ?? ''
      text.placeholder = '无法组合此条说明，可直接输入提示词。'
    }
    dependencies()
    updateGuide()
  }
  function updateGuide() {
    $<HTMLButtonElement>('[data-rp="flat"]').hidden =
      !controlMap || composing || $<HTMLButtonElement>('[data-rp="compose"]').disabled
    const download = $<HTMLButtonElement>('[data-rp="guide"]')
    download.disabled = !controlMap
    const studio = root.querySelector<HTMLButtonElement>('[data-rp="studio"]')
    if (studio) {
      studio.disabled = !controlMap
      $<HTMLButtonElement>('[data-rp="compose"]').textContent = controlMap
        ? '绘图提示词 · 生图'
        : '绘图提示词'
    }
    $('.rp-brief small').textContent = controlMap
      ? '按照片取景，含提示词、黑底骨架、OpenPose JSON 和署名。' +
        controlMap.canvas_width +
        ' × ' +
        controlMap.canvas_height +
        '，不含原片。'
      : '没有可绘制的身体连线，仍可编辑和复制提示词。'
  }
  // Body chains are independently selectable. Camera and support presets
  // are a separate choice: borrowing an arm must not silently move the legs.
  let apply: (() => void) | undefined
  async function checkPose(row: RecordRow) {
    const button = $<HTMLButtonElement>('[data-rp="apply"]')
    const info = $('.rp-use small')
    button.disabled = true
    apply = undefined
    controlMap = undefined
    try {
      const pose = await checkedGesture(row, await readFile(row.files.keypoints))
      if (!current() || !button.isConnected) return
      const sourceMap = photoControl(pose)
      controlMap = sourceMap
      wristMode = 'source'
      if (sourceMap) {
        const { hands, paired, drift } = controlWrists(sourceMap)
        const label = $('.rp-wrists')
        if (hands) {
          label.hidden = false
          const field = $<HTMLSelectElement>('.rp-wrists select')
          field.querySelector<HTMLOptionElement>('option[value="hand"]')!.disabled = !paired
          field.onchange = () => {
            wristMode = field.value as WristMode
            controlMap = controlWrists(sourceMap, wristMode).map
            updateGuide()
          }
          if (drift.length)
            $('.rp-wrists span').textContent = drift.join('、') + '（相对画面短边），请对照原片。'
        }
      }
      updateGuide()
      const measured = gestureLimbs(pose),
        pinned = lockedLimbs(recipe)
      const possible = measured & ~pinned
      if (!measured)
        throw Error(
          controlMap
            ? '只检出局部关节。可以在「绘图提示词」里导出平面姿态包。'
            : row.guide === 'isolated'
              ? '没有可靠连线，且手部与身体腕点分歧较大。请对照原片和关键点文件。'
              : '没有完整的肩肘腕或髋膝踝。可参考原片或编辑提示词。',
        )
      if (locked) throw Error('请先在工作台解锁动作。')
      if (!possible) throw Error('可用的腿已固定。请先在工作台解锁脚踝。')
      const suggested = pinned ? '' : suggestedBase(row.action, row.details)
      const wanted =
        targetParts === 'all'
          ? possible
          : (['rightArm', 'leftArm', 'rightLeg', 'leftLeg'] as const).reduce(
              (n, key, i) =>
                (Array.isArray(targetParts) ? targetParts : [targetParts]).includes(key)
                  ? n | (1 << i)
                  : n,
              0,
            ) & possible
      const choices = $('.rp-chain')
      choices.innerHTML =
        '<div role="group" aria-label="按人物自身左右选择导入部位">' +
        limbNames
          .map((label, i) => {
            const bit = 1 << i
            const reason = !(measured & bit) ? '关节不全' : pinned & bit ? '脚踝已锁定' : ''
            return (
              '<label' +
              (reason ? ' title="' + reason + '"' : '') +
              '><input type="checkbox" value="' +
              bit +
              '"' +
              (wanted & bit ? ' checked' : '') +
              (reason ? ' disabled' : '') +
              '>' +
              label +
              '</label>'
            )
          })
          .join('') +
        '</div>' +
        (pinned ? '' : select('rp-base', '基础姿势', poseBases, targetParts === 'all' ? suggested : ''))
      const pick = choices.querySelector('select')
      const support = $<HTMLInputElement>('.rp-support input')
      function update() {
        const selected = [...choices.querySelectorAll<HTMLInputElement>('input:checked')].reduce(
          (n, e) => n | Number(e.value),
          0,
        )
        const base = pick?.value ?? ''
        const upright = suggestedDoubleSupport(pose, selected, base)
        support.parentElement!.hidden = !upright
        apply = undefined
        button.disabled = true
        try {
          if (!selected) throw Error('请勾选要导入的手臂或腿。头部和躯干无法单独拟合。')
          const next = fitPortrait(recipe, pose, selected, base, upright && support.checked)
          const labels = limbNames.filter((_, i) => selected & (1 << i))
          apply = () => importRecipe(next, base, labels)
          button.disabled = false
          info.textContent = base
            ? '未选部位沿用「' + poseBases[base] + '」预设。保留人物、衣服和场景。'
            : pinned
              ? '已保留固定脚踝和其他未选部位。'
              : '保留当前姿势，只拟合勾选部位。左右以人物自身为准。'
          info.textContent +=
            selected & 3 ? '深度为估算值，手指和掌向需看原片。' : '深度为估算值，请核对脚下支点。'
        } catch (err) {
          info.textContent = err instanceof Error ? err.message : '无法拟合所选部位。'
        }
      }
      choices.onchange = (event) => {
        event.stopPropagation()
        if (pick && event.target instanceof HTMLInputElement) pick.value = ''
        update()
      }
      support.onchange = (event) => {
        event.stopPropagation()
        update()
      }
      update()
    } catch (error) {
      if (!current() || !button.isConnected) return
      button.textContent = !row.limbs && controlMap ? '仅二维' : '仅供参考'
      info.textContent =
        error instanceof Error && !(error instanceof SyntaxError)
          ? error.message
          : '关键点文件不可用，可复制动作说明。'
    }
  }
  async function viewer() {
    const r = rows[at],
      dark = layer === 'skeleton',
      cut = layer === 'cutout',
      over = layer === 'overlay'
    const bg = dark ? 'black' : cut ? background : 'plain'
    const img = (k: 'original' | 'cutout' | 'skeleton') =>
      '<img ' +
      imageSource(r.files[k]) +
      ' alt="' +
      safe(r.title + ' · ' + layers[k]) +
      '" decoding="async" width="' +
      r.width +
      '" height="' +
      r.height +
      '">'
    $('.rp-stage').innerHTML =
      '<div class="segment" role="group" aria-label="查看图层">' +
      Object.entries(layers)
        .map(([k, label]) => control('layer:' + k, label))
        .join('') +
      '</div>' +
      '<div class="rp-viewport" data-back="' +
      bg +
      '"><div class="rp-canvas" aria-busy="true">' +
      (over ? img('original') + img('skeleton') : img(layer as 'original' | 'cutout' | 'skeleton')) +
      '<small role="status">正在载入…</small></div></div><div class="rp-bottom">' +
      (cut
        ? '<div class="rp-back" role="group" aria-label="查看抠图背景">' +
          control('bg:check', '棋盘格') +
          control('bg:white', '白底') +
          control('bg:black', '黑底') +
          '</div>'
        : over
          ? '<label>骨架<input type="range" min="0" max="100" value="' +
            opacity +
            '" aria-label="骨架不透明度"></label>'
          : '<span>' + r.width + ' × ' + r.height + ' px</span>') +
      control('zoom', '放大', 'Maximize', 'quiet') +
      '</div>'
    for (const b of detail.querySelectorAll<HTMLButtonElement>(
      '.rp-stage [data-rp^="layer:"],.rp-stage [data-rp^="bg:"]',
    ))
      b.ariaPressed = String(b.dataset.rp === 'layer:' + layer || b.dataset.rp === 'bg:' + background)
    if (over) {
      const slider = $<HTMLInputElement>('.rp-bottom input')
      const paint = () =>
        ($('.rp-stage img+img').style.opacity = String((opacity = slider.valueAsNumber) / 100))
      slider.oninput = paint
      paint()
    }
    const canvas = $('.rp-canvas')
    const images = [...canvas.querySelectorAll('img')]
    try {
      await Promise.all(images.map((image) => decodeImage(image)))
      if (images.some((image) => image.naturalWidth !== r.width || image.naturalHeight !== r.height))
        throw Error()
      canvas.querySelector('small')?.remove()
    } catch {
      canvas.textContent = '图片缺失或尺寸不一致，请核对本组文件。'
    } finally {
      canvas.removeAttribute('aria-busy')
    }
  }
  function sequence(r: RecordRow) {
    const group = portraitSeries(all, r.series_id)
    if (group.length < 2) return ''
    const n = group.indexOf(r)
    const status =
      r.frame_index != null ? '帧号 ' + r.frame_index : '组内 ' + (n + 1) + ' / ' + group.length
    const step = (dir: string, label: string, key: Icon, disabled: boolean) =>
      '<button class="mini" data-rp="' +
      dir +
      '" aria-label="' +
      label +
      '" ' +
      (disabled ? 'disabled' : '') +
      '>' +
      icon(key) +
      '</button>'
    return (
      '<div class="rp-sequence">' +
      control('series', series ? '查看全部' : '同组 ' + group.length + ' 张', 'Layers', 'plain') +
      '<small>' +
      status +
      '</small>' +
      step('earlier', '同组上一张', 'ChevronLeft', !n) +
      step('later', '同组下一张', 'ChevronRight', n + 1 === group.length) +
      '</div>'
    )
  }
  function highlight(i: number) {
    at = i
    for (const button of list.querySelectorAll<HTMLButtonElement>('button'))
      button.ariaPressed = String(button.dataset.rp === 'pick:' + i)
  }
  function selectRow(i: number) {
    highlight(i)
    if (!rows.length) return
    const r = rows[i]
    const copies = album.copies?.get(r.asset_id) ?? []
    const note =
      r.quality?.note ||
      (r.quality?.possible_upstream_resize
        ? '发布方可能放大过这张照片。'
        : Math.max(r.width, r.height) < 2000
          ? '来源文件长边不足 2000 像素，按原尺寸保留。'
          : '')
    const rights = [
      r.source.attribution !== r.source.author && r.source.attribution,
      r.source.changes,
      r.source.permission_note,
      r.source.notice,
    ]
      .filter(Boolean)
      .join('\n')
    const links = parts
      .map((k) => {
        const file = r.files[k]
        return (
          '<a href="' +
          safe(href(file)) +
          '" download="' +
          safe(r.asset_id + '-' + file.slice(file.lastIndexOf('/') + 1)) +
          '">' +
          safe(attachments[k]) +
          icon('Download', 13) +
          '</a>'
        )
      })
      .join('')
    detail.innerHTML =
      '<div class="rp-stage"></div><div class="rp-copy"><div class="rp-scroll">' +
      '<div class="rp-ref"><span>' +
      (shotNumber(choiceId(r)) ? '#' + shotNumber(choiceId(r)) + ' · ' : '') +
      safe(r.asset_id) +
      ' · ' +
      safe(r.theme_zh) +
      '</span>' +
      markTools(choiceId(r), prefs) +
      (album.files ? '' : control('link', '复制链接', undefined, 'plain')) +
      '</div>' +
      '<h3>' +
      safe(r.title) +
      '</h3><p class="rp-meta">' +
      safe([r.view, r.framing, r.scene, shootLabel(r)].filter(Boolean).join(' · ')) +
      '</p>' +
      photoHint(choiceId(r)) +
      sequence(r) +
      '<div class="line"><div class="rp-tabs segment" role="group" aria-label="文字内容">' +
      control('description', '动作说明') +
      control('compose', '绘图提示词') +
      '</div>' +
      control('copy', '复制', 'Copy', 'plain') +
      '</div>' +
      '<p class="rp-action" aria-live="polite">正在读取…</p>' +
      '<div class="rp-brief" hidden><div><label><input type="checkbox">用我的穿搭</label>' +
      '<label><input type="checkbox">用我的场景</label>' +
      '<label hidden title="默认保留照片中可见的发型"><input type="checkbox">用我的发型</label></div>' +
      '<label class="rp-wrists" hidden>控制图<select aria-label="二维控制图的手腕来源"><option value="source">保留原标注</option><option value="hand">对齐手部腕点</option><option value="body">只用身体</option></select><span></span></label>' +
      '<div class="rp-match" hidden></div>' +
      '<div>' +
      (toStudio ? control('studio', '本机生图', undefined, 'primary') : '') +
      control('guide', '导出姿态包', 'Download', 'quiet') +
      control('redraft', '恢复自动稿', undefined, 'plain') +
      '</div><textarea aria-label="单张照片绘图提示词" rows="10" spellcheck="false"></textarea>' +
      '<small></small></div>' +
      '<dl class="rp-notes">' +
      (r.clothing ? '<dt>穿搭</dt><dd>' + safe(r.clothing) + '</dd>' : '') +
      (r.occlusion
        ? '<dt class="rp-occlusion">遮挡</dt><dd class="rp-occlusion">' + safe(r.occlusion) + '</dd>'
        : '') +
      (note ? '<dt>原片</dt><dd>' + safe(note) + '</dd>' : '') +
      '<dt>来源</dt><dd>' +
      source(r.source.page, r.source.author) +
      (r.source.page?.startsWith('https://commons.wikimedia.org/') ? ' / Wikimedia Commons / ' : ' · ') +
      source(r.source.license_url, r.source.license) +
      (r.source.provider_url ? ' · ' + source(r.source.provider_url, '摄影方原页') : '') +
      (rights ? '<details><summary>署名与使用说明</summary><p>' + safe(rights) + '</p></details>' : '') +
      (copies.length
        ? '<details><summary>同一原片的其他记录</summary>' +
          copies
            .map(
              (c) =>
                '<p>' +
                safe(c.asset_id) +
                ' · ' +
                source(c.source.page, c.source.author) +
                (c.source.page?.startsWith('https://commons.wikimedia.org/')
                  ? ' / Wikimedia Commons / '
                  : ' · ') +
                source(c.source.license_url, c.source.license) +
                (c.source.provider_url ? ' · ' + source(c.source.provider_url, '摄影方原页') : '') +
                '</p>',
            )
            .join('') +
          '</details>'
        : '') +
      '</dd></dl>' +
      '<b>下载文件</b><div class="rp-downloads">' +
      links +
      '</div></div>' +
      '<div class="rp-use"><div class="rp-chain"></div>' +
      '<label class="rp-support" hidden><input type="checkbox" checked aria-label="双脚贴地">双脚贴地<span>若原片中有一脚抬起，请取消勾选</span></label>' +
      '<div class="rp-transfer"><button type="button" data-rp="flat" class="secondary" hidden>用原片姿态</button>' +
      control('apply', '拟合到 3D', 'PersonStanding', 'primary') +
      '</div>' +
      '<small aria-live="polite">正在检查可用关节…</small></div></div>'
    $<HTMLButtonElement>('[data-rp="copy"]').disabled = true
    $<HTMLButtonElement>('[data-rp="compose"]').disabled = true
    $<HTMLButtonElement>('[data-rp="description"]').ariaPressed = 'true'
    $<HTMLButtonElement>('[data-rp="guide"]').disabled = true
    detail.scrollTop = 0
    void viewer()
    void caption(r, $('.rp-action'))
    void checkPose(r)
  }
  function page(i: number, auto = true, keepDetail = false) {
    // A matching photo still owns the active object URLs and wrist controls.
    if (!keepDetail) release()
    const n = Math.floor(i / pageSize),
      start = n * pageSize,
      pages = Math.ceil(rows.length / pageSize)
    $('.rp-stats').innerHTML =
      '<b>' +
      rows.length +
      ' 张</b><small>' +
      (series ? '同组' : album.files ? '本机' : '内置') +
      (invalid ? ' · 已跳过 ' + invalid + ' 项' : '') +
      '</small>' +
      control('clear', '重置', 'RotateCcw', 'plain')
    list.innerHTML = rows
      .slice(start, start + pageSize)
      .map(
        (r, j) =>
          '<button type="button" data-rp="pick:' +
          (start + j) +
          '" title="' +
          safe(r.title) +
          '"><img ' +
          (album.files && !/\.tiff?$/i.test(r.files.original)
            ? 'data-thumbnail="' +
              safe(r.files.original) +
              '" width="' +
              r.width +
              '" height="' +
              r.height +
              '"'
            : imageSource(r.files.original)) +
          ' loading="lazy" decoding="async" alt="' +
          safe(r.title) +
          '"><b>' +
          safe(r.title) +
          '</b><small>' +
          safe([r.action === r.title ? r.framing : r.action, r.view].filter(Boolean).join(' · ')) +
          '</small>' +
          (limbLabel(r.limbs, r.guide)
            ? '<small class="rp-fit" data-ready="' +
              !!r.limbs +
              '">' +
              limbLabel(r.limbs, r.guide) +
              '</small>'
            : '') +
          '</button>',
      )
      .join('')
    thumbnails.show(list, album.files)
    const scans = list.querySelectorAll<HTMLImageElement>('img[data-scan]')
    void (async () => {
      for (const image of scans) {
        if (!current() || !image.isConnected) break
        try {
          await decodeImage(image, 440)
        } catch {
          image.alt = '扫描预览不可用'
        }
      }
    })()
    $('.rp-pages').innerHTML =
      pages > 1
        ? control('prev', '上一页', 'ChevronLeft', 'quiet') +
          '<span>' +
          (n + 1) +
          ' / ' +
          pages +
          '</span>' +
          control('next', '下一页', 'ChevronRight', 'quiet')
        : ''
    if (pages > 1) {
      $<HTMLButtonElement>('[data-rp="prev"]').disabled = !n
      $<HTMLButtonElement>('[data-rp="next"]').disabled = n + 1 === pages
    }
    list.scrollTop = 0
    if (!keepDetail) opened = undefined
    if (!auto) {
      at = i
      detail.innerHTML =
        '<p class="caption">当前页没有可自动打开的精选。可从列表主动查看，或在「已隐藏」中恢复。</p>'
      return
    }
    if (keepDetail) highlight(i)
    else selectRow(i)
    list.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' })
  }
  function turnPage(start: number) {
    const next = rows.slice(start, start + pageSize)
    const id = openingId(next, prefs, true)
    page(id ? start + next.findIndex((r) => r.asset_id === id) : start, !!id)
  }
  function refreshMarks() {
    const tools = detail.querySelector<HTMLElement>('.rp-ref .pick-marks')
    if (tools) tools.outerHTML = markTools(choiceId(rows[at]), prefs)
  }
  function leaveWall() {
    dismissWall = undefined
    const row = rows[at]
    if (!notice.hidden || !row || opened === row) return
    if (detail.querySelector('.rp-ref') && openingId([row], prefs, true)) return
    const id = openingId(rows, prefs, !!album.files)
    page(id ? rows.findIndex((r) => r.asset_id === id) : at, !!id)
  }
  function filter(clear = false, preferred: string | null = '', group = '') {
    const sameScope = !clear || series === group
    root.classList.remove('show-photo')
    if (clear) {
      series = group
      query.value = ''
    }
    let matches = searchPortraits(series ? portraitSeries(all, series) : all, query.value, album.copies)
    for (const el of root.querySelectorAll<HTMLSelectElement>('.rp-filters select')) {
      if (clear) el.value = ''
      const field = el.dataset.key!.slice(3) as 'theme_zh' | 'view' | 'framing' | 'fit'
      if (el.value)
        matches = matches.filter((r) =>
          field === 'fit'
            ? matchesPhoto(r, [el.value], '', r.asset_id, r.limbs, r.guide)
            : cameraChoice(r, field, el.value),
        )
    }
    if (!matches.length) {
      if (all.length)
        message('没有匹配的写真', ratingHint(query.value) || '减少一个关键词，或清除题材和机位限制。')
      return
    }
    // Use object identity so a different album with the same ID cannot inherit
    // a local draft, blob URL or posture. Keep the current row through an empty search.
    const keep =
      sameScope &&
      (preferred === '' || preferred === rows[at]?.asset_id) &&
      detail.querySelector('.rp-ref')
        ? matches.indexOf(rows[at])
        : -1
    const id = preferred === '' && keep < 0 ? openingId(matches, prefs, true) : preferred
    const chosen = keep >= 0 ? keep : id ? matches.findIndex((r) => r.asset_id === id) : 0
    if (chosen < 0) return message('没有找到此编号', '请检查图片是否已验收，或选择对应的本机写真目录。')
    rows = matches
    notice.hidden = true
    page(chosen, keep >= 0 || !!id, keep >= 0)
    if (preferred) {
      opened = rows[at]
      root.classList.add('show-photo')
    }
  }
  // A remote preview gets its own transient album. In particular, a path in
  // this index may never resolve against a file in the user's local album.
  const publicRows = new Map<string, RecordRow>()
  function inspect(shot: PublicShot) {
    // Reuse only verified public metadata as a draft key. The files stay
    // confined to the current preview, even if an album has the same ID.
    let row = publicRows.get(shot.id)
    if (!row) {
      ;[row] = portraitIndex(shot.line, shot.files).rows
      if (!row || row.asset_id !== shot.id) throw Error('照片与公开索引不符。')
      Object.assign(row, catalogPose(row.asset_id))
      publicRows.set(shot.id, row)
    }
    thumbnails.pause()
    clearTimeout(timer)
    const original = {
      album,
      all,
      rows,
      at,
      series,
      layer,
      opacity,
      background,
      hidden: notice.hidden,
      opened,
      selected: !!detail.querySelector('.rp-ref'),
      showing: root.classList.contains('show-photo'),
      composing,
      swapOutfit,
      swapHair,
      swapScene,
      top: list.scrollTop,
    }
    release()
    album = { files: shot.files, urls: new Map() }
    rows = all = [row]
    opened = row
    series = ''
    layer = 'original'
    notice.hidden = true
    root.classList.add('show-photo')
    selectRow(0)
    return () => {
      release()
      ;({
        album,
        all,
        rows,
        at,
        series,
        layer,
        opacity,
        background,
        composing,
        swapOutfit,
        swapHair,
        swapScene,
      } = original)
      root.classList.toggle('show-photo', original.showing)
      notice.hidden = original.hidden
      detail.replaceChildren()
      if (rows.length) {
        page(at, original.selected)
        list.scrollTop = original.top
      }
      opened = original.opened
    }
  }
  // A downloaded shot has no row in the underlying album. In other layers
  // the list's first thumbnail can belong to a completely different person.
  async function studioOriginal(row: RecordRow) {
    const displayed = detail.querySelector<HTMLImageElement>('.rp-canvas img')
    if ((layer === 'original' || layer === 'overlay') && displayed?.naturalWidth) return displayed
    const image = new Image()
    image.hidden = true
    const file = row.files.original
    if (/\.tiff?$/i.test(file)) image.dataset.scan = file
    else image.src = href(file)
    detail.append(image)
    try {
      await decodeImage(image, 640)
      return image
    } catch {
      return null
    } finally {
      image.remove()
    }
  }
  async function run(op: string, b: HTMLButtonElement) {
    const [kind, k] = op.split(':')
    switch (kind) {
      case 'resume':
      case 'picks':
      case 'catalog': {
        const filters = [...root.querySelectorAll<HTMLSelectElement>('.rp-filters select')]
          .map((s) => s.value)
          .filter((s) => s && s !== '未标明')
        const choices = portraitChoices(all)
        const available = new Set(choices.filter((c) => c.local).map((c) => c.id))
        if (kind === 'catalog') {
          Object.assign(wall, newWall(), {
            mode: 'catalog',
            query: [query.value, ...filters].filter(Boolean).join('＋'),
          })
        } else if (kind === 'picks' && wall.mode === 'catalog') Object.assign(wall, newWall())
        dismissWall = openPackDirectory(
          $('.rp-catalog'),
          b,
          wall.query,
          (id) => available.has(id),
          (id) => {
            clearTimeout(timer)
            filter(true, id)
          },
          inspect,
          {
            state: wall,
            prefs,
            choices,
            files: album.files,
            folder: () => input.click(),
            archive: () => archiveInput.click(),
            loaded: all.length,
            onMarksChanged: refreshMarks,
          },
          leaveWall,
        )
        return
      }
      case 'folder':
        return input.click()
      case 'archive':
        return archiveInput.click()
      case 'clear':
        return filter(true)
      case 'prev':
      case 'next':
        return turnPage((Math.floor(at / pageSize) + (kind === 'prev' ? -1 : 1)) * pageSize)
      case 'series':
        return filter(true, rows[at].asset_id, series ? '' : rows[at].series_id)
      case 'earlier':
      case 'later': {
        const here = rows[at]
        const members = portraitSeries(all, here.series_id)
        const other = members[members.indexOf(here) + (kind === 'later' ? 1 : -1)]
        if (other) return filter(true, other.asset_id, here.series_id)
        return
      }
      case 'pick':
        if (at !== +k || !detail.querySelector('.rp-ref')) selectRow(+k)
        opened = rows[at]
        root.classList.add('show-photo')
        return
      case 'back':
        root.classList.remove('show-photo')
        list.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' })
        return
      case 'layer':
        if (layer === k) return
        layer = k as Layer
        return viewer()
      case 'bg':
        background = k
        $('.rp-viewport').dataset.back = k
        for (const item of root.querySelectorAll<HTMLButtonElement>('.rp-back button'))
          item.ariaPressed = String(item === b)
        return
      case 'zoom': {
        const box = $('.rp-viewport')
        const zoom = box.classList.toggle('rp-zoom')
        b.innerHTML = icon(zoom ? 'Minimize' : 'Maximize', 16) + (zoom ? '还原' : '放大')
        box.scrollTop = (box.scrollHeight - box.clientHeight) / 2
        box.scrollLeft = (box.scrollWidth - box.clientWidth) / 2
        return
      }
      case 'flat':
      case 'compose':
      case 'description':
        composing = kind !== 'description'
        updateBrief()
        updateGuide()
        if (composing) $('.rp-brief').scrollIntoView({ block: 'nearest' })
        if (kind === 'flat') $<HTMLButtonElement>('[data-rp="guide"]').focus()
        return
      case 'redraft':
        drafts.get(rows[at])?.delete(choiceKey())
        return updateBrief()
      case 'studio': {
        if (!controlMap || !toStudio) return
        const box = $<HTMLTextAreaElement>('.rp-brief textarea')
        const draft = box.value,
          key = choiceKey()
        const guide = preparePhotoGuide(rows[at], controlMap, draft, wristMode)
        const elements = [...modal.childNodes],
          cls = modal.className
        const ready = () =>
          current() &&
          b.isConnected &&
          !root.classList.contains('picking-packs') &&
          notice.hidden &&
          composing &&
          controlMap === guide.map &&
          choiceKey() === key &&
          box.value === draft
        const label = b.textContent
        b.disabled = true
        b.textContent = '连接中…'
        try {
          const preview = await studioOriginal(rows[at])
          if (!ready()) return
          await toStudio({
            guide,
            preview,
            current: ready,
            back: () => {
              modal.className = cls
              modal.replaceChildren(...elements)
              b.focus({ preventScroll: true })
            },
          })
        } finally {
          b.disabled = false
          b.textContent = label
        }
        return
      }
      case 'guide':
        if (controlMap) {
          b.disabled = true
          try {
            await savePhotoGuide(
              rows[at],
              controlMap,
              $<HTMLTextAreaElement>('.rp-brief textarea').value,
              wristMode,
            )
          } finally {
            if (b.isConnected) b.disabled = false
          }
        }
        return
      case 'copy':
        return copy(
          composing
            ? checkedBrief($<HTMLTextAreaElement>('.rp-brief textarea').value)
            : $('.rp-action').textContent || '',
        )
      case 'link':
        return copy(
          location.origin + location.pathname + '#portraits=' + encodeURIComponent(rows[at].asset_id),
        )
      case 'apply':
        return apply?.()
    }
  }
  root.insertAdjacentHTML(
    'afterbegin',
    '<div class="rp-return">' + control('back', '返回列表', 'ChevronLeft', 'plain') + '</div>',
  )
  root.onclick = (e) => {
    if (detail.contains(e.target as Node)) opened = rows[at]
    const mark = (e.target as Element).closest<HTMLButtonElement>('.rp-detail button[data-mark]')
    if (mark) {
      changeMark(mark, prefs)
      refreshMarks()
      detail
        .querySelector<HTMLButtonElement>('[data-mark="' + mark.dataset.mark + '"]')
        ?.focus({ preventScroll: true })
      return
    }
    const b = (e.target as Element).closest<HTMLButtonElement>('button[data-rp]')
    if (b)
      void run(b.dataset.rp!, b).catch((err) => {
        if (current()) toast(err)
      })
  }
  root.onchange = (e) => {
    e.stopPropagation()
    if (e.target instanceof HTMLSelectElement && e.target.closest('.rp-filters')) filter()
  }
  let timer = 0
  query.oninput = () => {
    clearTimeout(timer)
    timer = window.setTimeout(() => {
      if (current() && all.length) filter()
    }, 120)
  }
  for (const field of [input, archiveInput])
    field.onchange = () => {
      const files = [...(field.files ?? [])]
      field.value = ''
      if (files.length) {
        const resumeWall = !!dismissWall
        if (resumeWall) {
          wall.query = $<HTMLInputElement>('#rp-pack-search').value
          dismissWall?.()
        } else Object.assign(wall, newWall())
        void loadAlbum(field === archiveInput ? files[0] : files, resumeWall)
      }
    }
  void loadAlbum()
}
