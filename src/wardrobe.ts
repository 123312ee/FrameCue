import manifest from '../art/studio.json' with { type: 'json' }
import { fields, type Part, type Parts } from './catalog.ts'
import { keywords } from './tags.ts'
import type { Language, Recipe } from './engine.ts'

// All IDs are additive. The older six photographs still represent the original cuts.
export const details = ['fabric', 'cover', 'panel', 'hosiery', 'shoes'] as const
export type Detail = (typeof details)[number]
export const isDetail = (k: Part): k is Detail => (details as readonly string[]).includes(k)
export const cropRank = [1, 4, 3, 0, 2] as const
export const wider = (frame: number, target: number) =>
  cropRank[target] > cropRank[frame] ? target : frame
// Crop, silhouette and rear descriptions contain no fabric choice. The original
// catalog wording remains intact for an unmodified, front-facing outfit.
const originalUpper = [
  ['橘红罗纹开衫，内搭米白棉背心', 'a vermilion ribbed cardigan framing an ivory cotton tank'],
  ['鼠尾草绿亚麻衬衫，翻领沿肩线展开', 'a sage linen shirt with a flat turn-down collar'],
  ['卡其色风衣，领口叠着宽驳领', 'a camel trench with wide lapels'],
  ['白色网球翻领衫，领缘镶藏蓝细边', 'a white tennis polo with navy collar trim'],
  ['浅蓝水洗牛仔夹克，内搭白背心', 'a light washed denim jacket over a white tank'],
  [
    '绛红立领旗袍，斜襟盘扣与肩头金线叶纹',
    'a burgundy qipao with a high collar, diagonal fastenings and gold leaf embroidery',
  ],
]
const upper = [
  ['橘红色短开衫，领口露出米白背心', 'a vermilion cardigan framing an ivory tank neckline'],
  ['鼠尾草绿衬衫，翻领沿肩线自然铺开', 'a sage green shirt with a flat turn-down collar'],
  ['卡其色风衣，宽驳领叠在肩前', 'a camel trench with broad lapels'],
  ['白色网球翻领衫，领缘镶藏蓝细边', 'a white tennis polo with navy collar trim'],
  ['浅蓝色夹克，内搭白背心', 'a light blue jacket over a white tank'],
  [
    '绛红立领旗袍，斜襟盘扣与肩头金色叶纹',
    'a burgundy qipao with a stand collar, diagonal knot buttons and gold leaves on the shoulder',
  ],
]
const silhouette = [
  [
    '橘红短开衫敞穿，棕色纽扣，内搭米白背心，配浅蓝高腰直筒裤与窄腰带',
    'an open cropped vermilion cardigan with brown buttons over an ivory tank, pale blue high-waisted trousers and a narrow belt',
  ],
  [
    '鼠尾草绿翻领衬衫，袖口挽到小臂，衣摆收进奶白百褶裙',
    'a sage collared shirt with rolled sleeves tucked into a cream pleated skirt',
  ],
  [
    '卡其双排扣风衣，宽驳领，腰带在一侧打结，配深色直筒裤',
    'a double-breasted camel trench with broad lapels and a side tie over dark straight trousers',
  ],
  [
    '白色短袖网球翻领衫，藏蓝滚边，配白色百褶裙裤',
    'a white short-sleeve polo with navy trim and a white pleated skort',
  ],
  [
    '浅蓝短夹克，白背心与蓝色直筒长裤',
    'a light blue cropped jacket over a white tank and straight blue trousers',
  ],
  [
    '绛红短袖立领旗袍，斜襟盘扣，金色叶纹从肩头延伸到胸前',
    'a burgundy short-sleeve qipao with a stand collar, diagonal knot buttons and gold leaves trailing down from one shoulder',
  ],
]
const rear = [
  ['橘红色短开衫，浅蓝高腰直筒裤', 'a cropped vermilion cardigan and pale blue high-waisted trousers'],
  ['鼠尾草绿翻领衬衫，衣摆收进奶白百褶裙', 'a sage shirt tucked into a cream pleated skirt'],
  [
    '卡其风衣，腰带绕过后腰，配深色直筒裤',
    'a camel trench belted around the back over dark straight trousers',
  ],
  ['白色短袖翻领衫，藏蓝滚边，白色百褶裙裤', 'a white polo with navy trim and a white pleated skort'],
  ['浅蓝短夹克，蓝色直筒裤', 'a cropped light blue jacket with straight blue trousers'],
  ['绛红立领旗袍，肩头金色叶纹', 'a burgundy qipao with a high collar and gold leaves on the shoulder'],
]
const rearUpper = [
  ['橘红色开衫的后领与肩线', 'the back neckline and shoulders of a vermilion cardigan'],
  ['鼠尾草绿衬衫后领', 'the back collar of a sage shirt'],
  ['卡其风衣后领与肩袢', 'the collar and shoulder tabs of a camel trench from behind'],
  ['白色网球衫后领镶藏蓝细边', 'a white tennis polo with navy trim along the back collar'],
  ['浅蓝夹克的后领与肩缝', 'the back collar and shoulder seams of a pale blue jacket'],
  [
    '绛红旗袍后立领，肩头缀金叶纹',
    'the high back collar of a burgundy qipao with gold leaves at the shoulder',
  ],
]
export function fabricRule(p: Parts) {
  const active = Boolean(p.cover || p.fabric || p.panel)
  const cover = p.cover || (p.panel ? 2 : 1)
  const fabric = p.fabric || (cover === 3 ? 5 : 2)
  const panel = p.panel || (cover === 2 ? 2 : 0)
  return { active, cover, fabric, panel }
}
/** Cloth-only swatch. No portrait pixels or body imagery is used here. */
export function swatch(p: Parts, color: string, key: string) {
  const { active, fabric, cover, panel } = fabricRule(p)
  const tone = /^#[\da-f]{6}$/i.test(color) ? color : '#634452'
  const keyId = 'fc' + key.replace(/[^a-z0-9_-]/gi, '')
  const finish = active ? fabric : 0
  const opacity = [1, 0.73, 0.48, 0.2, 0.27, 0.08][finish]
  const motif = [
    '',
    '<path d="M0 0V16M4 0V16M8 0V16M12 0V16" stroke-width=".55"/>',
    '<path d="M0 0Q7 7 0 16M8 0Q15 7 8 16" stroke-width=".95"/>',
    '<path d="M0 16Q2 8 16 5M10 7Q1 -2 2 5T10 7M4 12Q14 17 13 11T4 12M0 0L16 16" stroke-width="1.2"/>',
    '<path d="M0 4H16M0 12H16M4 0V16M12 0V16" stroke-width=".7"/>',
    '<path d="M0 0L16 16M0 16L16 0M0 8L8 0M8 0L16 8M0 8L8 16M8 16L16 8" stroke-width=".64"/>',
  ][finish]
  const cut =
    'M31 9L42 6Q52 32 62 6L73 9L80 33L71 49Q68 55 76 69L90 106Q52 117 14 106L28 69Q36 55 33 49L24 33Z'
  const zone = [
    '',
    'M0 0H104V20L85 38H67V19H37V39H3Z',
    'M18 40L45 50L37 63L8 78ZM86 40L59 50L67 63L96 78Z',
    'M32 8H72L69 40L52 53L35 40Z',
    'M2 85H102V118H2Z',
    'M26 12L39 14L44 55L33 109H4V8ZM78 12L65 14L60 55L71 109H100V8Z',
  ][panel]
  const shape = cover === 3 ? 'M26 27Q52 20 78 27L73 40Q52 45 31 40ZM28 63Q52 70 76 63L84 83H20Z' : cut
  // An opaque lining hides the checkerboard, but the weave on top must
  // still be distinguishable. A translucent insert replaces only its zone.
  const base = cover === 2 && zone && panel !== 5 ? cut + ' ' + zone : shape
  const use = (id: string) => 'url(#' + keyId + id + ')'
  return `<svg class="cloth-swatch" viewBox="0 0 104 118" aria-hidden="true">
 <defs><clipPath id="${keyId}clip"><path d="${cut}"/></clipPath>
 <linearGradient id="${keyId}fold"><stop stop-color="#2d2027" stop-opacity=".25"/><stop offset=".3" stop-color="#fff" stop-opacity=".29"/><stop offset=".5" stop-color="#2d2027" stop-opacity=".04"/><stop offset=".75" stop-color="#fff" stop-opacity=".28"/><stop offset="1" stop-color="#2d2027" stop-opacity=".25"/></linearGradient>
 <pattern id="${keyId}weave" width="16" height="16" patternUnits="userSpaceOnUse"><g stroke="#281f2e" fill="none" opacity=".52">${motif}</g><g transform="translate(.75 .8)" fill="none" stroke="#fff" opacity=".78">${motif}</g></pattern>
 <pattern id="${keyId}base" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M0 0H6V6H0ZM6 6H12V12H6Z" fill="#877c6d" opacity=".13"/></pattern>
 </defs>
 <rect width="104" height="118" rx="9" fill="#fbf8f4"/><rect width="104" height="118" rx="9" fill="${use('base')}"/>
 <g clip-path="${use('clip')}">
 <path d="${base}" fill="${tone}" fill-rule="evenodd"/>
 <path d="${cut}" fill="${use('fold')}" opacity=".65"/>
 <path d="${cover === 2 ? zone : cut}" fill="${tone}" opacity="${opacity}"/>
 <path d="${panel && cover !== 3 ? zone : cut}" fill="${use('weave')}"/>
 ${zone ? `<path d="${zone}" stroke="#453346" fill="none" stroke-width="1.2" opacity=".72"/>` : ''}
 <path d="M31 11L45 50L31 107M73 11L59 50L73 107M23 53H88" stroke="#fff" fill="none" stroke-width="1.3" opacity=".58"/></g>
 <path d="${cut}" stroke="#403340" opacity=".64" stroke-width="1.25" fill="none"/></svg>`
}

