import { safe as esc, saveData, standalone } from './assets.ts'
import { paintIcons } from './icons.ts'
import { poses, partNames, ratios, type Part } from './catalog.ts'
import {
  change,
  applyPose,
  problems,
  fixSome,
  exportSaved,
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
import { groups, sidebar, stage, inspector, mobile, header, btn, type Workspace } from './studio.ts'
import * as dialogs from './dialogs.ts'
import { readPack, readManifest, selectEntry, shuffleWithCards, selectLook } from './packs.ts'
import { scan, analyze, scanner, mountScan, syncScan, draftText, aspect } from './scan.ts'
import { transfer } from './interpret.ts'
import { poseDocument, renderSkeleton, studioPose, fromLandmarks } from './skeleton.ts'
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
const key = 'framecue.saved.1'
const s: Workspace = {
  recipe: fromPreset(0),
  locks: new Set(),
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
let saved: Saved[] = [],
  past: Recipe[] = [],
  future: Recipe[] = []
let gallery: Extend | 'all' = 'all',
  search = '',
  group = '',
  galleryScroll = 0
let timer = 0
try {
  const data = localStorage.getItem(key)
  if (data) saved = readSaved(JSON.parse(data))
} catch {
  /* Private mode or old data. */
}
function notify(msg: string) {
  clearTimeout(timer)
  snack.textContent = msg
  snack.hidden = false
  ;(modal.open ? modal : document.body).append(snack)
  timer = window.setTimeout(() => (snack.hidden = true), 3000)
}
function store(items: Saved[]) {
  if (items.length > 100) {
    notify('最多保存 100 套，请先导出并整理方案。')
    return false
  }
  saved = items
  try {
    if (saved.length) localStorage.setItem(key, exportSaved(saved))
    else localStorage.removeItem(key)
    return true
  } catch {
    notify('浏览器不允许保存，暂存在本页。请导出 JSON 备份。')
    return false
  }
}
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
  const sel = document.activeElement?.getAttribute('data-do')
  const old = [...root.querySelectorAll('.scrolling')].map((x) => x.scrollTop)
  s.undo = past.length > 0
  s.redo = future.length > 0
  root.innerHTML =
    header(page, saved.length) +
    (page === 'studio'
      ? `<main class="desk"><aside class="card library" aria-label="选款">${sidebar(s)}</aside><section class="stage card" aria-label="效果预览">${stage(s)}</section><section class="inspector card" aria-label="提示词">${inspector(s)}</section></main>${mobile(s)}`
      : scanner())
  if (page === 'scan') mountScan()
  paintIcons()
  if (!reset) {
    root.querySelectorAll('.scrolling').forEach((el, i) => (el.scrollTop = old[i] || 0))
    if (sel) {
      const el = root.querySelector<HTMLButtonElement>(`[data-do="${CSS.escape(sel)}"]`)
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
  s.mode = 'auto'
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
    assign({ ...s.recipe, ratio: i })
    if (i !== 0) {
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
function openGallery(kind: Extend | 'all', keep = false, focus = false) {
  gallery = kind
  if (!keep) {
    search = ''
    group = ''
    galleryScroll = 0
  }
  popup(dialogs.gallery(s, kind, search, group))
  const view = modal.querySelector('.pop-text')
  if (view) view.scrollTop = galleryScroll
  if (focus) {
    const input = modal.querySelector<HTMLInputElement>('#search-pack')
    input?.focus()
    input?.setSelectionRange(search.length, search.length)
  }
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
  void analyze(file, () => {
    if (page === 'scan') render(true)
  })
}
async function importSaved(file: File) {
  try {
    if (file.size > 2 * 1024 * 1024) throw Error('方案文件最大为 2 MB')
    const items = readSaved(JSON.parse(await file.text()))
    if (saved.length + items.length > 100) throw Error('导入后将超过 100 套，请先整理现有方案。')
    const ok = store([...items, ...saved])
    render()
    popup(dialogs.library(s, saved))
    if (ok) notify('已导入 ' + items.length + ' 套方案')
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
    s.pack = next
    render()
    popup(dialogs.library(s, saved))
    notify('已加载 ' + next.entries.length + ' 张图卡')
  } catch {
    notify('素材包无法读取，请检查 ZIP、manifest.json 和图片。')
  }
}
async function copy(text: string) {
  if (!text.trim()) {
    notify('暂无可复制的内容')
    return
  }
  try {
    if (!navigator.clipboard?.writeText) throw Error()
    await navigator.clipboard.writeText(text)
  } catch {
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
  notify('已复制到剪贴板')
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

function dispatch(todo: string) {
  const [cmd, arg, extra] = todo.split('/')
  const i = Number(arg),
    r = s.recipe
  switch (cmd) {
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
    case 'bones-json':
      saveData(JSON.stringify(bones(), null, 2), 'application/json', 'FrameCue-pose.json')
      break
    case 'bones-png':
      modal.querySelector<HTMLCanvasElement>('.bones canvas')?.toBlob((file) => {
        if (file) saveData(file, 'image/png', 'FrameCue-pose.png')
      })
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
            `<div class="pop-text opts">${['LICENSE', 'NOTICE.md', 'licenses/Apache-2.0.txt', 'licenses/Lucide.txt', 'licenses/Fflate.txt'].map((n) => `<a href="./${n}" target="_blank" rel="noopener">${n}</a>`).join('')}</div>`,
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
      s.mode = arg === 'diagram' ? 'diagram' : 'sample'
      render()
      break
    case 'grid':
      s.showGrid = !s.showGrid
      render()
      break
    case 'preset': {
      const next = fromPreset(i)
      next.ratio = r.ratio
      next.note = s.pack?.examples.some((x) => x.recipe.note === r.note) ? '' : r.note
      next.subject = r.subject
      assign(next)
      break
    }
    case 'random': {
      if (s.locks.size === Object.keys(r.parts).length + 1)
        return notify('所有选项都已锁定，请先解锁一项。')
      const base = s.pack?.examples.some((x) => x.recipe.note === r.note) ? { ...r, note: '' } : r
      const pick = () => (s.pack ? shuffleWithCards(base, s.pack, s.locks) : shuffle(base, s.locks))
      let next = pick()
      for (let q = 0; q < 12 && JSON.stringify(next) === JSON.stringify(r); q++) next = pick()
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
    case 'fix': {
      const n = fixSome(r, s.locks, problems(r)[i])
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
      popup(dialogs.library(s, saved))
      break
    case 'load':
      navigate('studio')
      assign(structuredClone(saved[i].recipe))
      notify('已载入方案')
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
      store(saved.filter((_, index) => index !== i))
      render()
      popup(dialogs.library(s, saved))
      break
    case 'current-json':
      saveFile([{ title: titleFor(r), recipe: r }])
      break
    case 'export-one':
      saveFile([saved[i]])
      break
    case 'export':
      saveFile(saved)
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
        s.pack?.defaultLocks.forEach((k) => s.locks.add(k))
        assign(structuredClone(ex.recipe))
      }
      break
    }
    case 'unload':
      s.pack?.close()
      s.pack = undefined
      render()
      popup(dialogs.library(s, saved))
      notify('已释放图卡图片，已选文字仍保留')
      break
    case 'builtin': {
      close()
      s.section = arg === 'pose' ? 2 : arg === 'scene' ? 3 : arg === 'outfit' ? 1 : 0
      if (arg === 'pose') assign(applyPose(r, Number(extra), s.locks))
      else set(arg as Part, Number(extra))
      break
    }
    case 'extras':
      openGallery(arg as Extend | 'all')
      break
    case 'detail': {
      galleryScroll = modal.querySelector('.pop-text')?.scrollTop || 0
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
document.addEventListener('submit', (e) => {
  e.preventDefault()
  const form = e.target as HTMLFormElement
  const name = String(new FormData(form).get('name') || '').trim()
  if (form.dataset.form === 'save') {
    if (!name) return notify('请输入方案名称')
    const ok = store([{ title: name, recipe: structuredClone(s.recipe) }, ...saved])
    close()
    render()
    if (ok) notify('已保存到我的方案')
  } else if (form.dataset.form === 'subject') {
    close()
    assign({ ...s.recipe, subject: name })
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
  if (el.dataset.field) set(el.dataset.field as Part, Number(el.value))
  if (el.hasAttribute('data-ratio')) pickRatio(Number(el.value))
  if (el.id === 'pack-topic') {
    group = el.value
    galleryScroll = 0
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
document.addEventListener('focusin', (e) => {
  const el = e.target as HTMLElement
  if (el.id === 'note') el.dataset.fresh = 'yes'
})
document.addEventListener('input', (e) => {
  const el = e.target as HTMLInputElement | HTMLTextAreaElement
  if (el.id === 'note') {
    if (el.dataset.fresh) {
      historyPush()
      delete el.dataset.fresh
      const undo = root.querySelector<HTMLButtonElement>('[data-do=undo]')
      if (undo) {
        undo.disabled = false
        undo.classList.remove('disabled')
      }
    }
    s.recipe.note = el.value
    document.querySelectorAll<HTMLTextAreaElement>('#note').forEach((other) => {
      if (el !== other) other.value = el.value
    })
  }
  if (el.id === 'search-pack' && !(e as InputEvent).isComposing) {
    search = el.value
    galleryScroll = 0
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
document.addEventListener('keydown', (e) => {
  if (modal.open || page !== 'studio' || (e.target as Element).matches('input, textarea, select')) return
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault()
    jumpHistory(!e.shiftKey)
  }
})
document.addEventListener('paste', (e) => {
  if (modal.open) return
  const img = Array.from(e.clipboardData?.files || []).find((f) => f.type.startsWith('image/'))
  if (img) {
    e.preventDefault()
    inspectPhoto(img)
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
  if (/\.zip$/i.test(file.name)) void importPack(file)
  else if (/\.json$/i.test(file.name)) importSaved(file)
  else if (!modal.open) inspectPhoto(file)
})
render()

// Optional local installations can opt in to a preloaded pack. The server
// exposes only the named manifest assets when --collection is explicitly used.
if (document.querySelector('meta[name="framecue-collection"]')) {
  const before = s.recipe
  void fetch('./collection/manifest.json', { cache: 'no-store' })
    .then((r) => {
      if (!r.ok) throw Error('catalog')
      return r.json()
    })
    .then((data) => {
      if (s.pack) return
      s.pack = readManifest(data)
      if (s.recipe === before && !past.length && s.pack.examples[0] && page === 'studio') {
        s.pack.defaultLocks.forEach((k) => s.locks.add(k))
        assign(structuredClone(s.pack.examples[0].recipe), false)
      } else render()
    })
    .catch(() => notify('预载素材包没有就绪，可以通过「我的方案」导入 ZIP。'))
}
