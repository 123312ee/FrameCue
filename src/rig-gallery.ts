import type { Recipe } from './engine.ts'
import { svgIcon as icon, safe } from './assets.ts'
import { poseScene } from './pose3d-scene.ts'
import { camera, projectMesh, raster, finish } from './pose3d-render.ts'
import { poseRig, add, type Arm, type Rig } from './pose3d-rig.ts'
import { hand } from './pose3d-figure.ts'
import { Sculpt, type Mesh } from './pose3d-mesh.ts'
import { toneSkin } from './rig-styling.ts'
import { type RigPart } from './rig-edits.ts'
import { selectedHand } from './rig-hand-presets.ts'
import {
  applyHandPreset,
  applyRigPreset,
  handPresets,
  rigPresets,
  type HandPreset,
  type RigPreset,
} from './rig-presets.ts'

type Shelf = 'body' | 'hand'
type Side = 'leftArm' | 'rightArm'
type Session = { filter: string; query: string; page: number }
type Options = {
  el: HTMLElement
  signal: AbortSignal
  current: () => Recipe
  part: () => RigPart
  mode: (shelf?: Shelf, side?: Side) => void
  change: (recipe: Recipe) => void
}
const groups = { body: rigPresets, hand: handPresets }
const perPage = 9
export const galleryPanel = `<div class="rig-browser-tabs" role="group" aria-label="调整或浏览姿势">
 <button type="button" data-gallery="manual" aria-pressed="true">${icon('pencil-line', 15)}微调</button>
 <button type="button" data-gallery="body" aria-pressed="false">姿势库 <small>${rigPresets.length}</small></button>
 <button type="button" data-gallery="hand" aria-pressed="false">手势库 <small>${handPresets.length}</small></button>
</div>
<section class="rig-gallery" hidden aria-label="可编辑动作预设">
 <div class="rig-search">
 <select aria-label="动作分组"></select>
 <input type="search" maxlength="80" aria-label="搜索预设" autocomplete="off">
 </div>
 <div class="rig-bank" role="group" aria-label="应用到哪只手" hidden>
 <button type="button" data-side="rightArm" aria-pressed="false">人物右手</button>
 <button type="button" data-side="leftArm" aria-pressed="false">人物左手</button>
 </div>
 <div class="rig-pager">
 <span role="status"></span>
 <button data-browse="shuffle" type="button" title="从当前结果中随机选一个">${icon('dices', 15)}试一个</button>
 <button data-browse="prev" type="button" aria-label="上一页">${icon('chevron-left', 16)}</button>
 <button data-browse="next" type="button" aria-label="下一页">${icon('chevron-right', 16)}</button>
 </div>
 <div class="rig-cards"></div>
 <p class="rig-gallery-note"></p>
</section>`

