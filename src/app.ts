import { startAppearance, revealPassage, surface } from './appearance.ts'
import { openToolSearch } from './tool-search.ts'
import { openComfy, type ComfyOptions } from './comfy.ts'
import { withPlaces } from './places.ts'
import { withCast } from './cast.ts'
import { openStyleGallery } from './style-gallery.ts'
import type { StyleKind } from './styling.ts'
import { openWriter, type WriterAction } from './writer-ui.ts'
import { importObservedPose } from './rig-import.ts'
import { lastSession, storeSession } from './resume.ts'
import { openDetails, openDirector, openSettings, configureDesk, stepSelection } from './desk-tools.ts'
import { openCloset } from './closet-editor.ts'
import { applyCloset, randomCloset, isClosetSlot } from './closet.ts'
import { createAccentPicker } from './accent-picker.ts'
import { bindReferencePanel } from './reference-panel.ts'
import { changeAccents } from './accents.ts'
import { asset, safe as esc, saveData, standalone } from './assets.ts'
import { materialPanel } from './material-panel.ts'
import { createProduction, type CameraOptions } from './production.ts'
import { renderSavedThumbnails } from './saved-thumbs.ts'
import { replayOrbit, sampleOrbit, sampleView } from './sample-view.ts'
import type { ViewSettings } from './orbit-shot.ts'
import { cameraGuide, enrichStage, enrichTiles } from './shot-guide.ts'
import { createRecommendations } from './recommendations.ts'
import { mountPose3d, pose3dPanel } from './pose3d.ts'
import { paintIcons } from './icons.ts'
import { createCamera } from './camera.ts'
import { createPlan } from './plan.ts'
import { capabilities } from './shoot.ts'
import { actionParts, poses, partNames, ratios, type Part } from './catalog.ts'
import {
  change,
  applyPose,
  problems,
  fixSome,
  exportSaved,
  maxBackupMiB,
  fromPreset,
  matchingPose,
  matchingPreset,
  prompt,
  textExport,
  readSaved,
  shuffle,
  titleFor,
  useProp,
  savedLanguage,
  snapshot,
  languageNames,
  type Saved,
  type Recipe,
  type Extend,
  type Lock,
  type Language,
} from './engine.ts'
import {
  groups,
  hasSample,
  selectedVersion,
  sidebar,
  stage,
  inspector,
  mobile,
  mobilePrompt,
  header,
  btn,
  type Workspace,
} from './studio.ts'
import * as dialogs from './dialogs.ts'
import { DraftShelf, originalWording, type Wording, type EditDraft } from './drafts.ts'
import { unsafeText } from './plan-options.ts'
import { Saving, addSaved, includesSaved } from './saving.ts'
import { mergeSaved } from './saved-merge.ts'
import { recipes, hearts, removeSaved } from './storage.ts'
import { catalog, favoriteKey, bookNumber, findBook, isSelected, type Shelf } from './library.ts'
import {
  batch,
  markDuplicates,
  parseTags,
  randomSeed,
  renderTags,
  type Batch,
  type Token,
  type Mix,
} from './mix.ts'
import {
  candidate,
  inspiration,
  fitRecipe,
  styling,
  tagTools,
  items,
  type Fitting,
  type StyleTab,
} from './controls.ts'
import { type Detail } from './wardrobe.ts'
import { readPack, readManifest, selectEntry, shuffleWithCards, selectLook } from './packs.ts'
import {
  clearScan,
  scan,
  analyze,
  scanner,
  mountScan,
  syncScan,
  draftText,
  aspect,
  openManualPhoto,
  dismissPhoto,
} from './scan.ts'
import { transfer, selectPerson } from './interpret.ts'
import { binaryPose, poseDocument, renderSkeleton, studioPose, fromLandmarks } from './skeleton.ts'
function bones() {
  if (page === 'scan' && scan.report && scan.d && scan.canvas) {
    return poseDocument(
      fromLandmarks(scan.report.poses[scan.d.person]),
      scan.canvas.width,
      scan.canvas.height,
    )
  }
  const featured = !s.flatPreview && sampleOrbit(s.recipe, s.pack, 1024)
  if (featured) return featured.guide.doc
  if (!s.flatPreview && (s.mode === 'diagram' || !hasSample(s.recipe, s.pack) || s.mode === 'board')) {
    const [a, b] = ratios[s.recipe.ratio].split(':').map(Number)
    const edge = Math.floor(1024 / Math.max(a, b) / 8) * 8 * Math.max(a, b)
    return cameraGuide(s.recipe, edge).doc
  }
  return studioPose(s.recipe)
}

const studioLibrary = (...args: Parameters<typeof catalog>) => withCast(withPlaces(catalog(...args)))
const root = document.querySelector<HTMLDivElement>('#app')!
const modal = document.querySelector<HTMLDialogElement>('#modal')!
const snack = document.querySelector<HTMLElement>('#snack')!

const s: Workspace = {
  recipe: fromPreset(0),
  locks: new Set(),
  pack: studioLibrary(),
  favorites: new Set(hearts.read()),
  section: 0,
  poseFilter: '站姿',
  lang: 'zh',
  mode: 'auto',
  camera: 0,
  undo: false,
  redo: false,
  negative: false,
  showGrid: false,
  showChecks: false,
}
let page: 'studio' | 'scan' = 'studio'
let saved: Saved[] = recipes.read(),
  past: Version[] = [],
  future: Version[] = []
let gallery: Extend | 'all' = 'all',
  search = '',
  group = '',
  galleryScroll = 0,
  shelf: Shelf = 'all',
  galleryPage = 0
let fitting: Fitting,
  ideas: Batch,
  tokens: Token[] = []
const drafts = new DraftShelf()
let deleteTarget: Saved | undefined
let timer = 0
let disposePose: (() => void) | undefined
let resumePreview: (() => void) | undefined
function peekPose(r: Recipe) {
  const view = modal.firstElementChild
  if (!modal.open || !view) return
  const trigger = document.activeElement
  const scrolls = Array.from(
    view.querySelectorAll<HTMLElement>('.pop-text,.style-detail-scroll,.stylist-scroll'),
  ).map((x) => ({ node: x, y: x.scrollTop }))
  poseViewer(r, () => {
    releasePose()
    document.body.append(snack)
    modal.replaceChildren(view)
    for (const { node, y } of scrolls) node.scrollTop = y
    if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true })
  })
}
// View previews are separate from studio editing. Reopening the camera must
// not replace the current outfit or discard a draft in the workspace.
function restoreCamera(item: Saved, borrow: boolean) {
  if (!item.orbit) return
  const r = borrow ? s.recipe : item.recipe
  const shot = replayOrbit(r, item.orbit)
  if (!shot) {
    notify('这个机位看不到当前动作，请先缩小画面或换一个机位。')
    return
  }
  const options: CameraOptions = {
    references: item.orbit.references,
    language: borrow ? s.lang : savedLanguage(item),
    locks: borrow ? [...s.locks] : item.locks,
    compareTo: borrow ? item.recipe : undefined,
  }
  const back = (next = options) => poseViewer(r, showLibrary, shot.settings, next)
  void production.fromOrbit(r, shot, back, options)
  resumePreview = () => void production.act('back')
}
function poseViewer(
  r: Recipe,
  previous?: () => void,
  settings?: ViewSettings,
  options?: CameraOptions,
  startEditing = false,
) {
  popup(pose3dPanel(r, !!previous, !!settings?.size))
  resumePreview = previous
  disposePose = mountPose3d(
    modal,
    r,
    notify,
    (orbit, current) => {
      const back = (next = options) => poseViewer(current, previous, orbit.settings, next)
      void production.fromOrbit(current, orbit, back, options)
      resumePreview = () => void production.act('back')
    },
    settings ?? sampleView(r, s.pack),
    (out) => {
      const changingLook = JSON.stringify(r) !== JSON.stringify(s.recipe)
      if (changingLook && actionParts.some((k) => s.locks.has(k)))
        return notify('当前方案含有锁定关节。请在创作台解锁后套用其他动作。')
      // Taking a pose from another look must not replace the outfit or scene.
      let result = out
      if (changingLook) {
        result = change(s.recipe, Object.fromEntries(actionParts.map((k) => [k, out.parts[k]])))
        result.rig = out.rig
        if (out.custom.pose) result.custom.pose = structuredClone(out.custom.pose)
        if (!s.locks.has('frame')) result.parts.frame = out.parts.frame
        if (!s.locks.has('angle')) result.parts.angle = out.parts.angle
        if (out.propName) result.propName = out.propName
        delete result.edit
      }
      close()
      page = 'studio'
      s.section = 2
      assign(result)
      notify('已采用 3D 动作。可以撤销或保存为方案。')
    },
    startEditing,
    s.pack,
  )
}
function releasePose() {
  resumePreview = undefined
  disposePose?.()
  disposePose = undefined
}
bindReferencePanel(modal, notify)
const picker = createAccentPicker({
  studio: s,
  modal,
  show: popup,
  copy,
  use: (recipe) => {
    const draft = s.recipe.edit
    close()
    page = 'studio'
    assign(recipe)
    if (!draft) notify('已应用配饰与布景。可以撤销。')
  },
  leave: (from) => {
    if (from === 'gallery') openGallery(gallery, true)
    else if (from === 'selection') popup(dialogs.selection(s))
    else close()
  },
})
const production = createProduction({
  generate: (opts) => localStudio(opts.recipe, opts.positive, opts.negative, opts),
  modal,
  state: s,
  open: popup,
  notify,
  copy,
  save: async (item) => {
    const result = await appendSaved(item)
    if (result && !recipes.temporary)
      notify(
        result === 'exists'
          ? '已在「我的方案」中。'
          : '搭配和机位已存入「我的方案」。可从那里导出 JSON。',
      )
    return !!result
  },
})
const suggestions = createRecommendations({
  studio: s,
  peekPose,
  modal,
  show: popup,
  notice: notify,
  copy,
  use: (recipe) => {
    const manual = s.recipe.edit
    close()
    page = 'studio'
    assign(recipe)
    if (!manual) notify('已采用搭配，可以撤销。')
  },
})
const camera = createCamera({
  studio: s,
  modal,
  show: popup,
  close,
  save: saveShot,
  notice: notify,
  apply: assign,
  copy,
})
const plan = createPlan({
  studio: s,
  modal,
  show: popup,
  copy,
  choose,
  notice: notify,
  savePlan,
  stateOf: (entry) =>
    includesSaved(recipes.read(), entry) ? (recipes.temporary ? 'temporary' : 'stored') : 'missing',
  scan: () => (page === 'scan' ? { text: draftText(), canvas: scan.canvas } : undefined),
})
function notify(msg: string, untilNextAction = false) {
  clearTimeout(timer)
  snack.toggleAttribute('data-selection', untilNextAction)
  snack.textContent = msg
  snack.hidden = false
  ;(modal.open ? modal : document.body).append(snack)
  timer = window.setTimeout(() => (snack.hidden = true), 3000)
}
// Dialog commands use the snapshot that produced the visible rows.
let visibleDrafts: EditDraft[] = []
function showLibrary() {
  visibleDrafts = drafts.entries.slice()
  saved = recipes.read()
  popup(dialogs.library(s, saved, recipes.temporary, visibleDrafts, drafts.volatile))
  renderSavedThumbnails(modal, saved, s.pack)
}
let installCards: (() => void) | undefined
// Always resolve actions against the book that supplied the visible rows.
// Private and bundled numbers are independent. Switching books must never
// replace an imported pack, its samples, or the user's current recipe.
let inStudioBook = false
const bookState = (): Workspace =>
  inStudioBook && s.pack?.addon?.recipeBook ? { ...s, pack: catalog() } : s
