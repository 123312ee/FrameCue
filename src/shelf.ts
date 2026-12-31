import { capsuleRows, lookMatches, type LookRow } from './capsule-links.ts'
import { casts, castFor, isStudy } from './phone.ts'
import { photoThumb, modelAt } from './model-photo.ts'
import { mismatchedReference } from './template-order.ts'
import { asset, safe, tileStyle, type Tile } from './assets.ts'
import { selectEntry, type Pack } from './packs.ts'
import { isSelected, favoriteKey, matches } from './library.ts'
import { referenceCode, viewCount, views } from './shisei.ts'
import { type Recipe, useProp } from './engine.ts'
import { fields } from './catalog.ts'
import { studyProp } from './study-props.ts'
import { traitNames, traits } from './portrait.ts'
import { photoRecipes } from './photo-album.ts'
import { useStyle, styleCards } from './styling.ts'
import { accents, accentNames, changeAccents } from './accents.ts'
import { atmosphereKeys, sceneControls } from './setting.ts'
import { type Piece, coveredByPants, designFor, pieceFor, currentCloset, closetSlots } from './closet.ts'
import { closetPieces, dayPieces, eveningPieces, slotNames } from './closet-catalog.ts'
import { cardFromPiece, findCards } from './closet-shelf.ts'
import { piecePreview } from './closet-art.ts'
import { colorName, fabric } from './closet-materials.ts'
import {
  matchesRig,
  eveningPoses,
  rigPresets,
  applyRigPreset,
  applyHandPreset,
  handPresets,
} from './rig-presets.ts'
import { selectedHand } from './rig-hand-presets.ts'
import { type RigPart } from './rig-edits.ts'
import {
  applyCapsule,
  wearing,
  dayLooks,
  eveningLooks,
  swapPiece,
  borrow,
  respectPins,
  regionNames,
  type Target,
  type Zone,
  type Locks,
} from './mixes.ts'
import { btn, icon, mini, select, segment } from './ui.ts'
import { jointControls } from './tune.ts'

export const menus = {
  face: { face: '人像', hair: '发型', makeup: '妆容', mood: '表情', build: '身形', features: '微调' },
  outfit: { capsule: '新搭配', piece: '单品', outfit: '套装库', worn: '已穿' },
  pose: { rig: '模特动作', pose: '参考动作', hands: '手势', adjust: '调关节', prop: '道具' },
  scene: { scene: '地点', light: '光线', camera: '镜头', style: '风格', accent: '陈设', air: '微调' },
}
export const zoneIcons = {
  face: 'UserRound',
  outfit: 'Shirt',
  pose: 'PersonStanding',
  scene: 'Image',
} as const
export function initShelf(night = false) {
  return {
    zone: (night ? 'outfit' : 'face') as Zone,
    sub: { face: 'face', outfit: 'capsule', pose: 'rig', scene: 'scene' } as Record<Zone, string>,
    search: '',
    group: '',
    page: 0,
    favorites: false,
    wearOnly: false,
    layer: false,
    nightOnly: night,
    target: 'all' as Target,
    joint: 'rightArm' as RigPart,
    hand: 'rightArm' as 'leftArm' | 'rightArm',
    showPins: false,
  }
}
export type Shelf = ReturnType<typeof initShelf>
export type Context = {
  s: Shelf
  r: Recipe
  pack: Pack
  night: boolean
  locks: Locks
  hearts: Set<string>
}
type Card = {
  capsule?: LookRow
  id: string
  name: string
  group: string
  hint?: string
  ref?: string
  query?: (words: string) => boolean
  art?: () => string
  active?: boolean
  take: () => Recipe
}
export const tile = (t: Tile, cls = '', aspect = 1) =>
  '<span class="tile ' + cls + '" style="aspect-ratio:' + aspect + ';' + safe(tileStyle(t)) + '"></span>'
export const sheet = (file: string, i: number, cols: number, rows: number) =>
  tile({ url: asset('assets/' + file + '.webp'), index: i, cols, rows }, 'figure', 0.75)
