import {
  type Extend,
  type Recipe,
  type Saved,
  diff,
  option,
  prompt,
  titleFor,
  defaultSubject,
  matchingPose,
} from './engine.ts'
import { ratios, poses, fields } from './catalog.ts'
import { svgIcon as icon, safe as esc, standalone, cell } from './assets.ts'
import { glyph, btn, active, packThumb, plate, inspector, type Workspace } from './studio.ts'
import { type Entry, type Pack } from './packs.ts'
import { thumbnail } from './drawing.ts'

export const body = (title: string, inner: string, css = '') =>
  `<div class="popup ${css}"><div class="pop-head"><h2>${esc(title)}</h2>${glyph('close', '关闭弹窗', 'x')}</div>${inner}</div>`
export function help() {
  return body(
    '使用 FrameCue',
    `<div class="pop-text">
 <h3>从样片开始</h3><p>点击预览下方的照片可套用整套搭配。选择头像时会一起换发型，单独改发型可以保留脸型。点锁可以在随机搭配时保留选项，手动选择仍可修改。</p>
 <h3>看构图，调动作</h3><p>选项变化后会显示相近的服装轮廓和姿势。构图是绘制的示意，机位、材质和光线以提示词为准。样片为预先生成的效果参考。这个工具在本地组织提示词，不消耗生图额度。</p>
 <h3>从照片提取细节</h3><p>在图像解析中选择、粘贴或拖入照片。物品框和关节仅作候选。核对文字后可复制，也可以把估算出的动作和取景带到创作台。</p>
 <h3>带走你的方案</h3><p>保存的方案只记在当前浏览器，含自定义文字，不含照片。导出 JSON 方便换设备。素材包临时加载，刷新后要重新导入。任何文字进入生图服务前，请先检查隐私信息。</p>
 <p class="version">FrameCue 1.0 · ${standalone ? '离线版' : '本地处理'} ${btn('licenses', '开源许可', '', 'link tiny')}</p></div>`,
  )
}
export function naming(r: Recipe) {
  return body(
    '保存方案',
    `<form data-form="save"><label>方案名称<input required autofocus name="name" maxlength="50" value="${esc(titleFor(r))}"></label>
 <p>仅保存在当前浏览器。可在「我的方案」中导出。</p><button class="primary wide-button" type="submit">${icon('bookmark-plus')}保存到我的方案</button></form>`,
  )
}
export function subject(r: Recipe) {
  return body(
    '修改人物描述',
    `<form data-form="subject"><label>主体设定<input autofocus name="name" maxlength="90" placeholder="${defaultSubject}" value="${esc(r.subject)}"></label>
 <p>留空使用默认设定。插画只示意所选外形，文字将在各语言版本中原样保留。</p><button class="primary wide-button" type="submit">应用</button></form>`,
  )
}
function poseName(r: Recipe) {
  return r.custom.pose?.name || poses[matchingPose(r)]?.name || '分部调整'
}
export function library(s: Workspace, items: Saved[]) {
  const pack = s.pack
  return body(
    '我的方案',
    `<div class="pop-text"><div class="row gap pad-bottom">${btn('import', '导入方案', 'file-input', 'plain flex1')}${btn('export', '导出全部', 'download', 'plain flex1', items.length ? '' : 'disabled')}</div>
 ${
   items.length
     ? `<div class="saved-list">${items
         .map(
           (
             a,
             i,
           ) => `<div class="saved-item"><div class="mini-preview">${plate(a.recipe, 'auto', 0, false, pack).markup}</div>
 <div class="saved-title"><strong>${esc(a.title)}</strong><small>${esc([option(a.recipe, 'outfit').name, poseName(a.recipe), ratios[a.recipe.ratio]].join(' · '))}</small>
 <div>${btn('load/' + i, '使用', '', 'link tiny')}${btn('compare-saved/' + i, '与当前对比', '', 'link tiny')}${btn('export-one/' + i, '导出', '', 'link tiny')}</div></div>${glyph('remove/' + i, '删除方案', 'trash-2')}</div>`,
         )
         .join('')}</div>`
     : '<div class="empty-small">还没有保存的方案。选好搭配后点「保存方案」。</div>'
 }
 <div class="pack-section"><div class="control-name"><h3>图卡素材包</h3>${btn('choose-pack', pack ? '更换素材包' : '导入素材包', 'package-open', 'plain minor')}</div>
 ${
   pack
     ? `<p>${esc(pack.title)} · ${pack.entries.length} 张图卡</p>
 <div class="pack-scenes">${pack.examples.map((a, i) => btn('example/' + i, packThumb(a.photo) + esc(a.title), '', 'pack-choice')).join('')}</div>
 <div class="row gap">${btn('extras/all', '打开图库', 'images', 'plain flex1')}${btn('unload', '移除素材包', '', 'link small')}</div>`
     : '<p>可导入 FrameCue ZIP，为外形、发型、穿搭、动作或场景添加专属图卡。素材只留在本次页面内。刷新后需重新导入。</p>'
 }
 </div></div>`,
    'collection',
  )
}
export function comparison(s: Workspace) {
  const a = s.compare!,
    b = s.recipe
  const different = diff(a, b)
  return body(
    '对比方案',
    `<div class="pop-text">
 <div class="duo">${[a, b]
   .map(
     (
       r,
       i,
     ) => `<div><h3>${i ? 'B · 当前搭配' : 'A · 对比基准'}</h3><div class="duo-art">${plate(r, 'diagram', 0, false, s.pack).markup}</div>
 <strong>${esc(titleFor(r))}</strong><p>${esc([option(r, 'face').name, option(r, 'hair').name, poseName(r), fields.frame[r.parts.frame].name, ratios[r.ratio]].join(' · '))}</p>
 <details><summary>查看提示词${icon('chevron-down', 14)}</summary><p>${esc(prompt(r, s.lang).positive)}</p></details></div>`,
   )
   .join('')}</div>
 <p>${different.length ? '变化项　' + different.join('、') : '选项相同。关闭后修改搭配，A 会保持不变。'}</p>
 <div class="row gap">${btn('use-a', '换回 A', 'undo-2', 'plain flex1') + btn('unpin', '清除对比', '', 'plain flex1') + btn('close', '继续调整 B', '', 'primary flex1')}</div>
 </div>`,
    'comparison',
  )
}
export function expanded(s: Workspace) {
  const im = plate(s.recipe, s.mode, s.camera, s.showGrid, s.pack)
  return body(
    im.label,
    `<div class="expanded">${im.markup}</div><p>${im.diagram ? '构图用于预估位置、轮廓和裁切，具体外观以提示词和参考图为准。' : '这是预先生成的样片，修改后的组合可在构图中查看。'}</p>`,
    'zoom',
  )
}
export function writing(s: Workspace) {
  const p = prompt(s.recipe, s.lang)
  return body(
    '完整提示词',
    `<div class="pop-text">
 <p>可在这里临时修改，复制后带到生图工具。需要保存的细节请填在「补充描述」里。</p>
 <textarea rows="10" id="edited-prompt" aria-label="正向提示词" maxlength="8000">${esc(p.positive)}</textarea>
 <label>负面提示词<textarea rows="3" id="edited-negative" maxlength="3000">${esc(p.negative)}</textarea></label>
 <div class="row gap">${btn('edited-both', '复制正向和负面词', 'copy-plus', 'plain flex1')}${btn('edited', '复制正向词', 'copy', 'primary flex1')}</div>
 </div>`,
    'editing',
  )
}
export function mobilePanel(s: Workspace) {
  return body('当前方案', `<div id="mobile-ins" class="inspector">${inspector(s)}</div>`, 'mobile-panel')
}
export function copyOptions() {
  return body(
    '复制与导出',
    `<div class="pop-text opts">
 ${btn('copy', '复制正向提示词', 'copy', 'plain') + btn('copy-negative', '复制负面提示词', 'circle-minus', 'plain') + btn('copy-all', '复制正向和负面词', 'copy-plus', 'plain') + btn('expand-prompt', '编辑后复制', 'file-pen-line', 'plain') + btn('download', '下载 TXT', 'file-down', 'plain') + btn('current-json', '导出当前方案 JSON', 'file-json', 'plain') + btn('bones', '导出姿势骨架', 'person-standing', 'plain')}
 </div>`,
  )
}
const packKinds = {
  all: '全部',
  face: '外形',
  hair: '发型',
  outfit: '穿搭',
  pose: '动作',
  scene: '场景',
}
export function gallery(s: Workspace, k: Extend | 'all', query = '', topic = '') {
  const pack = s.pack
  if (!pack) {
    const field = k === 'all' ? 'face' : k
    const sheet = field === 'scene' ? 'scenes' : field === 'outfit' ? 'clothes' : 'faces'
    const examples =
      field === 'pose'
        ? poses
            .map((item, i) =>
              btn(
                'builtin/pose/' + i,
                `<span class="pose-card">${thumbnail({ ...s.recipe.parts, ...item.parts })}</span><strong>${item.name}</strong><small>${item.group} · ${fields.legs[item.parts.legs].name}</small>`,
                '',
                'default-card',
                active(matchingPose(s.recipe) === i),
              ),
            )
            .join('')
        : fields[field]
            .map((item, i) =>
              btn(
                'builtin/' + field + '/' + i,
                packThumb({ ...cell(sheet, i), aspect: 1 }) +
                  `<strong>${item.name}</strong><small>${item.zh}</small>`,
                '',
                'default-card',
                active(s.recipe.parts[field] === i),
              ),
            )
            .join('')
    return body(
      '内置素材库',
      `<div class="pop-text"><div class="chips">${(['face', 'hair', 'outfit', 'pose', 'scene'] as const).map((t) => btn('extras/' + t, packKinds[t], '', 'chip', active(t === field))).join('')}</div>
  <div class="control-name available"><small>选择图卡即可应用到创作台</small>${btn('choose-pack', '导入素材包', 'package-open', 'link small')}</div>
  <div class="defaults-grid ${field === 'pose' ? 'pose-shelf' : ''}">${examples}</div></div>`,
      'gallery',
    )
  }
  const items = pack.entries
  const types = ['all', ...new Set(items.map((i) => i.kind))] as const
  const filter = items.filter((i) => k === 'all' || k === i.kind)
  const categories = [...new Set(filter.map((i) => i.group))]
  const results = filter.filter(
    (i) =>
      (!topic || i.group === topic) &&
      [i.data.code, i.data.name, i.data.zh, i.group]
        .join(' ')
        .toLowerCase()
        .includes(query.toLowerCase()),
  )
  return body(
    pack.title,
    `<div class="pop-text">
 <div class="chips">${types.map((t) => btn('extras/' + t, packKinds[t], '', 'chip', active(t === k))).join('')}</div>
 <div class="gallery-filters"><input id="search-pack" type="search" placeholder="编号、服装、动作…" aria-label="搜索图卡" value="${esc(query)}"><select aria-label="素材分组" id="pack-topic"><option value="">所有分组</option>${categories.map((a) => `<option ${a === topic ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select></div>
 <small>找到 ${results.length} 张图卡 · 点击查看详情</small>
 <div class="gallery-grid">${results
   .slice(0, 240)
   .map((a) =>
     btn(
       'detail/' + items.indexOf(a),
       packThumb(a.visual) + `<small>${esc(a.data.code)}</small><strong>${esc(a.data.name)}</strong>`,
       '',
       'pack-choice',
       active(s.recipe.custom[a.kind]?.code === a.data.code),
     ),
   )
   .join('')}</div>
 ${results.length > 240 ? '<p>当前显示前 240 张，请用分组或关键词缩小范围。</p>' : ''}
 </div>`,
    'gallery',
  )
}
export function entry(a: Entry, i: number, pack: Pack) {
  const look = pack.looks.find((l) => l.outfit === a || l.pose === a || l.scene === a)
  return body(
    a.data.code + ' · ' + a.data.name,
    `<div class="pop-text">
 <div class="entry-art">${packThumb(a.visual)}</div>
 <p>${esc(a.data.zh)}</p>
 ${look ? `<div class="look-pair"><small>${esc([look.outfit.data.name, look.pose.data.name, look.scene.data.name].join(' · '))}</small>${btn('apply-look/' + pack.looks.indexOf(look), '套用整组', 'wand-sparkles', 'link small')}</div>` : ''}
 <div class="row gap">${btn('back-gallery', '返回图库', 'arrow-left', 'plain flex1') + btn('apply-entry/' + i, '采用这张图卡', 'check', 'primary flex1')}</div>
 </div>`,
  )
}

export function skeleton(fromPhoto: boolean) {
  return body(
    '导出姿势',
    `<div class="pop-text">
 <div class="bones"></div><p>${fromPhoto ? '使用当前参考图里选中的人物。遮挡、不确定或画面外的关节不连线。' : '按当前画幅和构图示意导出。需要完整的腿部和脚踝时，请先改为全身景别。'}</p>
 <p>采用 COCO 18 点顺序。PNG 可用作姿势参考，JSON 供支持相同点序的工具读取。仅含人体骨架，不含原图、表情或手指关键点。</p>
 <div class="row gap">${btn('bones-json', '关键点 JSON', 'file-json', 'plain flex1') + btn('bones-png', '骨架图 PNG', 'download', 'primary flex1')}</div></div>`,
  )
}

export function selection(s: Workspace) {
  const r = s.recipe
  const values = (['face', 'outfit', 'pose', 'scene'] as const)
    .map((kind, i) => {
      const custom = r.custom[kind]
      const match = s.pack?.entries.find(
        (o) => o.kind === kind && o.data.code === custom?.code && o.data.zh === custom?.zh,
      )
      const head = ['人物', '穿搭', '动作', '场景'][i]
      const name = kind === 'pose' ? poseName(r) : option(r, kind).name
      const desc = kind === 'pose' ? custom?.zh || prompt(r, 'zh').blocks[2].text : option(r, kind).zh
      const view = match
        ? packThumb(match.visual)
        : kind === 'pose'
          ? thumbnail(r.parts)
          : packThumb({
              ...cell(
                kind === 'face' ? 'faces' : kind === 'outfit' ? 'clothes' : 'scenes',
                r.parts[kind],
              ),
              aspect: 1,
            })
      return `<div class="selection-item"><div class="selection-art" style="--card-ratio:${match?.visual.aspect || 1}">${view}</div><div><div class="selection-line"><small>${head}${custom && !match ? ' · 相近样式' : ''}</small>${btn('goto/' + i, '调整', 'pencil-line', 'link small')}</div><strong>${esc(name)}</strong>
  <p>${esc(desc)}${kind === 'face' ? ' · ' + esc(option(r, 'hair').name) : ''}</p></div></div>`
    })
    .join('')
  return body(
    '当前搭配图卡',
    `<div class="pop-text"><p>分开查看每项参考。人物图卡里的服装和背景不会自动带入提示词。</p><div class="selection-list">${values}</div></div>`,
    'lineup',
  )
}