const sourceRecipe = (recipe: Recipe) => ({
  ...structuredClone(recipe),
  ...(recipe.basedOn && bookState().pack?.recipeBook === catalog().recipeBook
    ? { builtInBook: true as const }
    : {}),
})
let bookQuery = '',
  bookPosition = 0,
  bookScroll = 0
function openBook(position = 0, query = '', typing = false) {
  if (s.packState === 'ready') installCards?.()
  bookQuery = query
  bookPosition = position
  const studio = bookState()
  const html = dialogs.book(
    studio,
    query,
    position,
    s.pack?.addon?.recipeBook
      ? {
          imported: s.pack.addon.recipeBook.length,
          studio: catalog().recipeBook!.length,
          inStudio: studio !== s,
        }
      : undefined,
  )
  if (typing && modal.querySelector('#search-book')) {
    const template = document.createElement('template')
    template.innerHTML = html
    for (const item of ['.book-head small', '.book-options', '.mix-scroll', '.mix-foot']) {
      modal.querySelector(item)?.replaceWith(template.content.querySelector(item)!)
    }
    paintIcons()
  } else popup(html)
}
function savedPage(page = 0) {
  const box = modal.querySelector<HTMLElement>('#saved-results')
  const field = modal.querySelector<HTMLInputElement>('#search-saved')
  if (!box || !field) return
  box.innerHTML = dialogs.savedResults(s, saved, field.value, page)
  renderSavedThumbnails(box, saved, s.pack)
  paintIcons()
  const scroller = modal.querySelector('.pop-text')
  if (scroller) scroller.scrollTop = 0
}
async function store(edit: (items: Saved[]) => Saved[]) {
  try {
    // Only showLibrary replaces the array backing visible indexes.
    await recipes.update(edit)
    if (recipes.temporary) notify('暂存在本页，请在「我的方案」里导出全部备份。')
    return true
  } catch (err) {
    notify((err as Error).message)
    return false
  }
}
const saving = new Saving()
async function appendSaved(input: Saved) {
  let entry: Saved
  try {
    entry = saving.begin(input)
  } catch (error) {
    notify((error as Error).message)
    return
  }
  let exists = false
  const ok = await store((list) => {
    const next = addSaved(list, entry)
    exists = next === list
    return next
  })
  if (!ok || !recipes.temporary) saving.done([entry])
  if (!ok) return
  syncCount()
  return exists ? 'exists' : 'added'
}
async function recoverSaves() {
  const pending = saving.interrupted
  if (!pending.length) return
  if (!(await store((list) => pending.reduce(addSaved, list)))) return
  if (recipes.temporary) {
    syncCount()
    return
  }
  saving.done(pending)
  // Release the matching editor draft only after the write has been recovered.
  for (const entry of pending) {
    const edit = entry.recipe.edit
    if (!edit || entry.plan || entry.shot) continue
    const draft = drafts.entries.find(
      (d) =>
        d.title.trim() === entry.title &&
        d.base.language === edit.lang &&
        d.positive === edit.positive &&
        d.negative === edit.negative &&
        JSON.stringify({ ...d.base.recipe, edit }) === JSON.stringify(entry.recipe),
    )
    drafts.remove(draft)
  }
  syncCount()
  syncDraftFlag()
  if (modal.querySelector('.collection')) showLibrary()
  if (!recipes.temporary) notify('已恢复刷新前提交的方案，可在「我的方案」中查看。')
}
async function savePlan(input: Saved) {
  if (!input.plan) {
    notify('请检查千问方案')
    return false
  }
  const result = await appendSaved(input)
  if (!result) return false
  if (!recipes.temporary)
    notify(
      result === 'exists'
        ? '相同的千问方案已经保存。'
        : '已保存至「我的方案」，只保存文字、搭配和设置。',
    )
  return true
}
async function saveShot(input: Saved) {
  const result = await appendSaved(input)
  if (result && !recipes.temporary)
    notify(result === 'added' ? '已保存到「我的方案」，图片请另存 PNG' : '此搭配与试拍参数已经保存')
}
function syncCount() {
  const count = recipes.read().length
  const button = root.querySelector('.my-work')
  if (!button) return
  const badge = button.querySelector('b') || document.createElement('b')
  if (!count) badge.remove()
  else {
    badge.textContent = String(count)
    if (!badge.isConnected) button.append(badge)
  }
}
// Rows in an open dialog stay pinned to what the reader actually saw.
window.addEventListener('storage', (e) => {
  if (!e.key || e.key === recipes.key) {
    syncCount()
    plan.refresh()
  }
  if (!e.key || e.key === hearts.key) {
    s.favorites = new Set(hearts.read())
    if (modal.querySelector('#search-pack')) {
      galleryScroll = sheetScroller('.catalog-scroll')?.scrollTop || 0
      openGallery(gallery, true, true)
    }
  }
  suggestions.storage(e.key)
})
function close() {
  production.release()
  releasePose()
  deleteTarget = undefined
  document.body.append(snack)
  const pending = modal.querySelector('#edited-prompt') && s.pendingEdit
  if (modal.open) modal.close()
  modal.replaceChildren()
  document.body.classList.remove('popup-open')
  if (pending) notify('改稿尚未应用。可从「我的方案」继续编辑。')
}
function popup(html: string) {
  production.release()
  releasePose()
  deleteTarget = undefined
  document.body.append(snack)
  modal.innerHTML = html
  paintIcons()
  document.body.classList.add('popup-open')
  if (!modal.open) modal.showModal()
  modal.scrollTop = 0
  modal.querySelector<HTMLElement>('[autofocus]')?.focus()
}
modal.addEventListener('cancel', (e) => {
  e.preventDefault()
  if (resumePreview) resumePreview()
  else close()
})
modal.addEventListener('click', (e) => {
  if (e.target === modal) close()
})
function followPreview() {
  const m = document.querySelector('.mini-follow')
  if (!m) return
  const open = (document.querySelector('.stage-main')?.getBoundingClientRect().bottom ?? 999) < 36
  m.classList.toggle('show', open)
}
window.addEventListener('scroll', followPreview, { passive: true })
const shotSelection = '.shots [aria-pressed="true"]'
const arrowInset = 34
// Paginate by the first tile hidden by the arrow, including a partially
// clipped tile. A fixed pixel step can leave another page just 2px wide.
function pageSamples(row: HTMLElement, direction: number) {
  const right = direction > 0
  const bounds = row.getBoundingClientRect()
  const tiles = [...row.querySelectorAll<HTMLElement>('.shot')]
  if (!right) tiles.reverse()
  const edge = right ? bounds.right - arrowInset : bounds.left + arrowInset
  const tile = tiles
    .find((el) => {
      const b = el.getBoundingClientRect()
      return right ? b.right > edge : b.left < edge
    })
    ?.getBoundingClientRect()
  const target = right ? row.scrollWidth - row.clientWidth : 0
  if (!tile) {
    row.scrollLeft = target
    return
  }
  const step = right ? tile.left - bounds.left - arrowInset : tile.right - bounds.right + arrowInset
  const next = row.scrollLeft + step
  // Snap through a sub-thumbnail remainder. The 34px gutter leaves
  // the incoming tile clear of the 30px arrow at either edge.
  if ((target - next) * direction <= arrowInset - 30) row.scrollLeft = target
  else row.scrollLeft = step * direction > 0 ? next : row.scrollLeft + direction * tile.width
}