export function garmentStrip(pieces: Piece[], edit = false) {
  return (
    '<span class="garments">' +
    pieces
      .map((p) => {
        const d = designFor(p),
          title = safe(d.name + ' · ' + colorName(p.color) + ' · ' + fabric(p.fabric).name)
        const tag = edit ? 'button' : 'span'
        return (
          '<' +
          tag +
          ' title="' +
          title +
          '"' +
          (edit ? ' aria-label="编辑 ' + title + '" data-act="pieceEdit:' + d.slot + '"' : '') +
          '>' +
          piecePreview(p) +
          '</' +
          tag +
          '>'
        )
      })
      .join('') +
    '</span>'
  )
}
export function lookArt(night: boolean, i: number, preview = false) {
  const look = (night ? eveningLooks : dayLooks)[i],
    ref = modelAt(look.pose, night)
  if (preview)
    return (
      '<span class="look-draft" data-thumbnail="set-' +
      Number(night) +
      '-' +
      i +
      '">' +
      garmentStrip(Object.values(look.closet.pieces).slice(0, 3)) +
      '</span>'
    )
  if (ref && !ref.approximate && !mismatchedReference(look.pose, ref))
    return (
      photoThumb(look.pose, night) +
      (ref.frame && isStudy(look.pose) && !ref.custom
        ? ''
        : garmentStrip(Object.values(look.closet.pieces).slice(0, 1)))
    )
  return sheet(
    night ? 'evening-looks' : 'new-looks',
    i,
    6,
    Math.ceil((night ? eveningLooks : dayLooks).length / 6),
  )
}
const daily = [...dayPieces, ...closetPieces.slice(0, closetPieces.length - dayPieces.length)]
const index = new Map<string, ReturnType<typeof cardFromPiece>[]>()
function garmentIds(night: boolean, query: string) {
  const id = night ? 'night' : 'day'
  if (!index.has(id))
    index.set(
      id,
      (night ? eveningPieces : daily).map((d) => cardFromPiece(pieceFor(d.id), d.id)),
    )
  return new Set(findCards(index.get(id)!, query).map((c) => c.key))
}
export const poseArt = (night: boolean, i: number) =>
  night
    ? sheet('evening-poses', i, 6, Math.ceil(eveningPoses.length / 6))
    : sheet('poses-core-' + Math.floor(i / 100), i % 100, 10, 10)
