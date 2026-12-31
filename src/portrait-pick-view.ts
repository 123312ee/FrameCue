import { safe, saveData } from './assets.ts'
import { copy, icon, toast } from './ui.ts'
import {
  limbLabel,
  numberedId,
  pickEdit,
  pickReview,
  portraitCamera,
  purposeFilters,
  purposeHint,
  ratingHint,
  shotNumber,
  shootLocation,
  shootLabel,
  splitTerms,
  type PickScope,
} from './portrait-search.mjs'
import {
  groupChoices,
  chapter,
  groupId,
  readPickView,
  visibleChoices,
  themes,
  type Choice,
  type Picks,
  type Mark,
  type Wall,
} from './portrait-picks.ts'
import { portraitThumbnails } from './portrait-thumbnails.ts'

export type WallState = {
  mode: Wall | 'catalog'
  category: string
  area: string
  purpose: string
  quality: string
  series: string
  grouped: boolean
  scope: PickScope
  view?: string[]
  query: string
  top: number
}
export const newWall = (): WallState => ({
  mode: 'picks',
  category: '',
  area: '',
  purpose: '',
  quality: '',
  series: '',
  grouped: false,
  scope: 'focus',
  view: undefined,
  query: '',
  top: 0,
})
export type PickBoard = {
  state: WallState
  prefs: Picks
  choices: Choice[]
  files?: Map<string, File>
  folder: () => void
  archive: () => void
  loaded: number
  onMarksChanged?: () => void
}
const walls = { picks: '精选', heart: '喜欢', hide: '已隐藏', review: '待复核', catalog: '全部分包' }
const scopes = {
  focus: '首选',
  reserve: '更多参考',
  archive: '已移出',
  unknown: '地点未核',
  all: '旧版全部',
}
export function photoHint(id: string, tile = false) {
  const review = pickReview(id)
  const edit = pickEdit(id)
  const reason =
    edit && (!tile || edit.scope === 'archive' || edit.scope === 'focus')
      ? '<small class="pick-note pick-reason">' + safe(edit.reason) + '</small>'
      : ''
  if (!review) return reason
  return (
    reason +
    ('<small class="pick-note' +
      (review.pending ? ' pending' : '') +
      '">' +
      (review.pending ? (review.priority ? '优先复核 · ' : '待复核 · ') : '') +
      safe(review.note) +
      '</small>')
  )
}
export const markTools = (id: string, prefs: Picks) => {
  if (!id) return ''
  const mark = prefs.get(id),
    liked = mark === 'heart',
    hidden = mark === 'hide'
  return (
    '<span class="pick-marks">' +
    '<button type="button" class="plain" data-mark="heart" data-id="' +
    id +
    '" aria-label="' +
    (liked ? '取消喜欢' : '喜欢') +
    '" aria-pressed="' +
    liked +
    '" title="' +
    (liked ? '取消喜欢' : pickReview(id)?.pending ? '加入喜欢，保留复核标记' : '喜欢，加入精选') +
    '">' +
    icon('Heart', 16) +
    '</button>' +
    '<button type="button" class="plain" data-mark="hide" data-id="' +
    id +
    '" aria-label="' +
    (hidden ? '恢复这张照片' : '在精选中隐藏') +
    '" aria-pressed="' +
    hidden +
    '" title="' +
    (hidden ? '恢复到原来的分类' : '从精选隐藏，保留原片') +
    '">' +
    (hidden ? icon('RotateCcw', 16) + '恢复' : icon('Minus', 16)) +
    '</button></span>'
  )
}
export function changeMark(b: HTMLButtonElement, prefs: Picks) {
  const type = b.dataset.mark as Mark,
    id = b.dataset.id!
  if (!prefs.toggle(id, type)) toast('浏览器无法保存偏好，本次窗口里仍可使用。')
  else if (type === 'hide')
    toast(prefs.get(id) === 'hide' ? '已移出精选，可在「已隐藏」恢复。' : '已恢复，仍可在原目录找到。')
  else
    toast(
      prefs.get(id) === 'heart'
        ? pickReview(id)?.pending
          ? '已加入喜欢，仍保留在待复核。'
          : '已加入喜欢和精选。'
        : '已取消喜欢。',
    )
}
function creditLine(pic: NonNullable<Choice['credit']>) {
  const link = (url: string, label: string) =>
    '<a href="' + safe(url) + '" target="_blank" rel="noopener noreferrer">' + safe(label) + ' ↗</a>'
  return (
    '<div class="pick-source" title="' +
    safe(
      ['attribution' in pic ? pic.attribution : '', pic.permission_note].filter(Boolean).join(' · '),
    ) +
    '">' +
    link(pic.page, pic.author) +
    link(pic.license_url, pic.license) +
    '</div>'
  )
}
function tile(group: Choice[], prefs: Picks) {
  const [{ id, credit, local, countBytes, card, limbs, guide }] = group
  const number = shotNumber(id)
  const edit = pickEdit(id)
  const image = credit
    ? '<img loading="lazy" decoding="async" alt="" width="' +
      credit.width +
      '" height="' +
      credit.height +
      '" src="data:image/webp;base64,' +
      credit.image +
      '">'
    : local && !/\.tiff?$/i.test(local.files.original)
      ? '<img alt="" data-thumbnail="' +
        safe(local.files.original) +
        '" width="' +
        local.width +
        '" height="' +
        local.height +
        '">'
      : '<span class="pick-file">' +
        icon('Image', 32) +
        '<span>' +
        safe(local ? '本机原片' : '查看分包原片') +
        '</span></span>'
  const target = local ? 'data-pk-id' : 'data-pk-open'
  const location = shootLocation(card, id)
  const body = portraitCamera(card)
  const sourceSize = card.width && card.height ? card.width + ' × ' + card.height : ''
  const info = [body.angle, body.distance, limbLabel(limbs, guide), sourceSize]
    .filter(Boolean)
    .join(' · ')
  const title = local ? '查看本张' : '从 GitHub 读取本张的五项文件'
  const size = local ? '已载入' : Math.ceil(countBytes! / 1024 ** 2) + ' MiB'
  return (
    '<article class="pick-card" data-pick="' +
    id +
    '"><div class="pick-visual">' +
    '<button type="button" class="pick-thumb" ' +
    target +
    '="' +
    id +
    '" title="' +
    title +
    '" aria-label="' +
    title +
    ' · ' +
    safe(card.action) +
    '">' +
    image +
    '<span class="pick-size">' +
    (local ? icon('Check', 13) : icon('Download', 13)) +
    '<span data-progress>' +
    size +
    '</span></span></button>' +
    (number
      ? '<button type="button" class="pick-id" data-copy-id="' +
        id +
        '" aria-label="复制 #' +
        number +
        ' 的完整编号" title="复制 ' +
        id +
        '">#' +
        number +
        '</button>'
      : '') +
    (group.length > 1
      ? '<button class="pick-stack" data-stack="' +
        safe(groupId(card)) +
        '" type="button" title="展开这个系列">' +
        icon('Layers', 14) +
        ' ' +
        (chapter(card) || '同组') +
        ' ' +
        group.length +
        ' 张</button>'
      : '') +
    '</div><div class="pick-about"><div><b title="' +
    safe(card.action) +
    '">' +
    safe(edit?.label || card.action) +
    '</b><small>' +
    safe(info || card.framing || id) +
    '</small></div>' +
    markTools(id, prefs) +
    '</div>' +
    (location
      ? '<div class="pick-place"><a target="_blank" rel="noopener noreferrer" href="' +
        safe(location.source) +
        '" title="查看拍摄地点依据">' +
        safe(shootLabel(card, id)) +
        ' ↗</a></div>'
      : credit
        ? '<div class="pick-place">地点未核 · 未见成人分级</div>'
        : '') +
    photoHint(id, true) +
    (credit
      ? creditLine(credit)
      : '<small class="pick-source">' +
        safe(local ? '请在详情查看来源与许可' : '在详情查看原片及许可') +
        '</small>') +
    '</article>'
  )
}
// Keep the whole frame, including fingers at the edges. A landscape shot
// gets more width in a full row instead of sitting between two large bands.
function sheet(groups: Choice[][], prefs: Picks, featured: boolean) {
  const tiles = groups.map((group) => tile(group, prefs))
  if (!featured || groups.length % 4 !== 0) return tiles.join('')
  const markup = []
  for (let i = 0; i < groups.length; i += 4) {
    const widths = groups.slice(i, i + 4).map(([{ card }]) => {
      const ratio = card.width && card.height ? card.width / card.height : 0.8
      return Math.max(0.76, Math.min(1.5, ratio)).toFixed(3)
    })
    markup.push(
      '<div class="pick-run" style="--widths:' +
        widths.join('fr ') +
        'fr">' +
        tiles
          .slice(i, i + 4)
          .map((html, j) => '<div style="--ratio:' + widths[j] + '">' + html + '</div>')
          .join('') +
        '</div>',
    )
  }
  return markup.join('')
}
export function mountPicks(
  host: HTMLElement,
  board: PickBoard,
  render: () => void,
  signal: AbortSignal,
) {
  const { state: s, choices, prefs } = board
  const query = host.querySelector<HTMLInputElement>('#rp-pack-search')!
  const head = host.querySelector<HTMLElement>('.pk-head')!
  const results = host.querySelector<HTMLElement>('.pk-results')!
  const back = host.querySelector<HTMLButtonElement>('[data-pk-back]')!
  const panel = host.querySelector<HTMLElement>('.pk-ideas')!
  const thumbs = portraitThumbnails()
  signal.addEventListener('abort', thumbs.clear, { once: true })
  const tabs = document.createElement('nav')
  tabs.className = 'pick-tabs'
  tabs.ariaLabel = '写真浏览范围'
  host.prepend(tabs)
  const filters = document.createElement('div')
  filters.className = 'pick-filters'
  panel.after(filters)
  const picker = document.createElement('input')
  picker.type = 'file'
  picker.accept = 'application/json,.json'
  picker.hidden = true
  picker.ariaLabel = '导入选片偏好'
  host.append(picker)
  picker.onchange = async () => {
    const file = picker.files?.[0]
    picker.value = ''
    if (!file) return
    try {
      if (file.size > 1024 * 1024) throw Error('偏好文件过大，请选用镜语导出的 JSON。')
      const raw = await file.text()
      if (signal.aborted) return
      const ids = readPickView(raw)
      if (ids) return loadView(ids)
      const { added, stored } = prefs.merge(raw)
      board.onMarksChanged?.()
      render()
      toast('已合并 ' + added + ' 条偏好，保留已有标记。' + (stored ? '' : '本次窗口关闭后不保留。'))
    } catch (e) {
      if (!signal.aborted) toast(e)
    }
  }
  const hint = head.querySelector('span')!
  const fullHint = hint.textContent
  function reset() {
    s.category = s.series = ''
    s.top = 0
  }
  const searches = new Map<WallState['mode'], string>()
  let viewIds: string[] = []
  function clearFilters() {
    reset()
    if (s.mode === 'picks') s.view = undefined
    query.value = s.query = s.area = s.purpose = s.quality = ''
    searches.delete(s.mode)
  }
  function loadView(ids: string[]) {
    if (s.mode !== 'picks') searches.set(s.mode, query.value)
    s.mode = 'picks'
    clearFilters()
    s.scope = 'focus'
    s.view = ids
    s.grouped = false
    render()
    toast('仅本次按清单查看。点「退出清单」恢复，喜欢与隐藏不变。')
  }
  function select(mode: WallState['mode']) {
    if (s.mode === mode) {
      if (s.series) leaveSeries()
      return
    }
    searches.set(s.mode, query.value)
    s.mode = mode
    s.area = s.purpose = s.quality = ''
    query.value = searches.get(mode) ?? ''
    reset()
    render()
  }
  function update(): boolean {
    thumbs.pause()
    const on = s.mode !== 'catalog'
    host.classList.toggle('picking-looks', on)
    results.ariaLabel = on ? '写真精选' : '匹配分包'
    tabs.innerHTML =
      '<div class="segment">' +
      Object.entries(walls)
        .map(
          ([key, label]) =>
            '<button type="button" data-wall="' +
            key +
            '" aria-pressed="' +
            (key === s.mode) +
            '">' +
            label +
            (key === 'hide' || key === 'heart'
              ? '<span class="pick-tally"> ' +
                choices.filter((c) => prefs.get(c.id) === key).length +
                '</span>'
              : '') +
            '</button>',
        )
        .join('') +
      '</div>' +
      '<button type="button" data-pick-folder class="quiet" title="打开本机目录" aria-label="本机目录">' +
      icon('FolderOpen', 16) +
      '<span>本机目录</span></button><button type="button" data-pick-archive class="quiet" aria-label="打开写真 ZIP"><span>打开 </span>ZIP</button>'
    back.innerHTML =
      icon('ChevronLeft', 16) +
      (s.series ? '返回分组' : board.loaded ? '已载入 ' + board.loaded + ' 张' : '返回目录')
    back.ariaLabel = s.series
      ? '返回分组'
      : board.loaded
        ? '返回目录，已载入 ' + board.loaded + ' 张'
        : '返回目录'
    query.placeholder = on ? '搜 #编号、动作或穿搭' : '动作＋穿搭＋场景，或输入包号'
    query.ariaLabel = on ? '检索' + walls[s.mode] : '检索全部公开分包'
    hint.textContent = [purposeHint(splitTerms(query.value)), fullHint].filter(Boolean).join(' ')
    filters.hidden = !on
    if (s.query !== query.value) {
      s.query = query.value
      s.top = 0
    }
    if (s.mode === 'catalog') return false
    const picking = s.mode === 'picks'
    const view = picking ? s.view : undefined
    const scope = view ?? s.scope
    const visible = visibleChoices(choices, prefs, s.mode, '', '', '', scope)
    const filtersText = [s.query, s.area, s.purpose, s.quality].filter(Boolean).join(' ')
    const matches = visibleChoices(choices, prefs, s.mode, filtersText, s.category, s.series, scope)
    if (!matches.length && s.series) {
      s.series = ''
      return update()
    }
    const grouped = !s.series && s.grouped && s.mode !== 'review'
    const groups = groupChoices(matches, grouped)
    viewIds = picking ? matches.map((m) => m.id) : []
    const featured = picking && (s.scope === 'focus' || !!view) && groups.length <= 8
    results.classList.toggle('pick-featured', featured)
    const shown = s.series
      ? chapter(matches[0].card) || '同组'
      : view
        ? '当前清单'
        : picking && s.scope !== 'focus'
          ? scopes[s.scope]
          : walls[s.mode]
    const activeThemes = new Set(visible.map((row) => row.category))
    const tags =
      s.mode === 'picks' || s.mode === 'review'
        ? ['', ...themes.filter((t) => activeThemes.has(t) || s.category === t)]
        : []
    const areas = ['', '已核地点', '中国', '韩国', '日本', '越南', '地点未核']
    const quality = [
      '',
      ...(s.mode === 'review' ? ['优先复核'] : ['无提示', '有提示']),
      '长边≥2000',
      '长边不足2000',
      '有控制图',
      '可导入',
      '四肢齐全',
      'R18',
    ]
    const scopeSelector =
      !s.series && picking
        ? view
          ? '<button type="button" class="quiet" data-exit-view>退出清单 ' + icon('X', 14) + '</button>'
          : '<select aria-label="精选范围" data-pick-scope>' +
            Object.entries(scopes)
              .map(
                ([key, name]) =>
                  '<option value="' +
                  key +
                  '"' +
                  (key === s.scope ? ' selected' : '') +
                  '>' +
                  name +
                  ' · ' +
                  visibleChoices(choices, prefs, 'picks', '', '', '', key as PickScope).length +
                  '</option>',
              )
              .join('') +
            '</select>'
        : ''
    const old = !view && picking && !s.series && prefs.oldFilter()
    filters.innerHTML =
      scopeSelector +
      (!s.series
        ? '<select aria-label="按参考用途筛选" data-pick-purpose>' +
          ['', ...purposeFilters]
            .map(
              (name) =>
                '<option value="' +
                name +
                '"' +
                (s.purpose === name ? ' selected' : '') +
                '>' +
                (name || '全部用途') +
                '</option>',
            )
            .join('') +
          '</select>'
        : '') +
      (old
        ? '<button type="button" class="quiet" data-restore-list>撤回旧清单的 ' +
          (32 - old.length) +
          ' 项隐藏</button>'
        : '') +
      (!s.series && tags.length
        ? '<select aria-label="按已核拍摄地筛选" data-pick-area title="按照片的拍摄地点筛选，与人物国籍无关">' +
          areas
            .map(
              (a) =>
                '<option value="' +
                a +
                '"' +
                (s.area === a ? ' selected' : '') +
                '>' +
                (a || '拍摄地') +
                '</option>',
            )
            .join('') +
          '</select>'
        : '') +
      (!s.series && tags.length
        ? '<select aria-label="按复核结果或原片条件筛选" data-pick-quality title="无提示表示这次抽查没发现明显问题，尺寸为原片长边的实际像素">' +
          quality
            .map(
              (a) =>
                '<option value="' +
                a +
                '"' +
                (s.quality === a ? ' selected' : '') +
                '>' +
                (a === 'R18' ? 'R18 分级已核' : a || '全部条件') +
                '</option>',
            )
            .join('') +
          '</select>'
        : '') +
      (!s.series
        ? tags
            .map(
              (t) =>
                '<button type="button" class="plain" aria-pressed="' +
                (t === s.category) +
                '" data-pick-theme="' +
                t +
                '">' +
                (t || '全部风格') +
                '</button>',
            )
            .join('')
        : '') +
      (s.series
        ? '<button type="button" class="quiet" data-stack="">' + icon('Layers', 14) + '全部分组</button>'
        : s.mode === 'review'
          ? ''
          : '<button type="button" class="quiet" data-pick-group aria-pressed="' +
            s.grouped +
            '">' +
            icon('Layers', 14) +
            (s.grouped ? '逐张浏览' : '按组浏览') +
            '</button>') +
      (s.mode !== 'review' && !s.series
        ? '<div class="pick-actions">' +
          (viewIds.length
            ? '<button type="button" class="quiet" data-pref="view" title="保存当前匹配的全部照片编号，导入后可随时退出">导出清单</button>'
            : '') +
          '<button type="button" class="quiet" data-pref="save" title="仅保存喜欢、隐藏与编号">导出偏好</button>' +
          '<button type="button" class="quiet" data-pref="load" title="临时查看清单，或合并新偏好并保留本机已有选择">导入清单或偏好</button></div>'
        : '')
    const loaded = matches.filter((m) => m.local).length
    head.querySelector('strong')!.textContent =
      shown +
      ' ' +
      matches.length +
      ' 张' +
      (grouped ? ' · ' + groups.length + ' 组' : '') +
      (matches.length ? ' · 已载入 ' + loaded + ' · 待下载 ' + (matches.length - loaded) : '')
    hint.textContent = view
      ? '清单 ' +
        view.length +
        ' 张，可查看 ' +
        visible.length +
        ' 张。' +
        (visible.length < view.length ? '其余未载入、已隐藏或待复核。' : '未改变个人标记。')
      : s.mode === 'hide'
        ? '仅从精选移出，原片和编号均保留。'
        : s.mode === 'review'
          ? '这组照片仅供对照原片。建议先核对所列问题，确认后再使用对应图层。'
          : s.mode === 'heart'
            ? '偏好文件只含照片编号和标记，可带到另一台设备。导入保留已有选择。'
            : s.scope === 'archive'
              ? '移出首选的原因写在照片下方。点爱心可放回首选，原片和配套文件保留。'
              : s.scope === 'reserve'
                ? '适合参考局部动作、服装或同组变化。点爱心可加入首选。'
                : s.scope === 'unknown'
                  ? '拍摄地点待核。点开原片可查看来源和许可。'
                  : '点编号复制完整 ID。带下载标识的照片需从 GitHub 读取五项文件。'
    const purpose = purposeHint(splitTerms(filtersText))
    if (purpose) hint.textContent = purpose + ' ' + hint.textContent
    const number = splitTerms(s.query).map(numberedId).find(Boolean)
    const missing = !!number && !choices.some((choice) => choice.id === number)
    const alt =
      picking && !matches.length && number && !missing && !visible.some((c) => c.id === number)
        ? prefs.get(number) === 'hide'
          ? 'hide'
          : pickReview(number)?.pending
            ? 'review'
            : pickEdit(number)?.scope
        : undefined
    const more =
      picking && scope === 'focus' && !matches.length && !number && (filtersText || s.category)
        ? visibleChoices(choices, prefs, 'picks', filtersText, s.category, '', 'reserve').length
        : 0
    const empty = more
      ? '首选里没有匹配的照片。「更多参考」有 ' + more + ' 张符合当前条件。'
      : missing
        ? '#' + shotNumber(number!) + ' 尚未载入，请打开含这张照片的本机目录。'
        : alt
          ? '这张照片在「' + (alt === 'hide' || alt === 'review' ? walls[alt] : scopes[alt]) + '」里。'
          : filtersText || s.category
            ? ratingHint(s.query + ' ' + s.quality) ||
              '没有符合全部条件的照片，请减少关键词或切换到全部分包。'
            : s.mode === 'heart'
              ? '点照片下方的爱心，把常用的动作保存在这里。'
              : s.mode === 'hide'
                ? '还没有隐藏的照片。'
                : '暂无照片，可切换风格或在「已隐藏」中恢复。'
    results.innerHTML = groups.length
      ? '<div class="pick-grid">' + sheet(groups, prefs, featured) + '</div>'
      : '<p>' +
        safe(empty) +
        '</p>' +
        (more
          ? '<button type="button" class="secondary" data-find-more>保留筛选，查看这 ' +
            more +
            ' 张</button>'
          : '') +
        (missing || (view && !visible.length && !alt)
          ? '<button type="button" class="secondary" data-pick-folder>打开本机目录</button>'
          : alt
            ? '<button type="button" class="secondary" data-find-range="' +
              alt +
              '" data-number="' +
              shotNumber(number!) +
              '">查看 #' +
              shotNumber(number!) +
              '</button>'
            : s.mode === 'picks' && filtersText
              ? '<button type="button" class="secondary" data-widen>在全部分包中查找（不限风格）</button>'
              : '')
    thumbs.show(results, board.files)
    results.scrollTop = s.top
    return true
  }
  const remember = () => {
    s.top = results.scrollTop
  }
  function leaveSeries() {
    if (!s.series) return false
    const id = s.series
    s.series = ''
    render()
    const btn = Array.from(results.querySelectorAll<HTMLButtonElement>('[data-stack]')).find(
      (b) => b.dataset.stack === id,
    )
    btn?.focus()
    return true
  }
  host.addEventListener(
    'change',
    (e) => {
      if (!(e.target instanceof HTMLSelectElement)) return
      if (e.target.hasAttribute('data-pick-scope')) {
        s.scope = e.target.value as PickScope
        clearFilters()
        render()
        filters.querySelector<HTMLSelectElement>('[data-pick-scope]')?.focus()
        return
      }
      const key = e.target.hasAttribute('data-pick-area')
        ? 'area'
        : e.target.hasAttribute('data-pick-purpose')
          ? 'purpose'
          : e.target.hasAttribute('data-pick-quality')
            ? 'quality'
            : undefined
      if (!key) return
      s[key] = e.target.value
      s.top = 0
      render()
      filters.querySelector<HTMLSelectElement>('[data-pick-' + key + ']')?.focus()
    },
    { signal },
  )
  host.addEventListener(
    'click',
    (e) => {
      const b = (e.target as Element).closest('button')
      if (!b || !host.contains(b)) return
      const { wall, stack, mark, pickTheme } = b.dataset
      if (b.dataset.copyId) return void copy(b.dataset.copyId)
      if (b.hasAttribute('data-exit-view')) {
        clearFilters()
        render()
        return query.focus()
      }
      if (b.hasAttribute('data-restore-list')) {
        const result = prefs.restoreFilter()
        if (result) {
          board.onMarksChanged?.()
          loadView(result.view)
          toast(
            result.stored
              ? '已撤回旧清单的批量隐藏。退出清单即可浏览其他照片。'
              : '仅在当前窗口内恢复。',
          )
        }
        return
      }
      if (b.hasAttribute('data-find-more')) {
        s.scope = 'reserve'
        s.top = 0
        render()
        return query.focus()
      }
      const range = b.dataset.findRange
      if (range) {
        clearFilters()
        if (range === 'hide' || range === 'review') s.mode = range
        else s.scope = range as PickScope
        query.value = '#' + b.dataset.number
        render()
        return query.focus()
      }
      if (b.dataset.pref === 'view' || b.dataset.pref === 'save') {
        // The export button is outside the inert results during search debounce.
        // Flush input and edits from other tabs before taking the snapshot.
        const changed = prefs.refresh()
        if (changed) board.onMarksChanged?.()
        if (changed || query.value !== s.query) render()
        if (b.dataset.pref === 'save')
          return saveData(prefs.backup(), 'application/json', 'FrameCue-picks.json')
        if (!viewIds.length) return
        return saveData(
          JSON.stringify({ format: 'framecue-view/1', ids: viewIds }, null, 2) + '\n',
          'application/json',
          'FrameCue-View-' + viewIds.length + '.json',
        )
      }
      if (b.dataset.pref === 'load') return picker.click()
      if (b.hasAttribute('data-widen')) {
        searches.set('catalog', [query.value, s.area, s.purpose, s.quality].filter(Boolean).join(' '))
        select('catalog')
        query.focus()
        return
      }
      if (wall) {
        select(wall as WallState['mode'])
        tabs.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus()
      } else if (b.hasAttribute('data-pick-folder')) board.folder()
      else if (b.hasAttribute('data-pick-archive')) board.archive()
      else if (pickTheme !== undefined) {
        reset()
        s.category = pickTheme
        render()
        filters.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus()
      } else if (stack !== undefined) {
        if (!stack) return void leaveSeries()
        s.series = stack
        s.top = 0
        render()
        back.focus()
      } else if (b.hasAttribute('data-pick-group')) {
        s.grouped = !s.grouped
        s.top = 0
        render()
        filters.querySelector<HTMLButtonElement>('[data-pick-group]')?.focus()
      } else if (mark) {
        const card = b.closest('article')
        const i = card ? Array.from(results.querySelectorAll('article')).indexOf(card) : 0
        remember()
        changeMark(b, prefs)
        board.onMarksChanged?.()
        render()
        const buttons = results.querySelectorAll<HTMLButtonElement>('[data-mark="' + mark + '"]')
        ;(buttons[Math.min(i, buttons.length - 1)] ?? query).focus({ preventScroll: true })
      }
    },
    { signal },
  )
  return { update, remember, leaveSeries, clearFilters }
}