type Card = NonNullable<Recipe['custom']['outfit']>
// Only the original collection carries this unlisted footwear detail.
// Do not assign it to imported outfits that happen to share a code.
const robes = new Map(
  manifest.entries.filter((x) => x.kind === 'outfit' && x.group === '历代汉服').map((x) => [x.code, x]),
)
export function clothFlats(r: Recipe) {
  const c = r.custom.outfit
  if (!c || r.parts.shoes) return false
  const src = robes.get(c.code)
  return !!src && src.zh === c.zh && src.en === c.en
}
const cleanEnd = (s: string) => s.trim().replace(/[。.,，]+$/, '')

// Only old descriptions and crop-specific fields need a fallback. Never edit
// a supplied cut, rewrite the card, or substitute a Chinese title for English.
function legacySummary(text: string, zh: boolean) {
  // A legacy freeform card has no dependable boundary between its layers and
  // its cut. Prefer the garment phrase, not a guessed splice of entire clauses.
  const first = text.split(/[，,。.;；]/)[0].trim()
  if (zh) {
    const garment =
      first.match(
        /^.*?(?:连衣裙|吊带裙|长裙|短裙|礼服|上衣|衬衫|外套|背心|夹克|风衣|大衣|长裤|旗袍|裙|衫)/,
      )?.[0] || first
    return garment
      .replace(
        /(?:带|配|有)?(?:全长|完整|同色|不透明|不透)?(?:内衬|里衬|衬里)|不透(?:明)?|半透明|透明|重磅|厚实|缎面|绸缎|真丝|亚麻|棉布|棉质|羊毛|针织|丝绒|雪纺|网纱|欧根纱|蕾丝/g,
        '',
      )
      .trim()
  }
  return first
    .split(
      /\s+(?:with |and )?(?:an? )?(?:full[- ]length |opaque |full |matching )*(?:lining|backing)\b/i,
    )[0]
    .replace(
      /\b(?:fully lined|double-layer|opaque|lined|heavy|silk-wool|cotton|linen|satin|velvet|wool|silk|chiffon|crepe|denim|knit|lace|gauze|mesh|organza)\b[ ]*/gi,
      '',
    )
    .replace(/^an? +([a-z])/i, (_, first: string) => (/[aeiou]/i.test(first) ? 'an ' : 'a ') + first)
    .replace(/ +/g, ' ')
    .trim()
}