// Only the movement transfers. Full-body donor references may have a
// different crop, but the workstation and one-handed controls share the lens.
function borrowInFrame(r: Recipe, donor: Recipe, target: Target) {
  const next = borrow(r, donor, target)
  if (target !== 'all') return next
  return {
    ...next,
    ratio: r.ratio,
    parts: { ...next.parts, frame: r.parts.frame, angle: r.parts.angle },
  }
}
export function cards(ctx: Context): Card[] {
  const { r, s, night, locks, pack } = ctx
  const key = s.sub[s.zone]
  const privateShelf = night && s.nightOnly
  if (key === 'capsule')
    return capsuleRows(privateShelf).map((row) => ({
      id: row.id,
      name: row.look.name,
      group: row.group,
      capsule: row,
      active: wearing(r, row.look),
      hint: row.summary,
      query: (text) => lookMatches(row, text),
      art: () => lookArt(privateShelf, row.index, true),
      take: () => applyCapsule(r, row.look, locks, s.wearOnly),
    }))
  if (key === 'piece') {
    const closet = currentCloset(r)
    return (privateShelf ? eveningPieces : daily).map((d) => ({
      id: 'wear-' + d.id,
      name: d.name,
      group: slotNames[d.slot],
      active: closet.pieces[d.slot]?.id === d.id,
      hint: [d.group, colorName(d.color), fabric(d.fabric).name, d.detail, d.en].join(' · '),
      art: () => piecePreview(pieceFor(d.id)),
      take: () => swapPiece(r, d.slot, pieceFor(d.id), s.layer),
    }))
  }
  if (key === 'rig')
    return (privateShelf ? eveningPoses : rigPresets).map((p, i) => ({
      id: p.id,
      name: p.name,
      group: p.group,
      hint: isStudy(p.id) ? '素人感 手机随拍 ' + casts[castFor(p.id)] : undefined,
      active: s.target === 'all' && matchesRig(r, p),
      art: () =>
        (!mismatchedReference(p.id, modelAt(p.id, night)) && photoThumb(p.id, night)) ||
        poseArt(privateShelf, i),
      take: () => {
        // Only the destination owns ankle locks. A donor may supply just an arm or the head.
        const donor = applyRigPreset({ ...r, rig: undefined }, p)
        return borrowInFrame(r, donor, s.target)
      },
    }))
  if (key === 'hands') {
    const chosen = selectedHand(r.rig?.[s.hand] ?? {})?.id
    return handPresets.map((h, i) => ({
      id: 'hand-' + h.id,
      name: h.name,
      group: h.group,
      hint: h.en,
      active: chosen === h.id,
      art: () =>
        '<span style="display:block;width:100%;' +
        (s.hand === 'leftArm' ? 'transform:scaleX(-1)' : '') +
        '">' +
        sheet('hands-core-' + Math.floor(i / 75), i % 75, 15, 5) +
        '</span>',
      take: () => applyHandPreset(r, s.hand, h),
    }))
  }
  if (key === 'prop') {
    const study = studyProp(r)
    const list: Card[] = fields.prop.map((item, i) => ({
      id: 'object-' + i,
      name: item.name,
      group: '手持物品',
      hint: study?.prop === i && i ? study.name : undefined,
      active: study ? !!i && study.prop === i : r.parts.prop === i,
      take: () => useProp(r, i),
    }))
    if (study && !study.prop)
      list.unshift({
        id: 'study-' + study.id,
        name: study.name,
        group: '动作自带',
        active: true,
        take: () => r,
      })
    return list
  }
  if (key === 'accent')
    return accents.map((x) => ({
      id: x.code,
      name: x.name,
      hint: x.zh,
      query: (q) =>
        q
          .toLowerCase()
          .trim()
          .split(/\s+/)
          .every((part) => [x.zh, x.en, x.tags, x.name, x.code].join(' ').toLowerCase().includes(part)),
      ref: x.code,
      art: viewCount(x.code) ? () => tile(views(x.code)[0].art, '', 0.75) : undefined,
      group: accentNames[x.kind],
      active: r.accents?.[x.kind] === x.code,
      take: () => {
        const values = { ...r.accents }
        if (values[x.kind] === x.code) delete values[x.kind]
        else values[x.kind] = x.code
        return changeAccents(r, values)
      },
    }))
  if (['makeup', 'light', 'style', 'build', 'mood', 'camera'].includes(key))
    return styleCards
      .filter((x) => x.kind === key)
      .map((card) => ({
        id: 'style-' + card.id,
        name: card.name,
        group: card.group,
        hint: card.zh,
        active: r.styling?.[card.kind] === card.id,
        art: () => {
          if (card.kind === 'makeup')
            return (
              '<i class="gradient" style="background:linear-gradient(112deg,' +
              card.swatch.join(',') +
              ')"></i>'
            )
          const n = styleCards.filter((x) => x.kind === key).indexOf(card)
          if (card.kind === 'build' || card.kind === 'mood')
            return sheet('visual-' + key, n, 10, card.kind === 'build' ? 3 : 10)
          const i = photoRecipes.findIndex((p) => p.id === card.id)
          return tile(
            {
              url: asset('assets/light-sheet-' + Math.floor(i / 50) + '.webp'),
              cols: 10,
              rows: 5,
              index: i % 50,
            },
            '',
            4 / 3,
          )
        },
        take: () => useStyle(r, card),
      }))
  return pack.entries
    .filter((e) => e.kind === key)
    .sort((a, b) => Number(!!b.builtin) - Number(!!a.builtin))
    .map((e) => ({
      id: favoriteKey(e),
      name: e.data.name,
      group: e.group,
      hint: e.data.zh,
      ref: referenceCode(e),
      query: (text) => matches(e, text),
      active: (key !== 'pose' || s.target === 'all') && isSelected(r, e),
      art: () => tile(e.visual, '', e.visual.aspect),
      take: () => {
        const moved = selectEntry(r, e)
        return key === 'pose'
          ? borrowInFrame(r, moved, s.target)
          : key === 'outfit'
            ? respectPins(r, moved)
            : moved
      },
    }))
}
export const toggle = (key: string, t: string, on: boolean) =>
  btn(key, t, undefined, 'pill', true, 'aria-pressed="' + on + '"')
