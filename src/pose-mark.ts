import type { Corrections, PoseDifference, TargetPoint } from './pose-difference.ts'

type Position = { x: number; y: number }
type Options = {
  targets: TargetPoint[]
  initial: Corrections
  active?: number
  show: (marks: Corrections, id: number) => PoseDifference
  done: (result?: Corrections) => void
}

/** A temporary layer over the selected photo. An absent key leaves detection
 * untouched. A null value deliberately excludes an occluded joint. */
export function editPoints(root: HTMLElement, o: Options) {
  const changes = new Map(o.initial)
  let id = o.active && o.targets.some((t) => t.id === o.active) ? o.active : o.targets[0].id
  root.innerHTML = `<div class="mark-head"><strong>手动标点</strong><small role="status"></small></div>
    <p class="mark-hint">先选关节，再点右图的对应位置。左右以人物自身为准。看不清可跳过。</p>
    <div class="mark-points" role="group" aria-label="选择要调整的关节">${o.targets.map((p) => `<button type="button" data-mark="${p.id}">${p.name}<small></small></button>`).join('')}</div>
    <section class="mark-current">
      <strong></strong>
      <div><label>距左边 %<input type="number" inputmode="decimal" min="0" max="100" step="any" data-coordinate="x"></label>
      <label>距上边 %<input type="number" inputmode="decimal" min="0" max="100" step="any" data-coordinate="y"></label>
      <button type="button" class="plain minor" data-mark-action="place">定位</button></div>
      <div class="mark-actions">
        <button type="button" class="link" data-mark-action="skip">跳过此点</button>
        <button type="button" class="link" data-mark-action="reset">还原此点</button>
      </div>
    </section>
    <p class="mark-note" role="status"></p>
    <p class="align-limit">标记仅用于本次校对。关闭校对页后清除，不改原图和出图包。</p>
    <div class="mark-finish"><button type="button" class="plain" data-mark-action="cancel">取消</button>
      <button type="button" class="primary" data-mark-action="finish">完成标记</button></div>`
  const item = <T extends HTMLElement = HTMLElement>(q: string) => root.querySelector<T>(q)!
  const x = item<HTMLInputElement>('[data-coordinate=x]')
  const y = item<HTMLInputElement>('[data-coordinate=y]')
  const note = item('.mark-note')
  const status = item('.mark-head small')
  let dirty = false
  const render = () => {
    dirty = false
    const report = o.show(changes, id)
    const index = new Map(report.points.map((p) => [p.id, p]))
    const count = report.points.filter((p) => changes.has(p.id)).length
    status.textContent = `可用 ${index.size} / ${report.available}   ·   手动 ${count}`
    for (const button of root.querySelectorAll<HTMLButtonElement>('[data-mark]')) {
      const n = Number(button.dataset.mark)
      button.setAttribute('aria-pressed', String(n === id))
      button.querySelector('small')!.textContent = changes.has(n)
        ? changes.get(n)
          ? '手动'
          : '跳过'
        : index.has(n)
          ? '自动'
          : '待标'
    }
    item('.mark-current strong').textContent =
      o.targets.find((p) => p.id === id)!.name + '在成图中的位置'
    const p = index.get(id)
    x.value = p ? (p.x * 100).toFixed(1) : ''
    y.value = p ? (p.y * 100).toFixed(1) : ''
    item<HTMLButtonElement>('[data-mark-action=reset]').disabled = !changes.has(id)
    note.textContent =
      report.median === null
        ? '至少需要 4 个共同可见的关节。'
        : '当前偏移中位数 ' + (report.median * 100).toFixed(1) + '%'
  }
  const choose = (n: number) => {
    if (dirty && !locate()) return
    id = n
    render()
  }
  const place = (point?: Position | null) => {
    if (point === undefined) changes.delete(id)
    else changes.set(id, point)
    render()
  }
  const locate = () => {
    if (!x.value || !y.value || !x.validity.valid || !y.validity.valid) {
      note.textContent = '请在两栏中分别输入 0 至 100 的百分数。'
      const incomplete = !x.value || !x.validity.valid ? x : y
      incomplete.focus()
      return false
    }
    place({ x: x.valueAsNumber / 100, y: y.valueAsNumber / 100 })
    return true
  }
  const listen = new AbortController()
  for (const field of [x, y])
    field.addEventListener(
      'input',
      () => {
        dirty = true
      },
      { signal: listen.signal },
    )
  const finish = (result?: Corrections) => {
    listen.abort()
    o.done(result)
  }
  root.addEventListener(
    'click',
    (e) => {
      const b = (e.target as Element).closest('button')
      if (!b || b.disabled) return
      if (b.dataset.mark) choose(Number(b.dataset.mark))
      switch (b.dataset.markAction) {
        case 'skip':
          place(null)
          break
        case 'reset':
          place()
          break
        case 'place':
          locate()
          break
        case 'cancel':
          finish()
          break
        case 'finish':
          if (!dirty || locate()) finish(changes)
          break
      }
    },
    { signal: listen.signal },
  )
  root.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Enter' && (e.target === x || e.target === y)) {
        e.preventDefault()
        locate()
      }
    },
    { signal: listen.signal },
  )
  root.scrollTop = 0
  render()
  item('[data-mark="' + id + '"]').focus({ preventScroll: true })
  return { choose, place, cancel: () => finish() }
}
