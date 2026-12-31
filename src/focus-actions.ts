import { shelfRows, type Context } from './shelf.ts'
import { currentCloset, type ClosetSlot } from './closet.ts'
import { slotNames } from './closet-catalog.ts'
import { hasLockedAnkle } from './rig-edits.ts'
import { btn, toast } from './ui.ts'
import type { Studio } from './workspace.ts'

// The same matches, favorites and layering rules as the open grid, without
// changing which page the user will return to after leaving the large view.
export function stepSelection(
  ctx: Context,
  kind: 'piece' | 'rig',
  direction: 1 | -1,
  previous?: string,
) {
  const { r, night, pack, hearts, locks } = ctx
  const zone = kind === 'piece' ? 'outfit' : 'pose'
  if (locks.has(zone)) throw Error(kind === 'piece' ? '请先解锁穿搭' : '请先解锁动作')
  const active = ctx.s.zone === zone && ctx.s.sub[zone] === kind
  const s = {
    ...ctx.s,
    zone: zone as 'outfit' | 'pose',
    sub: { ...ctx.s.sub, [zone]: kind },
    group: active ? ctx.s.group : '',
    favorites: active && ctx.s.favorites,
    search: active ? ctx.s.search : '',
    layer: true,
  }
  if (kind === 'rig' && s.target === 'all' && hasLockedAnkle(r))
    throw Error('请先解锁脚踝，或选定局部动作')
  let rows = shelfRows({ s, r, pack, hearts, locks, night }).found
  if (kind === 'piece') {
    const closet = currentCloset(r)
    const slots: ClosetSlot[] = [
      'dress',
      'top',
      'outer',
      'bottom',
      'shoes',
      'socks',
      'accessory',
      'hat',
      'belt',
      'earrings',
      'bag',
    ]
    const candidates = slots.filter((k) => rows.some((item) => item.group === slotNames[k]))
    const chosen =
      candidates.find((k) => closet.pieces[k] && !closet.locks.includes(k)) ??
      candidates.find((k) => !closet.locks.includes(k))
    if (candidates.length && !chosen) throw Error('该类单品已锁定，请在已穿中解锁')
    if (chosen) rows = rows.filter((item) => item.group === slotNames[chosen])
  }
  if (!rows.length) throw Error('没有匹配选项，请先调整筛选条件')
  let at = rows.findIndex((x) => x.active)
  if (at < 0 && previous && kind === 'rig' && s.target !== 'all')
    at = rows.findIndex((x) => x.id === previous)
  if (at === 0 && rows.length === 1) throw Error('当前筛选里只有这一项')
  const next =
    rows[
      at === -1 ? (direction === 1 ? 0 : rows.length - 1) : (at + direction + rows.length) % rows.length
    ]
  const recipe = next.take()
  return { recipe, id: next.id, name: next.name, group: next.group }
}

export function focusButtons(app: Studio, canCompare: boolean) {
  return (
    '<nav class="focus-actions" aria-label="放大预览编辑">' +
    btn('quick:-1', '上一件', 'ChevronLeft') +
    btn('quick:1', '下一件', 'ChevronRight') +
    btn('quickPose', '换动作', 'Move3D') +
    btn(
      'peek',
      '看原图',
      'Image',
      '',
      true,
      canCompare ? 'aria-pressed="false"' : 'disabled aria-description="当前没有原参考"',
    ) +
    btn('undo', '撤销', 'Undo2', '', true, app.past.length ? '' : 'disabled') +
    '</nav>'
  )
}

type Original = { draw: () => Promise<HTMLCanvasElement | undefined>; title: string }
export function makeCompare(paper: HTMLElement, original: () => Original | undefined) {
  let counter = 0,
    visible = false,
    button: HTMLButtonElement | undefined
  let hold: number | undefined,
    owner: number | undefined,
    long = false
  function hide() {
    ++counter
    window.clearTimeout(hold)
    owner = undefined
    visible = false
    button?.setAttribute('aria-pressed', 'false')
    paper.querySelector('#peek-view')?.remove()
  }
  async function show() {
    const ref = original()
    if (!ref) return
    const token = ++counter
    visible = true
    button?.setAttribute('aria-pressed', 'true')
    try {
      const canvas = await ref.draw()
      if (!canvas || token !== counter || !visible) return
      const layer = document.createElement('div')
      layer.id = 'peek-view'
      const label = document.createElement('small')
      label.textContent = ref.title
      layer.append(canvas, label)
      paper.append(layer)
    } catch (e) {
      if (token === counter) {
        hide()
        toast(e)
      }
    }
  }
  const toggle = () => (visible ? hide() : void show())
  function bind(node: HTMLButtonElement | null) {
    hide()
    button = node ?? undefined
    if (!node || node.disabled) return
    node.title = '按住查看原参考，松开返回。轻点或按回车可持续对比。'
    node.oncontextmenu = (e) => e.preventDefault()
    node.onpointerdown = (e) => {
      if (!e.isPrimary || e.button !== 0) return
      node.setPointerCapture(e.pointerId)
      owner = e.pointerId
      long = false
      window.clearTimeout(hold)
      hold = window.setTimeout(() => {
        if (owner !== e.pointerId) return
        long = true
        if (!visible) void show()
      }, 170)
    }
    node.onpointerup =
      node.onpointercancel =
      node.onlostpointercapture =
        (e) => {
          if (e.pointerId !== owner) return
          window.clearTimeout(hold)
          owner = undefined
          if (long || e.type !== 'pointerup') hide()
        }
    node.onclick = (e) => {
      e.stopPropagation()
      if (!long || e.detail === 0) toggle()
      long = false
    }
  }
  window.addEventListener('blur', hide)
  document.addEventListener('visibilitychange', hide)
  return {
    bind,
    hide,
    toggle,
    get visible() {
      return visible
    },
  }
}
