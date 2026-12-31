import { cutLength, cutNeck, cutSleeve, narrowStraps } from './closet-cut.ts'
import type { Custom, Language, Recipe } from './engine.ts'
import {
  closetPieces,
  closetSlots,
  designsById,
  stackOrder,
  type ClosetSlot,
  type Design,
} from './closet-catalog.ts'
import {
  colorName,
  fabric,
  materialsById,
  primaryShade,
  resolveColor,
  validHex,
} from './closet-materials.ts'
import { fabricRule, material } from './wardrobe.ts'
export { closetPieces, closetSlots, type ClosetSlot } from './closet-catalog.ts'

/** All keys are saved ids, never translated strings or positions in a sorted list. */
export const pieceOptions = {
  fit: {
    close: ['贴身', 'close fit'],
    tailored: ['修身', 'tailored fit'],
    straight: ['直身', 'straight cut'],
    relaxed: ['宽松', 'relaxed fit'],
    oversized: ['廓形', 'oversized silhouette'],
  },
  neck: {
    round: ['圆领', 'crew neck'],
    v: ['V领', 'V-neck'],
    deep: ['深V领', 'deep V-neck'],
    square: ['方领', 'square neck'],
    boat: ['船领', 'boat neck'],
    collar: ['翻领', 'turn-down collar'],
    high: ['高领', 'high neck'],
    halter: ['挂脖', 'halter neck'],
    off: ['一字肩', 'off shoulder'],
    one: ['单肩', 'one shoulder'],
    strap: ['细肩带', 'spaghetti straps'],
    heart: ['心形领', 'sweetheart neckline'],
  },
  sleeve: {
    bare: ['无袖', 'sleeveless'],
    short: ['短袖', 'short sleeves'],
    elbow: ['五分袖', 'elbow sleeves'],
    rolled: ['卷袖', 'rolled sleeves'],
    long: ['长袖', 'long sleeves'],
    bell: ['喇叭袖', 'bell sleeves'],
    puff: ['泡泡袖', 'puff sleeves'],
    lantern: ['灯笼袖', 'balloon sleeves'],
  },
  length: {
    crop: ['短款齐腰', 'cropped to the waist'],
    hip: ['盖胯', 'hip length'],
    thigh: ['大腿中段', 'mid-thigh'],
    mini: ['膝上', 'above the knees'],
    knee: ['及膝', 'knee length'],
    midi: ['至小腿', 'mid-calf'],
    ankle: ['及踝', 'ankle length'],
    floor: ['及地', 'floor length'],
  },
  pattern: {
    plain: ['素面', 'solid surface'],
    stripe: ['竖向细条', 'thin vertical stripes'],
    line: ['横条', 'Breton stripes'],
    check: ['窗格纹', 'windowpane checks'],
    dot: ['小圆点', 'polka dots'],
    petal: ['碎花', 'small florals'],
    water: ['水波纹', 'moiré ripples'],
    twill: ['人字纹', 'herringbone'],
    net: ['菱格', 'diamond lattice'],
    quilt: ['绗缝', 'quilted panels'],
    rope: ['绞花', 'cables'],
    stars: ['散星', 'scattered stars'],
  },
  sheen: {
    matte: ['哑光', 'matte finish'],
    soft: ['柔光', 'soft sheen'],
    polished: ['亮面', 'glossy finish'],
    iridescent: ['珠光', 'iridescent finish'],
  },
  style: {
    minimal: ['极简', 'minimalist'],
    classic: ['复古', 'vintage'],
    sport: ['运动', 'sporty'],
    tailored: ['通勤', 'tailored'],
    romantic: ['浪漫', 'romantic'],
    casual: ['休闲', 'casual'],
    edgy: ['前卫', 'avant-garde'],
  },
  wear: {
    open: ['敞穿', 'worn open'],
    closed: ['扣合', 'fastened'],
    drape: ['披肩穿', 'draped on the shoulders'],
    tucked: ['塞入腰头', 'tucked in'],
    half: ['半塞衣摆', 'half-tucked'],
    loose: ['自然垂落', 'left untucked'],
    side: ['侧边打结', 'knotted at the side'],
  },
  hem: {
    straight: ['平直边', 'straight hem'],
    asymmetric: ['不对称裁边', 'asymmetric edges'],
    scallop: ['波浪边', 'scalloped edge'],
    wrap: ['交叠裁片', 'overlapping panels'],
    pleat: ['压褶', 'pressed pleats'],
    flared: ['外扩线条', 'flared cut'],
    slit: ['侧衩', 'side vent'],
  },
} as const
export type OptionKey = keyof typeof pieceOptions
type PieceDetails = { [K in OptionKey]?: keyof (typeof pieceOptions)[K] & string }
const optionKeys = Object.keys(pieceOptions) as OptionKey[]
export type Piece = PieceDetails & {
  id: string
  color: string
  fabric: string
  /** Only the decorative outer layer, never the garment foundation. */
  opacity?: number
  note?: string
  noteEn?: string
  /** A snapshot for user-supplied pieces that do not live in the built-in registry. */
  source?: Design & { back?: string; backEn?: string; upper?: string; upperEn?: string; lower?: string }
}
export type Closet = {
  pieces: Partial<Record<ClosetSlot, Piece>>
  locks: ClosetSlot[]
  order: ClosetSlot[]
}
const object = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x)
const label = (x: unknown, max = 160) =>
  typeof x === 'string'
    ? x
        .replace(/[\u0000-\u001f\u007f]/g, ' ')
        .trim()
        .slice(0, max)
    : ''
const fail = (): never => {
  throw Error('单品搭配数据不完整，请检查方案。')
}
export const isClosetSlot = (x: unknown): x is ClosetSlot =>
  typeof x === 'string' && (closetSlots as readonly string[]).includes(x)
