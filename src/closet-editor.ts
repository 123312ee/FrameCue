import {
  createElement,
  ArrowLeft,
  ArrowRight,
  BookmarkPlus,
  Check,
  ChevronDown,
  Copy,
  Dices,
  Download,
  Expand,
  Heart,
  Layers3,
  LockKeyhole,
  LockKeyholeOpen,
  Plus,
  Redo2,
  RotateCcw,
  Search,
  Shirt,
  Shuffle,
  Trash2,
  Undo2,
  X,
} from 'lucide'
// The parent workbench may have thousands of icons. Keep this dialog's icons
// local so editing a sleeve never causes a document-wide repaint.
const glyphs: Record<string, typeof Shirt> = {
  'arrow-left': ArrowLeft,
  'arrow-right': ArrowRight,
  'bookmark-plus': BookmarkPlus,
  check: Check,
  'chevron-down': ChevronDown,
  copy: Copy,
  dices: Dices,
  download: Download,
  expand: Expand,
  heart: Heart,
  'layers-3': Layers3,
  'lock-keyhole': LockKeyhole,
  'lock-keyhole-open': LockKeyholeOpen,
  plus: Plus,
  'redo-2': Redo2,
  'rotate-ccw': RotateCcw,
  search: Search,
  shirt: Shirt,
  shuffle: Shuffle,
  'trash-2': Trash2,
  'undo-2': Undo2,
  x: X,
}
const icons = new Map<string, string>()
function icon(name: string, size = 18) {
  const key = name + size
  if (!icons.has(key))
    icons.set(
      key,
      createElement(glyphs[name], {
        width: size,
        height: size,
        'stroke-width': 1.8,
        'aria-hidden': 'true',
      }).outerHTML,
    )
  return icons.get(key)!
}
import { safe as esc, saveData, tileStyle } from './assets.ts'
import { stackOrder, slotNames, accessorySlots } from './closet-catalog.ts'
import { closetPreview, piecePreview, texturePreview } from './closet-art.ts'
import { palette, colorName, closetMaterials, fabric } from './closet-materials.ts'
import {
  changeCloset,
  closetText,
  currentCloset,
  customPiece,
  designFor,
  inFrame,
  lockSlot,
  orderSlot,
  pieceOptions,
  pieceText,
  randomSlot,
  randomizeCloset,
  readCloset,
  slotEdit,
  type Closet,
  type ClosetSlot,
  type Piece,
  type OptionKey,
} from './closet.ts'
import {
  closetFromSet,
  findCards,
  importClosetPack,
  loadShelf,
  pickGroup,
  saveSelection,
  shelfCards,
  storeShelf,
  inspectChanges,
  type Card,
  type Shelf,
} from './closet-shelf.ts'
import type { Pack } from './packs.ts'
import type { Recipe, Language } from './engine.ts'

type Host = { recipe: Recipe; apply: (r: Recipe) => void; slot?: ClosetSlot; pack?: Pack }
type Category = ClosetSlot | 'set' | 'mine' | 'search'
type Tab = 'edit' | 'stack' | 'text'
type Draft = { data: Closet; resetFinish: boolean }
const mainTabs = [
  'top',
  'bottom',
  'dress',
  'outer',
  'socks',
  'shoes',
  'accessory',
  'set',
  'mine',
] as const
const names = { ...slotNames, accessory: '配饰', set: '整套', mine: '收藏', search: '全库' }
const params: Record<OptionKey, string> = {
  fit: '松紧',
  neck: '领口',
  sleeve: '袖型',
  length: '长度',
  pattern: '图案',
  wear: '穿法',
  style: '风格',
  hem: '剪裁',
  sheen: '光泽',
}
const tips: Record<ClosetSlot, string> = {
  top: '上衣、吊带或衬衫',
  bottom: '裤装、半裙或短裙',
  dress: '连衣裙、礼服或连体装',
  outer: '开衫、外套或西装',
  socks: '丝袜、短袜或中筒袜',
  shoes: '球鞋、短靴或高跟鞋',
  accessory: '项链或围巾',
  bag: '手提包或斜挎包',
  hat: '帽子或发饰',
  belt: '腰带或腰链',
  earrings: '耳钉或耳坠',
}
const defaultLabel = (k: Category) =>
  k === 'mine'
    ? '搜索收藏'
    : k === 'set'
      ? '按图卡名、款式或编号查找'
      : k === 'search'
        ? '搜索所有单品和图卡'
        : '搜索' + (k === 'accessory' ? '包袋、耳饰、项链等' : tips[k])
const control = (cmd: string, text: string, glyph = '', cl = '', attrs = '') =>
  `<button type="button" data-cc="${esc(cmd)}" class="${cl}" ${attrs}>${glyph ? icon(glyph, 16) : ''}${text}</button>`
const tool = (cmd: string, title: string, glyph: string, cl = '', attrs = '') =>
  control(cmd, '', glyph, 'cc-icon ' + cl, `title="${esc(title)}" aria-label="${esc(title)}" ${attrs}`)
