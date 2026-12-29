import { safe as esc, svgIcon as icon } from './assets.ts'
import { paintIcons } from './icons.ts'
import { buildThumbnail } from './drawing.ts'
import { fromPreset, readRecipe, type Recipe, prompt, diff, option } from './engine.ts'
import { plate, type Workspace } from './studio.ts'
import { portrait } from './illustration-portrait.ts'
import { checkSetting } from './setting.ts'
import { photoSvg } from './photo-album.ts'
import { enrichTiles } from './shot-guide.ts'
import {
  styleCards,
  styleSections,
  useStyle,
  chosenStyle,
  releaseStyle,
  type StylingCard,
  type StyleKind,
} from './styling.ts'

const sections = Object.keys(styleSections) as StyleKind[]
const storage = 'framecue-style-favorites-2'
const itemButton = (key: string, label: string, glyph = '', attrs = '') =>
  '<button type="button" data-style="' +
  esc(key) +
  '" ' +
  attrs +
  '>' +
  (glyph ? icon(glyph, 16) : '') +
  esc(label) +
  '</button>'
const active = (b: boolean) => 'aria-pressed="' + String(b) + '"'
const byId = new Map(styleCards.map((c) => [c.id, c]))
const savedStars = () => {
  try {
    const a = JSON.parse(localStorage.getItem(storage) || '[]')
    if (Array.isArray(a)) return new Set(a.filter((id) => byId.has(id))) as Set<string>
  } catch {}
  return new Set<string>()
}
function thumbnail(c: StylingCard): string {
  if (c.kind === 'build')
    return buildThumbnail(c.base, c.portrait).replace(
      '<svg ',
      '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="256" ',
    )
  if (c.kind === 'mood' || c.kind === 'makeup') {
    const r = useStyle(fromPreset(0), c)
    r.parts.head = 0
    r.parts.hair = 5
    if (c.kind === 'makeup') r.parts.mood = 1
    const { back, defs, front } = portrait(r, 'fc')
    const dots =
      c.kind === 'makeup'
        ? c.swatch
            .map(
              (hex, i) =>
                '<circle cx="' +
                (i * 7 - 7) +
                '" cy="33" r="3.2" fill="' +
                hex +
                '" stroke="#fff" stroke-width=".5"/>',
            )
            .join('')
        : ''
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" width="288" height="216" viewBox="-44 -28 88 66"><defs>' +
      defs +
      '</defs>' +
      back +
      front +
      dots +
      '</svg>'
    )
  }
  return photoSvg(c.id)
}
export function openStyleGallery(s: Workspace, start: StyleKind, apply: (r: Recipe) => void) {
  if (!sections.includes(start)) return
  const dlg = document.createElement('dialog')
  dlg.className = 'fc-window fsa'
  dlg.setAttribute('aria-label', '人物与摄影预设')
  let kind = start,
    query = '',
    group = '',
    page = 0,
    only = false,
    timer = 0
  const stars = savedStars(),
    caches = new Map<string, string>()
  const src = (c: StylingCard) => {
    if (!caches.has(c.id))
      caches.set(c.id, URL.createObjectURL(new Blob([thumbnail(c)], { type: 'image/svg+xml' })))
    return caches.get(c.id)!
  }
  const original = structuredClone(s.recipe)
  let r = structuredClone(s.recipe)
  const previous: Recipe[] = []
  const pageSize = 12
  dlg.innerHTML = `
  <div class="fc-cap"><h2>人物与摄影预设</h2><span class="fsa-count"></span>${itemButton('exit', '关闭', 'x', 'class="fc-exit"')}</div>
  <div class="fsa-layout"><section class="fsa-browse">
  <div class="fsa-kinds">${sections.map((k) => itemButton('tab/' + k, styleSections[k])).join('')}</div>
  <div class="fsa-filter"><input type="search" aria-label="搜索预设" maxlength="100" placeholder="搜索当前分类的名称、效果、编号"><select aria-label="预设风格分组"></select>${itemButton('fav', '收藏', 'heart')}</div>
  <div class="fsa-cards"></div>
  <div class="fsa-page">${itemButton('back', '上一页', 'chevron-left')}<span></span>${itemButton('next', '下一页', 'chevron-right')}</div>
  </section><section class="fsa-plan">
   <div class="fc-art"></div><div class="fsa-current"></div>
   <div class="fsa-tags"></div>
   <p class="fsa-info"></p>
  </section></div>
  <div class="fc-cap fc-end"><span class="fsa-status" role="status"></span>
  ${itemButton('undo', '撤销', 'undo-2')}${itemButton('reset', '重置', 'rotate-ccw')}${itemButton('apply', '应用到创作台', 'check', 'class="primary"')}</div>`
  document.body.append(dlg)
  const find = <T extends HTMLElement = HTMLElement>(q: string) => dlg.querySelector<T>(q)!
  const btn = (k: string) => find<HTMLButtonElement>('[data-style="' + k + '"]')
  const status = (message: string) => {
    find('.fsa-status').textContent = message
  }
  const search = find<HTMLInputElement>('input')
  const select = find<HTMLSelectElement>('select')
  const selectGroup = () => {
    const groups = [...new Set(styleCards.filter((c) => c.kind === kind).map((c) => c.group))]
    select.innerHTML =
      '<option value="">所有分组</option>' +
      groups.map((g) => '<option>' + esc(g) + '</option>').join('')
    select.value = group
  }
  const preview = () => {
    clearTimeout(timer)
    timer = window.setTimeout(() => {
      if (!dlg.open) return
      const art = find('.fc-art')
      art.innerHTML = plate(r, 'diagram', 0, false, s.pack).markup
      enrichTiles(dlg, '.fc-art', [r], s.pack)
    }, 80)
    const current = chosenStyle(r, kind)
    const p = prompt({ ...r, edit: undefined }, 'zh')
    const sentence =
      kind === 'light'
        ? p.blocks[3].text
        : kind === 'camera' || kind === 'style'
          ? p.blocks[4].text
          : p.blocks[0].text
    find('.fsa-current').innerHTML =
      '<strong>' +
      esc(current?.name || '当前搭配') +
      '</strong><span>' +
      esc(current?.id || '') +
      '</span><p>' +
      esc(current?.zh || sentence) +
      '</p>'
    const picked = sections.flatMap((k) => {
      const c = chosenStyle(r, k)
      return c
        ? [itemButton('remove/' + k, c.name, 'x', 'title="移除' + styleSections[k] + '预设"')]
        : []
    })
    find('.fsa-tags').innerHTML = picked.join('')
    find('.fsa-info').textContent =
      '可跨分类选择，卡片图为示意。' +
      (kind === 'camera'
        ? '3D 出图时，已确认的实际机位优先。'
        : kind === 'makeup' || kind === 'mood'
          ? '妆色和神态以文字为准。'
          : '灯光、材质及镜头效果以实际成图为准。')
    const hints = checkSetting(r, option(r, 'scene').zh)
    if (hints.length) find('.fsa-info').textContent = hints[0]
    find('.fsa-info').classList.toggle('fsa-hint', !!hints.length)
    const edits = diff(original, r)
    status(edits.length ? '已调整 ' + edits.join('、') : '试选预设后再应用，可随时撤销。')
    btn('undo').disabled = !previous.length
    btn('apply').disabled = !edits.length
    paintIcons()
  }
  const render = (reset = true) => {
    const words = query.trim().normalize('NFKC').toLowerCase().split(/\s+/)
    const pool = styleCards.filter((c) => c.kind === kind)
    const list = pool.filter(
      (c) =>
        (!only || stars.has(c.id)) &&
        (!group || group === c.group) &&
        words.every((term) =>
          (c.name + ' ' + c.id + ' ' + c.zh + ' ' + c.en + ' ' + c.group).toLowerCase().includes(term),
        ),
    )
    const pages = Math.ceil(list.length / pageSize)
    page = Math.max(0, Math.min(page, pages - 1))
    find('.fsa-count').textContent = styleSections[kind] + ' · ' + list.length + ' / ' + pool.length
    for (const k of sections) btn('tab/' + k).setAttribute('aria-pressed', String(k === kind))
    btn('fav').setAttribute('aria-pressed', String(only))
    btn('back').disabled = !page
    btn('next').disabled = page + 1 >= pages
    find('.fsa-page span').textContent = (pages ? page + 1 : 0) + ' / ' + pages
    const box = find('.fsa-cards')
    box.innerHTML =
      list
        .slice(page * pageSize, (page + 1) * pageSize)
        .map((c) => {
          const picked = r.styling?.[c.kind] === c.id
          return (
            '<article><button type="button" data-style="pick/' +
            c.id +
            '" ' +
            active(picked) +
            ' title="' +
            esc(c.zh) +
            '">' +
            '<span class="fsa-picture fsa-' +
            c.kind +
            '"><img src="' +
            src(c) +
            '" alt=""/>' +
            (picked ? icon('circle-check', 21) : '') +
            '</span><span><b>' +
            esc(c.name) +
            '</b><small>' +
            esc(c.group) +
            '</small></span></button>' +
            itemButton(
              'star/' + c.id,
              '',
              'heart',
              'aria-label="收藏' + esc(c.name) + '" ' + active(stars.has(c.id)),
            ) +
            '</article>'
          )
        })
        .join('') ||
      '<p class="fsa-empty">' +
        (only ? '这个分类还没有匹配的收藏。' : '没有找到，换一个关键词试试。') +
        itemButton('all', '清除筛选') +
        '</p>'
    if (reset) box.scrollTop = 0
    paintIcons()
  }
  const toggle = (next: Recipe) => {
    previous.push(structuredClone(r))
    if (previous.length > 36) previous.shift()
    r = next
    render(false)
    preview()
  }
  const tab = (k: StyleKind) => {
    kind = k
    query = group = search.value = ''
    page = 0
    selectGroup()
    const selected = styleCards
      .filter((c) => c.kind === kind && (!only || stars.has(c.id)))
      .findIndex((c) => c.id === r.styling?.[k])
    if (selected > 0) page = Math.floor(selected / pageSize)
    render()
    preview()
  }
  search.oninput = () => {
    query = search.value
    page = 0
    render()
  }
  select.onchange = () => {
    group = select.value
    page = 0
    render()
  }
  dlg.onclick = (e) => {
    const button = (e.target as Element).closest<HTMLButtonElement>('[data-style]')
    if (!button || button.disabled) return
    const [action, id] = button.dataset.style!.split('/')
    if (action === 'exit') dlg.close()
    if (action === 'tab') tab(id as StyleKind)
    if (action === 'back' || action === 'next') {
      page += action === 'back' ? -1 : 1
      render()
    }
    if (action === 'fav') {
      only = !only
      page = 0
      render()
    }
    if (action === 'all') {
      only = false
      tab(kind)
    }
    if (action === 'undo' && previous.length) {
      r = previous.pop()!
      render(false)
      preview()
    }
    if (action === 'reset') toggle(structuredClone(original))
    if (action === 'star') {
      if (stars.has(id)) stars.delete(id)
      else stars.add(id)
      try {
        localStorage.setItem(storage, JSON.stringify([...stars]))
      } catch {
        status('当前收藏只能保留到关闭窗口。')
      }
      render(false)
    }
    if (action === 'pick' && byId.has(id)) toggle(useStyle(r, byId.get(id)!))
    if (action === 'remove') {
      const c = structuredClone(r),
        k = id as StyleKind
      releaseStyle(c, k)
      if (k === 'makeup' && c.portrait) {
        delete c.portrait.lip
        delete c.portrait.makeup
      }
      if (k === 'build' && c.portrait)
        for (const x of ['height', 'shoulder', 'legs', 'waist'] as const) delete c.portrait[x]
      if (c.portrait && !Object.keys(c.portrait).length) delete c.portrait
      delete c.edit
      toggle(c)
    }
    if (action === 'apply') {
      try {
        const final = readRecipe(r)
        dlg.close()
        apply(final)
      } catch {
        status('这个方案暂时无法保存，请检查输入字段。')
      }
    }
  }
  dlg.onclose = () => {
    clearTimeout(timer)
    for (const url of caches.values()) URL.revokeObjectURL(url)
    dlg.remove()
  }
  dlg.showModal()
  tab(kind)
}
