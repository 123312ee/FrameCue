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
const pickHint = '解压后，选择单个素材包或多个包所在的上一级目录。'
const pageSize = 8
const token = (s: string) => s.normalize('NFKC').toLowerCase()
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

async function hashPhoto(file: File) {
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

export async function portraitFolders(
  selection: Iterable<File>,
  signal?: AbortSignal,
  progress?: (done: number, count: number) => void,
) {
  const entries = new Map<string, File>()
  const repeated = new Set<string>()
  const manifests = new Set<string>()
  const roots = new Set<string>()
  for (const file of selection) {
    const path = file.webkitRelativePath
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
      const sha = await hashPhoto(entries.get(prefix + row.files.original)!)
      const uid = row.asset_id
      if (byId.has(uid) && byId.get(uid) !== sha) conflicts.add(uid)
      byId.set(uid, sha)
      if (
        (row.sha256 && row.sha256.toLowerCase() !== sha) ||
        (row.checksums && row.checksums.original?.toLowerCase() !== sha)
      )
        throw Error()
      digests.set(row, sha)
    } catch {
      invalid++
    }
  }
  signal?.throwIfAborted()
  const rows: RecordRow[] = []
  const files = new Map<string, File>()
  const albums = new Set<string>()
  const primary = new Map<string, RecordRow>()
  const aliases = new Map<string, string>()
  const copies = new Map<string, RecordRow[]>()
  let duplicates = 0
  for (const { row, prefix } of records) {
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
    if (sha) primary.set(sha, row)
    rows.push(row)
    for (const k of parts) files.set(row.files[k], entries.get(prefix + row.files[k])!)
  }
  return { rows, files, invalid, packs: albums.size, duplicates, copies, aliases }
}

// Authors use many descriptions of the same camera setup. Never infer the
// camera from a body part, an occlusion or the comparison with a previous frame.
const directions = ['正面', '斜前方', '侧面', '斜后方', '背面']
const heights = ['平视', '仰拍', '俯拍']
const distances = ['全身', '七分身', '半身', '近景', '特写', '中景']
const viewGroups = [...directions, ...heights]
const cameraTerms = new Set([...viewGroups, ...distances])
const cameraAliases = new Map([
  ['斜前', '斜前方'],
  ['侧前方', '斜前方'],
  ['斜后', '斜后方'],
  ['侧后方', '斜后方'],
  ['仰视', '仰拍'],
  ['俯视', '俯拍'],
  ['正侧面', '侧面'],
])

