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
  sha256?: string
  files: Record<Part, string>
  source: {
    page: string
    author: string
    license: string
    license_url: string
    attribution?: string
    changes?: string
    notice?: string
  }
  status: string
}
const base = './assets/portraits/'
const index = 'index.jsonl'
const pageSize = 8
const token = (s: string) => s.normalize('NFKC').toLowerCase()
const id = /^[\p{L}\d_-][\p{L}\d._-]{0,109}$/u
const basename = {
  original: /^original\.(?:jpe?g|webp|png|avif)$/i,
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
        seen.has(r.asset_id) ||
        (r.sha256 != null && (typeof r.sha256 !== 'string' || !/^[a-f0-9]{64}$/i.test(r.sha256))) ||
        ![r.width, r.height].every((n) => Number.isSafeInteger(n) && n > 0) ||
        (r.frame_index != null && (!Number.isSafeInteger(r.frame_index) || r.frame_index < 0)) ||
        ![
          r.scene,
          r.clothing,
          r.occlusion,
          r.view,
          r.theme_zh,
          r.framing,
          r.source.page,
          r.source.license_url,
          r.source.attribution,
          r.source.changes,
          r.source.notice,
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
            (!files || !!files.get(file)?.size)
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

export function searchPortraits(rows: RecordRow[], query: string) {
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
      ]
        .flat()
        .join(' '),
    )
    return terms.every((q) => text.includes(q))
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
  const values = [...new Set(rows.map((r) => r[key]).filter(Boolean))]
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
  urls: Map<string, string>
}

export function openPortraits(prepare: (pose: unknown) => () => void) {
  panel(
    '真人动作参考',
    '<div class="rp-tools"><label class="rp-query">' +
      icon('Search') +
      '<input type="search" id="rp-search" aria-label="按动作、穿搭、场景或编号组合搜索" placeholder="动作＋穿搭＋场景或编号"></label>' +
      '<div class="rp-filters"></div>' +
      control('folder', '本机目录', 'FolderOpen', 'quiet') +
      '<input id="rp-dir" type="file" webkitdirectory multiple hidden></div>' +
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
  const notice = $('.rp-notice')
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
    target = portraitAnchor(location.hash)
  const current = () => root.isConnected && modal.open
  const controller = new AbortController()
  function release() {
    for (const url of album.urls.values()) URL.revokeObjectURL(url)
    album.urls.clear()
  }
  function closed() {
    if (current()) return
    controller.abort()
    release()
    modal.removeEventListener('close', closed)
  }
  modal.addEventListener('close', closed)
  function href(file: string) {
    if (!album.files) return base + file
    if (!album.urls.has(file)) album.urls.set(file, URL.createObjectURL(album.files.get(file)!))
    return album.urls.get(file)!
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
  async function loadAlbum(files?: Map<string, File>) {
    const request = ++load
    try {
      if (!files && (standalone || location.protocol === 'file:')) throw Error()
      const data = files ? await files.get(index)!.text() : await read(index)
      const library = portraitIndex(data, files)
      if (!current() || request !== load) return
      if (!library.rows.length) {
        if (all.length) return toast('所选目录没有可用写真，仍在浏览原目录')
        return message(
          '暂无已验收写真',
          library.invalid
            ? '索引或配套文件不完整。请选择包含 index.jsonl 和全部原片的目录。'
            : '可以从本机选择含 index.jsonl 的写真目录，文件只在当前窗口中读取。',
        )
      }
      release()
      album.files = files
      all = library.rows
      invalid = library.invalid
      $('.rp-filters').innerHTML =
        choices(all, 'theme_zh', '全部题材') +
        choices(all, 'view', '全部机位') +
        choices(all, 'framing', '全部景别')
      query.value = ''
      layer = 'original'
      filter(true, target)
      if (notice.hidden) target = undefined
    } catch {
      if (!current() || request !== load) return
      if (all.length) return toast('目录读取失败，仍在浏览原目录')
      message(
        '选择本机写真目录',
        '请选包含 index.jsonl 的 portraits 文件夹。保留文件夹内的原有结构，所选内容只在本机读取。',
      )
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
      '<img src="' +
      safe(href(r.files[k])) +
      '" alt="' +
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
      await Promise.all(images.map((image) => image.decode()))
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
    const rights = [
      r.source.attribution !== r.source.author && r.source.attribution,
      r.source.changes,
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
      '<dt>来源</dt><dd>' +
      source(r.source.page, r.source.author) +
      ' · ' +
      source(r.source.license_url, r.source.license) +
      (rights ? '<details><summary>署名与使用说明</summary><p>' + safe(rights) + '</p></details>' : '') +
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
          '"><img src="' +
          safe(href(r.files.original)) +
          '" loading="lazy" decoding="async" alt="' +
          safe(r.title) +
          '"><b>' +
          safe(r.title) +
          '</b><small>' +
          safe([r.action === r.title ? r.framing : r.action, r.view].filter(Boolean).join(' · ')) +
          '</small></button>',
      )
      .join('')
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
    rows = searchPortraits(series ? portraitSeries(all, series) : all, query.value)
    for (const el of root.querySelectorAll<HTMLSelectElement>('.rp-filters select')) {
      if (clear) el.value = ''
      const field = el.dataset.key!.slice(3) as 'theme_zh' | 'view' | 'framing'
      if (el.value) rows = rows.filter((r) => r[field] === el.value)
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
    const files = new Map<string, File>()
    for (const file of input.files ?? []) {
      const path = file.webkitRelativePath
      files.set(path.slice(path.indexOf('/') + 1), file)
    }
    input.value = ''
    if (!files.has(index)) return toast('请选择含 index.jsonl 的 portraits 目录')
    void loadAlbum(files)
  }
  void loadAlbum()
}
