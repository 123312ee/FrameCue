import { lensSummary } from './saved-view.ts'
import { referenceCode, viewCount, views } from './shisei.ts'
import { anglePanel } from './reference-panel.ts'
import { accents, accentKinds, accentNames, selected, type Accent } from './accents.ts'
import { findAccents } from './accent-search.ts'
import {
  type Extend,
  type Recipe,
  type Saved,
  type Language,
  savedLanguage,
  languageNames,
  diff,
  option,
  prompt,
  titleFor,
  defaultSubject,
  matchingPose,
} from './engine.ts'
import { ratios, poses, fields } from './catalog.ts'
import { svgIcon as icon, safe as esc, standalone, cell } from './assets.ts'
import {
  glyph,
  btn,
  active,
  selectedVersion,
  hasSample,
  packThumb,
  plate,
  inspector,
  type Workspace,
} from './studio.ts'
import { type Entry, type Pack } from './packs.ts'
import {
  favoriteKey,
  changesFromBook,
  isSelected,
  matches,
  findRecipes,
  lookNumber,
  bookNumber,
  bookExample,
  findBook,
  recentLook,
  type Shelf,
} from './library.ts'
import { trimArt, visualFor } from './board.ts'
import { capabilities } from './shoot.ts'
import { thumbnail } from './drawing.ts'
import { draftLimit, type EditDraft, type Wording } from './drafts.ts'

export const body = (title: string, inner: string, css = '') =>
  `<div class="popup ${css}"><div class="pop-head"><h2>${esc(title)}</h2>${glyph('close', '关闭弹窗', 'x')}</div>${inner}</div>`