export function emptyCloset(): Closet {
  return { pieces: {}, locks: [], order: [...stackOrder] }
}
export function designFor(piece: Piece): Design {
  return piece.source ?? designsById.get(piece.id) ?? fail()
}
export function pieceFor(id: string): Piece {
  const d = designsById.get(id) ?? fail()
  return { id, color: d.color, fabric: d.fabric }
}
function sourceOf(raw: unknown, slot: ClosetSlot): Piece['source'] {
  if (
    !object(raw) ||
    raw.slot !== slot ||
    !label(raw.name) ||
    !label(raw.form) ||
    !validHex(raw.color) ||
    typeof raw.fabric !== 'string' ||
    !materialsById.has(raw.fabric)
  )
    return fail()
  if (!/^[a-z0-9]+$/.test(label(raw.form, 20))) return fail()
  const s: NonNullable<Piece['source']> = {
    id: 'custom',
    slot,
    color: raw.color,
    fabric: raw.fabric,
    form: label(raw.form, 20),
    name: label(raw.name, 56),
    en: label(raw.en, 128),
    group: label(raw.group, 24),
    detail: label(raw.detail, 600),
    detailEn: label(raw.detailEn, 900),
  }
  if (validHex(raw.lower)) s.lower = raw.lower
  for (const k of ['back', 'backEn', 'upper', 'upperEn'] as const)
    if (label(raw[k])) s[k] = label(raw[k], 600)
  return s
}
function readPiece(raw: unknown, slot: ClosetSlot): Piece {
  if (
    !object(raw) ||
    typeof raw.id !== 'string' ||
    !validHex(raw.color) ||
    typeof raw.fabric !== 'string' ||
    !materialsById.has(raw.fabric)
  )
    return fail()
  const piece: Piece = { id: raw.id, color: raw.color, fabric: raw.fabric }
  if (piece.id === 'custom') piece.source = sourceOf(raw.source, slot)
  else if (designsById.get(piece.id)?.slot !== slot) return fail()
  for (const key of optionKeys) {
    const value = raw[key]
    if (value === undefined) continue
    if ((key === 'neck' || key === 'sleeve') && !['top', 'outer', 'dress'].includes(slot)) return fail()
    if (key === 'wear' && !['top', 'outer'].includes(slot)) return fail()
    if ((key === 'fit' || key === 'length') && !['top', 'bottom', 'dress', 'outer'].includes(slot))
      return fail()
    if (typeof value !== 'string' || !Object.hasOwn(pieceOptions[key], value)) return fail()
    Object.assign(piece, { [key]: value })
  }
  if (raw.opacity !== undefined) {
    if (
      typeof raw.opacity !== 'number' ||
      !Number.isInteger(raw.opacity) ||
      raw.opacity < 5 ||
      raw.opacity > 100
    )
      return fail()
    piece.opacity = raw.opacity
  }
  if (label(raw.note)) piece.note = label(raw.note)
  if (label(raw.noteEn)) piece.noteEn = label(raw.noteEn, 260)
  return piece
}
export function readCloset(raw: unknown): Closet {
  if (!object(raw) || !object(raw.pieces)) return fail()
  const c = emptyCloset()
  for (const [key, val] of Object.entries(raw.pieces)) {
    if (!isClosetSlot(key)) return fail()
    c.pieces[key] = readPiece(val, key)
  }
  for (const k of ['locks', 'order'] as const) {
    const vals = raw[k]
    if (vals === undefined) continue
    if (
      !Array.isArray(vals) ||
      vals.length > closetSlots.length ||
      !vals.every(isClosetSlot) ||
      new Set(vals).size !== vals.length
    )
      return fail()
    c[k] = [...vals]
  }
  for (const slot of stackOrder) if (!c.order.includes(slot)) c.order.push(slot)
  return c
}
const plainForms: Record<ClosetSlot, string> = {
  top: 'tee',
  bottom: 'straight',
  dress: 'slip',
  outer: 'cardi',
  socks: '9',
  shoes: '1',
  accessory: 'chain',
  bag: 'cross',
  belt: 'belt',
  hat: 'cap',
  earrings: 'stud',
}
const defaults: Record<ClosetSlot, string> = {
  top: 'cotton',
  bottom: 'twill',
  dress: 'satin',
  outer: 'knit',
  socks: 'rib',
  shoes: 'leather',
  accessory: 'silver',
  bag: 'leather',
  belt: 'leather',
  hat: 'cotton',
  earrings: 'gold',
}
/** User titles often start with an explicit shade. Keep the actual title
 * available for the UI while letting later edits replace the prompt color. */
