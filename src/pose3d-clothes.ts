import { shirtOpening, turnedCollar } from './pose3d-shirt.ts'
import { readNeck, slipHeight, scallopTrim } from './pose3d-clothes-neckline.ts'
import { pearlTrim, floralTrim } from './pose3d-clothes-trim.ts'
import { crossedCollar } from './pose3d-clothes-quju.ts'
// Derive cuts from the authored material and garment descriptions. No
// external images or imported code paths are sampled by the 3D renderer.
import type { Recipe } from './engine.ts'
import { outfits } from './catalog.ts'
import { hosieryColor } from './finishing.ts'
import { clothFlats, fabricRule } from './wardrobe.ts'
import { type Sculpt, colorOf, dim, tau, type Ring } from './pose3d-mesh.ts'
import { clamp, local, poseRig, splitDrape, type Rig, type V } from './pose3d-rig.ts'
import { weaveTypes as w } from './pose3d-clothes-texture.ts'
import { layerStack, pieceWeave } from './rig-clothes.ts'
import { designFor } from './closet.ts'
import { wearAccessories } from './rig-accessories.ts'

const gold = 0xe0ac5d
const cream = 0xffefd5
const sides = [-1, 1]
const blend = (a: number, b: number, t: number) => {
  const c = (k: number) => Math.round(((a >> k) & 255) * (1 - t) + ((b >> k) & 255) * t)
  return (c(16) << 16) | (c(8) << 8) | c(0)
}
function textile(text: string, formal: boolean) {
  if (/格纹|细格|方格|菱格|格子|格裙|格短|千鸟格|格西装|格呢|格外套/.test(text)) return w.check
  if (/波点|圆点|小点花|点纹/.test(text)) return w.dots
  if (/细条纹|细竖纹|竖条|针条纹|条纹马甲/.test(text)) return w.pin
  if (/条纹|横条/.test(text)) return w.stripe
  if (/碎花|印花|花朵|小花|小雏菊|满印|细花/.test(text)) return w.bloom
  if (/蕾丝|花边|绣花|花枝/.test(text)) return w.lace
  if (/罗纹|针织|毛衣|绞花/.test(text)) return w.rib
  if (/牛仔|丹宁/.test(text)) return w.denim
  if (/雪纺/.test(text)) return w.chiffon
  if (/欧根纱/.test(text)) return w.organza
  if (/薄纱|软纱|轻纱|网纱/.test(text)) return w.veil
  if (/绗缝|绗线/.test(text)) return w.quilt
  if (/斜纹|羊毛|呢绒|粗花呢|人字纹|短绒呢|丝棉/.test(text)) return w.twill
  if (/丝缎|丝绸|缎面|真丝|亮面|绢面/.test(text)) return formal ? w.silk : w.sheen
  return w.plain
}
export function wardrobe(recipe: Recipe, skin: number) {
  const p = recipe.parts
  const { outfit: i, shoes, hosiery } = p
  const c = recipe.custom.outfit
  const pieces = recipe.closet?.pieces
  const stack = layerStack(recipe)
  const cut = stack?.upper
  const form = cut && designFor(cut).form
  const lowCup = form === 'bra' || form === 'bustier'
  const neck = cut?.neck
  const bottom = stack?.lower
  const color = colorOf(c?.swatch, [0xf05636, 0x86a28a, 0xb88c60, 0xfffdf6, 0x749cbd, 0x9a263c][i])
  const top =
    cut?.opacity && stack?.inner
      ? blend(colorOf(stack.inner.color, color), color, cut.opacity / 100)
      : color
  const lower = colorOf(
    c?.lower,
    c?.swatch ? top : [0x84a8c3, 0xf1e4d0, 0x403d43, 0xfffdf7, 0x6184a8, 0x9a263c][i],
  )
  const shape = c?.shape || ['pants', 'dress', 'coat', 'dress', 'pants', 'dress'][i]
  const text = stack
    ? [stack.upperText, stack.lowerText].join(' ')
    : c
      ? [c.name, c.cutZh || '', c.zh].join(' ')
      : outfits[i].zh
  const upper = stack ? stack.upperText : c?.upperCutZh || c?.cutZh || text
  const legText = stack?.lowerText ?? text
  const shirt = neck ? neck === 'collar' : /翻领|尖领|古巴领|水手领|衬衫|衬衣|海军领/.test(upper)
  const lapel = !neck && /驳领|西装(?!料|短裤|长裤)|风衣|大衣|双排扣|白大褂/.test(upper)
  const vest = /马甲|马夹/.test(text) && /衬衫|衬衣/.test(text)
  const jacket = /短外衫|短披衫|短披肩/.test(text)
  const robe = /交领|斜裁曲裾|褙子|汉服/.test(text)
  const quju = robe && /曲裾/.test(text)
  const bell = cut?.sleeve
    ? cut.sleeve === 'bell'
    : /大袖|宽袖|宽大袖口|宽阔袖|喇叭袖|广袖|袖口敞开/.test(text)
  const window = /肩窗|肩头开窗/.test(text)
  const sleeveColor = vest
    ? /浅蓝衬衫|浅蓝色衬衫/.test(text)
      ? 0xdbe5ec
      : /黑色衬衫/.test(text)
        ? 0x302c34
        : 0xfff8ea
    : top
  const qipao = !neck && /旗袍|盘扣|中式立领|立领.*斜襟/.test(upper)
  const brief = !!bottom && ['brief', 'teddy'].includes(designFor(bottom).form)
  const swim = brief || /泳衣|泳装|防晒泳|连体泳|冲浪|连体衣|芭蕾练功服/.test(text)
  const off = neck ? neck === 'off' : /露肩|一字肩|滑肩|双肩下/.test(upper)
  const one = neck ? neck === 'one' : /斜肩|单肩(?!包)|单袖/.test(upper)
  const petalSleeve = /花瓣(?:式|短|形)?袖/.test(text) && c?.sleeve === 'short'
  const petalHem = /裙(?:边|摆|下摆)[^，。]{0,12}(?:花瓣|扇贝)|花瓣(?:下摆|裙边)|扇贝(?:下摆|裙边)/.test(
    text,
  )
  const pearlNeck = /(?:弧领|圆领|领口|领边)[^，。]{0,8}(?:珍珠|珠饰|珠边)|后领延续珠边/.test(text)
  const applique = /乳白花枝.*肩.*腰间/.test(text)
  const puff = cut?.sleeve
    ? ['puff', 'lantern'].includes(cut.sleeve)
    : /泡泡?袖|蓬松小袖|灯笼袖|羊腿袖|蓬起的露肩袖/.test(text)
  const strapless = !neck && /抹胸|无肩带|平口礼|无肩带平口/.test(upper)
  const halter = neck ? neck === 'halter' : c?.neck === 'halter' || /挂脖|系颈/.test(upper)
  const straps = neck
    ? neck === 'strap'
    : !strapless &&
      !one &&
      (lowCup ||
        (!jacket &&
          !/贴颈圆领|对襟细带|细带系结/.test(upper) &&
          /吊带|肩带|细带|双带|带裙|肩绳/.test(upper)))
  const deep = neck ? neck === 'deep' : /深\s*v|深开|深领/i.test(upper)
  const frontNeck = readNeck(upper, c?.upperCutEn || c?.cutEn || c?.en || '', top)
  const vneck = neck
    ? neck === 'deep' || neck === 'v'
    : !!frontNeck ||
      deep ||
      /交领|交叠领|裹身|斜襟|V领|交叉领|裹式|交叉V/i.test(stack ? upper : text) ||
      c?.neck === 'wrap'
  const crossed = /交叉肩带|后背交叉|后背成X|后肩交叉|交叉背带|背带交叉/i.test(text)
  const openBack = /露背|后背开|后腰系|背部开口|敞背/.test(text)
  const scoop = neck ? neck === 'boat' || neck === 'round' : /弧形领|船领|弧领|垂领|圆领/.test(text)
  const sweet = neck ? neck === 'heart' : /心形领|爱心领|心口/.test(text)
  const wide = neck
    ? neck === 'square' || neck === 'boat'
    : c?.neck === 'wide' || /一字领|方领|大圆领|宽领/.test(text)
  const open = stack
    ? stack.gap || (cut?.wear === 'open' && !!stack.inner)
    : jacket || /敞穿|夹克.*内搭|开衫.*内搭|开襟.*内搭/.test(text)
  const stand = neck
    ? neck === 'high'
    : qipao || (!shirt && !lapel && (c?.neck === 'stand' || /高领|立领/.test(upper)))
  const slipNeck =
    straps &&
    !deep &&
    !off &&
    !halter &&
    !openBack &&
    !crossed &&
    !lapel &&
    !shirt &&
    !vest &&
    !robe &&
    !sweet &&
    !swim &&
    !stand &&
    !pearlNeck &&
    !/交叉|交叠|交领|裹身|裹式|斜襟|宽肩带|宽带|两根平行|成对细带|双肩带|两根细带|双带/.test(upper)
      ? frontNeck
      : undefined
  const sleeve =
    strapless && !off ? 'bare' : c?.sleeve || ['long', 'long', 'long', 'short', 'long', 'short'][i]
  const coat =
    (shape === 'coat' && (!stack || !!stack.outer)) ||
    (shape === 'pants' && lapel && !vest && !/连体/.test(upper))
  const coatDrop = cut?.length
    ? {
        crop: 0.16,
        hip: 0.34,
        thigh: 0.56,
        mini: 0.73,
        knee: 0.96,
        midi: 1.29,
        ankle: 1.68,
        floor: 1.82,
      }[cut.length]
    : /过膝|长大衣|长衫/.test(upper)
      ? 1.22
      : /风衣|长西装|大衣/.test(upper)
        ? 0.68
        : 0.22
  const pants = shape === 'pants' || shape === 'coat'
  const skirted = shape === 'dress' || (shape === 'short' && /网球裙|短裙|裙裤|褶裥裙/.test(text))
  const skirtShort =
    /短裙|短褶裙|短摆|迷你|短百褶|膝上|短款连衣裙|网球裙|运动裙裤|蓬蓬短|短款半裙|短款吊带/.test(legText)
  const line = /鱼尾/.test(legText)
  const fitted = bottom?.fit
    ? ['close', 'tailored', 'straight'].includes(bottom.fit)
    : /包臀|直筒裙|直身|铅笔裙|旗袍|贴胯|贴身|包身|修身|贴着腰胯|鱼尾|筒裙/.test(legText)
  const full =
    (/宽裙摆|伞裙|散开|圆摆|灯笼裙|大摆|蓬蓬|A\s*字|钟形|蓬裙/.test(legText) ||
      bottom?.fit === 'oversized') &&
    !fitted
  const pleats = /百褶|细褶|压褶|褶裥|褶裙|褶摆|压出褶|放射褶/.test(legText)
  const long =
    /及踝|脚踝|到踝|长款|长裙|长礼|长摆|礼服|及地|拖尾|长衫|袍裙|扫地|垂地|地面|脚面|长纱/.test(legText)
  const hem =
    stack?.hem !== undefined
      ? stack.hem
      : skirted
        ? line
          ? 1.87
          : skirtShort
            ? 0.67
            : /及膝|到膝间|齐膝/.test(text)
              ? 0.99
              : /中长裙|小腿|膝下/.test(text)
                ? 1.46
                : long
                  ? 1.86
                  : full
                    ? 0.9
                    : 1.19
        : swim
          ? 0.22
          : /百慕大|及膝/.test(text)
            ? 0.78
            : /热裤/.test(text)
              ? 0.27
              : 0.42
  const topOnly = /上衣|上装|外套|衬衫|针织衫|夹克|背心|T恤|半裙|开衫|配.*裙|配.*裤/.test(text)
  const garmentText = c?.zh || text
  const choice = fabricRule(p)
  const lowerOnly = /(?:配|下搭|下装|塞进|搭配|下身|收进|下穿|搭|与)([^，。]{0,30}(?:裤|裙).*)/.exec(
    garmentText,
  )
  const differing = top !== lower && (topOnly || !!c?.upperZh)
  const formal = skirted && (line || qipao)
  const upperBase = textile(
    (differing ? c?.upperZh : undefined) ||
      (differing && lowerOnly ? garmentText.slice(0, lowerOnly.index) : text),
    formal,
  )
  const lowerBase = textile(
    differing
      ? lowerOnly?.[1] ||
          garmentText
            .split(/[，。]/)
            .filter((x) => /裙|裤/.test(x) && !x.includes(upper.slice(0, 3)))
            .join(' ')
      : text,
    formal,
  )
  const finish = [w.plain, w.veil, w.chiffon, w.lace, w.organza, w.mesh][choice.fabric]
  const all = choice.active && !choice.panel
  const upperTexture = all ? finish : (stack?.upperWeave ?? (applique ? w.plain : upperBase))
  const sleeveTexture =
    choice.active && (all || choice.panel === 1 || choice.panel === 5)
      ? finish
      : petalSleeve
        ? w.organza
        : vest
          ? w.plain
          : /袖.{0,5}(蕾丝|薄纱|纱袖)|蕾丝袖|花边袖/.test(text)
            ? w.lace
            : upperTexture
  const skirtTexture = all ? finish : (stack?.lowerWeave ?? (applique && petalHem ? w.plain : lowerBase))
  const legTexture =
    (hosiery < 8 ? pieceWeave(pieces?.socks) : undefined) ??
    ([w.plain, w.sheen, w.rib, w.plain, w.sheen, w.dots, w.lace, w.sheen][hosiery] || 0)
  const widePants = bottom?.fit
    ? ['oversized', 'relaxed'].includes(bottom.fit)
    : /阔腿|宽裤|宽腿|裤腿宽|宽直筒|宽松长裤/.test(legText)
  const skinny = bottom?.fit ? bottom.fit === 'close' : /紧身|烟管|修腿|打底裤|瑜伽裤/.test(legText)
  const rolled = cut?.sleeve
    ? ['elbow', 'rolled'].includes(cut.sleeve)
    : /挽到小臂|七分袖|卷袖|卷起袖|卷到肘/.test(text)
  const belt = /腰带|束腰|腰封|挂扣|窄带收腰|饰带收腰|压腰|宽腰/.test(text)
  const trim = /藏蓝细条滚边/.test(text)
    ? 0x314268
    : /黑缘|黑色宽缘|黑色滚边|黑边|黑色镶边/.test(text)
      ? 0x26252a
      : /金线|金边|织金|金纹|金色|金叶|金绳|金扣|金穗|金丝|金带/.test(text)
        ? gold
        : /白边|白色滚边|白色镶边|白色包边|白色细带/.test(text)
          ? cream
          : dim(top, 0.66)
  const striped = /两圈|双条|两条.*边|下摆.*饰带|裙摆.*细带|双道/.test(text)
  const boot = shoes === 8 || shoes === 7
  const leather = colorOf(
    pieces?.shoes?.color,
    [
      0xfbf5e8, 0xfff9ea, 0x28262d, 0xe3c599, 0x28262d, 0x893745, 0xab674a, 0x38343a, 0x784635, 0xcdb18f,
      0x393d54, 0xead1b2, 0x90adc5,
    ][shoes],
  )
  const stocking = colorOf(
    hosiery < 8 ? pieces?.socks?.color : undefined,
    colorOf(hosieryColor(hosiery), skin),
  )
  return {
    top,
    lower,
    shape,
    hem,
    sleeve,
    boot,
    leather,
    form,
    brief,
    lowCup,
    holdUps:
      pieces?.socks &&
      /吊带|吊袜|大腿袜|长筒袜|过膝丝袜/.test(
        designFor(pieces.socks).name + designFor(pieces.socks).detail,
      ),
    sockColor: pieces?.socks?.color,
    tankCardigan:
      cut?.id === 'o02' &&
      stack?.inner?.id === 't01' &&
      open &&
      !neck &&
      !stack.inner.neck &&
      sleeve === 'long',
    innerColor: stack?.inner?.color,
    innerWeave: stack?.innerWeave ?? w.plain,
    fitUpper: cut?.fit,
    beltPiece: pieces?.belt,
    neckPiece: pieces?.accessory,
    beltForm: pieces?.belt && designFor(pieces.belt).form,
    neckForm: pieces?.accessory && designFor(pieces.accessory).form,
    clothFlats: clothFlats(recipe),
    stocking,
    pants,
    skirted,
    fitted,
    line,
    full,
    pleats,
    stripes: striped,
    off,
    one,
    strapless,
    puff,
    petalSleeve,
    petalHem,
    pearlNeck,
    applique,
    straps,
    halter,
    deep,
    vneck,
    slipNeck,
    scoop,
    sweet,
    wide,
    open,
    stand,
    crossed,
    openBack,
    coat,
    coatDrop,
    doubleBreasted: /双排|两列|两排|双列/.test(text),
    swim,
    qipao,
    shirt,
    vest,
    jacket,
    robe,
    quju,
    bell,
    window,
    sleeveColor,
    lapel,
    widePants,
    skinny,
    rolled,
    belt,
    trim: quju && /朱红滚边/.test(text) ? 0xac3324 : trim,
    text,
    choice,
    finish,
    legTexture,
    upperTexture,
    sleeveTexture,
    skirtTexture,
  }
}
export type Clothes = ReturnType<typeof wardrobe>

