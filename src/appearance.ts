import { safe, svgIcon as icon } from './assets.ts'

export type Surface = 'classic' | 'glass'
const key = 'framecue-surface-v1'
const stripKey = 'framecue-show-strip-v1'
const isStyle = (v: unknown): v is Surface => v === 'classic' || v === 'glass'

export function initialSurface(query: string, saved: string | null, fallback: string | null): Surface {
  const value = new URLSearchParams(query).get('ui')
  return isStyle(value) ? value : isStyle(saved) ? saved : fallback === 'glass' ? 'glass' : 'classic'
}

function read(id: string) {
  try {
    return localStorage.getItem(id)
  } catch {
    return null
  }
}
function store(id: string, value: string) {
  try {
    localStorage.setItem(id, value)
  } catch {
    /* The current tab still works without storage. */
  }
}

// Presentation stays separate from the recipe, history and exported prompt.
export function surface(): Surface {
  return typeof document !== 'undefined' && document.documentElement.dataset.surface === 'glass'
    ? 'glass'
    : 'classic'
}
// Match the tab and mobile browser chrome without fetching platform artwork.
export function syncChrome(theme: string) {
  const glass = surface() === 'glass'
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
  if (meta) meta.content = glass ? (theme === 'dark' ? '#1b202b' : '#edf0f5') : '#f7f7f6'
  const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
  if (icon?.href.startsWith('data:image/svg+xml,')) {
    const href = icon.href.replace(glass ? '%23fb572f' : '%23006de0', glass ? '%23006de0' : '%23fb572f')
    if (href !== icon.href) icon.href = href
  }
}
export const defaultLayout = (s: Surface) =>
  s === 'glass' ? { left: 24, right: 25 } : { left: 28, right: 28 }
const folds = new Set<string>()
let stripOpen = true

const otherName = () => (surface() === 'glass' ? '经典界面' : '清透界面')
function paintToggle() {
  document.querySelectorAll<HTMLButtonElement>('[data-surface-toggle]').forEach((b) => {
    b.title = '切换到' + otherName()
    b.setAttribute('aria-label', b.title)
    b.querySelector('span')!.textContent = otherName()
  })
}
export function switchSurface(next: Surface) {
  const html = document.documentElement
  html.dataset.surface = next
  html.dataset.surfaceTrial = 'true'
  store(key, next)
  // Query links preview a look once. If the user switches, reload should
  // reopen that choice, keeping existing catalog hashes and other parameters.
  try {
    const url = new URL(location.href)
    if (isStyle(url.searchParams.get('ui'))) {
      url.searchParams.set('ui', next)
      history.replaceState(history.state, '', url)
    }
  } catch {
    /* file: documents can restrict replaceState */
  }
  paintToggle()
}

export function surfaceToggle() {
  const name = otherName()
  return `<button type="button" class="surface-toggle" data-surface-toggle title="切换到${name}" aria-label="切换到${name}">${icon('arrow-left-right', 16)}<span>${name}</span></button>`
}
export function stripToggle() {
  const title = stripOpen ? '收起样片栏' : '展开样片栏'
  return `<button type="button" class="surface-extra strip-toggle" data-strip-toggle title="${title}" aria-label="${title}" aria-controls="fc-samples" aria-expanded="${stripOpen}">${icon('gallery-horizontal', 16)}${icon('chevron-down', 14)}</button>`
}

export function passageToggle(k: string, name: string, id: string) {
  const open = !folds.has(k)
  return `<button type="button" class="surface-extra passage-fold" data-fold="${k}" aria-label="${open ? '收起' : '展开'}${safe(name)}段落" aria-expanded="${open}" aria-controls="${id}">${icon('chevron-down', 16)}</button>`
}

export function revealPassage(root: HTMLElement, index: number) {
  if (surface() !== 'glass') return
  const scroller = root.querySelector<HTMLElement>('.inspector .text-body')
  const item = scroller?.querySelectorAll<HTMLElement>('.passage')[index]
  if (!scroller || !item || !scroller.clientHeight) return
  const dy = item.getBoundingClientRect().top - scroller.getBoundingClientRect().top
  if (dy < 0 || dy + item.offsetHeight > scroller.clientHeight) scroller.scrollTop += dy - 4
}
export function startAppearance(root: HTMLElement, onSwitch: () => void) {
  const html = document.documentElement
  const saved = read(key)
  const fallback =
    document.querySelector<HTMLMetaElement>('meta[name="framecue-surface"]')?.content ?? null
  html.dataset.surface = initialSurface(location.search, saved, fallback)
  html.dataset.surfaceTrial = String(
    !!fallback || isStyle(saved) || isStyle(new URLSearchParams(location.search).get('ui')),
  )
  stripOpen = read(stripKey) !== 'off'
  html.dataset.strip = stripOpen ? 'show' : 'hide'
  // The mobile inspector is mounted in a dialog outside #app.
  document.addEventListener('click', (e) => {
    const button = (e.target as Element).closest<HTMLButtonElement>('button')
    if (!button || button.disabled) return
    if (button.hasAttribute('data-surface-toggle')) {
      switchSurface(surface() === 'glass' ? 'classic' : 'glass')
      onSwitch()
      button.focus({ preventScroll: true })
      return
    }
    if (surface() !== 'glass') return
    const k = button.dataset.fold
    if (k !== undefined) {
      if (folds.has(k)) folds.delete(k)
      else folds.add(k)
      for (const control of document.querySelectorAll<HTMLButtonElement>('.passage-fold[data-fold]')) {
        if (control.dataset.fold !== k) continue
        const name = control.closest('.passage')?.querySelector('.tone')?.textContent || ''
        control.setAttribute('aria-expanded', String(!folds.has(k)))
        control.setAttribute('aria-label', (folds.has(k) ? '展开' : '收起') + name + '段落')
      }
    }
    if (button.hasAttribute('data-strip-toggle')) {
      stripOpen = !stripOpen
      html.dataset.strip = stripOpen ? 'show' : 'hide'
      store(stripKey, stripOpen ? 'on' : 'off')
      button.setAttribute('aria-expanded', String(stripOpen))
      button.title = stripOpen ? '收起样片栏' : '展开样片栏'
      button.setAttribute('aria-label', button.title)
      if (stripOpen) {
        const row = root.querySelector<HTMLElement>('.shots')
        const pick = row?.querySelector<HTMLElement>('[aria-pressed=true]')
        if (row && pick)
          row.scrollLeft +=
            pick.getBoundingClientRect().left -
            row.getBoundingClientRect().left -
            (row.clientWidth - pick.offsetWidth) / 2
      }
    }
  })
}