function leadingColor(title: string) {
  const s = title.trim()
  if (/^[a-z]/i.test(s)) {
    const words = s.split(/\s+/)
    for (const n of [2, 1]) {
      if (words.length <= n) continue
      const term = words.slice(0, n).join(' ')
      if (term.toLowerCase() === 'denim') continue
      const hex = resolveColor(term)
      if (hex) return { hex, rest: words.slice(n).join(' ') }
    }
  } else {
    for (let n = Math.min(7, s.length - 1); n > 0; n--) {
      const term = s.slice(0, n)
      if (term === '牛仔' || term.endsWith(' ') || (n === 1 && /[白黑红橙黄绿蓝紫粉]/.test(s[1])))
        continue
      const hex = resolveColor(term)
      if (hex) return { hex, rest: s.slice(n).trimStart() }
    }
  }
  return undefined
}
export function customPiece(
  slot: ClosetSlot,
  name: string,
  en = '',
  form?: string,
  color = leadingColor(name)?.hex ?? leadingColor(en)?.hex ?? '#ebe3d8',
  material = materialOf(name, defaults[slot]),
): Piece {
  const inferred = form ?? inferForm(name, slot)
  const source: Design = {
    id: 'custom',
    slot,
    form: inferred,
    color,
    fabric: material,
    name: label(name, 56),
    en: label(en, 128),
    group: '我的设计',
    detail: '',
    detailEn: '',
  }
  return readPiece({ id: 'custom', color, fabric: material, source }, slot)
}
function inferForm(s: string, slot: ClosetSlot, card?: Custom): string {
  if (slot === 'earrings') return /圈|环/.test(s) ? 'hoop' : /坠|穗/.test(s) ? 'drop' : 'stud'
  if (slot === 'belt') return /链/.test(s) ? 'chain' : /封|丝带/.test(s) ? 'sash' : 'belt'
  if (slot === 'hat')
    return /簪|夹/.test(s)
      ? 'pin'
      : /发箍|发带/.test(s)
        ? 'band'
        : /发结/.test(s)
          ? 'bow'
          : /草|宽檐|礼帽/.test(s)
            ? 'sun'
            : /贝雷/.test(s)
              ? 'beret'
              : /渔夫|盆帽/.test(s)
                ? 'bucket'
                : /针织|毛线/.test(s)
                  ? 'beanie'
                  : 'cap'
  if (slot === 'bag')
    return /水桶|抽绳/.test(s)
      ? 'bucket'
      : /手包|手拿|晚宴/.test(s)
        ? 'clutch'
        : /托特|手提/.test(s)
          ? 'tote'
          : /腋下|肩包/.test(s)
            ? 'baguette'
            : 'cross'
  if (slot === 'accessory')
    return /颈带|颈圈/.test(s)
      ? 'choker'
      : /巾|披肩/.test(s)
        ? 'scarf'
        : /领结|领带/.test(s)
          ? 'bow'
          : /珠/.test(s)
            ? 'beads'
            : 'chain'
  if (slot === 'shoes')
    return /长靴|及膝靴/.test(s)
      ? '8'
      : /靴/.test(s)
        ? '7'
        : /凉鞋/.test(s)
          ? '9'
          : /高跟/.test(s)
            ? '4'
            : /乐福/.test(s)
              ? '6'
              : /玛丽珍/.test(s)
                ? '2'
                : /平底/.test(s)
                  ? '3'
                  : '1'
  if (slot === 'socks') return /短袜|船袜/.test(s) ? '8' : /连裤|丝袜|长筒/.test(s) ? '1' : '9'
  if (slot === 'outer')
    return /风衣/.test(s)
      ? 'trench'
      : /西装/.test(s)
        ? 'blazer'
        : /大衣/.test(s)
          ? 'coat'
          : /羽绒/.test(s)
            ? 'puffer'
            : /马甲/.test(s)
              ? 'vest'
              : /夹克/.test(s)
                ? 'bomber'
                : /牛仔/.test(s)
                  ? 'denim'
                  : /衬衫/.test(s)
                    ? 'shirt'
                    : 'cardi'
  if (slot === 'bottom') {
    if (/裙裤|裤裙/.test(s)) return 'skort'
    if (/短裙|迷你裙|短褶|网球裙/.test(s)) return /褶/.test(s) ? 'pleatmini' : 'mini'
    if (/裙/.test(s))
      return /百褶|褶裙/.test(s)
        ? 'pleat'
        : /长裙|及踝/.test(s)
          ? 'long'
          : /伞裙/.test(s)
            ? 'circle'
            : 'midi'
    if (/短裤|热裤/.test(s) || card?.shape === 'short') return 'shorts'
    return /阔腿|宽腿/.test(s) ? 'wide' : /微喇/.test(s) ? 'flare' : 'straight'
  }
  if (slot === 'dress' && /泳|连体衣/.test(s)) return 'swim'
  if (slot === 'dress' && /连体|连身/.test(s) && /裤/.test(s))
    return card?.shape === 'short' ? 'romper' : 'jumpsuit'
  if (/旗袍|盘扣/.test(s)) return 'qipao'
  if (/单肩|斜肩/.test(s)) return 'one'
  if (/挂脖|系颈/.test(s)) return 'halter'
  if (/吊带|细肩带/.test(s)) return slot === 'dress' ? 'slip' : 'strap'
  if (/露肩|一字肩/.test(s)) return 'off'
  if (/平口|抹胸/.test(s)) return 'bandeau'
  if (/衬衫|衬衣|翻领/.test(s)) return 'shirt'
  if (/泡泡袖/.test(s)) return 'puff'
  if (/交领|裹身/.test(s)) return 'wrap'
  if (/长袖/.test(s) || card?.sleeve === 'long') return 'long'
  if (/背心|无袖/.test(s) || card?.sleeve === 'bare') return 'tank'
  return plainForms[slot]
}
function importSource(card: Custom, slot: ClosetSlot, zh: string, en: string, color: string): Piece {
  const cloth = materialOf(zh)
  const shortName = (zh.split(/[，,；。、]/)[0] || card.name).slice(0, 18)
  const item = customPiece(
    slot,
    slot === 'dress' ? card.name : shortName,
    en.split(/[,.;]/)[0],
    inferForm(zh, slot, card),
    color,
    cloth,
  )
  const source = item.source!
  source.group = '图卡'
  source.detail = label(zh, 600)
  source.detailEn = label(en, 900)
  if (slot === 'dress') {
    if (card.upperZh) source.upper = card.upperZh
    if (card.upperEn) source.upperEn = card.upperEn
    if (card.backZh) source.back = card.backZh
    if (card.backEn) source.backEn = card.backEn
    if (card.lower) source.lower = card.lower
  }
  return item
}
function materialOf(s: string, fallback = 'cotton'): string {
  const matches: [RegExp, string][] = [
    [/牛仔/, 'denim'],
    [/毛呢|羊毛/, 'wool'],
    [/蕾丝/, 'lace'],
    [/棉麻/, 'flaxblend'],
    [/亚麻/, 'linen'],
    [/丝绒/, 'velvet'],
    [/罗纹/, 'rib'],
    [/针织/, 'knit'],
    [/缎|绸/, 'satin'],
    [/雪纺/, 'chiffon'],
    [/欧根纱/, 'organza'],
    [/网纱/, 'mesh'],
    [/真丝/, 'silk'],
    [/泳/, 'swim'],
    [/皮革/, 'leather'],
    [/春夏|薄纱/, 'voile'],
  ]
  return matches.find(([re]) => re.test(s))?.[1] ?? fallback
}
/** Original cards remain intact unless there is an explicit upper fragment
 * and a reliable start for a separate bottom. Never split a one-piece at
 * the word “skirt”; dresses and jumpsuits also have skirt and trouser legs. */
