import { type Recipe, option } from './engine.ts'
import { fields } from './catalog.ts'
import { fabricRule, outfitText } from './wardrobe.ts'

type Surface = readonly [RegExp, string, string, string, string]
const surfaces: readonly Surface[] = [
  [
    /提花|织锦|锦面|织金|jacquard|brocade/i,
    '提花织锦',
    '底组织和浮纹在转折处反光不同，花纹随经纬弯折',
    'Figured weave',
    'The raised woven pattern catches more light than the ground and bends with the yarns',
  ],
  [
    /塔夫绸|taffeta/i,
    '塔夫绸',
    '细密横纹带窄亮边，硬挺褶面分明，折角处有轻脆的明暗变化',
    'Taffeta',
    'Very fine crosswise ribs, a crisp body and thin highlights on sharply broken folds',
  ],
  [
    /绉|crepe|crêpe/i,
    '绉面',
    '表面有极细的颗粒起伏，光线散开，斜裁处形成平缓长褶',
    'Crepe',
    'A fine pebbled surface diffuses light. Bias-cut sections form long, soft folds',
  ],
  [
    /麂皮|suede/i,
    '麂皮质感',
    '短绒吸光，绒毛转向时留下深浅不一的细痕',
    'Suede finish',
    'Light-absorbing nap with subtle changes in tone where the short fibres brush in opposite directions',
  ],
  [
    /羽绒|绗缝|棉服|quilted|puffer/i,
    '绗缝与填充',
    '绗线压出窄凹槽，填充层在两条缝线间缓慢鼓起，弯折处压扁',
    'Quilting',
    'Stitched channels indent the padding. Each panel rises softly between seams and flattens at bends',
  ],
  [
    /硬壳|防风|防雨|防水|压胶|尼龙|滑雪服|ripstop|nylon/i,
    '防风面料',
    '外层细密平滑，转折处出现短而利落的折线，拼接边缘保持平整',
    'Weather shell',
    'A tightly woven smooth shell with short, sharp creases at bends and clean panel edges',
  ],
  [
    /氯丁橡胶|潜水料|neoprene/i,
    '氯丁橡胶',
    '细密哑光表面和贴合的拼缝，弯曲处形成少量弧形厚褶',
    'Neoprene',
    'A dense matte surface and bonded seams, with a few broad, curved compression folds',
  ],
  [
    /帆布|canvas/i,
    '帆布',
    '粗纱交织成结实的网格，受力处保持硬折，缝边有双层厚度',
    'Canvas',
    'Sturdy woven yarns, firm folds under tension and doubled thickness at stitched edges',
  ],
  [
    /法兰绒|抓绒|泰迪绒|摇粒绒|fleece|flannel/i,
    '绒布',
    '绒毛边缘分明，纤维间有细小阴影，接缝附近受压变薄',
    'Brushed cloth',
    'Soft edges with small shadows between fibres, the nap pressed flat beside seams',
  ],
  [
    /珠地|piqu[eé]/i,
    '珠地布',
    '表面留有均匀细小的凹凸织点，沿受力方向略微拉开',
    'Piqué',
    'Small, evenly spaced raised cells open slightly along the line of tension',
  ],
  [
    /斜纹|twill/i,
    '斜纹布',
    '细密斜线沿裁片连续排列，折边平整，张力集中在接缝',
    'Twill',
    'Fine diagonal ribs follow each cut panel, with flat hems and tension at the seams',
  ],
  [
    /精纺|西装料|worsted/i,
    '精纺面料',
    '细密光洁，弧面略有柔光，压线平直，转折有支撑',
    'Fine suiting',
    'Smooth close-set fibres, subdued highlights on curves and clean, supported pressed folds',
  ],
  [
    /棉绸|人造棉|rayon|viscose/i,
    '棉绸',
    '布面平滑柔和，细褶垂顺，重叠区随重量变深',
    'Rayon',
    'A smooth, supple surface and fluid fine folds which darken where they overlap',
  ],
  [
    /金纱|外纱|纱层|透纱|轻绡|披纱/i,
    '纱层',
    '边缘轻而薄，重叠处渐深，内层的结构与外纱各自清楚',
    'Gauze overlay',
    'A fine, light outer edge that darkens where folds overlap. Keep the underlying construction distinct',
  ],
  [
    /刺绣|绣花|织绣|绣金|金线|银线|embroid/i,
    '绣线',
    '针脚沿图案方向并排起伏，绣线只在转角处闪现窄亮点',
    'Embroidery',
    'Thread relief follows the direction of each stitched motif, with fine highlights at the turns',
  ],

  [
    /府绸|平纹棉|poplin/i,
    '棉府绸',
    '细密平纹呈柔和哑光，挺括的折线在弯曲处渐细',
    'Cotton poplin',
    'A tight, matte plain weave. Crisp folds taper at bends',
  ],
  [
    /牛仔|丹宁|denim/i,
    '丹宁',
    '清楚的斜纹和缝线，受力处形成短而硬的褶',
    'Denim',
    'Visible twill and topstitching with short, stiff creases at points of tension',
  ],
  [
    /天鹅绒|丝绒|灯芯绒|绒面|细绒|velvet|corduroy/i,
    '绒面',
    '顺毛处暗，转折处出现柔和的窄亮带',
    'Pile fabric',
    'A direction-dependent nap, deep shadows and soft narrow bands of light at turns',
  ],
  [
    /镂花蕾丝|蕾丝|睫毛花边|lace\b/i,
    '蕾丝',
    '花线浮在细网之上，沿花瓣收边，里外层分明',
    'Lace',
    'Raised floral threads over a fine net, defined scalloped edges and distinct layers',
  ],
  [
    /欧根纱|organza/i,
    '欧根纱',
    '纱面有细小折光，挺括的折边带轻微体积',
    'Organza',
    'Fine reflected highlights on the weave and crisp dimensional edges',
  ],
  [
    /薄纱|网纱|雪纺|薄绡|软纱|轻纱|chiffon|tulle|mesh|voile/i,
    '轻纱',
    '单层柔和透光，叠褶颜色加深，边缘纤细清楚',
    'Sheer fabric',
    'Soft transmission through a single layer, denser overlapping folds, fine defined edges',
  ],
  [
    /缎|真丝|丝绸|绸面|素绢|绢面|薄绢|白绢|暗花绸|绸带|丝质|香云纱|satin|silk\b/i,
    '绸缎',
    '高光沿着布纹和褶峰延伸，在褶谷柔和过渡',
    'Silk and satin',
    'Long soft highlights follow the fabric grain and fold ridges, fading into the valleys',
  ],
  [
    /呢料|花呢|羊毛|毛呢|呢绒|双面呢|丝毛|细呢|绒呢|呢面|tweed|wool/i,
    '毛呢',
    '保留细短绒毛和织点，折边有厚度，接缝挺括',
    'Woven wool',
    'Short fibres and individual yarns, thick turned edges and structured seams',
  ],
  [
    /针织|毛衣|罗纹|绞花|密织短袖|华夫格|knit|ribbed/i,
    '针织',
    '针目随受力方向拉开，袖口与领口的收边保持形状',
    'Knit',
    'Visible loops stretch with tension, with finer finishing at the edges',
  ],
  [
    /亮片|珠绣|烫钻|水钻|晶珠|珠片|sequin|beaded/i,
    '珠饰',
    '珠片沿布面转折，只让朝向光源的几颗出现亮点',
    'Beadwork',
    'Beads follow the folds and only those facing the light catch small highlights',
  ],
  [
    /皮革|皮衣|皮裙|皮夹克|漆皮|仿皮|皮质|leather/i,
    '皮革',
    '细微皮纹在受力处形成碎褶，转折处有连续反光',
    'Leather',
    'A subtle grain with fine tension wrinkles and coherent reflections across curved edges',
  ],
  [
    /泳衣|泳装|泳布|冲浪服|健身|莱卡|瑜伽|弹力|弹性|速干|练功衣|swim|stretch|leotard/i,
    '弹力织物',
    '细密纤维顺着剪裁方向延展，包边贴合，转身时保留弹性张力',
    'Stretch fabric',
    'Fine fibres follow the cut, with smooth binding and elastic tension at bends',
  ],
  [
    /亚麻|棉麻|麻布|linen/i,
    '棉麻',
    '可见不规则的经纬纤维和自然压褶，漫反射柔和',
    'Linen',
    'Uneven slub fibres and natural compression creases with soft diffuse reflection',
  ],
  [
    /纯棉|棉质|棉布|密织棉|棉纱|厚棉|绣棉|洗棉|丝棉|棉织|棉纤|薄棉|cotton/i,
    '棉布',
    '柔和的哑光纤维，接缝与受力点周围保留细小压褶',
    'Cotton',
    'Soft matte fibres and small compression folds near seams and contact points',
  ],
]
// In the absence of a named fibre, describe observable construction instead
// of guessing its composition. These cues make no claim about opacity.
const construction: readonly Surface[] = [
  [
    /护甲|骑士甲|胸甲|宇航服|装甲|机甲|armou?r/i,
    '硬质拼片',
    '硬质片之间保留缝隙和投影，关节处的软布随动作收起细褶',
    'Rigid panels',
    'Leave clearance and contact shadows between rigid panels. The soft underlayer wrinkles at the joints',
  ],
  [
    /旗袍|盘扣|中式|qipao/i,
    '盘扣与衣缘',
    '衣缘贴合，扣结略微凸起，布面在扣合处有轻微张力',
    'Binding and closures',
    'Narrow finished edges sit flush against the cloth, with slight tension around each raised fastening',
  ],
  [
    /翻领|西装|外套|风衣|夹克|工作服|衬衫|制服|大褂|厨师|大衣|机长|空乘|驳领|blazer|jacket|shirt/i,
    '翻折与接缝',
    '领口和门襟的折边有厚度，面料从扣合处向受力方向拉出细褶',
    'Tailored construction',
    'Keep turned edges dimensional, with fine diagonal creases radiating from fastenings under tension',
  ],
  [
    /浴袍|毛巾|睡衣|睡裤|睡裙|家居服|robe|pyjamas/i,
    '柔软垂褶',
    '松弛处以圆弧起伏，系带与包边处收成几道细褶，内外层自然分开',
    'Relaxed drape',
    'Soft rolling folds gather into narrow creases at ties and binding, with distinct overlapping layers',
  ],
  [
    /裙|袍|礼服|dress|skirt|gown/i,
    '裙装结构',
    '服帖处的光泽连续，放量处自然形成有深浅变化的褶峰与褶谷',
    'Dress construction',
    'A continuous sheen on fitted areas, opening into alternating highlights and shadows where extra fabric falls into folds',
  ],
  [
    /套装|连体|裤|舞蹈|击剑|练功|武术|工装|运动|背带|uniform|trousers|pants|overalls/i,
    '活动褶量',
    '拼缝随肢体转向，在弯曲处压出短褶，拉伸侧保留平直的长线',
    'Ease and movement',
    'Let seams turn with the limbs. Short compression folds form at bends, with long smooth lines on the stretched side',
  ],
]
const stitch: Surface = [
  /$^/,
  '原款面料',
  '保持原款的反光与纹理，接缝有厚度，褶皱从受力点向外散开',
  'Original fabric',
  'Match the original surface and sheen, with stitched edges and folds spreading out from tension points',
]
const join = (pieces: string[], en: boolean) =>
  pieces
    .filter(Boolean)
    .map((x) => x.trim().replace(/[.。]+$/, ''))
    .join(en ? '. ' : '。') + (en ? '.' : '。')

