import thumbnails from '../art/shoot-previews.json' with { type: 'json' }
import { safe } from './assets.ts'
import { copy, dialog, icon, panel, toast } from './ui.ts'
import { currentPlan, plans, planLens, planNotes, type Plan } from './plan-card.ts'
import { matchPlans, planShot, planTitle } from './shoot-plans.ts'
import { compose, paint, type Frame, type Shot } from './stage.ts'
import type { Portion } from './templates.ts'
import type { Studio } from './workspace.ts'
import { zones } from './mixes.ts'

const lenses = ['机位 A', '机位 B']
const tabs = { model: '3D 构图', bones: '骨架', depth: '深度' }
const portions = { all: '整套', pose: '动作', outfit: '穿搭', scene: '场景' }
const categories = ['', ...new Set(plans.map((c) => c.theme))]
const order = (id: number) => String(id).padStart(2, '0')
const cover = (id: number, lens: number) => 'data:image/webp;base64,' + thumbnails[2 * (id - 1) + lens]
const chooser = (
  key: string,
  items: Record<string, string>,
  active: string,
  disabled: (id: string) => boolean = () => false,
) =>
  Object.entries(items)
    .map(
      ([i, title]) =>
        '<button type="button" data-' +
        key +
        '="' +
        i +
        '" aria-pressed="' +
        (i === active) +
        '"' +
        (disabled(i) ? ' disabled' : '') +
        '>' +
        title +
        '</button>',
    )
    .join('')
