/** Compact bilingual fabric library. Each row is a distinct textile or
 * surface treatment, with a cue a photographer could actually see. */
export type Surface = {
  id: string
  name: string
  en: string
  zhDetail: string
  enDetail: string
  group: string
  weave: string
}
function book(group: string, data: string): Surface[] {
  return data
    .trim()
    .split('\n')
    .map((line) => {
      const [id, weave, name, en, zhDetail, enDetail] = line.split('|')
      return { id, name, en, zhDetail, enDetail, group, weave }
    })
}
export const closetMaterials: readonly Surface[] = [
  ...book(
    '棉麻',
    `
cotton|plain|精梳棉|combed cotton|绵细哑光，弯折处有浅皱|fine matte grain and soft creases
poplin|pin|棉府绸|cotton poplin|紧密横纹，硬折边留下一线亮光|tight crosswise ribs and luminous crease edges
oxford|check|牛津纺|Oxford cloth|双色纱交成细小方点|two-tone basket weave
gauze|net|双层棉纱|double cotton gauze|松软纱格压出不规则细皱|an airy checked weave with a crinkled surface
muslin|plain|细平布|cotton muslin|干爽平纹，边缘轻微起毛|dry plain weave with a faint nap at the edges
batik|petal|蜡染棉|batik cotton|留白处可见蜡裂留下的细纹|hairline dye cracks in the reserved motifs
madras|check|马德拉斯棉|Madras cotton|细彩格沿斜裁片转换方向|small colorful checks turning on bias panels
seersucker|stripe|泡泡纱|seersucker|起泡竖条和平纹交错|alternating puckered and smooth stripes
pique|dot|珠地棉|piqué cotton|蜂巢颗粒整齐，布面略厚|even honeycomb dimples on a substantial fabric
flannel|soft|绒布|brushed flannel|棉绒把高光散成柔和雾面|a brushed nap diffusing highlights
voile|net|棉巴里纱|cotton voile|细薄纱线轻叠，褶底稍暗|fine yarns and soft shadows where folds overlap
linen|linen|亚麻|flax linen|竹节状粗细经纱，压出自然折痕|slubs and dry angular creases
ramie|linen|苎麻|ramie|纤维略亮，转折有纸张般硬度|faintly lustrous, crisp papery folds
hemp|linen|大麻布|hemp canvas|粗节纤维，磨边处较浅|coarse irregular fibers and pale abraded edges
flaxblend|linen|棉麻混纺|linen cotton|干爽颗粒和圆钝折纹|dry flecks and soft rounded creases
bamboo|plain|竹粘胶|bamboo viscose|轻柔下坠，曲面呈低调柔光|fluid drape with a quiet glow on curves
`,
  ),
  ...book(
    '丝缎',
    `
satin|gloss|缎面|satin|宽亮带沿褶线滑入暗部|broad ribbons of light across deep folds
silk|silk|真丝|mulberry silk|细腻珠光沿悬垂褶线移动|pearly light following fluid folds
charmeuse|gloss|素绉缎|silk charmeuse|正面镜亮，卷边背面呈细哑光|a luminous face and a matte crepe reverse
crepe|dot|双绉|crepe de Chine|细小砂纹打散反光，垂坠柔软|fine pebbles diffusing light over soft folds
georgette|net|乔其纱|georgette|微皱颗粒，叠层含蓄透光|a crinkled grain with softly translucent layers
taffeta|silk|塔夫绸|taffeta|硬挺折面明暗分明|crisp folds alternating bright and shadowed planes
shantung|linen|野蚕丝|shantung|横向粗节映出细碎亮点|crosswise slubs catching small glints
moire|water|云纹绸|silk moiré|随视角变换水波暗纹|undulating watermarks changing with angle
habotai|silk|电力纺|habotai silk|轻薄平纹呈朦胧光晕|featherweight plain weave with a soft halo
brocade|petal|织锦|silk brocade|浮起的花纹在侧光下投出细影|raised motifs casting tiny shadows in side light
damask|petal|暗花缎|damask|花纹和底布交替反射同色光|tone-on-tone motifs alternating matte and lustrous
duchesse|gloss|公爵缎|duchesse satin|厚实平整，弧面有宽阔高光|structured weight with broad polished highlights
jacquard|petal|提花|jacquard|经纬浮线勾出有厚度的图案|raised woven patterns with dimensional edges
pongee|plain|绢纺|silk pongee|细匀平纹反射温润|fine even weave with a mellow luster
velvet|soft|丝绒|silk velvet|短绒随方向浮出深浅色带|directional pile shifting between rich tones
`,
  ),
  ...book(
    '针织',
    `
jersey|plain|棉汗布|cotton jersey|细密线圈随身体弯曲|fine loops curving with movement
rib|rib|罗纹针织|rib knit|竖向凹凸纹在拉伸处变宽|vertical ribs spreading under tension
cable|rope|绞花针织|cable knit|交织绳纹投下柔软细影|twisted cables casting soft shadows
crochet|net|钩针编织|crochet|钩花之间有均匀小孔|small open spaces between crocheted loops
boucle|dot|圈圈纱|bouclé|不同大小的卷圈浮出表面|varied loops standing proud of the surface
intarsia|check|嵌花针织|intarsia knit|色块边缘可见接色针脚|interlocked stitches along color-block boundaries
knit|rib|细针织|fine knit|细密针路在转折处轻微起伏|compact stitches lifting subtly at folds
mohair|soft|马海毛|mohair|纤长绒毛在逆光处形成轮廓|long fibers making a wispy rim in backlight
cashmere|soft|羊绒|cashmere|绒面细密，折线圆润蓬松|a dense soft bloom and rounded folds
merino|rib|美利奴毛|merino knit|细纱针路清晰，布面回弹|fine resilient wales in soft wool
cardigan|rib|双罗纹|interlock knit|结实双层，翻边仍显平滑|smooth stable double-knit edges
terry|dot|毛圈布|French terry|平整外侧，翻边露出细小线圈|a smooth face with looped turned edges
scuba|plain|空气层|scuba knit|夹层挺括，撑起干净弧线|spongy thickness holding rounded contours
modal|plain|莫代尔|modal jersey|细软垂坠，边缘弯卷|soft drape with a slight curl along edges
chenille|soft|雪尼尔|chenille|毛羽成束，随织纹反射斑驳柔光|tufted yarns catching mottled light
`,
  ),
  ...book(
    '薄纱与花边',
    `
chiffon|net|雪纺|chiffon|透光柔和，叠褶轮廓清晰|diffused light and slender layered folds
organza|silk|欧根纱|organza|挺括透光，折边亮成细线|crisp translucent folds with bright narrow edges
tulle|net|软纱|soft tulle|细网分层，边缘如雾|fine layered netting with misty edges
mesh|net|细网纱|micro mesh|孔眼随弧度轻微拉长|minute openings elongating around curves
lace|petal|花枝蕾丝|floral lace|花瓣密织，花枝之间为小网眼|dense petals over a fine open net
guipure|petal|水溶花边|guipure lace|凸起花片由细线桥相连|raised motifs connected by thread bridges
chantilly|petal|尚蒂伊花边|Chantilly lace|纤细睫毛边映出浅浅花影|fine eyelash edges and delicate floral shadows
eyelet|dot|镂绣棉|eyelet cotton|小圆孔沿花茎排开，边缘锁线|embroidered holes with bound edges
net|net|菱格网|diamond net|菱格结点沿斜线排列|diagonal rows of knotted diamonds
swiss|dot|植绒点纱|Swiss dot veil|浮点排在薄纱表面|raised dots on a gauzy ground
crystal|gloss|闪光纱|iridescent gauze|随角度闪出冷暖细光|iridescent glints shifting from warm to cool
`,
  ),
  ...book(
    '呢料与斜纹',
    `
denim|twill|牛仔布|denim|斜向经纹在缝边处磨白|diagonal grain with faded seam edges
selvedge|twill|赤耳牛仔|selvedge denim|布边留一道红线，直立折痕深|a red tracer along a stiff denim edge
chambray|linen|青年布|chambray|白纬纱透出浅色细点|white weft specks through a colored warp
twill|twill|棉斜纹|cotton twill|斜向细棱，压线处阴影稳定|diagonal ridges and defined pressed lines
gabardine|twill|华达呢|gabardine|陡密斜纹，折边平直|steep close twill with crisp edges
canvas|linen|帆布|cotton canvas|粗平纹撑出平整块面|coarse plain weave holding flat planes
cord|rib|灯芯绒|corduroy|平行绒沟明暗交替|parallel velvet wales alternating light and shade
wool|soft|精纺羊毛|worsted wool|细密哑光，压褶挺括|compact matte surface with sharp pressed creases
tweed|check|粗花呢|tweed|混色纱线浮出不规则彩点|flecks of color among rough twisted yarns
houndstooth|check|千鸟格呢|houndstooth|深浅犬牙格交错排列|interlocking broken checks
herringbone|twill|人字呢|herringbone wool|斜纹反向形成细长人字|slender chevrons formed by reversing the twill
felt|soft|羊毛毡|wool felt|无明显经纬，切边厚实|dense unstructured fibers at raw edges
overcoat|soft|双面呢|double-faced wool|两层贴合，折边厚而圆|rounded thick edges with two smooth faces
plaid|check|格纹毛料|wool plaid|色纱经纬在交点处叠深|crossed bands deepening at intersections
cordura|linen|耐磨织物|ballistic nylon|高密粗格，受力处起硬褶|a rugged grid with stiff tension folds
`,
  ),
  ...book(
    '皮革与户外',
    `
leather|silk|细纹皮革|grained leather|细小颗粒在转折处收紧|pebbled grain bunching at bends
patent|gloss|漆皮|patent leather|高对比镜面光沿边缘流动|mirror-bright edges against deep shadows
suede|soft|麂皮绒|suede|磨砂短绒保留手扫痕迹|fine brushed nap holding tonal sweep marks
nappa|silk|纳帕皮|nappa leather|柔软细滑，转折处形成薄褶|buttery grain with fine creases
croc|check|压纹皮革|embossed leather|规则鳞片压纹带亮边|scale embossing with polished edges
sherpa|dot|羊羔绒|sherpa fleece|绒面聚成柔软小团|dense clusters of curled fleece
puffer|quilt|绗缝羽绒|quilted down|夹层在车线两侧鼓起|puffed channels meeting at recessed seams
nylon|silk|尼龙|woven nylon|轻微皱折呈碎亮光斑|small shifting glints across light crinkles
ripstop|check|防撕裂布|ripstop|加强纱组成细密方格|a fine grid of reinforcing yarn
poly|plain|速干布|wicking polyester|排汗细孔，低光泽平滑面|tiny vents across a low-sheen surface
stretch|plain|弹力布|stretch jersey|弯曲处均匀贴合，反光平滑|even tension and smooth reflections
swim|silk|双层泳布|lined swim fabric|密实弹力纱，湿润时仍不透|compact stretch yarns remaining opaque when wet
fleece|soft|摇粒绒|polar fleece|蓬松绒粒吸收大部分光线|fluffy tufts absorbing most of the light
rubber|plain|橡胶|rubber|柔弹表面有哑光模压纹|flexible matte surface with molded lines
wind|silk|涂层防风布|coated shell|冷色窄反光沿折缝转向|cool narrow glints turning at folds
`,
  ),
  ...book(
    '首饰与辅料',
    `
silver|metal|银饰|polished silver|细边缘映出冷白高光|cool white glints at the edges
gold|metal|金饰|yellow gold|暖金倒影沿弧面弯曲|warm golden reflections following curves
brass|metal|黄铜|antique brass|磨旧凹处颜色偏深|darkened recesses in worn brass
pearl|gloss|珍珠|mother-of-pearl|珠光由柔白渐变为浅粉|pearly overtones from ivory to pale pink
glass|gloss|彩釉玻璃|colored glass|边缘折出深浅叠色|refraction deepening color at edges
acetate|gloss|醋酸板材|polished acetate|亮面边角微圆，显出板材厚度|polished rounded edges revealing thickness
straw|linen|草编|woven straw|粗细交织的天然草纤维|interlaced natural fibers of varied widths
rattan|check|藤编|woven rattan|弯曲藤条压出立体格纹|arched canes in an open basket weave
gem|gloss|切面水晶|faceted crystal|小切面出现锐利闪点|sharp flashes across tiny facets
sequin|dot|亮片|sequined cloth|圆片交错闪出点状高光|flecks of light on overlapping discs
bead|dot|珠绣|bead embroidery|凸起小珠勾出闪光线条|rows of raised glistening beads
metallic|metal|金属丝织物|lamé|褶皱处反射金属细光|metallic threads sparkling on folds
wood|linen|木质|polished wood|打磨边缘透出天然顺纹|natural grain along polished edges
`,
  ),
]
export const materialsById = new Map(closetMaterials.map((f) => [f.id, f]))
export const fabric = (id: string) => materialsById.get(id) ?? closetMaterials[0]

