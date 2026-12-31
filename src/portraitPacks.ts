import catalog from '../tools/portraits/packs.json' with { type: 'json' }
import {
  archiveUrl,
  findPacks,
  fits,
  limbLabel,
  purposeFilters,
  ratingHint,
  shootLabel,
  splitTerms,
} from './portrait-search.mjs'
import { mountPicks, type PickBoard } from './portrait-pick-view.ts'
import { safe, saveData } from './assets.ts'
import { icon, toast } from './ui.ts'
import { photoArchive, publicShot, type PublicShot } from './portrait-fetch.ts'

const mib = (b: number) => Math.ceil(b / 1024 ** 2) + ' MiB'
const external = 'target="_blank" rel="noopener noreferrer"'
const ideas = [
  '精选',
  '私房写真',
  '泳装＋侧坐',
  '沙发＋交腿',
  '礼服＋全身',
  '背面＋仰拍',
  '动作=侧坐＋场景=池畔',
]
const poseFlags = new Map(
  catalog.flatMap((p) =>
    p.ids.map((id, i) => [id, { limbs: p.limbs?.[i], guide: p.guides?.[i] }] as const),
  ),
)
export function catalogPose(id: string) {
  return poseFlags.get(id)
}

// Search only the bundled public catalogue. Navigating away is always a
// deliberate click and the URL never includes a query or local folder name.
export function openPackDirectory(
  host: HTMLElement,
  opener: HTMLButtonElement,
  initial: string,
  available: (id: string) => boolean,
  show: (id: string) => void,
  inspect: (shot: PublicShot) => () => void,
  board: PickBoard,
  leave: () => void,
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
    '<button type="button" class="plain" data-pk-query="">清空筛选</button></div>' +
    '<div class="pk-ideas">' +
    [...purposeFilters, '有控制图', '仅二维', '可导入', '四肢齐全', '腕点复核']
      .map(
        (f) =>
          '<button class="quiet" type="button" data-pk-fit="' +
          f +
          '" aria-pressed="false">' +
          (f === '可导入' ? '可导入 3D' : f) +
          '</button>',
      )
      .join('') +
    ideas
      .map((q) => '<button class="quiet" type="button" data-pk-query="' + q + '">' + q + '</button>')
      .join('') +
    '</div><div class="pk-head"><strong role="status"></strong>' +
    '<span>「打开本张」仅从 GitHub 读取所选照片和配套文件。完整写真包可点「打开 ZIP」载入。</span></div>' +
    '<div class="pk-one" hidden></div>' +
    '<div class="pk-results" role="region" aria-label="匹配分包" tabindex="0"></div>'
  const query = host.querySelector<HTMLInputElement>('#rp-pack-search')!
  const status = host.querySelector<HTMLElement>('[role="status"]')!
  const results = host.querySelector<HTMLElement>('.pk-results')!
  query.value = initial
  let timer = 0
  const lifetime = new AbortController()
  const signal = lifetime.signal
  const bar = host.querySelector<HTMLElement>('.pk-one')!
  let loading: AbortController | undefined
  // Cache one verified public set for the open wall only. No user files.
  let lastShot: PublicShot | undefined
  let back: (() => void) | undefined
  const wall = mountPicks(host, board, render, signal)
  let marksChanged = false
  function refreshWall() {
    // Do not interrupt a requested download or replace an open detail/draft.
    if (!marksChanged || loading || back || signal.aborted) return
    marksChanged = false
    wall.remember()
    render()
  }
  window.addEventListener(
    'storage',
    (e) => {
      if (!host.isConnected || !board.prefs.refresh(e.key)) return
      board.onMarksChanged?.()
      if (board.state.mode !== 'catalog') {
        marksChanged = true
        refreshWall()
      }
    },
    { signal },
  )
  function cancel() {
    loading?.abort()
    loading = undefined
  }
  function close(dismiss = false) {
    if (signal.aborted) return
    cancel()
    if (back && modal.open && !dismiss) return back()
    if (!dismiss && modal.open && wall.leaveSeries()) return
    lastShot = undefined
    lifetime.abort()
    window.clearTimeout(timer)
    host.hidden = true
    host.replaceChildren()
    root.classList.remove('picking-packs', 'inspect-shot')
    if (modal.open && host.isConnected) {
      leave()
      opener.focus()
    }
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
      if (!host.isConnected) return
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
  async function load(button: HTMLButtonElement, id: string) {
    if (back) return
    clearTimeout(timer)
    if (loading && button.hasAttribute('aria-busy')) return cancel()
    cancel()
    const job = (loading = new AbortController())
    const progress = button.querySelector('[data-progress]') ?? button
    const label = progress.textContent
    button.setAttribute('aria-busy', 'true')
    const timeout = window.setTimeout(() => job.abort(), 120000)
    try {
      const shot =
        lastShot?.id === id
          ? lastShot
          : await publicShot(id, job.signal, (s) => {
              progress.textContent = s + ' · 取消'
            })
      if (signal.aborted || job.signal.aborted || !button.isConnected) return
      preview(button, id, shot)
    } catch (e) {
      if (!signal.aborted && loading === job)
        toast(job.signal.aborted ? '读取超时，请重试或下载整包。' : e)
    } finally {
      clearTimeout(timeout)
      if (loading === job) loading = undefined
      button.removeAttribute('aria-busy')
      progress.textContent = label
      refreshWall()
    }
  }
  // Keep the wall mounted so Back and Escape retain the exact filters, open
  // packs, loaded thumbnails and scroll position for both kinds of photo.
  function preview(button: HTMLButtonElement, id: string, shot?: PublicShot) {
    if (back) return
    if (!shot) cancel()
    clearTimeout(timer)
    wall.remember()
    const scroll = results.scrollTop
    const before = board.prefs.backup()
    const restore = shot ? inspect(shot) : undefined
    if (shot) lastShot = shot
    else show(id)
    root.classList.replace('picking-packs', 'inspect-shot')
    bar.hidden = false
    bar.innerHTML =
      '<button type="button" class="quiet" data-pk-back>' +
      icon('ChevronLeft', 16) +
      (board.state.mode === 'catalog' ? '返回分包' : '返回选片') +
      '</button>' +
      (shot
        ? '<span>本张五项已校验 · 仅在当前窗口</span><button type="button" class="quiet">' +
          icon('Download', 16) +
          '保存本张 ZIP</button>'
        : '<button type="button" class="quiet">在目录中查看</button>')
    const [ret, action] = bar.querySelectorAll('button')
    if (shot) {
      action.onclick = async () => {
        action.disabled = true
        try {
          const data = await photoArchive(shot)
          if (action.isConnected && modal.open)
            saveData(data, 'application/zip', 'FrameCue-' + id + '.zip')
        } catch {
          toast('打包失败。可从照片详情逐项下载。')
        } finally {
          action.disabled = false
        }
      }
    } else {
      action.onclick = () => {
        close(true)
        root.querySelector<HTMLButtonElement>('.rp-stage button[aria-pressed="true"]')?.focus()
      }
    }
    back = () => {
      back = undefined
      restore?.()
      bar.hidden = true
      bar.replaceChildren()
      root.classList.replace('inspect-shot', 'picking-packs')
      if (marksChanged || board.prefs.backup() !== before) {
        if (board.state.mode === 'catalog') wall.update()
        else render()
      }
      results.scrollTop = scroll
      const next = button.isConnected
        ? button
        : results.querySelector<HTMLButtonElement>(
            '[data-pk-id="' + id + '"],[data-pk-open="' + id + '"]',
          )
      ;(next ?? query).focus({ preventScroll: true })
    }
    ret.focus()
  }
  function render() {
    marksChanged = false
    cancel()
    clearTimeout(timer)
    results.inert = false
    const terms = splitTerms(query.value)
    for (const button of host.querySelectorAll<HTMLButtonElement>('[data-pk-fit]')) {
      button.ariaPressed = String(terms.includes(button.dataset.pkFit!))
    }
    if (wall.update()) return
    const groups = findPacks(catalog, query.value)
    const n = groups.reduce((sum, p) => sum + p.matches.length, 0)
    const loaded = groups.reduce(
      (total, { pack, matches }) => total + matches.filter((i) => available(pack.ids[i])).length,
      0,
    )
    const count = (term: string) =>
      groups.reduce(
        (total, { pack, matches }) =>
          total + matches.filter((i) => fits(pack.limbs?.[i], term, pack.guides?.[i])).length,
        0,
      )
    status.textContent = n
      ? n +
        ' 张 · ' +
        groups.length +
        ' 个分包 · 已载入 ' +
        loaded +
        ' · 待下载 ' +
        (n - loaded) +
        ' · 有控制图 ' +
        count('有控制图') +
        ' · 四肢齐全 ' +
        count('四肢齐全')
      : '没有找到匹配的照片'
    results.scrollTop = 0
    results.innerHTML =
      groups
        .map(({ pack, code, matches }) => {
          const count = matches.filter((i) => available(pack.ids[i])).length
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
            (count === matches.length
              ? '匹配项已载入'
              : count
                ? '匹配项已载入 ' + count + ' 张'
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
                [
                  limbLabel(pack.limbs?.[j], pack.guides?.[j]),
                  fits(pack.limbs?.[j], '腕点复核', pack.guides?.[j]) ? '腕点复核' : '',
                  r.view,
                  r.framing,
                  shootLabel(r, id),
                  id,
                ]
                  .filter(Boolean)
                  .join(' · '),
              ) +
              '</small></div>' +
              (available(id)
                ? '<button type="button" class="plain" data-pk-id="' + safe(id) + '">直接查看</button>'
                : '<div class="pk-open"><button type="button" class="quiet" data-pk-open="' +
                  safe(id) +
                  '">打开本张 · ' +
                  mib(pack.shotBytes[j]) +
                  '</button>' +
                  '<a ' +
                  external +
                  ' href="' +
                  safe(url) +
                  '">查看文件 ↗</a></div>') +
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
      if (button.dataset.pkOpen) return void load(button, button.dataset.pkOpen)
      if (button.dataset.pkFit) {
        const terms = splitTerms(query.value),
          choice = button.dataset.pkFit
        const exclusive = ['可导入', '四肢齐全', '仅供参考', '仅二维']
        const next = terms.filter((t) => {
          if (t === choice) return false
          if (exclusive.includes(choice) && exclusive.includes(t)) return false
          if (choice === '有控制图' || choice === '仅二维') return t !== '无连线'
          return true
        })
        if (!terms.includes(choice)) next.push(choice)
        query.value = next
          .map((t) => (/^(?:fc[\da-f]{16}|r1[89])$/.test(t) ? t.toUpperCase() : t))
          .join('＋')
        clearTimeout(timer)
        render()
        return
      }
      const { pkId, pkQuery } = button.dataset
      if (pkId && available(pkId)) return preview(button, pkId)
      if (pkQuery !== undefined) {
        if (!pkQuery) wall.clearFilters()
        else query.value = pkQuery
        clearTimeout(timer)
        render()
        query.focus()
      }
    },
    { signal },
  )
  query.oninput = () => {
    cancel()
    clearTimeout(timer)
    // Keep the previous row out of reach while the new query is pending.
    // A fast click on an old card could otherwise open the wrong photograph.
    results.inert = true
    timer = window.setTimeout(render, 110)
  }
  if (board.prefs.refresh()) board.onMarksChanged?.()
  render()
  if (board.state.mode === 'catalog') {
    query.focus()
    query.select()
  } else {
    host
      .querySelector<HTMLButtonElement>('[data-wall][aria-pressed=true]')
      ?.focus({ preventScroll: true })
  }
  return () => close(true)
}