export function planAnchor(hash: string) {
  if (hash === '#plans') return ''
  const tag = hash.match(/^#plan=(0[1-9]|1[0-7])([AB])?$/)
  return tag ? tag[1] + (tag[2] || 'A') : undefined
}
export function openPlans(app: Studio, apply: (shot: Shot, portion: Portion) => void, target = '') {
  const active = currentPlan(app.r)
  let selected = plans[Number(target.slice(0, 2)) - 1] ?? active ?? plans[0]
  let lens: 0 | 1 = (
    target ? target.endsWith('B') : active?.cameras[1].yaw === app.work.orbit?.view.yaw && !!active
  )
    ? 1
    : 0
  let mode: keyof typeof tabs = 'model',
    part: Portion = 'all',
    theme = ''
  const modal = dialog()
  let renderId = 0,
    frame: Frame | undefined
  const locked = [...app.locks].map((k) => zones[k]).join('、')
  const frozen = () => part === 'outfit' || part === 'scene' || app.locks.has('pose')
  const disabled = (key: string) =>
    key === 'all' ? app.locks.size === 4 : app.locks.has(key as keyof typeof zones)
  panel(
    '拍摄方案',
    '<div class="sp-search"><label>' +
      icon('Search', 15) +
      '<input type="search" aria-label="搜索拍摄方案" placeholder="搜动作、服装、道具" maxlength="100"></label><div class="sp-tags"></div><small>原创摆姿 · 3D 预演</small></div>' +
      '<div class="sp-body"><nav class="sp-list" aria-label="拍摄动作"></nav>' +
      '<div class="sp-stage"><div class="segment sp-modes"></div><div class="sp-paper"></div><div class="sp-angles" aria-label="选择机位"></div></div>' +
      '<article class="sp-detail"><div class="sp-info"></div>' +
      '<div class="sp-use"><div class="segment sp-parts" aria-label="套用范围"></div>' +
      '<div class="sp-buttons"><button type="button" class="quiet" data-sp="copy">' +
      icon('Copy', 16) +
      '复制提示词</button><button class="primary" type="button" data-sp="apply"></button></div></div>' +
      '</article></div><p class="sp-zero" role="status" hidden></p>',
    '',
    'shoot-plans',
  )
  const root = modal.querySelector('section')!
  const $ = <T extends HTMLElement = HTMLElement>(css: string) => root.querySelector<T>(css)!
  const list = $('.sp-list'),
    paper = $('.sp-paper'),
    info = $('.sp-info'),
    zero = $('.sp-zero'),
    query = $<HTMLInputElement>('input')
  const accept = $<HTMLButtonElement>('[data-sp="apply"]'),
    copyBtn = $<HTMLButtonElement>('[data-sp="copy"]')
  const current = () => modal.open && root.isConnected
  const parts = $('.sp-parts')
  function showButtons() {
    $('.sp-modes').innerHTML = chooser('sp-view', tabs, mode)
    $('.sp-angles').innerHTML = frozen()
      ? '<small>沿用工作台当前机位</small>'
      : selected.cameras
          .map(
            (cam, i) =>
              '<button type="button" data-sp-cam="' +
              i +
              '" aria-pressed="' +
              (lens === i) +
              '">' +
              '<img alt="" src="' +
              cover(selected.id, i) +
              '"><span><b>' +
              lenses[i] +
              '</b><small>' +
              safe(cam.zh.split('，')[0]) +
              '</small></span></button>',
          )
          .join('')
    parts.innerHTML = chooser('sp-part', portions, part, disabled)
    accept.textContent = part === 'all' ? '套用方案' : '只用' + portions[part]
    accept.disabled = disabled(part)
  }
  function draw() {
    if (!frame) return
    const local = frame,
      seq = ++renderId,
      what = mode
    paper.ariaBusy = 'true'
    if (what === 'model' && part === 'all' && !locked && !app.r.closet?.locks.length) {
      const im = new Image()
      im.src = cover(selected.id, lens)
      im.alt = selected.name
      paper.replaceChildren(im)
    } else paper.replaceChildren()
    const live = () => current() && seq === renderId
    requestAnimationFrame(async () => {
      if (!live()) return
      try {
        const c = await paint(local, what, false, true)
        if (c && live()) {
          c.ariaLabel = selected.name + ' · ' + tabs[what]
          paper.replaceChildren(c)
        }
      } catch {
        if (live()) paper.textContent = '预演暂时不可用，可查看动作提示词或更换机位。'
      } finally {
        if (live()) paper.ariaBusy = 'false'
      }
    })
  }
  function select(p: Plan, reset = false) {
    selected = p
    if (reset) lens = 0
    for (const b of list.querySelectorAll<HTMLButtonElement>('button'))
      b.ariaPressed = String(b.dataset.spPick === String(p.id))
    showButtons()
    ++renderId
    frame = undefined
    const meta = planTitle(p)
    let detail =
      '<div class="sp-kicker">' +
      safe(p.theme) +
      '　/　' +
      order(p.id) +
      ' <span>· ' +
      plans.length +
      ' 套</span></div>' +
      '<h3>' +
      safe(p.name) +
      '</h3>'
    try {
      const work = disabled(part) ? app.work : planShot(p.id, lens, app.work, app.locks, part)
      frame = compose(work, app.pack, 840)
      const result = frame.text(app.lang)
      const display = frame.text('zh')
      const guide = frame.view && planLens(work.recipe, frame.view)
      const camera = guide?.zh ?? [display.look.angle, display.look.frame].join(' · ')
      if (!frozen()) detail += '<p class="sp-shot">' + icon('Camera', 16) + safe(camera) + '</p>'
      const shown = currentPlan(work.recipe)
      const notes = shown ? planNotes(work.recipe, shown, frame.view?.guide.rig) : []
      const action = display.blocks.find((b) => b.name === '动作')?.text
      detail += '<p class="sp-action">' + safe(action || p.zh) + '</p>'
      if (!frozen() || notes.length)
        detail +=
          '<div class="sp-check">' +
          icon('Aperture', 15) +
          '<span>' +
          safe(
            notes.length
              ? notes.join(' ')
              : guide
                ? p.check
                : '已结合当前搭配调整描述，请核对支点、衣摆和手指。',
          ) +
          '</span></div>'
      const useOutfit =
        (part === 'outfit' || part === 'all') && !app.locks.has('outfit') && !app.r.closet?.locks.length
      detail +=
        '<dl><dt>服装</dt><dd>' +
        safe(useOutfit ? meta.outfit : display.look.outfit) +
        '</dd><dt>场景</dt><dd>' +
        safe(
          work.recipe.custom.scene?.name ||
            display.blocks.find((b) => b.name === '环境')?.text ||
            '当前场景',
        ) +
        '</dd></dl>' +
        (locked ? '<p class="sp-lock">' + icon('Lock', 14) + '保留锁定的' + safe(locked) + '</p>' : '') +
        '<details><summary>查看完整提示词 · ' +
        { zh: '中文', en: '英文', sd: 'SD 标签' }[app.lang] +
        '</summary><p class="sp-full">' +
        safe(result.positive) +
        '</p></details>'
      copyBtn.disabled = false
      draw()
    } catch (err) {
      frame = undefined
      accept.disabled = copyBtn.disabled = true
      detail +=
        '<p role="alert">' +
        safe(err instanceof Error ? err.message : '该方案当前不可用，请检查工作台锁定项。') +
        '</p>'
      paper.replaceChildren()
    }
    info.innerHTML = detail
    info.scrollTop = 0
  }
  function render(first = false) {
    const visible = matchPlans(query.value).filter((p) => !theme || p.theme === theme)
    $('.sp-tags').innerHTML = categories
      .map(
        (v) =>
          '<button type="button" data-sp-theme="' +
          v +
          '" aria-pressed="' +
          (theme === v) +
          '">' +
          (v || '全部 ' + plans.length) +
          '</button>',
      )
      .join('')
    $('.sp-body').hidden = !visible.length
    zero.hidden = !!visible.length
    if (!visible.length) {
      zero.innerHTML =
        '没有找到相符的方案。<button type="button" class="plain" data-sp="reset">清除条件</button>'
      frame = undefined
      ++renderId
      return
    }
    list.innerHTML = visible
      .map(
        (p) =>
          '<button type="button" data-sp-pick="' +
          p.id +
          '"><img alt="" src="' +
          cover(p.id, 0) +
          '"><span><small>' +
          order(p.id) +
          '　' +
          safe(p.theme) +
          '</small><b>' +
          safe(p.name) +
          '</b><small>' +
          safe(p.focus) +
          '</small></span></button>',
      )
      .join('')
    if (!visible.includes(selected)) {
      selected = visible[0]
      lens = 0
    }
    select(selected)
    if (first || visible[0] !== selected)
      list.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    else list.scrollTop = list.scrollLeft = 0
  }
  query.oninput = () => render()
  root.onclick = (e) => {
    const el = (e.target as Element).closest('button')
    if (!el) return
    const { spPick, spCam, spPart, spView, spTheme, sp } = el.dataset
    if (spPick) select(plans[Number(spPick) - 1], true)
    else if (spTheme !== undefined || sp === 'reset') {
      theme = spTheme || ''
      if (sp === 'reset') query.value = ''
      render()
      if (sp === 'reset') query.focus()
      else $<HTMLButtonElement>('.sp-tags [aria-pressed=true]').focus({ preventScroll: true })
    } else if (spView) {
      mode = spView as keyof typeof tabs
      showButtons()
      draw()
      $<HTMLButtonElement>('.sp-modes [aria-pressed=true]').focus({ preventScroll: true })
    } else if (spPart || spCam !== undefined) {
      if (spPart) part = spPart as Portion
      else lens = Number(spCam) as 0 | 1
      select(selected)
      $<HTMLButtonElement>((spPart ? '.sp-parts' : '.sp-angles') + ' [aria-pressed=true]').focus({
        preventScroll: true,
      })
    } else if (sp === 'copy' && frame) void copy(frame.text(app.lang).positive)
    else if (sp === 'apply' && frame && !disabled(part)) {
      try {
        apply(frame.work, part)
        modal.close()
      } catch (err) {
        toast(err)
      }
    }
  }
  render(true)
}

// Old mixed outfits have no catalogue image. Render the actual saved camera,
// including any manual edits. Do the work one visible row per frame, so a
// long list can be searched without drawing the whole collection up front.
export function savedPlanArt(shot: Shot, i: number) {
  if (!currentPlan(shot.recipe)) return ''
  return '<span class="plan-record" data-plan-record="' + i + '">' + icon('Aperture', 16) + '</span>'
}
let stopRecords: (() => void) | undefined
export function showSavedPlans(app: Studio) {
  stopRecords?.()
  const modal = dialog()
  const cards = modal.querySelectorAll<HTMLElement>('[data-plan-record]')
  if (!cards.length) return
  const saved = app.saved
  const pending = new Set<HTMLElement>()
  let running = false,
    ended = false
  const observer = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      const node = target as HTMLElement
      if (isIntersecting) pending.add(node)
      else pending.delete(node)
    }
    if (!running && !ended && pending.size) void drawNext()
  })
  async function drawNext() {
    running = true
    while (!ended && pending.size) {
      await new Promise(requestAnimationFrame)
      const cell = pending.values().next().value
      if (ended || !cell) break
      pending.delete(cell)
      if (!cell.isConnected || !modal.open) {
        close()
        break
      }
      observer.unobserve(cell)
      try {
        const s = saved[Number(cell.dataset.planRecord)]
        const f = compose(s, app.pack, 192)
        const canvas = await paint(f, 'model', false, true)
        if (!ended && canvas && cell.isConnected) cell.replaceChildren(canvas)
      } catch {
        cell.title = '无法预览此机位，请打开方案检查镜头'
      }
    }
    running = false
  }
  function close() {
    observer.disconnect()
    pending.clear()
    ended = true
    modal.removeEventListener('close', close)
    if (stopRecords === close) stopRecords = undefined
  }
  stopRecords = close
  modal.addEventListener('close', close, { once: true })
  cards.forEach((card) => observer.observe(card))
}