function cardDescription(c: Card, zh: boolean, active: boolean, back: boolean, near: boolean) {
  const local = zh || !(c.en || c.upperEn || c.cutEn || c.backEn || c.upperCutEn)
  const cut = local ? c.cutZh : c.cutEn
  const upperCut = local ? c.upperCutZh : c.upperCutEn
  const upperText = local ? c.upperZh : c.upperEn
  const rearText = local ? c.backZh : c.backEn
  const source = (local ? c.zh : c.en) || cut || upperText || upperCut || rearText || c.name
  const short = (s: string) => s.split(/[，,。;]/)[0]
  const fallback = local ? '保留原有剪裁' : 'the original garment silhouette'
  const summary = (s: string) => legacySummary(s, local) || fallback
  if (near) {
    const crop = active
      ? upperCut || summary(upperText || cut || source)
      : upperText || upperCut || short(source)
    if (!back) return crop
    // A rear card can include a train or belt. Only shoulder and nape
    // details from a close-up field are eligible for this crop.
    const shoulder = crop
      .split(/[，,。]/)
      .filter(
        (s) =>
          /后领|后颈|颈后|交叉肩带|背后|后肩|back collar|nape|straps crossing|at the back/i.test(s) &&
          !/腰|前襟|前领|胸前|深\s*V|裙摆|裤|鞋|waist|front|bust|deep (?:crossover )?V\b|\b(hem|skirt|shorts|pants|shoes)\b/i.test(
            s,
          ),
      )
    return (
      shoulder.join(local ? '，' : ', ') ||
      (local ? '后领与肩线沿肩背自然展开' : 'rear detail of the back neckline and shoulder seams')
    )
  }
  if (back) {
    if (rearText) return active ? summary(rearText) : rearText
    // Keep the color and cut when there is no dedicated rear view. Exclude
    // front-only details rather than describing buttons through the garment.
    const first = short(cut || source)
    const garment = local
      ? first.match(/^.*?(?:连衣裙|礼服|长裙|上衣|衬衫|外套|背心|夹克|风衣|旗袍|裙|衫)/)?.[0]
      : first.match(
          /^.*?\b(?:dress|gown|jacket|top|shirt|vest|coat|blouse|suit|cardigan|polo|romper|qipao)\b/i,
        )?.[0]
    const outline = garment?.replace(
      /(?:交叠|浅|宽|深)*\s*[vV]\s*领|交领|前襟|(?:plunging |crossover )*v-neck\s*/gi,
      '',
    )
    if (outline) return active && !cut ? summary(outline) : outline
    return local ? '从背后看肩线与衣身剪裁' : 'rear view of the original garment silhouette'
  }
  return active ? cut || summary(source) : source
}

