import { openPortraits, portraitGesture, portraitAnchor } from './portraits.ts'
import { visibleShots, lookInputs } from './visible-shots.ts'
import { fittingRoom } from './fitting-room.ts'
import type { OrbitMeshes } from './sample-view.ts'
import { makeCompare, focusButtons, stepSelection } from './focus-actions.ts'
import { anchorFor, differences, editingLens, sourceFor } from './editing-view.ts'
import {
  acceptResult,
  selectedResult,
  clearResult,
  resultCanvas,
  describeResult,
  selectedAt,
} from './result-layer.ts'
import type { GalleryTransfer } from './local-pose.ts'
import { openPlans, planAnchor, savedPlanArt, showSavedPlans } from './shoot-plan-view.ts'
import { openGallery } from './template-view.ts'
import { casts, castFor, isStudy } from './phone.ts'
import { drawModel, loadPictures, modelAt, photoKey } from './model-photo.ts'
import { mismatchedReference } from './template-order.ts'
import { cutout } from './cutout.ts'
import { withCast } from './cast.ts'
import { withPlaces } from './places.ts'
import { $, btn, mini, select, segment, dialog, panel, copy, toast } from './ui.ts'
import { fields, ratios, presets, type Part } from './catalog.ts'
import { safe, asset, cell, saveData } from './assets.ts'
import {
  option,
  fromPreset,
  type Recipe,
  type Language,
  languageNames,
  matchingPreset,
  titleFor,
  change,
  problems,
  fixSome,
  readSaved,
  exportSaved,
  readRecipe,
} from './engine.ts'
import { currentCloset, lockSlot, changeCloset, type Piece, type ClosetSlot } from './closet.ts'
import { slotNames, eveningPieces } from './closet-catalog.ts'
import { openLookBook } from './capsule-book.ts'
import { type LookRow, appliedLook } from './capsule-links.ts'
import { imageDraft } from './generation-draft.ts'
import {
  imageRoutes,
  instruction,
  serializeTask,
  requireModel,
  qwenConfig,
  planKeys,
  type PlanKey,
} from './token-plan.ts'
import { poseName, direction, shotChecks } from './direction.ts'
import { readPack, readManifest, identifyExample } from './packs.ts'
import { catalog, bookExample, bookNumber, findBook, findRecipes } from './library.ts'
import { visualFor } from './board.ts'
import { views, downloadReference } from './shisei.ts'
import { type Trait } from './portrait.ts'
import { type AtmosKey } from './setting.ts'
import {
  zones,
  applyCapsule,
  wearing,
  eveningLooks,
  swapPiece,
  targetLabel,
  type Zone,
  type Target,
} from './mixes.ts'
import { type RigPart, type Dial, mirrorEdits, resetPart, hasLockedAnkle } from './rig-edits.ts'
import { withEdits, clearAdjustments, readGesture, gestureFile } from './rig-import.ts'
import { editPiece, tune } from './tune.ts'
import {
  shelf,
  garmentStrip,
  targetMenu,
  regionPicks,
  lookArt,
  zoneIcons,
  tile,
  type Shelf,
} from './shelf.ts'
import { Studio, surprise, fixed, nightBatch } from './workspace.ts'
import {
  exampleFor,
  paint,
  cancelPaint,
  compose,
  pins,
  startLens,
  rotate,
  dragJoint,
  savedCamera,
  type Shot,
  type Frame,
  type Mode,
} from './stage.ts'

const regular = new Studio(false)
let privateSession: Studio | undefined
let app = regular
const reference = () => modelAt(photoKey(app.r), app.night)
function defaultReference(ref = reference()) {
  return ref && !ref.approximate && !mismatchedReference(photoKey(app.r), ref) ? 'cut' : 'model'
}
const still = () => mode === 'photo' || mode === 'cut' || mode === 'result'
const comparison = () => (!app.night ? sourceFor(app.work, app.pack) : undefined)
// A user-selected working view takes precedence over automatic photo previews.
const workingViews = new WeakMap<Studio, Mode>()
let scenic = false,
  originalFrame: boolean | undefined
type DisplayMode = Mode | 'cut' | 'result'
let mode: DisplayMode = 'photo',
  frame: Frame
let page: ReturnType<typeof shelf>['rows'] = []
let editedPiece: (() => Piece) | undefined
let currentPiece: Piece | undefined
let mobilePane = 'choose'
const root = $('#app')
root.innerHTML =
  '<header id="top"></header><main><aside id="left" class="panel"><nav id="tabs"></nav><div id="shelf"></div></aside><section id="center"><div id="viewbar"></div><div id="mat"><div id="paper"><div id="image"></div><div id="handles"></div><small id="label"></small></div><div id="retouch"></div></div><div id="dock"></div></section><aside id="right" class="panel"></aside></main><nav id="mobile"></nav>'
const paper = $('#paper')
const lastTarget = new WeakMap<Studio, string>()
let returnScroll: { shelf: number; list: number; left: number; page: number } | undefined
function originalLook() {
  const source = comparison()
  if (source)
    return { draw: source.draw, title: '原参考 · ' + source.title + ' · ' + selectedAt(source.pickedAt) }
  const m = reference()
  if (m?.frame && !m.approximate)
    return {
      draw: () => drawModel({ ...m, url: m.frame!, original: true }, app.r, app.pack, false),
      title: '动作参考 · ' + m.name,
    }
  return undefined
}
const peek = makeCompare(paper, originalLook)
const fitting = fittingRoom(() => {
  viewbar()
  redraw()
})
function restoredMode(): DisplayMode {
  const working = workingViews.get(app)
  if (working) return working
  const ref = comparison()
  return ref && !ref.matched && ref.changes.some((k) => k !== '文稿') ? 'model' : 'photo'
}
const brand =
  '<svg class="logo" aria-hidden="true" viewBox="0 0 34 34"><rect width="34" height="34" rx="10" fill="currentColor"/><path stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" fill="none" d="M8 13V9q0-1 1-1h5m6 0h5q1 0 1 1v4M8 21v4q0 1 1 1h5m6 0h5q1 0 1-1v-4"/><circle cx="17" cy="17" r="4" fill="white"/></svg>'
const modeNames = {
  cut: '模特动作参考',
  photo: '参考样片',
  result: '生成结果',
  model: '3D 构图',
  bones: '骨架',
  depth: '深度',
}
const plain = (text: string) => '<p class="caption">' + safe(text) + '</p>'
const json = (val: unknown, name: string) =>
  saveData(
    typeof val === 'string' ? val : JSON.stringify(val, null, 2),
    'application/json',
    'FrameCue-' + name + '.json',
  )