export const targetMenu = (t: Target, label = '套用') =>
  select(
    'target',
    label,
    { all: '全身动作', multi: '自选多个部位', ...regionNames },
    Array.isArray(t) ? 'multi' : t,
  )
export const regionPicks = (t: Target) =>
  Array.isArray(t)
    ? '<div class="region-picks">' +
      Object.entries(regionNames)
        .map(([k, v]) => toggle('region:' + k, v, t.includes(k as RigPart)))
        .join('') +
      '</div>'
    : ''
export function shelfHead({ s, night, r }: Context) {
  const key = s.sub[s.zone]
  const tabs = { ...menus[s.zone] } as Record<string, string>
  if (tabs.worn) tabs.worn += ' ' + Object.keys(currentCloset(r).pieces).length
  if (night && tabs.capsule) tabs.capsule = '造型'
  let actions = ''
  if (night && ['capsule', 'piece', 'rig'].includes(key))
    actions += segment('scope', { night: '私房', day: '日常' }, s.nightOnly ? 'night' : 'day')
  if (key === 'hands') actions += segment('hand', { rightArm: '人物右手', leftArm: '人物左手' }, s.hand)
  if (key === 'capsule')
    actions += segment('wearOnly', { all: '整套应用', only: '只换衣服' }, s.wearOnly ? 'only' : 'all')
  if (key === 'piece')
    actions += toggle('layer', '叠穿', s.layer) + btn('worn', '编辑已穿', 'SlidersHorizontal', 'plain')
  if (key === 'rig' || key === 'pose')
    actions += targetMenu(s.target) + mini('mirror', '镜像当前姿势', 'FlipHorizontal2')
  return (
    '<div class="subnav">' +
    Object.entries(tabs)
      .map(([id, v]) => btn('sub:' + id, v, undefined, id === key ? 'on' : ''))
      .join('') +
    '</div>' +
    (actions ? '<div class="line tools">' + actions + '</div>' : '') +
    (key === 'rig' || key === 'pose' ? regionPicks(s.target) : '')
  )
}
function controls({ s, r }: Context) {
  const sub = s.sub[s.zone]
  if (sub === 'adjust') return jointControls(r, s.joint, s.showPins)
  if (sub === 'features')
    return (
      '<div class="controls">' +
      traitNames
        .map((k) =>
          select(
            'trait:' + k,
            traits[k].name,
            { '': '跟随原样', ...traits[k].words },
            r.portrait?.[k] ?? '',
          ),
        )
        .join('') +
      btn('resetFace', '还原微调', 'RotateCcw', 'plain') +
      '</div>'
    )
  if (sub === 'air')
    return (
      '<div class="controls">' +
      atmosphereKeys
        .map((k) =>
          select(
            'env:' + k,
            sceneControls[k].name,
            { '': '跟随场景', ...sceneControls[k].values.map((x) => x[0]) },
            r.environment?.[k] ?? '',
          ),
        )
        .join('') +
      '</div>'
    )
  if (sub !== 'worn') return ''
  const c = currentCloset(r)
  return (
    '<div class="worn">' +
    closetSlots
      .map((k) => {
        const p = c.pieces[k]
        return (
          '<div class="wear-row"><button data-act="' +
          (p ? 'pieceEdit:' : 'slot:') +
          k +
          '"><span class="swatch">' +
          (p ? piecePreview(p) : icon('Plus')) +
          '</span><span><small>' +
          slotNames[k] +
          (coveredByPants(c, k) ? ' · 长裤内，暂不入词' : '') +
          '</small><strong>' +
          safe(p ? designFor(p).name : '挑选' + slotNames[k]) +
          '</strong></span></button>' +
          (p
            ? mini('slot:' + k, '换一件', 'RefreshCw') +
              mini(
                'pinWear:' + k,
                '锁定或解锁' + slotNames[k],
                c.locks.includes(k) ? 'Lock' : 'LockOpen',
                c.locks.includes(k) ? 'on' : '',
              ) +
              mini('remove:' + k, '移除' + slotNames[k], 'Minus')
            : '') +
          '</div>'
        )
      })
      .join('') +
    '</div>'
  )
}
export function shelfRows(ctx: Context) {
  const { s, hearts } = ctx
  const key = s.sub[s.zone]
  const all = cards(ctx)
  if (ctx.night && s.nightOnly && key === 'rig') {
    const rank = (c: Card) => {
      const n = castFor(c.id)
      return n < 0 ? 0 : n < 3 ? 2 : 1
    }
    all.sort((a, b) => rank(b) - rank(a))
  }
  const groups = Array.from(new Set(all.map((c) => c.group)))
  if (!groups.includes(s.group)) s.group = ''
  const groupLabels = { '': '全部', ...Object.fromEntries(groups.map((x) => [x, x])) }
  const match = s.search.trim().toLowerCase().split(/\s+/)
  const hits = key === 'piece' && s.search.trim() ? garmentIds(ctx.night && s.nightOnly, s.search) : null
  const found = all.filter(
    (c) =>
      (!s.favorites || hearts.has(c.id)) &&
      (!s.group || s.group === c.group) &&
      (hits?.has(c.id.slice(5)) ??
        ((s.search && c.query?.(s.search)) ||
          match.every((word) =>
            [c.name, c.group, c.hint, c.id].join(' ').toLowerCase().includes(word),
          ))),
  )
  return { groups, groupLabels, found }
}