export function piecesFromCard(index: number, card?: Custom): Closet['pieces'] {
  if (!card) {
    const ids =
      [
        ['t01', 'b01', 'o01'],
        ['t21', 'b36'],
        ['o27', 'b09'],
        ['t43', 'b28', 'f01'],
        ['t01', 'o13', 'b02'],
        ['d11'],
      ][index] ?? []
    const out: Closet['pieces'] = {}
    for (const id of ids) {
      const piece = pieceFor(id)
      out[designFor(piece).slot] = piece
    }
    return out
  }
  const color = card.swatch ?? '#b8d2e7'
  const whole = (): Closet['pieces'] => ({
    dress: importSource(card, 'dress', card.zh, card.en ?? '', color),
  })
  if (!card.upperZh || /连衣|连体|连身|泳|旗袍|礼服|连裙|长袍|和服/.test(card.zh)) return whole()
  const first = card.upperZh.split(/[，,]/)[0]
  const outer = /风衣|夹克|西装外|大衣|羽绒/.test(first)
  if (!outer && !/上衣|上装|上衫|衬|衫|背心|卫衣|马甲|针织|毛衣|短装|西装|T恤|吊带|衣|短袄/.test(first))
    return whole()
  if (/裙|袍/.test(first)) return whole()
  const text = card.zh.split(/，(?:搭配|下搭|下穿|配|搭)?|配(?=[\u4e00-\u9fa5]{0,20}(?:裤|半裙))/)
  const i = text.findIndex(
    (t, i) =>
      i > 0 &&
      !/裙摆|裤腿|露出/.test(t) &&
      /(?:裤|半裙|短裙|长裙|褶裙|伞裙|铅笔裙|筒裙|裙裤|围裙)/.test(t),
  )
  if (i < 1) return whole()
  const tail = text.slice(i).join('，')
  const english = (card.en ?? '').split(/,\s+(?:paired with |with )?|\s+(?:paired with|and)\s+/i)
  const j = english.findIndex(
    (t, j) => j > 0 && /\b(skirt|skort|trousers|pants|shorts|jeans|leggings|culottes)\b/.test(t),
  )
  const top = outer ? 'outer' : 'top'
  return {
    [top]: importSource(card, top, card.upperZh, card.upperEn ?? '', color),
    bottom: importSource(
      card,
      'bottom',
      tail,
      j > 0 ? english.slice(j).join(', ') : '',
      card.lower ?? color,
    ),
  }
}
function footID(slot: 'socks' | 'shoes', id: number) {
  return (slot === 'socks' ? 's' : 'f') + String(id).padStart(2, '0')
}
function changeFoot(c: Closet, slot: 'socks' | 'shoes', value: number) {
  if (value) c.pieces[slot] = pieceFor(footID(slot, value))
  else delete c.pieces[slot]
}
export function currentCloset(r: Recipe): Closet {
  if (r.closet) return structuredClone(r.closet)
  const c = emptyCloset()
  c.pieces = piecesFromCard(r.parts.outfit, r.custom.outfit)
  if (r.parts.shoes) changeFoot(c, 'shoes', r.parts.shoes)
  if (r.parts.hosiery) changeFoot(c, 'socks', r.parts.hosiery)
  return c
}
export function slotEdit(c: Closet, slot: ClosetSlot, piece?: Piece, layer = false): Closet {
  if (c.locks.includes(slot)) return c
  const n = structuredClone(c)
  if (!piece) {
    delete n.pieces[slot]
    return n
  }
  if (designFor(piece).slot !== slot) return c
  n.pieces[slot] = structuredClone(piece)
  if (!layer) {
    if (slot === 'dress') {
      if (!c.locks.includes('top')) delete n.pieces.top
      if (!c.locks.includes('bottom')) delete n.pieces.bottom
    }
    if (
      (slot === 'top' || slot === 'bottom') &&
      n.pieces.top &&
      n.pieces.bottom &&
      !c.locks.includes('dress')
    )
      delete n.pieces.dress
  }
  return n
}
export function lockSlot(c: Closet, slot: ClosetSlot): Closet {
  return { ...c, locks: c.locks.includes(slot) ? c.locks.filter((x) => x !== slot) : [...c.locks, slot] }
}
export function orderSlot(c: Closet, slot: ClosetSlot, to: ClosetSlot): Closet {
  if (slot === to || !c.pieces[slot] || !c.pieces[to] || c.locks.includes(slot)) return c
  const order = c.order.filter((k) => k !== slot)
  const i = c.order.indexOf(to)
  order.splice(i, 0, slot)
  return { ...c, order }
}
export function randomSlot(c: Closet, slot: ClosetSlot, rng = Math.random, layer = false) {
  const eligible = closetPieces.filter(
    (d) => d.slot === slot && d.id !== c.pieces[slot]?.id && d.id !== 's11',
  )
  if (!eligible.length || c.locks.includes(slot)) return c
  return slotEdit(
    c,
    slot,
    pieceFor(eligible[Math.floor(rng() * eligible.length) % eligible.length].id),
    layer,
  )
}
export function randomizeCloset(c: Closet, rng = Math.random): Closet {
  let n = c
  const keys = c.order.filter((k) => !!c.pieces[k])
  if (!keys.some((k) => ['top', 'dress', 'outer'].includes(k))) keys.push('top')
  if (!keys.some((k) => ['dress', 'bottom'].includes(k))) keys.push('bottom')
  for (const slot of keys) n = randomSlot(n, slot, rng, true)
  return n
}
export function changeColor(r: Recipe, slot: ClosetSlot, raw: string): Recipe {
  const c = currentCloset(r)
  const color = resolveColor(raw)
  const p = c.pieces[slot]
  if (!p || !color || p.color === color || c.locks.includes(slot)) return r
  return changeCloset(r, slotEdit(c, slot, { ...p, color }, true))
}
export function wearPiece(r: Recipe, slot: ClosetSlot, id: string): Recipe {
  const c = currentCloset(r)
  if (designsById.get(id)?.slot !== slot || c.locks.includes(slot)) return r
  return changeCloset(r, slotEdit(c, slot, pieceFor(id)))
}
export function randomCloset(r: Recipe, rng = Math.random): Recipe {
  const c = currentCloset(r)
  const next = randomizeCloset(c, rng)
  return next === c ? r : changeCloset(r, next)
}

