import type { Pack } from './packs.ts'
import type { Shot } from './stage.ts'
import { compose, paint } from './stage.ts'
import { pictureVersion } from './model-photo.ts'
import type { LookRow } from './capsule-links.ts'
import { appliedLook } from './capsule-links.ts'
import type { Studio } from './workspace.ts'

export type TileInput = {
  id: string
  key: string
  title: string
  edge: number
  get: () => Shot
  plan?: boolean
}

// Each pane owns its bounded cache. One job per idle callback, no hidden
// gallery, off-page or previous search results competing with an edit.
export function visibleShots(list: HTMLElement, pack: Pack, capacity = 48) {
  const cache = new Map<string, HTMLCanvasElement>()
  let observer: IntersectionObserver | undefined
  let revision = pictureVersion(),
    token = 0,
    handle = 0
  function stop() {
    token++
    observer?.disconnect()
    if (window.cancelIdleCallback) window.cancelIdleCallback(handle)
    else clearTimeout(handle)
  }
  function show(rows: TileInput[]) {
    stop()
    const epoch = token
    if (revision !== pictureVersion()) {
      cache.clear()
      revision = pictureVersion()
    }
    const entries = new Map(rows.map((s) => [s.id, s]))
    const pending = new Set<HTMLElement>()
    let busy = false
    const live = () => token === epoch && list.isConnected && revision === pictureVersion()
    function dispatch() {
      if (busy || !pending.size || !live()) return
      busy = true
      async function next() {
        if (!live()) return
        const slot = pending.values().next().value
        if (!slot) return
        pending.delete(slot)
        const row = entries.get(slot.dataset.thumbnail!)
        if (!row || !slot.isConnected) return
        const key = row.key + '@' + row.edge
        let canvas = cache.get(key)
        if (!canvas) {
          const frame = compose(row.get(), pack, row.edge)
          canvas = await paint(frame, 'model', false, true, row.plan)
        }
        if (!canvas || !live() || !slot.isConnected) return
        cache.delete(key)
        cache.set(key, canvas)
        if (cache.size > capacity) cache.delete(cache.keys().next().value!)
        canvas.setAttribute('aria-label', row.title + ' · 构图示意')
        slot.replaceChildren(canvas)
        slot.classList.add('ready')
      }
      const run = () =>
        void next()
          .catch(() => {
            // Keep the exact garment strip or the named option in place.
          })
          .finally(() => {
            busy = false
            dispatch()
          })
      handle = window.requestIdleCallback
        ? window.requestIdleCallback(run, { timeout: 260 })
        : window.setTimeout(run, 45)
    }
    if (!entries.size || typeof IntersectionObserver === 'undefined') return
    observer = new IntersectionObserver((changes) => {
      for (const e of changes) {
        const el = e.target as HTMLElement
        if (e.isIntersecting && !el.classList.contains('ready')) pending.add(el)
        else pending.delete(el)
      }
      dispatch()
    })
    for (const node of list.querySelectorAll<HTMLElement>('[data-thumbnail]')) observer.observe(node)
  }
  return {
    show,
    close() {
      stop()
      cache.clear()
    },
  }
}

// The same view and result of a locked/partial application as the card's
// actual click, including the wearer's current camera and scene.
export function lookInputs(rows: LookRow[], app: Studio, edge: number): TileInput[] {
  const { work, night, pack } = app
  const locks = new Set(app.locks),
    only = app.s.wearOnly
  const key = JSON.stringify([night, work.recipe, work.orbit, [...locks].sort(), only])
  return rows.map((row) => ({
    id: row.id,
    title: row.look.name,
    key: JSON.stringify(['look-1', row.id, row.key, key]),
    edge,
    get: () => appliedLook(row, work, locks, only, pack),
  }))
}
