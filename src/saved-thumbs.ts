import type { Saved } from './engine.ts'
import type { Pack } from './packs.ts'
import { renderComparison } from './shot-guide.ts'
import { replayOrbit } from './sample-view.ts'
import { orbitFrame } from './orbit-shot.ts'

// Keep row identity pinned to this render. A slow scene decode must never
// paint into a different result after a search or a storage event.
export function renderSavedThumbnails(root: HTMLElement, items: Saved[], pack?: Pack) {
  const pending = Array.from(root.querySelectorAll<HTMLElement>('[data-saved-view]'))
  const next = async () => {
    const node = pending.shift()
    if (!node?.isConnected) return
    const item = items[Number(node.dataset.savedView)]
    try {
      if (!item?.orbit) return
      const shot = replayOrbit(item.recipe, item.orbit, 210)
      if (!shot) return
      const image = await renderComparison(orbitFrame(item.recipe, shot), shot.guide, pack)
      if (!node.isConnected) return
      image.setAttribute('role', 'img')
      image.setAttribute('aria-label', '保存机位预览 · ' + item.title)
      node.replaceChildren(image)
    } catch {
      // The saved item remains usable even without canvas support.
    } finally {
      if (pending.length) requestAnimationFrame(next)
    }
  }
  if (pending.length) requestAnimationFrame(next)
}