export function handModel(r: Recipe, side: Side, preset: HandPreset) {
  const rig = poseRig(r),
    model = new Sculpt()
  const palm = rig.root
  const sign = side === 'rightArm' ? -1 : 1
  const arm: Arm = {
    ...rig.arms[sign === 1 ? 1 : 0],
    adjusted: preset.dials,
    palm,
    wrist: add(palm, [0, -4.2, 0]),
    forward: [0, 1, 0],
    inside: [0, 0, 1],
  }
  hand(model, arm)
  const mesh = model.finish()
  toneSkin(mesh, r)
  return { mesh, rig }
}
function drawTile(canvas: HTMLCanvasElement, { rig, mesh }: { rig: Rig; mesh: Mesh }, azimuth: number) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const w = canvas.width,
    h = canvas.height
  const projection = projectMesh(mesh, rig, camera(azimuth, 5), w, h)
  const image = ctx.createImageData(w, h)
  const depth = new Float32Array(w * h)
  raster(mesh, projection, w, h, image.data, depth, rig.head)
  finish(projection, w, h, image.data, depth)
  ctx.putImageData(image, 0, 0)
}
export function mountGallery({ el, signal, current, part, mode, change }: Options) {
  const opts = { signal }
  const pane = el.querySelector<HTMLElement>('.rig-gallery')!
  const tools = el.closest<HTMLElement>('.pose-tools')!
  const selector = pane.querySelector('select')!
  const search = pane.querySelector('input')!
  const sides = pane.querySelector<HTMLElement>('.rig-bank')!
  const pager = pane.querySelector<HTMLElement>('.rig-pager')!
  const prev = pager.querySelector<HTMLButtonElement>('[data-browse=prev]')!
  const next = pager.querySelector<HTMLButtonElement>('[data-browse=next]')!
  const random = pager.querySelector<HTMLButtonElement>('[data-browse=shuffle]')!
  const cards = pane.querySelector<HTMLElement>('.rig-cards')!
  const note = pane.querySelector<HTMLElement>('.rig-gallery-note')!
  const state: Record<Shelf, Session> = {
    body: { query: '', filter: '', page: 0 },
    hand: { query: '', filter: '', page: 0 },
  }
  let shelf: Shelf | undefined,
    side: Side = 'leftArm',
    frame = 0
  let results: (RigPreset | HandPreset)[] = []
  function cancel() {
    if (frame) cancelAnimationFrame(frame)
    frame = 0
  }
  signal.addEventListener('abort', cancel, { once: true })
  function selectedId() {
    const recipe = current()
    if (shelf === 'body')
      return recipe.rig && recipe.custom.pose?.code.startsWith('FC2-')
        ? recipe.custom.pose.code.slice(4)
        : undefined
    return selectedHand(recipe.rig?.[side] || {})?.id
  }
  function refresh() {
    if (!shelf) return
    const target = part()
    if (shelf === 'hand' && (target === 'leftArm' || target === 'rightArm') && target !== side) {
      side = target
      return render()
    }
    const selected = selectedId()
    for (const b of cards.querySelectorAll<HTMLButtonElement>('[data-preset]')) {
      b.setAttribute('aria-pressed', String(b.dataset.preset === selected))
    }
    for (const b of sides.querySelectorAll<HTMLButtonElement>('[data-side]')) {
      b.setAttribute('aria-pressed', String(b.dataset.side === side))
    }
  }
  function render() {
    cancel()
    if (!shelf) return
    const s = state[shelf]
    const query = s.query.trim().toLowerCase()
    results = groups[shelf].filter(
      (p) =>
        (!s.filter || p.group === s.filter) &&
        (!query ||
          (p.name + ' ' + p.group + ' ' + p.id + ('en' in p ? ' ' + p.en : ''))
            .toLowerCase()
            .includes(query)),
    )
    const count = results.length,
      pages = Math.max(1, Math.ceil(count / perPage))
    s.page = Math.max(0, Math.min(pages - 1, s.page))
    const start = s.page * perPage
    const rows = results.slice(start, start + perPage)
    pager.querySelector('span')!.textContent = `${count} 项 · ${s.page + 1} / ${pages} 页`
    prev.disabled = s.page === 0
    next.disabled = s.page === pages - 1
    random.disabled = !count
    cards.innerHTML =
      rows
        .map(
          (p) =>
            `<button type="button" data-preset="${p.id}" aria-pressed="false" title="${safe(p.group + ' · ' + p.name)}"><canvas width="168" height="176" aria-hidden="true"></canvas><span>${safe(p.name)}</span></button>`,
        )
        .join('') ||
      '<div class="rig-empty">没有找到相关姿势。<button type="button" data-browse="clear">查看全部</button></div>'
    note.textContent =
      shelf === 'body'
        ? '点图试穿当前搭配。将替换全身动作和道具，衣着与场景不变。选「微调」继续编辑。'
        : '按人物自己的左右手调整。小图从掌心一侧展示指形，套用后保留当前腕部角度，可用特写查看。'
    refresh()
    // At most one thumbnail per frame. Cancel on search, tab change,
    // close or paging. Pose previews use the current character and outfit.
    const targets = Array.from(cards.querySelectorAll('canvas'))
    const recipe = current()
    let index = 0
    const paint = () => {
      frame = 0
      if (signal.aborted || !shelf || index >= targets.length || !pane.offsetWidth) return
      const tile = targets[index],
        p = rows[index++]
      try {
        if ('rig' in p) {
          const actor = poseScene(applyRigPreset(recipe, p, false), true)
          drawTile(tile, actor, actor.rig.mode === 'mat' ? 10 : 0)
        } else drawTile(tile, handModel(recipe, side, p), side === 'leftArm' ? -18 : 18)
      } catch {
        tile.hidden = true
      }
      if (index < targets.length) frame = requestAnimationFrame(paint)
    }
    if (targets.length) frame = requestAnimationFrame(paint)
  }
  function show(name?: Shelf) {
    if (name === 'hand' && shelf !== 'hand')
      side = part() === 'rightArm' || part() === 'rightLeg' ? 'rightArm' : 'leftArm'
    shelf = name
    pane.hidden = !name
    el.classList.toggle('rig-browsing', !!name)
    for (const b of el.querySelectorAll('[data-gallery]'))
      b.setAttribute('aria-pressed', String(b.getAttribute('data-gallery') === (name || 'manual')))
    sides.hidden = name !== 'hand'
    if (name) {
      const choices = new Set(groups[name].map((p) => p.group))
      selector.innerHTML =
        '<option value="">全部分类</option>' +
        Array.from(choices, (x) => `<option value="${safe(x)}">${safe(x)}</option>`).join('')
      search.placeholder = name === 'body' ? '搜索，如 挥手' : '搜索，如 轻捏'
      search.value = state[name].query
      selector.value = state[name].filter
    }
    tools.scrollTop = 0
    render()
    mode(name, name === 'hand' ? side : undefined)
  }
  function pick(p?: HandPreset | RigPreset) {
    if (!p) return
    change('rig' in p ? applyRigPreset(current(), p) : applyHandPreset(current(), side, p))
    refresh()
  }
  function filter() {
    if (!shelf) return
    state[shelf] = { query: search.value, filter: selector.value, page: 0 }
    render()
  }
  search.addEventListener('input', filter, opts)
  selector.addEventListener('change', filter, opts)
  el.addEventListener(
    'click',
    (e) => {
      const b = (e.target as Element).closest<HTMLButtonElement>('button')
      if (!b || b.disabled) return
      const { gallery, side: chosen, browse, preset } = b.dataset
      if (gallery) return show(gallery === 'manual' ? undefined : (gallery as Shelf))
      if (!shelf) return
      if (chosen && shelf === 'hand') {
        side = chosen as Side
        mode(shelf, side)
        return render()
      }
      if (preset) return pick(results.find((x) => x.id === preset))
      if (!browse) return
      const s = state[shelf]
      if (browse === 'clear') {
        search.value = selector.value = ''
        return filter()
      }
      if (browse === 'prev') s.page--
      if (browse === 'next') s.page++
      if (browse === 'shuffle') {
        const pool = results.filter((x) => x.id !== selectedId())
        const selected = (pool.length ? pool : results)[Math.floor(Math.random() * (pool.length || 1))]
        s.page = Math.floor(results.indexOf(selected) / perPage)
        pick(selected)
      }
      render()
    },
    opts,
  )
  return {
    refresh,
    show,
    cancel,
    render,
    get active() {
      return shelf
    },
  }
}