export function pieceLabel(p: Piece, key: OptionKey, lang: Language = 'zh') {
  const option = p[key]
  const values: Record<string, readonly [string, string]> = pieceOptions[key]
  return option ? values[option][lang === 'zh' ? 0 : 1] : ''
}
const primary: ClosetSlot[] = ['dress', 'top', 'bottom', 'outer']
const upperSlots: ClosetSlot[] = ['dress', 'top', 'outer']
export function inFrame(slot: ClosetSlot, p: Piece, frame: number) {
  if (slot === 'shoes') return frame === 1
  if (slot === 'socks') return frame === 1 || (frame === 2 && Number(designFor(p).form) <= 7)
  if (['bag', 'bottom', 'belt'].includes(slot)) return frame !== 3
  return true
}
const join = (values: string[], lang: Language, separator = '，') =>
  values.filter(Boolean).join(lang === 'zh' ? separator : ', ')
function opacityCue(p: Piece, slot: ClosetSlot, lang: Language) {
  if (!p.opacity) return ''
  if (p.opacity === 100) return lang === 'zh' ? '完全不透' : 'opaque'
  const covered = primary.includes(slot)
  return lang === 'zh'
    ? '外层不透明度约' + p.opacity + '%' + (covered ? '，内层同色实衬保持完整遮盖' : '')
    : 'outer layer at about ' +
        p.opacity +
        '% opacity' +
        (covered ? ' over a matching, opaque lining' : '')
}
function genericName(slot: ClosetSlot, zh: boolean, form: string) {
  switch (slot) {
    case 'dress':
      return form === 'romper' || form === 'jumpsuit'
        ? zh
          ? '连体装'
          : 'jumpsuit'
        : form === 'swim'
          ? zh
            ? '泳装'
            : 'swimsuit'
          : zh
            ? '连衣裙'
            : 'dress'
    case 'top':
      return zh ? '上衣' : 'top'
    case 'outer':
      return zh ? '外套' : 'jacket'
    case 'bottom':
      return /straight|wide|flare|slim|cargo|carrot|short|bermuda|bike/.test(form)
        ? zh
          ? '裤装'
          : 'trousers'
        : zh
          ? '半裙'
          : 'skirt'
    case 'socks':
      return Number(form) <= 7 ? (zh ? '长袜' : 'stockings') : zh ? '袜子' : 'socks'
    case 'shoes':
      return ['7', '8'].includes(form) ? (zh ? '靴' : 'boots') : zh ? '鞋' : 'shoes'
    case 'accessory':
      return zh ? '颈饰' : 'neckwear'
    case 'earrings':
      return zh ? '耳饰' : 'earrings'
    case 'hat':
      return zh ? '头饰' : 'headwear'
    case 'belt':
      return zh ? '腰饰' : 'waist accessory'
    case 'bag':
      return zh ? '包袋' : 'bag'
  }
}
const conflict = {
  neck: /领|一字肩|露肩|单肩|斜肩|肩带|细带|吊带|挂脖|颈|平口|抹胸|neck|strap|slip dress|camisole|shoulder|collar|cowl|Bardot|halter|lapel/i,
  sleeve:
    /袖|吊带|细带|肩带|背心|挂脖|抹胸|平口|sleeve|cuff|strap|slip dress|camisole|halter|vest|tank/i,
  fit: /廓形|宽松|修身|合身|紧身|贴身|直身|贴合|包臀|oversized|fitted|close|roomy|snug|slim|loose|relaxed/i,
  length:
    /短裙|短裤|长裙|长裤|及膝|大腿|下摆|腰际|长摆|短摆|短款|长款|小腿|脚踝|过膝|膝上|至腰|膝下|及踝|脚面|及地|拖地|短上衣|裙长|mini|midi|maxi|ankle|knee|thigh|crop|shorts|hem|floor|train|long\b/i,
  pattern:
    /竖纹|条纹|横条|细条|格纹|刺绣|人字|格子|点纹|圆点|方格|绞花|绗线|绗缝|波点|菱纹|印花|碎花|小花|花卉|花枝|波浪纹|星点|星星|散星|plaid|check|stripe|dot|cable|houndstooth|floral|floret|printed|quilting|quilted|star print/i,
  hem: /荷叶|波浪|下摆|开衩|开叉|不对称|斜裁|裙摆|裙裾|裤脚|褶裙|侧衩|切边|燕尾|鱼尾|毛边|收边|flounce|ruffle|asymmetric|hem|slit|scallop|pleat|mermaid|godet/i,
  sheen:
    /哑光|漆光|镜面|亮面|光泽|亮泽|缎光|微光|反光|虹彩|gloss|iridesce|shine|shiny|matte|reflective|lustrous|gleam|shimmer/i,
  opacity:
    /透明|半透|透光|不透|通透|透色|薄透|轻透|遮盖|裸透|see.through|translucen|transparent|sheer|opaque|opacity/i,
  wear: /门襟|敞开|衣摆|扣合|披肩|placket|worn open|buttoned|tuck|knotted|draped/i,
}
const textileZh =
  /(?:天鹅绒|真丝绉缎|真丝缎|醋酸缎|绉缎|缎面|缎|丝绒|真丝|桑蚕丝|绸|丝质|棉府绸|棉麻|苎麻|亚麻|棉质|纯棉|厚棉|丝绸|针织|羊毛|羊绒|粗花呢|毛呢|牛仔布?|麂皮|漆皮|皮革|皮质|蕾丝|花边纱|雪纺|欧根纱|网纱|薄纱|软纱|羊羔绒|灯芯绒|罗纹|帆布|涤纶|尼龙|植绒|水晶|珍珠|银饰|金饰|皮(?=[鞋衣裤裙带靴]))/g
