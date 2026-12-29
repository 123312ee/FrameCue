import { actionParts, fields, poses, ratios, partNames, type Parts, type Part } from './catalog.ts'
import { change, applyPose, option, useProp, diff, type Recipe, type Lock } from './engine.ts'
import { selectEntry, type Pack } from './packs.ts'
import { matches, favoriteKey } from './library.ts'
import { designsById, closetPieces, slotNames, type ClosetSlot } from './closet-catalog.ts'
import { palette, resolveColor, closetMaterials } from './closet-materials.ts'
import { currentCloset, changeCloset, pieceFor, slotEdit, randomSlot } from './closet.ts'
import { sectionIds, type SectionId, type Paragraphs } from './brief.ts'
import { styleCards, useStyle, type StyleKind } from './styling.ts'
import { sensitiveText } from './plan-options.ts'

type Rule = readonly [RegExp, number]
const first = (s: string, a: readonly Rule[]) => a.find(([re]) => re.test(s))?.[1]
const scenes: Rule[] = [
  [/海边|沙滩|海岸|海滨|海景|海滩|海面|\bbeach\b|seaside|ocean/i, 0],
  [/咖啡[店厅馆屋]|咖啡吧|咖啡桌|咖啡座|café|\bcafe\b/i, 1],
  [/雨后|夜[晚景色]|夜间|街巷|街道|街边|小巷|商[店业]街|雨夜|city street/i, 2],
  [/球场|运动场|tennis court/i, 3],
  [/花[摊市店房]|flower shop/i, 4],
  [/庭院|中式建筑|红柱|古建筑|古典园林|courtyard/i, 5],
]
const lightRules: Rule[] = [
  [/夜|傍晚|黄昏|蓝调|日落后|twilight|evening|dusk|night/i, 2],
  [/窗[边前旁]|窗光|window light/i, 1],
  [/正午|午后直射|硬光/, 3],
  [/阴天|多云|漫射|薄云/, 4],
  [/斑驳|树影|夕阳|落日|金色阳光|逆光/, 5],
  [/晴日|白天|白昼|晴天|清晨|阳光/, 0],
]
const posesByName: Rule[] = [
  [/举伞|撑伞|持伞|握伞|打伞|umbrella/i, 2],
  [/抱臂|手臂交叉|双臂交叠|arms crossed/i, 5],
  [/咖啡杯|双手捧杯|端着杯|握着杯|捧着杯|holding a cup/i, 1],
  [/手捧花|捧花|捧着花|抱花/, 4],
  [/看书|翻书|捧书|阅读|reading/i, 16],
  [/展臂|张开双臂/, 9],
  [/慢跑|小跑|跑步|jogging/i, 11],
  [/迈步挥手|边走边招手/, 10],
  [/托腮|侧坐/, 15],
  [/翘腿|双腿交叠|跷二郎腿|叠腿/, 14],
  [/坐在|坐着|坐姿|坐下|坐于|sitting|seated/i, 20],
  [/提包散步|拎包走路/, 19],
  [/看手机|低头玩手机/, 18],
  [/转身|回身|回眸|回头看/, 8],
  [/整理头发|拨发|拢发|撩头发|撩发/, 0],
  [/叉腰|扶腰/, 7],
  [/伸[展懒]|拉伸/, 12],
]
const armRules: Rule[] = [
  [/握住|握着|抓住|抓着/, 6],
  [/托腮/, 12],
  [/搭膝|扶膝/, 11],
  [/挥手|招手|挥动/, 4],
  [/插袋|插兜|口袋/, 2],
  [/整理头发|拢发|头发|发丝|耳侧|发梢/, 1],
  [/腰/, 3],
  [/上举|举过|抬起|向上举|举起|举高/, 9],
  [/下垂|垂落|放下|落下|垂在/, 0],
  [/背后/, 8],
  [/侧展|平展|平举/, 10],
]
const taskRules: Partial<Record<Part, Rule[]>> = {
  hair: [
    [/短发|波波头|齐耳发|bob hair/i, 0],
    [/卷发|波浪长发|棕色长发/, 1],
    [/黑长直|直发|长直发|长发/, 2],
    [/马尾/, 3],
    [/丸子头|盘发/, 4],
    [/低髻/, 5],
  ],
  mood: [
    [/微笑|浅笑|微微笑|smile/i, 0],
    [/清冷|冷淡|冷艳/, 4],
    [/平静|淡然|放松表情/, 1],
    [/大笑|笑出声|露齿笑/, 2],
    [/专注/, 3],
  ],
  head: [
    [/歪头|头微倾|头偏向/, 1],
    [/仰头|抬头|望向上方/, 4],
    [/低头|向下看/, 3],
    [/回眸|回头/, 5],
    [/看向镜头|直视镜头|注视镜头|看镜头/, 0],
  ],
  torso: [
    [/前倾|探身/, 2],
    [/侧身|微侧/, 1],
    [/倚靠|靠墙|靠在/, 3],
  ],
  style: [
    [/手机|随手拍|抓拍|原相机|phone photo/i, 0],
    [/胶片|复古色|film photo/i, 1],
    [/电影|电影感|cinematic/i, 2],
    [/杂志|时尚画报|商业摄影|editorial/i, 3],
    [/水彩|watercolor/i, 4],
    [/黑白|monochrome/i, 5],
  ],
  frame: [
    [/全身|从头到脚|双脚入镜|全景人物|full[- ](?:length|body)/i, 1],
    [/半身|上半身|到髋部/, 0],
    [/七分身|膝下/, 2],
    [/特写|近景|大头照|close[- ]?up/i, 3],
    [/大腿中段|大腿中部/, 4],
  ],
  angle: [
    [/垂直俯拍|正上方|鸟瞰/, 3],
    [/俯视|俯拍|高机位/, 1],
    [/仰拍|低机位|仰视/, 2],
    [/平视|眼平/, 0],
  ],
}
const clothing: [string, RegExp][] = [
  ['d11', /旗袍|qipao/i],
  ['d02', /吊带(?:长|连衣|短)?裙|slip dress/i],
  ['d24', /蕾丝(?:连衣|礼)裙/],
  ['d23', /晚礼服|礼服裙/],
  ['d13', /连衣裙|白裙子|黑裙子|红裙子|碎花裙|长款裙子|长裙|\bdress\b/i],
  ['d15', /运动连衣裙|网球裙/],
  ['d30', /泳衣/],
  ['t66', /针织(?:上衣|衫|毛衣)|knit (?:top|shirt)/i],
  ['t64', /毛衣/],
  ['t21', /衬衫|衬衣|\bshirt\b/i],
  ['t02', /吊带(?!裙|连衣裙|长裙|短裙)|细肩带上衣|camisole/i],
  ['t41', /短袖(?:上衣|T恤)?|T恤|T-shirt/i],
  ['t46', /连帽衫/],
  ['t01', /背心|tank top/i],
  ['b21', /牛仔短裤/],
  ['b01', /牛仔裤|\bjeans\b/i],
  ['b03', /阔腿裤/],
  ['b04', /喇叭裤/],
  ['b09', /长裤|直筒裤/],
  ['b25', /短裤|\bshorts\b/i],
  ['b41', /格纹短裙|百褶短裙/],
  ['b36', /百褶裙|百褶半裙/],
  ['b37', /短裙|迷你裙|mini skirt/i],
  ['b42', /半身裙|半裙/],
  ['o27', /风衣|trench/i],
  ['o01', /开衫/],
  ['o13', /牛仔夹克/],
  ['o14', /西装外套/],
  ['o28', /大衣/],
  ['o32', /羽绒服/],
  ['s04', /丝袜|黑丝|白丝|连裤袜/],
  ['s08', /短袜/],
  ['s09', /中筒袜/],
  ['f04', /细跟鞋|高跟|heels/i],
  ['f01', /白鞋|板鞋/],
  ['f12', /跑鞋|运动鞋|球鞋|sneakers/i],
  ['f09', /凉鞋/],
  ['f07', /短靴/],
  ['f08', /长靴/],
  ['f10', /帆布鞋/],
  ['f06', /乐福鞋/],
]
const colors = palette
  .flatMap(([hex, zh, en, others]) => [zh, en, ...others.split(' ')].map((a) => [a, hex] as const))
  .sort((a, b) => b[0].length - a[0].length)
