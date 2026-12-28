import { poses } from './catalog.ts'
import type { Custom, Recipe } from './engine.ts'
import type { Entry } from './packs.ts'
import { supports } from './support.ts'
import { frameAllowed } from './shisei.ts'

export type Card = {
  id: string
  base: number
  data: Custom
  group: string
  item?: Entry
  context?: string[]
  score: number
  reason: string
  similar?: string
}

// Specific wardrobe features are checked before broad collection labels.
// Unknown garments can still be paired on physical and photographic criteria.
const themes: [RegExp, RegExp, string][] = [
  [/古典女仆|管家/, /古堡|旋梯|巴洛克|舞厅|大堂|古典/, '古典服饰配复古室内景'],
  [/骑士甲|游侠|knight/i, /古堡|中世纪|林间|山脊|浮岛|奇幻|森林|石拱遗址/, '冒险装束呼应奇幻场景'],
  [/网球|tennis/i, /网球场|court/i, '网球服呼应球场边线'],
  [/星舰|机甲|宇航/, /飞船|舱道|科幻/, '航天装束呼应科幻布景'],
  [/精灵|天使|魔女|仙侠/, /奇幻|仙侠|白石台|云海|林间|浮岛/, '奇幻角色配山林或幻想场景'],
  [/海盗|船长/, /海岸|帆船|码头|木栈桥|海岛/, '船长外套呼应水边景致'],
  [/废土/, /沙丘|沙漠|荒原|遗址/, '旧化衣物配荒野背景'],
  [/医护|医生|手术服|护士|实验服|消防|学士|博士/, /影棚|棚拍/, '影棚背景衬出制服轮廓'],
  [/空乘|机长|套裙/, /门厅|酒店|候车|大堂|站台/, '制服与出行场景相配'],
  [/滑雪|冬装|抓绒|羽绒|雪山|大衣|羊绒|棉服/, /雪夜|飘雪|积雪|雪岭|雪地|雪原/, '雪景配保暖衣物'],
  [/芭蕾|练功服/, /舞蹈室|排练厅|练功房|健身房/, '练功服配训练场地'],
  [/咖啡师|厨师|围裙/, /厨房|咖啡馆|吧台/, '围裙与工作场景相配'],
  [/赛博|蒸汽朋克/, /赛博|飞船|科幻|霓虹/, '未来感造型配科幻布景'],
  [/骑士|骑装|马术|骑马|equestrian/i, /马场|草[坪地原]|古堡|中世纪|林间|山脊/, '骑装适合城堡或郊野取景'],
  [/和服|振袖|浴衣|和装|kimono/i, /和室|江户|鸟居|樱花|竹林/, '和风服饰配日式景致'],
  [
    /中式|旗袍|国风|汉服|古风|襦裙|盘扣|仙侠|qipao/i,
    /庭院|回廊|中式|木格|竹林|江南|明式|仙山|四合院|园林|茶肆|客栈/,
    '传统服饰呼应中式景致',
  ],
  [
    /历史|巴洛克|都铎|哥特|贵妇|科特哈迪|古典女仆/,
    /古堡|旋梯|巴洛克|舞厅|中世纪|奇幻酒馆|雕柱|扇拱/,
    '复古服装配古典建筑',
  ],
  [
    /通勤|西装|商务|衬衫|风衣|正装套裙|blazer|office/i,
    /商务|办公|列车|站台|地铁|咖啡馆|门厅|街角|街巷|路口|车站/,
    '通勤穿搭融入城市日常',
  ],
  [
    /宴会|晚装|礼服|礼裙|舞裙|婚纱|晚宴|派对|gown|evening/i,
    /门厅|大厅|大堂|画廊|古堡|旋梯|舞[会台厅]|宴会|酒会|剧院/,
    '礼服配正式场合',
  ],
  [
    /花园|茶歇|碎花|花瓣|田园|花卉|园丁|floral/i,
    /花园|花店|花拱|樱花|花田|花摊|花海/,
    '花园装扮呼应背景花木',
  ],
  [/户外|机能|登山|徒步|骑行|冲锋|露营/, /林间|栈道|山脊|沙丘|栈桥|溪流|小径/, '户外穿搭配山野取景'],
  [/球[衣服场]|瑜伽|运动|跑步|健身|athletic|sport/i, /球场|健身房|步道|小径|运动场/, '运动装配活动场地'],
]

