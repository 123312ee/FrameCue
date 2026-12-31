import type { GalleryTransfer } from './local-pose.ts'
import { safe } from './assets.ts'
import { $, dialog, icon, panel, select, toast, copy, type Icon } from './ui.ts'
import { fields } from './catalog.ts'
import { portrait, saveKit, templateFrame, templateGuide } from './template-kit.ts'
import { templateDiagram } from './template-diagram.ts'
import { savePoseZip } from './portrait-brief.ts'
import {
  featuredTemplates,
  repeatedReferences,
  mismatchedReference,
  similarStill,
} from './template-order.ts'
import { casts, isStudy } from './phone.ts'
import { modelAt, photoThumb, saveModel } from './model-photo.ts'
import { garmentStrip, tile } from './shelf.ts'
import { previewList, comparePanel, drawComparisons } from './template-previews.ts'
import { pieceFor } from './closet.ts'
import { zones } from './mixes.ts'
import {
  templates,
  presets,
  templateShot,
  searchTemplates,
  templateById,
  type Template,
  type Portion,
} from './templates.ts'
import type { Studio } from './workspace.ts'
import type { Shot } from './stage.ts'

const action = (cmd: string, label: string, cls = '', symbol?: Icon, pressed?: boolean) =>
  '<button type="button" data-t="' +
  safe(cmd) +
  '" aria-label="' +
  safe(label) +
  '" class="' +
  cls +
  '"' +
  (pressed == null ? '' : ' aria-pressed="' + pressed + '"') +
  '>' +
  (symbol ? icon(symbol) : '') +
  safe(label) +
  '</button>'
const link = (url: string, text: string) =>
  '<a href="' +
  safe(url) +
  '" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">' +
  safe(text) +
  ' ↗</a>'
const display = (r: Template, raw?: boolean) => {
  const model = modelAt(r.pose.id, r.night)
  if (model && !model.approximate && !mismatchedReference(r.pose.id, model) && !r.variation) {
    const thumb = photoThumb(r.pose.id, r.night, raw)
    if (isStudy(r.pose.id) && !model.custom && !model.link) return thumb
    if (model.custom || model.link)
      return thumb + '<small class="look-tag">' + (model.custom ? '本机' : '原帖') + ' · 仅动作</small>'
  }
  return (
    '<span class="look-draft" data-thumbnail="' +
    r.id +
    '">' +
    pieces(r, 3) +
    '</span><small class="look-tag">搭配示意</small>'
  )
}
const pieces = (r: Template, count = 10) =>
  garmentStrip(r.clothing.slice(0, count).map((g) => pieceFor(g.id)))
const garmentNames = (r: Template) => r.clothing.map((g) => g.name).join(' · ')
const draftReader = (t: Template, app: Studio) => {
  const p = templateFrame(t, app.pack).text('zh')
  const sections = p.positive
    .split('\n\n')
    .filter((text) => text && text !== p.motion)
    .map((text) => {
      const name = p.blocks.find((b) => b.text && text.startsWith(b.text))?.name
      return '<h4>' + safe(name || '细节') + '</h4><p>' + safe(text) + '</p>'
    })
  return (
    '<article class="treader" aria-label="模板中文稿"><div><strong>中文绘图稿</strong>' +
    action('copyZh', '复制中文稿', 'plain', 'Copy') +
    '</div>' +
    (p.motion
      ? '<div><h4>动作</h4>' +
        action('motion', '只复制动作', 'plain') +
        '</div><p>' +
        safe(p.motion).replace(/。(?=人物[左右][肘膝])/g, '。<br>') +
        '</p>'
      : '') +
    sections.join('') +
    '</article>'
  )
}
const options = (list: string[]) => Object.fromEntries(list.map((v) => [v, v]))
const batch = 24
// Keep the last applied selection while this tab is open. Private and day
// workspaces each own their place, including search, page and scroll position.
const lastBrowse = new WeakMap<
  Studio,
  {
    actor: number
    stance: string
    filter: string
    group: string
    query: string
    selected: Template
    scroll: number
    related: string
    star: boolean
    showRepeats: boolean
  }