export function help(studio: boolean) {
  const route = (cmd: string, glyph: string, name: string, desc: string) =>
    btn(
      cmd,
      '<span><strong>' +
        name +
        '</strong><small>' +
        desc +
        '</small></span>' +
        icon('chevron-right', 16),
      glyph,
      'guide-choice',
    )
  return body(
    '使用 FrameCue',
    `<div class="pop-text">
 <h3>先试一套搭配</h3><p>选喜欢的搭配，改一处动作，再复制提示词。第一次试用无需配置模型。</p>
 <div class="guide-start">
 ${route('quick-book', 'book-open', '去搭配册选一套', '搜编号或穿搭，在详情里看 3D 动作')}
 ${studio ? route('recommend/open', 'wand-sparkles', '保留外形，试三种搭配', '看推荐理由，点喜欢或少推荐调整下一批') : ''}
 ${route('page/scan', 'scan-line', '从照片提取动作', '先试内置照片，自己的图片在浏览器内解析')}
 ${route('library', 'folder-heart', '继续上次的方案', '找回已保存的搭配、手改稿和千问指令')}
 </div>
 ${
   studio
     ? `<h3>从自己的想法开始</h3>
 <div class="guide-start">
 ${route('guide-try/compose', 'wand-sparkles', '输入一句话试搭', '试试海边散步，白色针织衫、牛仔裤、白鞋，手机全身照')}
 ${route('guide-try/closet', 'shirt', '按单品叠穿', '保留上衣，只换下装、鞋袜和配饰')}
 ${route('guide-try/pose3d', 'box', '调整关节和机位', '选手势和动作，拖动关节，对好画幅再出图')}
 ${route('guide-try/writer', 'sparkles', '打开提示词工坊', '按段落改稿、锁定和转写，Ctrl + Enter 可快速打开')}
 </div>
 <p>点击「本地生图」可导出 ComfyUI 工作流。用 Windows 完整版运行 Full.cmd 后可直接生成。先试「跟随当前构图」，工作台会把预览用作底图，配套模型还会启用动作骨架。检查原图再点「生成」。</p>`
     : ''
 }
 <h3>如何得到图片？</h3>
 ${route('guide-proof', 'columns-2', '预览和成图能对上吗？', '对照礼服细节，下载实际使用的指令和三张参考图')}
 ${studio && capabilities.has('photo') ? route('shot/open', 'aperture', '内置试拍', '本页生成并下载，只读取选款和构图参数') : ''}
 ${route('guide-proof/430', 'images', '同一搭配，两种出图结果', '对照花店照片和本地试拍，检查手里的花束和鞋型')}
 ${route('plan/open', 'sparkles', '千问生图', '复制指令，在自己的 Qwen Code 或 Codex 中生成')}
 <p class="guide-copy">也可以直接复制中文、英文或 SD 标签，粘贴到你常用的生图工具。</p>
 <details class="guide-more"><summary>选款、出图与保存说明 ${icon('chevron-down', 15)}</summary>
 <h3>用百炼 Token Plan 生图</h3><p>点顶部「千问生图」，选择千问或万相，核对后把指令发给你自己的 Qwen Code 或 Codex。首次使用可下载配置或技能。成图后点「对照成图」在本页比较。网页不接收密钥，也不会代你扣费。</p>
 <h3>从样片开始</h3><p>点击预览下方的照片可套用整套搭配。在顶部「搭配册」里可以按编号查看整组构图、复制提示词或下载整册。搭配册独立于本机保存。选择头像时会一起换发型，单独改发型可以保留脸型。点锁可以在随机搭配时保留选项，手动选择仍可修改。</p>
 <h3>从素材库挑一张图</h3><p>上方可在外形、发型、穿搭、动作和场景之间切换。输入「吊带 短裙」可同时匹配两项。点心形收藏。点图卡可采用一项，或把配套的穿搭、动作和场景一起带回创作台。</p>
 <h3>看构图，调动作</h3><p>选项变化后会显示相近的服装轮廓和姿势。构图是绘制的示意，机位、材质和光线以提示词为准。样片为预先生成的效果参考。编辑、复制和导出提示词都在本机完成。</p>
 <h3>把预览交给生图工具</h3><p>在「搭配册」的内置册搜 425 或 413，查看搭配后点「成片对照」，对照坐姿格纹裙或自选镜头下的鱼尾礼服。搜 430 可在花店样片下方点「看本地试拍」，比较同一搭配的两种结果。复制分段指令时可选「纯文字」。支持参考图的工具还可使用选款板、骨架和深度图。把生成的照片拖回来即可左右对照，关闭弹窗会清除导入的照片。</p>
 <h3>生成图片</h3><p>${capabilities.has('photo') ? '在提示词旁点「内置试拍」。快速模式适合看配色，精细模式会增加分辨率和步数。打开「跟随构图」可以参考关节位置。种子留空会随机，固定种子后可比较不同参数。模型使用图卡和数字选项，忽略手写内容和照片。AI 结果仅保留在本页，请在刷新前下载。' : '此版本可离线选款、预览构图和复制提示词。需要在页面直接生图时，可按开源仓库 docs/renderer.md 安装模型，并启用生图服务。单文件离线版不包含模型权重。'}</p>
 <h3>搭配板和穿搭细节</h3><p>搭配板并排展示原图卡。穿搭页能分别调整布料、内衬、透光位置和鞋袜。完整内衬只让外层透光，局部拼接保留不透的主衣身，最小遮挡保留固定不透明裁片。用构图估计整体比例和裁切，手指、透明度与细节以出图为准。</p>
 <h3>保留一个动作或一件衣服</h3><p>打开「素材库」，点穿搭、动作或场景图卡，再点「智能搭配」。点顶部的保留项可以固定或放开选项。点构图可读完整提示词，返回后仍能选其他方案。偏好只保存在当前浏览器。在「偏好」里可以暂停或清空反馈。</p>
 <h3>检查动作和视角</h3><p>点「3D」，拖动旋转、双指缩放，在「骨架」里看关节。跟随画幅时，骨架和人台按取景框下载。点「按此视角出图」把机位、缩放、平移和裁切带到出图准备。点击返回箭头可继续转动人台。点「保存机位」，以后就能在「我的方案」里打开它，或对另一套搭配使用「套用机位」。</p>
 <h3>预览和成图差在哪儿</h3><p>在「出图准备」打开参考成片，或点「对照我的成图」。点「校对动作」在本机比较手腕、手肘和腿的位置。检测不准时可手动标点。校对图需单独下载。手指、服装和物品请放大看。</p>
 <h3>补配饰或布景</h3><p>在「穿搭」加配饰与静物，在「场景」选家具与布光。物件在环境里摆放，保留人物的手势。选择一项布光后将覆盖场景光线。可在「搭配板」查看选中的物件。</p>
 <h3>批量比较搭配</h3><p>点「灵感」预览一批候选。可只换一类或挑整组，同样的素材、起始方案、锁定项和灵感批次能重现本批。查固定编号请打开「搭配册」。更换场景时会核对动作需要的支撑物。</p>
 <h3>保存文字版本</h3><p>在提示词旁点「编辑」，可调整正文、负面词，或在 SD 格式里调标签权重。另存手改稿后，切换语言仍可回到原稿。修改参数会恢复自动生成，保存的版本可从「我的方案」载入。</p>
 <h3>从照片提取细节</h3><p>在图像解析中选择、粘贴或拖入照片。物品框和关节仅作候选。核对文字后可复制，也可以把估算出的动作和取景带到创作台。</p>
 <h3>带走你的方案</h3><p>我的保存和搭配册分别导出。保存的方案只记在当前浏览器，含自定义文字，不含照片。方案 JSON 最多 500 套、32 MiB，浏览器空间不足时请先导出备份。手动导入的素材包刷新后需重新导入。任何文字进入生图服务前，请先检查隐私信息。</p>
 </details><p class="version">FrameCue 2.0.0 · ${standalone ? '离线版' : '本地处理'} ${btn('licenses', '开源许可', '', 'link tiny')}</p></div>`,
    'first-steps',
  )
}
export function naming(r: Recipe, lang: Language, locks: number, draft = false, title?: string) {
  return body(
    '保存方案',
    `<form data-form="save">${draft ? '<div class="draft-alert">有一份暂存改稿尚未应用。以下将保存当前版本。' + btn('expand-prompt', '查看改稿', 'file-pen-line', 'link small') + '</div>' : ''}<label>方案名称<input required autofocus name="name" maxlength="50" value="${esc(title?.trim() || titleFor(r))}"></label>
 <p>${languageNames[lang]} · ${r.edit?.lang === lang ? '包含手改稿' : '按当前搭配生成'} · ${locks ? '锁定 ' + locks + ' 项' : '无锁定项'}<br>保存到当前浏览器。可在「我的方案」中继续编辑或导出。</p><button class="primary wide-button" type="submit">${icon('bookmark-plus')}保存到我的方案</button></form>`,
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
const savedSize = 12
export function savedResults(s: Workspace, items: Saved[], query: string, page: number) {
  const matches = findRecipes(items, query)
  const count = Math.max(1, Math.ceil(matches.length / savedSize)),
    pos = Math.max(0, Math.min(page, count - 1))
  const pager =
    count > 1
      ? `<div class="pagers">${btn('saved-page/' + (pos - 1), '', 'chevron-left', 'icon', 'aria-label="上一页"' + (!pos ? ' disabled' : ''))}<span>${pos + 1} / ${count}</span>${btn('saved-page/' + (pos + 1), '', 'chevron-right', 'icon', 'aria-label="下一页"' + (pos === count - 1 ? ' disabled' : ''))}</div>`
      : ''
  const rows = matches
    .slice(pos * savedSize, (pos + 1) * savedSize)
    .map(
      ({
        entry: a,
        i,
      }) => `<div class="saved-item"><div class="mini-preview"${a.orbit ? ` data-saved-view="${i}"` : ''}>${a.orbit ? icon('box', 18) : plate(a.recipe, 'auto', 0, false, s.pack).markup}</div>
 <div class="saved-title"><button type="button" data-do="resume/${i}" class="resume" aria-label="${a.orbit ? '打开机位' : '继续编辑'}${esc(a.title)}"><strong title="${esc(a.title)}">${esc(a.title)}</strong>
<small>${esc([a.recipe.basedOn && !a.title.startsWith('#' + String(a.recipe.basedOn).padStart(3, '0')) ? (a.recipe.builtInBook ? '源自内置 #' : '源自 #') + String(a.recipe.basedOn).padStart(3, '0') : '', languageNames[savedLanguage(a, s.lang)], a.orbit ? (a.orbit.references ? '配合参考图' : '纯文字') : a.plan ? '千问方案' : a.shot ? '试拍方案' : a.recipe.edit ? '手改稿' : '', a.locks?.length ? '锁定 ' + a.locks.length + ' 项' : '', a.orbit ? lensSummary(a.orbit) : ratios[a.recipe.ratio]].filter(Boolean).join(' · '))}</small>
<small>${esc(a.orbit ? [option(a.recipe, 'scene').name, '缩放 ' + Math.round(a.orbit.view.zoom * 100) + '%', a.orbit.view.upper ? '上身' : ''].filter(Boolean).join(' · ') : [option(a.recipe, 'outfit').name, poseName(a.recipe)].join(' · '))}</small></button>
 <div>${btn('load/' + i, a.orbit ? '打开机位' : '使用', '', 'link tiny')}${a.orbit ? btn('borrow-view/' + i, '套用机位', '', 'link tiny', 'title="保留当前搭配，与原方案同机位对照"') : ''}${a.orbit ? btn('recipe-only/' + i, '只用搭配', '', 'link tiny', 'title="只把原搭配载入创作台，不使用保存的机位"') : btn('compare-saved/' + i, '与当前对比', '', 'link tiny')}${btn('export-one/' + i, '导出', '', 'link tiny')}</div></div>${glyph('remove/' + i, '删除方案', 'trash-2')}</div>`,
    )
    .join('')
  return `<div class="shelf-row saved-pager"><small role="status">${query.trim() ? '找到 ' + matches.length + ' / ' : ''}${items.length} 套方案</small>${pager}</div>
  <div class="saved-list">${rows || bookHint(s, query) || '<div class="empty-small">没有匹配的方案，试试款式名称或图卡编号。</div>'}</div>`
}
function unfinished(drafts: EditDraft[], volatile: boolean) {
  if (!drafts.length) return ''
  return `<section class="draft-list"><h3>临时改稿 · ${drafts.length}</h3>
  <p>${volatile ? '此浏览器暂时无法写入。刷新前请另存或复制。' : '本标签页保留最近 ' + draftLimit + ' 份。另存后可长期使用，导出全部仅包含已保存方案。'}</p>
  <div>${drafts
    .map(
      (draft, i) => `<div class="draft-pill">
  ${btn('continue-draft/' + i, '<span><strong>' + esc(draft.title.trim() || '未命名改稿') + '</strong><small>' + languageNames[draft.base.language!] + (draft.applied ? ' · 已应用' : '') + ' · ' + esc(draft.positive.trim().slice(0, 72) || '正向提示词为空') + '</small></span><b>继续编辑</b>', '', 'draft-entry')}
  ${glyph('trash-draft/' + i, '删除临时改稿', 'trash-2')}</div>`,
    )
    .join('')}</div></section>`
}
export function library(
  s: Workspace,
  items: Saved[],
  temporary = false,
  drafts: EditDraft[] = [],
  volatile = false,
) {
  const pack = s.pack?.addon
  return body(
    '我的方案',
    `<div class="pop-text"><div class="row gap pad-bottom">${btn('import', '导入方案', 'file-input', 'plain flex1')}${btn('export', '导出全部', 'download', 'plain flex1', items.length ? '' : 'disabled')}</div>
    ${unfinished(drafts, volatile)}
    ${s.pack?.recipeBook?.length ? btn('book', '<span>搭配册 <b>' + s.pack.recipeBook.length + '</b></span><small>按编号看构图和提示词</small>' + icon('chevron-right', 16), 'book-open', 'book-jump') : ''}
    ${temporary ? '<p class="save-warning" role="status">本次更改仅保留在当前页面。关闭前请导出全部方案。</p>' : ''}
    ${
      items.length
        ? `<label class="find-pack saved-find">${icon('search', 16)}<input id="search-saved" type="search" aria-label="搜索我的方案" placeholder="搜方案名、图卡编号或提示词" maxlength="100"></label>
    <div id="saved-results">${savedResults(s, items, '', 0)}</div>`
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
  const items = [s.compare!, selectedVersion(s)]
  const [a, b] = items.map((item) => item.recipe)
  const different = diff(a, b)
  const languages = items.map((item) => savedLanguage(item, s.lang))
  const locks = items[0].locks
  if (JSON.stringify(items[0].plan) !== JSON.stringify(items[1].plan)) different.push('千问设置')
  if (JSON.stringify(items[0].shot) !== JSON.stringify(items[1].shot)) different.push('试拍参数')
  const settings = items.map(({ plan, shot }) =>
    plan
      ? [
          plan.client === 'qwen' ? 'Qwen Code' : 'Codex',
          plan.model,
          plan.size.replace('*', ' × '),
          plan.include ? '附负面词' : '仅正向词',
        ].join(' · ')
      : shot
        ? '试拍 · 种子 ' + shot.seed + ' · ' + (shot.pass === 'fine' ? '精细' : '快速')
        : '',
  )
  if (languages[0] !== languages[1]) different.push('提示词语言')
  if (locks && (locks.length !== s.locks.size || locks.some((k) => !s.locks.has(k))))
    different.push('锁定项')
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
 ${settings[i] ? '<p class="compare-settings">' + esc(settings[i]) + '</p>' : ''}<details><summary>查看提示词 · ${languageNames[languages[i]]}${icon('chevron-down', 14)}</summary><p>${esc(prompt(r, languages[i]).positive)}</p><b>负面提示词</b><p>${esc(prompt(r, languages[i]).negative) || '无'}</p></details></div>`,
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
    `<div class="expanded">${im.markup}</div><p>${s.mode === 'board' ? '搭配板按所选图卡和动作组合，发型和服装细节以提示词为准。' : im.diagram ? '构图用于预估位置、轮廓和裁切，具体外观以提示词和参考图为准。' : '这是预先生成的样片，修改后的组合可在构图中查看。'}${btn('back-stage', '回到预览区', 'panels-top-left', 'link small return-stage')}</p>`,
    'zoom',
  )
}
export function writing(s: Workspace, words: Wording) {
  return body(
    '完整提示词 · ' + languageNames[s.lang],
    `<div class="pop-text">
    <p class="draft-status" id="draft-status" role="status">改稿先暂存在本标签页。应用后会替换当前提示词，另存可长期保留。</p>
    <div class="editing-row"><label for="edited-prompt">正向提示词</label>${btn('edited', '复制正向词', 'copy', 'link small')}</div>
    <textarea rows="8" id="edited-prompt" aria-label="正向提示词" maxlength="8000" aria-describedby="draft-status">
${esc(words.positive)}</textarea>
    ${s.lang === 'sd' ? '<div id="tags-tools"></div>' : ''}
    <div class="editing-row"><label for="edited-negative">负面提示词</label>${btn('edited-both', '复制正向和负面词', 'copy-plus', 'link small')}</div>
    <textarea rows="3" id="edited-negative" maxlength="3000">
${esc(words.negative)}</textarea>
    <label for="edited-name">手改稿名称</label>
    <div class="edit-store"><input id="edited-name" maxlength="50" aria-label="手改稿名称" value="${esc(words.title)}"></div>
    <p class="edit-hint">调整搭配会重新生成提示词。点「另存手改稿」可在「我的方案」找回原文。</p>
    </div>
    <div class="dialog-foot editor-foot">${btn('apply-edit', '应用到当前', 'check', 'plain flex1') + btn('save-edit', '另存手改稿', 'bookmark-plus', 'primary flex1')}</div>`,
    'editing',
  )
}
export function mobilePanel(s: Workspace) {
  return body(
    '当前方案',
    `<div id="mobile-ins" class="inspector">${inspector(s, true)}</div>`,
    'mobile-panel',
  )
}
export function copyOptions() {
  return body(
    '复制与导出',
    `<div class="pop-text opts">
 ${btn('copy', '复制正向提示词', 'copy', 'plain') + btn('copy-negative', '复制负面提示词', 'circle-minus', 'plain') + btn('copy-all', '复制正向和负面词', 'copy-plus', 'plain') + btn('expand-prompt', '编辑后复制', 'file-pen-line', 'plain') + btn('download', '下载 TXT', 'file-down', 'plain') + btn('current-json', '导出当前方案 JSON', 'file-json', 'plain') + btn('bones', '导出姿势骨架', 'person-standing', 'plain') + btn('plan/open', '千问生图', 'sparkles', 'plain')}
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
const allKinds = ['all', 'face', 'hair', 'outfit', 'pose', 'scene'] as const
const quickFilters = {
  all: ['原创新作', '多视角', '私房', '吊带', '短裙', '场景', '窗边'],
  face: ['杏眼', '鹅蛋', '心形'],
  hair: ['短发', '刘海', '低髻', '卷发'],
  outfit: [
    '原创新作',
    '多视角',
    '吊带',
    '旗袍',
    '汉服',
    '晚礼服',
    '紧身',
    '半透明',
    '露背',
    '深 V',
    '蕾丝',
    '短裤',
    '短裙',
    '露肩',
    '泳装',
    '私房',
  ],
  pose: ['多视角', '比心', '坐姿', '蹲姿', '卧姿', '跪姿', '私房', '站姿', '全身', '杯子', '背影'],
  scene: ['多视角', '影棚', '窗', '灯', '沙发', '花', '海'],
}
function lookFocus(s: Workspace, entry: Saved, i: number, inBook: boolean) {
  const r = entry.recipe,
    ex = bookExample(s.pack, entry, i)
  const tag = '#' + String(bookNumber(entry, i)).padStart(3, '0')
  const im = plate(r, 'auto', 0, false, s.pack)
  const view = (inBook ? 'book-view/' : 'find-look/') + i
  const label = esc(option(r, 'outfit').name)
  const badge = ex?.comparison
    ? '有千问对照'
    : im.diagram
      ? '构图示意'
      : entry.shot
        ? '试拍样片'
        : '参考样片'
  return `<div class="mix-item focus-look">
  ${btn(view, '<span class="mix-image">' + im.markup + '</span>', '', 'focus-preview', 'aria-label="查看 ' + tag + ' 的搭配详情"')}
  <section class="focus-info">
   <small>${tag} <span>·</span> ${badge}</small>
   <strong>${label}</strong>
   <div class="focus-attribute">${icon('person-standing', 15)}<span>${esc(poseName(r))}</span></div>
   <div class="focus-attribute">${icon('mountain-snow', 15)}<span>${esc(option(r, 'scene').name)}</span></div>
   <div class="focus-actions">${btn(view, '查看搭配', '', 'plain minor') + btn('book-use/' + i, '采用', 'check', 'primary minor')}</div>
  </section></div>`
}
function accentCard(s: Workspace, item: Accent) {
  const on = selected(s.recipe, item.kind) === item
  const caption = accentNames[item.kind] + ' · ' + item.code
  const image = `<span class="card-pic">${packThumb(views(item.code)[0].art)}${on ? '<i>' + icon('check', 14) + '</i>' : ''}</span>`
  return `<div class="gallery-box accent-card">${btn(
    'accent/gallery/' + item.code,
    image + '<small>' + esc(caption) + '</small><strong>' + esc(item.name) + '</strong>',
    '',
    'pack-choice',
    active(on) + ' aria-haspopup="dialog"',
  )}</div>`
}
function lookPieces(s: Workspace, r: Recipe) {
  const pack = s.pack!
  const links = (['outfit', 'pose', 'scene'] as const)
    .map((kind) => {
      const art = visualFor(r, kind, pack)
      if (!art) return ''
      const i = pack.entries.findIndex((e) => e.kind === kind && e.visual === art)
      if (i < 0) return ''
      const item = pack.entries[i]
      return (
        '<div class="gallery-box">' +
        btn(
          'detail/' + i,
          '<span class="card-pic">' +
            packThumb(art) +
            '</span><small>' +
            esc(packKinds[kind] + ' · ' + item.data.code) +
            '</small><strong>' +
            esc(item.data.name) +
            '</strong>',
          '',
          'pack-choice',
        ) +
        '</div>'
      )
    })
    .join('')
  const details = accentKinds
    .map((kind) => {
      const item = selected(r, kind)
      return item ? accentCard(s, item) : ''
    })
    .join('')
  return links || details
    ? `<h3 class="piece-heading">也可以只挑一项</h3><div class="look-pieces">${links}${details}</div>`
    : ''
}
export function packNotice(s: Workspace) {
  if (!s.packState) return ''
  const text =
    s.packState === 'loading'
      ? '正在读取附加素材，暂时只显示内置图卡。'
      : s.packState === 'ready'
        ? '附加图卡已就绪。切换后会保留搜索词。'
        : '附加素材未能载入，目前只显示内置内容。'
  return `<div class="pack-notice" role="status"><span>${text}</span>${s.packState === 'loading' ? '' : btn(s.packState === 'ready' ? 'load-cards' : 'retry-cards', s.packState === 'ready' ? '查看完整图库' : '重试', '', 'link small')}</div>`
}
function bookHint(s: Workspace, query: string, pieces = false) {
  if (s.packState) return ''
  const n = lookNumber(query),
    book = s.pack?.recipeBook
  if (n === undefined || !book?.length) return ''
  const found = findBook(book, query)[0]
  if (!found)
    return `<div class="book-miss">当前搭配册共 ${book.length} 组，没有这个编号。${btn('quick-book', '浏览搭配册', '', 'link small')}</div>`
  const { entry, i } = found
  return lookFocus(s, entry, i, false) + (pieces ? lookPieces(s, entry.recipe) : '')
}
export function gallery(
  s: Workspace,
  k: Extend | 'all',
  query = '',
  topic = '',
  shelf: Shelf = 'all',
  page = 0,
) {
  const pack = s.pack!
  const items = pack.entries
  const pool = items.filter(
    (x) =>
      shelf === 'all' ||
      (shelf === 'views'
        ? viewCount(referenceCode(x) ?? '') > 1
        : shelf === 'favorite'
          ? s.favorites.has(favoriteKey(x))
          : shelf === 'import'
            ? x.source === 'import'
            : x.source !== 'import'),
  )
  const filter = pool.filter((x) => k === 'all' || k === x.kind)
  const categories = [...new Set(filter.map((x) => x.group))]
  const results = filter.filter((x) => (!topic || x.group === topic) && matches(x, query))
  const hint = bookHint(s, query, !results.length)
  // Keep the main library's counts, pages and ordering intact. A mixed query
  // gets one small link, a query exclusive to set details gets their cards.
  const extras = !hint && query.trim() ? findAccents(query) : []
  const onlyExtras =
    !results.length &&
    extras.length > 0 &&
    (shelf === 'all' || shelf === 'studio') &&
    !topic &&
    k === 'all'
  const count = onlyExtras ? extras.length : results.length
  const more =
    extras.length && !onlyExtras
      ? btn(
          'accent/gallery/find',
          '配饰与布景 ' + extras.length + icon('chevron-right', 14),
          '',
          'link accent-hits',
          'aria-haspopup="dialog" aria-label="查看配饰与布景中匹配的 ' + extras.length + ' 项"',
        )
      : ''
  const summary =
    hint && !results.length
      ? '在搭配册中按编号查找'
      : onlyExtras
        ? '配饰与布景 · ' + count + ' 项'
        : count +
          ' 张图卡' +
          (more || ' · ' + (shelf === 'favorite' ? '收藏保存在本机' : '选择图卡可看细节与搭配'))
  const chunk = 60
  const max = Math.max(1, Math.ceil(count / chunk))
  const pos = Math.min(Math.max(0, page), max - 1)
  const pages = () =>
    max > 1
      ? `<div class="pagers">${btn('gallery-page/' + (pos - 1), '', 'chevron-left', 'icon', 'aria-label="上一页"' + (!pos ? ' disabled' : ''))}<span>${pos + 1} / ${max}</span>${btn('gallery-page/' + (pos + 1), '', 'chevron-right', 'icon', 'aria-label="下一页"' + (pos === max - 1 ? ' disabled' : ''))}</div>`
      : ''
  const source = (
    [
      ['all', '全部来源'],
      ['studio', '内置'],
      ['views', '多视角'],
      ...(pack.addon ? [['import', '已导入']] : []),
      ['favorite', '收藏'],
    ] as string[][]
  )
    .map(([key, name]) =>
      btn('shelf/' + key, name, key === 'favorite' ? 'heart' : '', 'shelf-pill', active(key === shelf)),
    )
    .join('')
  return body(
    '素材库',
    `<div class="catalog-head">${packNotice(s)}
 <div class="shelf-row library-sources"><div>${source}</div><div class="library-extras">${btn('accent/gallery/' + (k === 'scene' ? 'light' : 'accessory'), '配饰与布景 ' + accents.length, 'layers-3', 'link tiny')}${btn('choose-pack', '导入图卡', 'package-open', 'link tiny')}</div></div>
 <div class="gallery-kinds">${allKinds.map((t) => btn('extras-tab/' + t, packKinds[t] + '<small>' + (t === 'all' ? pool : pool.filter((a) => a.kind === t)).length + '</small>', '', 'gallery-kind', active(t === k))).join('')}</div>
 <div class="gallery-filters"><label class="find-pack">${icon('search', 16)}<input id="search-pack" type="search" placeholder="名称、编号或多个关键词" aria-label="搜索图卡" value="${esc(query)}"></label><select aria-label="素材分组" id="pack-topic"><option value="">所有分组</option>${categories.map((a) => `<option ${a === topic ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select></div>
 <div class="quick-list">${quickFilters[k]
   .filter((w) => filter.some((x) => matches(x, w)))
   .map((w) => btn('keyword/' + encodeURIComponent(w), w, '', 'micro', active(query === w)))
   .join('')}${query || topic ? btn('gallery-reset', '清空', 'rotate-ccw', 'link tiny') : ''}</div>
 <div class="shelf-row results-bar"><small role="status">${summary}</small>${pages()}</div></div>
 <div class="pop-text catalog-scroll">${hint}<div class="gallery-grid">${
   onlyExtras
     ? extras
         .slice(pos * chunk, (pos + 1) * chunk)
         .map((item) => accentCard(s, item))
         .join('')
     : results
         .slice(pos * chunk, (pos + 1) * chunk)
         .map((x) => {
           const index = items.indexOf(x)
           const fav = s.favorites.has(favoriteKey(x))
           const on = isSelected(s.recipe, x)
           const click =
             x.builtin && x.kind !== 'scene' && x.kind !== 'outfit' && x.kind !== 'pose'
               ? 'builtin/' + x.kind + '/' + x.base
               : 'detail/' + index
           const n = viewCount(referenceCode(x) ?? '')
           const caption = (k === 'all' ? packKinds[x.kind] + ' · ' : '') + x.data.code
           return `<div class="gallery-box ${x.kind}">${btn(click, `<span class="card-pic">${packThumb(x.visual)}${n > 1 ? `<b class="angle-count">${n} 视角</b>` : ''}${on ? '<i>' + icon('check', 14) + '</i>' : ''}</span><small>${esc(caption)}</small><strong>${esc(x.data.name)}</strong>`, '', 'pack-choice' + (x.builtin ? ' default-card' : ''), active(on))}${btn('fav/' + index, '', 'heart', 'heart-btn', active(fav) + ' aria-label="' + (fav ? '取消收藏' : '收藏') + esc(x.data.name) + '"')}</div>`
         })
         .join('')
 }</div>
 ${!count && !hint ? `<div class="no-results">${icon(shelf === 'favorite' ? 'heart' : 'search', 32)}<h3>${shelf === 'favorite' && !pool.length ? '还没有收藏图卡' : more ? '当前筛选下没有匹配的图卡' : '没有找到匹配的图卡'}</h3><p>${shelf === 'favorite' && !pool.length ? '点图卡右上角的心形按钮，留住常用款。' : more ? '可在上方查看配饰与布景中的结果。' : '试试清除筛选，或用更短的关键词。'}</p>${btn('gallery-all', '查看全部', 'images', 'plain minor')}</div>` : pages()}
 </div>`,
    'gallery',
  )
}
export function entry(a: Entry, i: number, pack: Pack, selected = false) {
  const ref = referenceCode(a)
  const looks = pack.looks.filter((l) => l.outfit === a || l.pose === a || l.scene === a)
  return body(
    a.data.code + ' · ' + a.data.name,
    `<div class="pop-text">
 ${ref ? anglePanel(ref, a.data.name) : `<div class="entry-art">${packThumb(a.visual)}</div>`}
 <div class="shelf-row"><small>${esc(a.group)} · ${a.source === 'import' ? '已导入' : a.credit ? '实景照片' : ref ? 'Shisei · CC0 1.0' : '内置参考'}</small>${a.credit ? `<a target="_blank" rel="noopener noreferrer" href="${esc(a.credit.source)}">${esc(a.credit.author)} · CC0</a>` : ''}</div>
 <p>${esc(a.data.zh)}</p>${a.data.shotZh ? `<p>${esc(a.data.shotZh)}</p>` : ''}
 ${ref ? '<p class="diagram-note">各视角独立绘制，局部细节可能略有差异。浏览参考图不会改变拍摄机位。</p>' : a.kind === 'pose' ? '<p class="diagram-note">姿势图只展示接近的轮廓，支点、手势与视线以文字为准。</p>' : ''}
 <div class="coordinate-row">
 ${a.kind === 'pose' ? btn('peek-entry/' + i, '3D 预览', 'box', 'plain minor coordinate-entry', 'aria-haspopup="dialog"') : ''}
 ${['outfit', 'pose', 'scene'].includes(a.kind) ? btn('with-card/' + i, a.kind === 'pose' ? '智能搭配' : '用这张图卡智能搭配', 'wand-sparkles', 'plain minor coordinate-entry', 'aria-haspopup="dialog"') : ''}
 </div>
 ${looks.map((l) => `<div class="look-pair"><small>${esc([l.outfit.data.name, l.pose.data.name, l.scene.data.name].join(' · '))}</small>${btn('apply-look/' + pack.looks.indexOf(l), '套用整组', 'wand-sparkles', 'link small')}</div>`).join('')}
 </div><div class="dialog-foot">${btn(selected ? 'selection' : 'back-gallery', selected ? '返回搭配' : '返回图库', 'arrow-left', 'plain flex1') + btn('apply-entry/' + i, '采用这张图卡', 'check', 'primary flex1')}</div>`,
    'entry-view',
  )
}

export function skeleton(fromPhoto: boolean) {
  return body(
    '导出姿势',
    `<div class="pop-text">
 <div class="bones"></div><a class="save-pose link small" download="FrameCue-pose.png" hidden>点此保存骨架图 PNG</a><p>${fromPhoto ? '使用当前参考图里选中的人物。遮挡、不确定或画面外的关节不连线。' : '按当前画幅和构图示意导出。需要完整的腿部和脚踝时，请先改为全身景别。'}</p>
 <p>采用 COCO 18 点顺序。PNG 可用作姿势参考，JSON 供支持相同点序的工具读取。仅含人体骨架，不含原图、表情或手指关键点。</p>
 <div class="row gap">${btn('bones-json', '关键点 JSON', 'file-json', 'plain flex1') + btn('bones-png', '骨架图 PNG', 'download', 'primary flex1')}</div>${fromPhoto ? '<p class="detail">部分姿势编辑器只显示置信度为 1 的点。兼容版将可见点设为 1，未观测点仍为 0。</p>' + btn('bones-compat', '编辑器兼容 JSON（0 / 1）', 'file-json', 'link small') : ''}</div>`,
  )
}

export function selection(s: Workspace) {
  const r = s.recipe
  const edits = changesFromBook(r, s.pack)
  const origin = edits?.length
    ? `<p class="selection-origin"><strong>改自 ${r.builtInBook ? '内置 ' : ''}#${String(r.basedOn).padStart(3, '0')}</strong>　${esc(edits.join('、'))}已变化。要保留当前组合，请保存方案。</p>`
    : ''
  const values = (['face', 'outfit', 'pose', 'scene'] as const)
    .map((kind, i) => {
      const custom = r.custom[kind]
      const match = s.pack?.entries.find(
        (o) => o.kind === kind && o.data.code === custom?.code && o.data.zh === custom?.zh,
      )
      const head = ['人物', '穿搭', '动作', '场景'][i]
      const ref = match && referenceCode(match)
      const more =
        ref && viewCount(ref) > 1
          ? btn(
              'detail-selected/' + s.pack!.entries.indexOf(match!),
              '看' + viewCount(ref) + '个视角',
              'images',
              'link tiny',
            )
          : ''
      const name = kind === 'pose' ? poseName(r) : option(r, kind).name
      const desc = prompt({ ...r, edit: undefined }, 'zh').blocks[i].text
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
      return `<div class="selection-item"><div class="selection-art" style="--card-ratio:${match?.visual.aspect || 1}">${view}</div><div><div class="selection-line"><small>${head}${custom && !match ? ' · 相近样式' : ''}</small>${more}${btn('goto/' + i, '调整', 'pencil-line', 'link small')}</div><strong>${esc(name)}</strong>
  <p>${esc(desc)}</p>${kind === 'outfit' ? '<div class="trims">' + trimArt(r) + '</div>' : ''}</div></div>`
    })
    .join('')
  return body(
    '当前搭配图卡',
    `<div class="pop-text">${origin}<p>分开查看每项参考。人物图卡里的服装和背景不会自动带入提示词。</p><div class="selection-list">${values}</div>${
      r.accents
        ? `<div class="selected-set">${accentKinds
            .map((k) => {
              const t = selected(r, k)
              return t
                ? btn(
                    'accent/selection/' + k,
                    accentNames[k] + ' · ' + esc(t.name),
                    'pencil-line',
                    'link small',
                  )
                : ''
            })
            .join('')}</div>`
        : ''
    }</div>`,
    'lineup',
  )
}

export function book(
  s: Workspace,
  query: string,
  page: number,
  sources?: { imported: number; studio: number; inStudio: boolean },
) {
  if (s.packState === 'loading')
    return body(
      '搭配册',
      `<div class="mix-head book-head"><label class="find-pack saved-find">${icon('search', 16)}<input id="search-book" type="search" value="${esc(query)}" placeholder="搜编号、穿搭、动作或场景" aria-label="搜索搭配册" maxlength="100"></label><small role="status">载入中</small></div>
     <div class="book-options"></div><div class="pop-text mix-scroll"><p class="empty-small" data-wait-book>正在读取搭配册。可以先输入编号，载入后显示结果。</p></div>
     <div class="dialog-foot mix-foot">${btn('extras/all', '浏览内置图卡', 'images', 'plain minor')}</div>`,
      'mix-dialog book-dialog',
    )
  const all = s.pack?.recipeBook || []
  const linked = all
    .map((entry, i) => ({ entry, i, ex: bookExample(s.pack, entry, i) }))
    .filter((x) => hasSample(x.entry.recipe, s.pack))
  const paired = linked.filter((x) => x.ex?.comparison)
  const recent = all.map((entry, i) => ({ entry, i })).filter(({ entry }) => recentLook(entry))
  const dressed = all.map((entry, i) => ({ entry, i })).filter(({ entry }) => entry.recipe.accents)
  const matches =
    query === '含布景' && dressed.length
      ? dressed
      : query === '有样片'
        ? linked
        : query === '千问实测'
          ? paired
          : query === '本期新增' && recent.length
            ? recent
            : findBook(all, query)
  const tabs = sources
    ? `<div class="book-sources" role="group" aria-label="切换搭配册">
   ${btn('book-source/import', '已导入 ' + sources.imported, '', 'book-switch', active(!sources.inStudio))}
   ${btn('book-source/studio', '内置 ' + sources.studio, '', 'book-switch', active(sources.inStudio))}
  </div>`
    : ''
  const shortcuts = `<div class="book-options">${tabs}${packNotice(s)}<div class="book-filters">
  ${btn('quick-book', '全部', '', 'micro', active(!query))}
  ${recent.length ? btn('book-new', '本期新增 ' + recent.length, '', 'micro', active(query === '本期新增')) : ''}
  ${dressed.length ? btn('book-dressed', '含布景 ' + dressed.length, '', 'micro', active(query === '含布景')) : ''}
  ${linked.length ? btn('book-samples', '有样片 · ' + linked.length, 'image', 'micro', active(query === '有样片')) : ''}
  ${paired.length ? btn('book-photos', '千问实测', 'columns-2', 'micro', active(query === '千问实测')) : ''}
  </div></div>`
  const pages = Math.max(1, Math.ceil(matches.length / 6))
  const pos = Math.max(0, Math.min(pages - 1, page))
  const tiles = matches
    .slice(pos * 6, (pos + 1) * 6)
    .map(({ entry: { title, recipe: r }, i }) => {
      if (matches.length === 1) return lookFocus(s, all[i], i, true)
      const label = title.match(/^(\d{1,3})\s*[·.、-]\s*(.+)$/)
      const ex = bookExample(s.pack, all[i], i)
      const short = label?.[2] || title
      const tag = String(bookNumber(all[i], i)).padStart(3, '0')
      const detail = [
        option(r, 'scene').name,
        short.includes(poseName(r)) ? fields.frame[r.parts.frame].name : poseName(r),
      ].join(' · ')
      return `<div class="mix-item">${btn(
        'book-view/' + i,
        `<div class="mix-image">${plate(r, 'auto', 0, false, s.pack).markup}<b>${tag}${ex?.comparison ? ' · 有千问对照' : hasSample(r, s.pack) ? ' · 有样片' : ex ? ' · 另有试拍' : r.accents ? ' · 含布景' : ''}</b></div><strong title="${esc(short)}">${esc(short)}</strong><small>${esc(detail)}</small>`,
        '',
        'mix-art',
      )}<div>${btn('book-view/' + i, '查看', '', 'link tiny') + btn('book-use/' + i, '采用', 'check', 'link tiny')}</div></div>`
    })
    .join('')
  return body(
    '搭配册',
    `<div class="mix-head book-head"><label class="find-pack saved-find">${icon('search', 16)}<input id="search-book" type="search" value="${esc(query)}" placeholder="搜编号、穿搭、动作或场景" aria-label="搜索搭配册" maxlength="100"></label><small role="status">${matches.length} / ${all.length} 组</small></div>
 ${shortcuts}
 <div class="pop-text mix-scroll">${tiles ? '<div class="mix-board">' + tiles + '</div>' : '<div class="empty-small">没有匹配的搭配。当前搭配册共 ' + all.length + ' 组，可换个编号或关键词。</div>'}</div>
 <div class="dialog-foot mix-foot"><div class="pagers">${btn('book-page/' + (pos - 1), '', 'chevron-left', 'icon', 'aria-label="上一页"' + (!pos ? ' disabled' : ''))}<span>${matches.length ? pos + 1 : 0} / ${pages}</span>${btn('book-page/' + (pos + 1), '', 'chevron-right', 'icon', 'aria-label="下一页"' + (pos === pages - 1 ? ' disabled' : ''))}</div>
 <span class="flex1"></span>${btn('library', '我的方案', 'arrow-left', 'plain minor') + btn('book-export', '导出整册', 'download', 'primary minor')}</div>`,
    'mix-dialog book-dialog',
  )
}

export function bookDetail(s: Workspace, entry: Saved, i: number) {
  const { recipe: r, title } = entry
  const lang = savedLanguage(entry, s.lang)
  const p = prompt(r, lang)
  const ex = bookExample(s.pack, entry, i)
  const n = ex ? s.pack!.examples.indexOf(ex) : -1
  const alreadyPaired =
    entry.shot &&
    ex?.shot &&
    !ex.comparison &&
    hasSample(r, s.pack) &&
    (['seed', 'pass', 'pose', 'adapt'] as const).every((k) => ex.shot![k] === entry.shot![k])
  const link =
    ex && !alreadyPaired
      ? btn(
          (ex.comparison ? 'book-result/' : 'example/') + n,
          packThumb(ex.photo) +
            '<span><strong>' +
            (ex.comparison ? '打开千问实测与原指令' : '采用样片设置') +
            '</strong><small>' +
            esc(ex.title) +
            ' · 试拍设置可能与本组不同</small></span>' +
            icon('chevron-right', 16),
          '',
          'book-sample',
        )
      : ''
  const caption = [option(r, 'outfit').name, poseName(r), option(r, 'scene').name].join(' · ')
  return body(
    title,
    `<div class="pop-text"><div class="duo-art">${plate(r, 'auto', 0, false, s.pack).markup}</div>
  ${
    r.accents
      ? `<div class="book-set">${accentKinds
          .map((k) => {
            const part = selected(r, k)
            return part ? `<span>${packThumb(views(part.code)[0].art)}${esc(part.name)}</span>` : ''
          })
          .join('')}</div>`
      : ''
  }
  <div class="book-detail-pose"><small>${esc(caption)}</small><div>${btn('peek-book/' + i, '3D 预览', 'box', 'link small', 'aria-haspopup="dialog"')}${btn('prepare-book/' + i, hasSample(r, s.pack) ? '成片对照' : '出图准备', 'layers-3', 'plain minor', 'aria-haspopup="dialog"')}</div></div>${entry.shot ? '<small>试拍种子 ' + entry.shot.seed + ' · ' + (entry.shot.pass === 'fine' ? '精细成图' : '快速试拍') + '</small>' : ''}${link}<p>${esc(p.positive)}</p><details class="neg"><summary>负面提示词${icon('chevron-down', 16)}</summary><p>${esc(p.negative) || '无'}</p></details></div>
  <div class="dialog-foot">${btn('book-back', '返回', 'arrow-left', 'plain') + btn('book-copy/' + i, '复制' + (lang === 'en' ? '英文' : lang === 'sd' ? '标签' : '中文'), 'copy', 'plain') + btn('book-use/' + i, '采用搭配', 'check', 'primary flex1')}</div>`,
    'mix-detail',
  )
}
