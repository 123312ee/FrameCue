import pairs from '../art/pairings.json' with { type: 'json' }
import editorials from '../art/editorials.json' with { type: 'json' }
import { fields, ratios } from './catalog.ts'
import { studyItem } from './study-props.ts'
import { catalog } from './library.ts'
import { placeEntries } from './places.ts'
import { selectEntry, type Pack } from './packs.ts'
import {
  castFor,
  casts,
  studyFrame,
  studyScene,
  studySetting,
  studyDescription,
  dressCast,
  useCast,
} from './phone.ts'
import { fromPreset, change, type Recipe } from './engine.ts'
import { eveningPoses, rigPresets, applyRigPreset, photoMotion } from './rig-presets.ts'
import { hasLockedAnkle } from './rig-edits.ts'
import { designsById, slotNames } from './closet-catalog.ts'
import { changeCloset, emptyCloset, pieceFor } from './closet.ts'
import { colorName, fabric } from './closet-materials.ts'
import { respectPins, type Locks, type Zone } from './mixes.ts'
import { inheritedLens, savedCamera, type Shot } from './stage.ts'
import { templateTurn } from './template-turn.ts'

// style, lens, focus, palette, fill, aspect. Variants are dress and camera
// changes. Their shared pose number is visible even outside the gallery.
const takes = [
  [0, 1, 0, 0, 5, 0],
  [0, 1, 1, 0, 4, 1],
  [1, 2, 0, 2, 5, 3],
  [0, 1, 0, 1, 5, 0],
  [3, 3, 3, 0, 1, 3],
  [2, 2, 0, 4, 4, 0],
  [3, 4, 2, 5, 2, 3],
  [1, 3, 0, 3, 4, 0],
  [0, 1, 0, 6, 0, 1],
  [2, 3, 5, 2, 3, 3],
]
export const presets = [
  '原搭配',
  '自然光',
  '暖胶片',
  '奶油色',
  '材质特写',
  '冷调电影',
  '低调人像',
  '复古棕',
  '柔光随拍',
  '灯影',
]
const aliases = [
  ['吊带 细肩带', '吊带|肩带|细带|睡裙'],
  ['蕾丝 花边', '蕾丝|绣花|花边|刺绣'],
  ['短裙 迷你', '短裙|百褶|迷你'],

  ['居家 室内', '卧室|床|地毯|晨袍|家居|沙发|客厅|室内|枕|梳妆'],
  ['内衣', '胸衣|文胸|内衣|内裤|束腰'],
].map(([words, pattern]) => ({ words, test: new RegExp(pattern) }))
const actions = [
  ['镜前 自拍 对镜 镜拍', '自拍|镜拍|对镜|举机|举手机|mirror selfie|穿衣镜'],
  ['手拿手机 手持手机 拍照', '手机|phone|举机'],
  ['回眸 背影 回头', '回眸|望回|背身|转背|斜背|后望|回首|转身|回望|从肩头'],
  ['看书 读书 阅读 翻书', '看书|翻书|书页|阅读|读书|捧书|打开书|book'],
  ['托腮 撑下巴 托脸 捧脸', '托腮|托颊|托脸|捧脸|托下颌|托颌|手掌撑住脸|撑脸'],
  ['梳头 梳发 整理头发 撩发', '挽发|梳|拨发|发夹|拢发|手梳|别发|束发|后脑.*发|发顶|发束|整理头发'],
  ['伸懒腰 拉伸', '伸展|拉伸|伸腰|侧弯|舒展|伸懒腰|拉肩|拉长|stretching'],
  ['行走 走路 迈步', '行走|走来|走动|迈步|跨步|前行|台步|步伐|走开|台阶|过街|walking'],
  ['翘腿 二郎腿 交膝', '交腿|翘腿|交膝|搭膝|双腿交叠|叠腿|两腿交叠|one leg crossed'],
  ['躺 卧姿 躺姿', '仰卧|侧卧|俯卧'],
  ['侧躺 侧睡', '侧卧'],
  ['趴 趴着 趴卧', '俯卧'],
  ['平躺 仰躺', '仰卧'],
  ['单膝跪地', '单膝跪'],
  ['跪坐', '双膝跪地'],
  ['椅坐 坐姿', '座面'],
  ['坐姿 席地坐', '坐在地面|盘腿席地坐'],
  ['拿杯 喝水', '端杯|捧杯|杯子|杯口|举杯|喝水|握杯|饮用水|咖啡杯'],
].map(([words, pattern]) => ({ words, test: new RegExp(pattern) }))
export function posture(stance: string) {
  if (stance.includes('跪')) return '跪姿'
  if (stance.includes('蹲下')) return '蹲姿'
  if (stance.includes('座面')) return '椅坐'
  if (stance.includes('坐')) return '地坐'
  return stance === '站立' ? '站姿' : stance.slice(0, 2)
}
export type Template = ReturnType<typeof readTemplates>[number]
const cache = new Map<boolean, Template[]>()
const numbered = (n: number) => String(n).padStart(4, '0')
function readTemplates(night: boolean) {
  const scenes = new Map(
    [...catalog().entries, ...placeEntries]
      .filter((e) => e.kind === 'scene')
      .map((e) => [e.data.code, e]),
  )
  const poses = night ? eveningPoses : rigPresets
  const base = editorials.slice().sort((a, b) => {
    const rank = (id: string) => (castFor(id) < 0 ? 2 : castFor(id) > 2 ? 1 : 0)
    return rank(a.pose) - rank(b.pose)
  })
  const build = (
    code: string,
    place: string,
    items: string[],
    group: string,
    name: string,
    index: number,
    take: number,
    via?: string,
    detail?: string,
  ) => {
    const id = (night ? 'N' : 'D') + numbered(index + 1)
    const which = poses.findIndex((p) => p.id === code),
      pose = poses[which],
      scene = scenes.get(place)!
    const clothing = items.map((i) => designsById.get(night ? 'eve' + i.padStart(2, '0') : i)!)
    const cast = castFor(code)
    const variation = night ? take : 0
    const [style, lens, lensFocus, palette, fill, ratio] = takes[take]
    const title = variation ? pose.name + ' · ' + presets[variation] : name
    const platform = via?.startsWith('https://x.com/') ? 'X' : via ? 'Telegram' : '原创'
    const stance = posture(pose.pose.zh)
    const action = [
      pose.name,
      stance,
      pose.pose.zh,
      studyItem(code)?.name ?? fields.prop[pose.parts.prop].name,
      studyDescription(code),
    ].join(' ')
    const clothes = clothing
      .map((g) =>
        [
          g.name,
          g.group,
          slotNames[g.slot],
          colorName(g.color),
          fabric(g.fabric).name,
          g.detail,
          g.en,
        ].join(' '),
      )
      .join(' ')
    const ref = cast >= 0 ? '素人 素人感 私房随拍 亚洲女性 22岁 ' + (cast < 3 ? '同人 系列' : '') : ''
    const setting = !variation && cast >= 0 ? studySetting(code) : undefined
    const words = [
      id,
      code,
      ref,
      platform,
      group,
      title,
      casts[cast],
      action,
      clothes,
      setting ?? scene.data.name,
      setting ? '' : scene.group,
      !variation && code.startsWith('EP') ? '首组 原图 十二张 参考图' : '',
      style === 0 ? '随拍' : fields.style[style].name,
      ratios[ratio],
      variation ? '' : detail,
    ].join(' ')
    const tags = aliases.filter((a) => a.test.test(words)).map((a) => a.words)
    for (const item of actions) if (item.test.test(action)) tags.push(item.words)
    const socks = clothing.find((g) => g.slot === 'socks')
    if (socks) {
      tags.push('袜装')
      if (
        /丝袜|长筒袜|连裤袜|大腿袜|吊带袜|网袜|stockings|tights|hold-ups|sheer|fishnet|stay-ups/.test(
          socks.name + socks.en,
        )
      ) {
        tags.push('丝袜')
        if (/墨黑|炭灰|黑色|黑藤|烟黑|黑花/.test(colorName(socks.color) + socks.name)) tags.push('黑丝')
        if (/白色|雪白|象牙白|米白|白牡丹/.test(colorName(socks.color) + socks.name)) tags.push('白丝')
      }
    }
    return {
      id,
      night,
      title,
      group,
      stance,
      pose,
      which,
      scene,
      setting,
      clothing,
      variation,
      cast,
      platform,
      via,
      detail,
      style,
      lens,
      lensFocus,
      palette,
      fill,
      ratio,
      index,
      words: (words + ' ' + tags.join(' ')).toLowerCase(),
    }
  }
  if (night) {
    // Template numbers are also bookmark keys. A new batch starts after every
    // variation in the previous batch so existing shared links stay stable.
    const recent = (a: (typeof base)[number]) => a.pose.startsWith('E5')
    let first = 0
    return [base.filter((a) => !recent(a)), base.filter(recent)].flatMap((batch) => {
      const offset = first
      first += batch.length * takes.length
      return takes.flatMap((_, i) =>
        batch.map((a, j) => {
          const [place, ...items] = i
            ? pairs.night[a.pose as keyof typeof pairs.night][i - 1].split(' ')
            : [a.place, ...a.items.map(String)]
          const group = poses.find((p) => p.id === a.pose)!.group
          return build(
            a.pose,
            place,
            items,
            group,
            a.name,
            offset + j + i * batch.length,
            i,
            a.via,
            a.detail,
          )
        }),
      )
    })
  }
  return Object.entries(pairs.day).flatMap(([group, entries], i) =>
    entries.map((row, j) => {
      const [pose, place, ...items] = row.split(' ')
      return build(
        pose,
        place,
        items,
        group,
        group + ' · ' + poses.find((p) => p.id === pose)!.name,
        i * 20 + j,
        [0, 1, 2, 3, 4, 5, 7, 8][(i + j) % 8],
      )
    }),
  )
}
export function templates(night: boolean) {
  if (!cache.has(night)) cache.set(night, readTemplates(night))
  return cache.get(night)!
}
export function templateById(code: string) {
  if (!/^[ND]\d{4}$/.test(code)) return
  return templates(code[0] === 'N')[Number(code.slice(1)) - 1]
}
export function searchTemplates(rows: Template[], text: string) {
  const tokens = text
    .toLowerCase()
    .replaceAll('手机随拍', '随拍')
    .split(/[\s,，、+]+/)
    .filter(Boolean)
  return tokens.length ? rows.filter((r) => tokens.every((k) => r.words.includes(k))) : rows
}
const faces = [
  1, 2, 3, 4, 5, 7, 10, 12, 13, 14, 15, 16, 17, 18, 20, 21, 22, 23, 37, 38, 39, 41, 42, 43, 44, 46, 47,
  73, 74, 75, 76, 79, 82, 84,
]
const hair = [
  13, 14, 18, 23, 25, 26, 32, 37, 38, 39, 43, 46, 49, 50, 51, 58, 64, 73, 77, 86, 91, 98, 105, 109, 110,
  115, 118,
]
function identity(r: Recipe, c: Template) {
  if (c.cast >= 0) return useCast(r, c.pose.id)
  const i = c.night ? c.index % 258 : c.index
  const h =
    c.group === '短发通勤'
      ? 13 + (i % 11)
      : /运动|拉伸|舞蹈|球场|慢跑/.test(c.group)
        ? 73 + (i % 5)
        : hair[(i * 7) % hair.length]
  return dressCast(
    r,
    faces[i % faces.length],
    h,
    1 + ((i * 7) % 24),
    1 + (i % 10),
    c.pose.id === 'AN07' ? 3 : [3, 4, 5, 1, 6][i % 5],
  )
}
export type Portion = 'all' | 'pose' | 'outfit' | 'scene'
// Keep the authored preset available independently of its staged camera.
export function catalogueShot(
  c: Template,
  shot: Shot = { recipe: { ...fromPreset(0), rich: true } },
  locks: Locks = new Set(),
  part: Portion = 'all',
): Shot {
  if (part !== 'all' && locks.has(part)) throw Error('请先解锁要替换的分类')
  if (part === 'all' && locks.size === 4) throw Error('请先解锁一个分类')
  const edit = (k: Zone) => (part === 'all' || part === k) && !locks.has(k)
  let r = structuredClone(shot.recipe)
  if (edit('outfit')) {
    const closet = emptyCloset()
    for (const g of c.clothing) closet.pieces[g.slot] = pieceFor(g.id)
    r = respectPins(shot.recipe, changeCloset(r, closet))
  }
  if (edit('face')) {
    r = identity(r, c)
    // Leg length and hip width define the pinned ankle's coordinate system.
    const old = shot.recipe
    if (!edit('pose') && hasLockedAnkle(old)) {
      r.parts.build = old.parts.build
      if (old.styling?.build) r.styling = { ...r.styling, build: old.styling.build }
      for (const key of ['shoulder', 'waist', 'legs', 'height'] as const) {
        const value = old.portrait?.[key]
        if (value != null) (r.portrait ??= {})[key] = value
      }
    }
  }
  if (edit('scene')) {
    delete r.environment
    delete r.accents
    r = selectEntry(change(r, { light: 0, style: c.style }), c.scene)
    const { lens, lensFocus, palette, fill } = c
    r.environment = { lens, lensFocus, palette, fill }
    if (c.cast >= 0 && !c.variation) r = studyScene(r, c.pose.id)
  }
  if (edit('pose')) {
    const full = part === 'all'
    const frame =
      full && !r.parts.shoes && !r.parts.hosiery
        ? c.group === '纯色半身'
          ? 0
          : c.cast >= 0
            ? studyFrame(c.pose.id)
            : 1
        : 1
    const angle = c.pose.parts.angle ?? (c.pose.id.startsWith('E1') ? 3 : c.variation === 4 ? 1 : 0)
    r = applyRigPreset(change(r, { frame, angle }), c.pose)
    if (full) r.ratio = c.variation && /卧/.test(c.pose.pose.zh) ? 4 : c.ratio
  }
  delete r.basedOn
  delete r.builtInBook
  delete r.edit
  return { recipe: r, orbit: edit('pose') ? undefined : shot.orbit }
}