const toggleDark = () => document.documentElement.classList.toggle('dark')
try {
  if (localStorage.getItem('framecue.core.theme') === 'dark') toggleDark()
} catch {}
function head() {
  const { night, past, future, saved } = app
  document.documentElement.classList.toggle('night', night)
  $('#top').innerHTML =
    '<div class="brand">' +
    brand +
    'FrameCue</div><div class="paths">' +
    btn('templates', night ? '私房模板' : '模板', 'Sparkles', 'library-link') +
    (night
      ? btn('portraits', '真人动作参考', 'Camera', 'quiet') +
        btn('plans', '拍摄方案', 'Aperture', 'quiet')
      : '') +
    btn('saved', '我的方案', 'FolderOpen', 'quiet') +
    btn('book', night ? '私房搭配' : '搭配册', 'BookOpen', 'quiet') +
    btn('import', '导入', 'Upload', 'quiet') +
    '</div><div class="mainact">' +
    btn('gate', night ? '返回日常' : '成人专区', night ? 'LockOpen' : 'Lock', 'adult') +
    mini(
      'theme',
      '切换明暗',
      document.documentElement.classList.contains('dark') ? 'Sun' : 'Moon',
      'theme',
    ) +
    mini('help', '使用说明', 'CircleHelp', 'help') +
    btn('save', '保存方案', 'Bookmark', 'primary', true, 'data-count="' + saved.length + '"') +
    '</div>'
  $('#mobile').innerHTML =
    segment('pane', { choose: '搭配', prompt: '提示词' }, mobilePane) +
    mini('undo', '撤销', 'Undo2', '', !past.length ? 'disabled' : '') +
    mini('redo', '重做', 'Redo2', '', !future.length ? 'disabled' : '') +
    btn('copy', '复制', 'Copy', 'primary')
  root.dataset.pane = mobilePane
}
let shelfRender: ReturnType<typeof visibleShots> | undefined
function drawShelf(reset = false, scroll = reset ? 0 : ($('#grid')?.scrollTop ?? 0)) {
  const s = app.s
  const left = $('#left')
  const focused = $<HTMLInputElement>('#filter')
  const typing = focused && document.activeElement === focused
  const caret = focused?.selectionStart ?? 0
  const context = { s, r: app.r, pack: app.pack, night: app.night, locks: app.locks, hearts: app.hearts }
  const result = shelf(context)
  page = result.rows
  $('#tabs').innerHTML = Object.entries(zones)
    .map(([k, v]) =>
      btn(
        'zone:' + k,
        v,
        zoneIcons[k as Zone],
        k === s.zone ? 'on' : '',
        true,
        'aria-pressed="' + (k === s.zone) + '"',
      ),
    )
    .join('')
  shelfRender?.close()
  shelfRender = undefined
  $('#shelf').innerHTML = result.content
  if (page.some((x) => x.capsule) && !root.classList.contains('focus')) {
    shelfRender = visibleShots($('#grid'), app.pack, 24)
    shelfRender.show(
      lookInputs(
        page.flatMap((c) => (c.capsule ? [c.capsule] : [])),
        app,
        248,
      ),
    )
  }
  left.dataset.zone = s.zone
  if (typing && !reset && $('#filter')) {
    const input = $<HTMLInputElement>('#filter')
    input.focus({ preventScroll: true })
    input.setSelectionRange(caret, caret)
  }
  if (scroll) $('#grid').scrollTop = scroll
}
function viewbar() {
  const { r, s } = app
  const source = comparison()
  const result = selectedResult(app)
  const photo = source || exampleFor(app.work, app.pack)
  const person = reference()
  if (mode === 'result' && !result) mode = 'model'
  if (mode === 'photo' && !photo) mode = defaultReference(person)
  if (mode === 'cut' && !person) mode = photo ? 'photo' : 'model'
  const modes = {
    ...(photo && { photo: '原参考' }),
    ...(person && { cut: '模特' }),
    model: '3D',
    bones: '骨架',
    depth: '深度',
    ...(result && { result: '结果' }),
  }
  $('#viewbar').innerHTML =
    '<div class="pair">' +
    select('ratio', '画幅', ratios, r.ratio, 'inline') +
    select(
      'part:frame',
      '景别',
      fields.frame.map((f) => f.name),
      r.parts.frame,
      'inline',
    ) +
    '</div>' +
    segment('mode', modes, mode) +
    '<div class="pair">' +
    mini('pins', '拖动关节', 'Move3D', s.showPins ? 'on' : '') +
    mini('camera', '调整机位', 'Camera', app.work.orbit ? 'on' : '') +
    mini('focus', '放大预览', root.classList.contains('focus') ? 'Minimize' : 'Maximize') +
    '</div>'
  const [a, b] = app.work.orbit
    ? [app.work.orbit.width, app.work.orbit.height]
    : ratios[r.ratio].split(':').map(Number)
  paper.style.setProperty('--ar', String(a / b))
  const cut = mode === 'cut' && person
  const raw = cut && cut.frame && (originalFrame ?? cut.prefer)
  const diff = source?.changes.length ? source.changes.join('、') + '已改' : ''
  const showingResult = mode === 'result' && result
  const oldResult = result && !showingResult && describeResult(result, app.work).includes('旧结果')
  const label = $('#label')
  const fittingStatus = mode === 'model' && !app.night ? fitting.hint(r) : ''
  label.textContent = cut
    ? [cut.name, raw ? '原景' : '抠图', '仅示意动作'].join(' · ')
    : showingResult
      ? '生成结果 · ' + describeResult(showingResult, app.work)
      : mode === 'photo'
        ? [
            source?.matched === false ? '原参考' : '参考样片',
            source?.title.split(' ')[0],
            diff,
            source ? '选于 ' + selectedAt(source.pickedAt) : '',
          ]
            .filter(Boolean)
            .join(' · ')
        : [
            fittingStatus || modeNames[mode],
            diff || (s.showPins ? '拖动关节' : '拖动旋转'),
            oldResult ? '成图未更新' : '',
          ]
            .filter(Boolean)
            .join(' · ')
  label.dataset.view = mode
  label.title = label.textContent
  $('#retouch').innerHTML =
    (showingResult ? btn('clearResult', '移出画布', 'X', 'snip') : '') +
    (source && !showingResult ? btn('referenceInfo', '来源', undefined, 'snip ref-info') : '') +
    (cut && cut.frame ? btn('raw', raw ? '看抠图' : '看原景', undefined, 'snip') : '') +
    (cut && !raw && !cut.original
      ? mini('scenic', scenic ? '切换纯色' : '放入当前场景', 'Image', scenic ? 'on' : '')
      : '') +
    btn('cutout', '换参考', 'UserRound', 'snip')
  paper.classList.toggle('turnable', !still())
}
function thumbnails() {
  const { r, pack, night } = app
  const shot = matchingPreset(r)
  const sample = identifyExample(r, pack)
  const thumb = (i: number, t: string, art: string, active: boolean) =>
    '<button data-act="sample:' +
    i +
    '" aria-label="' +
    safe(t) +
    '" title="' +
    safe(t) +
    '" aria-pressed="' +
    active +
    '">' +
    art +
    '</button>'
  if (night)
    return eveningLooks
      .map((l, i) => ({ l, i }))
      .filter(
        ({ l }) =>
          isStudy(l.pose) && (castFor(photoKey(r)) < 0 || castFor(l.pose) === castFor(photoKey(r))),
      )
      .map(({ l, i }) =>
        thumb(i, l.name, lookArt(true, i), wearing(r, l) && r.custom.pose?.code === 'FC2-' + l.pose),
      )
      .join('')
  return (
    presets
      .map((_, i) =>
        thumb(
          i,
          titleFor(fromPreset(i)),
          tile(
            i ? cell('stories', i - 1) : { url: asset('assets/coast.png'), cols: 1, rows: 1, index: 0 },
            '',
            0.75,
          ),
          shot === i,
        ),
      )
      .join('') +
    pack.examples
      .map((x, i) => thumb(i + presets.length, x.title, tile(x.photo, '', x.photo.aspect), x === sample))
      .join('')
  )
}
let dayStrip: { pack: Studio['pack']; element: HTMLElement } | undefined
function dock(pos = $('#strip')?.scrollLeft || 0) {
  const cast = app.night ? castFor(photoKey(app.r)) : -1
  const tools =
    '<div class="bar">' +
    mini('undo', '撤销 Ctrl+Z', 'Undo2', '', app.past.length ? '' : 'disabled') +
    mini('redo', '重做 Ctrl+Y', 'Redo2', '', app.future.length ? '' : 'disabled') +
    '<i></i>' +
    btn('shuffle', '换一套', 'Shuffle', 'subtle') +
    btn('adjust', '调动作', 'Move3D', 'quiet') +
    btn('worn', '改穿搭', 'Shirt', 'quiet') +
    '</div>' +
    (root.classList.contains('focus') ? focusButtons(app, !!originalLook()) : '')
  // The day strip depends only on the pack. Keep focus and horizontal scroll
  // while editing. A private cast, workspace switch or new pack builds its own.
  if (!app.night && dayStrip?.pack === app.pack && dayStrip.element.isConnected) {
    const strip = dayStrip.element
    const preset = matchingPreset(app.r)
    const example = identifyExample(app.r, app.pack)
    for (const [i, button] of Array.from(strip.children).entries()) {
      const active =
        i < presets.length ? i === preset : app.pack.examples[i - presets.length] === example
      if (button.getAttribute('aria-pressed') !== String(active))
        button.setAttribute('aria-pressed', String(active))
    }
    while (strip.nextElementSibling) strip.nextElementSibling.remove()
    strip.insertAdjacentHTML('afterend', tools)
  } else {
    $('#dock').innerHTML =
      (cast >= 0
        ? '<div class="cast-bar"><button data-act="templates:cast">' +
          safe(casts[cast]) +
          ' · 查看全部</button>' +
          btn('sameCast', '同人换动作', 'Shuffle', 'plain') +
          '</div>'
        : '') +
      '<div id="strip">' +
      thumbnails() +
      '</div>' +
      tools
    const strip = $('#strip')
    dayStrip = app.night ? undefined : { pack: app.pack, element: strip }
    if (pos) strip.scrollLeft = pos
  }
  peek.bind(document.querySelector<HTMLButtonElement>('.focus-actions [data-act="peek"]'))
}
const photoDrafts = new WeakSet<Studio>()
function activeDraft(lang: Language) {
  const draft = frame.text(lang)
  const brief = photoDrafts.has(app) && lang !== 'sd' && !draft.edited
  return {
    positive: brief ? draft.photo : draft.positive,
    negative: draft.negative,
    edited: draft.edited,
    brief,
  }
}
function promptPane(old = $('#promptBody')?.scrollTop || 0) {
  const { r, locks, lang } = app
  const { positive, negative, edited, brief } = activeDraft(lang)
  const parts: Record<Zone, string> = {
    face: option(r, 'face').name + ' · ' + option(r, 'hair').name,
    outfit: option(r, 'outfit').name,
    pose: poseName(r),
    scene: option(r, 'scene').name,
  }
  const fixes = problems(r)
  const line = Object.entries(parts)
    .map(([key, name]) => {
      const k = key as Zone,
        locked = locks.has(k)
      return (
        '<div class="part">' +
        btn('zone:' + k, name, zoneIcons[k], 'part-name') +
        mini(
          'lock:' + k,
          (locked ? '解锁' : '换搭时锁定') + zones[k],
          locked ? 'Lock' : 'LockOpen',
          locked ? 'on' : '',
          'aria-pressed="' + locked + '"',
        ) +
        '</div>'
      )
    })
    .join('')
  $('#right').innerHTML =
    '<div id="selection"><div class="line"><h2>当前搭配</h2><div class="pair">' +
    (!app.night ? btn('fitting', '试装对照', 'Shirt', 'plain') : '') +
    btn('worn', '编辑单品', 'SlidersHorizontal', 'plain') +
    '</div></div>' +
    line +
    garmentStrip(Object.values(currentCloset(r).pieces), true) +
    '</div>' +
    (fixes.length
      ? btn('fixes', fixes.length + ' 项建议 · ' + fixes[0].title, 'CircleHelp', 'fixes')
      : '') +
    '<div class="line"><h2>提示词</h2><div class="pair">' +
    mini('edit', '编辑提示词', 'PenLine') +
    mini('export', '导出控制图和方案', 'Download') +
    '</div></div>' +
    segment('lang', languageNames, lang) +
    '<div class="line status"><small>' +
    (edited ? '手动稿' : brief ? '摄影稿' : r.rich ? '专业稿' : '简洁') +
    ' · ' +
    positive.length +
    ' 字符</small><span>' +
    (!edited && lang !== 'sd' ? btn('brief', brief ? '看专业稿' : '看摄影稿', undefined, 'plain') : '') +
    (brief
      ? ''
      : btn('detail', edited ? '恢复自动' : r.rich ? '精简' : '展开细节', undefined, 'plain')) +
    '</span>' +
    '</div>' +
    '<div id="promptBody" tabindex="0">' +
    safe(positive)
      .split(/\n\n+/)
      .map((x) => '<p>' + x + '</p>')
      .join('') +
    (negative
      ? '<details><summary>负面提示词</summary><p>' +
        safe(negative) +
        '</p>' +
        btn('negative', '复制负面词', 'Copy', 'plain') +
        '</details>'
      : '') +
    '</div>' +
    '<div class="actions">' +
    (bridge()
      ? btn('local', '按当前编辑试拍', 'Aperture', 'secondary')
      : btn('export:options', '导出生成素材', 'Download', 'secondary')) +
    btn('copy', '复制提示词', 'Copy', 'primary') +
    '</div>'
  if (old) $('#promptBody').scrollTop = old
}
let raf = 0
let previewId = 0
const blinkFrames = [0, 0.52, 1, 0.48]
function redraw(quick?: Shot, blink = -1, meshes?: OrbitMeshes) {
  if (peek.visible) peek.hide()
  cancelAnimationFrame(raf)
  const id = ++previewId
  const current = quick ? undefined : frame
  const selected = app.s
  raf = requestAnimationFrame(async () => {
    try {
      const f = current ?? compose(quick!, app.pack, 380, true, meshes)
      const person = !quick && mode === 'cut' && reference()
      const source = !quick && mode === 'photo' && comparison()
      const result = !quick && mode === 'result' && selectedResult(app)
      const attempt = !app.night && mode === 'model' && fitting.hint(f.work.recipe)
      const fitted = attempt ? await fitting.preview(f, blinkFrames[blink] ?? 0) : undefined
      if (id !== previewId) return
      if (attempt && !fitted && !quick && attempt !== fitting.hint(f.work.recipe)) viewbar()
      const visual =
        fitted ||
        (result
          ? await resultCanvas(result)
          : source
            ? await source.draw()
            : person
              ? await drawModel(
                  person.frame && (originalFrame ?? person.prefer)
                    ? { ...person, url: person.frame, original: true }
                    : person,
                  f.work.recipe,
                  app.pack,
                  scenic,
                )
              : await paint(
                  f,
                  mode === 'cut' || mode === 'result' || (quick && mode === 'photo') ? 'model' : mode,
                  !!quick,
                ))
      if (!visual || id !== previewId) return
      if (fitted && blink >= 0)
        window.setTimeout(() => {
          if (id === previewId) redraw(undefined, blink + 1 < blinkFrames.length ? blink + 1 : -1)
        }, 85)
      visual.setAttribute('aria-label', modeNames[mode])
      $('#image').replaceChildren(visual)
      $('#handles').innerHTML = selected.showPins && !still() ? pins(f.guide(), selected.joint) : ''
    } catch (error) {
      if (id !== previewId) return
      $('#image').textContent = '预览未加载，请更换取景'
      toast(error)
    }
  })
}
function render(reset = false) {
  // Read all scroll offsets together, before replacing any panel.
  const list = reset ? 0 : ($('#grid')?.scrollTop ?? 0)
  const strip = $('#strip')?.scrollLeft || 0
  const body = $('#promptBody')?.scrollTop || 0
  head()
  drawShelf(reset, list)
  viewbar()
  dock(strip)
  promptPane(body)
  redraw()
  if (app.notice) {
    toast(app.notice)
    app.notice = ''
  }
}
function prepare(work = app.work, quick = false) {
  return compose(
    work,
    app.pack,
    quick ? 380 : Math.min(1120, Math.max(820, Math.round(innerHeight * devicePixelRatio))),
  )
}
type Preview = 'photo' | 'model'
function updatePreview(before: Shot, preview?: Preview) {
  const changedPose = photoKey(before.recipe) !== photoKey(app.r)
  if (changedPose) originalFrame = undefined
  if (preview === 'photo') app.s.showPins = false
  if (mode === 'result' && before !== app.work) mode = 'model'
  if (workingViews.has(app) || app.s.showPins) return
  if (preview === 'model') {
    if (still()) mode = 'model'
    return
  }
  if (
    still() &&
    preview !== 'photo' &&
    !exampleFor(app.work, app.pack) &&
    differences(before, app.work).some((k) => k !== '文稿')
  )
    mode = 'model'
  else if (preview === 'photo') mode = 'photo'
  else if (changedPose && mode === 'cut') mode = 'model'
}
function apply(shot: Shot, keepEdit = false, preview?: Preview) {
  const previous = app.r.edit
  const before = app.work
  if (!keepEdit && shot.recipe.edit) shot = { ...shot, recipe: { ...shot.recipe, edit: undefined } }
  if (!app.night) {
    const ref =
      preview === 'photo'
        ? anchorFor(shot, app.pack)
        : (shot.reference ?? before.reference ?? anchorFor(before, app.pack))
    if (ref) shot = { ...shot, reference: ref }
  }
  // Validate the final shot before committing so one undo step always includes
  // its actual lens, draft, and comparison source.
  const updated = prepare(shot)
  const changed = app.commit(shot, keepEdit)
  if (changed) fitting.changed()
  if (changed && previous && !keepEdit) toast('已按新搭配更新提示词，撤销可找回手动稿')
  frame = updated
  updatePreview(before, preview)
  render()
}
function use(r: Recipe, resetLens = false, keepEdit = false, preview?: Preview) {
  apply(
    { recipe: r, orbit: resetLens ? undefined : editingLens(app.work, r, app.pack) },
    keepEdit,
    preview,
  )
}
function resetFilters(s: Shelf) {
  s.page = 0
  s.group = ''
  s.search = ''
  s.favorites = false
}
function choose(zone: Zone, sub?: string) {
  const { s } = app
  mobilePane = 'choose'
  root.dataset.pane = mobilePane
  s.zone = zone
  if (sub) s.sub[zone] = sub
  resetFilters(s)
  if (zone === 'pose' && s.sub.pose === 'adjust') {
    s.showPins = true
    if (still()) mode = 'model'
  } else s.showPins = false
  head()
  drawShelf(true)
  viewbar()
  redraw()
}
function switchWorkspace(night: boolean) {
  dialog().close()
  endGesture(false)
  cancelPaint()
  clearTimeout(typingDelay)
  const snack = $('#snack')
  if (snack.popover) snack.hidePopover()
  snack.hidden = true
  snack.textContent = ''
  if (night && !privateSession) {
    privateSession = new Studio(true)
    const start = eveningLooks.find((l) => l.pose === 'EP01')
    if (start && modelAt(start.pose, true))
      privateSession.work = { recipe: applyCapsule(privateSession.r, start) }
  }
  fitting.close()
  app = night ? privateSession! : regular
  frame = prepare()
  mobilePane = 'choose'
  mode = app.s.showPins ? 'model' : restoredMode()
  scenic = false
  originalFrame = undefined
  if (night) restorePictures()
  root.classList.remove('focus')
  returnScroll = undefined
  $('#image').replaceChildren()
  $('#handles').replaceChildren()
  $('#promptBody').scrollTop = 0
  $('#strip').scrollLeft = 0
  $('body').dataset.workspace = night ? 'private' : 'regular'
  render(true)
}
function selectSample(i: number) {
  const { pack, r, night } = app
  if (night) {
    use(applyCapsule(r, eveningLooks[i], app.locks), !app.locks.has('pose'))
  } else {
    const ex = pack.examples[i - presets.length]
    const recipe = { ...(ex?.recipe ?? fromPreset(i)), rich: r.rich }
    apply({ recipe, orbit: ex?.orbit }, true, 'photo')
  }
}
function slider(key: string, title: string, v: number, lo: number, hi: number) {
  return (
    '<label class="slider"><span>' +
    title +
    '</span><input type="range" aria-label="' +
    title +
    '" data-lens="' +
    key +
    '" min="' +
    lo +
    '" max="' +
    hi +
    '" value="' +
    v +
    '"><output>' +
    Math.round(v) +
    '</output></label>'
  )
}
function cameraPanel() {
  const lens = startLens(frame)
  panel(
    '取景与机位',
    select(
      'part:angle',
      '机位预设',
      fields.angle.map((f) => f.name),
      app.r.parts.angle,
    ) +
      slider('yaw', '水平角度', lens.yaw, -180, 180) +
      slider('pitch', '俯仰角度', lens.pitch, -40, 90) +
      slider('zoom', '缩放 %', lens.zoom * 100, 55, 300) +
      slider('panX', '水平偏移 %', lens.panX * 100, -45, 45) +
      slider('panY', '垂直偏移 %', lens.panY * 100, -45, 45) +
      plain('也可在 3D 画面上拖动旋转，按 Shift 拖动平移。机位用于提示词和导出图。') +
      (!app.night ? btn('fitting', '海边开衫 · 试装对照与本机 GLB', 'Shirt', 'plain') : ''),
    btn('center', '恢复机位', 'RotateCcw') + btn('lens', '使用机位', 'Check', 'primary'),
  )
}
function draftEditor() {
  const d = activeDraft(app.lang)
  panel(
    '提示词编辑',
    '<label>补充画面细节<textarea id="extra" rows="2" maxlength="600" placeholder="写下场景细节、材质、光线等">' +
      safe(app.r.note) +
      '</textarea></label>' +
      btn('extend', '按搭配和补充重新组词', 'WandSparkles', 'plain') +
      '<label>正面提示词<textarea rows="9" id="positive" maxlength="8000">' +
      safe(d.positive) +
      '</textarea></label><label>负面提示词<textarea rows="3" id="negative" maxlength="3000">' +
      safe(d.negative) +
      '</textarea></label>' +
      select(
        'enhance',
        '润色范围',
        {
          all: '整张画面',
          person: '人物',
          wardrobe: '服装与材质',
          pose: '动作和手势',
          scene: '环境物品',
          camera: '光线和镜头',
        },
        'all',
      ) +
      plain('润色只追加细节，保存前可直接修改。更换搭配会重新组词，撤销可找回手动稿。'),
    btn('writer', '本地润色', 'Sparkles', 'secondary') +
      btn('applyText', '保存手动稿', 'Check', 'primary'),
    'wide',
  )
}
let variations: Shot[] = []
async function vary(k: Mix = 'all') {
  const { r, pack, night, locks } = app
  const locked = locks.has('pose') || hasLockedAnkle(r) || k === 'scene' || k === 'outfit'
  const choices = night ? nightBatch(r, locks, k) : batch(r, pack, fixed(locks), randomSeed(), k).list
  variations = choices.map((c) => ({
    recipe: night ? c : respectPins(r, c),
    orbit: locked ? app.work.orbit : undefined,
  }))
  const grid = variations
    .map(({ recipe }, i) =>
      btn(
        'accept:' + i,
        k === 'pose' ? poseName(recipe) : option(recipe, k === 'scene' ? 'scene' : 'outfit').name,
        undefined,
        'variant',
      ),
    )
    .join('')
  panel(
    '搭配推荐',
    select(
      'mix',
      '想换什么',
      night ? { all: mixes.all, outfit: mixes.outfit, pose: mixes.pose, scene: mixes.scene } : mixes,
      k,
    ) +
      (grid
        ? '<div class="cards variants">' + grid + '</div>'
        : plain('没有合适的新方案，试试解锁一项或切换分类。')),
    btn('book', '搭配册', 'BookOpen', 'quiet') + btn('vary:' + k, '换一批', 'Shuffle', 'primary'),
  )
  for (const [i, b] of [...dialog().querySelectorAll('.variant')].entries()) {
    await new Promise(requestAnimationFrame)
    if (!b.isConnected) return
    // A pose reference can be identical across all six outfits or scenes.
    // Render the actual candidate with the same framing used on acceptance.
    const candidate = variations[i]
    if (candidate.recipe.closet)
      b.insertAdjacentHTML('afterbegin', garmentStrip(Object.values(candidate.recipe.closet.pieces)))
    try {
      const c = await paint(compose(candidate, pack, 380), 'model', false, true)
      if (c) b.prepend(c)
    } catch {
      b.remove()
    }
  }
}
let filterBook: (query: string) => Set<number>
let openedBook = regular.pack
function wearLook(row: LookRow) {
  if (row.look.night && !app.night) throw Error('请先进入成人专区')
  if (app.locks.has('outfit') && app.s.wearOnly) throw Error('请先解锁穿搭，再应用衣服')
  const shot = appliedLook(row, app.work, app.locks, app.s.wearOnly, app.pack)
  if (dialog().open) dialog().close()
  apply(shot, false, 'model')
  if (app.locks.has('outfit')) toast('穿搭已锁定，已保留原来穿搭')
}
function browse(which = '', compare = false) {
  openGallery(
    app,
    (work, part) => {
      if (part !== 'outfit') {
        originalFrame = undefined
        scenic = false
      }
      const keepSource = part !== 'all' || app.locks.has('pose')
      const preview = part === 'outfit' ? undefined : keepSource ? 'model' : 'photo'
      apply(work, false, preview)
      $('#promptBody').scrollTop = 0
      if (part === 'outfit' && mode === 'cut') toast('单品和提示词已更新，模特照保留原衣服')
      else if (part === 'pose') toast('动作已套用，保留当前人物、服装和场景')
    },
    which === 'cast' ? '' : which,
    which === 'cast' ? castFor(photoKey(app.r)) : -1,
    bridge() ? openLocal : undefined,
    compare,
  )
}
function linkedLook() {
  if (dialog().open) return
  if (portraitAnchor(location.hash) !== undefined) return run(app.night ? 'portraits' : 'gate:portraits')
  const plan = planAnchor(location.hash)
  if (plan !== undefined) return run(app.night ? 'plans:' + plan : 'gate:plans' + plan)
  const id = location.hash.match(/^#template=([ND]\d{4})$/)?.[1]
  if (id || location.hash === '#private-templates' || location.hash === '#templates') {
    const night = id ? id.startsWith('N') : location.hash === '#private-templates'
    if (night && !app.night) {
      run('gate:' + (id || 'templates'))
      return
    }
    if (!night && app.night) switchWorkspace(false)
    return browse(id)
  }
  const link = location.hash.match(/^#(look|studio)=(\d{1,3})(?:&view=compare)?$/)
  if (!link || app.night || dialog().open) return
  openedBook = link[1] === 'studio' ? catalog() : app.pack
  const found = findBook(openedBook.recipeBook ?? [], link[2])[0]
  if (!found) return toast('当前搭配册里没有这个编号')
  const { entry, i } = found
  panel(
    entry.title,
    plain(direction(entry.recipe, 'zh', false).positive),
    btn('close', '取消') + btn('look:' + i, '采用搭配', 'Check', 'primary'),
  )
}
function collection(book = false, pack = app.pack) {
  const { night, saved } = app
  if (book) openedBook = pack
  if (book && night)
    return openLookBook(
      app,
      (row) => {
        try {
          wearLook(row)
        } catch (error) {
          toast(error)
        }
      },
      (id) => browse(id, true),
    )
  const list = book ? (pack.recipeBook ?? []) : saved
  filterBook = (q) =>
    new Set((book ? findBook(pack.recipeBook ?? [], q) : findRecipes(saved, q)).map((x) => x.i))
  const picture = (i: number) => {
    const item = book ? pack.recipeBook![i] : saved[i]
    if (!book) {
      const image = savedPlanArt(item, i)
      if (image) return image
    }
    const t = (book && bookExample(pack, item, i)?.photo) || visualFor(item.recipe, 'outfit', pack)
    return t ? tile(t, '', t.aspect) : ''
  }
  const rows = list
    .map(
      ({ title }, i) =>
        '<div class="record" data-filter="' +
        i +
        '"><button class="quiet" data-act="' +
        (book ? 'look:' : 'open:') +
        i +
        '"><span class="record-art">' +
        picture(i) +
        '</span>' +
        safe(title) +
        '</button>' +
        (book ? '' : mini('del:' + i, '移除这套方案', 'Trash2')) +
        '</div>',
    )
    .join('')
  const previous = !night && !book ? btn('legacy', '导入旧版记录', 'RefreshCw', 'plain') : ''
  panel(
    (book ? '搭配册' : '我的方案') + ' · ' + list.length,
    (book && !night && app.pack.addon?.recipeBook
      ? segment('book', { mine: '我的素材', studio: '内置搭配' }, pack === app.pack ? 'mine' : 'studio')
      : '') +
      (rows
        ? '<input type="search" id="find" placeholder="查找名称、衣服或地点" aria-label="查找方案">' +
          rows
        : plain('还没有保存过方案。点击「保存方案」就能在这里找回。')),
    book
      ? btn('vary:all', '推荐六套搭配', 'Sparkles', 'primary')
      : previous +
          btn('import', '导入方案', 'Upload', 'secondary') +
          (saved.length ? btn('backup', '导出全部', 'Download', 'primary') : ''),
  )
  showSavedPlans(app)
}
function importTarget() {
  return (
    targetMenu(app.s.target, '应用动作') +
    '<div id="regionOptions">' +
    regionPicks(app.s.target) +
    '</div>'
  )
}
function changeTarget(t: Target) {
  if (Array.isArray(t) && !t.length) throw Error('请至少选择一个部位')
  app.s.target = t
  const options = $('#regionOptions')
  if (options) options.innerHTML = regionPicks(t)
  drawShelf()
}
const zipHelp = () =>
  '<details class="zip-guide"><summary>ZIP 分别用在哪里？</summary>' +
  plain(
    '整套 ZIP 保存当前工作台。解压后，在「导入 → 方案 JSON」打开 FrameCue.json，只借动作就选「动作 JSON」和 gesture.json。',
  ) +
  plain(
    '模板姿态包保留模板机位和骨架。本机版在「本机生图 → 选用姿态包」直接打开 ZIP。其他工具可解压使用 OpenPose 图。',
  ) +
  plain(
    '模板参考包供支持双图的模型选用人像和动作图。先解压，手动指定两张参考。恢复模板则导入包内 FrameCue.json。',
  ) +
  plain(
    '工作流 ZIP 供 ComfyUI 使用。将 input 里的图片放入 ComfyUI 的 input 文件夹，再载入 workflow.json。',
  ) +
  plain(
    '「素材包 ZIP」只用于添加符合 FrameCue 素材清单格式的图卡。真人分包请在「真人动作参考」里打开。',
  ) +
  '</details>'
function loadDialog() {
  panel(
    '导入素材与方案',
    importTarget() +
      [
        ['cutout', '模特抠图', '绑定动作参考或下载透明 PNG'],
        ['recipe', '方案 JSON', '还原或批量导入 FrameCue 方案'],
        ['gesture', '动作 JSON', '导入关节数据或 OpenPose 动作'],
        ...(!app.night
          ? [
              ['image', '参考照片', '本地提取姿态、手势与物品'],
              ['pack', '素材包 ZIP', '添加自制图卡与搭配册，仅本次会话使用'],
            ]
          : []),
      ]
        .map(
          ([k, name, hint]) =>
            '<div class="importRow">' +
            btn('file:' + k, name, 'Upload', 'plain') +
            plain(hint) +
            '</div>',
        )
        .join('') +
      zipHelp(),
  )
}
function help() {
  panel(
    '快速上手',
    '<h3>从任意一项开始</h3>' +
      plain('点人物、穿搭、动作或场景。锁住想保留的分类再点「换一套」。主动点选仍能改动锁定的分类。') +
      '<h3>动作可以拆开用</h3>' +
      plain(
        '在动作页选择套用部位，再选一张卡。点「调动作」拖动关节，或逐根手指微调。拖动画面空白处可以环绕查看。',
      ) +
      '<h3>按件叠穿</h3>' +
      plain('打开「已穿」可换色、改面料、锁住或移除单品。单品页开启叠穿可保留连身衣。') +
      '<h3>预览与生成</h3>' +
      plain(
        '样片仅对应指定组合。3D 构图近似展示造型与姿势，真实光影和纹理以生图结果为准。下载按钮可导出提示词、构图、骨架、深度图和方案。',
      ) +
      plain(
        '切到「原参考」对比选片时的样子。放大预览后，手机上可按住「看原图」暂时对比，也可以轻点或按回车。生成后选「在工作台查看」才会进入结果位。',
      ) +
      zipHelp() +
      (!app.night ? btn('fitting', '试装对照与本机模型', 'Shirt', 'secondary') : '') +
      '<h3>数据仅在本机</h3>' +
      plain(
        '收藏与已存方案保存在当前浏览器，清理网站数据前请导出。私房内容与日常分开，入口仅作内容提示，未提供密码加密。',
      ) +
      plain('Ctrl + Z 撤销　 Ctrl + Y 重做　 Ctrl + S 保存　 Esc 退出放大'),
    btn('close', '知道了', undefined, 'primary'),
  )
}
async function act(input: string): Promise<void> {
  const [key, arg] = input.split(':')
  const i = Number(arg),
    k = arg as ClosetSlot,
    z = arg as Zone
  const { s, r, night, lang } = app,
    modal = dialog()
  switch (key) {
    case 'region': {
      const part = arg as RigPart
      if (Array.isArray(s.target))
        changeTarget(s.target.includes(part) ? s.target.filter((k) => k !== part) : [...s.target, part])
      return
    }
    case 'zone':
      return choose(z)
    case 'sub':
      return choose(s.zone, arg)
    case 'prev':
    case 'next':
      s.page += key === 'next' ? 1 : -1
      return drawShelf(true)
    case 'favorite':
      s.favorites = !s.favorites
      s.page = 0
      return drawShelf(true)
    case 'clearFilter':
      resetFilters(s)
      return drawShelf(true)
    case 'scope':
      s.nightOnly = arg === 'night'
      resetFilters(s)
      return drawShelf(true)
    case 'wearOnly':
      s.wearOnly = arg === 'only'
      return drawShelf()
    case 'layer':
      s.layer = !s.layer
      return drawShelf()
    case 'hand':
      s.hand = arg as typeof s.hand
      return drawShelf()
    case 'views': {
      const c = page[i]
      const angles = views(c.ref!)
      panel(
        c.name + ' · 多角度参考',
        '<div class="cards">' +
          angles
            .map(
              (v, index) =>
                '<button class="variant" data-act="angle:' +
                i +
                ':' +
                index +
                '">' +
                tile(v.art, 'figure', 0.75) +
                '<span>' +
                safe(v.name) +
                ' ↓</span></button>',
            )
            .join('') +
          '</div>' +
          plain(c.hint || ''),
        btn('close', '返回') + btn('pick:' + i, '套用这张卡', 'Check', 'primary'),
        'wide',
      )
      return
    }
    case 'angle':
      return downloadReference(page[i].ref!, Number(input.split(':')[2]))
    case 'pick': {
      const c = page[i],
        sub = s.sub[s.zone]
      if (!c) return
      if (c.capsule) return wearLook(c.capsule)
      const next = c.take()
      if (modal.open) modal.close()
      if ((sub === 'rig' || sub === 'pose') && s.target !== 'all')
        toast('已套用' + targetLabel(s.target) + '动作')
      if (sub === 'piece' && !s.layer && r.closet?.pieces.dress && !next.closet?.pieces.dress)
        toast('切换为分体搭配，开启叠穿可保留连身款')
      return use(next, sub === 'camera')
    }
    case 'heart':
      app.heart(page[i].id)
      return drawShelf()
    case 'sample':
      return selectSample(i)
    case 'cutout':
      return cutout(photoKey(r), night, poseName(r), () => {
        workingViews.delete(app)
        mode = reference() ? 'cut' : 'photo'
        s.showPins = false
        render()
      })
    case 'raw':
      originalFrame = !(originalFrame ?? reference()?.prefer)
      viewbar()
      return redraw()
    case 'scenic':
      scenic = !scenic
      viewbar()
      return redraw()
    case 'referenceInfo': {
      const source = comparison()
      if (source)
        panel(
          '原参考 · ' + source.title,
          plain(
            (source.code.startsWith('session-') ? '已导入的图卡' : 'FrameCue 内置 AI 样片') +
              '，选于 ' +
              new Date(source.pickedAt).toLocaleString('zh-CN'),
          ) +
            plain(
              source.matched
                ? '当前方案与样片匹配。'
                : '原图保持拍摄时的样子。' +
                    (source.changes.join('、') || '方案') +
                    '已改，切换至 3D 查看当前构图。',
            ),
          btn('close', '知道了', 'Check', 'primary'),
        )
      return
    }
    case 'clearResult':
      clearResult(app)
      mode = 'model'
      viewbar()
      return redraw()
    case 'mode':
      mode = arg as DisplayMode
      if (mode === 'photo' || mode === 'cut' || mode === 'result') {
        workingViews.delete(app)
        s.showPins = false
      } else workingViews.set(app, mode)
      viewbar()
      return redraw()
    case 'lock':
      if (app.locks.has(z)) app.locks.delete(z)
      else app.locks.add(z)
      app.remember()
      return promptPane()
    case 'sameCast': {
      if (app.locks.has('pose')) return toast('请先解锁动作')
      const code = photoKey(r)
      const options = eveningLooks.filter((l) => castFor(l.pose) === castFor(code) && l.pose !== code)
      if (!options.length) return
      const next = options[Math.floor(Math.random() * options.length)]
      const keep = new Set(app.locks).add('face').add('outfit')
      const recipe = applyCapsule(r, next, keep)
      return apply({ recipe }, false, 'photo')
    }
    case 'shuffle':
      return use(
        surprise(r, app.pack, night, app.locks),
        !app.locks.has('pose') && !hasLockedAnkle(r),
        false,
        'model',
      )
    case 'pane':
      mobilePane = arg
      return head()
    case 'help':
      return help()
    case 'fitting':
      return fitting.show(app, (shot, blink) => {
        if (shot) return apply(shot, false, 'model')
        mode = 'model'
        workingViews.set(app, 'model')
        viewbar()
        redraw(undefined, blink ? 0 : -1)
      })
    case 'quick':
    case 'quickPose': {
      const kind = key === 'quick' ? 'piece' : 'rig'
      const target = stepSelection(app, kind, i === -1 ? -1 : 1, lastTarget.get(app))
      use(target.recipe)
      if (kind === 'rig') lastTarget.set(app, target.id)
      toast((kind === 'piece' ? target.group : targetLabel(s.target)) + ' · ' + target.name, 1400)
      return
    }
    case 'peek':
      return peek.toggle()
    case 'focus': {
      const entering = !root.classList.contains('focus')
      if (entering)
        returnScroll = {
          shelf: $('#shelf').scrollTop,
          list: $('#grid').scrollTop,
          left: $('#left').scrollTop,
          page: s.page,
        }
      root.classList.toggle('focus', entering)
      viewbar()
      dock()
      if (!entering && returnScroll) {
        s.page = returnScroll.page
        drawShelf()
        $('#shelf').scrollTop = returnScroll.shelf
        $('#grid').scrollTop = returnScroll.list
        $('#left').scrollTop = returnScroll.left
        returnScroll = undefined
      }
      return
    }
    case 'theme':
      toggleDark()
      head()
      try {
        localStorage.setItem(
          'framecue.core.theme',
          document.documentElement.classList.contains('dark') ? 'dark' : 'light',
        )
      } catch {}
      return
    case 'portraits':
      if (!night) return run('gate:portraits')
      return openPortraits(
        app.r,
        app.locks.has('pose'),
        app.s.target,
        (recipe, base, parts) => {
          mode = 'bones'
          originalFrame = undefined
          scenic = false
          use(recipe, !!base)
          modal.close()
          toast('已拟合' + parts.join('、') + '。请核对支点和遮挡。')
        },
        bridge() ? openLocal : undefined,
      )
    case 'plans':
      if (!night) return run('gate:plans' + (arg || ''))
      return openPlans(
        app,
        (work, part) => {
          if (part !== 'outfit') {
            originalFrame = undefined
            scenic = false
          }
          apply(work, false, part !== 'outfit' ? 'photo' : undefined)
          if (part === 'pose') toast('已套用动作和机位，保留当前人物、穿搭和场景。')
          $('#promptBody').scrollTop = 0
        },
        arg,
      )
    case 'templates':
      return browse(arg)
    case 'gate':
      if (night) return switchWorkspace(false)
      return panel(
        '成人专区',
        '<div class="age">18+</div><h3>' +
          (arg === 'portraits'
            ? '真人动作参考'
            : arg?.startsWith('plans')
              ? '拍摄方案'
              : '私房时装与姿态') +
          '</h3>' +
          plain(
            arg === 'portraits'
              ? '实拍照片仅供研究动作、机位和构图。导入仅使用关节位置，不会带入原片或人物信息。'
              : '包含内衣、丝袜、项链和私房摄影动作。虚构角色默认为 22 岁。日常搭配会保留，退出后可继续编辑。',
          ) +
          plain('本区的方案、喜欢和隐藏偏好仅在你主动选择后保存在本机。请确认已年满 18 周岁。'),
        btn('close', '取消') +
          btn(arg ? 'enter:' + arg : 'enter', '我已满 18 岁，进入', undefined, 'primary'),
        'gate',
      )
    case 'enter':
      switchWorkspace(true)
      if (arg === 'portraits') return run('portraits')
      if (arg?.startsWith('plans')) return run('plans:' + arg.slice(5))
      if (arg) browse(arg === 'templates' ? '' : arg)
      return
    case 'close':
      return modal.close()
    case 'undo':
    case 'redo': {
      const before = app.work
      app.history(key === 'undo')
      fitting.changed()
      frame = prepare()
      updatePreview(
        before,
        !s.showPins && !['bones', 'depth'].includes(mode) && exampleFor(app.work, app.pack)
          ? 'photo'
          : undefined,
      )
      return render()
    }
    case 'camera':
      if (still()) {
        mode = 'model'
        viewbar()
        redraw()
      }
      return cameraPanel()
    case 'center':
      modal.close()
      return apply({ recipe: r })
    case 'lens': {
      const v = startLens(frame)
      for (const el of modal.querySelectorAll<HTMLInputElement>('[data-lens]')) {
        const key = el.dataset.lens!
        Object.assign(v, { [key]: Number(el.value) / (key === 'yaw' || key === 'pitch' ? 1 : 100) })
      }
      const orbit = savedCamera(r, v)
      apply({ recipe: r, orbit })
      modal.close()
      return
    }
    case 'adjust':
      return choose('pose', 'adjust')
    case 'pins':
      if (root.classList.contains('focus')) {
        s.showPins = !s.showPins
        if (s.showPins && still()) mode = 'model'
        viewbar()
        return redraw()
      }
      if (!s.showPins) return choose('pose', 'adjust')
      s.showPins = false
      drawShelf()
      viewbar()
      return redraw()
    case 'mirror':
      if (still()) mode = 'model'
      return use(withEdits(r, mirrorEdits(r.rig)))
    case 'foot':
      return use(tune(r, s.joint, 'locked', r.rig?.[s.joint]?.locked ? 0 : 1))
    case 'resetPart':
      return use(withEdits(r, resetPart(r.rig, s.joint)))
    case 'clearPose':
      return use(clearAdjustments(r))
    case 'resetFace':
      return use({ ...r, portrait: undefined })
    case 'worn':
      return choose('outfit', 'worn')
    case 'slot':
      if (currentCloset(r).locks.includes(k)) return toast('请先在已穿里解锁' + slotNames[k])
      if (night && s.nightOnly && !eveningPieces.some((p) => p.slot === k)) {
        s.nightOnly = false
        toast('私房暂无' + slotNames[k] + '，已切至日常' + slotNames[k])
      }
      choose('outfit', 'piece')
      s.group = slotNames[k]
      return drawShelf(true)
    case 'pinWear':
      return use({ ...changeCloset(r, lockSlot(currentCloset(r), k)), edit: r.edit }, false, true)
    case 'remove':
      return use(swapPiece(r, k))
    case 'pieceEdit':
      editedPiece = editPiece(r, k)
      currentPiece = editedPiece()
      return
    case 'put': {
      const item = editedPiece!()
      modal.close()
      if (JSON.stringify(item) === JSON.stringify(currentPiece)) return
      return use(swapPiece(r, k, item, true))
    }
    case 'dye': {
      const color = $<HTMLInputElement>('#piece-form [data-key=color]')
      color.value = arg
      color.dispatchEvent(new Event('input', { bubbles: true }))
      return
    }
    case 'fixes':
      return panel(
        '搭配建议',
        problems(r)
          .map((p) => '<h3>' + safe(p.title) + '</h3>' + plain(p.body))
          .join(''),
        btn('close', '保留原样') + btn('fix', '调整未锁定项', 'WandSparkles', 'primary'),
      )
    case 'fix':
      modal.close()
      return use(respectPins(r, fixSome(r, fixed(app.locks))), !app.locks.has('pose'))
    case 'lang':
      app.lang = arg as Language
      app.remember()
      $('#promptBody').scrollTop = 0
      return promptPane()
    case 'detail':
      return use(
        r.edit?.lang === app.lang ? { ...r, edit: undefined } : { ...r, rich: !r.rich },
        false,
        true,
      )
    case 'copy':
      return copy(activeDraft(lang).positive)
    case 'brief':
      if (photoDrafts.has(app)) photoDrafts.delete(app)
      else photoDrafts.add(app)
      $('#promptBody').scrollTop = 0
      return promptPane()
    case 'negative':
      return copy(frame.text(lang).negative)
    case 'edit':
      return draftEditor()
    case 'extend': {
      const note = $<HTMLTextAreaElement>('#extra').value
      const next = { ...r, note, edit: undefined }
      modal.close()
      use(next)
      toast('已按当前搭配更新提示词')
      return
    }
    case 'applyText': {
      const text = (css: string) => $<HTMLTextAreaElement>(css).value
      const after = readRecipe({
        ...r,
        note: text('#extra'),
        edit: { lang, positive: text('#positive'), negative: text('#negative') },
      })
      modal.close()
      return use(after, false, true)
    }
    case 'saved':
      return collection()
    case 'book':
      return collection(true, arg === 'studio' ? catalog() : app.pack)
    case 'vary':
      return vary(arg as Mix)
    case 'accept':
      modal.close()
      return apply(variations[i], false, 'model')
    case 'open': {
      app.open(app.saved[i])
      modal.close()
      frame = prepare()
      mode = restoredMode()
      return render()
    }
    case 'look': {
      modal.close()
      if (night) return selectSample(i)
      const saved = openedBook.recipeBook![i]
      const recipe: Recipe = {
        ...structuredClone(saved.recipe),
        basedOn: bookNumber(saved, i),
        builtInBook: openedBook.addon?.recipeBook ? undefined : true,
        rich: r.rich,
      }
      apply({ recipe, orbit: saved.orbit }, true, 'photo')
      return
    }
    case 'del':
      return panel(
        '移除方案',
        plain('移除本机保存的「' + app.saved[i].title + '」？'),
        btn('saved', '取消') + btn('delete:' + i, '移除', 'Trash2', 'primary'),
      )
    case 'delete':
      try {
        app.save(app.saved.filter((_, j) => i !== j))
      } finally {
        collection()
        head()
      }
      return
    case 'legacy': {
      const added = app.legacy()
      collection()
      drawShelf()
      head()
      toast(
        added ? '已导入 ' + added + ' 套旧版记录和收藏' : '没有新增方案。其他设备的记录请用 JSON 导入。',
      )
      return
    }
    case 'save':
      panel(
        '保存方案',
        '<label>名称<input type="text" maxlength="50" id="title" value="' +
          safe(titleFor(r)) +
          '"></label>' +
          (r.edit && r.edit.lang !== lang
            ? plain('将保留' + languageNames[r.edit.lang] + '手改稿，切换语言可查看其他版本。')
            : '') +
          plain(
            night
              ? '仅在此设备的成人专区中显示。'
              : '保存在本机浏览器。也可下载 JSON 以便在其他设备打开。',
          ),
        btn('fileOut', '下载 JSON', 'Download', 'secondary') +
          btn('saveNow', '保存', 'Bookmark', 'primary'),
      )
      $<HTMLInputElement>('#title').select()
      return
    case 'saveNow':
      app.save([app.capture($<HTMLInputElement>('#title').value), ...app.saved])
      modal.close()
      head()
      toast('已保存到我的方案')
      return
    case 'fileOut':
      return json(exportSaved([app.capture($<HTMLInputElement>('#title')?.value)]), 'recipe')
    case 'backup':
      return json(exportSaved(app.saved), 'book')
    case 'import':
      return loadDialog()
    case 'file':
      return arg === 'cutout' ? act('cutout') : pickFile(arg)
    case 'agent':
      return agentPanel()
    case 'export':
      return outputPanel()
    case 'download':
      return download(arg)
    case 'local':
      return openLocal()
    case 'writer':
      return polish(lang, frame.text(lang))
    case 'caption':
      return polish(lang)
    case 'applyPhoto':
      return acceptPhoto()
    case 'gesture':
      return json(gestureFile(r), 'gesture')
    default:
      return
  }
}
function selectValue(el: HTMLSelectElement) {
  if (el.closest('#piece-form')) return
  const [key, arg] = (el.dataset.key || '').split(':'),
    v = el.value,
    n = Number(v)
  const { r, s } = app
  switch (key) {
    case 'mix':
      return run('vary:' + v)
    case 'group':
      s.group = v
      s.page = 0
      return drawShelf(true)
    case 'ratio':
      return use({ ...r, ratio: n }, true)
    case 'target':
      return changeTarget(v === 'multi' ? ['leftArm', 'rightArm'] : (v as Target))
    case 'joint':
      s.joint = v as RigPart
      drawShelf()
      return redraw()
    case 'part': {
      if (dialog().open) dialog().close()
      if (arg === 'legs' && (r.rig?.rightLeg?.locked || r.rig?.leftLeg?.locked))
        throw Error('先解锁脚踝，再更换双腿姿势')
      return use(change(r, { [arg as Part]: n }), arg === 'frame' || arg === 'angle')
    }
    case 'dial':
      return use(tune(r, s.joint, arg as Dial, n))
    case 'trait': {
      const portrait = { ...r.portrait }
      if (v === '') delete portrait[arg as Trait]
      else portrait[arg as Trait] = n
      return use({ ...r, portrait })
    }
    case 'env': {
      const environment = { ...r.environment }
      if (v === '') delete environment[arg as AtmosKey]
      else environment[arg as AtmosKey] = n
      return use({ ...r, environment })
    }
  }
}
type Move = (x: number, y: number) => Shot
let drag:
  | {
      id: number
      x: number
      y: number
      w: number
      h: number
      move: Move
      last?: Shot
      meshes?: OrbitMeshes
    }
  | undefined
paper.onpointerdown = (e) => {
  if (
    e.button !== 0 ||
    drag ||
    peek.visible ||
    still() ||
    (e.target as Element).closest('#retouch') ||
    !$('#image canvas')
  )
    return
  const target = (e.target as HTMLElement).closest<HTMLElement>('[data-pin]')
  const rect = paper.getBoundingClientRect()
  try {
    let move: Move
    if (target) {
      const [part, pole] = target.dataset.pin!.split(' ')
      app.s.joint = part as RigPart
      move = dragJoint(frame, app.s.joint, !!pole)
      drawShelf()
    } else {
      const initial = startLens(frame)
      move = (x, y) => rotate(frame.work, initial, x, y, e.shiftKey)
    }
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      w: rect.width,
      h: rect.height,
      move,
      meshes: target ? undefined : new WeakMap(),
    }
    paper.setPointerCapture(e.pointerId)
    paper.classList.add('dragging')
  } catch (error) {
    toast(error)
  }
}
paper.onpointermove = (e) => {
  if (!drag || drag.id !== e.pointerId) return
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y
  if (!drag.last && Math.hypot(dx, dy) < 2) return
  drag.last = drag.move(dx / drag.w, dy / drag.h)
  redraw(drag.last, -1, drag.meshes)
}
function endGesture(ok: boolean) {
  if (!drag) return
  const last = drag.last
  drag = undefined
  paper.classList.remove('dragging')
  try {
    if (ok && last) apply(last)
    else redraw()
  } catch (error) {
    toast(error)
    redraw()
  }
}
paper.onpointerup = () => endGesture(true)
paper.onlostpointercapture = paper.onpointercancel = () => endGesture(false)
let typingDelay = 0
document.addEventListener('input', (e) => {
  const node = e.target as HTMLInputElement
  if (node.id === 'filter') {
    app.s.search = node.value
    app.s.page = 0
    clearTimeout(typingDelay)
    typingDelay = window.setTimeout(() => {
      drawShelf()
      $('#grid').scrollTop = 0
    }, 125)
  }
  if (node.id === 'find') {
    const ids = filterBook(node.value.trim())
    for (const row of dialog().querySelectorAll<HTMLElement>('[data-filter]'))
      row.hidden = node.value.trim() !== '' && !ids.has(Number(row.dataset.filter))
  }
  if (node.dataset.dial || node.dataset.lens) {
    node.nextElementSibling!.textContent = node.value
    if (node.dataset.dial)
      try {
        const recipe = tune(app.r, app.s.joint, node.dataset.dial as Dial | 'bend', Number(node.value))
        redraw({ ...app.work, recipe })
      } catch (error) {
        toast(error)
      }
  }
})
document.addEventListener('change', (e) => {
  const el = e.target as HTMLInputElement
  try {
    if (el instanceof HTMLSelectElement) selectValue(el)
    if (el.dataset.dial)
      use(tune(app.r, app.s.joint, el.dataset.dial as Dial | 'bend', Number(el.value)))
  } catch (error) {
    toast(error)
    render()
  }
})
const run = (id: string) => void act(id).catch((e) => toast(e, 4200))
document.addEventListener('click', (e) => {
  const target = (e.target as Element).closest<HTMLElement>('[data-act]')
  if (target) run(target.dataset.act!)
})
document.addEventListener('keydown', (e) => {
  if (e.isComposing) return
  if (dialog().open) {
    if (e.key === 'Enter' && (e.target as HTMLElement).id === 'title') run('saveNow')
    return
  }
  if (e.key === 'Escape' && peek.visible) return peek.hide()
  if (e.key === 'Escape' && root.classList.contains('focus')) run('focus')
  if (!e.ctrlKey && !e.metaKey) return
  if (
    e.target instanceof HTMLTextAreaElement ||
    (e.target instanceof HTMLInputElement && e.target.type !== 'range')
  )
    return
  const key = e.key.toLowerCase()
  const cmd =
    key === 'z' ? (e.shiftKey ? 'redo' : 'undo') : key === 'y' ? 'redo' : key === 's' ? 'save' : ''
  if (cmd) {
    e.preventDefault()
    run(cmd)
  }
})
dialog().addEventListener('close', () => {
  if (!dialog().open) {
    editedPiece = undefined
    photoAction = undefined
    dialog().replaceChildren()
  }
})
function restorePictures() {
  const who = app
  void loadPictures(who.night)
    .then((found) => {
      if (!found || app !== who) return
      if (reference()?.custom && !who.s.showPins && !workingViews.has(who)) mode = 'cut'
      render()
    })
    .catch(() => {})
}
function init() {
  if (!app.work.reference) app.work.reference = anchorFor(app.work, app.pack)
  mode = restoredMode()
  restorePictures()
  frame = prepare()
  render()
  window.addEventListener('hashchange', linkedLook)
  if (document.querySelector('meta[name="framecue-collection"]')) {
    void fetch(asset('collection/manifest.json'), { cache: 'no-store' })
      .then((response) => {
        if (!response.ok) throw Error()
        return response.json()
      })
      .then((data) => {
        const pack = readManifest(data)
        if (regular.pack.addon) return pack.close()
        regular.pack = withCast(withPlaces(catalog(pack)))
        if (app === regular) {
          frame = prepare()
          render()
          linkedLook()
        }
      })
      .catch(() => {
        toast('附加素材未加载，正在使用内置素材。')
        linkedLook()
      })
  } else linkedLook()
}
init()
import { zipSync, strToU8 } from 'fflate'
import { decode, inspect } from './vision.ts'
import { importObservedPose } from './rig-import.ts'
import { guideImages } from './shot-guide.ts'
import { localPanel, polish, loopback } from './local.ts'
import { borrow, respectPins } from './mixes.ts'
import { startDraft, selectPerson, describe } from './interpret.ts'
import { poseDifference } from './pose-difference.ts'
import { batch, randomSeed, mixes, type Mix } from './mix.ts'
import { requestFor } from './shoot.ts'

function bridge() {
  return loopback && !!document.querySelector('meta[name="framecue-local"][content="bridge"]')
}
function openLocal(transfer?: GalleryTransfer) {
  const owner = app
  return localPanel(frame, app.lang, owner, transfer, (result) => {
    acceptResult(owner, result)
    if (app !== owner) return
    workingViews.delete(owner)
    app.s.showPins = false
    mode = 'result'
    viewbar()
    redraw()
  })
}
let photoAction: (() => void) | undefined
function acceptPhoto() {
  photoAction?.()
}
function pickFile(kind: string) {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept =
    kind === 'image' ? 'image/png,image/jpeg,image/webp' : kind === 'pack' ? '.zip' : '.json'
  const owner = app,
    work = app.work,
    origin = dialog().querySelector('section')
  input.onchange = async () => {
    const file = input.files?.[0]
    if (!file || owner !== app || !origin?.isConnected) return
    try {
      if (file.size > (kind === 'pack' ? 95 : 32) * 1024 * 1024)
        throw Error('文件太大，请选择较小的文件')
      if (kind === 'image') {
        if (owner.night) throw Error('照片分析仅在日常模式提供。')
        panel('解析参考图', '<p id="loading">在本机读取照片…</p>')
        const box = $('#loading')
        const photo = await decode(file)
        const valid = () => owner === app && dialog().open && box.isConnected
        if (!valid()) return
        const report = await inspect(photo, (s) => {
          if (valid()) $('#loading').textContent = s
        })
        if (!valid()) return
        const draft = startDraft(report, photo.width / photo.height)
        draft.gesture = true
        const text = () => describe(report, draft).slice(0, 600)
        panel(
          '参考图解析',
          '<div id="ref"></div>' +
            '<p class="caption" id="comparison"></p>' +
            (report.poses.length
              ? select(
                  'person',
                  '套用姿势',
                  report.poses.map((_, i) => '人物 ' + (i + 1)),
                  0,
                ) + importTarget()
              : plain(
                  report.unavailable
                    ? report.unavailable +
                        '已提取画幅和色调。未识别动作和物品，仍可编辑文字或请本机模型描述。'
                    : '未检测到完整姿势，可以将识别文字补到提示词里。',
                )) +
            '<label>补充细节<textarea id="observed" rows="4" maxlength="600">' +
            safe(text()) +
            '</textarea></label>',
          btn('caption', '本地模型描述', 'Sparkles', 'secondary') +
            btn('applyPhoto', '应用到搭配', 'Check', 'primary'),
        )
        $('#ref').append(photo)
        const input = $<HTMLTextAreaElement>('#observed')
        const picker = $<HTMLSelectElement>('[data-key=person]')
        if (picker) {
          const notes = new Map<number, string>()
          const compare = () => {
            notes.set(draft.person, input.value)
            selectPerson(draft, Number(picker.value))
            input.value = notes.get(draft.person) ?? text()
            const d = poseDifference(
              frame.guide().doc,
              report.poses[draft.person],
              photo.width,
              photo.height,
            )
            $('#comparison').textContent =
              '对上 ' +
              d.points.length +
              ' 个关节' +
              (d.median === null
                ? d.aspectMismatch
                  ? ' · 画幅不同，暂不比较偏差'
                  : ''
                : ' · 位置偏差中位数为画面长边的 ' + (d.median * 100).toFixed(1) + '%')
          }
          picker.onchange = compare
          compare()
        }
        photoAction = () => {
          const pose = report.poses[draft.person]
          const target = app.s.target
          const r = pose
            ? borrow(app.r, importObservedPose(app.r, pose, draft.aspect), target)
            : { ...app.r }
          use({ ...r, note: input.value }, !!pose && target === 'all')
          dialog().close()
        }
        return
      }
      const data = await file.arrayBuffer()
      if (owner !== app || work !== app.work || !origin.isConnected) return
      if (kind === 'pack') {
        if (app.night) throw Error('请在日常模式导入素材包。')
        const extra = readPack(new Uint8Array(data))
        const old = app.pack
        app.pack = withCast(withPlaces(catalog(extra)))
        old.addon?.close()
        frame = prepare()
        toast('已载入 ' + extra.entries.length + ' 张素材卡')
        dialog().close()
        render(true)
        return
      }
      const doc = JSON.parse(new TextDecoder().decode(data))
      if (kind === 'gesture') {
        const result = readGesture(app.r, portraitGesture(doc))
        const part = app.s.target
        use(borrow(app.r, result.recipe, part), part === 'all')
        dialog().close()
        toast(
          (result.estimated ? '已估计图中姿态' : '已导入关节') +
            (part === 'all' ? '' : ' · ' + targetLabel(part)),
        )
        return
      }
      const list = readSaved(doc)
      if (list.length === 1) {
        app.open(list[0])
        frame = prepare()
        mode = restoredMode()
        dialog().close()
        render()
      } else {
        app.save([...list, ...app.saved])
        collection()
      }
    } catch (error) {
      if (owner === app) {
        toast(error, 5000)
        if ($('#loading')) loadDialog()
      }
    }
  }
  input.click()
}
function agentPanel() {
  const { sizes, prompt, notice } = imageDraft(frame, app.lang)
  panel(
    '千问与万相',
    select(
      'engine',
      '图像模型',
      Object.fromEntries(imageRoutes.map((m) => [m.id, m.label])),
      imageRoutes[0].id,
    ) +
      (notice ? plain(notice) : '') +
      select(
        'resolution',
        '输出尺寸',
        Object.fromEntries(sizes.map((s) => [s, s.replace('*', ' × ')])),
        sizes[0],
      ) +
      select('client', '接收工具', { qwen: 'Qwen Code', codex: 'Codex' }, 'qwen') +
      '<label>待发送的文字 · 可修改<textarea id="payload" rows="7">' +
      safe(prompt) +
      '</textarea></label>' +
      plain(
        '只复制指令或下载文件。粘贴到已配置的工具并执行后，文字会发送给百炼并消耗额度。请先检查隐私信息。',
      ) +
      '<details><summary>Qwen Code 配置</summary>' +
      plain('这里只选择变量名。已有配置请下载合并片段，保留原设置。') +
      select('envName', '密钥变量', Object.fromEntries(planKeys.map((k) => [k, k])), planKeys[0]) +
      '<div class="exports"><button class="secondary" id="config">首次配置</button><button class="secondary" id="merge">合并片段</button></div></details>',
    '<button id="saveTask" class="secondary">任务 JSON</button><button class="primary" id="copyTask">复制指令</button>',
  )
  const value = (key: string) => $<HTMLSelectElement>('[data-key="' + key + '"]').value
  for (const id of ['config', 'merge', 'saveTask', 'copyTask'])
    $('#' + id).onclick = () => {
      try {
        const model = value('engine')
        requireModel(model)
        if (id === 'config' || id === 'merge')
          return json(qwenConfig(model, id === 'config', value('envName') as PlanKey), id)
        const task = {
          model,
          size: value('resolution'),
          prompt: $<HTMLTextAreaElement>('#payload').value,
        }
        if (id === 'saveTask') return json(serializeTask(task), 'image-task')
        void copy(instruction(value('client') === 'codex' ? 'codex' : 'qwen', task))
      } catch (error) {
        toast(error)
      }
    }
}
function outputPanel() {
  const checks = shotChecks(app.r, frame.view)
  const review = checks.length
    ? '<details><summary>导出前检查 · ' +
      checks.length +
      '</summary>' +
      checks.map(plain).join('') +
      '</details>'
    : ''
  const choices = {
    recipe: '方案 JSON',
    text: '提示词 TXT',
    png: '3D 构图 PNG',
    pose: '骨架 PNG',
    depth: '深度 PNG',
    joints: 'OpenPose JSON',
    gesture: '动作 JSON',
  }
  panel(
    '下载与导出',
    '<div class="exports">' +
      Object.entries(choices)
        .map(([id, name]) =>
          btn(id === 'gesture' ? id : 'download:' + id, name, 'Download', 'secondary'),
        )
        .join('') +
      btn('agent', '千问与万相', 'Sparkles', 'secondary') +
      '</div>' +
      plain(
        '按当前机位生成控制图。整套含独立人物图和三种提示词，解压后可导入 FrameCue.json 还原方案。',
      ) +
      zipHelp() +
      review,
    btn('download:all', '下载整套 ZIP', 'FileDown', 'primary'),
  )
}
async function png(c: HTMLCanvasElement) {
  const b = await new Promise<Blob>((ok, no) =>
    c.toBlob((f) => (f ? ok(f) : no(Error('PNG 编码失败'))), 'image/png'),
  )
  return new Uint8Array(await b.arrayBuffer())
}
async function download(key: string) {
  const source = app,
    shot = app.work,
    lang = app.lang
  const item = app.capture(),
    recipe = exportSaved([item])
  const words = (l: Language) => {
    const d = activeDraft(l)
    return d.positive + '\n\n' + (l === 'zh' ? '负面提示词' : 'Negative prompt') + '\n' + d.negative
  }
  if (key === 'recipe') return json(recipe, 'recipe')
  if (key === 'text')
    return saveData(words(lang), 'text/plain;charset=utf-8', 'FrameCue-' + lang + '.txt')
  const f = compose(shot, app.pack, 1800)
  const g = f.guide()
  if (key === 'joints') return json(g.doc, 'openpose')
  const bundle: Record<string, Uint8Array> = {
    'FrameCue.json': strToU8(recipe),
    'gesture.json': strToU8(JSON.stringify(gestureFile(item.recipe))),
    'openpose.json': strToU8(JSON.stringify(g.doc)),
  }
  if (key === 'all') {
    for (const l of ['zh', 'en', 'sd'] as const) bundle[l + '.txt'] = strToU8(words(l))
    if (!app.night && !item.orbit) {
      const request = requestFor(
        item.recipe,
        { pass: 'quick', seed: 42, pose: true, adapt: true },
        app.pack,
      )
      if (!request.missed.length) bundle['local-shot.json'] = strToU8(JSON.stringify(request.data))
    }
  }
  toast('正在渲染控制图…')
  const out = await guideImages(item.recipe, app.pack, 1800, g)
  const files: Record<string, HTMLCanvasElement> = {
    pose: out.pose,
    depth: out.matte,
    png: out.composition,
    actor: out.actor,
  }
  if (key !== 'all') {
    const data = await png(files[key])
    if (source === app)
      saveData(new Blob([data], { type: 'image/png' }), 'image/png', 'FrameCue-' + key + '.png')
  } else {
    for (const [name, canvas] of Object.entries(files))
      bundle[(name === 'png' ? 'composition' : name) + '.png'] = await png(canvas)
    if (source === app)
      saveData(new Blob([zipSync(bundle, { level: 0 })]), 'application/zip', 'FrameCue-out.zip')
  }
  if (app === source) toast('导出完成')
}