let stripObserver: ResizeObserver | undefined
function mountSamples(scroll: number, previous?: string) {
  stripObserver?.disconnect()
  const row = root.querySelector<HTMLElement>('.shots')
  if (!row) return
  const prev = root.querySelector<HTMLButtonElement>('.shot-arrow.prev')!
  const next = root.querySelector<HTMLButtonElement>('.shot-arrow.next')!
  const selected = root.querySelector<HTMLElement>(shotSelection)
  function arrows() {
    prev.disabled = row!.scrollLeft < 1
    next.disabled = row!.scrollLeft + row!.clientWidth >= row!.scrollWidth - 1
  }
  row.scrollLeft = scroll
  // Repaint only the horizontal strip. scrollIntoView also moves the whole page.
  function reveal(tile: HTMLElement) {
    const bounds = row!.getBoundingClientRect()
    const rect = tile.getBoundingClientRect()
    const pad = arrowInset
    if (rect.left < bounds.left + pad) row!.scrollLeft += rect.left - bounds.left - pad
    else if (rect.right > bounds.right - pad) row!.scrollLeft += rect.right - bounds.right + pad
  }
  if (selected && selected.dataset.do !== previous) reveal(selected)
  row.addEventListener('focusin', (e) => {
    const tile = e.target as HTMLElement
    if (tile.matches('button:focus-visible')) reveal(tile)
  })
  row.addEventListener('scroll', arrows, { passive: true })
  if (typeof ResizeObserver !== 'undefined') {
    stripObserver = new ResizeObserver(arrows)
    stripObserver.observe(row)
  }
  arrows()
}
let remember = false
const resume = !location.hash ? lastSession() : undefined
function render(reset = false) {
  if (page === 'studio' && s.recipe.rich === undefined && !s.source?.plan && !s.recipe.edit)
    s.recipe = { ...s.recipe, rich: true }
  if (remember && page === 'studio') storeSession(s)
  const idea = root.querySelector<HTMLInputElement>('#fc-idea')?.value || ''
  const previous = root.querySelector<HTMLElement>(shotSelection)?.dataset.do
  const stripScroll = root.querySelector('.shots')?.scrollLeft || 0
  const active = document.activeElement
  const focus =
    active && root.contains(active)
      ? ['data-do', 'data-field', 'data-ratio'].find((attr) => active.hasAttribute(attr))
      : undefined
  const sel = focus ? `[${focus}="${CSS.escape(active!.getAttribute(focus)!)}"]` : ''
  const old = [...root.querySelectorAll('.scrolling')].map((x) => x.scrollTop)
  s.pendingEdit = drafts.pending(s.recipe, s.lang)
  s.undo = past.length > 0
  s.redo = future.length > 0
  root.innerHTML =
    header(page, recipes.read().length) +
    (page === 'studio'
      ? `<main class="desk"><aside class="card library" aria-label="选款">${sidebar(s)}</aside><section class="stage card" aria-label="效果预览">${stage(s)}</section><section class="inspector card" aria-label="提示词">${inspector(s)}</section></main>${mobile(s)}`
      : scanner())
  const draftIdea = root.querySelector<HTMLInputElement>('#fc-idea')
  if (draftIdea) draftIdea.value = idea
  mountSamples(stripScroll, previous)
  if (page === 'studio') enrichStage(root, s.recipe, s.flatPreview, s.pack)
  if (page === 'scan') mountScan()
  camera.badge()
  syncDraftFlag()
  paintIcons()
  if (!reset) {
    root.querySelectorAll('.scrolling').forEach((el, i) => (el.scrollTop = old[i] || 0))
    if (sel) {
      const el = root.querySelector<HTMLElement>(sel)
      el?.focus({ preventScroll: true })
    }
  }
  if (page === 'studio' && window.innerWidth <= 760) followPreview()
  root.querySelectorAll('button.disabled').forEach((el) => el.setAttribute('disabled', ''))
}
function navigate(where: 'studio' | 'scan') {
  close()
  page = where
  render(true)
  window.scrollTo(0, 0)
}
type Version = { recipe: Recipe; language: Language; locks: Lock[]; source?: Saved }
function currentVersion(): Version {
  return { recipe: structuredClone(s.recipe), language: s.lang, locks: [...s.locks], source: s.source }
}
function historyPush() {
  remember = true
  past.push(currentVersion())
  if (past.length > 60) past.shift()
  future = []
}
function assign(n: Recipe, record = true, lang = s.lang, locks?: Lock[], source?: Saved) {
  const linked = source?.plan || source?.shot ? source : undefined
  if (
    record &&
    (lang !== s.lang ||
      JSON.stringify(linked) !== JSON.stringify(s.source) ||
      JSON.stringify(n) !== JSON.stringify(s.recipe) ||
      (locks && JSON.stringify(locks) !== JSON.stringify([...s.locks])))
  )
    historyPush()
  if (record && s.recipe.edit && !n.edit) notify('已按搭配重新生成提示词。撤销可恢复手改稿。')
  s.lang = lang
  s.source = linked
  if (locks) s.locks = new Set(locks)
  s.recipe = n
  const preset = matchingPreset(n)
  s.camera = preset < 0 ? n.parts.scene : preset
  const pose = matchingPose(n)
  if (pose >= 0 && s.poseFilter !== '全部') s.poseFilter = poses[pose].group
  if (s.mode !== 'board') s.mode = 'auto'
  render()
}
function loadVersion(item: Saved, show: boolean) {
  assign(structuredClone(item.recipe), true, savedLanguage(item, s.lang), item.locks, item)
  if (item.shot) notify(camera.recall(item.shot), true)
  else if (show && !item.plan) notify('已载入' + languageNames[s.lang] + '方案', true)
  else if (!show && item.plan) notify('已换回 A。千问生图将使用这套方案的模型与尺寸。')
  plan.recall(item, show)
}
function jumpHistory(back: boolean) {
  const src = back ? past : future,
    dst = back ? future : past
  if (!src.length) return
  dst.push(currentVersion())
  const prev = src.pop()!
  const reset = !!s.source
  assign(prev.recipe, false, prev.language, prev.locks, prev.source)
  if (prev.source?.shot) camera.recall(prev.source.shot)
  if (prev.source || reset) plan.recall(selectedVersion(s), false)
}
function set(k: Part, i: number) {
  if (k === 'prop')
    return assign(useProp(s.recipe, i, new Set([...s.locks].filter((v) => v !== 'prop'))))
  const values: Partial<Recipe['parts']> = { [k]: i }
  // Explicit choices are independent. Coordinated suggestions are opt-in.
  const r = change(s.recipe, values)
  if (k === 'light' && r.accents?.light) {
    const accents = { ...r.accents }
    delete accents.light
    return assign(changeAccents(r, accents))
  }
  assign(r)
}
function pickRatio(i: number) {
  if (i >= 0 && i < ratios.length) {
    assign({ ...s.recipe, ratio: i, edit: i === s.recipe.ratio ? s.recipe.edit : undefined })
    if (i !== 0 && s.mode !== 'board') {
      s.mode = 'diagram'
      render()
    }
  }
}
function saveFile(items: Saved[]) {
  saveData(
    exportSaved(items),
    'application/json;charset=utf-8',
    'FrameCue-' + (items.length === 1 ? 'recipe' : 'collection') + '.json',
  )
}
// In landscape phone layouts the whole popup scrolls, including its filters.
// Read and restore offsets on the same element when a sheet is rebuilt.
function sheetScroller(panel: '.catalog-scroll' | '.mix-scroll' | '.fit-main') {
  const inner = modal.querySelector<HTMLElement>(panel)
  if (!inner || getComputedStyle(inner).overflowY !== 'visible') return inner
  return inner.closest<HTMLElement>('.popup') ?? inner
}
function openGallery(kind: Extend | 'all', keep = false, typing = false) {
  gallery = kind
  if (!keep) {
    search = group = ''
    galleryScroll = galleryPage = 0
    shelf = 'all'
  }
  const html = dialogs.gallery(s, kind, search, group, shelf, galleryPage)
  if (typing && modal.querySelector('#search-pack')) {
    // Keep the same input node during incremental search, including mobile IME composition.
    const template = document.createElement('template')
    template.innerHTML = html
    for (const item of ['.quick-list', '.results-bar', '.catalog-scroll']) {
      modal.querySelector(item)?.replaceWith(template.content.querySelector(item)!)
    }
    paintIcons()
  } else popup(html)
  const view = sheetScroller('.catalog-scroll')
  if (view) view.scrollTop = galleryScroll
}
function updateGallery() {
  galleryScroll = galleryPage = 0
  openGallery(gallery, true)
}
async function toggleFavorite(i: number) {
  const item = s.pack!.entries[i]
  if (!item) return
  const k = favoriteKey(item),
    add = !s.favorites.has(k)
  try {
    const value = await hearts.update((list) =>
      add ? [...new Set([...list, k])] : list.filter((v) => v !== k),
    )
    s.favorites = new Set(value)
    if (modal.querySelector('#search-pack')) {
      galleryScroll = sheetScroller('.catalog-scroll')?.scrollTop || 0
      openGallery(gallery, true)
      modal
        .querySelector<HTMLButtonElement>('button[data-do="fav/' + i + '"]')
        ?.focus({ preventScroll: true })
    }
    if (hearts.temporary) notify('当前浏览器无法存储，收藏只保留到关闭页面。')
  } catch (err) {
    notify((err as Error).message)
  }
}
function chooseStyle(same = true) {
  const scroll = same ? sheetScroller('.fit-main')?.scrollTop : 0
  const prev = same ? document.activeElement?.getAttribute('data-do') : null
  popup(styling(s, fitting))
  if (fitting.tab === 'fabric') materialPanel(modal, fitRecipe(s.recipe, fitting), s.pack)
  if (scroll) sheetScroller('.fit-main')!.scrollTop = scroll
  if (prev)
    modal
      .querySelector<HTMLButtonElement>('button[data-do="' + CSS.escape(prev) + '"]')
      ?.focus({ preventScroll: true })
}
function variantTitle(r: Recipe, i: number) {
  const what = r.custom.pose?.name || poses[matchingPose(r)]?.name || '分部动作'
  const text = ideas.mode === 'pose' ? [what, titleFor(r)] : [titleFor(r), what]
  return [String(1 + i + ideas.page * 6).padStart(2, '0'), ...text].join(' · ').slice(0, 50)
}
function inspire(mode: Mix, seed = randomSeed(), pos = 0) {
  ideas = batch(s.recipe, s.pack!, s.locks, seed, mode, pos)
  popup(inspiration(s, ideas))
  modal
    .querySelector('.mix-choices [aria-pressed=true]')
    ?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}