const textileEn =
  /\b(?:merino wool|wool|silky|silk|satin|nylon|spandex|lycra|cotton|flannel|suede|chambray|knitted|knit|jersey|poplin|leather|nappa|denim|twill|linen|crochet|lace|velvet|chiffon|tulle|organza|mesh|metallic|crepe|charmeuse|pearl|crystal|corduroy|jacquard|patent)\b[- ]*/gi
const outOfShot = (frame: number, t: string) => {
  if (frame === 1) return false
  if (
    /脚|鞋|袜尖|足尖|踝|拖地|及地|地面|裤脚|裤口|袜跟|鞋底|\b(?:feet|foot|floor|heel|heels|shoes|boot|ankles?|toes?|instep|soles?|train)\b/i.test(
      t,
    )
  )
    return true
  if (frame === 2) return false
  if (
    /膝|裤腿|小腿|大腿|长摆|裙摆|裙裾|后摆|至地|长裙|裙长|裤口|长裤|\b(?:knee|knees|thigh|calf|calves|legs?|gown train|mini|midi|maxi|trouser hems?)\b/i.test(
      t,
    )
  )
    return true
  return (
    frame === 3 && /腰|腿|胯|袖口|下摆|裙身|腰际|\b(?:waist|hip|hips|cuffs?|hem|waistband)\b/i.test(t)
  )
}
const trimFabric = (t: string, zh: boolean) =>
  zh
    ? t.replace(textileZh, '')
    : t
        .replace(textileEn, '')
        .replace(/\bjeans\b/i, 'trousers')
        .trim()
