import { favoriteKey } from './library.ts'
import type { Entry, Pack } from './packs.ts'
import type { Card } from './stylist-fit.ts'
import { cardId, signals, type Preferences } from './stylist-profile.ts'

// Only these named details may contribute. The coarse drawing enums alone
// cannot distinguish an overlapping neckline from a V or a suit lapel.
const rules = {
  neck: [
    [/交叠[深浅]?[V形]*领|交叉V领|交领/i, '交叠领'],
    [/挂脖|系颈/, '挂脖领'],
    [/方领/, '方领'],
    [/翻领/, '翻领'],
    [/立领/, '立领'],
    [/圆弧?领/, '圆领'],
    [/V[字形]?领/i, 'V 领'],
    [/船领/, '船领'],
    [/驳领/, '驳领'],
    [/心形领/, '心形领'],
  ],
  sleeve: [
    [/喇叭袖/, '喇叭袖'],
    [/泡泡袖/, '泡泡袖'],
    [/宽袖|大袖/, '宽袖'],
    [/长袖/, '长袖'],
    [/短袖/, '短袖'],
    [/无袖/, '无袖'],
  ],
  cut: [
    [/鱼尾/, '鱼尾剪裁'],
    [/百褶/, '百褶设计'],
    [/单肩|斜肩/, '单肩设计'],
    [/一字肩/, '一字肩'],
    [/吊带|细肩带/, '吊带设计'],
    [/阔腿/, '阔腿裤'],
    [/连体裤/, '连体裤'],
    [/短裙/, '短裙'],
    [/短裤|热裤/, '短裤'],
    [/连衣裙/, '连衣裙'],
    [/长裙/, '长裙'],
    [/收腰/, '收腰剪裁'],
  ],
  gesture: [
    [/比心|爱心|指尖心|心形/, '比心'],
    [/比耶|胜利手势|食指和中指.{0,8}V 字/, '比耶'],
    [/托腮|托下巴|托脸|托住下巴|托住脸颊/, '托腮'],
    [/合掌|掌心相合/, '合掌'],
    [/插袋|插入?衣袋|插在衣袋|插进口袋|滑进两侧衣袋|留在口袋/, '插袋'],
    [/叉腰|扶腰|按在腰侧/, '扶腰'],
    [/拢发|理发|梳开|别住一缕发/, '整理头发'],
    [/招手|挥手/, '挥手'],
    [/抱臂|抱住双臂|双臂交叠/, '抱臂'],
    [/背手|双手收在背后/, '背手'],
    [/展臂|双臂向两侧展开/, '展臂'],
  ],
  stance: [
    [/仰卧/, '仰卧'],
    [/俯卧/, '俯卧'],
    [/侧卧/, '侧卧'],
    [/跪/, '跪姿'],
    [/下蹲|蹲姿|蹲下|低蹲|侧蹲/, '蹲姿'],
    [/交叉步|交叉两腿站立/, '交叉步'],
    [/坐姿|侧坐|坐下|坐地|坐在|折坐|长坐|坐上|正坐|盘坐/, '坐姿'],
    [/回眸|回头|回望|向后看/, '回望'],
    [/迈步|跨步|走过/, '迈步'],
    [/伸展|舒展|拉伸/, '伸展'],
    [/前倾|向前俯身/, '前倾'],
    [/歪头|头微微偏向/, '歪头'],
  ],
} satisfies Record<string, [RegExp, string][]>
type Axis = keyof typeof rules | 'color' | 'prop'
const weights: Record<Axis, number> = {
  neck: 0.44,
  cut: 0.36,
  sleeve: 0.22,
  color: 0.22,
  gesture: 0.49,
  stance: 0.35,
  prop: 0.3,
}
const names = new Map([
  [1, '手持杯子'],
  [2, '撑伞'],
  [3, '持球拍'],
  [4, '持花束'],
  [5, '拿书'],
  [6, '用手机'],
  [7, '提包'],
  [8, '拿相机'],
  [13, '拿扇子'],
])