export function shelf(ctx: Context) {
  const { s, hearts } = ctx
  const key = s.sub[s.zone]
  const custom = controls(ctx)
  const header = shelfHead(ctx)
  if (custom) return { content: header + '<div id="grid">' + custom + '</div>', rows: [] as Card[] }
  const { groups, groupLabels, found } = shelfRows(ctx)
  const size = 24,
    total = Math.max(1, Math.ceil(found.length / size))
  s.page = Math.min(total - 1, Math.max(s.page, 0))
  const rows = found.slice(s.page * size, s.page * size + size)
  const blank = rows.length
    ? ''
    : '<div class="empty">' +
      icon(s.favorites ? 'Heart' : 'Search', 28) +
      '<p>' +
      (s.favorites ? '当前分类还没有收藏' : '没有匹配的素材') +
      '</p>' +
      btn('clearFilter', '显示全部', undefined, 'plain') +
      '</div>'
  const page =
    total > 1
      ? '<div class="pager">' +
        mini('prev', '上一页', 'ChevronLeft', '', s.page ? '' : 'disabled') +
        '<small>' +
        (s.page + 1) +
        ' / ' +
        total +
        '</small>' +
        mini('next', '下一页', 'ChevronRight', '', s.page + 1 < total ? '' : 'disabled') +
        '</div>'
      : ''
  const line =
    '<div class="line filters"><label class="search">' +
    icon('Search', 15) +
    '<input type="search" id="filter" aria-label="搜索当前分类" placeholder="搜索' +
    found.length +
    ' 项" value="' +
    safe(s.search) +
    '"></label>' +
    (groups.length > 1 ? select('group', '分类', groupLabels, s.group, 'inline') : '') +
    mini(
      'favorite',
      '只看收藏',
      'Heart',
      s.favorites ? 'liked' : '',
      'aria-pressed="' + s.favorites + '"',
    ) +
    '</div>'
  const content = rows
    .map((c, i) => {
      const liked = hearts.has(c.id),
        active = !!c.active
      return (
        '<div class="card"><button class="pick" data-act="pick:' +
        i +
        '" aria-pressed="' +
        active +
        '" title="' +
        safe(c.name + (c.hint ? ' · ' + c.hint : '')) +
        '">' +
        (c.art ? '<span class="art">' + c.art() + '</span>' : '') +
        '<span class="cardtitle">' +
        safe(c.name) +
        '</span>' +
        (active ? '<i class="tick">' + icon('Check', 12) + '</i>' : '') +
        '</button>' +
        (c.ref && viewCount(c.ref)
          ? btn('views:' + i, viewCount(c.ref) + ' 图', 'Layers', 'view-count')
          : '') +
        mini(
          'heart:' + i,
          liked ? '取消收藏' : '收藏',
          'Heart',
          'heart ' + (liked ? 'liked' : ''),
          'aria-pressed="' + liked + '"',
        ) +
        '</div>'
      )
    })
    .join('')
  return {
    content:
      header +
      line +
      '<div id="grid" tabindex="0" aria-label="素材"><div class="cards ' +
      key +
      '">' +
      content +
      '</div>' +
      blank +
      page +
      '</div>',
    rows,
  }
}
