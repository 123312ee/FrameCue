import catalog from '../tools/portraits/packs.json' with { type: 'json' }
import {
  archiveUrl,
  findPacks,
  limbLabel,
  ratingHint,
  shootLabel,
  splitTerms,
} from './portrait-search.mjs'
import { safe } from './assets.ts'
import { icon } from './ui.ts'

const mib = (b: number) => Math.ceil(b / 1024 ** 2) + ' MiB'
const external = 'target="_blank" rel="noopener noreferrer"'
const ideas = ['私房写真', '泳装＋侧坐', '沙发＋交腿', '礼服＋全身', '背面＋仰拍']
const availableLimbs = new Map(catalog.flatMap((p) => p.ids.map((id, i) => [id, p.limbs?.[i]] as const)))
export function catalogLimbs(id: string) {
  return availableLimbs.get(id)
}

// Search only the bundled public catalogue. Navigating away is always a
// deliberate click and the URL never includes a query or local folder name.
export function openPackDirectory(
  host: HTMLElement,
  opener: HTMLButtonElement,
  initial: string,
  available: (id: string) => boolean,
  show: (id: string) => void,
) {
  const root = host.parentElement!
  const modal = host.closest('dialog')!
  root.classList.add('picking-packs')
  host.hidden = false
  host.innerHTML =
    '<div class="rp-tools"><button type="button" class="quiet" data-pk-back>' +
    icon('ChevronLeft', 16) +
    '返回</button><label class="rp-query">' +
    icon('Search') +
    '<input type="search" id="rp-pack-search" aria-label="检索全部公开分包" placeholder="动作＋穿搭＋场景，或输入包号" maxlength="256"></label>' +
    '<button type="button" class="plain" data-pk-query="">清空</button></div>' +
    '<div class="pk-ideas"><button class="quiet" type="button" data-pk-fit="可导入" aria-pressed="false">可导入</button>' +
    '<button class="quiet" type="button" data-pk-fit="四肢齐全" aria-pressed="false">四肢齐全</button>' +
    ideas
      .map((q) => '<button class="quiet" type="button" data-pk-query="' + q + '">' + q + '</button>')
      .join('') +
    '</div><div class="pk-head"><strong role="status"></strong>' +
    '<span>按整包下载。解压后，在「本机目录」选择一个包或多个包的上级目录。</span></div>' +
    '<div class="pk-results" role="region" aria-label="匹配分包" tabindex="0"></div>'
  const query = host.querySelector<HTMLInputElement>('#rp-pack-search')!
  const status = host.querySelector<HTMLElement>('[role="status"]')!
  const results = host.querySelector<HTMLElement>('.pk-results')!
  query.value = initial
  let timer = 0
  const lifetime = new AbortController()
  const signal = lifetime.signal
  function close(next = '') {
    lifetime.abort()
    window.clearTimeout(timer)
    host.hidden = true
    host.replaceChildren()
    root.classList.remove('picking-packs')
    if (next) show(next)
    else opener.focus()
  }
  // A nonempty search input consumes Escape before a dialog's cancel event.
  host.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Escape' || e.isComposing) return
      e.preventDefault()
      e.stopPropagation()
      close()
    },
    { signal },
  )
  modal.addEventListener(
    'cancel',
    (e) => {
      e.preventDefault()
      close()
    },
    { signal },
  )
  modal.addEventListener(
    'close',
    () => {
      if (!modal.open) close()
    },
    { signal },
  )
  function render() {
    const terms = splitTerms(query.value)
    for (const button of host.querySelectorAll<HTMLButtonElement>('[data-pk-fit]')) {
      button.ariaPressed = String(terms.includes(button.dataset.pkFit!))
    }
    const groups = findPacks(catalog, query.value)
    const n = groups.reduce((sum, p) => sum + p.matches.length, 0)
    status.textContent = n ? n + ' 张 · ' + groups.length + ' 个分包' : '没有找到匹配的照片'
    results.scrollTop = 0
    results.innerHTML =
      groups
        .map(({ pack, code, matches }) => {
          const count = pack.ids.filter(available).length
          return (
            '<div class="pk-row"><details><summary><span class="pk-code">' +
            code +
            '</span>' +
            '<span class="pk-name">' +
            safe(pack.title) +
            '<small><span>匹配 ' +
            matches.length +
            ' / ' +
            pack.count +
            ' 张</span><span>' +
            (count === pack.count
              ? '全部已载入'
              : count
                ? '已载入 ' + count + ' 张'
                : '解压约 ' + mib(pack.expanded)) +
            '</span></small></span>' +
            icon('ChevronDown', 16) +
            '</summary><div class="pk-shots"></div></details>' +
            '<a class="pk-link" ' +
            external +
            ' aria-label="下载 ' +
            code +
            ' 整包 ZIP，' +
            mib(pack.bytes) +
            '" href="' +
            archiveUrl(pack) +
            '">' +
            icon('Download', 14) +
            ' ZIP ' +
            mib(pack.bytes) +
            '</a></div>'
          )
        })
        .join('') ||
      '<p>' +
        safe(
          ratingHint(query.value) ||
            '所有关键词都要出现在同一张照片中。可以少填一个条件，或试试上方的组合。',
        ) +
        '</p>'
    results.querySelectorAll('details').forEach((d, i) => {
      const { pack, matches } = groups[i]
      const shots = d.querySelector<HTMLElement>('.pk-shots')!
      const populate = () => {
        if (!d.open || shots.childElementCount) return
        shots.innerHTML = matches
          .map((j) => {
            const r = pack.cards[j],
              id = pack.ids[j]
            const url =
              'https://github.com/123312ee/FrameCue/tree/' +
              pack.tag +
              '/' +
              encodeURIComponent(r.series_id) +
              '/' +
              encodeURIComponent(id)
            return (
              '<div class="pk-shot"><div><b>' +
              safe(r.action) +
              '</b><small>' +
              safe([r.clothing, r.scene].filter(Boolean).join(' · ')) +
              '</small><small>' +
              safe(
                [limbLabel(pack.limbs?.[j]), r.view, r.framing, shootLabel(r, id), id]
                  .filter(Boolean)
                  .join(' · '),
              ) +
              '</small></div>' +
              (available(id)
                ? '<button type="button" class="plain" data-pk-id="' + safe(id) + '">直接查看</button>'
                : '<a ' + external + ' href="' + safe(url) + '">查看文件 ↗</a>') +
              '</div>'
            )
          })
          .join('')
      }
      d.ontoggle = populate
      if (groups.length === 1) {
        d.open = true
        populate()
      }
    })
  }
  host.addEventListener(
    'click',
    (e) => {
      const button = (e.target as Element).closest('button')
      if (!button) return
      if (button.hasAttribute('data-pk-back')) return close()
      if (button.dataset.pkFit) {
        const terms = splitTerms(query.value),
          choice = button.dataset.pkFit
        const next = terms.filter((t) => !['可导入', '四肢齐全', '仅供参考'].includes(t))
        if (!terms.includes(choice)) next.push(choice)
        query.value = next
          .map((t) => (/^(?:fc[\da-f]{16}|r1[89])$/.test(t) ? t.toUpperCase() : t))
          .join('＋')
        clearTimeout(timer)
        render()
        return
      }
      const { pkId, pkQuery } = button.dataset
      if (pkId && available(pkId)) return close(pkId)
      if (pkQuery !== undefined) {
        query.value = pkQuery
        clearTimeout(timer)
        render()
        query.focus()
      }
    },
    { signal },
  )
  query.oninput = () => {
    clearTimeout(timer)
    timer = window.setTimeout(render, 110)
  }
  render()
  query.focus()
  query.select()
}