const on = (v: boolean) => 'aria-pressed="' + v + '"'
const disable = (v: boolean) => (v ? 'disabled' : '')
const identity = (k: ClosetSlot) => 'data-item-slot="' + k + '"'
function cardHTML(c: Card, stars: string[], chosen: boolean) {
  const image =
    c.tile && /^(?:\.\/assets\/[A-Za-z0-9_/.-]+|blob:[^"'()<>\\\s]+)$/.test(c.tile.url)
      ? `<span class="cc-picture" style="${esc(tileStyle(c.tile))}"></span>`
      : c.piece
        ? piecePreview(c.piece)
        : c.set
          ? closetPreview(c.set)
          : ''
  const star = stars.includes(c.key)
  const description = c.piece ? pieceText(c.piece) : c.name
  return `<article class="cc-card" data-key="${esc(c.key)}">
    <button type="button" data-cc="choose/${esc(c.key)}" draggable="true" aria-label="${esc(c.name)}" aria-pressed="${chosen}" title="${esc(description)}">
    <span class="cc-thumb">${image}<i>${icon('check', 13)}</i></span>
    <span class="cc-info">${c.piece ? `<b style="--chip:${c.piece.color}"></b>` : ''}<span>${esc(c.name)}</span></span>
    </button>
    ${c.saved !== undefined ? tool('delete/' + c.saved, '删除已保存的 ' + c.name, 'trash-2', 'cc-fav') : tool('star/' + c.key, (star ? '取消收藏' : '收藏') + c.name, 'heart', 'cc-fav', on(star))}
  </article>`
}
function optionSelect(key: OptionKey, p: Piece, slot: ClosetSlot) {
  const choices = Object.entries(pieceOptions[key]).filter(([id]) => {
    if (key === 'length') {
      if (slot === 'top') return ['crop', 'hip', 'thigh'].includes(id)
      if (slot === 'outer') return id !== 'floor'
      return id !== 'crop' && id !== 'hip'
    }
    if (key === 'wear')
      return (
        slot === 'outer' ? ['open', 'closed', 'drape'] : ['tucked', 'half', 'loose', 'side']
      ).includes(id)
    return true
  })
  return `<label>${params[key]}<select data-attr="${key}"><option value="">按原款</option>${choices.map(([id, [name]]) => `<option value="${id}" ${p[key] === id ? 'selected' : ''}>${esc(name)}</option>`).join('')}</select></label>`
}
const materialRows = [...new Set(closetMaterials.map((x) => x.group))].map(
  (group) => [group, closetMaterials.filter((m) => m.group === group)] as const,
)
function materialSelect(value: string) {
  return `<select data-attr="fabric" aria-label="单品材质">${materialRows.map(([g, materials]) => `<optgroup label="${g}">${materials.map((m) => `<option value="${m.id}" ${m.id === value ? 'selected' : ''}>${m.name}</option>`).join('')}</optgroup>`).join('')}</select>`
}
function editorHTML(p: Piece | undefined, slot: ClosetSlot, locked: boolean) {
  if (!p)
    return `<div class="cc-blank">${icon('shirt', 36)}<strong>还没有选择${slotNames[slot]}</strong><p>点选款式，或直接写下你想要的设计。</p>${control('custom', '添加自定义单品', 'plus', 'cc-soft')}</div>`
  const d = designFor(p),
    m = fabric(p.fabric)
  const basic: OptionKey[] =
    accessorySlots.includes(slot) || slot === 'socks' || slot === 'shoes'
      ? ['pattern', 'sheen', 'style', 'hem']
      : ['fit', 'length', 'hem', 'style', 'pattern', 'sheen']
  const fields: OptionKey[] = [
    ...(slot !== 'bottom' && ['top', 'outer', 'dress'].includes(slot)
      ? (['neck', 'sleeve'] as const)
      : []),
    ...basic,
    ...(['top', 'outer'].includes(slot) ? (['wear'] as const) : []),
  ]
  return `<div class="cc-selection"><span class="cc-icon-card">${piecePreview(p)}</span><div><small>${slotNames[slot]} · ${esc(d.group)}</small><h3 title="${esc(d.name)}">${esc(d.name)}</h3></div>
   ${tool('lock/' + slot, locked ? '解锁' + slotNames[slot] : '锁定' + slotNames[slot], locked ? 'lock-keyhole' : 'lock-keyhole-open', '', on(locked))}
   ${tool('remove/' + slot, '移除' + slotNames[slot], 'trash-2', '', disable(locked))}
   </div>
  ${locked ? '<p class="cc-note">这件单品已锁定。解锁后可以替换、调色或移除。</p>' : ''}
  <fieldset ${disable(locked)}>
   ${
     p.id !== 's11'
       ? `<div class="cc-title"><strong>颜色</strong><label class="cc-picker"><span data-tone>${colorName(p.color)} · ${p.color.toUpperCase()}</span><input aria-label="自选颜色" type="color" data-attr="color" value="${p.color}"></label></div>
    <div class="cc-swatches" role="group" aria-label="颜色预设">${palette.map(([hex, name]) => `<button type="button" title="${name}" aria-label="${name}" data-cc="tint/${hex}" aria-pressed="${hex === p.color}" style="--chip:${hex}"></button>`).join('')}</div>
    <div class="cc-surface"><span data-texture>${texturePreview(p)}</span><div><label>面料 ${materialSelect(p.fabric)}</label><small>${m.zhDetail}</small></div></div>
    <div class="cc-fields">${fields.map((k) => optionSelect(k, p, slot)).join('')}</div>
    <div class="cc-slider"><label for="cc-alpha">外层不透明度</label> <output id="cc-meter">${p.opacity === undefined ? '按原款' : p.opacity + '%'}</output>${tool('clear-alpha', '沿用原款透度', 'rotate-ccw')}</div>
    <input id="cc-alpha" data-attr="opacity" aria-describedby="cc-coverage" type="range" min="5" max="100" step="5" value="${p.opacity ?? 100}">
    <small id="cc-coverage">${['dress', 'top', 'bottom', 'outer'].includes(slot) ? '只调整外层，实色内衬保持完整。' : '只修改当前单品。'}</small>`
       : ''
   }
    <label class="cc-note-field">单品细节<textarea data-attr="note" rows="2" maxlength="160" placeholder="例　领边用窄幅金线滚边">${esc(p.note ?? '')}</textarea></label>
    <label class="cc-note-field">英文补充（可选）<input data-attr="noteEn" maxlength="260" value="${esc(p.noteEn ?? '')}" placeholder="Optional English detail"></label>
  </fieldset>
  <div class="cc-shortcuts">${control('reset-one', '恢复原款', 'rotate-ccw', 'cc-border', disable(locked))}${control('save-one', '存为单品', 'bookmark-plus', 'cc-border')}</div>
  <p class="cc-sentence" data-sentence>${esc(pieceText(p))}</p>`
}
function stackHTML(c: Closet) {
  const items = c.order.filter((slot) => !!c.pieces[slot]).reverse()
  return `<p class="cc-note">上方是外层。拖动或用箭头调整层次。锁定的单品不会被随机替换。</p>
  <div class="cc-stack">${
    items
      .map((slot, i) => {
        const p = c.pieces[slot]!,
          locked = c.locks.includes(slot),
          name = slotNames[slot]
        return `<div class="cc-stack-item" ${identity(slot)} draggable="${!locked}" data-stack="${slot}">
    <button type="button" data-cc="focus/${slot}" title="编辑${name}"><span class="cc-icon-card">${piecePreview(p)}</span><span><small>${name}</small><strong>${esc(designFor(p).name)}</strong></span></button>
    ${tool('up/' + slot, '上移' + name, 'arrow-left', 'cc-up', disable(i === 0 || locked))}
    ${tool('down/' + slot, '下移' + name, 'arrow-right', 'cc-down', disable(i === items.length - 1 || locked))}
    ${tool('lock/' + slot, (locked ? '解锁' : '锁定') + name, locked ? 'lock-keyhole' : 'lock-keyhole-open', '', on(locked))}
    ${tool('remove/' + slot, '移除' + name, 'trash-2', '', disable(locked))}
    </div>`
      })
      .join('') || '<p class="cc-note">未选择任何单品，先试试一套穿搭。</p>'
  }</div>
  <div class="cc-shortcuts">${control('default-order', '重置顺序', 'rotate-ccw', 'cc-border')}${control('empty', '清空未锁定项', 'trash-2', 'cc-border')}</div>`
}
function notices(c: Closet, r: Recipe) {
  const p = c.pieces
  const notes: string[] = []
  if (p.dress && (p.top || p.bottom)) notes.push('已叠穿连身款，可以在「图层」调整顺序。')
  if (
    (!p.top && !p.dress && p.outer?.wear !== 'closed') ||
    (!p.bottom && !p.dress && r.parts.frame !== 3)
  )
    notes.push('未指定的衣物将用基础款补齐。')
  if (
    [p.top, p.outer, p.dress].some(
      (t) => t && (t.neck === 'strap' || t.neck === 'halter') && t.sleeve && t.sleeve !== 'bare',
    )
  )
    notes.push('细肩带或挂脖搭配独立袖片，建议检查肩部接缝。')
  const clipped = c.order.filter((k) => p[k] && !inFrame(k, p[k]!, r.parts.frame))
  if (clipped.length)
    notes.push(clipped.map((k) => slotNames[k]).join('、') + '在当前取景外。切到全身可写入提示词。')
  if (p.outer && p.outer.wear === 'closed' && p.top) notes.push('外套扣合时，内搭只能露出少量领边。')
  if (
    p.socks &&
    p.bottom &&
    ['wide', 'straight', 'flare', 'cargo', 'carrot'].includes(designFor(p.bottom).form)
  )
    notes.push('长裤会遮住大部分袜装。')
  if (r.accents?.accessory) notes.push('工作台中的配饰图卡仍然保留。')
  return notes
}
/** A transaction-local dialog. Nothing in the original recipe is mutated on
 * open or cancel. A single apply callback creates one undo step in the host. */
export function openCloset({ recipe, apply, slot: initialSlot, pack }: Host) {
  const dialog = document.createElement('dialog')
  dialog.className = 'cc20'
  dialog.setAttribute('aria-label', '单品搭配')
  dialog.setAttribute('autofocus', '')
  const start: Draft = { data: currentCloset(recipe), resetFinish: false }
  const catalog = importClosetPack(pack)
  const savedInitial = loadShelf()
  const back: Draft[] = [],
    forward: Draft[] = []
  let draft = structuredClone(start)
  let shelf = savedInitial
  let slot =
    initialSlot ??
    (draft.data.pieces.dress
      ? 'dress'
      : draft.data.pieces.top
        ? 'top'
        : draft.data.pieces.outer
          ? 'outer'
          : 'top')
  let category: Category = pickGroup(slot),
    tab: Tab = 'edit',
    query = '',
    filter = '',
    layer = false,
    lang: Language = 'zh',
    shown = 30
  let cards: Card[] = [],
    drag = '',
    activeDialog = '',
    timer = 0
  let accessoryFilter: ClosetSlot | undefined =
    initialSlot && accessorySlots.includes(initialSlot) ? initialSlot : undefined
  const index = new Map<string, Card>()
  const hasGlobal = !!(recipe.parts.fabric || recipe.parts.cover || recipe.parts.panel)
  const current = () => draft.data
  const chosen = () => current().pieces[slot]
  const locked = (k: ClosetSlot) => current().locks.includes(k)
  const dirty = () => JSON.stringify(draft) !== JSON.stringify(start)
  const result = () => {
    const n = changeCloset(recipe, current())
    if (draft.resetFinish) n.parts.cover = n.parts.panel = n.parts.fabric = 0
    return n
  }
  const field = <T extends HTMLElement = HTMLElement>(selector: string) =>
    dialog.querySelector<T>(selector)!
  const compare = (a: Piece | undefined, b: Piece, saved?: number) =>
    saved !== undefined
      ? JSON.stringify(a) === JSON.stringify(b)
      : a?.id === b.id && (b.id !== 'custom' || JSON.stringify(a.source) === JSON.stringify(b.source))
  dialog.innerHTML = `<header class="cc-head">
    <div class="cc-logo">${icon('shirt', 20)}</div><h2>单品搭配</h2><span class="cc-count"></span>
    <div class="cc-actions">${tool('undo', '撤销一步', 'undo-2') + tool('redo', '重做一步', 'redo-2') + control('reset', '恢复打开时', 'rotate-ccw', 'cc-reset') + tool('close', '关闭单品搭配', 'x')}</div>
  </header>
  <div class="cc-main">
    <section class="cc-left" aria-label="可选款式">
      <div class="cc-tabs" role="group" aria-label="单品分类"></div>
      <div class="cc-query"><label>${icon('search', 17)}<input type="search" maxlength="80" autocomplete="off" aria-label="搜索款式"></label>${control('custom', '自定义', 'plus', 'cc-border')}</div>
      <div class="cc-accessories" role="group" aria-label="配饰位置" hidden></div>
      <div class="cc-tags"></div>
      <div class="cc-scroll" tabindex="0" role="group" aria-label="款式列表"><div class="cc-grid"></div><div class="cc-more"></div></div>
    </section>
    <section class="cc-center" aria-label="穿搭预览">
      <div class="cc-tools"><strong>平铺预览</strong><div>${tool('export', '导出穿搭 SVG', 'download') + tool('zoom', '放大穿搭', 'expand')}</div></div>
      <div class="cc-preview" data-dropzone></div>
      <div class="cc-summary"></div>
      <div class="cc-layer-controls"></div>
      <div class="cc-rolls">${control('random-one', '换一件', 'dices', 'cc-border') + control('random', '随机穿搭', 'shuffle', 'cc-dark')}</div>
    </section>
    <section class="cc-right" aria-label="修改所选单品">
      <div class="cc-right-tabs" role="group" aria-label="搭配详情"></div>
      <div class="cc-detail"></div>
    </section>
  </div>
  <div class="cc-foot"><span data-hint role="status"></span>${control('save', '保存穿搭', 'bookmark-plus', 'cc-border') + control('close', '取消', '', 'cc-cancel') + control('apply', '应用到工作台', 'check', 'cc-primary')}</div>
  <div class="cc-toast" role="status" hidden></div>
  <div class="cc-pop" hidden></div>`
  const input = field<HTMLInputElement>('.cc-query input')
  const status = (message: string) => {
    const toast = field('.cc-toast')
    toast.textContent = message
    toast.hidden = false
    window.clearTimeout(timer)
    timer = window.setTimeout(() => {
      toast.hidden = true
    }, 3300)
  }
  const remember = (next: Shelf) => {
    shelf = next
    if (!storeShelf(next)) status('本地存储不可用，本次收藏仅在此窗口保留。')
  }
  const tabs = () => {
    field('.cc-tabs').innerHTML = mainTabs
      .map((t) => control('tab/' + t, names[t], '', '', on(t === category)))
      .join('')
    input.placeholder = defaultLabel(category)
    input.value = query
  }
  const entry = (k: string) => index.get(k)
  const drawGrid = (reset: boolean, append = false) => {
    const list = field('.cc-scroll')
    const cursor = reset ? 0 : list.scrollTop
    const chosenIn = (c: Card) =>
      !!c.slot && !!c.piece && compare(current().pieces[c.slot], c.piece, c.saved)
    const grid = field('.cc-grid')
    const html = cards
      .slice(append ? grid.children.length : 0, shown)
      .map((c) => cardHTML(c, shelf.stars, chosenIn(c)))
      .join('')
    if (append) grid.insertAdjacentHTML('beforeend', html)
    else grid.innerHTML = html
    field('.cc-more').innerHTML = cards.length
      ? shown < cards.length
        ? control(
            'more',
            '再看 ' + Math.min(cards.length - shown, 30) + ' 款',
            'chevron-down',
            'cc-border',
          )
        : ''
      : `<div class="cc-blank">${icon(category === 'mine' ? 'heart' : 'search', 32)}<strong>${category === 'mine' && !query ? '还没有收藏' : '没有找到匹配的款式'}</strong>
    <p>${category === 'mine' ? '点款式上的爱心，或保存现在的设计。' : '换个关键词，或写下自己的设计。'}</p>
    ${query && category !== 'search' ? control('search-all', '搜索全部分类', 'search', 'cc-soft') : control('clear-query', '查看全部款式', 'rotate-ccw', 'cc-soft')}</div>`
    list.scrollTop = cursor
  }
  const browser = (reset: boolean) => {
    if (reset) shown = 30
    const selector = field('.cc-accessories')
    selector.hidden = category !== 'accessory'
    if (!selector.hidden)
      selector.innerHTML = [
        control('acc/all', '全部', '', '', on(!accessoryFilter)),
        ...accessorySlots.map((k) =>
          control('acc/' + k, slotNames[k], '', '', on(k === accessoryFilter)),
        ),
      ].join('')
    const entries =
      category === 'mine'
        ? shelfCards(shelf, catalog)
        : category === 'search'
          ? catalog
          : category === 'set'
            ? catalog.filter((c) => c.full)
            : catalog.filter(
                (c) =>
                  c.slot &&
                  pickGroup(c.slot) === category &&
                  (category !== 'accessory' || !accessoryFilter || accessoryFilter === c.slot),
              )
    const groups = [...new Set(entries.map((c) => c.group))]
    if (filter && !groups.includes(filter)) filter = ''
    cards = findCards(entries, query, filter)
    index.clear()
    for (const c of cards) index.set(c.key, c)
    const scope =
      query && category !== 'search' ? control('search-all', '全库搜索', 'search', 'cc-tiny') : ''
    const groupsUI =
      groups.length > 0
        ? `<label>分类<select data-group aria-label="款式分组"><option value="">全部分组</option>${groups.map((g) => `<option value="${esc(g)}" ${filter === g ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select></label>`
        : ''
    field('.cc-tags').innerHTML = `${groupsUI}<span>${cards.length} 款</span>${scope}`
    drawGrid(reset)
  }
  const preview = (c = current()) => {
    const items = c.order.filter((k) => !!c.pieces[k])
    field('.cc-preview').innerHTML = items.length
      ? closetPreview(c)
      : '<span>拖放或点击款式开始搭配</span>'
    field('.cc-summary').innerHTML = items
      .map((k) =>
        control(
          'focus/' + k,
          `<b style="--chip:${c.pieces[k]!.color}"></b>${slotNames[k]}${c.locks.includes(k) ? icon('lock-keyhole', 11) : ''}`,
          '',
          '',
          on(slot === k) + ' ' + identity(k) + ' title="' + esc(designFor(c.pieces[k]!).name) + '"',
        ),
      )
      .join('')
  }
  const textPane = () => {
    const text = closetText(result(), lang) ?? ''
    return `<div class="cc-prompt-tabs">${(['zh', 'en', 'sd'] as const).map((t, i) => control('lang/' + t, ['中文', '英文', 'SD 标签'][i], '', '', on(t === lang))).join('')}</div>
     <p class="cc-note">随当前机位裁切，切回全身可查看所有单品。</p>
     <textarea data-clip readonly aria-label="服装提示词">${esc(text)}</textarea>
     ${control('copy', '复制提示词', 'copy', 'cc-soft')}`
  }
  const inspector = (keep = false) => {
    const top = keep ? field('.cc-detail').scrollTop : 0
    field('.cc-right-tabs').innerHTML = (['edit', 'stack', 'text'] as const)
      .map((t, i) =>
        control(
          'inspect/' + t,
          ['调单品', '图层 ' + Object.keys(current().pieces).length, '提示词'][i],
          '',
          '',
          on(t === tab),
        ),
      )
      .join('')
    const warnings = notices(current(), recipe)
    const finish = hasGlobal
      ? `<label class="cc-finish"><input type="checkbox" data-switch="finish" ${!draft.resetFinish ? 'checked' : ''}>保留工作台整体透光面料</label>`
      : ''
    field('.cc-detail').innerHTML =
      (tab === 'edit'
        ? editorHTML(chosen(), slot, locked(slot))
        : tab === 'stack'
          ? stackHTML(current())
          : textPane()) +
      finish +
      warnings.map((n) => `<p class="cc-note">${esc(n)}</p>`).join('')
    field('.cc-detail').scrollTop = top
  }
  const details = (keep = false) => {
    preview()
    inspector(keep)
    const n = Object.keys(current().pieces).length
    field('.cc-count').textContent = '已搭配 ' + n + ' 件'
    field('.cc-layer-controls').innerHTML =
      `<label title="保留上衣、下装和连身款的重叠"> <input type="checkbox" data-switch="layer" ${layer ? 'checked' : ''}>允许叠穿</label>${control('inspect/stack', '图层', 'layers-3')}`
    field<HTMLButtonElement>('[data-cc="undo"]').disabled = !back.length
    field<HTMLButtonElement>('[data-cc="redo"]').disabled = !forward.length
    field<HTMLButtonElement>('[data-cc="reset"]').disabled = !dirty()
    field<HTMLButtonElement>('[data-cc="apply"]').disabled = !dirty()
    field<HTMLButtonElement>('[data-cc="random-one"]').disabled = locked(slot)
    field<HTMLButtonElement>('[data-cc="random-one"]').title = '随机更换' + slotNames[slot]
    field<HTMLButtonElement>('[data-cc="save"]').disabled = !n
    const changes = inspectChanges(recipe, current()).map((k) => slotNames[k])
    const hints = notices(current(), recipe)
    field('[data-hint]').textContent =
      hints[0] ??
      (changes.length ? '已修改' + changes.join('、') : '点击或拖入单品，锁定后可保留喜欢的款式。')
  }
  const refresh = (keep = false, reset = false) => {
    const focused = document.activeElement
    const ref =
      focused instanceof HTMLElement && dialog.contains(focused) ? focused.getAttribute('data-cc') : null
    const attr =
      focused instanceof HTMLElement && dialog.contains(focused)
        ? focused.getAttribute('data-attr')
        : null
    if (reset || !field('.cc-tabs').firstChild) {
      tabs()
      browser(reset)
    } else {
      for (const b of field('.cc-grid').querySelectorAll<HTMLButtonElement>('[data-cc^="choose/"]')) {
        const row = entry(b.dataset.cc!.slice(7))
        const isOn =
          !!row?.slot && !!row.piece && compare(current().pieces[row.slot], row.piece, row.saved)
        if (b.getAttribute('aria-pressed') !== String(isOn)) b.setAttribute('aria-pressed', String(isOn))
      }
    }
    details(keep)

    if (ref || attr)
      dialog
        .querySelector<HTMLElement>(
          ref ? '[data-cc="' + CSS.escape(ref) + '"]' : '[data-attr="' + CSS.escape(attr!) + '"]',
        )
        ?.focus({ preventScroll: true })
  }

  const commit = (data: Closet, keep = false, reset = false, finish = draft.resetFinish) => {
    const next = { data: readCloset(data), resetFinish: finish }
    if (JSON.stringify(draft) !== JSON.stringify(next)) {
      back.push(draft)
      if (back.length > 60) back.shift()
      forward.length = 0
      draft = next
    }
    refresh(keep, reset)
  }
  const alertLocked = (k: ClosetSlot) => status(slotNames[k] + '已锁定。点锁形按钮即可解锁。')
  const setPiece = (p: Piece) => {
    if (locked(slot)) return alertLocked(slot)
    commit(slotEdit(current(), slot, p, true), true)
  }
  const focusSlot = (k: ClosetSlot) => {
    slot = k
    category = pickGroup(slot)
    if (category === 'accessory') accessoryFilter = k
    tab = 'edit'
    query = filter = ''
    refresh(false, true)
  }
  const choose = (k: string, drop = false) => {
    const card = entry(k)
    if (!card) return
    if (card.set) {
      const c = closetFromSet(current(), card)
      slot = c.pieces.dress
        ? 'dress'
        : c.pieces.top
          ? 'top'
          : (c.order.find((t) => !!c.pieces[t]) ?? 'top')
      tab = 'edit'
      commit(c)
      if (current().locks.length) status('锁定的单品已保留。')
      return
    }
    const p = card.piece,
      k2 = card.slot
    if (!p || !k2) return
    if (locked(k2)) return alertLocked(k2)
    slot = k2
    tab = 'edit'
    const repeated = compare(chosen(), p, card.saved)
    const old = current().pieces
    const next = slotEdit(current(), slot, repeated && !drop ? undefined : p, layer)
    commit(next)
    const removed = (['dress', 'top', 'bottom'] as const).filter(
      (s) => s !== slot && old[s] && !next.pieces[s],
    )
    if (removed.length)
      status('已替换' + removed.map((s) => slotNames[s]).join('、') + '。可撤销并打开「允许叠穿」。')
  }
  const clear = () => {
    query = filter = ''
    tabs()
    browser(true)
  }
  let lastFocus: HTMLElement | null = null
  const closeBox = () => {
    activeDialog = ''
    field('.cc-pop').hidden = true
    field('.cc-pop').innerHTML = ''
    field('.cc-main').inert = field('.cc-head').inert = field('.cc-foot').inert = false
    lastFocus?.focus({ preventScroll: true })
  }
  const box = (action: string, title: string, body: string, confirm = '确定') => {
    activeDialog = action
    lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const wrapper = field('.cc-pop')
    field('.cc-main').inert = field('.cc-head').inert = field('.cc-foot').inert = true
    wrapper.hidden = false
    wrapper.innerHTML = `<section role="dialog" aria-modal="true" aria-label="${esc(title)}" class="${action === 'zoom' ? 'cc-full' : ''}"><div><h3>${esc(title)}</h3>${tool('exit', '关闭', 'x')}</div>${body}
    ${confirm ? `<div class="cc-agree">${control('exit', '取消', '', 'cc-border') + control('ok', esc(confirm), '', 'cc-primary')}</div>` : ''}</section>`

    const text = wrapper.querySelector<HTMLInputElement>('input')
    if (text) {
      text.focus()
      text.select()
    } else wrapper.querySelector<HTMLButtonElement>('button')?.focus()
  }
  const close = () => {
    if (dirty())
      box(
        'cancel',
        '放弃这次搭配？',
        '<p>工作台将保留打开前的穿搭。收藏和已另存的设计不受影响。</p>',
        '放弃修改',
      )
    else dialog.close()
  }
  const userItem = () => {
    const initial =
      category === 'accessory' && accessorySlots.includes(slot)
        ? slot
        : category === 'set' || category === 'mine' || category === 'search'
          ? slot
          : category
    box(
      'custom',
      '自定义单品',
      `<label>类别<select data-prop="type">${stackOrder.map((k) => `<option value="${k}" ${k === initial ? 'selected' : ''}>${slotNames[k]}</option>`).join('')}</select></label>
      <label>名称与剪裁<input data-prop="title" required maxlength="56" placeholder="例如 斜襟短款上衣"></label>
      <label>英文名称（可选）<input data-prop="en" maxlength="128" placeholder="Optional English name"></label>
      <p>将以基础版型预览，可继续修改颜色、面料与细节。</p>`,
      '添加单品',
    )
  }
  const saveName = (one: boolean) => {
    if (one && !chosen()) return
    const title = one
      ? designFor(chosen()!).name
      : current()
          .order.filter((k) => !!current().pieces[k])
          .map((k) => designFor(current().pieces[k]!).name)
          .slice(0, 3)
          .join(' · ')
    box(
      one ? 'save-one' : 'save',
      one ? '存为单品' : '保存整套穿搭',
      `<label>名称<input data-prop="title" maxlength="44" required value="${esc(title.slice(0, 44))}"></label><p>保存在本机浏览器的「收藏」。最多保留最近 100 份。跨设备请从工作台导出完整方案。</p>`,
      '保存',
    )
  }
  const confirmBox = () => {
    const action = activeDialog
    const title = dialog.querySelector<HTMLInputElement>('[data-prop="title"]')
    if (title && !title.value.trim()) {
      title.value = ''
      title.reportValidity()
      return
    }
    if (action === 'custom') {
      const k = field<HTMLSelectElement>('[data-prop="type"]').value as ClosetSlot
      const p = customPiece(k, title!.value, field<HTMLInputElement>('[data-prop="en"]').value)
      if (locked(k)) {
        alertLocked(k)
        return
      }
      closeBox()
      slot = k
      tab = 'edit'
      category = pickGroup(k)
      if (category === 'accessory') accessoryFilter = k
      query = filter = ''
      commit(slotEdit(current(), slot, p, layer), false, true)
      return
    }
    if (action === 'save' || action === 'save-one') {
      const value = saveSelection(
        shelf,
        current(),
        title!.value,
        action === 'save-one' ? slot : undefined,
      )
      closeBox()
      status('已经保存，可在「收藏」中继续编辑。')
      remember(value)
      if (category === 'mine') refresh(false, true)
      return
    }
    closeBox()
    if (action === 'cancel') dialog.close()
    else if (action.startsWith('delete/')) {
      const i = Number(action.split('/')[1])
      remember({ ...shelf, items: shelf.items.filter((_, idx) => idx !== i) })
      refresh(false, true)
    }
  }
  const step = (undo: boolean) => {
    const stack = undo ? back : forward
    const next = stack.pop()
    if (!next) return
    ;(undo ? forward : back).push(draft)
    draft = next
    refresh(true)
  }
  const click = (command: string) => {
    const [op, arg] = command.split('/')
    const k = arg as ClosetSlot
    const p = chosen()
    switch (op) {
      case 'acc':
        accessoryFilter = arg === 'all' ? undefined : k
        if (accessoryFilter) slot = accessoryFilter
        tab = 'edit'
        query = filter = ''
        refresh(false, true)
        return
      case 'tab':
        accessoryFilter = undefined
        category = arg as Category
        if (!['mine', 'set', 'search'].includes(category)) {
          slot = category as ClosetSlot
          tab = 'edit'
        }
        query = filter = ''
        refresh(false, true)
        return
      case 'search-all':
        category = 'search'
        filter = ''
        refresh(false, true)
        return
      case 'clear-query':
        if (!query && category === 'mine') category = pickGroup(slot)
        clear()
        return
      case 'more':
        shown += 30
        drawGrid(false, true)

        return
      case 'star': {
        const stars = shelf.stars.includes(arg)
          ? shelf.stars.filter((s) => s !== arg)
          : [...shelf.stars, arg]
        remember({ ...shelf, stars })
        if (category === 'mine') browser(false)
        else {
          const b = field<HTMLButtonElement>('[data-cc="star/' + CSS.escape(arg) + '"]')
          b.setAttribute('aria-pressed', String(stars.includes(arg)))
          b.title = (stars.includes(arg) ? '取消收藏' : '收藏') + (entry(arg)?.name ?? '')
          b.setAttribute('aria-label', b.title)
        }

        return
      }
      case 'choose':
        choose(arg)
        return
      case 'focus':
        focusSlot(k)
        return
      case 'inspect':
        tab = arg as Tab
        inspector()
        return
      case 'lang':
        lang = arg as Language
        inspector()
        return
      case 'lock':
        commit(lockSlot(current(), k), true)
        return
      case 'remove':
        if (locked(k)) return alertLocked(k)
        commit(slotEdit(current(), k, undefined, true), true)
        return
      case 'clear-alpha':
        if (p) {
          const q = { ...p }
          delete q.opacity
          setPiece(q)
        }
        return
      case 'tint':
        if (p) setPiece({ ...p, color: arg })
        return
      case 'random-one':
        tab = 'edit'
        commit(randomSlot(current(), slot, Math.random, layer))
        return
      case 'random':
        commit(randomizeCloset(current()))
        return
      case 'undo':
        step(true)
        return
      case 'redo':
        step(false)
        return
      case 'reset':
        commit(start.data, false, false, false)
        return
      case 'reset-one':
        if (p) {
          const d = designFor(p)
          setPiece({
            id: p.id,
            color: d.color,
            fabric: d.fabric,
            ...(p.source ? { source: p.source } : {}),
          })
        }
        return
      case 'up':
      case 'down': {
        const order = current().order.filter((t) => !!current().pieces[t])
        const to = order[order.indexOf(k) + (op === 'up' ? 1 : -1)]
        if (to) commit(orderSlot(current(), k, to), true)
        return
      }
      case 'default-order':
        commit({ ...current(), order: [...stackOrder] }, true)
        return
      case 'empty': {
        const copy = structuredClone(current())
        for (const t of copy.order) if (!locked(t)) delete copy.pieces[t]
        commit(copy)
        return
      }
      case 'ok':
        confirmBox()
        return
      case 'exit':
        closeBox()
        return
      case 'delete':
        box(
          'delete/' + arg,
          '删除这份收藏？',
          '<p>' + esc(shelf.items[Number(arg)].title) + '</p>',
          '删除',
        )
        return
      case 'save-one':
        saveName(true)
        return
      case 'save':
        saveName(false)
        return
      case 'custom':
        userItem()
        return
      case 'export':
        saveData(closetPreview(current()), 'image/svg+xml;charset=utf-8', 'FrameCue-Closet.svg')
        return
      case 'zoom':
        box('zoom', '平铺预览', closetPreview(current()), '')
        return
      case 'copy': {
        const text = field<HTMLTextAreaElement>('[data-clip]')
        text.select()
        if (navigator.clipboard?.writeText)
          void navigator.clipboard
            .writeText(text.value)
            .then(() => status('已复制服装提示词'))
            .catch(() => status('已选中，按 Ctrl+C 复制'))
        else status('已选中，按 Ctrl+C 复制')
        return
      }
      case 'apply': {
        const n = result()
        dialog.close()
        apply(n)
        return
      }
      case 'close':
        close()
        return
    }
  }
  dialog.addEventListener('click', (event) => {
    const target = event.target as Element
    const b = target.closest<HTMLButtonElement>('button[data-cc]')
    if (b) {
      click(b.dataset.cc!)
      return
    }
    const layer = target.closest('[data-layer]')
    if (layer && !activeDialog) {
      focusSlot(layer.getAttribute('data-layer') as ClosetSlot)
      return
    }
    if (target === field('.cc-pop')) closeBox()
    if (target === dialog) {
      const rect = dialog.getBoundingClientRect()
      if (
        event.clientX < rect.x ||
        event.clientX > rect.right ||
        event.clientY < rect.y ||
        event.clientY > rect.bottom
      )
        close()
    }
  })
  // Retain keyboard pagination while adding rows incrementally under the pointer.
  const scroller = field('.cc-scroll')
  let pendingPage = 0
  scroller.addEventListener(
    'scroll',
    () => {
      if (pendingPage || shown >= cards.length) return
      pendingPage = window.requestAnimationFrame(() => {
        pendingPage = 0
        if (
          dialog.open &&
          shown < cards.length &&
          scroller.scrollTop > 0 &&
          scroller.scrollTop + scroller.clientHeight > scroller.scrollHeight - 48
        )
          click('more')
      })
    },
    { passive: true },
  )
  dialog.addEventListener('change', (event) => {
    const el = event.target as HTMLInputElement
    if (el.dataset.switch === 'layer') {
      layer = el.checked
      status(layer ? '保留连身款和上下装，按图层叠穿。' : '选择连身款时会替换未锁定的上衣和下装。')
      return
    }
    if (el.dataset.switch === 'finish') {
      commit(current(), true, false, !el.checked)
      return
    }
    if (el.hasAttribute('data-group')) {
      filter = el.value
      browser(true)

      return
    }
    const p = chosen()
    const attr = el.dataset.attr
    if (!p || !attr || attr === 'note' || attr === 'noteEn') return
    const value = attr === 'opacity' ? Number(el.value) : el.value
    const patch = { ...p, [attr]: value || undefined }
    setPiece(patch)
  })
  let writing = false
  dialog.addEventListener('focusout', () => {
    writing = false
  })
  // A Windows IME may report several provisional pinyin strings and an
  // Enter key before committing one Chinese keyword. Search only once.
  const search = () => {
    if (query === input.value) return
    query = input.value
    browser(true)
  }
  input.addEventListener('compositionend', search)
  dialog.addEventListener('input', (event) => {
    const el = event.target as HTMLInputElement
    if (el === input) {
      if (!(event instanceof InputEvent && event.isComposing)) search()
      return
    }
    const attr = el.dataset.attr
    const p = chosen()
    if (!p || !attr || !['opacity', 'color', 'note', 'noteEn'].includes(attr) || locked(slot)) return
    const copy = { ...p, [attr]: attr === 'opacity' ? Number(el.value) : el.value }
    const updated = slotEdit(current(), slot, copy, true)
    if (attr === 'note' || attr === 'noteEn') {
      if (!writing) {
        back.push(draft)
        if (back.length > 60) back.shift()
        forward.length = 0
        writing = true
      }
      draft = { ...draft, data: updated }
      field<HTMLButtonElement>('[data-cc="apply"]').disabled = !dirty()
      field<HTMLButtonElement>('[data-cc="undo"]').disabled = !back.length
      field<HTMLButtonElement>('[data-cc="redo"]').disabled = true
      field<HTMLButtonElement>('[data-cc="reset"]').disabled = !dirty()
    } else {
      preview(updated)
      if (attr === 'color') {
        field('[data-tone]').textContent = colorName(el.value) + ' · ' + el.value.toUpperCase()
      } else field('#cc-meter').textContent = el.value + '%'
      field('[data-texture]').innerHTML = texturePreview(copy)
    }
    field('[data-sentence]').textContent = pieceText(copy)
  })
  dialog.addEventListener('keydown', (e) => {
    e.stopPropagation()
    if (e.isComposing || e.keyCode === 229) return
    if (activeDialog) {
      if (e.key === 'Enter' && (e.target as Element).matches('input')) {
        e.preventDefault()
        confirmBox()
      }
      return
    }
    if ((e.target as Element).matches('input,select,textarea')) return
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault()
      step(!e.shiftKey)
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
      e.preventDefault()
      step(false)
    }
  })
  dialog.addEventListener('paste', (event) => event.stopPropagation())
  dialog.addEventListener('dragstart', (event) => {
    const target = event.target as Element
    const stack = target.closest<HTMLElement>('[data-stack]')
    const card = target.closest<HTMLElement>('[data-key]')
    drag = stack ? 'move/' + stack.dataset.stack : card ? 'choose/' + card.dataset.key : ''
    if (!drag) return
    event.dataTransfer?.setData('text/plain', drag)
    dialog.classList.toggle('cc-card-drag', !!card)
  })
  const clearDrag = () => {
    drag = ''
    dialog.classList.remove('cc-card-drag')
    dialog.querySelectorAll('.cc-over').forEach((el) => el.classList.remove('cc-over'))
  }
  dialog.addEventListener('dragend', clearDrag)
  dialog.addEventListener('dragover', (event) => {
    event.preventDefault()
    event.stopPropagation()
    if (!drag) return
    const over = (event.target as Element).closest<HTMLElement>(
      drag.startsWith('move/') ? '[data-stack]' : '[data-dropzone]',
    )
    for (const el of dialog.querySelectorAll('.cc-over')) if (el !== over) el.classList.remove('cc-over')
    over?.classList.add('cc-over')
  })
  dialog.addEventListener('drop', (event) => {
    event.preventDefault()
    event.stopPropagation()
    if (!drag) return
    const [op, key] = drag.split('/')
    const target = event.target as Element
    const to = target.closest<HTMLElement>('[data-stack]')?.dataset.stack as ClosetSlot
    clearDrag()
    if (op === 'move' && to) commit(orderSlot(current(), key as ClosetSlot, to), true)
    if (op === 'choose' && target.closest('[data-dropzone]')) choose(key, true)
  })
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault()
    if (activeDialog) closeBox()
    else close()
  })
  dialog.addEventListener(
    'close',
    () => {
      window.clearTimeout(timer)
      window.cancelAnimationFrame(pendingPage)
      dialog.remove()
    },
    { once: true },
  )
  document.body.append(dialog)
  refresh()
  dialog.showModal()
  return dialog
}
