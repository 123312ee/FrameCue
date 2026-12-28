import { asset, safe as esc, saveData, standalone } from './assets.ts'
import { paintIcons } from './icons.ts'
import { createCamera } from './camera.ts'
import { createPlan } from './plan.ts'
import { capabilities } from './shoot.ts'
import { poses, partNames, ratios, type Part } from './catalog.ts'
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
  type Saved,
  type Recipe,
  type Extend,
  type Lock,
  type Language,
} from './engine.ts'
import {
  groups,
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
import { recipes, hearts, removeSaved } from './storage.ts'
import { catalog, favoriteKey, type Shelf } from './library.ts'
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
import { scan, analyze, scanner, mountScan, syncScan, draftText, aspect } from './scan.ts'
import { transfer } from './interpret.ts'
import { binaryPose, poseDocument, renderSkeleton, studioPose, fromLandmarks } from './skeleton.ts'
function bones() {
  if (page === 'scan' && scan.report && scan.d && scan.canvas) {
    return poseDocument(
      fromLandmarks(scan.report.poses[scan.d.person]),
      scan.canvas.width,
      scan.canvas.height,
    )
  }
  return studioPose(s.recipe)
}

const root = document.querySelector<HTMLDivElement>('#app')!
const modal = document.querySelector<HTMLDialogElement>('#modal')!
const snack = document.querySelector<HTMLElement>('#snack')!

const s: Workspace = {
  recipe: fromPreset(0),
  locks: new Set(),
  pack: catalog(),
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
  past: Recipe[] = [],
  future: Recipe[] = []
let gallery: Extend | 'all' = 'all',
  search = '',
  group = '',
  galleryScroll = 0,
  shelf: Shelf = 'all',
  galleryPage = 0
let fitting: Fitting,
  ideas: Batch,
  tokens: Token[] = []
let timer = 0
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
  scan: () => (page === 'scan' ? { text: draftText(), canvas: scan.canvas } : undefined),
})
function notify(msg: string) {
  clearTimeout(timer)
  snack.textContent = msg
  snack.hidden = false
  ;(modal.open ? modal : document.body).append(snack)
  timer = window.setTimeout(() => (snack.hidden = true), 3000)
}
function showLibrary() {
  saved = recipes.read()
  popup(dialogs.library(s, saved, recipes.temporary))
}
let bookQuery = '',
  bookPosition = 0,
  bookScroll = 0