function nearColor(s: string) {
  const hex = s.match(/#[0-9a-f]{6}/i)?.[0]
  if (hex) return resolveColor(hex)
  const match = colors
    .map(([label, color]) => ({ label, color, end: s.toLowerCase().lastIndexOf(label) + label.length }))
    .filter((m) => m.end >= m.label.length)
  return match.sort((a, b) => b.end - a.end || b.label.length - a.label.length)[0]?.color
}
const colorsOnly: Partial<Record<ClosetSlot, RegExp>> = {
  top: /上衣|上装/,
  bottom: /裤子|下装|半裙/,
  dress: /连身|裙子/,
  outer: /外搭|外套/,
  shoes: /鞋子|鞋履|鞋/,
  socks: /袜子/,
}
function setPieces(
  r: Recipe,
  request: string,
  locks: Set<Lock>,
  hits: string[],
  skips: string[],
  raw: string,
) {
  let c = currentCloset(r)
  let changed = false
  const specified = new Set<ClosetSlot>()
  const allowed = (slot: ClosetSlot) => {
    const blocked =
      c.locks.includes(slot) ||
      locks.has(slot === 'shoes' ? 'shoes' : slot === 'socks' ? 'hosiery' : 'outfit')
    if (blocked) skips.push(slotNames[slot])
    return !blocked
  }
  const phrases = request
    .split(/[。；，,、\n]|以及|并且|换上|搭配|配上|和(?=[黑白红粉蓝灰深浅高低浅淡米短长])/)
    .filter(Boolean)
  for (const part of phrases) {
    const candidates = [
      ...closetPieces.map((p) => ({ id: p.id, m: part.indexOf(p.name), len: p.name.length })),
      ...clothing.map(([id, re]) => {
        const m = part.match(re)
        return { id, m: m?.index ?? -1, len: m?.[0].length || 0 }
      }),
    ].filter((row) => row.m >= 0)
    candidates.sort((a, b) => a.m - b.m || b.len - a.len)
    let cursor = 0
    for (const { id, m, len } of candidates) {
      if (m < cursor) continue
      const item = designsById.get(id)!
      const slot = item.slot
      const prefix = part.slice(cursor, m)
      cursor = m + len
      if (
        !allowed(slot) ||
        /保持|保留|不换|别换|不要换/.test(prefix) ||
        /^不变/.test(part.slice(cursor))
      )
        continue
      if (/去掉|不要穿|脱掉|移除|不穿/.test(prefix)) {
        if (c.pieces[slot]) {
          c = slotEdit(c, slot)
          changed = true
          hits.push('移除' + slotNames[slot])
        }
        continue
      }
      const next = pieceFor(id)
      const selectedColor = nearColor(prefix + (part.slice(m, m + len).match(/^[黑白红]/)?.[0] || ''))
      if (selectedColor) next.color = selectedColor
      const fabric = closetMaterials.find(
        (x) => prefix.includes(x.name) || prefix.toLowerCase().includes(x.en.toLowerCase()),
      )
      if (fabric) next.fabric = fabric.id
      c = slotEdit(c, slot, next)
      specified.add(slot)
      changed = true
      hits.push(item.name)
    }
    for (const [k, re] of Object.entries(colorsOnly)) {
      const slot = k as ClosetSlot
      if (
        !re.test(part) ||
        !c.pieces[slot] ||
        !/(?:换成|改成|改为|变为|换为|变成|调整为|改色)/.test(part) ||
        candidates.length
      )
        continue
      const color = nearColor(part)
      if (color && allowed(slot)) {
        c.pieces[slot]!.color = color
        changed = true
        hits.push(slotNames[slot] + '颜色')
      }
    }
  }
  // A complete new outfit should not inherit an old coat from the starting
  // example. A single-slot edit, layer instruction or explicitly kept coat does.
  const complete = specified.has('dress') || (specified.has('top') && specified.has('bottom'))
  const keep = /外衣|外套|外搭|开衫|大衣|风衣|夹克|叠穿|内搭|只换|仅改|外穿|layer|keep .*coat/i.test(raw)
  const remove = /去掉|脱掉|移除|不穿|不要|去除|拿掉/
  const clearOuter = request
    .split(/[，,。；、\n]/)
    .some((part) => remove.test(part) && /(?:外套|外搭|外衣)/.test(part))
  if (
    c.pieces.outer &&
    !specified.has('outer') &&
    (clearOuter || (complete && !keep)) &&
    allowed('outer')
  ) {
    c = slotEdit(c, 'outer')
    changed = true
    hits.push('移除原外搭')
  }
  return changed ? changeCloset(r, c) : r
}
function obvious(term: string, values: { name: string }[]) {
  const i = values.findIndex((x) => x.name.length > 1 && term.includes(x.name))
  return i >= 0 ? i : undefined
}
export type Composition = { recipe: Recipe; hits: string[]; skipped: string[]; changed: string[] }
export function interpretIdea(
  original: Recipe,
  input: string,
  locks: Set<Lock>,
  pack?: Pack,
  scope?: SectionId,
): Composition {
  if (sensitiveText(input) || input.length > 1600)
    throw Error('输入应在 1600 字以内，请移除凭据和隐藏字符。')
  const request = input.normalize('NFKC').trim().replace(/;/g, ',')
  const hits: string[] = [],
    skipped: string[] = []
  let r = structuredClone(original)
  const blocked = (k: Part) => {
    if (!locks.has(k)) return false
    skipped.push(partNames[k])
    return true
  }
  const unlocked = request.replace(
    /(?:保留|保持|固定|不要改变|不要修改|锁定)[^,。；\n]{1,18}?(?:不变|不动|(?=[,。；\n]|$))/g,
    '',
  )
  const pose = obvious(unlocked, poses) ?? first(unlocked, posesByName)
  const walk = /走路|散步|迈步|漫步|向前走|行走|走在|走过|walking/i.test(unlocked)
  if ((pose != null || walk) && (!scope || scope === 'pose')) {
    if (actionParts.some((k) => locks.has(k))) skipped.push('动作')
    else {
      const before = r.parts.frame
      r = applyPose(r, pose ?? 10, locks)
      if (walk && pose == null) r = change(r, { left: 0, right: 0, legs: 2 })
      if (locks.has('frame') || scope === 'pose') r.parts.frame = before
      hits.push(pose != null ? poses[pose].name : '自然迈步')
    }
  }
  const scene = first(unlocked, scenes)
  const match = pack?.entries
    .filter((e) => e.kind === 'scene' && e.data.name.length >= 2 && unlocked.includes(e.data.name))
    .sort((a, b) => b.data.name.length - a.data.name.length)[0]
  const landmark = unlocked.match(
    /地铁站|图书馆|美术馆|便利店|博物馆|樱花|阳台|电梯|植物园|雪地|厨房|客厅|露台|卧室|高铁站|停车场|滑雪场|书店|楼梯|泳池|酒店|沙发|天台|音乐厅|公园/,
  )?.[0]
  const found =
    match ?? (landmark && pack?.entries.find((e) => e.kind === 'scene' && matches(e, landmark)))
  if ((!scope || scope === 'scene') && (scene != null || found) && !blocked('scene')) {
    if (found) r = selectEntry(r, found, locks)
    else if (scene != null) {
      const setting = change(r, { scene })
      if (!locks.has('light') && !r.accents?.light && !r.styling?.light && r.environment?.source == null)
        setting.parts.light = scene
      r = setting
    }
    hits.push(option(r, 'scene').name)
  }
  const light = first(unlocked, lightRules)
  if ((!scope || scope === 'scene') && light != null && !blocked('light')) {
    r = change(r, { light })
    if (r.accents?.light) delete r.accents.light
    hits.push(fields.light[light].name)
  }
  const prop = first(unlocked, [
    [/手持手机|手拿手机|拿着手机|举起手机|(?:用)?手机自拍|对镜自拍/, 6],
    [/手持相机|手拿相机/, 8],
    [/手捧鲜花|手拿花束/, 4],
    [/拎包|手提包/, 7],
    [/端起杯|拿着咖啡/, 1],
    [/去掉道具|移除道具|空手/, 0],
  ])
  if ((!scope || scope === 'pose') && prop != null && !blocked('prop')) {
    r = useProp(r, prop, locks)
    hits.push(fields.prop[prop].name)
  }
  const patch: Partial<Parts> = {}
  for (const [k, list] of Object.entries(taskRules)) {
    const key = k as Part
    if (
      scope &&
      scope !==
        (['style', 'frame', 'angle'].includes(key)
          ? 'camera'
          : ['head', 'torso'].includes(key)
            ? 'pose'
            : 'person')
    )
      continue
    const index = first(unlocked, list) ?? obvious(unlocked, fields[key])
    if (index == null || blocked(key)) continue
    patch[key] = index
    hits.push(fields[key][index].name)
  }
  if (!scope || scope === 'pose')
    for (const m of unlocked.matchAll(/(?:画面)?(左|右)(?:手|臂|胳膊|侧的手)([^,。;\n左右]{0,12})/g)) {
      const slot = m[1] === '左' ? 'left' : 'right',
        index = first(m[2], armRules)
      if (index != null && !blocked(slot)) {
        patch[slot] = index
        hits.push('画面' + m[1] + fields[slot][index].name)
      }
    }
  if (Object.keys(patch).length) r = change(r, patch, locks)
  const ratio = ratios.findIndex((v) => unlocked.includes(v))
  if ((!scope || scope === 'camera') && ratio >= 0) {
    if (locks.has('ratio')) skipped.push('画幅')
    else {
      r.ratio = ratio
      hits.push(ratios[ratio])
    }
  }
  if (!scope || scope === 'wardrobe') r = setPieces(r, unlocked, locks, hits, skipped, request)
  // Names and stable card numbers work across both the side panel and search.
  // Longest match wins, and a mention in a different paragraph cannot mutate it.
  const codes = new Set(unlocked.toUpperCase().match(/[A-Z]{1,6}[-_]?\d{2,5}/g) || [])
  if (!scope || scope === 'person') {
    for (const k of ['hair', 'face'] as const) {
      const entry = pack?.entries
        .filter(
          (e) =>
            e.kind === k &&
            (codes.has(e.data.code.toUpperCase()) ||
              (e.data.name.length >= 4 && unlocked.includes(e.data.name))),
        )
        .sort((a, b) => b.data.name.length - a.data.name.length)[0]
      if (entry && !blocked(k)) {
        r = selectEntry(r, entry, locks)
        hits.push(entry.data.name)
      }
    }
  }
  const mapping: Record<StyleKind, [SectionId, Part]> = {
    makeup: ['person', 'face'],
    mood: ['person', 'mood'],
    build: ['person', 'build'],
    light: ['scene', 'light'],
    camera: ['camera', 'angle'],
    style: ['camera', 'style'],
  }
  for (const kind of Object.keys(mapping) as StyleKind[]) {
    const [group, key] = mapping[kind]
    if (scope && scope !== group) continue
    const card = styleCards
      .filter(
        (c) => c.kind === kind && (codes.has(c.id) || (c.name.length >= 4 && unlocked.includes(c.name))),
      )
      .sort((a, b) => b.name.length - a.name.length)[0]
    if (card && !blocked(key)) {
      r = useStyle(r, card)
      hits.push(card.name)
    }
  }
  const age = unlocked.match(/\b(2[0-5])\s*岁/)
  if ((!scope || scope === 'person') && age && !locks.has('face')) {
    r.subject = '一位 ' + age[1] + ' 岁的亚洲成年女性'
    hits.push(age[0])
  }
  if (diff(r, original).length) delete r.edit
  return {
    recipe: r,
    hits: [...new Set(hits)],
    skipped: [...new Set(skipped)],
    changed: diff(original, r),
  }
}
// Only changed paragraphs can move a control. A sky-blue garment or
// “café au lait” wool must never change the location or the lighting.
export function matchParagraphs(
  r: Recipe,
  base: Paragraphs,
  fields: Paragraphs,
  locks: Set<Lock>,
  pack?: Pack,
): Composition {
  let next = structuredClone(r)
  const hits: string[] = [],
    skipped: string[] = []
  for (const id of sectionIds) {
    if (!fields[id]?.trim() || base[id] === fields[id]) continue
    if (fields[id]!.length > 1600) {
      skipped.push('超长段落')
      continue
    }
    const row = interpretIdea(next, fields[id]!, locks, pack, id)
    next = row.recipe
    hits.push(...row.hits)
    skipped.push(...row.skipped)
  }
  // Text edits themselves must not be counted as a change of controls.
  return {
    recipe: next,
    hits: [...new Set(hits)],
    skipped: [...new Set(skipped)],
    changed: diff({ ...r, edit: undefined }, { ...next, edit: undefined }),
  }
}
export type Variation = 'wear' | 'move' | 'place' | 'personal' | 'free'
/** Random variants keep the current shot as their anchor and never repair
 * a user's choices silently. Warnings are displayed next to each result. */
export function fourIdeas(
  base: Recipe,
  kind: Variation,
  locks: Set<Lock>,
  pack?: Pack,
  favorites = new Set<string>(),
  rng = Math.random,
) {
  const list: Recipe[] = [],
    seen = new Set<string>()
  const pick = <T>(items: T[]) => items[Math.floor(rng() * items.length)]
  const once = (k: 'outfit' | 'scene' | 'pose', r: Recipe) => {
    if (k === 'pose' ? actionParts.some((x) => locks.has(x)) : locks.has(k)) return r
    const entries = pack?.entries.filter((e) => e.kind === k) ?? []
    const favorite = kind === 'personal' ? entries.filter((e) => favorites.has(favoriteKey(e))) : []
    const item = pick(favorite.length && rng() < 0.85 ? favorite : entries)
    if (item && (k !== 'outfit' || !base.closet?.locks.length)) return selectEntry(r, item, locks)
    if (k === 'pose') return applyPose(r, Math.floor(rng() * poses.length), locks)
    if (k === 'outfit') {
      let c = currentCloset(r)
      for (const slot of c.pieces.dress ? (['dress'] as const) : (['top', 'bottom'] as const))
        c = randomSlot(c, slot, rng)
      return changeCloset(r, c)
    }
    return change(r, { scene: Math.floor(rng() * fields.scene.length) }, locks)
  }
  for (let i = 0; i < 32 && list.length < 4; i++) {
    let r = structuredClone(base)
    if (kind !== 'move' && kind !== 'place') r = once('outfit', r)
    if (kind !== 'wear' && kind !== 'place') r = once('pose', r)
    if (kind !== 'wear' && kind !== 'move') r = once('scene', r)
    if (!diff(base, r).length) continue
    const key = JSON.stringify([r.parts, r.custom, r.closet])
    if (seen.has(key)) continue
    seen.add(key)
    list.push(r)
  }
  return list
}