const zones = [
  ['外层', 'outer layer'],
  ['肩袖', 'shoulder and sleeve panels'],
  ['侧腰', 'side waist panels'],
  ['后背', 'back panel'],
  ['下摆', 'hem'],
  ['外罩', 'overshirt'],
]
const fabrics = [
  ['', ''],
  ['极轻薄的雾面纱，透光柔和', 'ultralight misty voile with soft diffusion'],
  ['半透明雪纺，垂褶轻柔', 'translucent chiffon with soft folds'],
  ['花纹蕾丝，花枝间透出细网眼', 'floral lace with fine open mesh between the motifs'],
  ['高透欧根纱，折边映出细亮线', 'highly sheer organza with crisp reflective edges'],
  ['全透明细网纱，网眼均匀细密', 'fully transparent fine mesh with an even weave'],
]
export function material(p: Parts, lang: Language, back: boolean): string[] {
  const { active, cover, fabric, panel } = fabricRule(p)
  if (!active) return []
  const near = p.frame === 3,
    zh = lang === 'zh',
    tag = lang === 'sd'
  const hidden = (near && (panel === 2 || panel === 4)) || (panel === 4 && p.frame === 0)
  const zone = hidden ? 0 : panel
  const place = zones[zone][zh ? 0 : 1]
  const cloth = tag
    ? fabric === 3
      ? 'floral lace mesh'
      : keywords.fabric[fabric]
    : fabrics[fabric][zh ? 0 : 1]
  const edge = zone ? (zh ? place + '边缘细密包边' : 'fine binding along the ' + place) : ''
  if (cover === 1) {
    const layer = zone && zone !== 5 ? place + '外层' : place
    return zh
      ? [layer + '采用' + cloth, '下方保留完整不透色内衬，透光处只显内衬颜色']
      : tag
        ? [
            cloth + ' outer layer' + (zone ? ' on the ' + place : ''),
            'fully lined',
            'continuous opaque lining underneath',
          ]
        : [
            'an outer layer of ' + cloth + (zone ? ' on the ' + place : ''),
            'a continuous opaque lining visible through the outer layer',
          ]
  }
  if (cover === 2) {
    if (zh) {
      const insert = zone === 5 ? '独立外罩' : zone ? place + '拼片' : '局部拼片'
      return [
        insert + '采用' + cloth,
        zone === 5 ? '外罩下的衣身完整不透' : '拼片边缘贴合包边，其余衣身不透，关键位置始终遮稳',
      ]
    }
    const insert = zone === 5 ? 'separate overshirt' : zone ? place : 'local inserts'
    return [
      insert + ' in ' + cloth,
      zone === 5
        ? 'opaque garment under the overshirt'
        : tag
          ? 'bound edges, opaque main garment, secure coverage'
          : 'bound insert edges and an opaque main garment with secure coverage',
    ]
  }
  // Cropped and rear views must not instruct a generator to reveal unseen anatomy.
  const limited = near || back || p.frame === 0
  if (zh) {
    const fixed = limited ? '仅在必要位置固定不透明裁片' : '仅在胸部关键位置、裆部与臀部固定不透明裁片'
    return [fixed, '转身或逆光时仍保持稳固遮盖', '其余衣片采用' + cloth, edge].filter(Boolean)
  }
  const areas = limited ? 'essential areas' : 'the bust points, pelvis and seat'
  return [
    tag ? 'secure opaque panels only at ' + areas : 'opaque panels fixed only over ' + areas,
    tag ? 'stable coverage in motion and backlight' : 'secure coverage even in motion or backlight',
    'remaining panels in ' + cloth,
    edge,
  ].filter(Boolean)
}