// Only a complete, unlocked application of a built-in original owns its
// camera. The ordinary template path enforces ankle locks and handles all
// partial borrowing, pinned garments, wardrobe variants and external copies.
export function templateShot(
  c: Template,
  shot?: Shot,
  locks: Locks = new Set(),
  part: Portion = 'all',
  pack?: Pack,
): Shot {
  const source = catalogueShot(c, shot, locks, part)
  // A partial application borrows a selection, not the donor's lens. Keep
  // the raw card untouched and resolve implicit sample cameras exactly once.
  if (shot && (part !== 'all' || locks.has('pose'))) {
    const r = source.recipe
    r.parts.frame = shot.recipe.parts.frame
    r.parts.angle = shot.recipe.parts.angle
    r.ratio = shot.recipe.ratio
    source.orbit = inheritedLens(shot, r, pack ?? catalog())
    if (shot.reference) source.reference = shot.reference
    return source
  }
  if (
    part !== 'all' ||
    locks.size ||
    shot?.recipe.closet?.locks.length ||
    c.variation ||
    !c.night ||
    c.cast < 0 ||
    c.cast > 2 ||
    templateById(c.id) !== c
  )
    return source
  const turn = templateTurn(source.recipe, c.pose.id)
  if (!turn) return source
  const { recipe, view } = turn
  // Preserve the named source and authored cues in portable files. The
  // preset's generated fallback describes its old, front-facing joints.
  const pose = recipe.custom.pose
  const zh = photoMotion(source.recipe, 'zh')?.text
  const en = photoMotion(source.recipe, 'en')?.text
  if (pose && zh && en) recipe.custom = { ...recipe.custom, pose: { ...pose, zh, en, bodyEn: en } }
  return { recipe, orbit: savedCamera(recipe, view) }
}