/** Hex values are always the rendering source of truth. Free colors retain
 * their hex and get a nearby human-readable color for prompt adapters. */
export const palette = [
  ['#21232b', '墨黑', 'ink black', '黑 black'],
  ['#fffdf6', '雪白', 'soft white', '白 white'],
  ['#f3e7ce', '象牙白', 'ivory', '米白 奶白 cream white'],
  ['#adb2ba', '银灰', 'silver gray', '灰 silver grey gray'],
  ['#7a8187', '岩灰', 'slate gray', '石灰 slate'],
  ['#43424b', '炭灰', 'charcoal', '深灰 charcoal'],
  ['#c7ac89', '浅驼', 'camel', '卡其 khaki camel'],
  ['#a47153', '焦糖棕', 'caramel brown', '棕 棕色 brown'],
  ['#5d392f', '栗棕', 'chestnut', '深棕 chocolate'],
  ['#ee6047', '珊瑚橘', 'coral orange', '橙 橙色 orange'],
  ['#b62838', '朱红', 'crimson', '红 大红 red'],
  ['#782435', '酒红', 'wine red', '绛红 burgundy'],
  ['#eab0ac', '藕粉', 'dusty pink', '粉 粉色 pink'],
  ['#ee80a6', '莓粉', 'berry pink', '玫红 玫粉'],
  ['#d7ba85', '香槟金', 'champagne gold', '金 gold'],
  ['#f0cc63', '蜂蜜黄', 'honey yellow', '黄 yellow'],
  ['#d39951', '琥珀', 'amber', '姜黄 琥珀色'],
  ['#b5be8c', '橄榄绿', 'olive green', '橄榄 olive'],
  ['#97b39f', '鼠尾草绿', 'sage green', '浅绿 sage'],
  ['#32604b', '松绿', 'pine green', '绿 墨绿 green'],
  ['#7cbeb9', '湖绿', 'lagoon teal', '青 青绿 teal'],
  ['#21657a', '孔雀蓝', 'peacock blue', '蓝绿 peacock'],
  ['#b8d2e7', '雾蓝', 'mist blue', '淡蓝 浅蓝 sky'],
  ['#729dc0', '水洗蓝', 'washed blue', '牛仔 denim'],
  ['#35568c', '钴蓝', 'cobalt blue', '蓝 宝蓝 blue'],
  ['#263853', '藏蓝', 'navy', '深蓝 navy'],
  ['#c8b4d7', '浅紫', 'lavender', '淡紫 lavender'],
  ['#856699', '鸢尾紫', 'iris violet', '紫 purple'],
  ['#63364e', '梅紫', 'plum', '深紫 plum'],
  ['#de9374', '杏橙', 'apricot', '杏 杏色 apricot'],
] as const
export const validHex = (s: unknown): s is string => typeof s === 'string' && /^#[0-9a-f]{6}$/i.test(s)