function refreshTags(read = false, dirty = false) {
  const box = modal.querySelector('#tags-tools')
  if (!box) return
  const area = modal.querySelector<HTMLTextAreaElement>('#edited-prompt')!
  const last = box.querySelector('.token-list')?.scrollTop || 0
  const prev = document.activeElement?.getAttribute('data-do')
  markDuplicates(tokens)
  if (read) tokens = parseTags(area.value)
  else if (!dirty) {
    area.value = renderTags(tokens)
    trackEdits()
  }
  box.innerHTML = tagTools(tokens, dirty)
  paintIcons()
  if (last && box.querySelector('.token-list')) box.querySelector('.token-list')!.scrollTop = last
  if (prev)
    box
      .querySelector<HTMLButtonElement>('button[data-do="' + CSS.escape(prev) + '"]')
      ?.focus({ preventScroll: true })
}
function syncDraftFlag() {
  s.pendingEdit = drafts.pending(s.recipe, s.lang)
  root
    .querySelectorAll('[data-edit-label]')
    .forEach((t) => (t.textContent = s.pendingEdit ? '继续编辑' : '编辑'))
  const button = root.querySelector('.my-work')
  button?.classList.toggle('with-drafts', drafts.entries.length > 0)
  button?.setAttribute(
    'title',
    drafts.entries.length ? '我的方案 · ' + drafts.entries.length + ' 份临时改稿' : '我的方案与素材包',
  )
}
function editValues(): Wording {
  const val = (id: string) =>
    modal.querySelector<HTMLInputElement | HTMLTextAreaElement>('#edited-' + id)!.value
  return { title: val('name'), positive: val('prompt'), negative: val('negative') }
}
function describeEdit(entry?: EditDraft) {
  const status = modal.querySelector<HTMLElement>('#draft-status')!
  const unsafe = entry && unsafeText(entry)
  status.classList.toggle('pending', !!entry)
  status.textContent = unsafe
    ? '疑似包含密钥或控制字符，改稿仅留在当前页面。请检查后再保存。'
    : drafts.volatile
      ? '无法写入本标签页。改稿只留在本页，刷新前请复制或另存。'
      : entry?.applied
        ? '已应用 · 本标签页可继续编辑，另存后可长期保留。'
        : entry
          ? '暂存中 · 尚未应用。关闭后可从「我的方案」继续，关闭标签页可能会清除。'
          : '改稿会暂存在本标签页。应用后会替换当前提示词，另存可长期保留。'
}
function trackEdits() {
  const entry = drafts.update(snapshot(s.recipe, s.lang, titleFor(s.recipe), s.locks), editValues())
  describeEdit(entry)
  syncDraftFlag()
}
function openEditor() {
  const draft = drafts.find(s.recipe, s.lang)
  popup(dialogs.writing(s, draft ?? originalWording(s.recipe, s.lang)))
  describeEdit(draft)
  refreshTags(true)
}
async function saveEdited(persist: boolean) {
  const { title, positive, negative } = editValues()
  if (!positive.trim()) return notify('请先填写正向提示词。')
  if (persist && !title.trim()) return notify('请填写手改稿名称。')
  if (positive.length > 8000 || negative.length > 3000)
    return notify('正向提示词请控制在 8000 字内，负面提示词最多 3000 字。')
  const recipe = { ...structuredClone(s.recipe), edit: { lang: s.lang, positive, negative } }
  const item = snapshot(recipe, s.lang, title, s.locks)
  if (unsafeText(item)) return notify('内容疑似含有密钥或控制字符，请检查后再应用。')
  const draft = drafts.find(s.recipe, s.lang)
  const editor = modal.querySelector<HTMLTextAreaElement>('#edited-prompt')!
  if (persist) {
    const save = modal.querySelector<HTMLButtonElement>('[data-do=save-edit]')!
    if (save.disabled) return
    save.disabled = true
    const ok = await appendSaved(item)
    save.disabled = false
    if (!ok) return
    syncCount()
    // Do not close a newer dialog or overwrite text typed during storage I/O.
    if (!editor.isConnected || draft !== drafts.find(s.recipe, s.lang)) return
  }
  drafts.remove(draft)
  if (!persist || recipes.temporary) {
    const ref = snapshot(recipe, s.lang, title.trim() || titleFor(recipe), s.locks)
    drafts.update(ref, { title, positive, negative }, true)
  }
  syncDraftFlag()
  close()
  assign(recipe)
  if (!persist) notify('已应用到本页。需要长期保留请点「保存方案」。')
  else if (!recipes.temporary) notify('已另存手改稿，原方案未被覆盖')
}
function choose(accept: string, callback: (file: File) => void) {
  const el = document.createElement('input')
  el.type = 'file'
  el.accept = accept
  el.onchange = () => {
    if (el.files?.length) callback(el.files[0])
  }
  el.click()
}
function inspectPhoto(file: File | number) {
  if (scan.busy) return notify('上一张图片仍在解析')
  if (page !== 'scan') navigate('scan')
  void analyze(
    file,
    () => {
      if (page === 'scan') render(true)
    },
    plan.clearSource,
  )
}
async function importSaved(file: File) {
  try {
    if (file.size > maxBackupMiB * 1024 * 1024) throw Error(`方案文件最大为 ${maxBackupMiB} MiB`)
    const items = readSaved(JSON.parse(await file.text()))
    if (items.some(unsafeText)) return notify('方案疑似包含密钥或控制字符，未导入。请检查 JSON 后再试。')
    let added = 0
    const ok = await store((list) => {
      const next = mergeSaved(list, items)
      added = next.length - list.length
      return next
    })
    if (!ok) return
    render()
    showLibrary()
    const skipped = items.length - added
    const report = '已导入 ' + added + ' 套方案' + (skipped ? '，跳过 ' + skipped + ' 套重复项' : '')
    notify(report + (recipes.temporary ? '。暂存在本页，请先导出全部备份。' : ''))
  } catch (e) {
    notify(e instanceof SyntaxError ? '无法读取 JSON，请检查文件。' : (e as Error).message)
  }
}
async function importPack(file: File) {
  if (file.size > 95 * 1024 * 1024) return notify('素材包过大，请选择小于 95 MB 的文件')
  try {
    notify('正在本地读取素材包…')
    const next = readPack(new Uint8Array(await file.arrayBuffer()))
    s.pack?.close()
    s.pack = studioLibrary(next)
    s.packState = undefined
    installCards = undefined
    render()
    showLibrary()
    notify('已加载 ' + next.entries.length + ' 张图卡')
  } catch {
    notify('素材包无法读取，请检查 ZIP、manifest.json 和图片。')
  }
}
// Use a second dialog for the last-resort selection. Replacing the existing
// popup here would throw away form input and the user's place in a list.
function manualCopy(text: string, from: HTMLElement | null) {
  const dialog = document.createElement('dialog')
  dialog.setAttribute('aria-label', '手动复制')
  dialog.innerHTML = dialogs.body(
    '请选中并复制',
    `<div class="pop-text"><textarea id="manual-copy" rows="11" readonly aria-label="待复制的文字"></textarea><p>浏览器未允许自动复制。文字已选中，可长按复制或按 Ctrl/Cmd + C。</p>${btn('close', '返回', 'arrow-left', 'plain wide-button')}</div>`,
  )
  const field = dialog.querySelector<HTMLTextAreaElement>('#manual-copy')!
  field.value = text
  const existing = document.body.classList.contains('popup-open')
  dialog.addEventListener('click', (event) => {
    event.stopPropagation()
    if (event.target === dialog || (event.target as Element).closest('button[data-do="close"]'))
      dialog.close()
  })
  dialog.addEventListener(
    'close',
    () => {
      dialog.remove()
      if (!existing && !modal.open) document.body.classList.remove('popup-open')
      if (from?.isConnected) from.focus({ preventScroll: true })
    },
    { once: true },
  )
  document.body.classList.add('popup-open')
  document.body.append(dialog)
  paintIcons()
  dialog.showModal()
  field.focus()
  field.select()
}
let copyRequest = 0
async function copy(text: string, message = '已复制到剪贴板', current: () => boolean = () => true) {
  if (!text.trim()) {
    notify('暂无可复制的内容')
    return
  }
  const dialog = modal.firstElementChild,
    request = ++copyRequest
  const valid = () => request === copyRequest && dialog === modal.firstElementChild && current()
  const from = document.activeElement instanceof HTMLElement ? document.activeElement : null
  try {
    if (!navigator.clipboard?.writeText) throw Error()
    await navigator.clipboard.writeText(text)
  } catch {
    if (!valid()) return
    const field = document.createElement('textarea')
    field.value = text
    field.readOnly = true
    field.style.cssText = 'position:fixed;opacity:0;left:0;top:0'
    ;(modal.open ? modal : document.body).append(field)
    field.focus({ preventScroll: true })
    field.select()
    let ok = false
    try {
      ok = document.execCommand('copy')
    } catch {}
    field.remove()
    if (!ok) return manualCopy(text, from)
    if (from?.isConnected) from.focus({ preventScroll: true })
  }
  if (valid()) notify(message)
}
function scanAction(cmd: string, index: number) {
  switch (cmd) {
    case 'choose':
      choose('image/jpeg,image/png,image/webp,image/avif', inspectPhoto)
      break
    case 'sample':
      inspectPhoto(index)
      break
    case 'manual-photo':
      if (openManualPhoto()) {
        plan.clearSource()
        render(true)
        root.querySelector('.scan-output')?.scrollIntoView({ block: 'nearest' })
      }
      break
    case 'dismiss-photo':
      dismissPhoto()
      render()
      break
    case 'clear-scan':
      if (clearScan()) plan.clearSource()
      render()
      break
    case 'copy-scan':
      void copy(draftText())
      break
    case 'scan-download':
      saveData(draftText(), 'text/plain;charset=utf-8', 'FrameCue-image.txt')
      break
    case 'reset-caption':
      syncScan(true)
      notify('已按当前标注重新整理')
      break
    case 'transfer-rig':
      if (scan.d && scan.report && scan.report.action) {
        if (actionParts.some((k) => s.locks.has(k)))
          return notify('已锁定部分动作，请先解锁，或选择保留锁定项的普通套用。')
        try {
          const n = importObservedPose(
            transfer(s.recipe, scan.report, scan.d, aspect(), s.locks),
            scan.report.poses[scan.d.person],
            aspect(),
          )
          poseViewer(n, undefined, undefined, undefined, true)
          notify('已按可见关节估计位置。深度和遮挡处请手动复核，确认后再采用。')
        } catch (e) {
          notify((e as Error).message, true)
        }
      }
      break
    case 'transfer':
      if (scan.report && scan.d && scan.report.action) {
        const n = transfer(s.recipe, scan.report, scan.d, aspect(), s.locks)
        page = 'studio'
        s.section = 2
        assign(n)
        window.scrollTo(0, 0)
        notify('已套用可见姿势估计，遮挡和锁定项保留原设置')
      }
      break
  }
}

