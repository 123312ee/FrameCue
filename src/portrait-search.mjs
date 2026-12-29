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
  return token(query)
    .split(/[\s+,、]+/)
    .filter(Boolean)
}
export function matchesPhoto(r, terms, raw) {
  const text = token(raw)
  const { angle, elevation, distance } = portraitCamera(r)
  return terms.every((q) => {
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
  return { series_id, action, clothing, scene, view, framing, terms }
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
        )
      )
        matches.push(i)
    }
    if (matches.length) result.push({ pack, code, matches })
  }
  return result
}
