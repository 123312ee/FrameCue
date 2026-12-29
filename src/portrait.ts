import { makeupSets } from './makeup.ts'
import type { Language, Recipe } from './engine.ts'

const list = (name: string, zh: string, en: string) => {
  const words = zh.split('|'),
    translations = en.split('|')
  if (words.length !== translations.length) throw Error(name + ' translations incomplete')
  return { name, words, translations }
}
export const traits = {
  shape: list(
    '脸型',
    '窄鹅蛋脸，下颌线流畅|小巧心形脸，下巴微收|修长椭圆脸，颧骨轻微起伏|短鹅蛋脸，下巴圆润|柔和菱形脸，颧弓清晰|下颌利落的窄方脸|瓜子脸，面颊自然内收|椭圆脸，面中饱满',
    'a narrow oval face and smooth jaw|petite heart-shaped face, tapered chin|long oval face, subtle cheekbones|short oval face, gently rounded chin|soft diamond-shaped face and defined cheekbones|a narrow angular face with a neat jaw|tapered cheeks and narrow chin|oval face with full mid-cheeks',
  ),
  eye: list(
    '眼形',
    '杏仁眼，眼尾微扬|内双眼皮，眼形偏长|圆杏眼，眼尾平缓|狭长丹凤眼|偏圆的下垂眼|眉眼舒展，双眼轮廓清晰|眼尾向上挑的猫眼|细长单眼皮',
    'almond eyes with subtly lifted corners|long eyes, subtle double folds|rounded almond eyes with level outer corners|long upturned eyes|rounded eyes with downturned corners|open brows and clearly defined eyes|catlike eyes with upswept outer corners|fine elongated monolid eyes',
  ),
  iris: list(
    '瞳色',
    '深咖色虹膜|茶色瞳孔|栗棕瞳色|榛褐色虹膜|灰绿色虹膜|琥珀色眼睛',
    'deep coffee irises|tea brown eyes|chestnut brown eyes|hazel irises|gray-green irises|amber eyes',
  ),
  brow: list(
    '眉形',
    '平直淡眉|自然野生眉|眉尾微挑|细长柳叶眉|弧形月牙眉|轻柔雾眉',
    'straight light brows|naturally textured brows|lifted brow tails|long delicate brows|curved brows|soft powder brows',
  ),
  nose: list(
    '鼻型',
    '鼻梁清直，鼻尖小巧|鼻梁柔和，鼻翼窄|高鼻梁，鼻尖略翘|鼻头圆而小|鼻梁纤细，鼻尖柔和',
    'straight bridge and petite nose tip|soft bridge and narrow nostrils|high bridge and slightly raised nose tip|small rounded nose tip|fine bridge with a soft tip',
  ),
  lips: list(
    '唇形',
    '唇峰柔和，下唇稍厚|唇线清楚，唇峰精致|嘴角微翘|柔软饱满的唇形|薄而自然的唇线|圆弧形唇峰',
    'soft Cupid’s bow and fuller lower lip|defined lip line and fine Cupid’s bow|slightly upturned mouth corners|soft full lips|fine natural lip line|gently curved Cupid’s bow',
  ),
  lip: list(
    '唇色',
    '豆沙色柔雾唇|裸杏色唇彩|低饱和玫瑰色|珊瑚粉色水光唇|复古红棕|淡莓果色|红茶色唇釉|正红色哑光唇',
    'soft matte dusty rose lips|nude apricot gloss|muted rose lips|glossy coral pink lips|vintage brick-red lips|pale berry lips|tea-red lip stain|matte crimson lips',
  ),
  skin: list(
    '肤色',
    '透亮中性浅肤色|冷调瓷白肤色|暖调象牙色肌肤|自然小麦色|暖蜜色肌肤|橄榄色底调|微晒的古铜色',
    'light neutral complexion|cool porcelain skin|warm ivory skin|wheat-toned skin|warm honey skin|olive undertone|sun-kissed bronze skin',
  ),
  detail: list(
    '皮肤细节',
    '面颊带少许雀斑|鼻翼和脸颊可见细小毛孔|眼下保留很淡的自然阴影|眼尾有一颗细小的痣|脸颊泛淡粉色|T 区有细小反光',
    'subtle freckles on the cheeks|visible pores near the nose and cheeks|faint natural under-eye shadows|one small beauty mark at the outer eye corner|faint pink flush in the cheeks|subtle highlights on the T-zone',
  ),
  makeup: list(
    '妆容',
    '清透底妆，细眼线|淡粉腮红，纤长睫毛|棕色眼影，哑光底妆|低饱和韩系水光妆|自然素颜感|复古眼线和立体修容|浅杏色眼妆，微闪香槟色高光|烟熏眼妆，眉骨留亮',
    'sheer base and fine eyeliner|pink blush and long lashes|brown eyeshadow and matte foundation|muted Korean dewy makeup|bare-faced natural look|vintage eyeliner and sculpted cheeks|apricot shadow with subtle champagne highlights|smoky eye makeup and highlighted brow bone',
  ),
  tint: list(
    '发色',
    '自然黑|蓝黑色|茶棕色|栗棕色|深咖色|浅亚麻色|奶茶色|暖红棕色|雾灰棕色|黑茶渐变色|冷铂金色|烟粉色',
    'natural black|blue-black|tea brown|chestnut|espresso|light flaxen|milk tea brown|warm auburn|ash brown|black to tea brown ombré|platinum blonde|dusty pink',
  ),
  bangs: list(
    '刘海',
    '轻薄空气刘海|法式八字刘海|齐眉碎刘海|斜分长刘海|齐切短刘海|中分露额，鬓边留少量碎发|露额无刘海',
    'airy fringe|curtain bangs|wispy brow-length bangs|long side-swept bangs|cropped blunt bangs|center part and fine temple wisps|swept back from an open forehead',
  ),
  height: list(
    '身高',
    '约 155 厘米|约 160 厘米|约 163 厘米|约 166 厘米|约 169 厘米|约 172 厘米|约 175 厘米|约 180 厘米',
    'about 155 cm tall|about 160 cm tall|about 163 cm tall|about 166 cm tall|about 169 cm tall|about 172 cm tall|about 175 cm tall|about 180 cm tall',
  ),
  shoulder: list(
    '肩颈',
    '肩线平直，颈线舒展|肩膀窄，斜方肌线条柔和|自然溜肩，颈线修长|肩部略宽，背部挺拔|锁骨轻微可见',
    'level shoulders and an open neckline|narrow shoulders and soft trapezius contours|sloping shoulders and a long neck|broad shoulders and upright back|subtly visible collarbones',
  ),
  waist: list(
    '身形细节',
    '胸腰曲线自然，腰线清楚|上身丰满，腰部纤细|胸廓窄，腰部线条平直|腰线略高，腹部紧实|肩腰比例协调',
    'natural bust-to-waist curve and defined waist|full bust and a slender waist|narrow ribcage and a straight waist|high waistline with a toned abdomen|balanced shoulder-to-waist proportions',
  ),
  legs: list(
    '下身比例',
    '臀部线条圆润，双腿纤细|腿部修长，膝踝线条分明|臀腿轮廓紧致，肌肉线条自然|小腿线条柔和|髋部较窄',
    'rounded hips and slim legs|long legs with defined knees and ankles|toned hips and legs with natural muscle definition|soft calf contours|narrow hips',
  ),
}
export type Trait = keyof typeof traits
export type Portrait = Partial<Record<Trait, number>>
export const traitNames = Object.keys(traits) as Trait[]
export function readPortrait(obj: unknown): Portrait | undefined {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw Error('人物细节格式无效')
  const out: Portrait = {}
  for (const [name, index] of Object.entries(obj)) {
    const k = name as Trait
    if (
      !Object.hasOwn(traits, k) ||
      !Number.isInteger(index) ||
      index < 0 ||
      index >= traits[k].words.length
    )
      throw Error('未知的人物细节')
    out[k] = index
  }
  return Object.keys(out).length ? out : undefined
}
export function portraitPart(r: Recipe, lang: Language, visible: boolean, eyes: boolean) {
  const choice = r.portrait || {},
    zh = lang === 'zh'
  const word = (k: Trait) =>
    choice[k] != null ? traits[k][zh ? 'words' : 'translations'][choice[k]!] : ''
  const join = (...a: string[]) => a.filter(Boolean).join(zh ? '，' : ', ')
  // A feature overrides the corresponding group rather than appending
  // contradictory eye shapes, colors or body proportions to the defaults.
  const art =
    visible && r.styling?.makeup ? makeupSets.find((v) => v.id === r.styling!.makeup) : undefined
  const features = visible
    ? join(
        word('shape'),
        eyes ? word('eye') : '',
        eyes ? word('iris') : '',
        word('brow'),
        word('nose'),
        word('lips'),
        art ? '' : word('lip'),
        word('skin'),
        word('detail'),
        art ? art[zh ? 'zh' : 'en'] : word('makeup'),
      )
    : ''
  const proportion = join(
    r.parts.frame === 1 ? word('height') : '',
    word('shoulder'),
    r.parts.frame !== 3 ? word('waist') : '',
    [1, 2, 4].includes(r.parts.frame) ? word('legs') : '',
  )
  const hair = join(
    word('tint') ? (zh ? '发色为' + word('tint') : word('tint') + ' hair') : '',
    visible ? word('bangs') : '',
  )
  return {
    features,
    proportion,
    hair,
    withoutColor: (s: string) =>
      word('tint')
        ? s.replace(
            /(?:栗棕|深茶|茶棕|黑茶|棕褐|红棕|亚麻|冷棕|暖棕|巧克力|深褐|深棕|黑|棕)(?:色)?(?=的?.{0,5}(?:长|短|发|马尾|直|卷|披))|\b(?:dark brown|chestnut|dark|black|brown|auburn|blonde|espresso|flaxen)\s+/gi,
            '',
          )
        : s,
    featureOverride:
      choice.shape != null ||
      choice.eye != null ||
      choice.nose != null ||
      choice.brow != null ||
      choice.lips != null,
    bodyOverride:
      (choice.waist != null && r.parts.frame !== 3) ||
      (choice.legs != null && [1, 2, 4].includes(r.parts.frame)),
  }
}
