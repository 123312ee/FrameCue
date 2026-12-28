/** Language-independent IDs are the indices of immutable catalogs. Append, do not reorder. */
export type Option = { name: string; zh: string; en: string }
function rows(text: string): Option[] {
  return text
    .trim()
    .split('\n')
    .map((line) => {
      const [name, zh, en] = line.split('|')
      if (!en) throw new Error('Incomplete catalog entry: ' + name)
      return { name, zh, en }
    })
}
export const faces = rows(`
清亮杏眼|小巧的鹅蛋脸，清亮杏眼，鼻尖秀气|a petite oval face, bright almond eyes and a delicate nose
柔和心形脸|柔和的心形脸，眼形圆润，眉峰舒展|a soft heart-shaped face, gently curved eyes and relaxed brows
清冷窄长脸|窄长脸，平直眉，眼形略长，下颌线利落|a slender oval face, straight brows, elongated eyes and a clean jawline
明朗高颧骨|颧骨略高，眉眼明朗，轮廓清晰|defined cheekbones with expressive eyes and a clean facial contour
小巧短鹅蛋脸|短鹅蛋脸，下巴小巧，唇峰柔和|a short oval face with a delicate chin and softly shaped lips
古典微扬眼|眉目舒展，眼尾微扬，脸侧向下自然内收|gently arched brows, slightly upturned eyes and a softly tapered jaw`)
export const hairs = rows(`
栗棕短发|栗棕齐颌短发微微内扣，薄刘海透出眉眼|a chin-length chestnut bob with softly turned ends and wispy bangs
棕色长卷|巧克力色长卷发偏分，发梢落在肩头|side-parted chocolate waves falling over the shoulders
黑长直|黑色直长发近中分，几缕碎发落在颊侧|center-parted straight black hair with fine strands by the cheeks
高马尾|深色高马尾，头顶蓬松，鬓边有碎发|a high dark ponytail with loose wisps at the temples
高丸子头|蜜糖棕高丸子头，发丝松松垂在耳前|a loose honey brown topknot with tendrils by the ears
黑色低髻|黑发低低挽于颈后，耳前留一缕弧形碎发|a low black chignon with a curved strand beside the ear`)
// A rear view and a tighter crop need their own wording. Keep those pieces with
// the full descriptions so the picker and the prompt use the same vocabulary.
export type BuildTraits = readonly [front: string, back: string, hips: string, legs: string]
export const buildTraits = [
  {
    name: '自然匀称',
    zh: ['身形自然匀称', '肩背放松，轮廓自然', '', ''],
    en: ['natural proportions', 'a relaxed shoulder line', '', ''],
  },
  {
    name: '修长纤细',
    zh: ['身形修长，手臂纤细', '肩背纤细，手臂修长', '', '双腿线条舒展'],
    en: ['a slender frame with slim arms', 'a narrow back and long arms', '', 'long, slender legs'],
  },
  {
    name: '运动健美',
    zh: ['肩背有力量，手臂线条清晰', '肩背结实，手臂线条清晰', '', '小腿有自然的肌肉线条'],
    en: [
      'an athletic build with strong shoulders and toned arms',
      'a strong back and toned arms',
      '',
      'defined calves',
    ],
  },
  {
    name: '自然曲线',
    zh: ['上围丰满，腰线自然内收', '肩背舒展，腰线自然内收', '臀线圆润，腰臀比例协调', '双腿纤细'],
    en: [
      'a curvy figure with a full bust and a gently tapered waist',
      'relaxed shoulders and a gently tapered waist',
      'rounded hips in proportion to the waist',
      'slender legs',
    ],
  },
  {
    name: '高挑曲线',
    zh: ['身姿高挑，肩颈修长，上围饱满', '身姿高挑，肩颈修长', '腰臀曲线柔和', '双腿修长'],
    en: [
      'a tall frame with a long neck and full bust',
      'a tall frame with a long neck',
      'a soft curve from waist to hips',
      'long legs',
    ],
  },
  {
    name: '小巧曲线',
    zh: ['身形小巧，肩线窄，上围饱满', '身形小巧，肩背窄而舒展', '腰线清晰，臀线圆润', '双腿匀称'],
    en: [
      'a petite adult frame with narrow shoulders and a full bust',
      'a petite adult frame with narrow shoulders',
      'a defined waist and rounded hips',
      'well-proportioned legs',
    ],
  },
  {
    name: '芭蕾身姿',
    zh: [
      '颈部修长，肩线舒展，手臂有舞者般的线条',
      '肩胛轮廓柔和，后颈修长',
      '腰胯线条流畅',
      '双腿修长有力',
    ],
    en: [
      'a dancer’s long neck, open shoulders and lean arms',
      'a long neck and softly defined shoulder blades',
      'a smooth line from waist to hips',
      'long, toned legs',
    ],
  },
  {
    name: '力量曲线',
    zh: ['肩臂结实，上围饱满，腰线清晰', '肩背有力，腰线清晰', '臀线饱满圆润', '大腿结实，小腿线条利落'],
    en: [
      'strong shoulders and arms, a full bust and a defined waist',
      'a strong back and a defined waist',
      'full, rounded hips',
      'strong thighs and sculpted calves',
    ],
  },
] as const
export function describeBuild(
  [front, back, hips, legs]: BuildTraits,
  frame = 1,
  rear = false,
  separator = ', ',
) {
  if (frame === 3) return ''
  return [rear ? back : front, frame !== 0 && hips, frame === 1 && legs].filter(Boolean).join(separator)
}
export const builds: Option[] = buildTraits.map(({ name, zh, en }) => ({
  name,
  zh: describeBuild(zh, 1, false, '，'),
  en: describeBuild(en),
}))
export const moods = rows(`
浅笑|闭唇浅笑，眼尾微弯|a warm closed-lip smile reaching the eyes
平静|双唇自然轻合，眉头放松，神情平静|calm, relaxed brows and lips lightly pressed together
大笑|笑时露出上齿，脸颊自然抬起|a spontaneous open smile and lifted cheeks
专注|目光专注，唇角放松|focused eyes and relaxed lips
清冷|眼神清冷，神情克制，双唇轻合|a cool, composed expression with closed lips`)
export const outfits = rows(`
橘红针织|橘红色短款罗纹开衫敞穿，棕色纽扣，内搭米白棉背心，配浅蓝高腰牛仔裤与窄皮带|an open vermilion ribbed cardigan with brown buttons over an ivory cotton tank, light-wash high-waisted jeans and a thin leather belt
鼠尾草衬衫|鼠尾草绿亚麻衬衫，袖口挽到小臂，衣摆收进奶油白百褶半裙|a sage green linen shirt with rolled cuffs, tucked into a cream pleated skirt
卡其风衣|卡其色双排扣风衣，大翻领，腰带在一侧打结，搭深色直筒裤|a belted camel trench with broad lapels, double buttons and dark straight trousers
网球套装|白色短袖网球翻领衫，藏蓝细条滚边，白色百褶运动裙裤和白球鞋|a white polo with narrow navy tipping, white pleated skort and court shoes
水洗牛仔|浅蓝水洗牛仔夹克，内搭白背心，配直筒牛仔裤|a faded indigo denim jacket over a white tank and straight cut jeans
绛红旗袍|绛红短袖立领旗袍，斜襟盘扣，一枝金色叶纹从肩头延伸到胸前|a burgundy short-sleeved high-collar qipao with diagonal knotted buttons and fine embroidered golden leaves`)
export const scenes = rows(`
晴日海岸|海滨步道，白色栏杆横向延伸，远处是碧蓝海面、低矮山岬和几片薄云|a seaside promenade with a white rail, sparkling turquoise water, a distant headland and wispy clouds
木调咖啡馆|临窗的木质咖啡馆，身后是暖色吧台、咖啡机和深色木架|a wood-paneled cafe with large windows, amber counter lighting and shelves in the background
雨夜街巷|雨后城市街巷，店铺暖灯映在深蓝色湿路面上，远处有零星散景|a rainy blue-hour alley with warm shop lights reflected in wet paving and distant bokeh
蓝色球场|露天蓝绿色网球场，白色边线斜穿地面，绿色围网外有一排树|a turquoise outdoor tennis court, diagonal white lines, a green fence and distant trees
街角花店|街角花摊，原色铁桶装着粉、橙、白色的鲜花，石板路向后延伸|a corner flower stall with buckets of cream, peach and blush flowers on a receding stone sidewalk
木格庭院|安静的中式庭院，深色木柱、素墙和木格窗，地面是浅灰石板|a quiet courtyard with dark wooden posts, a plaster wall, latticework and pale stone paving`)
export const lights = rows(`
晴日侧光|左上方的日光勾亮发梢，阴影里仍保留织物细节|sunlight from the upper left edging the hair, detailed fabric in the shadows
窗边柔光|左侧窗户透进柔光，眼中有一小片窗形反光，远处稍暗|soft window light from the left with a rectangular catchlight and subdued background
蓝调夜灯|冷蓝环境光保留暗部，一侧暖灯照亮人物轮廓|cool blue ambient fill with a warm accent from the side
午后直射|斜上方的阳光照亮轮廓，脚下投影方向一致，保留高光细节|directional afternoon sun with consistent shadows and preserved highlight detail
薄云漫射|云层过滤日光，脸部均匀柔和，材质纹理分明|diffuse overcast daylight, even soft skin tones and clear texture
树影暖光|侧后方暖光透过树叶，光斑落在背景，避开眼睛|warm backlight through leaves, dappled shadows on the background and clear eyes`)
export const styles = rows(`
手机随拍|朋友用手机后置 1× 镜头自然抓拍，肤质真实，发丝分明，轻微手机颗粒|a candid rear-camera phone photograph at 1×, natural skin texture, flyaway hairs and a hint of sensor grain
胶片日记|35 毫米彩色胶片质感，暖色高光、略淡的暗部与细微银盐颗粒|35mm color film, warm highlights, gently lifted blacks and delicate film grain
电影静帧|电影静帧质感，收敛饱和度，冷暖分离，环境留有叙事细节|a cinematic still with restrained saturation, warm-cool separation and environmental detail
时尚画报|时尚画报摄影，利落的轮廓，控制反光，强调服装纹理和裁剪|a fashion editorial with crisp contours, controlled reflections and tactile fabric
水彩插画|透明水彩插画，纸纹清楚，颜料边缘自然洇开，保留细线轮廓|a transparent watercolor illustration with paper texture, pigment blooms and delicate ink contours
黑白纪实|黑白纪实摄影，以明暗和织物纹理区分层次，细腻灰阶|monochrome documentary photography with fine gray tones, textures and layered contrast`)
export const frames = rows(`
半身|从头顶拍到髋部|a medium portrait from head to hips
全身|从头到脚完整入镜，鞋底下留少量地面|full length from head to toe with ground below the shoes
七分身|从头顶拍到膝下，避开关节裁切|a three-quarter portrait framed just below the knees
近景|近景拍到上胸，焦点落在双眼|a close portrait to the upper chest with focus on the eyes
大腿中段|从头顶拍到大腿中段，裁切避开指尖|mid-thigh portrait, fingertips clear of the crop`)
export const angles = rows(`
平视|镜头接近视线高度|at eye level
微俯拍|机位略高，镜头轻轻向下|a slightly elevated camera looking down
低机位|机位接近腰部高度，轻微仰拍|a low viewpoint near waist level, angled gently upward
垂直俯拍|正上方垂直俯拍，镜头与地面垂直|directly overhead with the lens perpendicular to the ground`)
export const heads = rows(`
看镜头|下巴放松，直视镜头|looking directly into the lens
轻歪头|头略偏向一肩，看向镜头|a slight head tilt toward one shoulder, looking into the lens
望向右侧|脸微转向画面右侧，目光跟随|face and gaze turned toward frame right
低头|下巴微收，视线自然落向下方|chin lowered and eyes looking down
仰头|下巴微抬，目光望向斜上方|chin lifted, looking upward
回眸|头部转回，视线越过肩侧看向镜头|looking back over one shoulder at the lens
望向左侧|脸微转向画面左侧，目光跟随|face and gaze turned toward frame left`)
export const torsos = rows(`
正面|双肩平稳面向镜头|shoulders facing the lens
微侧身|上身微侧，一侧肩膀更靠近镜头|the torso turned slightly with one shoulder nearer the camera
前倾|以髋部为轴稍向前倾，脊背舒展|leaning forward slightly from the hips
轻倚|肩背轻靠身侧的支撑面，身体微侧|slightly side-on, shoulder resting gently against a support
伸展|上身向一侧轻轻伸展，腰线形成柔和弧度|a gentle side stretch through the waist
转身|上身向远处转去，肩线与镜头形成斜角|turning away with shoulders diagonal to the lens`)
export const arms = rows(`
自然下垂|手臂放松下垂，手指略弯|arm hanging relaxed, fingers softly curved
轻拢头发|抬手到耳侧，指尖轻拢发丝，肘部朝外|elbow angled out, fingertips gathering hair by the ear
插袋|手指探入衣袋，拇指留在袋口|fingers slipped into a pocket with the thumb outside
扶腰|掌心贴腰，手肘朝外|hand resting on the waist, elbow out
向上挥手|抬肘挥手，掌心朝前，指间稍分开|elbow bent, waving with an open palm facing forward
抱臂|前臂横过腰腹，手轻搭在对侧手臂上|forearm across the waist, hand resting on the opposite arm
握持|手指环握把手，拇指抵住握把|fingers wrapped around a handle and thumb resting against it
托住|手掌由下方轻托物品，手腕保持自然|palm supporting the object from below with a relaxed wrist
背手|手臂向后收，手掌被躯干遮挡|arm behind the back, palm hidden by the torso
上举|手臂举至头顶上方，肘关节微屈|arm extended overhead with the elbow slightly bent
侧展|向外平展，掌心略向下|arm extended sideways, palm slightly down
搭膝|前臂向前自然垂落，手掌搭在膝上|forearm relaxed toward the knee with the hand resting on it
托腮|抬起前臂，指节轻托脸侧|forearm raised with knuckles gently supporting the cheek
轻搭肩头|一手伸向对侧肩头，指尖触及衣料|hand crossing toward the opposite shoulder, fingers touching fabric
向前递出|前臂向镜头伸出，手稳稳托住物品|forearm extended toward the camera, holding the object steady`)
export const legs = rows(`
自然站|双脚站稳，重心偏向一腿|standing with weight slightly shifted onto one leg
交叉点地|一脚承重，另一脚向前交叉点地|weight on one leg, the other toes crossing lightly in front
迈步|前脚跟刚落地，后脚脚跟离地|mid-stride, leading heel landing and rear heel raised
屈膝准备|双脚分开，双膝微屈，重心前移|feet apart with knees softly bent and weight forward
提脚跟|一腿承重，另一侧小腿向后抬起|one leg supporting the body, the other heel lifted backward
并膝坐|坐在稳固座椅上，双膝并拢，两脚落地|sitting on a firm chair with knees together, feet on the ground
侧坐|侧坐在椅边，双腿并向同一侧，脚踝相叠|seated at the edge of a chair with legs angled together and ankles crossed
翘腿坐|坐在长椅上，人物左膝叠在右膝上，左脚向画面左侧悬空，右脚在画面中部偏右踩实地面|seated on a bench with her left knee over her right, the raised foot hanging toward image left and the other foot planted just right of center
小跑|一脚蹬地，另一膝抬起，后脚离地|jogging with one knee forward and the back foot lifted
宽步站|双脚略宽于肩，膝盖放松|standing with feet slightly wider than shoulder width`)
export const props = rows(`
无道具|双手按动作自然放置|hands arranged naturally
白瓷杯|白瓷杯保持水平，杯沿低于下巴，杯壁与手指边界清楚|one white ceramic mug with its rim level below the chin, fingers outside the ceramic
透明伞|一把透明圆顶伞，伞轴靠肩侧竖直，伞骨从顶部放射，伞沿避开眼睛|one transparent dome umbrella, shaft upright beside the shoulder, radial ribs and rim above the eyes
网球拍|一支深色网球拍，拍框斜向外，拍线交叉清楚|one dark tennis racket angled outward with a visible string grid
花束|一束杏橙色和白色的花，牛皮纸包裹，花头朝上，茎部向下露出|one bouquet of apricot and cream flowers in kraft paper, blossoms up and stems visible below
书本|一本无字蓝色布面精装书，书脊完整，页边有层次|one blue clothbound book with a plain cover, intact spine and visible page edges
手机|一部深色手机，屏幕朝向人物，指尖绕过侧边|one dark phone with the screen facing the subject, fingers around the edge
小包|一只焦糖色皮革手提包，短提带受重力拉直|one caramel leather handbag, short handle taut under its weight
旁轴相机|一台银黑色旁轴相机停在胸前，镜头朝外，腕带自然垂下|one silver and black rangefinder held at chest level, lens facing out and wrist strap hanging
随行水瓶|一只浅蓝色透明运动水瓶，瓶盖拧紧，瓶身竖直，水面水平|one upright translucent blue bottle, closed cap and level waterline
篮球|一颗橙色篮球，黑色弧形接缝顺着球面延伸，球体低于下巴|one orange basketball below the chin, black seams curving over the surface
纸袋|一只米白牛皮纸袋，两根提绳绷紧成倒 V，袋底近乎水平|a cream kraft paper bag with two taut loop handles and a level base
折页地图|一张半展开的旅行地图，折痕向下弯曲，纸面只有淡色线路|one partly unfolded travel map with softly sagging folds and pale route lines
竹骨折扇|一把展开的浅青色折扇，竹制扇骨从同一枚扇钉向外放射，扇缘低于下巴|one open celadon folding fan below the chin, bamboo ribs radiating from a single pivot
登机箱|一只墨绿色小号登机箱竖在鞋旁，拉杆锁定，底部两只轮子贴地|an upright dark green carry-on with extended handle and wheels on the ground beside the feet
纸灯笼|一盏橘红色纸灯笼，提绳拉直，穗子向下，暖光透过竹篾|one vermilion paper lantern on a taut loop, tassel hanging vertically and a warm glow through the ribs
红苹果|一只带短梗的红苹果，果皮有自然高光，大小刚好落在掌心|one red apple with a short stem and a soft highlight, small enough to rest in one palm`)
export const hosiery = rows(`
沿用穿搭|沿用原有袜装|keep the existing hosiery
黑色薄丝|柔雾黑色薄款连裤袜，织面平整，亮度随腿部弧度自然变化|fine matte black tights with a subtle gradient along the leg
奶白细纹|奶白色细罗纹连裤袜，竖向纹理顺着腿部延伸|ivory tights with fine vertical ribs
石墨哑光|石墨灰不透色连裤袜，表面哑光|opaque graphite tights with a matte finish
咖色薄丝|浅咖啡色薄款丝袜，带柔和的缎面反光|fine mocha stockings with a soft satin sheen
黑色点点|黑色薄款连裤袜，均匀散布细小织点|black tights with a tiny woven dot pattern
蕾丝花纹|深灰色花纹连裤袜，蕾丝花枝纹沿小腿外侧延伸|charcoal tights with a lace vine motif along the outer calves
酒红丝绒|深酒红色丝绒连裤袜，顺光处稍亮|deep wine velvet tights with a soft nap
白色花边|一双象牙白短袜，罗口缀窄幅蕾丝花边|ivory ankle socks with a narrow lace cuff
灰色中筒|一双浅灰色中筒罗纹袜，袜口平贴小腿|light gray ribbed crew socks with flat cuffs
运动条纹|白色运动短袜，袜口织两道藏蓝细条纹|white sports socks with two slim navy stripes
素色裸腿|双腿自然肤色，未穿袜装|natural bare legs without hosiery`)
export const shoes = rows(`
沿用穿搭|沿用原有鞋履|keep the existing footwear
白色板鞋|米白色低帮系带板鞋，浅灰橡胶鞋底|cream lace-up sneakers with pale gray rubber soles
黑色玛丽珍|黑色漆皮玛丽珍鞋，圆头，脚背一条细扣带，低方跟|black patent Mary Janes with rounded toes, one strap and low block heels
芭蕾平底|香槟色芭蕾平底鞋，鞋面缀一枚小蝴蝶结|champagne ballet flats with small bows
尖头细跟|黑色缎面尖头高跟鞋，细跟，鞋口利落|pointed black satin pumps with slim heels
方头猫跟|酒红色方头猫跟鞋，浅口，细皮革后带|oxblood square-toe slingbacks with kitten heels
棕色乐福|焦糖棕色皮革乐福鞋，鞋面有一枚小金扣|caramel leather loafers with small golden buckles
系带短靴|黑色系带短靴，金属鞋眼，厚底带齿纹|black lace-up ankle boots with metal eyelets and lugged soles
棕色长靴|深栗棕色及膝长靴，皮革靴筒挺直，粗跟|chestnut knee-high boots with structured shafts and block heels
细带凉鞋|米金色细带凉鞋，两道窄带交叠，低跟|pale gold low-heeled sandals with narrow crossed straps
帆布高帮|藏蓝帆布高帮鞋，白色系带和橡胶包头|navy high-top canvas shoes with white laces and rubber toe caps
软面拖鞋|浅杏色软面家居拖鞋，鞋面有细密绗缝|soft apricot house slippers with fine quilted uppers
运动跑鞋|雾蓝拼白网面跑鞋，鞋跟有缓震厚底|mist blue and white mesh running shoes with cushioned heels`)
export const fabrics = rows(`
原面料|沿用原衣装材质|original fabric
轻雾薄纱|轻雾薄纱让轮廓若隐若现，重叠处颜色稍深|hazy voile with a faint silhouette and darker overlapping folds
半透雪纺|半透明雪纺，透光柔和，垂坠的褶线清晰|translucent chiffon with soft light transmission and fluid folds
花纹蕾丝|花纹蕾丝，花枝密织，花纹之间有透光的网眼|floral lace with dense threadwork and translucent open mesh between flowers
高透欧根纱|高透欧根纱，薄而挺括，边缘有细窄的折光|sheer organza with crisp folds and narrow highlights along the edges
全透网纱|透明细网纱，单层通透，细密网眼与包边清晰|transparent fine mesh with a clear single layer, visible weave and bound edges`)
export const coverings = rows(`
按原款|保留原有剪裁与内衬|original cut and lining
完整内衬|外层下面有完整的不透色内衬|a full opaque lining under the outer layer
局部拼接|局部拼接透光面料，衣身保留不透色底布|sheer inserts set into an opaque base garment
最小遮挡|只在胸部关键位置、裆部与臀部使用固定的不透明裁片，其余衣片采用透光面料|secure opaque panels fully cover the bust points, pelvis and seat, with a sheer overlay elsewhere`)
export const panels = rows(`
自动|衣片|panels
肩袖|肩部与袖片|shoulder and sleeve panels
侧腰|侧腰拼片|side waist panels
后背|后背衣片|back panels
下摆|下摆外层|outer hem
外罩|独立外搭罩衫|separate overshirt`)
export const ratios = ['3:4', '9:16', '1:1', '4:5', '3:2'] as const
export const fields = {
  face: faces,
  hair: hairs,
  build: builds,
  mood: moods,
  outfit: outfits,
  scene: scenes,
  light: lights,
  style: styles,
  frame: frames,
  angle: angles,
  head: heads,
  torso: torsos,
  left: arms,
  right: arms,
  legs,
  prop: props,
  hosiery,
  shoes,
  fabric: fabrics,
  cover: coverings,
  panel: panels,
}
export type Part = keyof typeof fields
export const partNames: Record<Part, string> = {
  face: '外形',
  hair: '发型',
  build: '体态',
  mood: '表情',
  outfit: '穿搭',
  scene: '场景',
  light: '光线',
  style: '风格',
  frame: '景别',
  angle: '机位',
  head: '头部与视线',
  torso: '躯干',
  left: '画面左侧手臂',
  right: '画面右侧手臂',
  legs: '腿部与重心',
  prop: '道具',
  hosiery: '袜装',
  shoes: '鞋履',
  fabric: '材质透度',
  cover: '内衬范围',
  panel: '透光位置',
}
export const actionParts = ['head', 'torso', 'left', 'right', 'legs', 'prop'] as const
export type Parts = Record<Part, number>
export function pose(
  name: string,
  group: string,
  head: number,
  torso: number,
  left: number,
  right: number,
  legs: number,
  prop = 0,
) {
  return { name, group, parts: { head, torso, left, right, legs, prop } }
}
export const poses = [
  pose('迎风拢发', '站姿', 1, 1, 2, 1, 0),
  pose('双手捧杯', '坐姿', 0, 2, 6, 7, 5, 1),
  pose('撑伞仰望', '站姿', 4, 1, 6, 0, 1, 2),
  pose('网球接发', '动态', 2, 2, 6, 6, 3, 3),
  pose('低头捧花', '站姿', 3, 1, 7, 6, 0, 4),
  pose('倚柱抱臂', '站姿', 5, 3, 5, 5, 1),
  pose('背手浅笑', '站姿', 1, 2, 8, 8, 0),
  pose('单手扶腰', '站姿', 0, 1, 3, 0, 1),
  pose('回身侧望', '站姿', 5, 5, 0, 13, 0),
  pose('展臂迎风', '动态', 4, 0, 10, 10, 9),
  pose('迈步招手', '动态', 0, 1, 0, 4, 2),
  pose('跑步热身', '动态', 6, 2, 3, 4, 8),
  pose('举手伸展', '动态', 4, 4, 9, 9, 9),
  pose('俏皮抬腿', '动态', 1, 1, 10, 4, 4),
  pose('交叠双腿', '坐姿', 2, 1, 11, 0, 7),
  pose('侧坐托腮', '坐姿', 0, 2, 12, 11, 6),
  pose('手持书本', '坐姿', 3, 2, 7, 7, 5, 5),
  pose('递来咖啡', '坐姿', 0, 2, 11, 14, 6, 1),
  pose('查看手机', '站姿', 3, 1, 3, 6, 0, 6),
  pose('提包散步', '动态', 6, 1, 6, 0, 2, 7),
  pose('并膝正坐', '坐姿', 0, 0, 11, 11, 5),
  pose('举拍发球', '动态', 4, 4, 9, 6, 9, 3),
  pose('单臂揽花', '站姿', 1, 1, 6, 1, 1, 4),
  pose('轻倚看书', '坐姿', 3, 1, 7, 11, 7, 5),
]
export const presets = [
  { name: '海风拂面', pose: 0, frame: 0, mood: 0 },
  { name: '窗边咖啡', pose: 1, frame: 0, mood: 0 },
  { name: '雨夜街灯', pose: 2, frame: 0, mood: 1 },
  { name: '球场午后', pose: 3, frame: 1, mood: 3 },
  { name: '花店漫步', pose: 4, frame: 0, mood: 0 },
  { name: '庭院光影', pose: 5, frame: 0, mood: 1 },
]
export const propArms: [[number, number], ...[number, number][]] = [
  [0, 0],
  [6, 7],
  [6, 0],
  [6, 6],
  [7, 6],
  [7, 7],
  [0, 6],
  [6, 0],
  [6, 7],
  [6, 0],
  [7, 7],
  [6, 0],
  [6, 6],
  [6, 0],
  [6, 0],
  [6, 0],
  [7, 0],
]