export function outfitText(r: Recipe, lang: Language, base: string) {
  const p = r.parts,
    c = r.custom.outfit,
    zh = lang === 'zh',
    tag = lang === 'sd',
    near = p.frame === 3
  const view = r.custom.pose?.view
  // 'turned' also covers side glances and slight shoulder angles. Only the
  // turn-away torso exposes the back, independently of changes to the gaze.
  const back = view === 'back' || (view !== 'front' && p.torso === 5)
  const active = fabricRule(p).active
  const select = (k: Detail, i: number) => (tag ? keywords[k][i] : fields[k][i][zh ? 'zh' : 'en'])
  let outfit = base
  if (c) {
    // A three-quarter view still shows the ensemble. For older cards with
    // no rear cut, avoid dropping the skirt or trousers to a generic outline.
    const useRear = back && (view === 'back' || near || Boolean(c.backZh || c.backEn))
    if (active || near || useRear) outfit = cardDescription(c, zh, active, useRear, near)
  } else {
    const desc = back
      ? near
        ? rearUpper
        : rear
      : near
        ? active
          ? upper
          : originalUpper
        : active
          ? silhouette
          : undefined
    if (desc) outfit = desc[p.outfit][zh ? 0 : 1]
    if (p.outfit === 3) outfit = outfit.replace(/和白球鞋| and court shoes|, court shoes/g, '')
  }
  const parts = [cleanEnd(outfit), ...material(p, lang, back)]
  const full = p.frame === 1
  const socks = p.hosiery >= 8 && p.hosiery <= 10
  if (p.hosiery && (full || (p.frame === 2 && p.hosiery <= 7)) && !(socks && p.shoes === 8))
    parts.push(select('hosiery', p.hosiery))
  if (full) {
    if (p.shoes) parts.push(select('shoes', p.shoes))
    else if (clothFlats(r))
      parts.push(zh ? '玄色圆头布履，鞋口一圈细滚边' : 'round-toe black cloth flats with narrow piping')
    else if (!c && p.outfit === 3) parts.push(zh ? '白色网球鞋' : 'white court shoes')
  }
  return parts.join(zh ? '，' : ', ')
}