// Catalogue names sometimes have a more precise shade than the nearest palette
// chip. Read only a leading colour, never recolour the trim, print or lining.
const catalogueShades = [
  '水洗浅蓝 清晨纯白 睡莲浅蓝 雪夜奶白 鼠尾蓝 牛乳色 黑曜石 红酒 牛奶白 薄荷绿 薄荷 玫瑰粉',
  '栀子白 羊脂白 灰粉 雾蓝 烟蓝 蓝灰 灰蓝 黑茶 黑巧 黑咖 墨色 浅杏 杏仁 葡萄紫 晨蓝 芭蕾粉',
  '薄米白 夜蓝 燕麦白 石墨 可可 灰雾 深可可 靛青 夜墨 豆沙粉 奶油白 丹宁蓝 藕荷 香槟 燕麦',
  '象牙 奶油 裸杏 酒渍红 豆沙 薄桃粉 裸粉 烟紫 勃艮第 芥末黄 靛蓝 暗莓 玫粉 灰雾 胡桃棕',
  '红棕 干花粉 杏桃 玫瑰茶 黑樱桃 玫瑰雾 丁香雾 藕褐 杏色 靛青 枣红 薄荷青 骨白 浅金',
]
  .join(' ')
  .split(' ')
const shadeZh = new RegExp(
  '^(?:一件|一条|一袭)?(?:' +
    [...new Set([...palette.map((c) => c[1]), ...catalogueShades])]
      .sort((a, b) => b.length - a.length)
      .join('|') +
    '|(?:浅雾|水洗|浅水|浅米|雾霾|冬青|[栗浅深雾纯亮烟暖冷中粉酒米墨炭湖松藏乳天雪奶杏梅茶冰漆裸晨夜醇暮海苔莓玫])?[黑灰白蓝粉紫棕橙红黄绿金银驼褐青])色?',
)
const shadeEn = new RegExp(
  '^(?:(?:a|an|the)\\s+)?' +
    '(?:(?:milky|milk|pale|dusty|ice|soft|warm|off|washed|slate|light|dark|mid|smoky|smoke|bright|forest|powder|sky|wine|mist|navy|ink|midnight|heather|ballet|gardenia|holly|morning|snow|black|silver|caramel|coral|honey|olive|sage|pine|lagoon|peacock|cobalt|iris|berry)[ -])?' +
    '(?:blue-gr[ae]y|white|ivory|silver|cream|ecru|blue|black|brown|gr[ae]y|purple|violet|green|red|pink|golden|gold|orange|peach|teal|burgundy|plum|charcoal|yellow|khaki|lavender|beige|champagne|navy|chestnut|camel|tan|pastel|taupe|apricot|slate|mint|crimson|ink|oat|blush|lilac|graphite|espresso|vermilion|porcelain|rose|midnight|ruby|almond|obsidian|cocoa|chocolate|cherry|coffee|walnut|vanilla|[a-z]+-colou?red)\\b[ -]*',
  'i',
)
const trimOrPattern =
  /^(?:属|线|环|扣|底|边|缝|箔|笔|结|带扣|玉兰|果领|白条纹|白拼|花枝|细边|细滚条|竹|杏|桃后缝|牡丹|蔷薇|piping|trim|buttons?|clasp|chain|lining|stitching|spray|flower spray|stripes?|prints?|buckle|embroidery)/i