export function portraitCamera(row: Pick<RecordRow, 'view' | 'framing'>) {
  const { view = '', framing = '' } = row
  const angle = /[左右斜侧](?:斜|侧)?后|后侧|后方.*偏[左右]|背斜/.test(view)
    ? '斜后方'
    : /正后|后方|背[向面对]|背拍/.test(view)
      ? '背面'
      : /[左右斜侧](?:斜|侧)?前|前侧|前斜|侧.{0,4}偏前|斜侧/.test(view)
        ? '斜前方'
        : /正面|正前|前方|正对|迎面|前面/.test(view)
          ? '正面'
          : /侧|横向/.test(view)
            ? '侧面'
            : ''
  const elevation = /俯|高机位|高角度|[略稍偏较]高|高于|上方|从上往下/.test(view)
    ? '俯拍'
    : /仰|低机位|低角度|[略稍偏较]低|低于|下方|从下往上/.test(view)
      ? '仰拍'
      : /平视|水平|眼[睛部]?[高平]|接近视线|等高|齐平|平拍|视线高度/.test(view)
        ? '平视'
        : ''
  const distance = /特写|大头照/.test(framing)
    ? '特写'
    : /七分|三分之二|四分之三|大腿|上腿|膝|小腿|双腿[上中]段|短裤|踝|脚[未在]|脚出框|鞋尖出框/.test(
          framing,
        ) && !/^全身[，,（(]/.test(framing)
      ? '七分身'
      : /全身|全景|全长|头[顶部]?[至到][足脚鞋]/.test(framing)
        ? '全身'
        : /半身|腰|髋|腹|胯|臀|上身|裤袋/.test(framing)
          ? '半身'
          : /近景|胸|脸部|面部|肩|颈|头像/.test(framing)
            ? '近景'
            : /中景|裙身|裙摆|衣摆/.test(framing)
              ? '中景'
              : ''
  return { angle, elevation, distance }
}

function cameraChoice(r: RecordRow, field: 'theme_zh' | 'view' | 'framing', selected: string) {
  if (field === 'theme_zh') return r.theme_zh === selected
  const { angle, elevation, distance } = portraitCamera(r)
  const groups = field === 'framing' ? [distance] : [angle, elevation]
  return selected === '未标明' ? groups.every((s) => !s) : groups.includes(selected)
}

export function searchPortraits(rows: RecordRow[], query: string, copies?: Map<string, RecordRow[]>) {
  const terms = token(query)
    .split(/[\s+,、]+/)
    .filter(Boolean)
  if (!terms.length) return rows
  return rows.filter((r) => {
    const text = token(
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
    )
    const { angle, elevation, distance } = portraitCamera(r)
    return terms.every((q) => {
      const term = cameraAliases.get(q) ?? q
      if (cameraTerms.has(term)) return term === angle || term === elevation || term === distance
      return text.includes(q)
    })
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
  if (
    row?.sha256 &&
    (typeof input.original_sha256 !== 'string' ||
      row.sha256.toLowerCase() !== input.original_sha256.toLowerCase())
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

export function openPortraits(prepare: (pose: unknown) => () => void) {
  panel(
    '真人动作参考',
    '<div class="rp-tools"><label class="rp-query">' +
      icon('Search') +
      '<input type="search" id="rp-search" aria-label="按动作、穿搭、场景或编号组合搜索" placeholder="动作＋穿搭＋场景"></label>' +
      '<div class="rp-filters"></div>' +
      control('folder', '本机目录', 'FolderOpen', 'quiet') +
      '<input id="rp-dir" type="file" webkitdirectory multiple hidden></div>' +
      '<div class="rp-packs"><span role="status">' +
      pickHint +
      '</span>' +
      source(packsUrl, '下载扩展包') +
      '</div>' +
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
    input = $<HTMLInputElement>('#rp-dir')
  const notice = $('.rp-notice'),
    packStatus = $('.rp-packs span')
  const album: Album = { urls: new Map() }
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
  async function read(file: string) {
    if (album.files) return album.files.get(file)!.text()
    const res = await fetch(href(file), {
      mode: 'same-origin',
      redirect: 'error',
      cache: 'no-store',
      signal: controller.signal,
    })
    if (!res.ok) throw Error('无法读取 ' + file)
    return res.text()
  }
  function message(title: string, body: string) {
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
  async function loadAlbum(selection?: File[]) {
    const request = ++load
    reading?.abort()
    reading = new AbortController()
    try {
      if (!selection && (standalone || location.protocol === 'file:')) throw Error()
      const local = selection
        ? await portraitFolders(selection, reading.signal, (i, n) => {
            if (current() && request === load)
              packStatus.textContent = '正在校验本机原片 ' + (i + 1) + ' / ' + n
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
      invalid = local ? 0 : library.invalid
      $('.rp-filters').innerHTML =
        choices(all, 'theme_zh', '全部题材') +
        choices(all, 'view', '全部机位') +
        choices(all, 'framing', '全部景别')
      query.value = ''
      layer = 'original'
      const requested = local?.aliases.get(target ?? '') ?? target
      // In the offline viewer a link may point at a different unzipped pack.
      // Keep the deep link pending, but make the selected folder usable now.
      if (local && requested && !all.some((r) => r.asset_id === requested)) {
        packInfo += ' · 此目录不含链接中的照片，已显示本机照片'
        filter(true)
      } else {
        filter(true, requested)
        if (notice.hidden) target = undefined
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
      if (current() && request === load) packStatus.textContent = packInfo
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
    } catch {
      if (p.isConnected) p.textContent = '无法读取动作文字，请核对当前目录。'
    }
  }
  // Run the editor's actual fit check once. A close-up can be a useful
  // reference even when it contains no complete arm or leg to import.
  let apply: (() => void) | undefined
  async function checkPose(row: RecordRow) {
    const button = $<HTMLButtonElement>('[data-rp="apply"]')
    const info = $('.rp-use small')
    button.disabled = true
    apply = undefined
    try {
      const data = await read(row.files.keypoints)
      if (!current() || !button.isConnected) return
      apply = prepare(portraitGesture(JSON.parse(data), row))
      button.disabled = false
      info.textContent = '只拟合可见四肢，保留当前造型。'
    } catch (error) {
      if (!current() || !button.isConnected) return
      button.textContent = '仅供参考'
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
  function selectRow(i: number) {
    at = i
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
    for (const b of list.querySelectorAll<HTMLButtonElement>('button'))
      b.ariaPressed = String(b.dataset.rp === 'pick:' + at)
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
      safe(r.asset_id) +
      ' · ' +
      safe(r.theme_zh) +
      '</span>' +
      (album.files ? '' : control('link', '复制链接', undefined, 'plain')) +
      '</div>' +
      '<h3>' +
      safe(r.title) +
      '</h3><p class="rp-meta">' +
      safe([r.view, r.framing, r.scene].filter(Boolean).join(' · ')) +
      '</p>' +
      sequence(r) +
      '<div class="line"><b>动作说明</b>' +
      control('copy', '复制', 'Copy', 'plain') +
      '</div>' +
      '<p class="rp-action" aria-live="polite">正在读取…</p>' +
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
      '<div class="rp-use">' +
      control('apply', '导入姿态', 'PersonStanding', 'primary') +
      '<small aria-live="polite">正在检查可用关节…</small></div></div>'
    $<HTMLButtonElement>('[data-rp="copy"]').disabled = true
    detail.scrollTop = 0
    void viewer()
    void caption(r, $('.rp-action'))
    void checkPose(r)
  }
  function page(i: number) {
    release()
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
          imageSource(r.files.original) +
          ' loading="lazy" decoding="async" alt="' +
          safe(r.title) +
          '"><b>' +
          safe(r.title) +
          '</b><small>' +
          safe([r.action === r.title ? r.framing : r.action, r.view].filter(Boolean).join(' · ')) +
          '</small></button>',
      )
      .join('')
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
    selectRow(i)
    list.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' })
  }
  function filter(clear = false, preferred = '', group = '') {
    root.classList.remove('show-photo')
    if (clear) {
      series = group
      query.value = ''
    }
    rows = searchPortraits(series ? portraitSeries(all, series) : all, query.value, album.copies)
    for (const el of root.querySelectorAll<HTMLSelectElement>('.rp-filters select')) {
      if (clear) el.value = ''
      const field = el.dataset.key!.slice(3) as 'theme_zh' | 'view' | 'framing'
      if (el.value) rows = rows.filter((r) => cameraChoice(r, field, el.value))
    }
    if (!rows.length) {
      if (all.length) message('没有匹配的写真', '减少一个关键词，或清除题材和机位限制。')
      return
    }
    const chosen = preferred ? rows.findIndex((r) => r.asset_id === preferred) : 0
    if (chosen < 0) return message('没有找到此编号', '请检查图片是否已验收，或选择对应的本机写真目录。')
    notice.hidden = true
    page(chosen)
    if (preferred) root.classList.add('show-photo')
  }
  async function run(op: string, b: HTMLButtonElement) {
    const [kind, k] = op.split(':')
    switch (kind) {
      case 'folder':
        return input.click()
      case 'clear':
        return filter(true)
      case 'prev':
      case 'next':
        return page((Math.floor(at / pageSize) + (kind === 'prev' ? -1 : 1)) * pageSize)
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
        if (at !== +k) selectRow(+k)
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
      case 'copy':
        return copy($('.rp-action').textContent || '')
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
    const b = (e.target as Element).closest<HTMLButtonElement>('button[data-rp]')
    if (b)
      void run(b.dataset.rp!, b).catch((err) => {
        if (current()) toast(err)
      })
  }
  root.onchange = (e) => {
    e.stopPropagation()
    if (e.target instanceof HTMLSelectElement) filter()
  }
  let timer = 0
  query.oninput = () => {
    clearTimeout(timer)
    timer = window.setTimeout(() => {
      if (current() && all.length) filter()
    }, 120)
  }
  input.onchange = () => {
    const files = [...(input.files ?? [])]
    input.value = ''
    if (files.length) void loadAlbum(files)
  }
  void loadAlbum()
}