/** Describe the selected garment, never infer its fabric from shoes, light, props or hairstyle. */
export function drapeNotes(r: Recipe, en = false) {
  const p = r.parts,
    garment = option(r, 'outfit')
  const rule = fabricRule(p)
  const text = outfitText({ ...r, parts: { ...p, hosiery: 0, shoes: 0 } }, 'zh', garment.zh)
  const input = rule.active ? fields.fabric[rule.fabric].zh : text
  // The rear often omits the material named on the front card. Use its
  // fibre only, never copy a front fastening or the hem into a tight shot.
  const whole = p.frame !== 3 && !rule.active && r.custom.outfit
  const explicit = surfaces.filter((x) => x[0].test(input))
  const found =
    explicit[0] ||
    (whole && surfaces.find((x) => x[0].test(garment.zh))) ||
    construction.find((x) => x[0].test(input)) ||
    stitch
  const title = rule.active ? fields.fabric[rule.fabric].name : found[1]
  const separately = (cue: Surface) => (en ? cue[3] + ' — ' + cue[4] : cue[1] + '部分，' + cue[2])
  const mixed =
    !rule.active &&
    /内搭|下搭|配[^色]|搭配|搭上|搭一|外搭|外穿|单穿|叠穿|叠搭|外层|内层|背心|罩衫/.test(text) &&
    explicit.length > 1 &&
    !explicit.some((s) =>
      ['轻纱', '蕾丝', '欧根纱', '纱层', '绣线', '珠饰', '绗缝与填充', '弹力织物'].includes(s[1]),
    )
  // Stitches, beads and mesh trim are not the underlying garment.
  // A metallic thread must not replace a named satin or velvet ground.
  const trim = explicit.find((s) => ['绣线', '珠饰'].includes(s[1]))
  const base = explicit.find((s) =>
    ['绸缎', '绒面', '棉府绸', '棉布', '棉麻', '绉面', '毛呢', '塔夫绸', '针织', '提花织锦'].includes(
      s[1],
    ),
  )
  // Attribute sheer sleeves to their own panels. A lined bodice with
  // lace appliqué should never read as a whole dress in organza or net.
  const sleeve =
    !rule.active && /欧根纱[^，。]{0,9}袖|袖[^，。]{0,9}(?:欧根纱|网纱|薄纱|雪纺)/.test(text)
      ? explicit.find((s) => s[1] === '欧根纱' || s[1] === '轻纱')
      : undefined
  const groundFabric = sleeve && (base || explicit.find((s) => s[1] === '蕾丝'))
  const paired = sleeve && groundFabric && sleeve !== groundFabric
  // Keep a named foundation, overlay and separate lower piece in
  // garment order. A lace cape, for instance, is not a lace skirt.
  const overlays =
    !rule.active && base && /蕾丝/.test(text) && /贴在|短披|叠在|内裙|内层|覆盖在/.test(text)
      ? explicit.filter((s) => ['蕾丝', '轻纱', '棉布', base[1]].includes(s[1])).slice(0, 3)
      : []
  const cues = paired
    ? [sleeve, groundFabric]
    : overlays.length > 1
      ? overlays
      : !rule.active && base && trim
        ? [base, trim]
        : mixed
          ? explicit.slice(0, 2)
          : undefined
  const notes = paired
    ? [
        en ? sleeve[3] + ' sleeves — ' + sleeve[4] : sleeve[1] + '袖片，' + sleeve[2],
        separately(groundFabric),
      ]
    : cues
      ? cues.map(separately)
      : [found[en ? 4 : 2]]
  if (!rule.active && /花瓣短袖/.test(text) && /领.*小珍珠/.test(text)) {
    notes.push(
      en
        ? 'Two petal-shaped sleeve layers overlap, with a fine bound edge on each. Small pearls follow the curve of the neckline'
        : '花瓣袖上下两片错开，每片都有一圈细包边。小珍珠顺着弧形领口排列',
    )
  }
  if (
    !rule.active &&
    /鱼尾/.test(text) &&
    /金线.*扇骨/.test(text) &&
    p.frame !== 3 &&
    r.custom.pose?.view !== 'back'
  )
    notes.push(
      en
        ? 'A small flower clasp at her right hip anchors eight fine gold rays spreading across the skirt, with a tiny bead at each end'
        : '人物右胯的小花扣向裙身前方散开八道细金线，末端各有一颗小珠',
    )
  if (!rule.active && /格子|格纹|格裙|细格|方格|格呢|条纹|条带纹|菱格/.test(text))
    notes.push(
      en
        ? 'Keep the pattern continuous on each panel. Let it compress inside folds and turn with the fabric'
        : '格纹或条纹沿同一裁片连续，在褶谷收窄，随布面弯折'.replace(
            '格纹或条纹',
            /条纹|条带纹/.test(text) ? '条纹' : '格纹',
          ),
    )
  const ground =
    (!r.custom.pose && [5, 6, 7].includes(p.legs)) ||
    /坐姿|坐在|落座|坐上|端坐|侧坐/.test(r.custom.pose?.zh || '')
  if ((p.frame === 1 || p.frame === 2) && ground && /裙|长袍|旗袍/.test(text))
    notes.push(
      en
        ? 'Let the skirt drape over the thighs and compress into folds on the seat, without clipping through the knees'
        : '裙料顺着大腿铺落，接触座面处自然堆褶，膝盖处布面连续',
    )
  return {
    label: cues ? cues.map((s) => s[en ? 3 : 1]).join(' · ') : en ? found[3] : title,
    text: join(notes, en),
  }
}
