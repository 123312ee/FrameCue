import { searchButton } from './tool-search.ts'
import { surfaceToggle, stripToggle, passageToggle } from './appearance.ts'
import { accentNames, accents, selected, type AccentKind } from './accents.ts'
import { views, linePoseId } from './shisei.ts'
import { type StyleKind, chosenStyle, styleCards, styleSections } from './styling.ts'
import { svgIcon as icon, safe as esc, cell, picture, tileStyle, type Tile } from './assets.ts'
import { actionParts, fields, poses, presets, ratios, partNames, type Part } from './catalog.ts'
import {
  matchingPreset,
  matchingPose,
  problems,
  reviewNotes,
  prompt,
  titleFor,
  option,
  defaultSubject,
  type Recipe,
  type Saved,
  snapshot,
  type Extend,
  type Lock,
  type Language,
} from './engine.ts'
import { changesFromBook } from './library.ts'
import { board } from './board.ts'
import { capabilities } from './shoot.ts'
import { compatible } from './support.ts'
import { details, fabricRule } from './wardrobe.ts'
import { drawing, thumbnail, propIcon, buildThumbnail, effectiveFrame } from './drawing.ts'
import { identifyExample, type Pack, type Visual } from './packs.ts'

export const groups = [
  { name: '外形', icon: 'user-round', keys: ['face', 'hair', 'build', 'mood'] },
  { name: '穿搭', icon: 'shirt', keys: ['outfit', 'prop', ...details] },
  { name: '动作', icon: 'person-standing', keys: actionParts },
  { name: '场景', icon: 'mountain-snow', keys: ['scene', 'light'] },
  { name: '画面', icon: 'aperture', keys: ['style', 'frame', 'angle', 'ratio'] },
] as const
export type Workspace = {
  recipe: Recipe
  locks: Set<Lock>
  favorites: Set<string>
  pendingEdit?: boolean
  packState?: 'loading' | 'ready' | 'error'
  section: number
  poseFilter: string
  lang: Language
  compare?: Saved
  source?: Saved
  pack?: Pack
  mode: 'auto' | 'diagram' | 'sample' | 'board'
  camera: number
  undo: boolean
  redo: boolean
  negative: boolean
  flatPreview?: boolean
  showGrid: boolean
  showChecks: boolean
}
export function selectedVersion(s: Workspace, title?: string) {
  const current = snapshot(s.recipe, s.lang, title ?? s.source?.title, s.locks)
  if (s.source?.shot) current.shot = { ...s.source.shot }
  if (s.source?.plan && current.recipe.edit) current.plan = { ...s.source.plan }
  return current
}
export function hasSample(r: Recipe, pack?: Pack) {
  return matchingPreset(r) >= 0 || !!identifyExample(r, pack)
}
export function btn(cmd: string, label: string, glyph: string = '', css = '', attributes = '') {
  return `<button type="button" data-do="${cmd}" class="${css}" ${attributes}>${glyph ? icon(glyph) : ''}${label}</button>`
}
export function glyph(cmd: string, label: string, name: string, add = '') {
  return btn(cmd, '', name, 'icon ' + add, `title="${label}" aria-label="${label}"`)
}
export function active(on: boolean) {
  return `aria-pressed="${on}"`
}
export const mark = icon('check', 13)
export const check = `<span class="checked">${mark}</span>`
export const logo = `<svg aria-hidden="true" width="36" height="36" viewBox="0 0 36 36"><rect width="36" height="36" rx="11" fill="#fa5a2c"/><path d="M8.4 14.4V9.7q0-1.3 1.3-1.3h4.7m7.2 0h4.7q1.3 0 1.3 1.3v4.7m0 7.2v4.7q0 1.3-1.3 1.3h-4.7m-7.2 0H9.7q-1.3 0-1.3-1.3v-4.7" stroke="#fff" stroke-width="2.45" fill="none" stroke-linecap="round"/><path d="M18 10.2c.9 5.3 2.4 6.9 7.8 7.8-5.4.9-6.9 2.5-7.8 7.8-.9-5.3-2.4-6.9-7.8-7.8 5.4-.9 6.9-2.5 7.8-7.8" fill="#fff"/></svg>`
export function header(page: string, count: number) {
  return `<header><div class="topline">
 <div class="brand">${logo}<strong>FrameCue</strong><span class="fc-v2">2.0</span></div>
 <nav aria-label="主导航">${btn('page/studio', '创作台', 'panels-top-left', 'top-tab', active(page === 'studio'))}${btn('quick-book', '搭配册', 'book-open', 'top-tab', 'title="按编号查整套搭配" aria-haspopup="dialog"')}${btn('extras/all', '素材库', 'images', 'top-tab')}${btn('page/scan', '图像解析', 'scan-line', 'top-tab', active(page === 'scan'))}${btn('plan/open', '千问生图', 'sparkles', 'top-tab plan-tab', 'aria-haspopup="dialog"')}</nav>
 <div class="tools">${page === 'studio' ? searchButton() : ''}${surfaceToggle()}${btn('preferences', '', 'sliders-horizontal', 'icon fc-setup', 'title="工作台设置与本机检查" aria-label="工作台设置"')}${btn('help', '<span>上手指南</span>', 'circle-help', 'guide-btn', 'title="上手指南" aria-label="上手指南" aria-haspopup="dialog"')}${btn('library', `<span>我的方案</span>${count ? `<b>${count}</b>` : ''}`, 'folder-heart', 'my-work', 'aria-label="我的方案" aria-haspopup="dialog"')}${page === 'studio' ? btn('save', '<span>保存<span class="long-label">方案</span></span>', 'bookmark-plus', 'dark save', 'aria-label="保存方案"') : ''}</div>
 </div></header>`
}
export function lock(s: Workspace, k: Lock) {
  const locked = s.locks.has(k)
  return glyph(
    'lock/' + k,
    (locked ? '解锁' : '锁定') + (k === 'ratio' ? '画幅' : partNames[k]) + '，用于随机和智能搭配',
    locked ? 'lock-keyhole' : 'lock-keyhole-open',
    'lock ' + (locked ? 'locked' : ''),
  )
}
export function label(s: Workspace, k: Lock, name = '', tail = '') {
  return `<div class="control-name"><div>${name || (k === 'ratio' ? '画幅' : partNames[k])}${lock(s, k)}</div>${tail}</div>`
}
function thumb(t: Tile) {
  return `<span class="tile" style="${tileStyle(t)}"></span>`
}
export const sample = (i: number) =>
  i === 0
    ? `<img src="${picture('coast')}" alt="" decoding="async" draggable="false">`
    : thumb(cell('stories', i - 1))
