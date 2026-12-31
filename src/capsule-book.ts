import type { Studio } from './workspace.ts'
import { $, btn, panel, segment, dialog } from './ui.ts'
import { capsuleRows, linksFor, lookMatches, type LookRow } from './capsule-links.ts'
import { safe } from './assets.ts'
import { visibleShots, lookInputs } from './visible-shots.ts'
import { lookArt } from './shelf.ts'

// One search and workbench action for the full list and the wardrobe.
export function openLookBook(
  app: Studio,
  choose: (row: LookRow) => void,
  compare: (id: string) => void,
) {
  if (!app.night) return
  const rows = capsuleRows(true)
  panel(
    '私房搭配 · ' + rows.length,
    '<input type="search" id="look-query" aria-label="搜索私房搭配" placeholder="动作、单品、地点代码或原编号">' +
      '<div id="look-tools"></div><div id="look-list"></div>',
    btn('vary:all', '推荐六套搭配', 'Sparkles', 'secondary'),
    'wide look-book',
  )
  const list = $('#look-list')
  const cards = visibleShots(list, app.pack, 24)
  dialog().addEventListener('close', cards.close, { once: true })
  const tools = $('#look-tools')
  const search = $<HTMLInputElement>('#look-query')
  let kind = 'all',
    page = 0
  const size = 12
  function paint() {
    const matches = rows.filter(
      (e) =>
        lookMatches(e, search.value) && (kind === 'all' || (kind === 'solo') === !linksFor(e).length),
    )
    const total = Math.ceil(matches.length / size)
    page = Math.min(page, Math.max(0, total - 1))
    tools.innerHTML =
      segment('look-section', { all: '全部', match: '有关联模板', solo: '独立造型' }, kind) +
      segment('look-action', { all: '整套应用', only: '只换衣服' }, app.s.wearOnly ? 'only' : 'all')
    list.innerHTML =
      '<div class="look-summary"><span>' +
      matches.length +
      ' 套 · ' +
      (app.s.wearOnly ? '只换衣服预演' : '整套构图预演') +
      '</span>' +
      (total > 1
        ? btn('look-turn:-1', '上一页', 'ChevronLeft', 'quiet', false, !page ? 'disabled' : '') +
          '<small>' +
          (page + 1) +
          ' / ' +
          total +
          '</small>' +
          btn(
            'look-turn:1',
            '下一页',
            'ChevronRight',
            'quiet',
            false,
            page + 1 >= total ? 'disabled' : '',
          )
        : '') +
      '</div>' +
      (matches.length
        ? '<div class="look-items">' +
          matches
            .slice(page * size, (page + 1) * size)
            .map((e) => {
              const pair = linksFor(e)[0]
              return (
                '<article><button data-choose="' +
                e.index +
                '"><span class="look-frame">' +
                lookArt(true, e.index, true) +
                '</span><b>' +
                safe(e.look.name) +
                '</b><small>' +
                safe(e.summary) +
                '</small></button>' +
                (pair
                  ? '<button class="plain" data-compare="' +
                    pair.id +
                    '">' +
                    pair.id +
                    ' · 看差别</button>'
                  : '<small>独立造型</small>') +
                '</article>'
              )
            })
            .join('') +
          '</div>'
        : '<p class="caption">没有符合的造型，请更换关键词。</p>')
    cards.show(lookInputs(matches.slice(page * size, (page + 1) * size), app, 396))
  }
  search.oninput = () => {
    page = 0
    paint()
  }
  tools.onclick = list.onclick = (event: MouseEvent) => {
    const b = (event.target as HTMLElement).closest('button')
    if (!b) return
    if (b.dataset.choose) {
      const item = rows.find((r) => r.index === Number(b.dataset.choose))
      if (item) choose(item)
      return
    }
    if (b.dataset.compare) return compare(b.dataset.compare)
    const [action, v] = b.dataset.act?.split(':') ?? []
    if (action === 'look-section') {
      kind = v
      page = 0
    }
    if (action === 'look-turn') page += Number(v)
    if (action === 'look-action') app.s.wearOnly = v === 'only'
    event.stopPropagation()
    paint()
    dialog().querySelector('section')!.scrollTop = 0
  }
  paint()
}