export function primaryShade(name: string, zh: boolean) {
  const shade = (zh ? shadeZh : shadeEn).exec(name)?.[0]
  if (!shade) return
  const rest = name.slice(shade.length).trimStart()
  if (!rest || trimOrPattern.test(rest)) return
  return { shade: shade.trim(), rest }
}
export function resolveColor(raw: string): string | undefined {
  const value = raw.trim().toLowerCase()
  if (/^#[0-9a-f]{6}$/i.test(value)) return value
  if (/^#[a-f0-9]{3}$/i.test(value)) return '#' + [...value.slice(1)].map((n) => n + n).join('')
  const name = value.replace(/色$/, '')
  return palette.find(
    (c) => c[1] === name || c[2] === name || c[3].split(' ').includes(name) || c[1] === value,
  )?.[0]
}
export function colorName(color: string, lang: 'zh' | 'en' | 'sd' = 'zh') {
  const exact = palette.find((c) => c[0] === color)
  if (exact) return exact[lang === 'zh' ? 1 : 2]
  const [r, g, b] = rgb(color)
  const distance = (hex: string) => {
    const [x, y, z] = rgb(hex)
    return 2 * (r - x) ** 2 + 4 * (g - y) ** 2 + 3 * (b - z) ** 2
  }
  let closest: (typeof palette)[number] = palette[0]
  for (const c of palette) if (distance(c[0]) < distance(closest[0])) closest = c
  return closest[lang === 'zh' ? 1 : 2]
}
export function rgb(hex: string) {
  const n = validHex(hex) ? parseInt(hex.slice(1), 16) : 0
  return [n >>> 16, (n >>> 8) & 255, n & 255]
}