export function wardrobe(c: Card) {
  const tag = [c.data.name, ...(c.context ?? []), c.group].join(' ')
  const text = tag + ' ' + c.data.zh
  const theme =
    themes.find(([pattern]) => pattern.test(c.data.name)) ??
    themes.find(([pattern]) => pattern.test(tag))
  return {
    ...c,
    theme,
    swim: /泳池与海岸|泳[装衣裤裙]|比基尼|冲浪|swimwear|swimsuit|bikini/i.test(tag),
    coverUp: /罩衫|cover.up/i.test(tag),
    home: /家居|居家|睡[裙衣袍]|晨袍|浴袍|loungewear|pajama/i.test(tag),
    training: /瑜伽|芭蕾|练功服|运动[装裤裙]|跑步|田径|健身|yoga|ballet|tracksuit/i.test(tag),
    armor: /宇航|机甲|甲胄|骑士甲|消防服/.test(text),
    studio: /医生|护士|手术服|实验服|学位袍|博士袍|学士袍|机长|消防服/.test(tag),
    rigid:
      /拖尾|及地|及踝|长裙|礼服|婚纱|长袍|长外套|长风衣|宇航|机甲|甲胄|背甲|骑士|鱼尾裙|学位袍|博士袍|学士袍|消防服|floor-length|gown|armor/i.test(
        text,
      ),
    active:
      c.context?.includes('运动') ||
      /球[衣服场]|网球|跑步|训练服|运动[衫装裤裙]|tennis|athletic|sportswear/i.test(tag),
    warm: /羽绒|抓绒|厚呢|大衣|冲锋衣|冬装|羊绒|棉服|雪山|滑雪/.test(text),
    pockets: /插袋|衣袋|口袋|斜袋|裤袋|多袋|大袋|牛仔裤|西装(?!料)|工装裤|夹克|风衣|pocket/i.test(text),
    collar: /衣领|翻领|立领|领衫|衬[衣衫]|西装(?!料)|外套|夹克|风衣|collar/i.test(text),
    pants: c.data.shape === 'pants' || (!c.data.shape && /长裤|牛仔裤|直筒裤/.test(text)),
  }
}

export function location(c: Card) {
  const tags = new Set(c.data.provides)
  const text = [c.data.name, ...(c.context ?? []), c.data.placeZh || c.data.zh].join(' ')
  return {
    ...c,
    light: c.data.ambient ?? c.base,
    tags,
    text,
    water: /泳池|泳馆|池畔|海[滨岸滩边]|沙滩|沙岸|[冲海]浪|beach|pool/i.test(text),
    // Legacy room cards use "bench" for any long seating surface. A sofa
    // alone cannot supply the exposed rim needed by a bench-specific pose.
    bench: tags.has('bench') && (!tags.has('sofa') || /长榻|长椅|长凳|宽凳|bench/i.test(text)),
    court: /篮球场|排球场|田径场/.test(text),
    studio: /棚拍|影棚|纯色背景|studio backdrop/i.test(text),
    fitness: /健身房|舞蹈室|练功房|运动场|排练厅|训练房|gym|studio floor/i.test(text),
    home:
      !tags.has('outside') &&
      (['bed', 'vanity', 'sofa'].some((t) => tags.has(t)) ||
        c.group === '居家光影' ||
        /居家|卧室|起居室|客厅|家居|民宿|酒店客房|和室|榻榻米|bedroom/i.test(text)),
    classic: /庭院|回廊|拱门|鸟居|古[镇宅城]|木格|朱[红漆]|竹林|青瓦|古寺|石桥/.test(text),
    garden: /[花庭公]园|花店|花拱|樱花|花田|花摊|花丛|玫瑰|郁金香|薰衣草/.test(text),
    snow: /雪夜|飘雪|积雪|雪岭|雪地|雪原|雪坡|雪面|薄雪|厚雪|覆雪|\bsnow(y|fall)?\b/i.test(text),
    books: tags.has('shelf') || /书店|图书|阅览|书房/.test(text),
    cafe: /咖啡|茶室|茶馆|餐厅|厨房|吧台/.test(text),
  }
}