export function packThumb(t: Visual) {
  return `<span class="pack-tile" style="--card-ratio:${t.aspect};aspect-ratio:${t.aspect};${tileStyle(t)}"></span>`
}
function cards(s: Workspace, k: 'face' | 'outfit' | 'scene', sheet: string, title: string) {
  const custom = s.recipe.custom[k],
    chosen = s.recipe.parts[k]
  return `<section>${label(s, k, title, btn('extras/' + k, '全部 ' + (s.pack?.entries.filter((t) => t.kind === k).length || 6) + ' ' + icon('chevron-right', 14), '', 'link tiny'))}
 <div class="choice-grid">${fields[k]
   .map((a, i) => {
     const on = !custom && chosen === i
     return btn(
       'set/' + k + '/' + i,
       `<span class="pic">${thumb(cell(sheet, i))}${on ? check : ''}</span><span class="choice-name">${a.name}</span>`,
       '',
       'choice',
       active(on) + ` title="${a.zh}"`,
     )
   })
   .join('')}</div>
 ${custom ? btn('extras/' + k, esc(custom.code + ' · ' + custom.name) + icon('chevron-right', 15), 'check', 'pack-value') : ''}</section>`
}
function framingNote(r: Recipe) {
  const actual = effectiveFrame(r)
  const pose = r.custom.pose
  if (!pose || actual === r.parts.frame) return ''
  const name = fields.frame[actual].name
  return `<div class="frame-hint">
 <span role="status">「${esc(pose.name)}」最多支持${name}，构图和提示词都按${name}取景。</span>
 <div>${btn('set/frame/' + actual, '改用' + name, 'check', 'link small')}${btn('goto/2', '换动作', 'chevron-right', 'link small')}</div></div>`
}
function chips(s: Workspace, k: Part, name = '', css = '') {
  const custom = s.recipe.custom[k as Extend]
  return `<section>${label(s, k, name, k === 'hair' && s.pack ? btn('extras/hair', '素材库 ' + icon('chevron-right', 14), '', 'link tiny') : '')}
 <div class="chips ${css}">${fields[k].map((c, i) => btn('set/' + k + '/' + i, c.name, '', 'chip', active(!custom && s.recipe.parts[k] === i) + ` title="${c.zh}"`)).join('')}</div>${custom ? btn('extras/' + k, esc(custom.name), 'check', 'pack-value') : ''}${k === 'frame' ? framingNote(s.recipe) : ''}</section>`
}
function figureChoices(s: Workspace) {
  const current = s.recipe.parts.build
  return `<section>${label(s, 'build', '身形')}
  <div class="build-grid">${fields.build
    .map((c, i) =>
      btn(
        'set/build/' + i,
        `<span class="pic">${buildThumbnail(i)}${i === current ? check : ''}</span><span class="choice-name">${esc(c.name)}</span>`,
        '',
        'choice',
        active(current === i) + ` title="${esc(c.zh)}"`,
      ),
    )
    .join('')}</div>
  <p class="detail muted build-caption">${esc(fields.build[current].zh)}。</p></section>`
}
function selectField(s: Workspace, k: Part) {
  return `<div>${label(s, k)}<label class="select"><select data-field="${k}" aria-label="${partNames[k]}">${fields[k].map((a, i) => `<option value="${i}" ${i === s.recipe.parts[k] ? 'selected' : ''}>${a.name}</option>`).join('')}</select>${icon('chevron-down', 14)}</label></div>`
}
function actions(s: Workspace) {
  const filter = s.poseFilter,
    selected = matchingPose(s.recipe)
  const id = s.recipe.custom.pose
  return `<section><div class="control-name"><div><span>全身动作</span>${btn('pose3d', '3D 预览', 'box', 'link tiny pose-check', 'aria-haspopup="dialog"')}</div>${btn('extras/pose', '全部 ' + (s.pack?.entries.filter((t) => t.kind === 'pose').length || 24) + ' ' + icon('chevron-right', 14), '', 'link tiny')}</div>
 <div class="action-types">${['站姿', '坐姿', '动态', '全部'].map((t, i) => btn('filter/' + i, t, '', 'pill', active(t === filter))).join('')}</div>
 <div class="pose-grid">${poses
   .map((a, i) => {
     if (filter !== '全部' && a.group !== filter) return ''
     const on = selected === i
     return btn(
       'pose/' + i,
       `<span class="pic">${thumbnail({ ...s.recipe.parts, ...a.parts })}${on ? check : ''}</span><span class="choice-name">${a.name}</span>`,
       '',
       'choice',
       active(on),
     )
   })
   .join('')}</div>
 ${id ? btn('extras/pose', esc(id.code + ' · ' + id.name), 'check', 'pack-value') : ''}
 </section>
 <section class="fine"><div class="control-name"><div>分部调整</div><small>左右按画面方向</small></div>
 <div class="selects">${actionParts.map((k) => selectField(s, k)).join('')}</div>
 <div class="muted detail">${esc(id ? (id.bodyZh ? '调整视线会保留图卡动作。改动肢体或道具后，改用分部描述。' : '图卡以相近动作预览。微调后使用分部描述。') : option(s.recipe, 'legs').zh + '。')}</div>${btn('bones', '导出姿势骨架', 'person-standing', 'link small bone-link')}</section>`
}
function propChoices(s: Workspace) {
  const r = s.recipe,
    p = r.parts
  return `<section>${label(s, 'prop', '手持道具', '<small>16 件</small>')}
 <div class="props prop-board">${fields.prop.map((a, i) => btn('set/prop/' + i, (i ? propIcon(i) : icon('ban', 22)) + '<span>' + a.name + '</span>', '', 'prop', active(p.prop === i) + ' title="' + a.zh + '"')).join('')}</div>
 <p class="muted detail">${p.prop ? esc(r.propName || fields.prop[p.prop].zh) + '。' : '选择道具会同步手势，在「动作」里能继续微调。'}</p></section>`
}
function styling(s: Workspace) {
  const r = s.recipe,
    p = r.parts
  const spec = fabricRule(p)
  const paired = spec.active
    ? fields.fabric[spec.fabric].name + ' · ' + fields.cover[spec.cover].name
    : '透度、内衬与拼接位置'
  const shoes =
    [p.hosiery ? fields.hosiery[p.hosiery].name : '', p.shoes ? fields.shoes[p.shoes].name : '']
      .filter(Boolean)
      .join(' · ') || '丝袜、短袜与鞋款'
  return `<section class="styling-links">${btn('style-panel/fabric', '<span>面料与透度<small>' + paired + '</small></span>' + icon('chevron-right', 15), 'swatch-book', 'style-link' + (spec.active ? ' chosen' : ''))}${btn('style-panel/shoes', '<span>鞋履与袜装<small>' + shoes + '</small></span>' + icon('chevron-right', 15), 'footprints', 'style-link' + (p.shoes || p.hosiery ? ' chosen' : ''))}</section>`
}
function accentLinks(s: Workspace, keys: AccentKind[]) {
  return `<section class="studio-layers">${keys
    .map((k) => {
      const item = selected(s.recipe, k)
      const pool = accents.filter((x) => x.kind === k)
      return btn(
        'accent/studio/' + k,
        `<span class="set-icon">${packThumb(views((item ?? pool[0]).code)[0].art)}</span><span>${accentNames[k]}<small>${esc(item?.name || '共 ' + pool.length + ' 组')}</small></span>${icon('chevron-right', 15)}`,
        '',
        'studio-layer' + (item ? ' chosen' : ''),
        'aria-haspopup="dialog"',
      )
    })
    .join('')}</section>`
}
function lighting(s: Workspace) {
  const override = selected(s.recipe, 'light')
  const colors = [
    '#ffcf83,#fff9da',
    '#faf7ee,#b6c3cc',
    '#25395d,#ff9c48',
    '#70c9e7,#ffedac',
    '#e3edf4,#a6b0be',
    '#3e5832,#ebac56',
  ]
  return `<section>${label(s, 'light', '光线氛围')}<div class="grid2">${fields.light.map((a, i) => btn('set/light/' + i, `<i style="background:linear-gradient(120deg,${colors[i]})"></i>${a.name}`, '', 'sun', active(!override && s.recipe.parts.light === i) + ` title="${a.zh}"`)).join('')}</div><p class="detail muted">${esc(override?.zh ?? (s.recipe.custom.scene?.ambient === s.recipe.parts.light ? '使用场景自带的光线，切换后以新光线为准' : fields.light[s.recipe.parts.light].zh))}。</p></section>`
}
function framing(s: Workspace) {
  return `<section>${label(s, 'ratio', '画面比例')}<div class="ratios">${ratios
    .map((a, i) => {
      const [w, h] = a.split(':').map(Number),
        z = 22 / Math.max(w, h)
      return btn(
        'ratio/' + i,
        `<i style="width:${w * z}px;height:${h * z}px"></i>${a}`,
        '',
        'prop',
        active(i === s.recipe.ratio),
      )
    })
    .join('')}</div></section>
 ${chips(s, 'frame', '取景范围', 'shots-choices') + chips(s, 'angle', '相机高度', 'four')}
 <section>${label(s, 'style', '成像风格')}<div class="choice-grid">${fields.style
   .map((c, i) => {
     const on = s.recipe.parts.style === i
     return btn(
       'set/style/' + i,
       `<span class="pic"><span class="look type${i}">${sample(s.camera)}</span>${on ? check : ''}</span><span class="choice-name">${c.name}</span>`,
       '',
       'choice',
       active(on) + ` title="${c.zh}"`,
     )
   })
   .join('')}</div><p class="detail muted">${fields.style[s.recipe.parts.style].zh}。</p></section>`
}
function stylesRow(r: Recipe, keys: StyleKind[]) {
  return (
    '<div class="fc-presets">' +
    keys
      .map((k) => {
        const card = chosenStyle(r, k)
        return btn(
          'style-gallery/' + k,
          '<b>' +
            esc(card?.name || styleSections[k]) +
            '</b><small>' +
            styleCards.filter((c) => c.kind === k).length +
            ' 款</small>',
          '',
          card ? 'selected' : '',
          'aria-label="' +
            styleSections[k] +
            '预设" title="' +
            esc(card?.zh || '挑选' + styleSections[k] + '预设') +
            '"',
        )
      })
      .join('') +
    '</div>'
  )
}
export function sidebar(s: Workspace) {
  const n = s.section
  let content = ''
  if (n === 0)
    content =
      btn('portrait', '五官、妆发与身形', 'user-round', 'fc-deep') +
      stylesRow(s.recipe, ['makeup', 'mood', 'build']) +
      cards(s, 'face', 'faces', '人物样式') +
      chips(s, 'hair', '发型', 'three') +
      chips(s, 'mood') +
      figureChoices(s) +
      `<section><button class="subject" type="button" data-do="subject">${icon('user-round', 16)}<span>${esc(s.recipe.subject || defaultSubject)}</span>${icon('pencil-line', 15)}</button></section>`
  if (n === 1)
    content =
      btn('closet', '单品混搭 · 11 个部位', 'shirt', 'fc-deep') +
      '<div class="fc-slots">' +
      [
        ['top', '上衣'],
        ['bottom', '下装'],
        ['dress', '连衣裙'],
        ['outer', '外套'],
        ['socks', '袜装'],
        ['shoes', '鞋履'],
      ]
        .map(([k, label]) => btn('closet/' + k, label))
        .join('') +
      '</div>' +
      cards(s, 'outfit', 'clothes', '服装搭配') +
      `<p class="detail muted">${esc(prompt({ ...s.recipe, edit: undefined }, 'zh').blocks[1].text)}</p>` +
      styling(s) +
      accentLinks(s, ['accessory', 'prop']) +
      propChoices(s)
  if (n === 2) content = btn('pose3d/edit', '自由调整关节', 'box', 'fc-deep') + actions(s)
  if (n === 3)
    content =
      btn('environment', '地点、天气与光线', 'mountain-snow', 'fc-deep') +
      stylesRow(s.recipe, ['light', 'camera', 'style']) +
      cards(s, 'scene', 'scenes', '场景样式') +
      `<p class="detail muted">${esc(option(s.recipe, 'scene').zh)}</p>` +
      accentLinks(s, ['light', 'furniture']) +
      lighting(s)
  if (n === 4)
    content =
      btn('style-gallery/style', '灯光、机位和画面风格', 'aperture', 'fc-deep') +
      stylesRow(s.recipe, ['style', 'camera', 'light']) +
      framing(s)
  return `<div class="parts-nav" aria-label="分类">${groups.map((t, i) => btn('section/' + i, t.name, t.icon, 'part', active(n === i))).join('')}</div>
 <div class="controls scrolling"><div class="fc-quick">${glyph('next-card/-1', '上一个素材', 'chevron-left')}${glyph('next-card/1', '下一个素材', 'chevron-right')}</div>${content}<div class="lock-footer">${btn('lockgroup', groups[n].keys.every((k) => s.locks.has(k)) ? '解锁本组' : '锁定本组', 'lock-keyhole', 'link small')}${btn('clearlocks', '清除全部锁定' + (s.locks.size ? ' · ' + s.locks.size : ''), '', 'link small', !s.locks.size ? 'disabled' : '')}</div></div>`
}

