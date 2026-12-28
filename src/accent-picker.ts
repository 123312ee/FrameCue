import {
  accentKinds,
  accentNames,
  accents,
  type AccentKind,
  type Accent,
  type Accents,
  changeAccents,
  sameAccents,
} from './accents.ts'
import { safe as esc, svgIcon as icon } from './assets.ts'
import { body } from './dialogs.ts'
import { findAccents, searchAccents } from './accent-search.ts'
import { type Recipe } from './engine.ts'
import { paintIcons } from './icons.ts'
import { anglePanel } from './reference-panel.ts'
import { views } from './shisei.ts'
import { active, btn, packThumb, type Workspace } from './studio.ts'

export { searchAccents }

const subtitles = {
  accessory: '帽饰与包袋会写入服饰描述。',
  prop: '摆在环境里，保留人物当前的手势。',
  furniture: '座椅等家具能为部分动作补足支撑。',
  light: '替换场景原有光线，构图仅模拟接近的色调。',
}
type Host = {
  studio: Workspace
  modal: HTMLDialogElement
  show: (html: string) => void
  use: (r: Recipe) => void
  leave: (from: string) => void
  copy: (text: string) => Promise<unknown>
}

export function createAccentPicker({ studio: s, modal, show, use, leave, copy }: Host) {
  let kind: AccentKind = 'accessory',
    draft: Accents = {},
    query = '',
    group = '',
    linked = '',
    from = ''
  const current = () => accents.find((x) => x.code === draft[kind] && x.kind === kind)
  const nav = () => {
    const source = linked ? findAccents(linked) : accents
    return `<div role="group" class="set-tabs" aria-label="配饰与布景分类">
 ${accentKinds
   .map((k) =>
     btn(
       'accent/tab/' + k,
       `<strong>${accentNames[k]} <small>${source.filter((x) => x.kind === k).length}</small>${draft[k] ? icon('check', 13) : ''}</strong>`,
       '',
       'set-tab',
       active(k === kind),
     ),
   )
   .join('')}</div>`
  }
  const grid = () => {
    const items = searchAccents(kind, query, group)
    return `<div class="set-options" role="group" aria-label="${accentNames[kind]}列表">
   ${
     items
       .map((item) =>
         btn(
           'accent/choose/' + item.code,
           `<span class="set-preview">${packThumb(views(item.code)[0].art)}${item.code === draft[kind] ? `<i>${icon('check', 14)}</i>` : ''}</span>
     <span>${esc(item.name)}</span>`,
           '',
           'set-card',
           active(item.code === draft[kind]),
         ),
       )
       .join('') ||
     `<div class="set-empty">${icon('search', 25)}<p>没有符合条件的${accentNames[kind]}</p>${btn('accent/reset', '清空筛选', 'rotate-ccw', 'link minor')}</div>`
   }
   </div>`
  }
  const detail = (item?: Accent) => {
    if (!item)
      return `<section class="set-detail set-empty">${icon('images', 28)}<p>选择一张图卡预览细节</p></section>`
    const chosen = draft[kind] === item.code
    const text = s.lang === 'zh' ? item.zh : s.lang === 'sd' ? item.cue : item.en
    return `<section class="set-detail" aria-label="参考详情">
   ${anglePanel(item.code, item.name)}
   <div class="set-info">
    <span class="set-id">${esc(item.group)} · ${esc(item.code)}</span>
    <h3>${esc(item.name)}</h3><p>${esc(text)}</p>
    <div class="set-detail-buttons">
    ${chosen ? btn('accent/remove', '移除', 'circle-minus', 'link small') : btn('accent/choose/' + item.code, '选用', 'plus', 'link small')}
    ${btn('accent/copy/' + item.code, '复制', 'copy', 'link small')}
    </div></div></section>`
  }
  const footer = () => {
    const all = accentKinds.flatMap((k) =>
      draft[k] ? [accents.find((x) => x.code === draft[k])!.name] : [],
    )
    const changed = !sameAccents(s.recipe, { ...s.recipe, accents: draft })
    return `<div class="dialog-foot set-foot">
   ${btn('accent/back', '返回', 'arrow-left', 'plain minor')}
   <span class="set-summary" role="status" title="${esc(all.join('、'))}">${all.length ? '已选 ' + all.length + ' 项 · ' + esc(all.join('、')) : '还没有选中项'}</span>
   ${all.length ? btn('accent/clear', '清空', '', 'link tiny') : ''}
   ${btn('accent/apply', changed ? '应用到搭配' : '完成', 'check', 'primary minor')}
   </div>`
  }
  const best = () => {
    const items = searchAccents(kind, query, group)
    const c = current()
    return c && items.includes(c) ? c : items[0]
  }
  const hint = () =>
    `<p class="set-help">${esc(subtitles[kind])}${s.recipe.parts.frame === 3 ? ' 近景时画外物件会暂时隐藏。' : ''}</p>`
  const redraw = (preserve = false) => {
    const before = preserve ? document.activeElement?.getAttribute('data-do') : null
    const scroll = preserve ? modal.querySelector('.set-scroll')?.scrollTop : 0
    const topics = Array.from(new Set(accents.filter((x) => x.kind === kind).map((x) => x.group)))
    const filters = `<div class="set-filters"><label>${icon('search', 16)}
   <input type="search" aria-label="搜索${accentNames[kind]}" placeholder="搜索${accentNames[kind]}、编号" value="${esc(query)}" id="find-set"></label>
   <select id="filter-set" aria-label="${accentNames[kind]}分组"><option value="">所有分组</option>
   ${topics.map((t) => `<option${t === group ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></div>`
    show(
      body(
        '配饰与布景',
        nav() +
          `<div class="set-body">
   <div class="set-library">${filters}${hint()}<div class="set-scroll">${grid()}</div></div>
   ${detail(best())}</div>` +
          footer(),
        'set-dialog',
      ),
    )
    if (scroll) modal.querySelector('.set-scroll')!.scrollTop = scroll
    if (before)
      modal
        .querySelector<HTMLButtonElement>('button[data-do="' + CSS.escape(before) + '"]')
        ?.focus({ preventScroll: true })
  }
  const matches = () => {
    const box = modal.querySelector('.set-scroll')
    if (!box) return
    if (linked && query !== linked) {
      linked = ''
      modal.querySelector('.set-tabs')!.outerHTML = nav()
    }
    box.innerHTML = grid()
    box.scrollTop = 0
    modal.querySelector('.set-detail')!.outerHTML = detail(best())
    paintIcons()
  }
  modal.addEventListener('input', (e) => {
    const input = e.target as HTMLInputElement
    if (input.id !== 'find-set' || (e as InputEvent).isComposing) return
    query = input.value
    matches()
  })
  modal.addEventListener('compositionend', (e) => {
    const input = e.target as HTMLInputElement
    if (input.id !== 'find-set' || query === input.value) return
    query = input.value
    matches()
  })
  modal.addEventListener('change', (e) => {
    const input = e.target as HTMLSelectElement
    if (input.id !== 'filter-set') return
    group = input.value
    matches()
  })
  const tab = (target?: string, text = linked) => {
    kind = accentKinds.find((k) => k === target) ?? 'accessory'
    query = text
    group = ''
    redraw()
    modal.querySelector<HTMLButtonElement>('.set-tab[aria-pressed=true]')?.focus({ preventScroll: true })
  }
  return {
    act: async (cmd: string, arg?: string) => {
      switch (cmd) {
        case 'gallery':
        case 'studio':
        case 'selection':
          from = cmd
          draft = { ...s.recipe.accents }
          linked = ''
          if (cmd === 'gallery') {
            const search = modal.querySelector<HTMLInputElement>('#search-pack')?.value.trim() ?? ''
            const matches = search ? findAccents(search) : []
            // A cross-category shortcut retains the search while switching tabs.
            if (arg === 'find' && matches.length) {
              linked = search
              return tab(matches[0].kind)
            }
            // A direct card click edits only the draft. Back discards the change.
            const card = accents.find((x) => x.code === arg)
            if (card) {
              draft[card.kind] = card.code
              return tab(card.kind, matches.includes(card) ? search : card.code)
            }
          }
          return tab(arg)
        case 'tab':
          return tab(arg)
        case 'reset':
          linked = ''
          return tab(kind)
        case 'choose': {
          const item = accents.find((x) => x.code === arg && x.kind === kind)
          if (!item) return
          draft[kind] = item.code
          return redraw(true)
        }
        case 'copy': {
          const item = accents.find((x) => x.code === arg && x.kind === kind)
          if (item) await copy(s.lang === 'zh' ? item.zh : s.lang === 'sd' ? item.cue : item.en)
          return
        }
        case 'clear':
          draft = {}
          return redraw(true)
        case 'remove':
          delete draft[kind]
          return redraw(true)
        case 'back':
          return leave(from)
        case 'apply': {
          const r = changeAccents(s.recipe, draft)
          if (sameAccents(s.recipe, r)) return leave(from)
          return use(r)
        }
      }
    },
  }
}