function conflictsWithNeck(text: string, p: Piece, d: Design) {
  if (!p.neck) return false
  // A square neckline can still have two narrow straps and adjustment rings.
  if (narrowStraps(p, d))
    text = text.replace(/肩带|吊带|细带|camisole|spaghetti straps?|strap sliders?|slip dress/gi, '')
  return conflict.neck.test(text)
}
function cleanPieceName(
  name: string,
  p: Piece,
  slot: ClosetSlot,
  zh: boolean,
  back: boolean,
  frame: number,
  hideFabric: boolean,
) {
  const source = designFor(p)
  let text = primaryShade(name, zh)?.rest ?? name
  if (source.group === '我的设计' && text === name) text = leadingColor(name)?.rest ?? name
  if (source.group === '图卡' && slot === 'dress' && p.source?.lower && p.source.lower !== source.color)
    text = genericName(slot, zh, source.form)
  if (source.fabric !== p.fabric || hideFabric) {
    text = trimFabric(text, zh)
    if (text.length < 2 || /^(?:plain|short|long|fine|thin|low|mid|tall)$/i.test(text))
      text = genericName(slot, zh, source.form)
  }
  if (
    (p.opacity !== undefined && conflict.opacity.test(text)) ||
    (p.sheen && conflict.sheen.test(text)) ||
    (p.pattern && conflict.pattern.test(text)) ||
    (p.hem && conflict.hem.test(text))
  )
    text = genericName(slot, zh, source.form)
  if (
    primary.includes(slot) &&
    (conflictsWithNeck(text, p, source) ||
      (p.sleeve && conflict.sleeve.test(text)) ||
      (p.fit && conflict.fit.test(text)) ||
      (p.length && conflict.length.test(text)) ||
      (frame === 3 && conflict.length.test(text)) ||
      outOfShot(frame, text) ||
      (back && /胸|深V|V领|前|front|V-neck|placket/.test(text)))
  )
    text = genericName(slot, zh, source.form)
  return text || genericName(slot, zh, source.form)
}
export function pieceText(
  p: Piece,
  lang: Language = 'zh',
  frame = 1,
  back = false,
  hideFabric = false,
  described = new Set<string>(),
  concise = false,
): string {
  const zh = lang === 'zh',
    tag = lang === 'sd',
    d = designFor(p),
    slot = d.slot,
    near = frame === 3
  if (!inFrame(slot, p, frame)) return ''
  if (p.id === 's11') return zh ? '未穿袜装，腿部保留自然肤色' : 'bare legs without hosiery'
  const title = zh ? d.name : d.en || d.name
  const original = !tag && !p.source && p.color === d.color && primaryShade(title, zh)
  const m = fabric(p.fabric),
    base = original ? original.shade : colorName(p.color, lang)
  const source = p.source
  if (
    source?.group === '图卡' &&
    p.color === d.color &&
    p.fabric === d.fabric &&
    !optionKeys.some((k) => p[k]) &&
    !p.opacity &&
    !p.note &&
    !p.noteEn &&
    !hideFabric
  ) {
    const rear = zh ? source.back : source.backEn
    const shoulder = zh ? source.upper : source.upperEn
    const sourceText = zh ? d.detail : d.detailEn
    if (near && shoulder && !back) return shoulder
    if (!near && back && rear && !outOfShot(frame, rear)) return rear
    if (!near && !back && sourceText && !outOfShot(frame, sourceText))
      return tag ? sourceText.split(',')[0] : sourceText
  }
  const name = cleanPieceName(title, p, slot, zh, back, frame, hideFabric)
  const surface = hideFabric ? '' : zh ? m.name : m.en
  const fragment = source?.group === '图卡'
  const text =
    fragment && back
      ? ((zh ? source.back : source.backEn) ?? '')
      : fragment && near
        ? ((zh ? source.upper : source.upperEn) ?? '')
        : zh
          ? d.detail
          : d.detailEn
  const detail = text
    .split(/[，,]/)
    .map((t) => t.trim())
    .filter((t, i) => {
      if (fragment && i === 0) return false
      // Accessory colours, contrasting hems and floral motifs are independent
      // of the garment's main swatch, including in imported descriptions.
      if (
        fragment &&
        p.color !== d.color &&
        primaryShade(t, zh) &&
        !/边|花|衬|纹|扣|线|带|里|trim|flower|motif|lin(?:er|ing)|print|stripe|stitch|button|piping|strap/i.test(
          t,
        )
      )
        return false
      if ((p.fabric !== d.fabric || hideFabric) && trimFabric(t, zh) !== t) return false
      if (
        back &&
        /前|胸|V领|翻领|驳领|口袋|领口|front|collar|lapel|buckle|pocket|placket|neckline/i.test(t)
      )
        return false
      if (outOfShot(frame, t)) return false
      return !Object.entries(conflict).some(([k, re]) =>
        k === 'neck' ? conflictsWithNeck(t, p, d) : p[k as OptionKey | 'opacity'] && re.test(t),
      )
    })
  const adornment = !primary.includes(slot) && slot !== 'socks' && slot !== 'shoes'
  const parts = (
    ['style', 'fit', 'neck', 'sleeve', 'length', 'hem', 'pattern', 'wear', 'sheen'] as OptionKey[]
  )
    .filter((k) => {
      if (near && ['length', 'hem', 'wear'].includes(k)) return false
      if ((k === 'length' || k === 'hem') && frame !== 1 && outOfShot(frame, pieceLabel(p, k, lang)))
        return false
      if (back && (k === 'neck' || k === 'wear')) return false
      return true
    })
    .map((k) => pieceLabel(p, k, lang))
  const material =
    surface && !(zh ? name.includes(surface) : name.toLowerCase().includes(surface.toLowerCase()))
      ? surface
      : ''
  const tone = zh
    ? name.startsWith(base)
      ? ''
      : base
    : name.toLowerCase().startsWith(base.toLowerCase() + ' ')
      ? ''
      : base
  const description = zh
    ? tone + name + (material ? '，' + material + '质感' : '')
    : [tone, name, material && 'in ' + material].filter(Boolean).join(' ')
  const texture = zh ? m.zhDetail : m.enDetail
  const weave =
    hideFabric ||
    concise ||
    tag ||
    adornment ||
    described.has(p.fabric) ||
    p.sheen ||
    p.pattern ||
    (p.opacity === 100 && conflict.opacity.test(texture))
      ? ''
      : texture
  if (weave) described.add(p.fabric)
  const accent = detail.filter((t) =>
    /(?:白|蓝|红|黑|金|银|象牙).{0,4}(?:细边|滚条|滚边|花枝|内搭|花纹)|\b(?:white|ivory|black|gold|silver|red|blue) (?:piping|cord|trim|lining|flower|print)/i.test(
      t,
    ),
  )
  // Bind the contrasting piping to its garment. It should never get a
  // separate model weight or displace the second garment in a short prompt.
  const edging =
    tag &&
    accent
      .map(
        (t) =>
          t.match(/\b(?:white|ivory|black|gold|silver|red|blue) (?:piping|cord|trim|lining)\b/i)?.[0],
      )
      .filter(Boolean)
      .join(' and ')
  const note = !zh && p.noteEn ? p.noteEn : (p.note ?? '')
  return join(
    [
      description + (edging ? ' with ' + edging : ''),
      ...parts,
      ...(tag
        ? accent.filter((t) => !/\b(?:piping|cord|trim|lining)\b/i.test(t))
        : concise && !fragment
          ? accent
          : detail),
      weave,
      hideFabric ? '' : opacityCue(p, slot, lang),
      note,
    ],
    lang,
  )
}
/** A covered item stays in the wardrobe and returns when the outer layer changes. */
export function coveredByPants(c: Closet, slot: ClosetSlot) {
  const piece = c.pieces[slot]
  if (!piece || (slot !== 'socks' && !(slot === 'belt' && /吊袜带/.test(designFor(piece).name))))
    return false
  const key = c.order.filter((k) => (k === 'bottom' || k === 'dress') && c.pieces[k]).at(-1)
  const lower = key && c.pieces[key]
  if (!lower || shapeOf(lower, false) !== 'pants') return false
  const length = cutLength(lower, designFor(lower))
  return !length || length === 'ankle' || length === 'floor'
}
function cue(
  c: Closet,
  lang: Language,
  frame: number,
  back: boolean,
  slots: ClosetSlot[],
  bare = false,
  concise = false,
) {
  const layers = c.order.filter(
    (s) => slots.includes(s) && c.pieces[s] && inFrame(s, c.pieces[s]!, frame) && !coveredByPants(c, s),
  )
  if (lang === 'sd' || concise)
    layers.sort((a, b) => Number(primary.includes(b)) - Number(primary.includes(a)))
  const described = new Set<string>()
  return layers
    .map((s, i) => {
      const p = c.pieces[s]!
      const otherTop = upperSlots.includes(s) && layers.slice(0, i).some((t) => upperSlots.includes(t))
      const overlay = otherTop || (s === 'bottom' && layers.slice(0, i).includes('dress'))
      const prefix =
        lang === 'sd'
          ? ''
          : overlay
            ? lang === 'zh'
              ? '外搭'
              : 'layered over it, '
            : s === 'bottom'
              ? lang === 'zh'
                ? '下搭'
                : 'paired with '
              : s === 'accessory'
                ? lang === 'zh'
                  ? '颈间佩戴'
                  : 'at the neck, '
                : ''
      return prefix + pieceText(p, lang, frame, back, bare && primary.includes(s), described, concise)
    })
    .join(lang === 'zh' ? '。' : ', ')
}
export function closetText(r: Recipe, lang: Language = 'zh', concise = false): string | undefined {
  const c = r.closet
  if (!c) return
  const p = r.parts,
    view = r.custom.pose?.view
  const back = view === 'back' || (view !== 'front' && p.torso === 5)
  const active = fabricRule(p).active
  const description = cue(c, lang, p.frame, back, [...closetSlots], active, concise)
  const coveredOuter = c.pieces.outer && c.pieces.outer.wear === 'closed'
  const support =
    !(c.pieces.top || c.pieces.dress || coveredOuter) ||
    (!c.pieces.bottom && !c.pieces.dress && p.frame !== 3)
  const fill = support
    ? lang === 'zh'
      ? '未指定的衣物用简洁不透色基础款补齐'
      : 'simple opaque basics complete any unspecified garments'
    : ''
  return join([description, ...(active ? material(r.parts, lang, back) : []), fill], lang, '。')
}
function shapeOf(piece: Piece | undefined, outer: boolean): Custom['shape'] {
  if (!piece) return outer ? 'coat' : 'pants'
  const { form, slot } = designFor(piece)
  if (['shorts', 'romper', 'bermuda', 'bike', 'skort', 'swim', 'teddy', 'brief'].includes(form))
    return 'short'
  if (['wide', 'straight', 'flare', 'carrot', 'cargo', 'slim', 'jumpsuit'].includes(form))
    return outer ? 'coat' : 'pants'
  return slot === 'bottom' || slot === 'dress' ? 'dress' : 'pants'
}
function sleeveOf(p?: Piece): Custom['sleeve'] {
  if (!p) return 'short'
  const s = cutSleeve(p, designFor(p))
  return s === 'bare' ? 'bare' : ['short', 'puff'].includes(s) ? 'short' : 'long'
}
function neckOf(p?: Piece): Custom['neck'] {
  if (!p) return 'crew'
  const n = cutNeck(p, designFor(p)) ?? 'round'
  if (n === 'high') return 'stand'
  if (n === 'halter') return 'halter'
  if (['deep', 'v'].includes(n)) return 'wrap'
  return ['off', 'boat', 'square'].includes(n) ? 'wide' : 'crew'
}
function linkId(p: Piece | undefined) {
  if (!p) return 0
  const d = designFor(p)
  const id = Number(d.form)
  return Number.isInteger(id) && id > 0 && id <= (d.slot === 'shoes' ? 12 : 11)
    ? id
    : d.slot === 'shoes'
      ? 1
      : 9
}
export function closetCard(c: Closet): Custom {
  const byLayer = (slots: ClosetSlot[]) =>
    c.order.filter((k) => slots.includes(k) && c.pieces[k]).map((k) => c.pieces[k]!)
  const upper = byLayer(upperSlots).at(-1),
    lower = byLayer(['bottom', 'dress']).at(-1)
  const name =
    byLayer(primary)
      .map((p) => designFor(p).name)
      .join(' · ')
      .slice(0, 36) || '自选单品'
  const zh = cue(c, 'zh', 1, false, primary).slice(0, 600) || '简洁素色基础款'
  const en = cue(c, 'en', 1, false, primary).slice(0, 900) || 'simple plain basics'
  const upperZh = cue(c, 'zh', 3, false, upperSlots).slice(0, 600) || '素色上衣'
  const upperEn = cue(c, 'en', 3, false, upperSlots).slice(0, 900) || 'a plain top'
  return {
    code: 'fc-mix',
    name,
    zh,
    en,
    upperZh,
    upperEn,
    cutZh: zh,
    cutEn: en,
    upperCutZh: upperZh,
    upperCutEn: upperEn,
    backZh: cue(c, 'zh', 1, true, primary).slice(0, 600),
    backEn: cue(c, 'en', 1, true, primary).slice(0, 900),
    keywords: cue(c, 'sd', 1, false, primary).slice(0, 600),
    swatch: upper?.color ?? '#ebe3d8',
    lower:
      (lower?.source?.color === lower?.color ? lower?.source?.lower : undefined) ??
      lower?.color ??
      '#585967',
    shape: shapeOf(lower, !!c.pieces.outer),
    neck: neckOf(upper),
    sleeve: sleeveOf(upper),
  }
}
/** Rehydrate deterministic rendering fields without invalidating an intentional
 * manual prompt in an imported recipe. Interactive edits use changeCloset. */
