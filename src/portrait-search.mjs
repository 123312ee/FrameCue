import picks from '../tools/portraits/picks.json' with { type: 'json' }
import annotations from '../tools/portraits/review.json' with { type: 'json' }
import collections from './portrait-collections.json' with { type: 'json' }
import catalog from '../tools/portraits/packs.json' with { type: 'json' }
import lineup from './portrait-lineup.json' with { type: 'json' }

// The original review sheets numbered the first 834 public photos and
// then the local supplement. Pack names and user folder order are unrelated.
const published = catalog.flatMap((pack) => pack.ids)
const numbered = [...published.slice(0, 834), ...lineup.local]
const numbers = new Map(numbered.map((id, i) => [id, i + 1]))
export const shotNumber = (id) => numbers.get(id)
export function numberedId(term) {
  if (!/^#\d{1,6}$/.test(term)) return
  return numbered[Number(term.slice(1)) - 1]
}
const sequence = new Map()
for (const scope of ['focus', 'reserve', 'archive', 'unknown']) {
  for (const [id, label, reason, words = '', hair = '', light = ''] of lineup[scope]) {
    sequence.set(id, { scope, label, reason, words, hair, light, rank: sequence.size })
  }
}
export const pickEdit = (id) => sequence.get(id)
const ranges = new Map([
  ['精选', 'focus'],
  ['更多参考', 'reserve'],
  ['已移出', 'archive'],
  ['旧版精选', 'all'],
])

// This directory describes photo shoots, never the subject's ethnicity, occupation
// or nationality. Require the reviewed photo ID as well as the exact series.
const sections = new Map(picks)
const categories = new Set(sections.values())
const checks = new Map(Object.entries(annotations))
export function pickReview(id) {
  const row = checks.get(id)
  return row ? { pending: row[0] !== 'info', note: row[1], priority: row[0] === 'layer' } : undefined
}
// Editorial categories are presentation metadata only. Do not infer a
// location, an age rating, or a person's background from an image.
export function pickCategory(r, id = r.asset_id) {
  if (r.sha256 && 'FC' + r.sha256.slice(0, 16).toUpperCase() !== id) return ''
  return sections.get(id) ?? (shoot(r, id)?.series_id === 'TW20240630PCE' ? '居家与度假' : '')
}
const shoots = new Map(collections.flatMap((s) => s.ids.map((id) => [id, s])))
const areas = new Set(['中国', '中国台湾', '台湾', '中国香港', '香港', '日本', '韩国', '越南'])
function shoot(row, id) {
  const s = shoots.get(id)
  if (!s || s.series_id !== row.series_id) return
  if (row.sha256 && 'FC' + row.sha256.slice(0, 16).toUpperCase() !== id) return
  return s
}
function rating(s) {
  const mark = s?.rating
  if (!mark || !/^https:\/\//.test(mark.source)) return ''
  return ['R18', '18+', '19+'].includes(mark.label) ? mark.label : ''
}
export function shootLocation(row, id = row.asset_id) {
  const s = shoot(row, id)
  return s ? { area: s.area, source: s.source } : undefined
}
export function shootLabel(row, id = row.asset_id) {
  const s = shoot(row, id)
  return s ? [s.area + '拍摄', rating(s) || '未见成人分级'].join(' · ') : ''
}

// Authors use many descriptions of the same camera setup. Never infer the
// camera from a body part, an occlusion or the comparison with a previous frame.
const directions = ['正面', '斜前方', '侧面', '斜后方', '背面']
const heights = ['平视', '仰拍', '俯拍']
export const distances = ['全身', '七分身', '半身', '近景', '特写', '中景']
export const viewGroups = [...directions, ...heights]
const cameraTerms = new Set([...viewGroups, ...distances])
const cameraAliases = new Map([
  ['斜前', '斜前方'],
  ['侧前方', '斜前方'],
  ['斜后', '斜后方'],
  ['侧后方', '斜后方'],
  ['仰视', '仰拍'],
  ['俯视', '俯拍'],
  ['正侧面', '侧面'],
])

export function portraitCamera(row) {
  const { view = '', framing = '' } = row
  const angle = /[左右斜侧](?:斜|侧)?后|后侧|后方.*偏[左右]|背斜/.test(view)
    ? '斜后方'
    : /正后|后方|背[向面对]|背拍/.test(view)
      ? '背面'
      : /[左右斜侧](?:斜|侧)?前|前侧|前斜|侧.{0,4}偏前|斜侧/.test(view)
        ? '斜前方'
        : /正面|正前|前方|正对|迎面|前面/.test(view)
          ? '正面'
          : /侧|横向/.test(view)
            ? '侧面'
            : ''
  const elevation = /俯|高机位|高角度|[略稍偏较]高|高于|上方|从上往下/.test(view)
    ? '俯拍'
    : /仰|低机位|低角度|[略稍偏较]低|低于|下方|从下往上/.test(view)
      ? '仰拍'
      : /平视|水平|眼[睛部]?[高平]|接近视线|等高|齐平|平拍|视线高度/.test(view)
        ? '平视'
        : ''
  const distance = /特写|大头照/.test(framing)
    ? '特写'
    : /七分|三分之二|四分之三|大腿|上腿|膝|小腿|双腿[上中]段|短裤|踝|脚[未在]|脚出框|鞋尖出框/.test(
          framing,
        ) && !/^全身[，,（(]/.test(framing)
      ? '七分身'
      : /全身|全景|全长|头[顶部]?[至到][足脚鞋]/.test(framing)
        ? '全身'
        : /半身|腰|髋|腹|胯|臀|上身|裤袋/.test(framing)
          ? '半身'
          : /近景|胸|脸部|面部|肩|颈|头像/.test(framing)
            ? '近景'
            : /中景|裙身|裙摆|衣摆/.test(framing)
              ? '中景'
              : ''
  return { angle, elevation, distance }
}

const token = (s) => s.normalize('NFKC').toLowerCase()
export function splitTerms(query) {
  return (
    token(query)
      .replace(/[<>「」『』《》〈〉【】()[\]“”"'·]/g, ' ')
      .replace(/(动作|穿搭|服装|场景)\s*[:=]\s*/g, '$1=')
      .replace(/(中国台湾|中国香港|香港|台湾|中国|韩国|日本|越南)拍摄/g, '$1 ')
      // Preserve the rating before treating plus signs as AND separators.
      .replace(/(?<![a-z0-9_#])(?:r[- ]?)?(18|19)(?:\s*\+|禁)/g, ' r$1 ')
      .replace(/(?<![a-z0-9_])r[- ]?(18|19)(?![a-z0-9_])/g, ' r$1 ')
      .split(/[\s+,、]+/)
      .filter(Boolean)
  )
}
export function ratingHint(query) {
  return splitTerms(query).some((term) => term === 'r18' || term === 'r19')
    ? '仅匹配有来源分级证据的作品。模特成年或穿着泳装不代表作品有成人分级。'
    : ''
}

// A bit describes a measured, continuous shoulder–elbow–wrist or
// hip–knee–ankle chain in anatomical COCO order. Unknown is not zero.
export const limbNames = ['右臂', '左臂', '右腿', '左腿']
const needs = new Map([
  ['四肢齐全', 15],
  ['双臂可用', 3],
  ['双腿可用', 12],
  ...limbNames.map((name, i) => [name + '可用', 1 << i]),
])
export const fitFilters = [
  '有控制图',
  '仅二维',
  '腕点复核',
  '无连线',
  '可导入',
  ...needs.keys(),
  '仅供参考',
]
export function fits(mask, term, guide) {
  const usable = guide === 'pose' || guide === 'wrist'
  if (term === '有控制图') return usable
  if (term === '仅二维') return usable && mask === 0
  if (term === '腕点复核') return guide === 'wrist' || guide === 'isolated'
  if (term === '无连线') return guide === 'none' || guide === 'isolated'
  if (!Number.isInteger(mask) || mask < 0 || mask > 15) return false
  if (term === '可导入') return mask !== 0
  if (term === '仅供参考') return mask === 0
  const need = needs.get(term)
  return need !== undefined && (mask & need) === need
}
export function limbLabel(mask, guide) {
  if (mask === 0)
    return fits(mask, '仅二维', guide) ? '仅二维' : fits(mask, '无连线', guide) ? '无连线' : '仅供参考'
  if (!fits(mask, '可导入')) return ''
  if (mask === 15) return '四肢齐全'
  const names = limbNames.filter((_, i) => mask & (1 << i))
  return names.join('、').replace('右臂、左臂', '双臂').replace('右腿、左腿', '双腿') + '可用'
}
// A purpose narrows the existing search. It neither grants publication
// rights nor asserts that individual fingers or covered knees are visible.
const purposes = new Map([
  ['看神态', '按表情与视线描述查找，清晰度请看原片。'],
  ['可调全身', '四肢关节链完整，长边至少 2000 像素，无腕点复核提示。遮挡与支点仍需核对。'],
  ['手和道具', '按手部接触描述查找，握法与遮挡请看原片。'],
])
export const purposeFilters = [...purposes.keys()]
export const purposeHint = (terms) =>
  purposeFilters
    .filter((t) => terms.includes(t))
    .map((t) => purposes.get(t))
    .join('')

// Use the action and its own notes. A handbag listed under clothing or a
// flower on a table in the background is no evidence of a hand contact.
const uncertain =
  /不见|未见|不清|不明|挡住|遮住|遮挡|遮蔽|画外|出框|裁掉|无法|没法|不确定|是否|没有|未能|未入|看不到|不可见|并未/
const expression =
  /(?:微|浅|含|轻|大|露齿|开怀|抿嘴|咧嘴|带|在|弯|一|露出)笑|笑(?:容|意|着|脸|开|眼|时)|眨眼|闭眼|挑眉|皱眉|抿唇|(?:双眼|眼睛|目光|视线|眼神|眼睑|眼皮|嘴角|唇角|眉头).{0,6}(?:看|望|视|落|抬|垂|扬|弯|笑|闭|睁|眯|转|朝向|对准|上挑|上提|上翘|向上)/
const hiddenEyes =
  /(?:眼睛|双眼|眉眼|视线|脸部|面部)(?:被.{0,6}(?:遮|挡)|看不清|不可见|看不到|出框|在画外)|(?:遮住|挡住|遮挡)(?:了)?(?:眼睛|双眼|眉眼|视线|面部|脸部)/
const handAction =
  /(?:手|掌|指|腕|臂)(?!提包|柄|袋).{0,9}?(?:持|握|抓|拿|捧|提|托|勾|拎|拉|扣|扶|捏|夹|按|推|抱|压|拨|拢|触|搭|撑|举|翻|理|伸进|插入|拈|圈住|环在|贴到|横收)/
const contactItem =
  /麦克风|话筒|麦|相机|手机|镜头盖|包|提手|奖牌|奖杯|球|杆|扇|伞|杯|水瓶|酒瓶|餐具|刀叉|筷|碗|盘|花束|花枝|花朵|花茎|花瓣|花梗|玫瑰|枫叶|树叶|叶片|书|页|纸|卡片|笔|乐器|吉他|琴|舞带|栏杆|扶手|椅|桌|台面|沙发|坐垫|枕|石沿|帘|门把|帽|眼镜|围巾|项链|耳环|裙|衣摆|衣角|衣领|袖口|领口|前襟|腰带|裤袋|口袋|鞋带|鞋跟|肩带|发簪|发带|发饰|道具/
function matchesPurpose(r, term, mask, guide, angle) {
  if (term === '可调全身') {
    return (
      fits(mask, '四肢齐全', guide) &&
      guide === 'pose' &&
      [r.width, r.height].every((d) => Number.isInteger(d) && d > 0) &&
      Math.max(r.width, r.height) >= 2000
    )
  }
  const notes = Array.isArray(r.details) ? r.details.join(' ') : r.terms
  const clauses = [r.action, notes]
    .join(' ')
    .split(/[\s，。；、,;]+/)
    .filter((s) => s && !uncertain.test(s))
  if (term === '看神态')
    return (
      angle !== '背面' &&
      !hiddenEyes.test([r.action, notes, r.occlusion].join(' ')) &&
      clauses.some((s) => expression.test(s))
    )
  return clauses.some((s) => {
    const action = handAction.exec(s)
    if (!action || /背景|身旁|前景|旁边|并非|悬在|举到.{0,6}前$/.test(s)) return false
    const end = action.index + action[0].length
    return (
      contactItem.test(s.slice(end, end + 8)) ||
      (/[把将]/.test(action[0]) && contactItem.test(action[0]))
    )
  })
}
export function matchesPhoto(r, terms, raw, id = r.asset_id, mask, guide) {
  const verified = !r.sha256 || 'FC' + r.sha256.slice(0, 16).toUpperCase() === id
  const edit = verified && pickEdit(id)
  const text = token(edit ? [raw, edit.label, edit.words, edit.hair, edit.light].join(' ') : raw)
  const s = shoot(r, id)
  const { angle, elevation, distance } = portraitCamera(r)
  return terms.every((q) => {
    if (q.startsWith('#') && /^#\d+$/.test(q)) return !!id && verified && numberedId(q) === id
    // Scoped search is deliberately limited to the selected field. A
    // garment name, occlusion note or previous-frame comparison is not an action.
    const scoped = /^(动作|穿搭|服装|场景)=(.*)$/.exec(q)
    if (scoped) {
      const [, field, word] = scoped
      if (!word || /^r1[89]$/.test(word) || areas.has(word)) return false
      const value = field === '动作' ? r.action : field === '场景' ? r.scene : r.clothing
      return typeof value === 'string' && token(value).includes(word)
    }
    if (ranges.has(q) || q === '待复核' || categories.has(q)) {
      const group = pickCategory(r, id)
      if (q === '待复核') return !!group && !!pickReview(id)?.pending
      const range = ranges.get(q)
      if (range) return !!group && !pickReview(id)?.pending && (range === 'all' || edit?.scope === range)
      return q === group
    }
    if (q === '无提示' || q === '有提示' || q === '优先复核') {
      if (!pickCategory(r, id)) return false
      const review = pickReview(id)
      if (q === '优先复核') return !!review?.priority
      return q === '无提示' ? !review : !!review && !review.pending
    }
    if (q === '长边≥2000' || q === '长边不足2000') {
      if (!(Number.isInteger(r.width) && r.width > 0 && Number.isInteger(r.height) && r.height > 0))
        return false
      return (q === '长边≥2000') === Math.max(r.width, r.height) >= 2000
    }
    if (purposeFilters.includes(q)) return matchesPurpose(r, q, mask, guide, angle)
    if (fitFilters.includes(q)) return fits(mask, q, guide)
    if (q === '已核地点') return !!s
    if (q === '地点未核') return !s
    if (q === 'r18') return !!rating(s)
    if (q === 'r19') return rating(s) === '19+'
    if (q === '未分级' || q === '未见成人分级') return !!s && !rating(s)
    if (areas.has(q)) return !!s && (q === s.area || s.keywords.includes(q))
    if (s && (q === s.area || s.keywords.includes(q))) return true
    const term = cameraAliases.get(q) ?? q
    if (cameraTerms.has(term)) return term === angle || term === elevation || term === distance
    return text.includes(q)
  })
}

// Keep only the public fields needed to identify the right download. Never embed a
// local path, an image, a private library entry or the contents of a user's folder.
export function packCard(r) {
  const { series_id, action, clothing, scene, view, framing } = r
  const terms = [
    ...new Set([r.theme_zh, r.title, ...r.tags, r.source.author, r.occlusion, ...r.details]),
  ]
    .filter((x) => x && ![action, scene, clothing, view, framing].includes(x))
    .join(' ')
  return { series_id, action, clothing, scene, view, framing, terms, width: r.width, height: r.height }
}
export function archiveUrl(pack) {
  if (!/^portrait-pack-\d{3,}$/.test(pack.tag)) throw Error('素材包编号无效')
  return 'https://codeload.github.com/123312ee/FrameCue/zip/refs/tags/' + pack.tag
}
export function findPacks(catalog, query = '') {
  const terms = splitTerms(query)
  const result = []
  for (const pack of catalog) {
    const code = pack.tag.slice('portrait-pack-'.length)
    if (terms.some((q) => /^(?:portrait-pack-)?\d{3}$/.test(q) && q !== code && q !== pack.tag)) continue
    const filters = terms.filter((q) => q !== code && q !== pack.tag)
    const matches = []
    for (const [i, r] of pack.cards.entries()) {
      const id = pack.ids[i]
      if (
        !filters.length ||
        matchesPhoto(
          r,
          filters,
          [id, r.series_id, r.action, r.clothing, r.scene, r.view, r.framing, r.terms].join(' '),
          id,
          pack.limbs?.[i],
          pack.guides?.[i],
        )
      )
        matches.push(i)
    }
    if (matches.length) result.push({ pack, code, matches })
  }
  return result
}