function localStudio(r: Recipe, positive?: string, negative?: string, view?: ComfyOptions) {
  openComfy({
    ...view,
    recipe: structuredClone(r),
    pack: s.pack,
    positive: positive ?? r.edit?.positive,
    negative: negative ?? r.edit?.negative,
    restore: (recipe) => {
      if (modal.open) close()
      page = 'studio'
      assign(recipe, true, recipe.edit?.lang ?? s.lang)
    },
    compare: (image, recipe) => writer('review', image, recipe),
  })
}
function writer(
  mode: WriterAction = 'detail',
  image?: HTMLCanvasElement | Blob,
  r = s.recipe,
  idea = '',
) {
  openWriter({
    recipe: r,
    pack: s.pack,
    lang: s.lang,
    locks: s.locks,
    image,
    mode,
    idea,
    apply: (next, lang) => {
      page = 'studio'
      assign(next, true, lang)
      notify('已应用提示词。按 Ctrl+Z 可恢复原稿。')
    },
    send: (text, selection) => localStudio(selection, text.positive, text.negative),
  })
}
async function dispatch(todo: string) {
  // A previous selection can obscure the next choice on a small screen.
  if (snack.hasAttribute('data-selection')) snack.hidden = true
  const [cmd, arg, extra] = todo.split('/')
  const i = Number(arg),
    r = s.recipe
  switch (cmd) {
    case 'guide-try':
      if (['compose', 'closet', 'pose3d', 'writer'].includes(arg)) {
        close()
        await dispatch(arg)
      }
      break
    case 'find-tool':
      if (surface() === 'glass' && page === 'studio') openToolSearch((cmd) => void dispatch(cmd))
      break
    case 'preferences':
      openSettings()
      break
    case 'style-gallery':
      openStyleGallery(s, arg as StyleKind, (out) => assign(out))
      break
    case 'portrait':
    case 'environment':
      openDetails(s, cmd, (out) => assign(out))
      break
    case 'compose':
      openDirector({
        s,
        idea: root.querySelector<HTMLInputElement>('#fc-idea')?.value || '',
        apply: (next) => assign(next),
        writer: (input, next) => writer(input.trim() ? 'create' : 'detail', undefined, next, input),
      })
      break
    case 'next-card':
      assign(stepSelection(s, Number(arg)))
      break
    case 'closet':
      openCloset({
        recipe: r,
        pack: s.pack,
        slot: isClosetSlot(arg) ? arg : undefined,
        apply: (next) => {
          s.section = 1
          assign(next)
          notify('已采用单品搭配。可撤销或保存。')
        },
      })
      break
    case 'writer':
      writer(arg === 'create' ? 'create' : arg === 'caption' ? 'caption' : 'detail')
      break
    case 'reference':
      writer('caption', scan.canvas)
      break
    case 'comfy':
      localStudio(r)
      break
    case 'rich':
      assign({ ...r, rich: arg === 'on', edit: undefined })
      break
    case 'plan':
      if (arg === 'open' && page === 'scan' && scan.busy)
        return notify('图片正在解析，完成后再打开千问生图。')
      await plan.act(arg)
      break
    case 'shot':
      await camera.act(arg, extra)
      break
    case 'page':
      navigate(arg === 'scan' ? 'scan' : 'studio')
      break
    case 'close':
      close()
      break
    case 'accent':
      if (arg === 'gallery') galleryScroll = sheetScroller('.catalog-scroll')?.scrollTop || 0
      await picker.act(arg, extra)
      break
    case 'produce':
      await production.act(arg, extra)
      break
    case 'with-card': {
      const item = s.pack?.entries[i]
      if (!item || item.kind === 'hair' || item.kind === 'face') break
      const base = s.pack?.examples.some((x) => x.recipe.note === r.note) ? { ...r, note: '' } : r
      const back = modal.querySelector('.dialog-foot [data-do="selection"]')
        ? 'detail-selected/'
        : 'detail/'
      const locked =
        item.kind === 'pose'
          ? actionParts.find((key) => s.locks.has(key))
          : s.locks.has(item.kind)
            ? item.kind
            : undefined
      const sameCard = isSelected(r, item)
      if (locked && !sameCard)
        return notify('请先在创作台解锁「' + partNames[locked] + '」，再用这张图卡搭配。')
      // The active card may already have a hand-edited gaze, lighting or framing.
      suggestions.anchor(sameCard ? r : selectEntry(base, item, s.locks), item.kind, back + i)
      break
    }
    case 'recommend':
      await suggestions.act(arg, extra)
      break
    case 'peek-entry': {
      const item = s.pack?.entries[i]
      if (item?.kind === 'pose') peekPose(selectEntry(r, item))
      break
    }
    case 'prepare-book': {
      const item = bookState().pack?.recipeBook?.[i]
      if (item) prepareBook(item, i)
      break
    }
    case 'peek-book': {
      const item = bookState().pack?.recipeBook?.[i]
      if (item) peekPose(item.recipe)
      break
    }
    case 'pose-return':
      resumePreview?.()
      break
    case 'pose3d':
      poseViewer(r, undefined, undefined, undefined, arg === 'edit')
      break
    case 'pose-angle':
      if (Number.isInteger(i) && i >= 0 && i <= 3 && !r.custom.pose?.fixedAngle) {
        close()
        if (r.parts.angle !== i) set('angle', i)
        else notify('已在使用这个机位。')
      }
      break
    case 'bones': {
      const canvas = renderSkeleton(bones())
      popup(dialogs.skeleton(page === 'scan'))
      modal.querySelector('.bones')!.append(canvas)
      break
    }
    case 'bones-compat':
      saveData(
        JSON.stringify(binaryPose(bones()), null, 2),
        'application/json',
        'FrameCue-visible-keypoints.json',
      )
      break
    case 'bones-json':
      saveData(JSON.stringify(bones(), null, 2), 'application/json', 'FrameCue-pose.json')
      break
    case 'bones-png':
      {
        const canvas = modal.querySelector<HTMLCanvasElement>('.bones canvas')
        const link = modal.querySelector<HTMLAnchorElement>('.save-pose')
        if (!canvas || !link) break
        // A direct link keeps the second tap in the browser's user-activation window.
        try {
          const href = canvas.toDataURL('image/png')
          if (!href.startsWith('data:image/png')) throw Error()
          link.href = href
          link.hidden = false
          link.textContent = '若未开始下载，请点此保存 PNG'
          link.click()
        } catch {
          notify('当前浏览器无法导出 PNG，可以先保存关键点 JSON。')
        }
      }
      break
    case 'help':
      popup(dialogs.help(page === 'studio'))
      break
    case 'licenses':
      if (standalone)
        popup(
          dialogs.body(
            '开源许可',
            `<pre class="pop-text">${esc(document.getElementById('notices')?.textContent)}</pre>`,
          ),
        )
      else
        popup(
          dialogs.body(
            '开源许可',
            `<div class="pop-text opts">${['LICENSE', 'NOTICE.md', 'licenses/Apache-2.0.txt', 'licenses/Lucide.txt', 'licenses/Fflate.txt', 'licenses/Scenes.md', 'licenses/Scenes.json', 'licenses/Shisei-CC0.txt', 'licenses/Shisei.json'].map((n) => `<a href="./${n}" target="_blank" rel="noopener">${n}</a>`).join('')}</div>`,
          ),
        )
      break
    case 'subject':
      popup(dialogs.subject(r))
      break
    case 'section':
    case 'goto':
      if (modal.open) close()
      s.section = i
      render(true)
      revealPassage(root, i)
      if (window.matchMedia('(max-width:760px)').matches)
        root.querySelector('.library')?.scrollIntoView({ block: 'start', behavior: 'instant' })
      root.querySelector<HTMLElement>('.parts-nav [aria-pressed=true]')?.focus({ preventScroll: true })
      break
    case 'lock': {
      const k = arg as Lock
      historyPush()
      if (s.locks.has(k)) s.locks.delete(k)
      else s.locks.add(k)
      render()
      notify((s.locks.has(k) ? '搭配时保留' : '已解锁') + (k === 'ratio' ? '画幅' : partNames[k]), true)
      break
    }
    case 'lockgroup': {
      const ks = groups[s.section].keys,
        unlock = ks.every((k) => s.locks.has(k))
      historyPush()
      ks.forEach((k) => (unlock ? s.locks.delete(k) : s.locks.add(k)))
      render()
      notify(unlock ? '已解锁本组' : '随机时保留本组选择', true)
      break
    }
    case 'clearlocks':
      if (s.locks.size) historyPush()
      s.locks.clear()
      render()
      break
    case 'set':
      set(arg as Part, Number(extra))
      break
    case 'ratio':
      pickRatio(i)
      break
    case 'filter':
      s.poseFilter = ['站姿', '坐姿', '动态', '全部'][i]
      render()
      break
    case 'pose':
      assign(applyPose(r, i, s.locks))
      break
    case 'projection':
      s.flatPreview = arg === 'flat'
      s.mode = 'diagram'
      render()
      root
        .querySelector<HTMLButtonElement>('[data-do="projection/' + arg + '"]')
        ?.focus({ preventScroll: true })
      break
    case 'mode':
      if (arg === 'sample' && !hasSample(r, s.pack)) {
        if (s.mode !== 'board') {
          s.mode = 'diagram'
          render()
        }
        notify('暂无同款样片。构图可看姿势和取景，搭配板可看所选图卡。')
        break
      }
      s.mode = arg === 'diagram' ? 'diagram' : arg === 'board' ? 'board' : 'sample'
      render()
      break
    case 'grid':
      s.showGrid = !s.showGrid
      render()
      break
    case 'more-shots': {
      const row = root.querySelector<HTMLElement>('.shots')
      if (row) pageSamples(row, i)
      break
    }
    case 'preset': {
      s.mode = 'auto'
      const next = fromPreset(i)
      next.ratio = r.ratio
      next.note = s.pack?.examples.some((x) => x.recipe.note === r.note) ? '' : r.note
      next.subject = r.subject
      assign(next)
      break
    }
    case 'style-panel':
      fitting = { parts: { ...r.parts }, locks: new Set(s.locks), tab: arg as StyleTab }
      chooseStyle(false)
      break
    case 'fit-tab':
      fitting.tab = arg as StyleTab
      chooseStyle(false)
      break
    case 'fit-lock': {
      const k = arg as Detail
      if (fitting.locks.has(k)) fitting.locks.delete(k)
      else fitting.locks.add(k)
      chooseStyle()
      break
    }
    case 'finish': {
      const k = arg as Detail
      fitting.parts[k] = Number(extra)
      chooseStyle()
      break
    }
    case 'reset-style':
      for (const k of items[fitting.tab]) fitting.parts[k] = 0
      chooseStyle()
      break
    case 'apply-style': {
      const n = fitRecipe(r, fitting)
      close()
      assign(n, true, s.lang, [...fitting.locks])
      notify(problems(n).length ? '已应用，提示词面板中有搭配建议。' : '已应用穿搭细节')
      break
    }
    case 'match':
      inspire(arg as Mix)
      break
    case 'mix':
      inspire('all')
      break
    case 'mix-mode':
      inspire(arg as Mix, ideas.seed)
      break
    case 'mix-page':
      inspire(ideas.mode, ideas.seed, i)
      break
    case 'reroll':
      inspire(ideas.mode)
      break
    case 'mix-use':
      close()
      assign(ideas.list[i])
      break
    case 'mix-view':
      popup(candidate(s, ideas, i))
      break
    case 'mix-copy':
      void copy(prompt(ideas.list[i], s.lang).positive)
      break
    case 'mix-back':
      inspire(ideas.mode, ideas.seed, ideas.page)
      break
    case 'mix-json':
      saveFile(ideas.list.map((recipe, i) => snapshot(recipe, s.lang, variantTitle(recipe, i), s.locks)))
      break
    case 'mix-txt':
      saveData(
        ideas.list
          .map((recipe, index) => `# ${variantTitle(recipe, index)}\n\n${textExport(recipe, s.lang)}`)
          .join('\n\n'),
        'text/plain;charset=utf-8',
        'FrameCue-set-' + (ideas.page + 1) + '.txt',
      )
      break
    case 'random': {
      if (s.locks.size === Object.keys(r.parts).length + 1)
        return notify('所有选项都已锁定，请先解锁一项。')
      const base = s.pack?.examples.some((x) => x.recipe.note === r.note) ? { ...r, note: '' } : r
      const pick = () => (s.pack ? shuffleWithCards(base, s.pack, s.locks) : shuffle(base, s.locks))
      let next = pick()
      for (let q = 0; q < 12 && JSON.stringify(next) === JSON.stringify(r); q++) next = pick()
      if (r.closet && !s.locks.has('outfit')) {
        const c = structuredClone(r.closet)
        if (s.locks.has('shoes') && !c.locks.includes('shoes')) c.locks.push('shoes')
        if (s.locks.has('hosiery') && !c.locks.includes('socks')) c.locks.push('socks')
        next = randomCloset(applyCloset(next, c))
        if (next.closet) next.closet.locks = r.closet.locks
      }
      if (JSON.stringify(next) === JSON.stringify(r))
        return notify('没有找到合适的新搭配。可尝试解锁个别选项。')
      assign(next)
      if (s.locks.size) notify('已保留 ' + s.locks.size + ' 个锁定项', true)
      break
    }
    case 'undo':
      jumpHistory(true)
      break
    case 'redo':
      jumpHistory(false)
      break
    case 'back-stage':
      close()
      window.scrollTo(0, 0)
      break
    case 'full':
      popup(dialogs.expanded(s))
      enrichStage(modal, s.recipe, s.flatPreview, s.pack)
      break
    case 'lang':
      s.lang = arg as Language
      render()
      if (modal.open) popup(dialogs.mobilePanel(s))
      break
    case 'see-issues': {
      s.showChecks = true
      const review = (modal.open ? modal : root).querySelector<HTMLDetailsElement>('.checks')!
      review.open = true
      review.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      break
    }
    case 'revert-edits':
      assign({ ...r, edit: undefined })
      if (modal.open) popup(dialogs.mobilePanel(s))
      break
    case 'fix-all':
    case 'fix': {
      const n = fixSome(r, s.locks, cmd === 'fix' ? problems(r)[i] : undefined)
      if (JSON.stringify(n) === JSON.stringify(r)) return notify('关联选项已锁定，可以先解锁再调整。')
      assign(n)
      if (modal.open) popup(dialogs.mobilePanel(s))
      notify('已调整，可撤销')
      break
    }
    case 'open-prompt':
      popup(dialogs.mobilePanel(s))
      break
    case 'expand-prompt':
      openEditor()
      break
    case 'continue-draft': {
      const entry = visibleDrafts[i]
      if (!entry) break
      if (!drafts.entries.includes(entry)) {
        showLibrary()
        notify('这份改稿已经另存，列表已更新。')
        break
      }
      navigate('studio')
      const base = entry.base
      assign(structuredClone(base.recipe), true, base.language, base.locks)
      openEditor()
      break
    }
    case 'trash-draft': {
      const entry = visibleDrafts[i]
      if (!entry) break
      popup(
        dialogs.body(
          '删除临时改稿',
          `<div class="pop-text"><p>删除「${esc(entry.title || '未命名改稿')}」后无法恢复。已保存的方案会保留。</p><div class="row gap">${btn('library', '保留改稿', '', 'plain flex1') + btn('discard-draft/' + i, '删除改稿', 'trash-2', 'dark flex1')}</div></div>`,
        ),
      )
      break
    }
    case 'discard-draft':
      drafts.remove(visibleDrafts[i])
      syncDraftFlag()
      showLibrary()
      break
    case 'options':
      popup(dialogs.copyOptions())
      break
    case 'download':
      saveData(textExport(r, s.lang), 'text/plain;charset=utf-8', 'FrameCue-' + s.lang + '.txt')
      break
    case 'copy':
      void copy(prompt(r, s.lang).positive, '已复制' + languageNames[s.lang] + '提示词')
      break
    case 'copy-negative':
      void copy(prompt(r, s.lang).negative)
      break
    case 'copy-all':
      void copy(textExport(r, s.lang))
      break
    case 'apply-edit':
    case 'save-edit':
      await saveEdited(cmd === 'save-edit')
      break
    case 'tag-toggle':
      tokens[i].active = !tokens[i].active
      refreshTags()
      break
    case 'tag-dedupe':
      for (const token of tokens) if (token.duplicate) token.active = false
      refreshTags()
      break
    case 'tag-inc':
    case 'tag-dec':
      tokens[i].weight = Math.min(
        2,
        Math.max(0.1, Math.round(tokens[i].weight * 10 + (cmd === 'tag-inc' ? 1 : -1)) / 10),
      )
      refreshTags()
      break
    case 'read-tags':
      refreshTags(true)
      break
    case 'edited':
    case 'edited-both': {
      let str = modal.querySelector<HTMLTextAreaElement>('#edited-prompt')!.value
      if (cmd === 'edited-both')
        str +=
          '\n\n' +
          (s.lang === 'zh' ? '负面提示词' : 'Negative prompt') +
          '\n' +
          modal.querySelector<HTMLTextAreaElement>('#edited-negative')!.value
      void copy(str)
      break
    }
    case 'save': {
      const draft = drafts.find(r, s.lang)
      popup(
        dialogs.naming(
          r,
          s.lang,
          s.locks.size,
          s.pendingEdit,
          draft?.applied ? draft.title : s.source?.title,
        ),
      )
      break
    }
    case 'compare':
      if (!s.compare) {
        s.compare = selectedVersion(s)
        render()
        notify('已固定为 A。换一套搭配后，点「对比方案」。')
      } else showComparison()
      break
    case 'unpin':
      s.compare = undefined
      close()
      render()
      break
    case 'use-a':
      if (s.compare) {
        const item = s.compare
        s.compare = selectedVersion(s)
        close()
        loadVersion(item, false)
      }
      break
    case 'library':
      showLibrary()
      break
    case 'retry-cards': {
      if (s.packState !== 'error') break
      loadCollection(true)
      if (modal.querySelector('#search-book')) openBook(0, bookQuery)
      else if (modal.querySelector('#search-pack')) openGallery(gallery, true)
      break
    }
    case 'load-cards':
      installCards?.()
      openGallery(gallery, true)
      break
    case 'book-source':
      inStudioBook = arg === 'studio'
      openBook()
      break
    case 'guide-proof': {
      inStudioBook = true
      const index = arg === '430' ? 429 : 412
      const item = catalog().recipeBook![index]
      bookQuery = String(index + 1)
      bookScroll = bookPosition = 0
      prepareBook(item, index)
      break
    }
    case 'quick-book':
    case 'book':
      if (!modal.querySelector('.book-dialog')) inStudioBook = false
      openBook()
      break
    case 'book-dressed':
      openBook(0, '含布景')
      break
    case 'book-new':
      openBook(0, '本期新增')
      break
    case 'book-samples':
    case 'book-photos':
      openBook(0, cmd === 'book-samples' ? '有样片' : '千问实测')
      break
    case 'find-look': {
      inStudioBook = extra === 'studio'
      const item = bookState().pack?.recipeBook?.[i]
      if (item) {
        bookQuery = String(bookNumber(item, i))
        bookScroll = bookPosition = 0
        showBookItem(item, i)
      }
      break
    }
    case 'book-page':
      openBook(i, bookQuery)
      break
    case 'book-view': {
      const item = bookState().pack?.recipeBook?.[i]
      bookScroll = sheetScroller('.mix-scroll')?.scrollTop || 0
      if (item) showBookItem(item, i)
      break
    }
    case 'book-back':
      openBook(bookPosition, bookQuery)
      sheetScroller('.mix-scroll')!.scrollTop = bookScroll
      break
    case 'book-use':
    case 'book-copy': {
      if (!modal.querySelector('.book-dialog,.mix-detail')) inStudioBook = false
      const item = bookState().pack?.recipeBook?.[i]
      if (item) {
        const lang = savedLanguage(item, s.lang)
        if (cmd === 'book-copy')
          void copy(prompt(item.recipe, lang).positive, '已复制' + languageNames[lang] + '提示词')
        else {
          navigate('studio')
          s.mode = 'auto'
          const locks =
            item.locks ??
            (s.pack?.addon?.recipeBook ? [...new Set([...s.locks, ...s.pack.defaultLocks])] : undefined)
          assign(
            sourceRecipe({ ...item.recipe, basedOn: bookNumber(item, i) }),
            true,
            lang,
            locks,
            item.shot ? item : undefined,
          )
          notify(
            item.shot && capabilities.has('photo') ? camera.recall(item.shot) : '已采用 ' + item.title,
            true,
          )
        }
      }
      break
    }
    case 'book-export': {
      const book = bookState().pack?.recipeBook
      if (book?.length) saveFile(book)
      break
    }
    case 'saved-page':
      savedPage(i)
      break
    case 'borrow-view':
    case 'recipe-only':
    case 'resume':
    case 'load': {
      const item = saved[i]
      if (!item) return
      if (item.orbit && cmd !== 'recipe-only') {
        restoreCamera(item, cmd === 'borrow-view')
        break
      }
      navigate('studio')
      loadVersion(item, true)
      break
    }
    case 'compare-saved':
      page = 'studio'
      s.compare = { ...structuredClone(saved[i]), language: savedLanguage(saved[i], s.lang) }
      render()
      showComparison()
      break
    case 'remove': {
      const target = saved[i]
      if (!target) break
      popup(
        dialogs.body(
          '删除方案',
          `<div class="pop-text"><p>将从本机删除「${esc(target.title)}」。</p><div class="row gap">${btn('library', '取消', '', 'plain flex1') + btn('confirm-delete/' + i, '删除', '', 'primary flex1')}</div></div>`,
        ),
      )
      deleteTarget = target
      break
    }
    case 'confirm-delete': {
      const target = deleteTarget,
        dialog = modal.firstElementChild
      if (!target) break
      deleteTarget = undefined
      if (await store((list) => removeSaved(list, target))) saving.forget(target)
      syncCount()
      if (dialog === modal.firstElementChild) {
        render()
        showLibrary()
      }
      break
    }
    case 'current-json':
      saveFile([selectedVersion(s)])
      break
    case 'export-one':
      saveFile([saved[i]])
      break
    case 'export':
      saveFile(recipes.read())
      break
    case 'import':
      choose('.json,application/json', importSaved)
      break
    case 'choose-pack':
      choose('.zip,application/zip', importPack)
      break
    case 'selection':
      popup(dialogs.selection(s))
      break
    case 'book-result':
    case 'example': {
      const bookSample =
        !!modal.querySelector('.mix-detail') && inStudioBook && !!s.pack?.addon?.recipeBook
      const ex = (bookSample ? catalog() : s.pack)?.examples[i]
      if (ex) {
        navigate('studio')
        s.mode = 'auto'
        assign(
          bookSample ? sourceRecipe(ex.recipe) : structuredClone(ex.recipe),
          true,
          ex.recipe.edit?.lang ?? s.lang,
          [...new Set([...s.locks, ...(s.pack?.defaultLocks ?? [])])],
          ex.shot ? { title: ex.title, recipe: ex.recipe, shot: ex.shot } : undefined,
        )
        if (cmd === 'book-result') plan.showExample(ex)
        if (ex.shot && capabilities.has('photo')) notify(camera.recall(ex.shot), true)
      }
      break
    }
    case 'unload':
      s.pack?.close()
      s.pack = studioLibrary()
      render()
      showLibrary()
      notify('已释放图卡图片，已选文字仍保留')
      break
    case 'builtin': {
      close()
      page = 'studio'
      s.section = arg === 'pose' ? 2 : arg === 'scene' ? 3 : arg === 'outfit' ? 1 : 0
      if (arg === 'pose') assign(applyPose(r, Number(extra), s.locks))
      else set(arg as Part, Number(extra))
      break
    }
    case 'extras':
      openGallery(arg as Extend | 'all')
      break
    case 'extras-tab':
      group = ''
      gallery = arg as Extend | 'all'
      updateGallery()
      break
    case 'shelf':
      shelf = arg as Shelf
      group = ''
      updateGallery()
      break
    case 'fav':
      toggleFavorite(i)
      break
    case 'keyword':
      search = search === decodeURIComponent(arg) ? '' : decodeURIComponent(arg)
      updateGallery()
      break
    case 'gallery-reset':
      search = group = ''
      updateGallery()
      break
    case 'gallery-all':
      openGallery('all')
      break
    case 'gallery-page':
      galleryScroll = 0
      galleryPage = i
      openGallery(gallery, true)
      break
    case 'detail-selected':
    case 'detail': {
      if (cmd === 'detail') {
        const view = sheetScroller('.catalog-scroll')
        if (view) galleryScroll = view.scrollTop
      }
      const t = s.pack?.entries[i]
      if (t && s.pack) popup(dialogs.entry(t, i, s.pack, cmd === 'detail-selected'))
      break
    }
    case 'back-gallery':
      openGallery(gallery, true)
      break
    case 'apply-look': {
      const look = s.pack?.looks[i]
      if (look) {
        const base = s.pack?.examples.some((x) => x.recipe.note === r.note) ? { ...r, note: '' } : r
        const next = selectLook(base, look)
        navigate('studio')
        assign(next)
        notify('已匹配穿搭、动作和场景')
      }
      break
    }
    case 'apply-entry': {
      const item = s.pack?.entries[i]
      if (item) {
        const base =
          s.pack?.examples.some((x) => x.recipe.note === r.note) && !['face', 'hair'].includes(item.kind)
            ? { ...r, note: '' }
            : r
        const n = selectEntry(base, item)
        s.section = { face: 0, hair: 0, outfit: 1, pose: 2, scene: 3 }[item.kind]
        navigate('studio')
        assign(n)
        notify('采用图卡文字，构图按相近轮廓展示')
      }
      break
    }
    default:
      scanAction(cmd, i)
  }
}
document.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLButtonElement>('button[data-do]')
  if (!b || b.disabled) return
  dispatch(b.dataset.do!)
})
document.addEventListener('submit', async (e) => {
  e.preventDefault()
  const form = e.target as HTMLFormElement
  const name = String(new FormData(form).get('name') || '').trim()
  if (form.dataset.form === 'seed') {
    if (!name) return notify('请填一个灵感批次')
    inspire(ideas.mode, name)
  } else if (form.dataset.form === 'save') {
    if (!name) return notify('请输入方案名称')
    const item = selectedVersion(s, name)
    if (unsafeText(item)) return notify('内容疑似含有密钥或控制字符，请先检查。')
    const submit = form.querySelector<HTMLButtonElement>('button[type=submit]')!
    if (submit.disabled) return
    submit.disabled = true
    submit.textContent = '保存中…'
    const ok = await appendSaved(item)
    submit.textContent = '保存到我的方案'
    submit.disabled = false
    if (!ok) return
    if (!recipes.temporary && item.language) {
      const draft = drafts.find(item.recipe, item.language)
      if (draft?.applied) drafts.remove(draft)
    }
    if (!form.isConnected) {
      syncCount()
      return
    }
    close()
    render()
    if (!recipes.temporary) notify(ok === 'exists' ? '相同的方案已经保存。' : '已保存到我的方案')
  } else if (form.dataset.form === 'subject') {
    close()
    assign({ ...s.recipe, subject: name, edit: s.recipe.subject === name ? s.recipe.edit : undefined })
  }
})
document.addEventListener(
  'toggle',
  (e) => {
    const el = e.target as HTMLElement
    if (!(el instanceof HTMLDetailsElement) || !el.isConnected) return
    if (el.classList.contains('neg')) s.negative = el.open
    if (el.classList.contains('checks')) s.showChecks = el.open
  },
  true,
)
document.addEventListener('change', (e) => {
  const el = e.target as HTMLSelectElement | HTMLInputElement
  if (el.id.startsWith('plan-')) return plan.edit(el)
  if (el.dataset.field) set(el.dataset.field as Part, Number(el.value))
  if (el.hasAttribute('data-ratio')) pickRatio(Number(el.value))
  if (el.id === 'pack-topic') {
    group = el.value
    galleryScroll = galleryPage = 0
    openGallery(gallery, true)
  }
  const d = scan.d
  if (!d || page !== 'scan') return
  if (el.id === 'person') {
    selectPerson(d, Number(el.value))
    syncScan()
    render()
    return
  }
  if (
    !(el instanceof HTMLInputElement) ||
    !el.matches('[data-box],#use-gesture,#use-color,#draw-pose,#draw-boxes')
  )
    return
  if (el.dataset.box != null) {
    d.enabled[Number(el.dataset.box)] = el.checked
    el.closest('.found')?.classList.toggle('omitted', !el.checked)
  }
  if (el.id === 'use-gesture') d.gesture = el.checked
  if (el.id === 'use-color') d.color = el.checked
  if (el.id === 'draw-pose') d.drawPose = el.checked
  if (el.id === 'draw-boxes') d.drawBoxes = el.checked
  syncScan()
})
// Update just the feedback and leave the focused textarea and its undo stack alone.
function refreshReview() {
  const tmp = document.createElement('template')
  tmp.innerHTML = inspector(s)
  for (const selector of ['.checks', '.ins-top .actions']) {
    const node = tmp.content.querySelector(selector)!
    document
      .querySelectorAll('.inspector ' + selector)
      .forEach((el) => el.replaceWith(node.cloneNode(true)))
  }
  const indicator = root.querySelector('[data-do="open-prompt"]')
  if (indicator) indicator.outerHTML = mobilePrompt(s)
  paintIcons()
}
document.addEventListener('focusin', (e) => {
  const el = e.target as HTMLElement
  if (el.hasAttribute('data-note')) el.dataset.fresh = 'yes'
})
document.addEventListener('input', (e) => {
  const el = e.target as HTMLInputElement | HTMLTextAreaElement
  if (el.id === 'plan-text') return plan.edit(el)
  if (el.hasAttribute('data-note')) {
    if (el.dataset.fresh) {
      historyPush()
      delete el.dataset.fresh
      const redo = root.querySelector<HTMLButtonElement>('[data-do=redo]')
      if (redo) {
        redo.disabled = true
        redo.classList.add('disabled')
      }
      const undo = root.querySelector<HTMLButtonElement>('[data-do=undo]')
      if (undo) {
        undo.disabled = false
        undo.classList.remove('disabled')
      }
    }
    s.recipe.note = el.value
    s.source = undefined
    if (s.recipe.edit) {
      delete s.recipe.edit
      notify('补充描述将按搭配重新生成文字。撤销可恢复手改稿。')
    }
    if (remember) storeSession(s)
    syncDraftFlag()
    document.querySelectorAll<HTMLTextAreaElement>('[data-note]').forEach((other) => {
      if (el !== other) other.value = el.value
    })
    refreshReview()
  }
  if (el.id.startsWith('edited-')) trackEdits()
  if (el.id === 'edited-prompt' && modal.querySelector('#tags-tools .token-list'))
    refreshTags(false, true)
  if (el.id === 'search-book' && !(e as InputEvent).isComposing) openBook(0, el.value, true)
  if (el.id === 'search-saved' && !(e as InputEvent).isComposing) savedPage()
  if (el.id === 'search-pack' && !(e as InputEvent).isComposing) {
    search = el.value
    galleryScroll = galleryPage = 0
    openGallery(gallery, true, true)
  }
  if (page !== 'scan' || !scan.d || !el.matches('#caption,#movement,#additional,[data-name]')) return
  const d = scan.d
  if (el.id === 'movement') {
    d.motionEdited = true
    d.motion = el.value
  }
  if (el.id === 'additional') d.extra = el.value
  if (el.dataset.name != null) d.names[Number(el.dataset.name)] = el.value
  if (el.id === 'caption') {
    d.description = el.value
    return
  }
  syncScan()
})
document.addEventListener('compositionend', (e) => {
  const el = e.target as HTMLInputElement
  if (el.id === 'search-book' && el.value !== bookQuery) openBook(0, el.value, true)
  if (el.id === 'search-saved') savedPage()
  if (el.id === 'search-pack' && search !== el.value) {
    search = el.value
    galleryScroll = galleryPage = 0
    openGallery(gallery, true, true)
  }
})
document.addEventListener('keydown', (e) => {
  if ((e.target as Element).id === 'fc-idea' && e.key === 'Enter' && !e.isComposing) {
    e.preventDefault()
    void dispatch('compose')
    return
  }
  if (
    document.querySelector('dialog[open]') ||
    page !== 'studio' ||
    (e.target as Element).matches('input, textarea, select, [contenteditable]')
  )
    return
  if (
    surface() === 'glass' &&
    !e.isComposing &&
    (e.metaKey || e.ctrlKey) &&
    !e.altKey &&
    !e.shiftKey &&
    e.key.toLowerCase() === 'k'
  ) {
    e.preventDefault()
    void dispatch('find-tool')
    return
  }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
    e.preventDefault()
    void dispatch('save')
    return
  }
  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
    e.preventDefault()
    writer()
    return
  }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
    e.preventDefault()
    jumpHistory(false)
    return
  }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault()
    jumpHistory(!e.shiftKey)
  }
})
document.addEventListener('paste', (e) => {
  if (document.querySelector('dialog:not(#modal)[open]')) return
  if (modal.open && !plan.open()) return
  const img = Array.from(e.clipboardData?.files || []).find((f) => f.type.startsWith('image/'))
  if (img) {
    e.preventDefault()
    if (plan.open()) void plan.accept(img)
    else inspectPhoto(img)
  }
})
document.addEventListener('dragover', (e) => {
  if (e.dataTransfer?.types.includes('Files')) {
    e.preventDefault()
    document.body.classList.add('dragging')
  }
})
document.addEventListener('dragleave', (e) => {
  if (!e.relatedTarget) document.body.classList.remove('dragging')
})
document.addEventListener('drop', (e) => {
  e.preventDefault()
  document.body.classList.remove('dragging')
  if (document.querySelector('dialog:not(#modal)[open]')) return
  const file = e.dataTransfer?.files[0]
  if (!file) return
  if (plan.open()) return void plan.accept(file)
  if (/\.zip$/i.test(file.name)) void importPack(file)
  else if (/\.json$/i.test(file.name)) importSaved(file)
  else if (!modal.open) inspectPhoto(file)
})
function showComparison() {
  if (!s.compare) return
  popup(dialogs.comparison(s))
  enrichTiles(modal, '.duo .duo-art', [s.compare.recipe, s.recipe], s.pack)
}
function showBookItem(item: Saved, i: number) {
  const state = bookState()
  popup(dialogs.bookDetail(state, item, i))
  enrichTiles(modal, '.mix-detail .duo-art', [item.recipe], state.pack)
}
function prepareBook(item: Saved, i: number) {
  const pos = modal.querySelector('.mix-detail .pop-text')?.scrollTop ?? 0
  const back = () => {
    showBookItem(item, i)
    const scroll = modal.querySelector('.mix-detail .pop-text')
    if (scroll) scroll.scrollTop = pos
    modal
      .querySelector<HTMLButtonElement>('[data-do="prepare-book/' + i + '"]')
      ?.focus({ preventScroll: true })
  }
  const recipe = sourceRecipe({ ...item.recipe, basedOn: bookNumber(item, i) })
  void production.fromBook(recipe, savedLanguage(item, s.lang), back)
  resumePreview = back
}
// A fragment may point to an existing local look number only.
function showLinkedLook() {
  const link = location.hash.match(/^#(look|studio)=(\d{1,3})(&view=compare)?$/)
  if (!link) return
  const [, source, id] = link
  inStudioBook = source === 'studio'
  const item = findBook(bookState().pack?.recipeBook || [], id)[0]
  if (item && link[3]) {
    bookQuery = id
    bookScroll = bookPosition = 0
    prepareBook(item.entry, item.i)
  } else if (item) void dispatch('find-look/' + item.i + '/' + source)
  else openBook(0, id)
}

// If the visitor opens the book before the manifest arrives, allow typing
// but never offer an unrelated built-in number in place of a custom look.
function refreshPackNotice() {
  if (modal.querySelector('[data-wait-book]')) openBook(bookPosition, bookQuery, true)
  else {
    const status = modal.querySelector('.pack-notice')
    if (status) status.outerHTML = dialogs.packNotice(s)
  }
}
function loadCollection(retry = false) {
  const before = s.recipe
  let interacted = retry
  s.packState = 'loading'
  const interaction = new AbortController()
  for (const event of ['pointerdown', 'keydown', 'input', 'click']) {
    document.addEventListener(
      event,
      () => {
        interacted = true
        interaction.abort()
      },
      { capture: true, signal: interaction.signal },
    )
  }
  void fetch(asset('collection/manifest.json'), { cache: 'no-store' })
    .then((r) => {
      if (!r.ok) throw Error('catalog')
      return r.json()
    })
    .then((data) => {
      if (s.pack?.addon) return
      const preload = readManifest(data)
      const install = () => {
        if (s.pack?.addon || installCards !== install) return
        installCards = undefined
        s.packState = undefined
        s.pack = studioLibrary(preload)
        camera.preload(preload)
        if (!resume && !interacted && s.recipe === before && !past.length && page === 'studio') {
          s.pack.defaultLocks.forEach((k) => s.locks.add(k))
          const compare = location.hash === '#compare' && preload.examples.find((ex) => ex.comparison)
          const first = compare || preload.examples[0]
          if (first) {
            assign(structuredClone(first.recipe), false)
            if (first.shot) camera.recall(first.shot)
          } else render()
          if (compare) plan.showExample(compare)
          else showLinkedLook()
        } else render()
        refreshPackNotice()
      }
      // Existing buttons are pinned to the card indexes they displayed.
      // A loading book has no selectable rows, so it can be hydrated in place.
      const whenIdle = () => {
        if (installCards !== install) return
        if (modal.open && !modal.querySelector('[data-wait-book]')) {
          interacted = true
          s.packState = 'ready'
          refreshPackNotice()
          modal.addEventListener('close', whenIdle, { once: true })
          return
        }
        const focused = document.activeElement
        if (
          !modal.open &&
          (focused instanceof HTMLInputElement || focused instanceof HTMLTextAreaElement)
        ) {
          interacted = true
          focused.addEventListener('blur', () => setTimeout(whenIdle, 0), { once: true })
          return
        }
        install()
      }
      installCards = install
      whenIdle()
    })
    .catch(() => {
      if (s.pack?.addon) return
      s.packState = 'error'
      installCards = undefined
      refreshPackNotice()
      notify('预载素材包没有就绪。可在搭配册重试，或通过「我的方案」导入 ZIP。')
    })
    .finally(() => interaction.abort())
}
startAppearance(root, () => configureDesk())
configureDesk()
if (resume) {
  const { item, section, flat } = resume
  s.section = section
  s.flatPreview = flat
  assign(item.recipe, false, savedLanguage(item), item.locks, item)
  if (item.shot) camera.recall(item.shot)
  if (item.plan) plan.recall(item, false)
} else render()
window.addEventListener('pagehide', () => {
  if (remember) storeSession(s)
})
void recoverSaves()
if (document.querySelector('meta[name="framecue-collection"]')) loadCollection()
else showLinkedLook()
window.addEventListener('hashchange', () => {
  if (modal.open || s.packState || page !== 'studio') return
  if (location.hash === '#compare') {
    const ex = s.pack?.addon?.examples.find((x) => x.comparison)
    if (ex) plan.showExample(ex)
  } else showLinkedLook()
})