type Place = ReturnType<typeof location>
type Garment = ReturnType<typeof wardrobe>

export function settingFit(c: Garment, s: Place) {
  if (c.swim) {
    if (s.water) return '泳装配水边场景'
    if (c.coverUp && (s.home || s.studio) && s.tags.has('curtain')) return '度假罩衫搭配室内窗帘'
    return undefined
  }
  if (c.home) return s.home ? '居家衣物配室内生活场景' : undefined
  if (s.tags.has('court')) return c.active ? '球场配运动装，方便舒展' : undefined
  if (s.snow && c.warm) return '雪景配保暖衣物'
  if (s.fitness && c.training) return '训练服适合运动场地'
  if (s.court) return c.active ? '球场动作适合轻便运动装' : ''
  return c.theme?.[1].test(s.text) ? c.theme[2] : ''
}

export function movement(c: Card, current: Recipe) {
  const p = c.item ? { ...poses[c.base].parts, ...c.item.posture } : current.parts
  const pockets = p.left === 2 || p.right === 2 || /插袋|插进口袋|滑进两侧衣袋/.test(c.data.zh)
  const active =
    p.prop === 3 ||
    c.data.requires?.includes('court') ||
    ((c.item?.builtin || !c.data.code) && p.legs === 8)
  const floor = !!c.data.requires?.includes('floor')
  const stretch = /伸展与平衡|垫上卧姿/.test(c.group) || /平衡|拉伸|向前折叠|折腰/.test(c.data.name)
  const collar = /[压提抓理捏]住?.{0,10}衣领/.test(c.data.zh)
  return {
    ...c,
    prop: p.prop,
    floor,
    stretch,
    pockets,
    // Motions sharing these physical constraints can use the same shortlist.
    fit: [pockets, active, collar, floor, stretch, p.prop].map(Boolean).join('/'),
    wearable: (w: Garment) =>
      (!p.prop || !w.armor) &&
      (!pockets || w.pockets) &&
      (!active || w.active) &&
      (!collar || w.collar) &&
      (!(floor || stretch) || !w.rigid),
  }
}

type Move = ReturnType<typeof movement>
export function motionFit(m: Move, s: Place) {
  if (!supports(m.data, s.data)) return undefined
  if ((m.item || s.item) && m.data.requires?.includes('bench') && !s.bench) return undefined
  if (s.tags.has('court') && m.prop && ![3, 9].includes(m.prop)) return undefined
  if (m.prop === 2 && !s.tags.has('outside') && !s.tags.has('rain')) return undefined
  // A relaxed lean on both feet can model a ski suit. Avoid floor work,
  // single-leg balances and deep bends on snow or slippery surfaces.
  if (m.stretch && (s.tags.has('rain') || s.tags.has('road'))) return undefined
  if (s.snow && (m.floor || (m.stretch && !/收肩|侧倾/.test(m.data.name)))) return undefined
  if (s.court && m.prop && ![9, 10].includes(m.prop)) return undefined
  if (s.court && m.prop === 10) return '篮球动作配球场背景'
  if (m.stretch && s.fitness) return '训练场地给伸展留出空间'
  if (m.floor && s.fitness) return '训练场地可铺垫支撑身体'
  switch (m.prop) {
    case 1:
      if (s.cafe) return '杯子呼应餐饮场景'
      break
    case 2:
      if (s.tags.has('rain')) return '雨景与撑伞动作呼应'
      break
    case 3:
      if (s.tags.has('court')) return '球场配球拍动作'
      break
    case 4:
      if (s.garden) return '手中花束呼应背景花木'
      break
    case 5:
      if (s.books) return '读书动作配阅读环境'
      break
    case 13:
      if (s.classic) return '折扇呼应传统建筑'
      break
    case 15:
      if (s.light === 2) return '纸灯笼给夜景添暖光'
      break
  }
  return ''
}

export function cameraFits(m: Move, r: Recipe, fixedFrame: boolean, fixedAngle: boolean) {
  const { angle, fixedAngle: angleOnly } = m.data
  if (fixedFrame && !frameAllowed(m.data, r.parts.frame)) return false
  return !fixedAngle || !angleOnly || angle === undefined || angle === r.parts.angle
}
