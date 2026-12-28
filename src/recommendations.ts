import { enrichTiles } from './shot-guide.ts'
import { selected } from './accents.ts'
import { safe as esc, svgIcon as icon } from './assets.ts'
import { actionParts, poses, fields } from './catalog.ts'
import { visualFor } from './board.ts'
import { body } from './dialogs.ts'
import { matchingPose, option, prompt, type Lock, type Recipe, type Extend } from './engine.ts'
import { randomSeed } from './mix.ts'
import { effectiveFrame } from './drawing.ts'
import { active, btn, packThumb, plate, type Workspace } from './studio.ts'
import { recommend, preferenceCount, preferenceHints, type Suggestion } from './stylist.ts'
import { createTaste, type Taste, type Rating } from './taste.ts'

const groups = ['face', 'outfit', 'pose', 'scene'] as const
type Group = (typeof groups)[number]
const nameOf = { face: '外形', outfit: '穿搭', pose: '动作', scene: '场景' }
type Host = {
  studio: Workspace
  modal: HTMLDialogElement
  show: (html: string) => void
  notice: (msg: string) => void
  use: (r: Recipe) => void
  peekPose: (r: Recipe) => void
  copy: (value: string) => Promise<unknown>
}
const poseTitle = (r: Recipe) => r.custom.pose?.name || poses[matchingPose(r)]?.name || '分部调整'
const hasLock = (s: Workspace, kind: Group) => {
  if (kind === 'pose') return actionParts.some((k) => s.locks.has(k))
  if (kind === 'face') return (['face', 'build', 'hair'] as const).every((k) => s.locks.has(k))
  return s.locks.has(kind)
}
function locksFor(s: Workspace, retained: Set<Group>) {
  const locks = new Set<Lock>(s.locks)
  const keep = new Set<Extend>(retained)
  if (keep.has('face')) {
    keep.add('hair')
    locks.add('build')
  }
  return { locks, keep }
}
function pinBar(s: Workspace, retained: Set<Group>) {
  const r = s.recipe
  const text = (k: Group) => (k === 'pose' ? poseTitle(r) : option(r, k).name)
  return `<div class="pin-bar" aria-label="保留当前选择" role="group">
    <span>保留</span>${groups
      .map((key) => {
        const fixed = hasLock(s, key)
        const chosen = fixed || retained.has(key)
        const title = nameOf[key] + ' · ' + text(key) + (fixed ? '（已在创作台锁定）' : '')
        return btn(
          'recommend/pin/' + key,
          nameOf[key],
          fixed ? 'lock-keyhole' : chosen ? 'check' : 'plus',
          'keep-chip',
          active(chosen) +
            ` aria-label="${esc(title)}" title="${esc(title)}"${fixed ? ' disabled' : ''}`,
        )
      })
      .join('')}
  </div>`
}
function votes(p: Taste, value: Rating, index: number) {
  if (!p.enabled) return ''
  return `<div class="vote-buttons" role="group" aria-label="${index === -1 ? '当前搭配' : '第 ' + (index + 1) + ' 套'}反馈">
    ${([1, -1] as const)
      .map((v) => {
        const name = v > 0 ? '喜欢' : '少推荐'
        const label = (value === v ? '撤销' : '') + name
        return btn(
          'recommend/' + (v > 0 ? 'like' : 'less') + '/' + index,
          `<span>${name}</span>`,
          v > 0 ? 'heart' : 'thumbs-down',
          'vote-btn',
          active(v === value) + ` aria-label="${label}" title="${label}"`,
        )
      })
      .join('')}
  </div>`
}
function styleCard(s: Workspace, entry: Suggestion, i: number, p: Taste, rating: Rating) {
  const r = entry.recipe
  const outfit = option(r, 'outfit').name
  const scene = option(r, 'scene').name
  const features: Extend[] = (['outfit', 'pose', 'scene', 'face', 'hair'] as const).filter((k) =>
    k === 'pose' ? poseTitle(s.recipe) !== poseTitle(r) : option(s.recipe, k).name !== option(r, k).name,
  )
  const ref = (features.length ? features.slice(0, 2) : (['outfit', 'pose'] as const))
    .map((k) => {
      const v = visualFor(r, k, s.pack)
      return v ? `<span>${packThumb(v)}</span>` : ''
    })
    .join('')
  return `<article class="look-suggestion">
  ${btn(
    'recommend/inspect/' + i,
    `<span class="suggest-shot">${plate(r, 'diagram', 0, false, s.pack).markup}</span>
  <span class="suggest-strip" aria-hidden="true"><span class="suggest-id">0${i + 1}</span>
  <span class="suggest-art">${ref}</span>
  <span class="suggest-open">${icon('expand', 15)}</span></span>`,
    '',
    'suggest-view',
    `aria-label="查看第 ${i + 1} 套构图，${esc([outfit, poseTitle(r), scene].join('，'))}"`,
  )}
  <span class="suggest-caption"><strong>${esc(entry.title || outfit)}</strong><small>${esc([poseTitle(r), scene].join(' · '))}</small></span>
  <ul>${entry.reasons
    .slice(0, 3)
    .map((text) => `<li>${esc(text)}</li>`)
    .join('')}</ul>
  <div class="suggest-actions">${votes(p, rating, i)}${btn('recommend/use/' + i, '采用', 'check', 'dark minor', `aria-label="采用第 ${i + 1} 套"`)}</div></article>`
}
function status(taste: Taste, s: Workspace, helped: boolean, temporary: boolean, confirm: boolean) {
  const favorites = s.favorites.size
  const hints = taste.enabled && s.pack ? preferenceHints(s.pack, taste.preferences, s.favorites) : []
  const { likes, dislikes } = preferenceCount(taste.preferences)
  const light = !taste.enabled ? '已暂停个性化' : helped ? '已参考偏好' : '先按穿搭与场景推荐'
  return `<div class="taste-panel"><div class="taste-label">
    ${btn(
      'recommend/toggle',
      `<span aria-hidden="true"></span>个性化`,
      '',
      'taste-toggle',
      `role="switch" aria-label="个性化推荐" aria-checked="${taste.enabled}"`,
    )}
    <span>${likes} 喜欢 · ${dislikes} 少推荐 · ${favorites} 收藏</span>
    ${likes + dislikes ? btn('recommend/clear', '清除反馈', '', 'link tiny') : ''}
  </div>
  ${hints.length ? `<div class="taste-hints" aria-label="近期偏好">${hints.map((h) => `<span>${esc(h)}</span>`).join('')}</div>` : ''}
  ${
    confirm
      ? `<div class="clear-taste" role="alert"><span>将删除所有搭配反馈，保留收藏和已存方案。</span>
    ${btn('recommend/cancel', '取消', '', 'plain minor') + btn('recommend/reset', '确认清除', '', 'dark minor')}</div>`
      : `<p>${light}。${taste.enabled ? '根据收藏和反馈调整下一批，只保存在' + (temporary ? '本页，关闭后会消失。' : '本机浏览器。') : '历史反馈会保留，暂停时不用于排序，也不记录新反馈。'}</p>`
  }
  </div>`
}
function details(s: Workspace, item: Suggestion, i: number, voting: string) {
  const r = item.recipe
  const rows = prompt(r, s.lang).blocks
  return body(
    '第 ' + (i + 1) + ' 套 · ' + item.title,
    `<div class="style-detail-scroll">
    <div class="style-detail-art">${plate(r, 'board', 0, false, s.pack).markup}</div>
    <div class="style-detail-text">
      ${btn('recommend/peek/' + i, '预览这套的 3D 动作', 'box', 'plain minor coordinate-entry', 'aria-haspopup="dialog"')}
      <div class="style-advice">${icon('wand-sparkles', 17)}<span>${esc(item.reasons.join(' · '))}</span></div>
      ${rows.map((block) => `<p><b>${esc(block.name)}</b>${esc(block.text)}</p>`).join('')}
      <small>${esc(fields.frame[effectiveFrame(r)].name)} · ${esc(fields.angle[r.parts.angle].name)} · ${esc(selected(r, 'light')?.name ?? fields.light[r.parts.light].name)}</small>
      ${voting}
    </div></div>
    <div class="dialog-foot">${btn('recommend/back', '返回', 'arrow-left', 'plain') + btn('recommend/copy/' + i, '复制提示词', 'copy', 'plain') + btn('recommend/use/' + i, '采用搭配', 'check', 'primary flex1')}</div>`,
    'style-detail',
  )
}