>()

export function openGallery(
  app: Studio,
  done: (work: Shot, part: Portion) => void,
  start = '',
  initialCast = -1,
  shoot?: (transfer: GalleryTransfer) => Promise<void>,
  compare = false,
) {
  const night = app.night
  const priority = (t: Template) => t.variation * 3 + (t.cast < 0 ? 2 : t.cast > 2 ? 1 : 0)
  const all = templates(night)
    .slice()
    .sort((a, b) => priority(a) - priority(b))
  const found = start ? templateById(start) : undefined
  if (start && (!found || found.night !== night)) return toast('这个模板编号不在当前分区里')
  const fav = (t: Template) => app.hearts.has('template-' + t.id)
  const total = all.filter((c) => !c.variation).length
  const initial = night ? '基础款' : '全部'
  const filters = night
    ? [
        '基础款',
        '原造型',
        '机位对照',
        '三人精选',
        '首组 12 张',
        '随拍风格',
        '全部',
        '换装方案',
        'X',
        'Telegram',
        '原创',
      ]
    : ['全部', '原造型', '机位对照', ...new Set(all.map((c) => fields.style[c.style].name))]
  const stances = [...new Set(all.map((c) => c.stance))]
  const groupList = [...new Set(all.map((c) => c.group))]
  let rows: Template[] = [],
    selected: Template | undefined,
    raw: boolean | undefined,
    compareOld = false,
    showDiagram = false,
    showFace = false
  let diagram: { id: string; canvas: HTMLCanvasElement } | undefined
  const previous = !start && initialCast < 0 ? lastBrowse.get(app) : undefined
  let actor = previous?.actor ?? initialCast,
    star = !!previous?.star,
    showRepeats = !!previous?.showRepeats,
    page = 0,
    related = previous?.related ?? ''
  panel(
    night ? '私房模板' : '日常模板',
    '<div class="tbar"><div class="tfinder">' +
      icon('Search') +
      '<input id="tq" type="search" aria-label="搜索模板" placeholder="' +
      (night ? '试试「侧卧 吊带」「椅坐 丝袜」' : '搜动作、服装、地点或模板编号') +
      '"></div>' +
      select('tsource', '范围', options(filters), found?.variation ? '换装方案' : initial, 'inline') +
      select('tstance', '姿势', { '': '全部姿势', ...options(stances) }, '', 'inline') +
      select('tgroup', '主题', { '': '全部主题', ...options(groupList) }, '', 'inline') +
      action('fav', '收藏', 'quiet', 'Heart', false) +
      '</div>' +
      (night ? '<div id="tactors"></div>' : '') +
      '<div class="tbody"><div class="tray"><div id="tsummary"></div><div id="trows"></div><div id="tpage"></div></div><article id="tpreview"></article></div>',
    '',
    'gallery',
  )
  const body = $('#modal section'),
    query = $<HTMLInputElement>('#tq'),
    source = $<HTMLSelectElement>('[data-key="tsource"]'),
    group = $<HTMLSelectElement>('[data-key="tgroup"]')
  const stance = $<HTMLSelectElement>('[data-key="tstance"]')
  if (previous) {
    stance.value = previous.stance
    query.value = previous.query
    source.value = previous.filter
    group.value = previous.group
  } else if (found) {
    if (found.variation) {
      related = found.pose.id
      source.value = '全部'
    } else group.value = found.group
  }
  const list = $('#trows'),
    preview = $('#tpreview')
  const thumbList = previewList(list, app.pack)
  dialog().addEventListener('close', () => thumbList.close(), { once: true })
  let previewShots: ReturnType<typeof comparePanel> | undefined
  let comparing = compare || source.value === '机位对照'
  const paintActors = () => {
    if (!night) return
    $('#tactors').innerHTML =
      action('actor:-1', '全部', 'actor', undefined, actor === -1) +
      casts
        .slice(0, 3)
        .map((name, i) => {
          const example = portrait(i)
          const pic = example
            ? '<img class="headshot" src="' + safe(example.url) + '" alt="">'
            : '<span class="headshot profile-code" aria-hidden="true">' +
              String.fromCharCode(65 + i) +
              '</span>'
          return (
            '<button class="actor" data-t="actor:' +
            i +
            '" aria-pressed="' +
            (i === actor) +
            '">' +
            pic +
            '<span class="brief">' +
            ['长直发', '高髻', '短发'][i] +
            '</span><span class="full-name">' +
            safe(name) +
            '<small>' +
            all.filter((c) => !c.variation && c.cast === i).length +
            ' 个动作</small></span></button>'
          )
        })
        .join('') +
      action('reset', '清空筛选', 'plain', 'RotateCcw')
  }
  const details = (keepPosition = false) => {
    if (!selected) {
      preview.innerHTML = '<div class="tempty">选一张模板，查看动作和搭配</div>'
      return
    }
    const scroll = keepPosition && preview.querySelector('.tinfo')?.scrollTop
    const t = selected
    previewShots = comparing ? comparePanel(t, app) : undefined
    const sourceImage = modelAt(t.pose.id, night)
    const mismatch = mismatchedReference(t.pose.id, sourceImage)
    const similar =
      !compareOld && night && similarStill(t.pose.id, sourceImage, (id) => modelAt(id, true))
    const m = similar ? modelAt(similar, night) : mismatch && !compareOld ? undefined : sourceImage
    const draw = !showFace && (!m || showDiagram)
    const original = !!m?.frame && (raw ?? true)
    const face = night ? portrait(t.cast) : undefined
    const canPack = face && !face.custom && m?.frame && !m.custom && !m.link && !mismatch && !similar
    const frame = templateFrame(t, app.pack),
      p = frame.text('zh')
    const by = t.variation
      ? '换装方案'
      : m?.custom
        ? '个人参考'
        : m && t.cast >= 0
          ? '原创 AI 样片'
          : t.platform !== '原创'
            ? '动作参考 · ' + t.platform
            : '原创搭配'
    const locks = [...app.locks]
      .map((z) => zones[z])
      .concat(app.r.closet?.locks.length ? ['已锁单品'] : [])
    const from =
      (t.via ? link(t.via, '动作灵感 · ' + t.platform) : '') +
      (m?.link && m.link !== t.via ? link(m.link, '图片来源') : '')
    const appear = t.cast >= 0 ? casts[t.cast] : p.look.hair
    const note = () => {
      if (draw) return mismatch ? '旧图动作不符，已换成所选姿态' : '模板投影 · 手指与遮挡请对照文字'
      if (similar) return (mismatch ? '旧图动作不符 · ' : '') + '近似侧望 · 手指位置见动作说明'
      if (mismatch) return '这张旧图和所选动作不符，仅供对照'
      if (m?.custom) return '本机动作参考 · 服装以上方单品为准'
      if (m?.name === '同类动作') return '同类动作参考 · 请以动作说明和上方单品为准'
      if (t.variation || t.cast < 0) return '仅参考图中动作 · 服装以上方单品为准'
      return '22 岁亚洲成年女性 · AI 创作'
    }
    const show = (cmd: Portion, label: string) =>
      action(cmd, label, cmd === 'all' ? 'primary' : 'secondary', cmd === 'all' ? 'Check' : undefined)
    preview.innerHTML =
      '<div class="tinfo"><div class="tkicker">' +
      action('back', '返回图库', 'plain', 'ChevronLeft') +
      '<small>' +
      t.id +
      ' · ' +
      safe(by) +
      '</small>' +
      action('heart', fav(t) ? '已收藏' : '收藏', fav(t) ? 'liked quiet' : 'quiet', 'Heart', fav(t)) +
      '</div><div class="tname"><h3>' +
      safe(t.title) +
      '</h3>' +
      (night && !related ? action('more', '同动作换装', 'plain', 'Shirt') : '') +
      '</div>' +
      pieces(t) +
      '<p class="tfabrics">' +
      safe(garmentNames(t)) +
      '</p><div class="tcaption"><span>' +
      (showFace ? '人像只参考五官和发型' : note()) +
      '</span>' +
      (mismatch && !showFace
        ? action('compareOld', compareOld ? '看所选动作' : '对照旧图', 'plain', undefined, compareOld)
        : '') +
      (canPack ? action('kit', '参考包 ZIP', 'plain', 'Download') : '') +
      '</div><div class="tbanner">' +
      (face && showFace
        ? photoThumb('portrait' + t.cast, true)
        : draw
          ? '<div class="tdiagram"><span>正在投影关节…</span></div>'
          : photoThumb(similar || t.pose.id, night, original)) +
      (face
        ? action('face', showFace ? '看动作' : '看人像', 'overlay skin', 'UserRound', showFace)
        : '') +
      (m?.frame && !showFace && !draw
        ? action('raw', original ? '看抠图' : '看原景', 'overlay', 'Image')
        : '') +
      '</div><div class="tcontrol">' +
      (draw ? '<small><i></i>人物右侧<i></i>人物左侧</small>' : '') +
      (m && !showFace
        ? action('diagram', draw ? '看参考图' : '看姿态图', 'plain', undefined, draw)
        : '') +
      action('shots', comparing ? '收起对照' : '机位对照', 'plain', undefined, comparing) +
      action('posezip', '导出姿态包', 'plain', 'Download') +
      (shoot ? action('shoot', '按此模板试拍', 'plain', 'Aperture') : '') +
      '</div>' +
      (previewShots?.html ?? '') +
      '<details class="zip-guide"><summary>导出的文件怎么用？</summary><p>姿态包可在「本机生图 → 选用姿态包」直接导入，或解压取用 OpenPose 控制图。</p>' +
      (canPack
        ? '<p>参考包解压后，把人像与动作图交给支持双图的模型。打开 FrameCue.json 可还原方案。两张参考图不会自动上传。</p>'
        : '') +
      '</details><p class="tmeta">' +
      safe([appear, p.look.frame, p.ratio, fields.style[t.style].name].filter(Boolean).join(' · ')) +
      '</p>' +
      '<div class="tlocation">' +
      (t.scene.visual && !t.setting ? tile(t.scene.visual) : '') +
      '<div><b>' +
      safe(t.pose.name) +
      '</b><br>' +
      safe(frame.work.recipe.custom.scene?.name ?? t.scene.data.name) +
      ' · ' +
      safe(p.look.angle) +
      '</div></div>' +
      '<details ' +
      (t.cast >= 0 || draw || similar ? 'open' : '') +
      '><summary>动作说明</summary><p>' +
      safe(p.motion) +
      '</p></details>' +
      (t.detail && !t.variation ? '<p class="tnote">灵感来自' + safe(t.detail) + '</p>' : '') +
      '<div class="tlinks">' +
      from +
      (face
        ? '<a download="FrameCue-' + t.id + '-face.webp" href="' + safe(face.url) + '">下载人像</a>'
        : '') +
      action('copy', '复制提示词', 'plain', 'Copy') +
      (m?.frame && !similar && !draw ? action('frame', '原景', 'plain', 'Download') : '') +
      (m && !m.original && !similar && !draw ? action('png', '透明 PNG', 'plain', 'Download') : '') +
      '</div></div>' +
      '<div class="tuse">' +
      (locks.length ? '<small>保留' + safe(locks.join('、')) + '</small>' : '') +
      show('pose', '只套动作') +
      show('outfit', '只换衣服') +
      show('all', '整套套用') +
      '</div>'
    if (previewShots) drawComparisons(preview, previewShots)
    const slot = preview.querySelector('.tdiagram')
    if (slot)
      requestAnimationFrame(() => {
        if (!slot.isConnected) return
        try {
          if (diagram?.id !== t.id) diagram = { id: t.id, canvas: templateDiagram(t, app.pack) }
          slot.replaceChildren(diagram.canvas)
        } catch {
          slot.textContent = '暂时无法绘制关节，请查看下方动作说明。'
        }
      })
    if (scroll) $('#tpreview .tinfo').scrollTop = scroll
  }
  const paint = (prefer?: Template, thumbnailsOnly = false) => {
    const count = Math.ceil(rows.length / batch)
    page = Math.min(Math.max(0, count - 1), Math.max(page, 0))
    const items = rows.slice(page * batch, page * batch + batch)
    selected = prefer && items.includes(prefer) ? prefer : items[0]
    const repeats = night && !related ? repeatedReferences(items, (id) => modelAt(id, night)) : undefined
    const scroll = thumbnailsOnly ? list.scrollTop : 0
    const poses = new Set(rows.map((t) => t.pose.id)).size
    const summary =
      related && selected
        ? '同动作换装 · ' + selected.pose.name
        : rows.length === total && source.value === initial && night
          ? '每个动作另有 9 套换装'
          : star
            ? '我的收藏'
            : poses === rows.length
              ? '共 ' + poses + ' 个动作'
              : poses + ' 个动作'
    $('#tsummary').innerHTML =
      '<b>' +
      rows.length +
      ' 套</b><span>' +
      safe(summary) +
      '</span>' +
      (repeats?.size
        ? action(
            'references',
            showRepeats ? '精简参考图' : '看全部参考图',
            'plain',
            undefined,
            showRepeats,
          )
        : '') +
      action('reset', '重置', night && !related ? 'plain clear-small' : 'plain')
    list.classList.toggle('related', !!related)
    list.classList.toggle('solo', rows.length === 1)
    list.innerHTML =
      items
        .map((t) => {
          const outfit = !!related || !!t.variation
          const shared = !showRepeats && repeats?.has(t.id)
          const cutout =
            rows.length === 1 &&
            t.cast >= 0 &&
            !outfit &&
            !shared &&
            !modelAt(t.pose.id, night)?.approximate &&
            !!modelAt(t.pose.id, night)?.frame
          const kind = shared ? '动作见详情' : outfit ? presets[t.variation] : t.via ? t.platform : ''
          const scene = t.setting ?? t.scene.data.name
          const label = shared
            ? [t.title, t.pose.name, garmentNames(t), kind].join(' · ')
            : outfit
              ? [garmentNames(t), t.title, scene].join(' · ')
              : ''
          const sub = outfit
            ? t.clothing.length + ' 件 · ' + (related ? scene : t.pose.name)
            : t.pose.name === t.title
              ? scene
              : t.pose.name
          return (
            '<button class="tcard" data-t="pick:' +
            t.id +
            '" aria-pressed="' +
            (t === selected) +
            '"' +
            (label ? ' aria-label="' + safe(label) + '"' : '') +
            '><span class="tart">' +
            (outfit || shared ? pieces(t, 3) : display(t, t.cast >= 0 ? !cutout : undefined)) +
            (kind || cutout ? '<small>' + (cutout ? '抠图' : kind) + '</small>' : '') +
            (fav(t) ? '<i class="liked">' + icon('Heart', 14) + '</i>' : '') +
            '</span><b>' +
            safe(outfit ? t.clothing[0].name : t.title) +
            '</b><span>' +
            safe(sub) +
            '</span></button>'
          )
        })
        .join('') ||
      '<div class="tempty">' +
        (star ? '这个筛选里还没有收藏。' : '没有找到对应模板。可以减少一个关键词，或扩大搜索范围。') +
        action('reset', '查看全部基础款', 'secondary') +
        '</div>'
    if (rows.length === 1) list.insertAdjacentHTML('beforeend', draftReader(rows[0], app))
    thumbList.show(items)
    $('#tpage').innerHTML =
      count > 1
        ? '<button data-t="prev" aria-label="上一页" ' +
          (!page ? 'disabled' : '') +
          '>' +
          icon('ChevronLeft') +
          '</button><span>' +
          (page + 1) +
          ' / ' +
          count +
          '</span><button data-t="next" aria-label="下一页" ' +
          (page + 1 === count ? 'disabled' : '') +
          '>' +
          icon('ChevronRight') +
          '</button>'
        : ''
    list.scrollTop = scroll
    if (thumbnailsOnly) return
    raw = undefined
    compareOld = false
    showDiagram = false
    showFace = false
    details()
  }
  const filter = (preferred?: Template) => {
    const q = query.value.trim()
    const id = /^[DN]\d{4}$/i.test(q)
    const scope = source.value
    rows = searchTemplates(
      all.filter((t) => {
        if (id) return true
        if (related) return t.pose.id === related
        if (stance.value && stance.value !== t.stance) return false
        if (
          (star && !fav(t)) ||
          (actor >= 0 && actor !== t.cast) ||
          (group.value && t.group !== group.value)
        )
          return false
        if (star && scope === initial) return true
        if (scope === '原造型' || scope === '机位对照') return !t.variation
        if (!night) return scope === initial || fields.style[t.style].name === scope
        if (scope === '全部') return true
        if (scope === '换装方案') return !!t.variation
        if (t.variation) return false
        return (
          scope === initial ||
          t.platform === scope ||
          (scope === '首组 12 张' && t.pose.id.startsWith('EP')) ||
          (scope === '随拍风格' && t.cast >= 0) ||
          (scope === '三人精选' && t.cast >= 0 && t.cast < 3)
        )
      }),
      q,
    )
    if (
      night &&
      (scope === initial || scope === '三人精选') &&
      !q &&
      !related &&
      !star &&
      actor < 0 &&
      !group.value &&
      !stance.value
    )
      rows = featuredTemplates(rows)
    page = preferred ? Math.max(0, Math.floor(rows.indexOf(preferred) / batch)) : 0
    body.classList.remove('detail')
    const favorite = $('[data-t="fav"]')
    favorite.setAttribute('aria-pressed', String(star))
    favorite.classList.toggle('liked', star)
    paintActors()
    paint(preferred)
  }
  const reset = () => {
    query.value = related = group.value = stance.value = ''
    source.value = initial
    actor = -1
    star = false
    showRepeats = false
    comparing = false
  }
  query.oninput = () => {
    related = ''
    filter()
  }
  body.onchange = (e) => {
    e.stopPropagation()
    // Search is already live. A second repaint on blur would drop the first click.
    if (e.target !== source && e.target !== group && e.target !== stance) return
    if (e.target === source) comparing = source.value === '机位对照'
    if (e.target === source && ['X', 'Telegram'].includes(source.value)) actor = -1
    if (/^[DN]\d{4}$/i.test(query.value)) query.value = ''
    related = ''
    filter()
  }
  body.onclick = (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-t]')
    if (!el) return
    const [cmd, arg] = el.dataset.t!.split(':')
    try {
      if (cmd === 'back') {
        body.classList.remove('detail')
        list.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus()
        return
      }
      if (cmd === 'pick') {
        selected = templateById(arg)!
        list.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed', 'false')
        el.setAttribute('aria-pressed', 'true')
        raw = undefined
        compareOld = false
        showDiagram = false
        showFace = false
        body.classList.add('detail')
        details()
        return
      }
      if (cmd === 'next' || cmd === 'prev') {
        page += cmd === 'next' ? 1 : -1
        return paint()
      }
      if (cmd === 'references') {
        showRepeats = !showRepeats
        paint(selected, true)
        $('[data-t="references"]').focus({ preventScroll: true })
        return
      }
      if (cmd === 'reset') {
        lastBrowse.delete(app)
        reset()
        return filter()
      }
      if (cmd === 'actor') {
        actor = Number(arg)
        if (related || (actor >= 0 && ['X', 'Telegram'].includes(source.value))) source.value = initial
        related = ''
        if (/^[DN]\d{4}$/i.test(query.value)) query.value = ''
        return filter()
      }
      if (cmd === 'fav') {
        star = !star
        related = ''
        if (star) query.value = ''
        return filter()
      }
      if (!selected) return
      if (cmd === 'face') {
        showFace = !showFace
        return details(true)
      }
      if (cmd === 'shots') {
        comparing = !comparing
        details(true)
        if (comparing) preview.querySelector('.view-compare')?.scrollIntoView({ block: 'nearest' })
        return
      }
      if (cmd === 'shoot' && shoot) {
        const t = selected
        const modal = dialog()
        const nodes = [...modal.childNodes]
        const css = modal.className
        const scroll = [body, list, preview, preview.querySelector<HTMLElement>('.tinfo')].map(
          (el) => [el, el?.scrollTop ?? 0] as const,
        )
        const current = () => modal.open && body.isConnected && el.isConnected && selected === t
        const guide = templateGuide(t, app.pack)
        const work = templateFrame(t, app.pack).work
        el.setAttribute('disabled', '')
        void shoot({
          guide,
          preview: null,
          template: { id: t.id, work },
          current,
          back: () => {
            modal.className = css
            modal.replaceChildren(...nodes)
            thumbList.show(rows.slice(page * batch, (page + 1) * batch))
            for (const [node, top] of scroll) if (node) node.scrollTop = top
            el.focus({ preventScroll: true })
          },
        })
          .catch(toast)
          .finally(() => el.removeAttribute('disabled'))
        return
      }
      if (cmd === 'posezip') {
        const guide = templateGuide(selected, app.pack)
        el.setAttribute('disabled', '')
        void savePoseZip(selected.id, guide)
          .catch(toast)
          .finally(() => el.removeAttribute('disabled'))
        return
      }
      if (cmd === 'kit') {
        el.setAttribute('disabled', '')
        void saveKit(selected, app.pack)
          .catch(toast)
          .finally(() => el.removeAttribute('disabled'))
        return
      }
      if (cmd === 'compareOld' || cmd === 'diagram') {
        if (cmd === 'compareOld') {
          compareOld = !compareOld
          showDiagram = false
        } else {
          showDiagram = !showDiagram
          compareOld = false
        }
        details(true)
        return preview
          .querySelector<HTMLButtonElement>('[data-t="' + cmd + '"]')
          ?.focus({ preventScroll: true })
      }
      if (cmd === 'raw') {
        raw = !(raw ?? true)
        return details(true)
      }
      if (cmd === 'more') {
        reset()
        related = selected.pose.id
        source.value = '全部'
        return filter(selected)
      }
      if (cmd === 'heart') {
        app.heart('template-' + selected.id)
        if (star && !fav(selected)) return filter()
        const card = list.querySelector('[aria-pressed="true"] .tart')!
        if (fav(selected))
          card.insertAdjacentHTML('beforeend', '<i class="liked">' + icon('Heart', 14) + '</i>')
        else card.querySelector('.liked')?.remove()
        details(true)
        if (app.notice) {
          toast(app.notice)
          app.notice = ''
        }
        return
      }
      if (cmd === 'png' || cmd === 'frame') {
        const model = modelAt(selected.pose.id, night)
        if (model) void saveModel(model, selected.pose.id, cmd === 'frame').catch(toast)
        return
      }
      if (cmd === 'copy' || cmd === 'copyZh' || cmd === 'motion') {
        const p = templateFrame(selected, app.pack).text(cmd === 'copy' ? app.lang : 'zh')
        void copy(cmd === 'motion' ? p.motion : p.positive)
        return
      }
      if (cmd === 'pose' || cmd === 'outfit' || cmd === 'all' || cmd === 'viewShot') {
        const work =
          cmd === 'viewShot'
            ? previewShots?.shots[Number(arg)]?.work
            : templateShot(selected, app.work, app.locks, cmd, app.pack)
        if (!work) return
        lastBrowse.set(app, {
          actor,
          star,
          showRepeats,
          related,
          selected,
          stance: stance.value,
          group: group.value,
          filter: source.value,
          query: query.value,
          scroll: list.scrollTop,
        })
        dialog().close()
        done(work, cmd === 'viewShot' ? 'all' : cmd)
      }
    } catch (err) {
      toast(err)
    }
  }
  filter(found ?? previous?.selected)
  if (previous) list.scrollTop = previous.scroll
  if (found) body.classList.add('detail')
}