export function plate(
  r: Recipe,
  mode: Workspace['mode'] = 'auto',
  _camera = 0,
  grid = false,
  pack?: Pack,
) {
  if (mode === 'board')
    return { label: '选款搭配板', markup: board(r, pack), diagram: false, general: false }
  const m = matchingPreset(r),
    ex = identifyExample(r, pack)
  // A sample only represents its own selection. No scene-based substitute.
  const diagram = mode === 'diagram' || (m < 0 && !ex)
  const [w, h] = ratios[r.ratio].split(':').map(Number)
  const scene = pack?.entries.find(
    (a) =>
      a.kind === 'scene' && a.data.code === r.custom.scene?.code && a.data.zh === r.custom.scene?.zh,
  )
  const tile = diagram ? scene?.visual || cell('scenes', r.parts.scene) : ex?.photo
  const artwork = tile ? thumb(tile) : sample(m)
  const ratio = tile && 'aspect' in tile ? Number(tile.aspect) : !tile && m === 0 ? 0.75 : 1
  const style = diagram
    ? `type${r.parts.style} light${selected(r, 'light')?.ambient ?? r.parts.light}`
    : ''
  const general =
    !diagram &&
    !!(r.edit || r.note) &&
    (r.note !== (ex?.recipe.note ?? '') ||
      r.edit?.positive !== ex?.recipe.edit?.positive ||
      r.edit?.negative !== ex?.recipe.edit?.negative)
  const label = diagram ? '实时构图示意' : general ? '样片 · 未反映文字修改' : '风格样片'
  return {
    diagram,
    general,
    label,
    markup: `<div class="plate ${diagram ? 'sketch' : 'photo'}" role="img" aria-label="${esc(label + ' · ' + titleFor(r))}" style="--ar:${w / h};aspect-ratio:${w}/${h}">
 <div class="treatment ${style}"><div class="sheet ${w / h > ratio ? 'wide' : 'tall'}" style="aspect-ratio:${ratio}">${artwork}</div>${diagram ? drawing(r) : ''}</div>
 ${grid ? '<span class="thirds"></span>' : ''}
 </div>`,
  }
}
export function stage(s: Workspace) {
  const r = s.recipe,
    i = matchingPreset(r),
    im = plate(r, s.mode, s.camera, s.showGrid, s.pack)
  const example = identifyExample(r, s.pack)
  const hasSample = i >= 0 || !!example
  const edits = changesFromBook(r, s.pack)
  const origin = r.basedOn ? (edits === undefined ? '源自 ' : edits.length ? '改自 ' : '') : ''
  const title = example
    ? (r.basedOn ? (r.builtInBook ? '内置 #' : '#') + String(r.basedOn).padStart(3, '0') + ' · ' : '') +
      example.title
    : titleFor(r)
  const tag = im.general
    ? '样片 · 不含文字修改'
    : im.diagram
      ? '实时构图'
      : example?.shot
        ? '试拍样片 · 种子 ' + example.shot.seed
        : '参考样片'
  const boardMode = s.mode === 'board'
  const modeinfo = boardMode
    ? '搭配板展示各张图卡，发型、表情和衣物微调另列'
    : im.diagram
      ? Object.keys(r.custom).length
        ? '按相近轮廓示意，细节以图卡为准'
        : '人物、手势与取景示意，成图以模型为准'
      : im.general
        ? '样片展示所选搭配，后续修改的文字未反映在图中'
        : '原创 AI 样片，非实时生图'
  return `<div class="fc-intent">
  ${icon('wand-sparkles', 17)}
  <input aria-label="输入搭配想法" type="text" id="fc-idea" maxlength="600" placeholder="试试「海边散步，白衬衫和牛仔裤」">
  ${btn('compose', '试搭', 'arrow-up-right', 'fc-fit', 'title="按想法调整搭配，应用前可对比"')}
 </div><div class="stage-top">
 <label class="ratio-select">${icon('proportions', 17)}<select data-ratio aria-label="画面比例">${ratios.map((a, n) => `<option value="${n}" ${r.ratio === n ? 'selected' : ''}>${a}</option>`).join('')}</select>${icon('chevron-down', 14)}</label>
 <div class="seg view-mode">${btn('mode/sample', hasSample ? '样片' : '无样片', '', hasSample ? '' : 'missing-sample', active(!im.diagram && !boardMode) + (hasSample ? '' : ' title="当前搭配暂无样片，可查看构图或搭配板"'))}${btn('mode/diagram', '构图', '', '', active(im.diagram))}${btn('mode/board', '搭配板', '', '', active(boardMode))}${btn('pose3d', '3D', 'box', 'open-3d', 'aria-label="3D 动作预览" title="旋转查看 3D 动作" aria-haspopup="dialog"')}</div>
 <div class="stage-icons">${boardMode ? glyph('selection', '查看图卡详情', 'images') : glyph('grid', '三分构图线', 'grid-3x3', s.showGrid ? 'accent' : '')}${glyph('full', '放大预览', 'maximize-2')}</div>
 </div>
 <div class="stage-main"><div class="view-mat" style="--preview-ratio:(${ratios[r.ratio].replace(':', '/')})">
 ${im.markup}
 ${
   im.diagram
     ? `<div class="projection-toggle" role="group" aria-label="构图样式">
  ${btn('projection/flat', linePoseId(r) ? '线稿' : '插画', '', '', active(!!s.flatPreview))}
  ${btn('projection/solid', '立体', '', '', active(!s.flatPreview))}
 </div>`
     : ''
 }
 ${boardMode ? '' : `<span class="photo-caption" title="${modeinfo}">${icon(im.diagram ? 'pencil-ruler' : 'image', 13)}${tag}</span>`}
 </div></div>
 <div class="variants">
 <div class="variant-label"><span title="${esc(origin + title)}">${esc(origin + title)}</span><div class="selection-link">${example?.comparison ? btn('plan/example', '对照成图', 'columns-2', 'link small') : ''}${btn('selection', '查看图卡', 'images', 'link small')}<small title="${modeinfo}">${boardMode ? '原图卡 · 选款参考' : im.diagram ? '示意图 · 非成片' : im.general ? '样片仅作对照' : 'AI 样片'}</small>${stripToggle()}</div></div>
 <div id="fc-samples" class="sample-strip" role="group" aria-label="搭配样片">
 ${btn('more-shots/-1', '', 'chevron-left', 'shot-arrow prev', 'aria-label="查看前面的样片" disabled')}
 <div class="shots ${s.pack?.examples.length ? 'many' : ''}">${(s.pack?.examples || [])
   .map((a, n) =>
     btn(
       'example/' + n,
       packThumb(a.photo) +
         (a.shot
           ? '<span class="trial-mark">' + icon('aperture', 12) + '</span>'
           : a.comparison
             ? '<span class="pair-mark">' + icon('columns-2', 12) + '</span>'
             : ''),
       '',
       'shot',
       active(example === a) + ` title="套用${esc(a.title)}" aria-label="套用${esc(a.title)}"`,
     ),
   )
   .join(
     '',
   )}${presets.map((p, n) => btn('preset/' + n, sample(n), '', 'shot', active(i === n) + ` aria-label="套用${p.name}" title="套用${p.name}"`)).join('')}</div>
 ${btn('more-shots/1', '', 'chevron-right', 'shot-arrow next', 'aria-label="查看更多样片" disabled')}</div>
 <div class="stage-ops">${btn('recommend/open', '智能搭配', 'wand-sparkles', 'dark style-trigger', 'aria-haspopup="dialog"')}${btn('random', '<span>随机</span>', 'shuffle', 'plain roll-trigger', `title="${s.pack?.addon ? '图库随机' : '随机搭配'}" aria-label="${s.pack?.addon ? '图库随机' : '随机搭配'}"`)}${btn('mix', '灵感', 'dices', 'plain mix-trigger', 'title="批量搭配与局部变化" aria-label="灵感"')}${btn('compare', s.compare ? '对比方案' : '对比', 'columns-2', 'plain compare-trigger', s.compare ? 'aria-label="对比方案"' : 'aria-label="加入对比"')}${glyph('undo', '撤销', 'undo-2', !s.undo ? 'disabled' : '')}${glyph('redo', '重做', 'redo-2', !s.redo ? 'disabled' : '')}</div>
 </div>`
}
function shutter() {
  if (!capabilities.has('photo')) return ''
  return btn(
    'shot/open',
    '<span data-shot-label>内置试拍</span>',
    'aperture',
    'dark launch-shot',
    'aria-label="打开生图工作台" title="用工作台内置模型试拍，按搭配参数生成"',
  )
}
const copyLabel = (s: Workspace) =>
  s.lang === 'zh' ? '复制中文' : s.lang === 'en' ? '复制英文' : '复制 SD'