/** Keep candidate recipes pinned while people compare or rate them. Only an
 * explicit request for another set should move an option under their pointer. */
export function createRecommendations(host: Host) {
  const { modal } = host
  let s = host.studio
  let restoreScroll = 0
  let origin = '',
    anchorTitle = ''
  const anchor = (recipe: Recipe, kind: Group, back: string) => {
    origin = back
    anchorTitle = kind === 'pose' ? poseTitle(recipe) : option(recipe, kind).name
    s = { ...host.studio, recipe }
    retained = new Set(['face', kind])
    refresh()
  }
  const previews = new WeakMap<Recipe, HTMLCanvasElement>()
  const taste = createTaste()
  let retained = new Set<Group>(['face'])
  let confirm = false
  let showing = -1
  let history = new Set<string>()
  let result: ReturnType<typeof recommend> = { items: [], notice: '', personalized: false }
  const isOpen = () => !!modal.querySelector('.stylist,.style-detail')
  const draw = (restore = true) => {
    const state = taste.current()
    s.favorites = host.studio.favorites
    const previous = restore ? document.activeElement?.getAttribute('data-do') : null
    const top = restore ? modal.querySelector('.stylist-scroll,.style-detail-scroll')?.scrollTop : 0
    const openItem = result.items[showing]
    if (openItem) {
      host.show(details(s, openItem, showing, votes(state, taste.rating(openItem.recipe), showing)))
    } else {
      const message = result.notice || (s.locks.size ? '同时保留创作台锁定的选项。' : '')
      host.show(
        body(
          '智能搭配',
          `<div class="stylist-scroll" tabindex="-1">
      ${origin ? `<div class="anchor-card">${btn(origin, '返回图卡', 'arrow-left', 'link small')}<span>${esc(anchorTitle)}</span></div>` : ''}
      <div class="stylist-head">${pinBar(s, retained)}
      ${btn('recommend/more', '换一批', 'refresh-ccw', 'plain minor')}</div>
      <div class="stylist-current"><span>${s === host.studio ? '当前' : '起点'} · ${esc(option(s.recipe, 'outfit').name)} / ${esc(poseTitle(s.recipe))} / ${esc(option(s.recipe, 'scene').name)}</span>
      ${votes(state, taste.rating(s.recipe), -1)}${btn('recommend/preferences', state.enabled ? '偏好' : '已暂停', '', 'link tiny see-taste', 'aria-label="管理个性化偏好"')}</div>
      ${message ? `<div class="stylist-note" role="status">${esc(message)}</div>` : ''}
      ${
        result.items.length
          ? `<div class="suggestion-grid">
      ${result.items.map((item, i) => styleCard(s, item, i, state, taste.rating(item.recipe))).join('')}
      </div>`
          : `<div class="no-results">${icon('list-filter', 32)}<h3>没有可替换的组合</h3><p>先松开一些保留项，或回创作台检查锁定的选项。</p>
      ${btn('recommend/unpin', '放开临时保留项', 'lock-keyhole-open', 'plain minor')}${btn('close', '返回创作台', 'arrow-left', 'link minor')}</div>`
      }
      ${status(state, s, result.personalized, taste.temporary, confirm)}
      </div>`,
          'stylist',
        ),
      )
    }
    if (openItem) enrichTiles(modal, '.style-detail-art', [openItem.recipe], s.pack)
    else
      enrichTiles(
        modal,
        '.suggest-shot',
        result.items.map((item) => item.recipe),
        s.pack,
        previews,
      )
    const area = modal.querySelector('.stylist-scroll,.style-detail-scroll')
    if (area && top) area.scrollTop = top
    if (previous)
      modal
        .querySelector<HTMLButtonElement>('button[data-do="' + CSS.escape(previous) + '"]')
        ?.focus({ preventScroll: true })
  }
  const refresh = (more = false) => {
    if (!s.pack) return
    showing = -1
    confirm = false
    if (!more) history.clear()
    else for (const entry of result.items) history.add(entry.key)
    const state = taste.current()
    s.favorites = host.studio.favorites
    const opts = {
      ...locksFor(s, retained),
      seed: randomSeed(),
      ...(state.enabled ? { favorites: s.favorites, preferences: state.preferences } : {}),
    }
    result = recommend(s.recipe, s.pack, { ...opts, exclude: history })
    if (!result.items.length && history.size) {
      history.clear()
      result = recommend(s.recipe, s.pack, opts)
      if (result.items.length) result.notice = '符合条件的搭配已经看完，再看看这一组。'
    }
    draw(false)
  }
  let changing = false
  const act = async (cmd: string, arg?: string) => {
    if (cmd === 'open') {
      s = host.studio
      origin = ''
      retained = new Set(['face'])
      refresh()
      return
    }
    if (!isOpen() || changing) return
    const index = Number(arg)
    const item = result.items[index]
    const r = index === -1 ? s.recipe : item?.recipe
    switch (cmd) {
      case 'preferences':
        modal.querySelector<HTMLButtonElement>('.taste-toggle')?.focus()
        modal.querySelector('.taste-panel')?.scrollIntoView({ block: 'nearest' })
        return
      case 'more':
        return refresh(true)
      case 'unpin':
        retained.clear()
        return refresh()
      case 'pin': {
        const k = arg as Group
        if (!groups.includes(k) || hasLock(s, k)) return
        if (retained.has(k)) retained.delete(k)
        else retained.add(k)
        return refresh()
      }
      case 'use':
        if (item) host.use(structuredClone(item.recipe))
        return
      case 'inspect':
        if (!item) return
        restoreScroll = modal.querySelector('.stylist-scroll')?.scrollTop ?? 0
        showing = index
        confirm = false
        return draw(false)
      case 'back': {
        const restoreIndex = showing
        showing = -1
        draw(false)
        modal.querySelector('.stylist-scroll')!.scrollTop = restoreScroll
        modal
          .querySelector<HTMLButtonElement>('button[data-do="recommend/inspect/' + restoreIndex + '"]')
          ?.focus({ preventScroll: true })
        return
      }
      case 'peek':
        if (item) host.peekPose(item.recipe)
        return
      case 'copy':
        if (item) await host.copy(prompt(item.recipe, s.lang).positive)
        return
      case 'clear':
      case 'cancel':
        confirm = cmd === 'clear'
        draw()
        if (confirm) modal.querySelector<HTMLButtonElement>('[data-do="recommend/cancel"]')?.focus()
        return
      case 'toggle':
      case 'reset':
      case 'like':
      case 'less': {
        const panel = modal.firstElementChild
        changing = true
        let note = ''
        try {
          if (cmd === 'toggle') await taste.toggle(!taste.current().enabled)
          else if (cmd === 'reset') {
            if (!confirm) return
            await taste.clear()
            note = '已清除搭配反馈，收藏不变。'
          } else {
            if (!r || !taste.current().enabled) return
            const v = cmd === 'like' ? 1 : -1
            const vote = taste.rating(r) === v ? 0 : v
            await taste.rate(r, vote)
            note =
              vote === 0
                ? '已撤销反馈'
                : vote === 1
                  ? '已标为喜欢，下一批会优先参考。'
                  : '已记下，下一批会减少相似搭配。'
          }
          if (panel !== modal.firstElementChild) return
          confirm = false
          if (cmd === 'toggle' || cmd === 'reset') {
            refresh()
            modal.querySelector<HTMLButtonElement>('.taste-toggle')?.focus({ preventScroll: true })
            modal.querySelector('.taste-panel')?.scrollIntoView({ block: 'nearest' })
          } else draw()
          if (taste.temporary) note = '浏览器未允许写入，这次调整只在本页有效。'
          if (note) host.notice(note)
        } finally {
          changing = false
        }
        return
      }
    }
  }
  return {
    act,
    anchor,
    storage: (key: string | null) => {
      if (isOpen() && (!key || key === taste.key || key === 'framecue.favorites.1')) draw()
    },
  }
}