export function drapeWarning(recipe: Recipe, rig?: Rig) {
  if (!wardrobe(recipe, 0).skirted || !splitDrape(rig || poseRig(recipe))) return ''
  return '双腿分开幅度较大，人台把裙料分片显示。请按穿搭原图核对裙摆和褶线。'
}

// The collar seam is an actual closed curve. Cloth and visible shoulders
// meet along it, so a neckline never drifts when the actor is turned.
export function bodice(m: Sculpt, r: Rig, c: Clothes, skin: number) {
  const { root, body, fit } = r
  const { waist, hips, chest, shoulders } = fit
  const at = local(root, body)
  const b =
    (c.coat ? 1.16 : 1) *
    (c.fitUpper === 'oversized'
      ? 1.19
      : c.fitUpper === 'relaxed'
        ? 1.115
        : c.fitUpper === 'straight'
          ? 1.061
          : c.fitUpper === 'close'
            ? 0.983
            : 1)
  const hipsWidth = hips * (c.coat ? 1.1 : 1)
  const radius: Ring[] = [
    [-8.1, 0, 0],
    [-6.8, hipsWidth * 0.63, 7, -0.5],
    [-4.2, hipsWidth * 0.94, 8.4, -0.55],
    [1.1, hipsWidth * 1.02, 10.2, -0.8],
    [7, hipsWidth * 0.93, 10.25, -0.9],
    [12, waist * b + 1.3, 9.1, -0.5],
    [16, waist * b + 0.15, 8.42],
    [20, waist * b + 0.15, 8.49],
    [24, waist * b + 1.1, 8.95],
    [28, chest * 0.93, 9.76, 0.5],
    [31.5, chest * 0.985, 10.5, 1],
    [35.7, chest + 0.45, 11.43, 1.38],
    [38.2, chest + 0.65, 11.52, 1.25],
    [41, chest + 0.67, 10.38, 0.68],
    [43.65, shoulders + (c.qipao ? 2.15 : -0.38), 9.27, 0.15],
    [45.6, shoulders + 1.31, 8.03],
    [47.1, shoulders + (c.qipao ? -0.28 : 0.64), 7.33],
    [48.52, shoulders - (c.qipao ? 3.16 : 2.1), 6.45],
    [49.64, shoulders * 0.62, 5.86],
    [51.18, 6.16, 4.96, -0.31],
    [52.23, 4.3, 4.32, -0.52],
    [52.55, 0, 0, -0.52],
  ]
  const width = (y: number) => {
    let j = 1
    while (j < radius.length - 1 && radius[j][0] < y) j++
    const lo = radius[j - 1],
      hi = radius[j]
    const q = clamp((y - lo[0]) / (hi[0] - lo[0]), 0, 1)
    return [1, 2, 3].map((i) => (lo[i] || 0) * (1 - q) + (hi[i] || 0) * q)
  }
  const round = (q: number) => Math.sign(q) * Math.abs(q) ** 0.9
  function surface(y: number, t: number, extra = 0): V {
    const [w, d, z] = width(y)
    const x = round(Math.sin(t)) * (w + extra)
    const f = round(Math.cos(t))
    const shaping = Math.exp(-((y - 36) ** 2) / 27)
    // Modest soft modelling of the cloth over the bust. No separate spheres.
    const curve =
      shaping *
      (0.87 * Math.sin(Math.min(Math.abs(x) * 0.23, Math.PI)) ** 2 - 0.48 * Math.exp((-x * x) / 6))
    // Blend the shoulder displacement back into the collar and ribs.
    // Cloth and visible skin use identical weights, avoiding a detached
    // sleeve or a floating deltoid as one shoulder moves up and forward.
    const arm = x < 0 ? r.edits?.rightArm : r.edits?.leftArm
    const weight =
      arm || fit.shoulderRise
        ? clamp((y - 34) / 10, 0, 1) * clamp((Math.abs(x) - 5) / (shoulders - 5), 0, 1)
        : 0
    return at(
      x,
      y + weight * (fit.shoulderRise + (arm?.lift || 0)),
      z + f * (d + extra) + Math.max(f, 0) * curve + weight * (arm?.ahead || 0),
    )
  }
  const tailored =
    c.shirt &&
    !c.lapel &&
    !c.vest &&
    !c.open &&
    !c.openBack &&
    !c.one &&
    !c.off &&
    !c.strapless &&
    !c.halter &&
    !c.straps &&
    !c.deep &&
    !c.vneck &&
    !c.stand &&
    !c.quju &&
    !c.qipao &&
    !c.pearlNeck &&
    !c.slipNeck &&
    !c.sweet
  const neckline = (t: number) => {
    if (c.lowCup && !c.deep && !c.vneck)
      return Math.cos(t) < 0
        ? 38 + 2 * Math.abs(Math.sin(t))
        : 39.8 - 1.8 * Math.cos(Math.PI * Math.abs(Math.sin(t)) * 1.88)
    if (tailored) return shirtOpening(t)
    const z = Math.cos(t),
      x = Math.sin(t),
      u = Math.abs(x)
    // Bring the round cardigan edge up to the tank and over the sleeve cap.
    if (c.tankCardigan) return z < 0 ? 49.1 : Math.min(49.1, 45 + 12.8 * u * u)
    if (c.pearlNeck) return Math.min(48.88, z < 0 ? 47.13 + u * u * 2.9 : 43.6 + u * u * 8.17)
    if (c.quju) return z < 0 ? 51.23 : Math.min(51.23, 44.7 + u * 11.5)
    if (c.stand) return 50.98
    if (c.vest) return z < 0 ? 48.2 : Math.min(49, 32 + 30 * u)
    if (c.one) return 42 + 6.11 * x + (z < 0 ? 1 : 0)
    if (z < 0 && c.openBack) return 31 + 9 * u
    const low = c.off || c.straps || c.strapless || c.halter
    if (z < 0) return low ? 41.4 : 48.6
    if (c.slipNeck) return slipHeight(t, c.slipNeck)
    if (c.deep || c.vneck || c.lapel) {
      const edge = c.deep ? 32.4 : c.lapel ? 33.8 : 38
      const side = low || c.sleeve === 'bare' ? 41.6 : 48.7
      const apex = low ? 41.82 : 48.7
      return (
        Math.min(apex, edge + u * (c.lapel ? 30 : 24)) - Math.max(0, (u - 0.78) / 0.22) * (apex - side)
      )
    }
    if (c.sweet) return 41.25 - 0.95 * Math.cos(Math.PI * Math.min(1, u * 2.02))
    if (low) return 41.32 - (c.scoop ? 1.8 * (1 - u * u) : 0) + 0.36 * u
    if (c.shirt) return Math.min(48.9, 41.3 + 28 * u)
    if (c.wide && !c.scoop) return 42 + Math.min(6.7, Math.max(0, u - 0.44) * 32)
    if (c.scoop || c.wide) return Math.min(48.68, 42.6 + u * u * 11.31)
    return Math.min(49.23, 46.82 + u * u * 9.9)
  }
  const n = m.envelope ? 16 : c.slipNeck ? 48 : c.quju ? 56 : 40
  // Base and high waistband meet the upper panel at natural waist level.
  const waistY = c.brief ? 9.2 : c.coat || c.skirted ? 16 : 13.7
  const topEdge = c.form === 'bra' ? 28.8 : c.form === 'bustier' ? 15.5 : waistY
  if (topEdge > waistY)
    m.rings(9, n, (i, t) => surface(waistY - 0.1 + ((topEdge - waistY + 0.2) * i) / 8, t), skin)
  const baseRows = m.envelope ? 5 : 7
  m.weave(c.skirtTexture, 92, () =>
    m.rings(
      baseRows,
      n,
      (i, t) => surface(-8.1 + ((waistY + 8.1) * i) / (baseRows - 1), t),
      c.coat ? c.top : c.lower,
    ),
  )
  const rows = m.envelope ? 9 : c.quju || tailored ? 29 : 17
  m.weave(c.upperTexture, 82, () =>
    m.rings(
      rows,
      n,
      (i, t) => {
        const y = topEdge + ((neckline(t) - topEdge) * i) / (rows - 1)
        const ease = c.coat ? Math.max(0, 1 - (y - waistY) / 10) * 0.46 : 0
        return surface(y, t, ease + 0.14)
      },
      c.top,
    ),
  )
  const skinRows = m.envelope ? 5 : 8
  m.rings(
    skinRows,
    n,
    (i, t) => {
      const a = neckline(t)
      const h = i / (skinRows - 1)
      return surface(a - 0.045 + (52.56 - a) * h, t, -Math.min(0.31, 1.2 * h))
    },
    skin,
  )
  const piping = (y: (t: number) => number, d: number, tint: number, inflate = 0.27) => {
    m.path(
      Array.from({ length: n + 1 }, (_, i) => surface(y((tau * i) / n), (tau * i) / n, inflate)),
      d,
      tint,
      5,
    )
  }
  const trim = c.top === c.lower ? c.trim : dim(c.lower, 0.73)
  wearAccessories(m, r, c, surface, waistY)
  if (c.lowCup && !m.envelope) {
    piping(() => topEdge + 0.7, 0.52, dim(c.top, 0.82))
    for (const a of [-0.55, 0.55]) {
      m.path(
        Array.from({ length: 14 }, (_, i) =>
          surface(topEdge + ((neckline(a) - topEdge) * i) / 13, a, 0.25),
        ),
        0.14,
        dim(c.top, 0.72),
      )
      m.path(
        Array.from({ length: 17 }, (_, i) => surface(31 + 4 * (i / 8 - 1) ** 2, (a * i) / 8, 0.28)),
        0.22,
        c.trim,
      )
    }
    m.ball(surface(35, 0, 0.5), 0.46, gold)
  }
  if (!c.beltPiece && !c.qipao && !c.swim && !c.coat && !c.quju) {
    const belt = c.belt || c.shape === 'pants' || c.shape === 'short'
    m.rings(
      4,
      n,
      (i, t) => surface(waistY + [-1.2, -1.09, 0.72, 0.83][i], t, [0.15, 0.44, 0.44, 0.18][i]),
      belt && /皮带/.test(c.text) ? 0x624231 : blend(c.lower, trim, 0.58),
    )
    if (!m.envelope && belt) {
      m.block(surface(waistY, 0, 0.61), [1.25, 0.83, 0.4], gold, body, 0.22)
      m.block(surface(waistY, 0, 0.91), [0.85, 0.51, 0.22], trim, body, 0.22)
    }
  }
  if (c.quju) crossedCollar(m, r, c, surface, width)
  if (!m.envelope && !c.stand && !c.quju)
    piping(
      neckline,
      tailored ? 0.17 : c.slipNeck ? 0.22 : c.pearlNeck ? 0.23 : 0.36,
      tailored
        ? dim(c.top, 0.92)
        : (c.slipNeck?.scallop ?? (c.pearlNeck || c.lapel || c.open ? dim(c.top, 0.92) : c.trim)),
    )
  if (!m.envelope && c.slipNeck?.scallop) scallopTrim(m, surface, neckline, c.slipNeck.scallop)
  if (!m.envelope && c.pearlNeck) pearlTrim(m, r, surface, neckline)
  if (!m.envelope && c.applique) floralTrim(m, r, surface)
  if (c.stand) {
    m.loft(
      root,
      body,
      [
        [50.42, 7.5, 5.82],
        [51, 6.5, 5.54],
        [53.95, 5.34, 5.19, -0.32],
        [54.28, 4.22, 4.15, -0.35],
      ],
      c.top,
      26,
    )
    if (!m.envelope)
      m.loft(
        root,
        body,
        [
          [53.64, 5.53, 5.32, -0.31],
          [54.1, 5.48, 5.29, -0.32],
        ],
        c.qipao ? blend(c.trim, gold, 0.55) : c.trim,
        26,
      )
  }
  if (c.straps || c.halter) {
    const thick = /宽肩带|宽带/.test(c.text)
    const double = /两根平行|成对细带|双肩带|两根细带|双带/.test(c.text)
    const d0 = c.halter ? 6.24 : shoulders * (c.off ? 0.818 : 0.725)
    const xAt = (y: number, x: number) =>
      Math.asin(clamp(Math.abs(x) / Math.max(0.01, width(y)[0]), 0, 1) ** (1 / 0.9)) * Math.sign(x)
    for (const s of sides)
      for (const inward of double ? [0, 1.89] : [0]) {
        const d = d0 - inward
        const start = (c.slipNeck?.angle ?? (c.off ? 0.94 : 0.71)) * s
        const a = neckline(start) - 0.26
        const x =
          (c.slipNeck
            ? Math.abs(round(Math.sin(start))) * width(a)[0]
            : chest * (c.off ? 0.833 : 0.717)) - inward
        const b = neckline(Math.PI - start)
        const points: V[] = []
        for (let i = 0; i <= 8; i++) {
          const f = i / 8,
            y = a + (48.68 - a) * f
          points.push(surface(y, xAt(y, s * (x + (d - x) * f)), 0.29))
        }
        if (c.slipNeck) {
          // Keep narrow straps flush over the shoulder instead of folding at a single vertex.
          const z = width(48.68)[1] * round(Math.cos(xAt(48.68, d)))
          for (let j = 1; j < 6; j++) {
            const q = j / 6
            const y = 48.68 + 0.67 * Math.sin(Math.PI * q)
            points.push(at(d * s, y, z * Math.cos(Math.PI * q)))
          }
        } else points.push(at(s * d, c.halter ? 50.9 : c.off ? 49.08 : 49.66, 0.01))
        for (let i = 0; i <= 12; i++) {
          const f = i / 12,
            y = 48.68 + (b - 48.68) * f
          points.push(surface(y, Math.PI - xAt(y, d * s * (c.crossed ? 1 - 2 * f : 1)), 0.29))
        }
        m.path(
          points,
          thick ? 1.49 : c.halter ? 0.97 : c.slipNeck ? 0.39 : double ? 0.46 : 0.61,
          c.off ? dim(c.top, 0.84) : c.top,
          6,
        )
      }
  }
  if (m.envelope) return
  if (c.coat && c.belt && !c.beltPiece) {
    const tint = dim(c.top, 0.83)
    m.rings(
      5,
      n,
      (i, t) => surface([15.4, 15.56, 18, 20.14, 20.32][i], t, [0.33, 1.2, 1.23, 1.07, 0.44][i]),
      tint,
    )
    m.block(surface(17.92, 0.14, 1.48), [2.37, 1.83, 0.52], gold, body, 0.22)
    m.block(surface(17.92, 0.14, 1.93), [1.92, 1.26, 0.23], tint, body, 0.22)
  }
  if (c.choice.active && c.choice.panel === 1) {
    // Follow the authored neck edge to keep low necklines and straps clear.
    m.weave(c.finish, 79, () =>
      m.rings(
        5,
        n,
        (i, t) => {
          const y = neckline(t) - 0.46 - (4 - i) * (1.13 + 0.88 * Math.abs(Math.sin(t)))
          return surface(y, t, 0.45)
        },
        blend(c.top, cream, 0.23),
      ),
    )
  }
  if (c.choice.active && c.choice.panel === 5) {
    // A backed overshirt falls open in front, preserving the selected top.
    const base = blend(c.top, cream, 0.33)
    // A ring closes at its last point. For the V cut, return along an
    // inner lining rather than spanning the opening with a flat triangle.
    const fold = c.slipNeck ? 2 : 1
    m.weave(c.finish, 86 * fold, () =>
      m.rings(
        15,
        n * fold,
        (i, t) => {
          const lift = i / 14
          const cut = 0.61 - 0.18 * lift
          const sweep = fold === 2 ? 2 * Math.min(t, tau - t) : t
          const a = cut + sweep * (1 - cut / Math.PI)
          const drop = c.slipNeck?.scallop ? 1.83 : c.slipNeck ? 0.54 : 0
          const y = 10.5 + lift * (neckline(a) - drop - 10.5)
          const turn = fold === 2 && t > Math.PI ? 0.27 : 0
          return surface(y, a, 1.08 + 1.79 * (1 - lift) ** 3 - turn)
        },
        (i, t) => (i === 0 || t < 0.01 ? dim(base, 0.78) : base),
      ),
    )
  }
  if (c.choice.active && (c.choice.panel === 2 || c.choice.panel === 3)) {
    // Render decorative inserts as a backed layer, independent of the crop.
    const back = c.choice.panel === 3
    for (const s of back ? [1] : sides) {
      m.weave(c.finish, back ? 42 : 18, () =>
        m.rings(
          12,
          24,
          (i, t) => {
            const angle = (back ? Math.PI : s * 1.19) + (back ? 0.94 : 0.43) * Math.sin(t)
            const y = 16 + ((Math.min(back ? 46 : 31, neckline(angle) - 0.3) - 16) * i) / 11
            return surface(y, angle, 0.26 + 0.47 * Math.cos(t))
          },
          blend(c.top, cream, 0.14),
        ),
      )
    }
  }
  if (c.one && /金扣|金环/.test(c.text)) {
    for (const a of [0.61, 0.83]) m.ball(surface(neckline(a) - 0.84, a, 0.39), 0.86, gold, body, 8)
  }
  if (c.quju) return
  if (c.robe) {
    // Two crossed front bands meet below the collar and continue to a sash.
    for (const side of sides) {
      const length = side < 0 ? 1 : 0.37
      const span = 13
      const strip = (i: number, t: number) => {
        const u = (i * length) / span
        const angle = side * (0.48 - u * 1.3) + 0.086 * Math.cos(t)
        const y = 48.45 - u * 30.4
        return surface(y, angle, 0.72 + 0.34 * Math.sin(t))
      }
      m.rings(span + 1, 12, strip, c.trim)
      m.path(
        Array.from({ length: span + 1 }, (_, i) => strip(i, 0.27)),
        0.21,
        dim(c.top, 1.25),
        5,
      )
    }
    m.rings(
      4,
      n,
      (i, t) => surface([15.18, 15.4, 19.12, 19.42][i], t, [0.29, 1.1, 1.08, 0.5][i]),
      dim(c.top, 0.72),
    )
  } else if (c.qipao) {
    const silk = /缎|丝/.test(c.text)
    // Frog fasteners follow an asymmetric bound seam. Model the cord,
    // two looped ends and pearl button separately so they survive rotation.
    const cord = silk ? blend(c.top, gold, 0.72) : gold
    const seam = (q: number, offset = 0, dy = 0, d = 0.63) =>
      surface(51.33 - q * 17.57 + dy, 0.046 + q * 0.807 + offset, d)
    const path = (o: number) => Array.from({ length: 21 }, (_, i) => seam(i / 20, o, 0, 0.43))
    m.path(path(0), 0.43, dim(c.top, 0.6), 6)
    m.path(path(-0.019), 0.19, cord, 5)
    for (const q of [0.12, 0.36, 0.61, 0.85]) {
      for (const s of sides) {
        const points = Array.from({ length: 9 }, (_, i) => {
          const a = (tau * i) / 8
          const w = (1 - Math.cos(a)) * 0.067 * s
          return seam(q, w, 0.51 * Math.sin(a) + w * 4.52, 0.965)
        })
        m.path(points, 0.297, cord, 5)
      }
      m.ball(seam(q, 0, 0, 1.02), 0.72, gold, body, 8)
    }
    if (/金色叶纹|金叶|兰花刺绣|金色绣花|金枝/.test(c.text)) {
      const twig = (u: number) => surface(48 - u * 16, -1.09 + u * 0.97, 0.47)
      m.path(
        Array.from({ length: 14 }, (_, i) => twig(i / 13)),
        0.22,
        gold,
        5,
      )
      for (let i = 0; i < 8; i++) {
        const f = 0.1 + i * 0.108
        const sign = i % 2 ? 1 : -1
        const leaf = [
          twig(f),
          surface(47 - f * 16, -1.09 + f * 0.97 + sign * 0.09, 0.61),
          surface(45.9 - f * 16, -1.09 + f * 0.97 + sign * 0.21, 0.5),
        ]
        m.path(leaf, [0.18, 0.86, 0.07], gold, 6)
      }
    }
  } else if (tailored) {
    if (!m.envelope) turnedCollar(m, r, surface, width, waistY, c.top)
  } else if (c.lapel || c.shirt || c.open) {
    const gap = c.open ? 5.2 : c.lapel || c.vest ? 6.1 : 3.8
    const under = colorOf(c.innerColor, /黑色内搭|黑色高领|深色内搭/.test(c.text) ? 0x262435 : 0xfff6e6)
    const bottom = c.open ? waistY : c.lapel || c.vest ? 32.36 : 40
    const h = iToHeight(bottom, c.open ? 45.8 : 48.6)
    if (c.lapel || c.open || c.vest) {
      m.weave(c.innerWeave, 24, () =>
        m.rings(
          17,
          20,
          (i, t) => {
            const y = h(i) + (c.tankCardigan ? 0.3 * (i / 16) ** 3 * Math.sin(t) ** 2 : 0)
            const span = gap * (c.open ? 1 : Math.min(1, 0.092 + i / 14))
            return surface(y, (Math.sin(t) * span) / width(y)[0], 0.56 + 0.34 * Math.cos(t))
          },
          under,
        ),
      )
    }
    for (const s of sides) {
      // Button bands stop at the bound neckline, never on bare skin.
      const h = iToHeight(c.lapel ? 30 : c.open ? waistY : 40.8, c.tankCardigan ? 46.1 : 49.43)
      m.rings(
        17,
        18,
        (i, t) => {
          const y = h(i),
            f = i / 16
          const start = c.open ? gap : c.lapel ? 6.8 * f : 3.6 * f
          const len = c.open ? 1 : c.lapel ? 4.5 * Math.min(1, f * 3) : 3.9 * f
          const flap = (i === 13 ? 0.58 : 1) * len * (0.5 + 0.5 * Math.cos(t))
          const arc = Math.asin(clamp((start + flap) / width(y)[0], 0, 0.98) ** 1.1)
          return surface(y, arc * s, 0.47 + 0.51 * Math.sin(t))
        },
        c.vest ? dim(c.sleeveColor, 0.88) : dim(c.top, c.lapel ? 1.14 : 1.06),
      )
      if (c.lapel || c.open)
        for (const y of c.open ? [17, 23, 29, 35, 41] : c.coat ? [22, 28.84] : [13, 20.5, 28]) {
          if ((c.open || !c.doubleBreasted) && s > 0) continue
          m.ball(
            surface(y, c.open || c.doubleBreasted ? (s * gap) / width(y)[0] : 0, 0.78),
            c.lapel ? 0.74 : 0.56,
            c.lapel ? gold : 0x755239,
            body,
            9,
          )
        }
    }
    if (c.vest)
      for (const y of [17, 21, 25, 29]) m.ball(surface(y, 0, 0.58), 0.79, dim(c.top, 0.51), body, 8)
  } else if (c.vneck && !c.one && !c.slipNeck) {
    for (const k of [0, 1, 2]) {
      m.path(
        Array.from({ length: 15 }, (_, i) => {
          const f = i / 14,
            t = -1.32 * f
          return surface(neckline(0) - 0.71 - k * 1.26 - f * 12, t, 0.21)
        }),
        [0.33, 0.27, 0.18][k],
        dim(c.top, 0.91),
      )
    }
  }
}
function iToHeight(start: number, end: number) {
  return (i: number) => start + ((end - start) * i) / 16
}
