// Each line is a full look. Pigments refer to the local 8-colour lipstick
// set. Eye tint, blush and placement are supplied by the group and text.
const pages: [string, string, string, string][] = [
  [
    '自然肌理',
    '#976d58',
    '#de987c',
    `
晨露裸妆|1|薄透底妆保留小雀斑，眼皮扫浅米色，唇中央微亮|barely there base with visible freckles, pale beige lids and a sheen at the center of lips
无粉底日常|0|只在鼻翼和眼下少量遮瑕，眉毛顺纹梳理，豆沙唇边晕开|spot concealer around nose and under eyes, brushed brows and a soft rose-beige lip
水光素颜感|3|颧骨和眉骨留窄小水光，睫毛根根分明，嘴唇像涂了润唇膏|small dewy highlights over cheeks and brows, separated lashes and balm-like lips
柔焦米杏|1|浅杏色定妆粉压在 T 区，米棕色内眼线藏在睫毛根部|apricot powder on the T-zone and a light brown tightline under the lashes
日晒薄妆|4|鼻梁和脸颊扫淡棕色晒红，肌理清晰，红棕唇只上一层|sun-kissed tan blush across nose and cheeks, visible skin grain, sheer brick lip
浅褐轮廓|0|鼻梁两侧有淡淡灰棕阴影，唇缘柔化，眼尾只加深外侧三分之一|soft taupe nose contour, blurred lips and subtle shading at the outer third of lids
淡颜绒光|2|薄雾底妆配自然眉，睫毛轻刷透明膏，玫瑰唇色从内向外变淡|velvety base, unshaped brows, clear mascara and a faded rose lip stain
清水杏仁|1|眉间和唇峰一点细腻高光，睫毛微翘，保留眼下真实阴影|tiny highlights on glabella and lip peaks, gently curled lashes with visible undereye shading`,
  ],
  [
    '蜜桃与杏橙',
    '#bc7956',
    '#ff9a79',
    `
白桃乌龙|3|浅桃色腮红从颧骨向太阳穴晕开，眼尾用茶棕色短线收尾|soft peach blush swept from cheeks to temples with short tea-brown liner
落日蜜杏|1|眼皮从香槟金渐变到杏橙，脸颊有低饱和蜜色光泽|champagne to apricot lids with muted honey sheen on cheeks
柑橘微醺|3|橘子色膏状腮红横扫鼻尖，内眼角提亮，唇上有细碎反光|citrus cream blush across the nose tip, light inner corners and glossy lips
烤杏果仁|4|焦杏色眼影贴近睫毛，脸侧用暖棕修容，唇线整齐|toasted apricot along lash lines, warm contour on outer cheeks and clean lip edges
西柚甜茶|5|西柚粉铺在眼下与面中，棕色睫毛膏，淡莓色唇釉|grapefruit pink under eyes and on inner cheeks, brown mascara and berry tint
薄荷桃汽水|3|桃色眼妆配眼头一颗薄荷绿亮片，鼻尖扫淡杏色|peach eye wash with one mint glint at each tear duct and apricot on the nose
暖橘晒斑|1|鬓角到鼻梁有错落浅雀斑，腮红橘中带棕，睫毛浓度低|light freckles from temples to nose bridge, burnt orange blush and fine lashes
杏子果冻|3|浅橙色透明唇蜜叠在珊瑚唇上，眼睑中央小面积亮片|clear orange gloss layered over coral with a small lid glint`,
  ],
  [
    '低饱和粉',
    '#a16879',
    '#eea0b4',
    `
芍药粉雾|2|藕粉色眼影边缘轻柔，鼻梁细亮，玫瑰唇雾面收边|muted pink shadow softly diffused, narrow nose highlight and matte rose lips
冷粉腮红|5|浅冷粉腮红贴近眼下，灰褐眉毛，唇内侧莓果色更深|cool under-eye pink blush, taupe brows and deeper berry on inner lips
珍珠蔷薇|2|玫瑰色眼皮上有细小珠光，颧骨上方是浅粉丝缎光|pearl flecks over rose lids and a pale pink satin sheen above cheekbones
花瓣小烟熏|0|玫棕色眼影加深外眼角，下眼睑只晕到中段|rose-brown outer corners with lower shadow fading at the midpoint
浅樱卧蚕|3|下睫毛下方画一条细窄樱粉，唇峰是透明的软光|thin cherry pink below lower lashes and a clear soft highlight at the lip peak
云朵胭脂|0|圆形腮红边缘像云雾，眉头淡化，睫毛梳成细束|round diffused blush, faded inner brows and delicate lash clusters
莓乳甜粉|5|浅莓红唇中央叠亮，面中一片奶粉色，眼线极细|light berry gloss at the lip center, milky pink blush and very fine liner
粉杏双调|1|眼头暖杏色，眼尾灰粉色，脸颊几乎不做修容|apricot inner lids blending into dusty pink, almost no cheek contour`,
  ],
  [
    '冷调与银灰',
    '#736b80',
    '#c88c9e',
    `
月白银灰|0|银灰眼影从眼尾向内推开，尖细眼线与柔雾裸唇|silver grey diffused inward from outer lids, pointed liner and muted lips
冰川薄蓝|2|冰蓝色只沿下睫毛排列，眉峰清楚，唇面偏哑光|ice blue below lower lashes only, defined arches and a matte rose lip
雾紫灰粉|5|灰紫色眼影叠粉色细闪，面中低饱和，唇色偏冷|smoky lilac shadow with pink shimmer, desaturated cheeks and cool berry lips
冷杉眼尾|1|深蓝绿色细眼线延长到眼尾外侧，眼皮和唇妆柔和|a fine pine-teal wing extending outward above quiet neutral lids and lips
透光瓷釉|0|中庭薄亮，颧骨提亮带冷白细闪，睫毛自然分离|porcelain luminosity over mid-face, cool white cheek glints and separated lashes
铅灰线条|4|铅灰色睫毛根部加重，平直眉形边缘清晰，唇色柔化|graphite along upper lashes, sharp straight brow edges and soft muted brick lips
灰蓝晕染|2|灰蓝色阴影从眼睛中段向外延伸，下眼角保留一点光|slate shadow pulled outward from mid-lid, pinpoint light at lower corners
霜晶浅紫|5|淡紫眼影配银色细内眼线，唇中央有一点浅紫偏光|pale lilac shadow, slim silver tightline and an iridescent mauve lip highlight`,
  ],
  [
    '大地棕调',
    '#704537',
    '#c78369',
    `
焦糖拿铁|1|奶咖色眼影贴合眼窝，轻哑光杏色唇，棕色睫毛|latte shadow tracing sockets, matte apricot lip and brown lashes
栗棕晕染|4|栗色眼尾向太阳穴延伸，下眼睑贴睫毛根部加深|chestnut wings blended toward temples, shaded lower lash line
摩卡雾面|6|哑光深咖色压在眼皮褶皱上，唇线略深于唇心|matte mocha crease with deeper contours around tea-coloured lips
砂砾细闪|1|浅沙色底上叠香槟细闪，眉骨下方保留明亮留白|champagne specks over sand lids with a bright unpainted strip under brows
暖铜细线|4|铜棕眼线从眼中延到眼尾，颧骨有柔和铜光|copper liner from mid-lid to the outer tip with a warm bronze cheek glow
肉桂奶茶|0|肉桂粉腮红斜扫，眼角以浅棕色过渡，唇缘柔和|diagonal cinnamon blush, softly shaded tan eye corners and diffused lips
浓缩咖啡|6|深褐眼线沿外眼角折出短三角，双唇保留平滑光泽|short espresso triangles at the outer corners and smooth tea-red gloss
蜂蜜轮廓|3|暖蜜色修容集中在面侧，眼下透亮，棕色眉流清晰|honey contour on outer cheeks, bright under-eyes and brushed brown brows`,
  ],
  [
    '复古红唇',
    '#652b32',
    '#b96866',
    `
丝绒正红|7|正红绒面唇妆勾勒清晰唇峰，细黑上眼线平直收尾|velvet scarlet lips with a sharply outlined cupid's bow, fine straight black liner
勃艮第酒红|5|酒红渐层从嘴角压深，眼皮保留柔和米色，眉毛深而整洁|burgundy shading toward lip corners, beige eyelids and dark tidy brows
九十年代棕红|4|哑光红棕唇配细深唇线，鼻梁和下颌轻扫阴影|matte brown-red lipstick with a fine darker border, shaded nose and jaw
旗袍胭脂|7|胭脂从颧骨外侧向下晕开，细眼线微翘，朱红唇有窄亮边|rouge fading down from outer cheeks, upturned fine liner and vermilion lips with a slim glint
老电影砖红|4|唇色像干燥砖红，眉峰圆润，睫毛浓密向上卷|dry brick pigment on lips, rounded arches and full upward lashes
樱桃漆光|7|樱桃红唇表面光亮，颊侧柔雾哑光，眼尾一小点深褐|lacquered cherry lips against matte cheeks with dark brown at outer eyes
复古红茶|6|唇色由红茶色晕向嘴角，深灰色眼线沿着外侧睫毛|tea-red lips blurred at corners, charcoal liner along outer lashes
戏院灯影|7|眼睑浅金色薄涂，睫毛外侧加长，红唇只勾清上缘|a gold lid wash and long outer lashes, crisp edge only along the upper red lip`,
  ],
  [
    '线条眼妆',
    '#433144',
    '#cf8085',
    `
窄尾猫眼|0|黑色眼线向外收成细尖，鼻尖一小片柔光，唇色偏淡|fine black cat-eye tips, a soft patch of light on the nose and muted lips
双翼眼线|1|上下眼尾分开画出两道短线，中间留皮肤本色|two separate short wings with a sliver of bare skin between them
细长松烟|6|松烟灰眼线沿睫毛根部平行延长，眼睑留白|long soot-grey liner running parallel to lash roots with bare upper lids
眼尾留白|3|外眼角画出空心细三角，唇颊用低饱和珊瑚色|open triangle liner at the outer corners and quiet coral cheeks and lips
弧线悬浮|2|眼窝上缘一条独立弧线，灰紫色睫毛，面颊留白|a floating arc over the crease, muted violet lashes and unpainted cheeks
白线提亮|1|米白下眼线只画眼尾，眼皮上缘以细灰线衔接|ivory lower outer liner connecting to a thin grey upper line
棕调下垂线|0|眼尾棕线轻向下延长，下睫毛分成小束|slightly descending brown wings with clustered lower lashes
上扬短切|5|浓黑眼线在眼尾锐角截断，眉头晕染，唇内层加深|jet-black eyeliner cut at a sharp angle, soft brow heads and dark berry lip center`,
  ],
  [
    '烟熏与晚妆',
    '#524056',
    '#ab7175',
    `
深夜炭灰|4|炭灰色眼影浓度靠睫毛最深，嘴唇柔雾，眉骨留亮|charcoal shadow deepest at lashes, muted brick lips and lit brow bones
紫莓烟熏|5|梅紫眼影薄薄包住下眼睑，唇颊是相近的莓果色|plum shadow wrapped along the lower lids with matching berry lips and cheeks
茶金晚宴|6|金色眼皮中间亮，外侧是深棕晕染，唇色像红茶|gold lid center and deeply smoked brown corners with black tea lip colour
午夜墨蓝|0|墨蓝眼尾与灰黑睫毛融合，下眼皮点少许银粉|midnight blue merging into charcoal lashes, silver dust on lower lids
红铜烟熏|4|红铜色眼影和红棕唇釉呼应，眉间和鼻翼保持哑光|copper haze matching brick gloss, matte glabella and nose wings
星屑外眼角|2|外眼角深灰眼影上点三颗微光，腮红边缘很浅|three tiny glints on smoky outer corners with softly fading blush
宝石绿晕|1|深绿色沿上下睫毛贴合成柔和眼框，裸杏唇不勾唇线|emerald smoke around the lash lines and unlined apricot lips
紫棕层次|5|深紫褐压在眼尾，内眼角点浅棕金，面颊收窄|smoked aubergine outer lids with pale bronze near inner eyes and sculpted cheeks`,
  ],
  [
    '清透珠光',
    '#b08066',
    '#efaaa0',
    `
贝壳光|1|眼皮中央及唇中央有柔白贝母光，面侧保持哑光|mother-of-pearl over the centers of lids and lips, matte outer cheeks
晨雾珍珠|2|靠近泪沟处有小面积珠光粉，睫毛纤细分明|pearly powder at tear troughs and delicate separated lashes
蜜金高光|3|高光集中在颧骨上缘和鼻尖，眼皮为薄蜜金色|champagne on high cheeks and nose tip, a light honey-gold lid wash
粉金细闪|2|眼尾粉金细闪向太阳穴延伸，唇色是湿润的玫瑰粉|rose-gold flecks toward temples and dewy rose lips
露珠眼角|0|眼头有针尖大小的透明亮点，细分束睫毛，下唇微亮|dew-like catchlights at tear ducts, fine lash fans and a lower lip sheen
碎钻下睫|5|沿外侧下睫毛点两粒细小贴钻，唇颊低饱和|two tiny crystals by the outer lower lashes with desaturated lips and cheeks
纱光柔粉|1|薄纱般粉色偏光覆盖眼皮，嘴唇和脸颊只用杏色|a sheer pink shift across lids, apricot on lips and cheeks
杏金眼头|4|眼头金色小三角，外眼角褐色，鼻梁窄而明亮|a tiny golden triangle inside each eye, brown outer shadows and slim nose highlights`,
  ],
  [
    '画报创意',
    '#704c87',
    '#dd8380',
    `
橙色折线|3|眼角一笔折线橘色彩妆，眉毛自然，嘴唇有轻微水光|angular orange strokes outside each eye with natural brows and light lip gloss
宝蓝睫毛|1|睫毛尖刷宝蓝色，下眼线与底妆干净透亮|cobalt mascara tips with a clean bright base and bare lower rims
莓红单色|5|同一抹低明度莓红从眼皮沿颧骨向下过渡，双唇薄染|one dark berry tone across eyes and cheeks, sheer stain on lips
金箔眼尾|6|眼尾贴两片不规则小金箔，红茶色嘴唇柔化边缘|two uneven pieces of gold leaf near the temples, diffused tea-red lip edges
薄荷内眼线|2|淡薄荷色沿下眼缘，灰褐眼影边缘平直，唇妆偏冷|pale mint along lower rims, flat edged taupe lids and cool rose lips
日落红橙|7|橘色与正红在眼尾交叠，眉毛淡化，唇色方向一致|orange and scarlet meeting at outer eyes, faded brows and a matching red lip
青紫双色|0|眼皮前段青蓝，后段雾紫，两色之间有一线留白|cyan and lilac across each lid separated by a narrow line of bare skin
玫瑰银点|2|玫瑰色眼影下缘有三颗银点，唇妆留出自然唇纹|three silver dots below rose shadow, fine natural lip lines visible`,
  ],
]
export type MakeupSet = {
  id: string
  kind: 'makeup'
  name: string
  group: string
  zh: string
  en: string
  keywords: string
  swatch: string[]
  base: number
  lip: number
}
const tones = ['#aa5d63', '#cc7461', '#ba4e66', '#ee6863', '#9f4437', '#b83761', '#a54229', '#ce1733']
export const makeupSets: MakeupSet[] = pages.flatMap(([group, eye, cheek, rows], groupNo) =>
  rows
    .trim()
    .split('\n')
    .map((row, index) => {
      const [name, tone, zh, en] = row.split('|')
      const id = 'MU' + String(8 * groupNo + index + 1).padStart(3, '0')
      const lip = Number(tone)
      return {
        kind: 'makeup',
        id,
        name,
        group,
        zh,
        en,
        keywords: en,
        base: [4, 1, 1, 3, 2, 5, 0, 7, 6, 6][groupNo],
        lip,
        swatch: [eye, cheek, tones[lip]],
      }
    }),
)