// Use only the garment swatch. Ignore ambiguous near-neutrals and boundaries.
function palette(s?: string) {
  if (!s || !/^#[0-9a-f]{6}$/i.test(s)) return
  const n = parseInt(s.slice(1), 16)
  const r = n >> 16,
    g = (n >> 8) & 255,
    b = n & 255
  const hi = Math.max(r, g, b),
    lo = Math.min(r, g, b),
    d = hi - lo
  if (d < 16) return hi < 56 ? '黑色系' : lo > 218 ? '白色系' : '灰色系'
  if (d < 31) return
  const hue = ((hi === r ? (g - b) / d : hi === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 + 360) % 360
  if (hue >= 350 || hue < 10) return hi + lo > 332 ? '粉色系' : '红色系'
  if (hue >= 15 && hue < 40) return hi < 188 ? '棕色系' : '橙色系'
  if (hue >= 42 && hue < 64) return '黄色系'
  if (hue >= 74 && hue < 159) return '绿色系'
  if (hue >= 163 && hue < 190) return '青色系'
  if (hue >= 196 && hue < 249) return '蓝色系'
  if (hue >= 257 && hue < 308) return '紫色系'
  if (hue >= 324 && hue < 346 && hi + lo > 290) return '粉色系'
  return undefined
}

type Detail = { axis: Axis; label: string }
function details(item: Entry) {
  const out: Detail[] = []
  const { data, context } = item
  const add = (axis: Axis, label?: string) => {
    if (label) out.push({ axis, label })
  }
  const extract = (axis: keyof typeof rules, text: string) =>
    add(axis, rules[axis].find(([re]) => re.test(text))?.[1])
  if (item.kind === 'outfit') {
    const top = [data.name, data.upperCutZh, data.zh, ...(context ?? [])].join(' ')
    extract('neck', top)
    extract('sleeve', top)
    extract('cut', top)
    add('color', palette(data.swatch))
  } else if (item.kind === 'pose') {
    const pose = data.name + ' ' + data.zh
    extract('gesture', pose)
    extract('stance', pose + ' ' + (context ?? []).join(' '))
    add('prop', names.get(item.posture?.prop ?? 0))
  }
  return out
}

type Evidence = Detail & {
  value: number
  total: number
  source: Entry
  strongest: number
  favorite: boolean
}
function impact(e: Evidence) {
  // Opposing ratings cancel. Similarity cannot outweigh a direct vote.
  return weights[e.axis] * Math.max(-1.6, Math.min(1.6, e.value / Math.sqrt(Math.max(1, e.total))))
}

// This map is rebuilt from explicit votes and current favorites. It is never
// serialized, and contains no identity, body, image, or free-form draft data.
export function affinity() {
  const evidence = new Map<string, Evidence>()
  const direct = new Set<Entry>()
  function record(item: Entry, votes: number, favorite: boolean) {
    if (item.kind !== 'pose' && item.kind !== 'outfit') return
    direct.add(item)
    const value = Math.max(
      -1.5,
      Math.min(1.5, (favorite ? 1 : 0) + Math.sign(votes) * Math.sqrt(Math.abs(votes)) * 0.8),
    )
    if (!value) return
    for (const detail of details(item)) {
      const { label } = detail
      const e = evidence.get(label) ?? {
        ...detail,
        value: 0,
        total: 0,
        source: item,
        strongest: 0,
        favorite,
      }
      e.value += value
      e.total += Math.abs(value)
      if (value > e.strongest) {
        e.strongest = value
        e.source = item
        e.favorite = favorite
      }
      evidence.set(label, e)
    }
  }

  function adjust(card: Card) {
    if (!evidence.size || !card.item || direct.has(card.item)) return
    let delta = 0,
      best = 0
    let explain: Evidence | undefined
    for (const detail of details(card.item)) {
      const e = evidence.get(detail.label)
      if (!e) continue
      const change = impact(e)
      delta += change
      if (change > best) {
        best = change
        explain = e
      }
    }
    card.score += Math.max(-1.1, Math.min(1.1, delta))
    if (!explain || delta < 0.1 || best < 0.1) return
    const name = explain.source.data.name
    const title = name.length > 8 ? name.slice(0, 7) + '…' : name
    const verb =
      card.item.kind === 'pose' && !explain.label.endsWith('姿')
        ? '一样'
        : explain.axis === 'color'
          ? '同属'
          : '同为'
    card.similar =
      '和' + (explain.favorite ? '收藏' : '喜欢') + '的「' + title + '」' + verb + explain.label
  }

  function hints() {
    const sorted = [...evidence.values()].sort((a, b) => Math.abs(impact(b)) - Math.abs(impact(a)))
    const axes = new Set<Axis>(),
      used = new Set<Entry>()
    const out: string[] = []
    for (const e of sorted) {
      if (Math.abs(impact(e)) < 0.1 || axes.has(e.axis) || used.has(e.source)) continue
      const intro = e.value < 0 ? '少推荐的搭配含' : e.favorite ? '收藏里有' : '喜欢的搭配含'
      out.push(intro + e.label + (e.axis === 'gesture' ? '动作' : ''))
      axes.add(e.axis)
      used.add(e.source)
      if (out.length === 3) break
    }
    return out
  }
  return { record, adjust, hints }
}

export function preferenceHints(
  pack: Pack,
  preferences: Preferences = [],
  favorites?: ReadonlySet<string>,
): string[] {
  if (!preferences.length && !favorites?.size) return []
  const { score } = signals(preferences)
  const model = affinity()
  for (const item of pack.entries) {
    if ((item.kind !== 'outfit' && item.kind !== 'pose') || item.data.manualOnly) continue
    const votes = score.get(cardId(item)) ?? 0
    const favorite = !!favorites?.has(favoriteKey(item))
    if (votes || favorite) model.record(item, votes, favorite)
  }
  return model.hints()
}

// First ids of multi-color Shisei costume forms, from the source manifest's
// shared "form" field. Each family has two consecutive variants except C389.
// Imported packs may reuse these codes for entirely different garments.
const families = new Map<string, number>()
for (const start of [
  3, 12, 18, 20, 22, 30, 32, 34, 42, 44, 48, 50, 52, 61, 63, 69, 73, 79, 81, 85, 89, 91, 96, 100, 111,
  199, 207, 212, 223, 225, 228, 235, 239, 241, 243, 247, 255, 257, 259, 261, 263, 267, 269, 271, 275,
  277, 281, 317, 319, 323, 329, 331, 335, 337, 339, 341, 347, 355, 359, 364, 368, 373, 375, 379, 381,
  383, 386, 389, 392, 397,
]) {
  for (let offset = 0; offset < (start === 389 ? 3 : 2); offset++)
    families.set('WC' + String(start + offset).padStart(3, '0'), start)
}
export function colorways(item: Entry) {
  return item.source === 'studio' ? families.get(item.data.code) : undefined
}