export function applyCloset(r: Recipe, input: Closet): Recipe {
  const n = structuredClone(r)
  const c = readCloset(input)
  n.closet = c
  n.custom.outfit = closetCard(c)
  n.parts.shoes = linkId(c.pieces.shoes)
  n.parts.hosiery = linkId(c.pieces.socks)
  return n
}
export function changeCloset(r: Recipe, c: Closet): Recipe {
  const n = applyCloset(r, c)
  delete n.edit
  return n
}
export function reconcileCloset(previous: Recipe, next: Recipe): Recipe {
  if (!previous.closet || !next.closet) return next
  if (next.custom.outfit?.code !== 'fc-mix' || previous.parts.outfit !== next.parts.outfit) {
    const n = structuredClone(next)
    delete n.closet
    return n
  }
  if (previous.parts.shoes === next.parts.shoes && previous.parts.hosiery === next.parts.hosiery)
    return next
  const c = structuredClone(next.closet)
  if (previous.parts.shoes !== next.parts.shoes && linkId(c.pieces.shoes) !== next.parts.shoes)
    changeFoot(c, 'shoes', next.parts.shoes)
  if (previous.parts.hosiery !== next.parts.hosiery && linkId(c.pieces.socks) !== next.parts.hosiery)
    changeFoot(c, 'socks', next.parts.hosiery)
  return changeCloset(next, c)
}