export function inspector(s: Workspace, compact = false) {
  const r = s.recipe,
    p = prompt(r, s.lang),
    issues = problems(r)
  const notes = reviewNotes(r)
  const summary = issues.length
    ? `${issues.length} 处建议`
    : notes.length
      ? notes.length + ' 条提醒'
      : '已检查搭配'
  return `<div class="ins-top"><h2>${icon('sparkles', 20)}提示词</h2><div class="actions">${btn('expand-prompt', '<span data-edit-label>' + (s.pendingEdit ? '继续编辑' : '编辑') + '</span>', 'file-pen-line', 'link tiny')}${issues.length || notes.length ? btn('see-issues', String(issues.length + notes.length), 'triangle-alert', 'issue-count', 'title="查看建议"') : ''}${glyph('download', '下载提示词 TXT', 'download')}</div></div>
 <div class="fc-writer-open">${btn('writer', '提示词工坊', 'wand-sparkles', 'fc-open-lab', 'aria-haspopup="dialog" title="Ctrl + Enter"')}${s.lang !== 'sd' && !r.edit ? '<div>' + btn('rich/off', '精简', '', '', active(!r.rich)) + btn('rich/on', '详细', '', '', active(!!r.rich)) + '</div>' : btn('writer/caption', '参考图反推', 'scan-line', 'fc-sub-lab')}</div>
 <div class="lang seg">${[
   ['zh', '中文'],
   ['en', 'English'],
   ['sd', 'SD 标签'],
 ]
   .map(([code, name]) => btn('lang/' + code, name, '', '', active(s.lang === code)))
   .join('')}</div>
 <div class="text-body scrolling">
 <div class="paragraphs">${p.blocks
   .filter((v) => v.name !== '补充')
   .map((v, i) => {
     const edit = v.name === '手改稿'
     const id = (compact ? 'fc-mobile-copy-' : 'fc-copy-') + i
     const label = esc(v.name)
     const symbol = edit ? 'file-pen-line' : groups[i]?.icon || 'file-pen-line'
     return `<div class="passage${i === s.section ? ' is-current' : ''}"><button class="tone t${i}" data-do="${edit ? 'expand-prompt' : 'goto/' + i}" title="修改${label}"><span class="surface-extra">${icon(symbol, 16)}</span>${label}</button>${passageToggle(edit ? 'edit' : String(i), v.name, id)}<div id="${id}">${esc(v.text)}</div></div>`
   })
   .join('')}</div>
 ${p.extraLanguage ? '<p class="detail muted">自定义内容保留原文，可在完整提示词中编辑。</p>' : ''}
 ${r.edit && r.edit.lang === s.lang ? btn('revert-edits', '返回参数生成稿', 'rotate-ccw', 'link small') : ''}
 <label class="extra" ${r.edit?.lang === s.lang ? 'hidden' : ''}><span>${icon('plus', 15)}补充描述</span><textarea rows="2" id="${compact ? 'note-mobile' : 'note'}" data-note maxlength="600" placeholder="添加材质、道具细节或其他要求…">${esc(r.note)}</textarea></label>
 <details class="neg" ${s.negative ? 'open' : ''}><summary>${icon('circle-minus', 16)}负面提示词${icon('chevron-down', 16)}</summary><div>${esc(p.negative)}</div>${btn('copy-negative', '复制负面词', 'copy', 'link tiny')}</details>
 <details class="checks ${issues.length || notes.length ? 'warn' : ''}" ${s.showChecks ? 'open' : ''}><summary>${icon(issues.length ? 'triangle-alert' : 'circle-check', 17)}${summary}${icon('chevron-down', 16)}</summary>
 ${notes.map((note) => '<p class="advice">' + esc(note) + '</p>').join('')}
 ${!compatible(r) ? '<div class="row gap">' + btn('match/scene', '找配套场景', 'images', 'link small') + btn('match/pose', '找配套动作', 'person-standing', 'link small') + '</div>' : ''}
 ${issues.length > 1 ? btn('fix-all', '调整未锁定项', 'wand-sparkles', 'link small') : ''}
 ${issues.length ? issues.map((a, i) => `<div class="issue"><strong>${esc(a.title)}</strong><p>${esc(a.body)}</p>${Object.keys(a.changes).some((k) => s.locks.has(k as Part) && a.changes[k as Part] !== r.parts[k as Part]) ? '<small>需要先解锁关联选项</small>' : btn('fix/' + i, '调整这项', 'wand-sparkles', 'link tiny')}</div>`).join('') : '<p>已检查手势与道具、姿态与景别、场景与光线。模型仍可能画错手指，出图后请检查细节。</p>'}
 </details></div>
 <div class="fc-output-row">${shutter()}${btn('produce/open', '<strong>出图准备</strong><span>材质与控制图</span>' + icon('arrow-up-right', 16), 'layers-3', 'prod-launch', 'aria-haspopup="dialog"')}</div>
 <div class="copy-area">${btn('comfy', '本地生图', 'aperture', 'dark fc-comfy', 'title="ComfyUI 工作流、生成队列和历史图片"')}${btn('copy', copyLabel(s), 'copy', 'primary flex1', 'title="复制正向提示词"')}${glyph('options', '其他复制方式', 'chevron-down', 'copy-more')}</div>`
}
export function mobilePrompt(s: Workspace) {
  const count = problems(s.recipe).length + reviewNotes(s.recipe).length
  return btn(
    'open-prompt',
    '提示词' + (count ? ' · ' + count : ''),
    count ? 'triangle-alert' : 'file-text',
    'plain',
  )
}
export function mobile(s: Workspace) {
  const im = plate(s.recipe, s.mode, s.camera, false, s.pack)
  return `<div class="mobile-bar"><button class="mini-follow" data-do="full" aria-label="查看当前组合大图"><span class="mini-box">${im.markup}</span><span>${icon('maximize-2', 12)}${s.mode === 'board' ? '搭配板' : im.diagram ? '构图' : '样片'}</span></button>${mobilePrompt(s)}${shutter()}${btn('copy', copyLabel(s), 'copy', 'primary flex1', 'title="复制正向提示词"')}</div>`
}