function openBook(position = 0, query = '', typing = false) {
  bookQuery = query
  bookPosition = position
  const html = dialogs.book(s, query, position)
  if (typing && modal.querySelector('#search-book')) {
    const template = document.createElement('template')
    template.innerHTML = html
    for (const item of ['.book-head small', '.mix-scroll', '.mix-foot']) {
      modal.querySelector(item)?.replaceWith(template.content.querySelector(item)!)
    }
    paintIcons()
  } else popup(html)
}
function savedPage(page = 0) {
  const box = modal.querySelector('#saved-results')
  const field = modal.querySelector<HTMLInputElement>('#search-saved')
  if (!box || !field) return
  box.innerHTML = dialogs.savedResults(s, saved, field.value, page)
  paintIcons()
  const scroller = modal.querySelector('.pop-text')
  if (scroller) scroller.scrollTop = 0
}
async function store(edit: (items: Saved[]) => Saved[]) {
  try {
    saved = await recipes.update(edit)
    if (recipes.temporary) notify('暂存在本页，请在「我的方案」里导出全部备份。')
    return true
  } catch (err) {
    notify((err as Error).message)
    return false
  }
}
async function saveShot(input: Saved) {
  const item = readSaved({ format: 'framecue/1', items: [input] })[0]
  let added = false
  if (
    await store((list) => {
      if (list.some((x) => x.shot && JSON.stringify(x) === JSON.stringify(item))) return list
      added = true
      return [item, ...list]
    })
  ) {
    syncCount()
    if (!recipes.temporary)
      notify(added ? '已保存到「我的方案」，图片请另存 PNG' : '此搭配与试拍参数已经保存')
  }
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
  if (!e.key || e.key === recipes.key) syncCount()
  if (!e.key || e.key === hearts.key) {
    s.favorites = new Set(hearts.read())
    if (modal.querySelector('#search-pack')) {
      galleryScroll = modal.querySelector('.catalog-scroll')?.scrollTop || 0
      openGallery(gallery, true, true)
    }
  }
})
function close() {
  document.body.append(snack)
  if (modal.open) modal.close()
  modal.replaceChildren()
  document.body.classList.remove('popup-open')
}
function popup(html: string) {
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
  close()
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
function render(reset = false) {
  const active = document.activeElement
  const focus =
    active && root.contains(active)
      ? ['data-do', 'data-field', 'data-ratio'].find((attr) => active.hasAttribute(attr))
      : undefined
  const sel = focus ? `[${focus}="${CSS.escape(active!.getAttribute(focus)!)}"]` : ''
  const old = [...root.querySelectorAll('.scrolling')].map((x) => x.scrollTop)
  s.undo = past.length > 0
  s.redo = future.length > 0
  root.innerHTML =
    header(page, recipes.read().length) +
    (page === 'studio'
      ? `<main class="desk"><aside class="card library" aria-label="选款">${sidebar(s)}</aside><section class="stage card" aria-label="效果预览">${stage(s)}</section><section class="inspector card" aria-label="提示词">${inspector(s)}</section></main>${mobile(s)}`
      : scanner())
  if (page === 'scan') mountScan()
  camera.badge()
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
function historyPush() {
  past.push(structuredClone(s.recipe))
  if (past.length > 60) past.shift()
  future = []
}
function assign(n: Recipe, record = true) {
  if (record && JSON.stringify(n) !== JSON.stringify(s.recipe)) historyPush()
  s.recipe = n
  const preset = matchingPreset(n)
  s.camera = preset < 0 ? n.parts.scene : preset
  const pose = matchingPose(n)
  if (pose >= 0 && s.poseFilter !== '全部') s.poseFilter = poses[pose].group
  if (s.mode !== 'board') s.mode = 'auto'
  render()
}
function jumpHistory(back: boolean) {
  const src = back ? past : future,
    dst = back ? future : past
  if (!src.length) return
  dst.push(s.recipe)
  assign(src.pop()!, false)
}
function set(k: Part, i: number) {
  if (k === 'prop')
    return assign(useProp(s.recipe, i, new Set([...s.locks].filter((v) => v !== 'prop'))))
  const values: Partial<Recipe['parts']> = { [k]: i }
  if (k === 'face' && !s.locks.has('hair')) values.hair = i
  if (k === 'scene' && !s.locks.has('light')) values.light = i
  assign(change(s.recipe, values))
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
  const view = modal.querySelector('.catalog-scroll')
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
      galleryScroll = modal.querySelector('.catalog-scroll')?.scrollTop || 0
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
  const scroll = same ? modal.querySelector('.fit-main')?.scrollTop : 0
  const prev = same ? document.activeElement?.getAttribute('data-do') : null
  popup(styling(s, fitting))
  if (scroll) modal.querySelector('.fit-main')!.scrollTop = scroll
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
  else if (!dirty) area.value = renderTags(tokens)
  box.innerHTML = tagTools(tokens, dirty)
  paintIcons()
  if (last && box.querySelector('.token-list')) box.querySelector('.token-list')!.scrollTop = last
  if (prev)
    box
      .querySelector<HTMLButtonElement>('button[data-do="' + CSS.escape(prev) + '"]')
      ?.focus({ preventScroll: true })
}
async function saveEdited() {
  const val = (id: string) => modal.querySelector<HTMLInputElement>('#edited-' + id)!.value
  const title = val('name').trim(),
    positive = val('prompt'),
    negative = val('negative')
  if (!positive.trim() || !title) return notify('请填好名称和正向提示词')
  if (positive.length > 8000 || negative.length > 3000)
    return notify('正向提示词请控制在 8000 字内，负面提示词最多 3000 字。')
  const recipe = { ...structuredClone(s.recipe), edit: { lang: s.lang, positive, negative } }
  if (!(await store((list) => [{ title, recipe: structuredClone(recipe) }, ...list]))) return
  close()
  assign(recipe)
  if (!recipes.temporary) notify('已另存手改稿，原方案未被覆盖')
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
  plan.clearSource()
  void analyze(file, () => {
    if (page === 'scan') render(true)
  })
}
async function importSaved(file: File) {
  try {
    if (file.size > maxBackupMiB * 1024 * 1024) throw Error(`方案文件最大为 ${maxBackupMiB} MiB`)
    const items = readSaved(JSON.parse(await file.text()))
    if (!(await store((list) => [...items, ...list]))) return
    render()
    showLibrary()
    if (!recipes.temporary) notify('已导入 ' + items.length + ' 套方案')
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
    s.pack = catalog(next)
    render()
    showLibrary()
    notify('已加载 ' + next.entries.length + ' 张图卡')
  } catch {
    notify('素材包无法读取，请检查 ZIP、manifest.json 和图片。')
  }
}
async function copy(text: string, message = '已复制到剪贴板', current: () => boolean = () => true) {
  if (!text.trim()) {
    notify('暂无可复制的内容')
    return
  }
  try {
    if (!navigator.clipboard?.writeText) throw Error()
    await navigator.clipboard.writeText(text)
  } catch {
    if (!current()) return
    const field = document.createElement('textarea')
    field.value = text
    field.style.cssText = 'position:fixed;opacity:0;left:0;top:0'
    ;(modal.open ? modal : document.body).append(field)
    field.focus()
    field.select()
    let ok = false
    try {
      ok = document.execCommand('copy')
    } catch {}
    field.remove()
    if (!ok) {
      popup(
        dialogs.body(
          '请选中并复制',
          `<div class="pop-text"><textarea id="manual-copy" rows="12" readonly>${esc(text)}</textarea><p>浏览器限制了剪贴板权限，文字已选中，可以长按复制。</p></div>`,
        ),
      )
      modal.querySelector<HTMLTextAreaElement>('#manual-copy')?.select()
      return
    }
  }
  if (current()) notify(message)
}
function scanAction(cmd: string, index: number) {
  switch (cmd) {
    case 'choose':
      choose('image/jpeg,image/png,image/webp,image/avif', inspectPhoto)
      break
    case 'sample':
      inspectPhoto(index)
      break
    case 'clear-scan':
      if (!scan.busy) {
        plan.clearSource()
        Object.assign(scan, { canvas: undefined, report: undefined, d: undefined, error: '', title: '' })
        render()
      }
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

async function dispatch(todo: string) {
  const [cmd, arg, extra] = todo.split('/')
  const i = Number(arg),
    r = s.recipe
  switch (cmd) {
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
      popup(dialogs.help())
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
            `<div class="pop-text opts">${['LICENSE', 'NOTICE.md', 'licenses/Apache-2.0.txt', 'licenses/Lucide.txt', 'licenses/Fflate.txt', 'licenses/Scenes.md', 'licenses/Scenes.json'].map((n) => `<a href="./${n}" target="_blank" rel="noopener">${n}</a>`).join('')}</div>`,
          ),
        )
      break
    case 'subject':
      popup(dialogs.subject(r))
      break
    case 'section':
      s.section = i
      render(true)
      break
    case 'goto':
      close()
      s.section = [0, 1, 2, 3, 4][i]
      render(true)
      root.querySelector('.library')?.scrollIntoView({ block: 'nearest' })
      break
    case 'lock': {
      const k = arg as Lock
      if (s.locks.has(k)) s.locks.delete(k)
      else s.locks.add(k)
      render()
      notify((s.locks.has(k) ? '随机时保留' : '已解锁') + (k === 'ratio' ? '画幅' : partNames[k]))
      break
    }
    case 'lockgroup': {
      const ks = groups[s.section].keys,
        unlock = ks.every((k) => s.locks.has(k))
      ks.forEach((k) => (unlock ? s.locks.delete(k) : s.locks.add(k)))
      render()
      notify(unlock ? '已解锁本组' : '随机时保留本组选择')
      break
    }
    case 'clearlocks':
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
    case 'mode':
      s.mode = arg === 'diagram' ? 'diagram' : arg === 'board' ? 'board' : 'sample'
      render()
      break
    case 'grid':
      s.showGrid = !s.showGrid
      render()
      break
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
      s.locks = fitting.locks
      assign(n)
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
      saveFile(ideas.list.map((recipe, i) => ({ recipe, title: variantTitle(recipe, i) })))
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
      if (JSON.stringify(next) === JSON.stringify(r))
        return notify('没有找到合适的新搭配。可尝试解锁个别选项。')
      assign(next)
      if (s.locks.size) notify('已保留 ' + s.locks.size + ' 个锁定项')
      break
    }
    case 'undo':
      jumpHistory(true)
      break
    case 'redo':
      jumpHistory(false)
      break
    case 'full':
      popup(dialogs.expanded(s))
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
      popup(dialogs.writing(s))
      refreshTags(true)
      break
    case 'options':
      popup(dialogs.copyOptions())
      break
    case 'download':
      saveData(textExport(r, s.lang), 'text/plain;charset=utf-8', 'FrameCue-' + s.lang + '.txt')
      break
    case 'copy':
      void copy(prompt(r, s.lang).positive)
      break
    case 'copy-negative':
      void copy(prompt(r, s.lang).negative)
      break
    case 'copy-all':
      void copy(textExport(r, s.lang))
      break
    case 'save-edit':
      saveEdited()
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
    case 'save':
      popup(dialogs.naming(r))
      break
    case 'compare':
      if (!s.compare) {
        s.compare = structuredClone(r)
        render()
        notify('已固定为 A。换一套搭配后，点「对比方案」。')
      } else popup(dialogs.comparison(s))
      break
    case 'unpin':
      s.compare = undefined
      close()
      render()
      break
    case 'use-a':
      if (s.compare) {
        const n = s.compare
        s.compare = r
        close()
        assign(n)
      }
      break
    case 'library':
      showLibrary()
      break
    case 'book':
      openBook()
      break
    case 'book-page':
      openBook(i, bookQuery)
      break
    case 'book-view': {
      const item = s.pack?.recipeBook?.[i]
      bookScroll = modal.querySelector('.mix-scroll')?.scrollTop || 0
      if (item) popup(dialogs.bookDetail(s, item, i))
      break
    }
    case 'book-back':
      openBook(bookPosition, bookQuery)
      modal.querySelector('.mix-scroll')!.scrollTop = bookScroll
      break
    case 'book-use':
    case 'book-copy': {
      const item = s.pack?.recipeBook?.[i]
      if (item) {
        if (cmd === 'book-copy') void copy(prompt(item.recipe, s.lang).positive)
        else {
          navigate('studio')
          s.mode = 'auto'
          if (s.pack?.addon?.recipeBook) s.pack.defaultLocks.forEach((k) => s.locks.add(k))
          assign(structuredClone(item.recipe))
          notify(item.shot ? camera.recall(item.shot) : '已采用 ' + item.title)
        }
      }
      break
    }
    case 'book-export':
      if (s.pack?.recipeBook?.length) saveFile(s.pack.recipeBook)
      break
    case 'saved-page':
      savedPage(i)
      break
    case 'load':
      s.lang = saved[i].recipe.edit?.lang || s.lang
      navigate('studio')
      assign(structuredClone(saved[i].recipe))
      notify(saved[i].shot ? camera.recall(saved[i].shot!) : '已载入方案')
      break
    case 'compare-saved':
      page = 'studio'
      s.compare = structuredClone(saved[i].recipe)
      render()
      popup(dialogs.comparison(s))
      break
    case 'remove':
      popup(
        dialogs.body(
          '删除方案',
          `<div class="pop-text"><p>将从本机删除「${esc(saved[i].title)}」。</p><div class="row gap">${btn('library', '取消', '', 'plain flex1') + btn('confirm-delete/' + i, '删除', '', 'primary flex1')}</div></div>`,
        ),
      )
      break
    case 'confirm-delete':
      {
        const target = saved[i]
        await store((list) => removeSaved(list, target))
      }
      render()
      showLibrary()
      break
    case 'current-json':
      saveFile([{ title: titleFor(r), recipe: r }])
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
    case 'example': {
      const ex = s.pack?.examples[i]
      if (ex) {
        navigate('studio')
        s.mode = 'auto'
        s.pack?.defaultLocks.forEach((k) => s.locks.add(k))
        assign(structuredClone(ex.recipe))
        if (ex.shot && capabilities.has('photo')) notify(camera.recall(ex.shot))
      }
      break
    }
    case 'unload':
      s.pack?.close()
      s.pack = catalog()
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
    case 'detail': {
      galleryScroll = modal.querySelector('.catalog-scroll')?.scrollTop || 0
      const t = s.pack?.entries[i]
      if (t && s.pack) popup(dialogs.entry(t, i, s.pack))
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
    if (!name) return notify('请填一个组合编号')
    inspire(ideas.mode, name)
  } else if (form.dataset.form === 'save') {
    if (!name) return notify('请输入方案名称')
    const recipe = structuredClone(s.recipe)
    if (!(await store((list) => [{ title: name, recipe }, ...list]))) return
    close()
    render()
    if (!recipes.temporary) notify('已保存到我的方案')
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
    d.person = Number(el.value)
    d.motionEdited = false
    syncScan()
    render()
    return
  }
  if (!(el instanceof HTMLInputElement)) return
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
    if (s.recipe.edit) delete s.recipe.edit
    document.querySelectorAll<HTMLTextAreaElement>('[data-note]').forEach((other) => {
      if (el !== other) other.value = el.value
    })
    refreshReview()
  }
  if (el.id === 'edited-prompt' && modal.querySelector('#tags-tools .token-list'))
    refreshTags(false, true)
  if (el.id === 'search-book' && !(e as InputEvent).isComposing) openBook(0, el.value, true)
  if (el.id === 'search-saved' && !(e as InputEvent).isComposing) savedPage()
  if (el.id === 'search-pack' && !(e as InputEvent).isComposing) {
    search = el.value
    galleryScroll = galleryPage = 0
    openGallery(gallery, true, true)
  }
  if (page !== 'scan' || !scan.d) return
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
  if (modal.open || page !== 'studio' || (e.target as Element).matches('input, textarea, select')) return
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault()
    jumpHistory(!e.shiftKey)
  }
})
document.addEventListener('paste', (e) => {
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
  const file = e.dataTransfer?.files[0]
  if (!file) return
  if (plan.open()) return void plan.accept(file)
  if (/\.zip$/i.test(file.name)) void importPack(file)
  else if (/\.json$/i.test(file.name)) importSaved(file)
  else if (!modal.open) inspectPhoto(file)
})
render()

// Optional local installations can opt in to a preloaded pack. The server
// exposes only the named manifest assets when --collection is explicitly used.
if (document.querySelector('meta[name="framecue-collection"]')) {
  const before = s.recipe
  let interacted = false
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
      // A pack changes all gallery indices. Keep the currently displayed cards
      // and camera input stable until the visitor dismisses the current dialog.
      const install = () => {
        if (s.pack?.addon) return
        if (modal.open) {
          interacted = true
          modal.addEventListener('close', install, { once: true })
          return
        }
        const focused = document.activeElement
        if (focused instanceof HTMLInputElement || focused instanceof HTMLTextAreaElement) {
          interacted = true
          focused.addEventListener('blur', () => setTimeout(install, 0), { once: true })
          return
        }
        s.pack = catalog(preload)
        camera.preload(preload)
        if (
          !interacted &&
          s.recipe === before &&
          !past.length &&
          s.pack.addon?.examples[0] &&
          page === 'studio'
        ) {
          s.pack.defaultLocks.forEach((k) => s.locks.add(k))
          // A shareable fragment can open the first packaged comparison.
          // No prompts, settings or external URLs are accepted from a link.
          const compare =
            location.hash === '#compare' && s.pack.addon.examples.find((ex) => ex.comparison)
          const first = compare || s.pack.addon.examples[0]
          assign(structuredClone(first.recipe), false)
          if (first.shot) camera.recall(first.shot)
          if (compare) plan.showExample(compare)
        } else render()
      }
      install()
    })
    .catch(() => notify('预载素材包没有就绪，可以通过「我的方案」导入 ZIP。'))
    .finally(() => interaction.abort())
}
