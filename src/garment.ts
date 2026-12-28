/** Shared sketch primitives and garment shapes anchored to the studio's existing joints. */
import type { Custom } from './engine.ts'
import type { Parts } from './catalog.ts'
import { hosieryColor } from './finishing.ts'
import { fabricRule } from './wardrobe.ts'

export type V = [number, number]
export type Limb = { shoulder: V; elbow: V; wrist: V; hand: number }
export type Leg = { hip: V; knee: V; ankle: V }
// Bust, waist and hips are half-widths in sketch units. Shoulder and limb
// factors scale their respective joints independently of the garment style.
export type Figure = {
  shoulder: number
  bust: number
  waist: number
  hips: number
  arm: number
  thigh: number
  calf: number
  length: number
  neck: number
}
export function legLevel(y: number, seated: boolean, fit: Figure) {
  const joint = seated ? 253 : 247
  return joint + (y - joint) * fit.length
}
export const sides = [-1, 1] as const
export function path(d: string, fill: string, stroke = 'none', width = 1, opacity = 1) {
  return `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" opacity="${opacity}" stroke-linejoin="round" stroke-linecap="round"/>`
}
export const line = (d: string, color: string, w = 1, o = 1) => path(d, 'none', color, w, o)
export const ellipse = (x: number, y: number, rx: number, ry: number, c: string, op = 1) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}" opacity="${op}"/>`
export const g = (tr: string, s: string) => `<g transform="${tr}">${s}</g>`
export const pos = (v: V) => 'translate(' + v.join(' ') + ')'
export const from = (a: V, b: V, n: number): V => [a[0] + (b[0] - a[0]) * n, a[1] + (b[1] - a[1]) * n]
export const angle = (a: V, b: V) => (Math.atan2(a[0] - b[0], b[1] - a[1]) * 180) / Math.PI
export function limb(start: V, end: V, w1: number, w2: number, color: string, bend = 0) {
  const len = Math.hypot(start[1] - end[1], start[0] - end[0])
  return g(
    pos(start) + ` rotate(${angle(start, end)})`,
    path(
      `M${-w1} 0C${-w1 - bend} ${0.42 * len} ${-w2} ${0.78 * len} ${-w2} ${len}a${w2} ${w2} 0 0 0 ${2 * w2} 0C${w2} ${0.75 * len} ${w1 + bend} ${0.42 * len} ${w1} 0a${w1} ${w1} 0 0 0 ${-w1 * 2} 0`,
      color,
    ),
  )
}

type Body = {
  fit: Figure
  dx: number
  dy: number
  width: number
  slope: number
  seated: boolean
  arms: Limb[]
  feet: Leg[]
}

// The legacy card vocabulary has only four silhouettes and three sleeve lengths.
// Resolve finer distinctions from the original cut, never from an outfit ID.
function neckOf(c: Custom, text: string) {
  if (/平口无肩带|无肩带平口/.test(text)) return 'straight'
  if (/单肩|单袖|斜肩/.test(text)) return 'one'
  if (/一字肩|露肩|双肩下/.test(text)) return 'off'
  if (c.neck === 'halter' || /挂脖/.test(text)) return 'halter'
  if (/吊带|细肩带|窄肩带/.test(text)) return 'straps'
  if (/心形领/.test(text)) return 'sweetheart'
  if (/下层方领/.test(text)) return 'crew'
  if (/方领/.test(text)) return 'square'
  if (/驳领/.test(text)) return 'lapel'
  if (/翻领|尖领|古巴领|海军领|水手领|开领/.test(text)) return 'collar'
  return c.neck === 'wide' ? 'boat' : c.neck || 'crew'
}

function sleeveOf(c: Custom, text: string) {
  if (c.sleeve === 'bare') return 'bare'
  if (/泡泡?袖|蓬松小袖/.test(text)) return 'puff'
  if (/喇叭袖|宽袖/.test(text)) return 'bell'
  if (/齐肘|至肘|及肘|五分袖|中袖/.test(text)) return 'elbow'
  if (/七分|卷袖/.test(text)) return 'rolled'
  if (/灯笼袖|灯笼长袖|蓬松长袖/.test(text)) return 'lantern'
  if (/羊腿袖/.test(text)) return 'gigot'
  return c.sleeve || 'long'
}

function hemOf(lower: string, text: string) {
  if (lower === 'shorts') return /百慕大|及膝/.test(text) ? 'bermuda' : 'short'
  if (lower === 'trousers') return /及小腿|小腿中/.test(text) ? 'calf' : 'ankle'
  // A lined dress can describe both its short foundation and a longer overlay.
  if (/外层[^，。]{0,18}(?:脚踝|及踝)/.test(text)) return 'ankle'
  if (/(?:外罩|斜向下摆)[^，。]{0,18}小腿/.test(text)) return 'midi'
  if (lower === 'skort' || /短(?:褶|百褶|A字|伞)?裙|短摆|膝上/.test(text)) return 'short'
  // On mermaid gowns “below the knee” describes where the flare begins.
  if (/鱼尾/.test(text)) return 'ankle'
  if (/及膝/.test(text)) return 'knee'
  if (/小腿|过膝|膝下|中长/.test(text)) return 'midi'
  return /扫踝|及踝|脚踝|脚面|地面|及地|长裙|长摆|礼服/.test(text) ? 'ankle' : 'midi'
}

function cutOf(c: Custom) {
  const text = [c.name, c.cutZh, c.zh].join(' ')
  const neck = neckOf(c, text),
    sleeve = sleeveOf(c, text)
  const lower =
    c.shape === 'short'
      ? /运动裙裤/.test(text)
        ? 'skort'
        : 'shorts'
      : c.shape === 'dress'
        ? 'skirt'
        : 'trousers'
  const hem = hemOf(lower, text)
  const pleats = /百褶|褶裙|密褶|短褶|压褶|放射状细褶/.test(text)
  const full = /大摆|钟形|宽裙摆|圆摆|伞裙/.test(text)
  const fitted = /直筒裙|直身|铅笔|旗袍|郁金香|包臀|包身|贴胯|贴着腰胯|贴身裙|修身裙|紧身裙/.test(text)
  const wide = /阔腿|裤腿宽|宽褶裙裤/.test(text)
  return { neck, sleeve, lower, hem, pleats, full, fitted, wide, text }
}
type Cut = ReturnType<typeof cutOf>

const seam = '#251829',
  gleam = '#fff7e2',
  gold = '#e8ba70'
const mirror = (part: string) => part + g('scale(-1 1)', part)

const tags: Record<string, string> = {
  check: line('M4 0V14M0 4H14', seam, 3, 0.3) + line('M9 0V14M0 9H14', gleam, 1.8, 0.64),
  dot: ellipse(3, 3, 1.65, 1.65, gleam) + ellipse(10, 10, 1.65, 1.65, gleam),
  horizontal: line('M0 3H14M0 10H14', '#233d62', 3),
  stripe: line('M3 0V14M10 0V14', gleam, 0.95, 0.77),
  flower:
    line('M-2 10Q8 11 16 0M8 7C2 -1 0 6 8 7C15 14 15 7 8 7Z', gleam, 1.4) +
    ellipse(8, 7, 1.6, 1.6, gold),
  diamond: line('M0 7L7 0L14 7L7 14Z', gleam, 1.4) + ellipse(7, 7, 1.1, 1.1, gold),
  mesh: line('M0 0L14 14M0 14L14 0M0 7L7 0M0 7L7 14M7 0L14 7M7 14L14 7', gleam, 1.05),
  voile: line('M4 0V14M10 0V14', gleam, 2, 0.56),
  chiffon: line('M5 0Q12 6 5 14', gleam, 2.6, 0.64),
  organza: line('M0 14L14 0', gleam, 2.8, 0.65) + line('M0 11L11 0', gleam, 0.85),
}

// Pattern strokes sit on solid garment fills. A change in material can change
// the weave or sheen, never the opacity of the foundation underneath it.
function textile(p: Parts, c: Custom, key: string, rear: boolean) {
  const id = key + 'weave-'
  const { active, fabric, cover, panel } = fabricRule(p)
  const motif = (text: string) =>
    /菱格/.test(text)
      ? 'diamond'
      : /格纹|千鸟格|小格/.test(text)
        ? 'check'
        : /圆点|波点|星点|星芒/.test(text)
          ? 'dot'
          : /横条|海魂/.test(text)
            ? 'horizontal'
            : /条纹/.test(text)
              ? 'stripe'
              : /雏菊|碎花|小花|印花|叶纹|花藤|花枝|瓷花/.test(text)
                ? 'flower'
                : ''
  const same = c.lower === c.swatch || !c.lower
  const clauses = c.zh.split(/[，。]/)
  const split = same ? -1 : clauses.findIndex((clause) => /裙|裤/.test(clause))
  const original = motif(split < 0 ? c.zh : clauses.slice(0, split).join(''))
  const second = split < 0 ? '' : motif(clauses.slice(split).join(''))
  const localSleeve = /只在泡袖|肩袖布满|半透雪纺袖|肩袖散布|罩衫是透光/.test(c.zh)
  const localSide = /侧腰菱形/.test(c.zh)
  const overlaySkirt = /半透明雪纺(?:裹裙|只在膝下)|网纱仅作外罩/.test(c.zh)
  const current = ['', 'voile', 'chiffon', 'flower', 'organza', 'mesh'][fabric]
  const used = new Set<string>()
  function overlay(d: string, area: 'upper' | 'sleeve' | 'bottom' | 'side' | 'hem' | 'yoke') {
    const local = cover !== 3 && panel !== 0
    const apply =
      active &&
      (!local ||
        (panel === 1 && (area === 'sleeve' || area === 'yoke')) ||
        (panel === 2 && area === 'side') ||
        (panel === 3 && rear && area === 'upper') ||
        (panel === 4 && area === 'hem') ||
        (panel === 5 && (area === 'upper' || area === 'sleeve')))
    let standard = ''
    if (area === 'side' && localSide) standard = 'diamond'
    else if (area === 'bottom' && overlaySkirt) standard = /网纱/.test(c.zh) ? 'mesh' : 'chiffon'
    else if (localSleeve && (area === 'sleeve' || (area === 'yoke' && /肩袖/.test(c.zh))))
      standard = original || 'chiffon'
    else if (!localSleeve && !localSide) {
      if (area === 'bottom') standard = second || (same ? original : '')
      if (area === 'upper' || area === 'sleeve') standard = original
    }
    const tag = apply ? current : active ? '' : standard
    if (!tag) return ''
    used.add(tag)
    return path(d, `url(#${id}${tag})`, 'none', 1, tag === 'horizontal' ? 0.89 : apply ? 0.36 : 0.62)
  }
  const defs = () =>
    [...used]
      .map(
        (tag) =>
          `<pattern id="${id}${tag}" width="14" height="14" patternUnits="userSpaceOnUse">${tags[tag]}</pattern>`,
      )
      .join('')
  return { defs, overlay }
}

type Drape = {
  b: Body
  cut: Cut
  cloth: string
  lower: string
  white: string
  skin: string
  dark: string
  rear: boolean
  weave: ReturnType<typeof textile>
}

// Necklines use shoulder-local coordinates. Invert the shear at the waist so
// the two edges meet the belt exactly even when one shoulder is raised.
export function bodiceOutline(
  { dx, dy, width, slope, fit }: Pick<Body, 'dx' | 'dy' | 'width' | 'slope' | 'fit'>,
  rear = false,
) {
  const h = 77 - dy * 0.6,
    tilt = slope / 44,
    lean = (-dx * 0.63) / h,
    bust = (fit.bust - (rear ? Math.max(0, fit.bust - 37) * 0.55 : 0)) / fit.shoulder
  const transform = `matrix(${width} ${tilt} ${lean} 1 ${dx} ${127 + dy})`
  const waist = (s: number, depth = 0): V => {
    const x = (s * fit.waist - lean * depth) / (width - lean * tilt)
    return [x, h + depth - tilt * x]
  }
  const [lx, ly] = waist(-1),
    [rx, ry] = waist(1)
  const top = 'M-44 0Q-29 -6 -13 -14L-13 -21H13L13 -14Q29 -6 44 0'
  const base =
    top +
    `C43 14 ${bust} 18 ${bust} 32C${bust} 49 ${rx} ${ry - 17} ${rx} ${ry}` +
    `L${waist(1, 11)}L${waist(-1, 11)}L${lx} ${ly}` +
    `C${lx} ${ly - 17} ${-bust} 49 ${-bust} 32C${-bust} 18 -43 14 -44 0Z`
  const darts = sides.map((s) => {
    const [x, y] = waist(s),
      edge = s * bust,
      inset = x - s * 7
    return {
      panel: `M${edge} 32C${edge} 49 ${x} ${y - 17} ${x} ${y}H${inset}Q${inset} 53 ${edge - 9 * s} 32Z`,
      stitch: `M${edge - 9 * s} 32Q${inset} 53 ${inset} ${y - 2}`,
    }
  })
  return { transform, base, darts }
}

function bodice({ b, cut, cloth, lower, white, skin, dark, rear, weave }: Drape) {
  const { neck, text } = cut
  const { transform, base, darts } = bodiceOutline(b, rear)
  const deepV = !rear && /深[VＶ]/i.test(text)
  let detail = path(base, cloth, dark, 0.65) + weave.overlay(base, 'upper')
  if (/肩袖/.test(text)) detail += weave.overlay('M-43 0Q0 -24 43 0V21H-43Z', 'yoke')
  if (/吊带|单肩|挂脖|细肩带/.test(text) && !/一侧有长袖/.test(text) && cut.sleeve === 'bare')
    detail += weave.overlay('M-39 9Q0 3 39 9L37 28H-37Z', 'yoke')
  for (const { panel, stitch } of darts)
    detail += weave.overlay(panel, 'side') + line(stitch, seam, 1.3, 0.21)
  // This line runs from the left armhole to the right. The skin fill is
  // restricted to the shoulder yoke. All bodices retain a fully lined base.
  let edge: string
  let trim = ''
  switch (neck) {
    case 'straight':
      edge = 'M-44 19H44'
      trim +=
        line('M-42 22H42', gleam, 6) + mirror(path('M-40 27L-30 28Q-17 57 -22 74Q-28 52 -40 27', gleam))
      break
    case 'sweetheart':
      edge = rear ? 'M-44 0Q0 16 44 0' : 'M-44 0L-32 -4Q-20 -3 0 18Q20 -3 32 -4L44 0'
      break
    case 'one':
      edge = 'M-44 14Q-4 12 25 -10L44 0'
      trim += line('M-40 20Q-3 16 29 -7M-38 27Q0 20 31 -4', gleam, 1.2, 0.44)
      if (/扇形|扇褶/.test(text)) {
        const fan = 'M22 7L12 -9L17 -9L18 -15L23 -13L26 -20L29 -16L34 -18L36 -13L43 -13L40 -9L47 -7Z'
        trim +=
          path(fan, '#dda58b', '#ae7057', 0.85) +
          line('M17 -9L22 7L23 -13M22 7L29 -16M22 7L36 -13M22 7L40 -9', gleam, 1.25, 0.72) +
          ellipse(22, 7, 3, 3, gold)
      } else if (/荷叶/.test(text)) {
        trim += path('M24 -10Q42 -10 44 3Q40 0 37 1L42 9Q34 5 33 8L38 17Q27 12 24 -10Z', cloth, dark, 1)
      } else if (/扣|星簇/.test(text)) {
        trim += ellipse(25, -2, 2.1, 2.1, gold) + ellipse(19, 2, 2.1, 2.1, gold)
      }
      break
    case 'off':
      edge = 'M-44 9Q0 13 44 9'
      trim +=
        path('M-44 9Q0 13 44 9L43 26Q0 31 -43 26Z', cloth, dark, 0.85) +
        weave.overlay('M-44 10Q0 14 44 10L43 25Q0 30 -43 25Z', 'sleeve') +
        line(/交叉/.test(text) ? 'M-43 11L42 24M-42 24L43 11' : 'M-42 23Q0 28 42 23', gleam, 2, 0.58)
      break
    case 'straps': {
      edge = /心形/.test(text)
        ? 'M-44 19Q-20 7 0 21Q20 7 44 19'
        : /方领/.test(text)
          ? 'M-44 19L-28 14H28L44 19'
          : /V形|V领/.test(text)
            ? 'M-44 17L-28 10L0 25L28 10L44 17'
            : 'M-44 17L-28 12Q0 23 28 12L44 17'
      const strap =
        rear && /交叉肩带/.test(text)
          ? 'M-27 15L29 -7'
          : /两组|双带|平行细带/.test(text)
            ? 'M-25 15L-26 -8M-32 16L-33 -5'
            : 'M-27 15L-29 -7'
      trim += mirror(
        line(strap, dark, 5) +
          line(strap, cloth, 3.2) +
          (/方扣|矩形扣/.test(text) ? path('M-34 3H-23V9H-34Z', 'none', gold, 1.8) : ''),
      )
      if (/肩带顶端.{0,10}蝴蝶结/.test(text))
        trim += mirror(path('M25 -6Q40 -17 33 -4Q40 5 25 -6Q12 4 18 -5Q10 -16 25 -6Z', cloth, dark, 0.9))
      if (!rear && /堆领|荡领|垂成三道弧褶/.test(text))
        trim += line('M-30 14Q3 38 30 14M-23 23Q0 42 23 23', gleam, 1.6, 0.65)
      break
    }
    case 'halter':
      edge = deepV
        ? 'M-44 22Q-23 9 -14 -13L0 30L14 -13Q23 9 44 22'
        : 'M-44 22Q-23 9 -14 -13Q0 -10 14 -13Q23 9 44 22'
      trim +=
        path('M-14 -17Q0 -13 14 -17L15 -8Q0 -5 -15 -8Z', cloth, dark, 0.9) +
        mirror(line('M-7 -5L-26 24M-7 -5L-16 25', gleam, 1.3, 0.48))
      if (!rear && /圆环|小金环/.test(text))
        trim += path('M-6 -7a6 6 0 1 0 12 0a6 6 0 1 0 -12 0', 'none', gold, 2.3)
      break
    case 'square':
      edge = 'M-44 0L-23 -9V15H23V-9L44 0'
      break
    case 'boat':
      edge = 'M-44 0L-31 -6Q0 9 31 -6L44 0'
      break
    case 'stand':
      edge = 'M-44 0L-15 -13Q0 -8 15 -13L44 0'
      trim +=
        path('M-15 -20Q0 -15 15 -20L16 -5Q0 2 -16 -5Z', cloth, dark, 1) +
        line('M-14 -16Q0 -11 14 -16', gleam, 1.25, 0.68)
      if (!rear && /斜襟|旗袍/.test(text))
        trim += line('M3 -3Q-4 11 -37 30M-9 10L-5 16M-22 18L-19 24', gleam, 2.2, 0.83)
      break
    case 'lapel':
    case 'wrap':
      edge = deepV ? 'M-44 0L-21 -12L0 31L21 -12L44 0' : 'M-44 0L-19 -12L0 21L19 -12L44 0'
      if (!rear) {
        if (neck === 'lapel')
          trim +=
            path('M-19 -10L0 36L19 -10Q0 9 -19 -10Z', white) +
            mirror(path('M-18 -13L-31 4L-22 9L-30 15L0 42Z', cloth, dark, 1.3))
        trim +=
          line('M20 -10Q11 27 -28 61', dark, 3, 0.69) + line('M20 -10Q10 26 -29 60', gleam, 1.55, 0.85)
      }
      break
    case 'collar': {
      const polo = /球衫|运动翻领/.test(text)
      edge = 'M-44 0L-17 -13L0 14L17 -13L44 0'
      if (!rear && /海军领|水手领/.test(text))
        trim += mirror(
          path('M-17 -13L-38 0L-27 19L0 31L0 13Z', white, dark, 0.9) +
            line('M-34 2L-25 16L0 27', lower, 2),
        )
      else if (!rear)
        trim +=
          mirror(
            path(
              'M-17 -13L-26 2L-11 15L0 12Z',
              polo ? lower : /内搭|叠在/.test(text) ? white : cloth,
              dark,
              1.1,
            ),
          ) + line('M0 14V64', dark, 1, 0.51)
      break
    }
    default:
      edge = 'M-44 0L-17 -12Q0 18 17 -12L44 0'
  }
  if (rear && ['square', 'wrap', 'lapel', 'collar'].includes(neck))
    edge = 'M-44 0L-19 -12Q0 -4 19 -12L44 0'
  detail +=
    path(edge + 'L44 0Q26 -9 13 -14V-23H-13V-14Q-26 -9 -44 0Z', skin) +
    line(edge, /花边|蕾丝|银白|白滚条/.test(text) ? gleam : dark, 1.9, 0.85) +
    trim
  if (!rear && /衬衫|开衫|夹克|短外套|纽扣|前襟|门襟/.test(text) && neck !== 'one') {
    detail += line('M0 16V76', dark, 1.7, 0.39)
    for (let i = 0; i < 4; i++) detail += ellipse(0, 20 + 15 * i, 2.1, 2.1, gold)
  }
  if (!rear && /下层方领/.test(text)) detail += line('M-23 -3V18H23V-3', gleam, 1.7, 0.84)
  if (!rear && /拉链/.test(text)) {
    const zip = /斜拉链/.test(text) ? 'M-14 26L12 72' : 'M0 -4V36'
    detail += line(zip, seam, 3.4, 0.7) + line(zip, gleam, 1.4, 0.86)
  }
  if (!rear && /月牙|腰部留小椭圆/.test(text)) {
    const opening = ellipse(-23, 56, 4, 10, skin) + line('M-20 45Q-14 55 -20 66', gleam, 1.2, 0.76)
    detail += /两侧腰/.test(text) ? mirror(opening) : opening
  }
  if (/短罩衫/.test(text)) detail += mirror(line('M-25 2L-19 66L0 75', white, 8))
  if (/背带裤/.test(text))
    detail +=
      mirror(line('M-29 -6L-19 32', lower, 8)) +
      path('M-24 25H24L31 83H-31Z', lower, dark, 1) +
      path('M-13 36H13V52L0 59L-13 52Z', 'none', gleam, 1.15) +
      mirror(path('M-25 21H-16V29H-25Z', 'none', gold, 2))
  if (/连帽/.test(text))
    detail += mirror(
      path('M-16 -15Q-37 -25 -43 3L-10 12Z', cloth, dark, 1.3) + line('M-11 9L-14 38', gleam, 1.85),
    )
  if (/长披带|短披风/.test(text)) detail += ellipse(26, -3, 3, 3, gold)
  // A short top can end just above the waistband. Keep its bottom edge well
  // below the neckline and the lower garment on its original high waist.
  const gap = /中段腰腹/.test(text) ? 15 : /一线腰腹|窄条腰线|腰间留一线/.test(text) ? 7 : 0
  if (!gap) return g(transform, detail)
  const x = b.dx * 0.37,
    y = 204 + b.dy * 0.4,
    w = b.fit.waist
  const top = x + (b.dx * 0.63 * gap) / (77 - b.dy * 0.6)
  const band = `M${top - w} ${y - gap}Q${top} ${y + 3 - gap} ${top + w} ${y - gap}`
  return (
    g(transform, detail) +
    path(`${band}L${x + w} ${y + 5}H${x - w}Z`, skin) +
    line(band, /白色滚边/.test(text) ? gleam : dark, 1.7)
  )
}

// Capes and ribbons hang from a shoulder behind both the arms and the skirt.
function backPanel({ b, cut, cloth, dark }: Drape) {
  const { text } = cut
  if (/燕尾/.test(text))
    return path(
      `M${b.dx * 0.37 + b.fit.waist} 205Q60 215 73 ${legLevel(b.seated ? 342 : 394, b.seated, b.fit)}L29 307Z`,
      cloth,
      dark,
      0.7,
    )
  if (/长披带/.test(text))
    return g(
      pos(b.arms[1].shoulder),
      path('M-16 -7Q26 40 39 281L17 291L7 179L3 240L-16 264Z', cloth, dark, 0.8) +
        line('M-11 -2Q6 42 24 277', gleam, 1.6, 0.72),
    )
  if (!/短披风|小披肩/.test(text)) return ''
  const y = /短披风/.test(text) ? 106 : 49
  return b.arms
    .map(({ shoulder }, i) =>
      g(
        pos(shoulder) + ` scale(${i ? 1 : -1} 1)`,
        path(`M-15 -7Q20 -10 36 ${y}Q12 ${y - 5} -17 ${y - 14}Z`, cloth, dark, 0.75) +
          line(`M1 0L25 ${y - 4}`, gleam, 1.4, 0.55),
      ),
    )
    .join('')
}

// Sleeves and trouser legs consist of joined pieces. The first cap covers the
// joint. The far end is flat for a cuff rather than a rounded limb endpoint.
function segment(a: V, b: V) {
  const len = Math.hypot(a[0] - b[0], a[1] - b[1])
  const place = (s: string) => g(`${pos(a)} rotate(${angle(a, b)})`, s)
  return { len, place }
}
function tube(len: number, start: number, end: number, full = 0, cap = true) {
  return (
    `M${-start} 0Q${-(start + end) / 2 - full} ${len * 0.55} ${-end} ${len}q${end} 3 ${2 * end} 0Q${(start + end) / 2 + full} ${len * 0.55} ${start} 0` +
    (cap ? `a${start} ${start} 0 0 0 ${-2 * start} 0` : '') +
    'Z'
  )
}
function sleeveOn({ b, cut, cloth, white, lower, weave, skin }: Drape, a: Limb, i: number) {
  const rate = b.fit.arm
  const { neck, sleeve, text } = cut
  if (sleeve === 'bare' || (neck === 'one' && i === 0)) return ''
  const { shoulder, elbow, wrist } = a
  const fabric = /叠在本白|内搭(?:白色|米白|象牙白)|奶白插肩|象牙白敞襟/.test(text) ? white : cloth
  const puff = sleeve === 'puff',
    bell = sleeve === 'bell',
    lantern = sleeve === 'lantern'
  const short = puff || sleeve === 'short' || sleeve === 'elbow'
  const off = neck === 'off'
  const length = short ? (sleeve === 'elbow' ? 0.94 : puff ? 0.58 : 0.44) : 1
  const cuff = bell && /小臂|七分/.test(text) ? 0.56 : sleeve === 'rolled' ? 0.34 : 0.91
  const end = (bell ? 21 : lantern ? 10 : 9) * rate
  const elbowRadius = (short ? (puff ? 13 : 15) : bell ? 15 : lantern ? 17 : 12) * rate
  const piece = (
    start: V,
    finish: V,
    s: number,
    t: number,
    full: number,
    cap: boolean,
    last: boolean,
  ) => {
    const { len, place } = segment(start, finish)
    const d = tube(len, s, t, full, cap)
    const border = `M${-t} ${len - 3}q${t} 3 ${t * 2} 0`
    let layers = path(d, fabric) + weave.overlay(d, 'sleeve')
    layers += line(
      `M${-s * 0.74} 4Q${-(s + t + full) * 0.47} ${len / 2} ${-t * 0.75} ${len - 6}`,
      seam,
      0.95,
      0.22,
    )
    if (start === shoulder && /肩窗/.test(text))
      layers += ellipse(0, 10, 8 * rate, 12, seam) + ellipse(0, 10, 6.5 * rate, 10.5, skin)
    if (last)
      layers +=
        line(border, /球衫|运动翻领/.test(text) ? lower : seam, 5, 0.31) + line(border, gleam, 1.7, 0.7)
    if (!cap) layers += line(`M${-s} 1H${s}`, gleam, 1.3, 0.71)
    return place(layers)
  }
  const start = off ? from(shoulder, elbow, 0.17) : shoulder
  const upper = piece(
    start,
    from(shoulder, elbow, length),
    (sleeve === 'gigot' ? 21 : puff ? 18 : 15) * rate,
    elbowRadius,
    puff ? 10 : lantern ? 4 : 1,
    !off,
    short,
  )
  const forearm = short
    ? ''
    : piece(elbow, from(elbow, wrist, cuff), elbowRadius, end, lantern ? 12 : bell ? -3 : 1, true, true)
  return `<g data-sleeve="${sleeve}">${upper}${forearm}</g>`
}

function trouserLeg({ b, cut, lower, weave }: Drape, i: number) {
  const { hip, knee, ankle } = b.feet[i]
  const { wide, hem, text } = cut
  const short = cut.lower === 'shorts'
  const thigh = (wide ? 26 : 24) * b.fit.thigh,
    joint = short ? 19 * b.fit.thigh : (wide ? 23 : 18) * b.fit.calf
  const end = (wide ? 24 : /微喇/.test(text) ? 21 : /束脚|锥形/.test(text) ? 11 : 16) * b.fit.calf
  const shortCut = /泳装短裤|平角短裤|热裤/.test(text)
  const length = hem === 'bermuda' ? 0.91 : b.seated ? (shortCut ? 0.6 : 0.77) : shortCut ? 0.38 : 0.54
  const piece = (a: V, z: V, r1: number, r2: number, last: boolean) => {
    const { len, place } = segment(a, z)
    const d = tube(len, r1, r2, wide || short ? 0 : 1)
    let layers = path(d, lower) + weave.overlay(d, 'bottom')
    // Keep an inner seam visible on adjacent and crossed pant legs.
    const inner = i ? -1 : 1
    layers += line(`M${inner * (r1 - 1)} 2L${inner * (r2 - 1)} ${len - 1}`, seam, 1.6, 0.44)
    const edge = `M${-r2} ${len - 4}q${r2} 3 ${r2 * 2} 0`
    if (last)
      layers +=
        weave.overlay(`M${-r2} ${len - 13}H${r2}V${len}H${-r2}Z`, 'hem') +
        line(edge, seam, 1, 0.55) +
        line(edge, gleam, /翻出|翻边|宽边/.test(text) ? 6 : 1.55, 0.46)
    layers +=
      line(`M0 3L0 ${len - (last ? 7 : 0)}`, seam, 1.25, 0.31) +
      line(`M1 3L1 ${len - (last ? 7 : 0)}`, gleam, 1, 0.31)
    return place(layers)
  }
  const upper = piece(hip, from(hip, knee, short ? length : 1), thigh, joint, short)
  const lowerLeg = short
    ? ''
    : piece(knee, from(knee, ankle, hem === 'calf' ? 0.46 : 0.93), joint, end, true)
  return `<g data-leg="${i}">${upper}${lowerLeg}</g>`
}

/** The visible leg begins at the garment's actual hem. Widen the hem where a
 * stride crosses it, then use its curve as the clip for both legs and shoes. */
export function hemLine(
  { feet, fit }: Pick<Body, 'feet' | 'fit'>,
  shift: number,
  y: number,
  minimum: number,
  tilt = 0,
) {
  let radius = minimum
  const include = (a: V, z: V, r: number) => {
    if (a[1] === z[1]) return
    const t = (y - a[1]) / (z[1] - a[1])
    if (t >= 0 && t <= 1) radius = Math.max(radius, Math.abs(from(a, z, t)[0] - shift) + r)
  }
  for (const { hip, knee, ankle } of feet) {
    include(hip, knee, 22 * fit.thigh)
    include(knee, ankle, 15 * fit.calf)
  }
  const at = (t: number): V => [shift + radius * t, y + tilt * t + 6 * (1 - t * t)]
  const edge = `M${at(-1)}Q${shift} ${y + 12} ${at(1)}`
  const below = `${edge}H250V600H-250V${y - tilt}Z`
  return { radius, at, edge, below }
}

function skirt({ b, cut, lower, weave }: Drape, wx: number, wy: number, w: number) {
  const { hem, full, pleats, fitted, text } = cut
  const { seated, feet, fit } = b,
    rate = fit.hips / 44,
    [{ knee: l }, { knee: r }] = feet
  const short = hem === 'short',
    fish = !seated && hem === 'ankle' && /鱼尾/.test(text),
    tulip = /花苞/.test(text)
  const lengths = seated ? [285, 302, 344, 384] : [304, 354, 394, 457]
  const y = legLevel(lengths[short ? 0 : hem === 'knee' ? 1 : hem === 'midi' ? 2 : 3], seated, fit)
  const shift = (l[0] + r[0]) * 0.5 * (short ? 0.55 : 1)
  const spread = Math.max(Math.abs(l[0] - shift), Math.abs(r[0] - shift))
  const room = Math.max((fitted ? 43 : 48) * rate, spread + (short ? 19 : fitted ? 21 : 27) * rate)
  const minimum = Math.max(
    room,
    ((fitted ? 44 : short ? (pleats ? 77 : 63) : full ? 99 : 68) + (fish ? 14 : 0)) * rate,
  )
  const hip = (tulip ? 81 : 46) * rate
  const tilt = /斜向下摆/.test(text) ? 22 : /斜摆|斜襟短裙|一侧比另一侧/.test(text) ? 10 : 0
  const { at, edge, radius, below } = hemLine(b, shift, y, minimum, tilt)
  const control = (s: number): V => {
    const extra = short && seated ? 8 * s : 0
    const target = shift + s * radius
    return [extra + s * hip + (target - s * hip) * (tulip ? 0.38 : 0.51), wy + (y - wy) * 0.57]
  }
  // Trace both sides from the waist. Reverse the right curve so the hem
  // remains continuous when the knees shift together on a seat.
  const flare = legLevel(384, seated, fit),
    sweep = legLevel(426, seated, fit)
  const fittedSide = (s: number) => {
    const x = wx + s * w,
      hipX = s * fit.hips,
      mid = (249 + y) / 2
    return s < 0
      ? `C${x} ${wy + 13} ${hipX} 224 ${hipX} 249Q${hipX} ${mid} ${at(-1)}`
      : `Q${hipX} ${mid} ${hipX} 249C${hipX} 224 ${x} ${wy + 13} ${x} ${wy}`
  }
  const left =
    `M${wx - w} ${wy}` +
    (fish
      ? `C${-hip} 255 ${shift - room} ${flare - 39} ${shift - room} ${flare}Q${shift - room} ${sweep} ${at(-1)}`
      : fitted
        ? fittedSide(-1)
        : `C${-hip} ${wy + 28} ${control(-1)} ${at(-1)}`)
  const right = fish
    ? `Q${shift + room} ${sweep} ${shift + room} ${flare}C${shift + room} ${flare - 39} ${hip} 255 ${wx + w} ${wy}`
    : fitted
      ? fittedSide(1)
      : `C${control(1)} ${hip} ${wy + 28} ${wx + w} ${wy}`
  const d = `${left}Q${shift} ${y + 12} ${at(1)}${right}Z`
  let layers = path(d, lower, seam, 0.5) + weave.overlay(d, 'bottom')
  const count = fitted && !fish ? 2 : pleats ? 11 : full ? 7 : 4
  for (let i = 1 - count; i < count; i++) {
    const t = i / count
    if (/马面/.test(text) && Math.abs(t) < 0.34) continue
    const start: V = [wx + t * w, wy + 6]
    const middle: V = [shift + t * room, fish ? flare + 3 : wy + (y - wy) * 0.46]
    const fold = `M${start}Q${middle} ${at(t)}`
    layers +=
      path(`${fold}L${at(t + 0.48 / count)}Z`, seam, 'none', 1, pleats ? 0.18 : 0.075) +
      line(fold, gleam, pleats ? 1.55 : 0.95, pleats ? 0.43 : 0.23)
  }
  if (/阶梯|三层|荷叶摆|褶边/.test(text)) {
    for (const fraction of /三层/.test(text) ? [0.42, 0.73] : [0.69]) {
      const mx = wx + (shift - wx) * fraction,
        my = wy + (y - wy) * fraction,
        span = w + (radius - w) * fraction
      const seamline = `M${mx - span} ${my}Q${mx} ${my + 9} ${mx + span} ${my}`
      layers += line(seamline, seam, 4, 0.28) + line(seamline, gleam, 1.4, 0.83)
    }
  }
  if (/前摆交叠|裙片交叠|裹合裙片|斜襟短裙/.test(text))
    layers += line(
      `M${wx + w * 0.8} ${wy}Q${shift + radius * 0.9} ${y - 22} ${at(-0.44)}`,
      seam,
      1.45,
      0.47,
    )
  layers += weave.overlay(
    `${edge}l-5 -16Q${shift} ${y - 4} ${shift - radius + 5} ${y - tilt - 16}Z`,
    'hem',
  )
  layers += g('translate(0 -4)', line(edge, gleam, /蕾丝|织带|宽折边/.test(text) ? 4 : 1.5, 0.7))
  if (cut.lower === 'skort') layers += g('translate(0 -9)', line(edge, gleam, 2, 0.85))
  return { layers, below }
}

function waist(stage: Drape) {
  const { b, cut, lower, weave, rear } = stage
  const x = b.dx * 0.37,
    y = 204 + b.dy * 0.4,
    w = b.fit.waist
  const pants = cut.lower === 'trousers' || cut.lower === 'shorts'
  const waistline = `M${x - w} ${y}Q${x} ${y + 5} ${x + w} ${y}`
  let layers = '',
    below = ''
  if (pants) {
    const r = b.fit.hips
    const hipY = b.feet[0].hip[1]
    const top = `${waistline}C${x + w} ${y + 12} ${r} 224 ${r} ${hipY}Q0 ${hipY + 20} ${-r} ${hipY}C${-r} 224 ${x - w} ${y + 12} ${x - w} ${y}Z`
    layers +=
      path(top, lower) +
      weave.overlay(top, 'bottom') +
      line(
        `M${x} ${y + 7}L0 256M${x - w + 10} ${y + 6}L${-r + 6} 232M${x + w - 10} ${y + 6}L${r - 6} 232`,
        seam,
        1.3,
        0.62,
      )
    if (!rear) layers += ellipse(x, y + 8, 2.3, 2.3, gold)
  } else {
    const skirtPiece = skirt(stage, x, y, w)
    layers = skirtPiece.layers
    below = skirtPiece.below
  }
  const belt = `${waistline}v9Q${x} ${y + 14} ${x - w} ${y + 9}Z`
  layers += path(belt, lower, seam, 0.52) + g('translate(0 2)', line(waistline, gleam, 1.3, 0.47))
  if (!rear && /腰带|方扣|腰封|腰头/.test(cut.text))
    layers += path(`M${x - 6} ${y + 2}h12v9h-12Z`, 'none', gold, 1.55)
  return { lowerBody: `<g data-lower="${cut.lower}" data-hem="${cut.hem}">${layers}</g>`, below }
}

export function garment(c: Custom, p: Parts, b: Body, id: string, dark: string, rear: boolean) {
  const cut = cutOf(c),
    weave = textile(p, c, id, rear)
  const ref = (s: string) => `url(#${id}${s})`
  const stage: Drape = {
    b,
    cut,
    dark,
    weave,
    rear,
    cloth: ref('fabric'),
    skin: ref('skin'),
    lower: ref('legs'),
    white: ref('white'),
  }
  const { lowerBody, below } = waist(stage)
  return {
    defs: weave.defs,
    below,
    back: backPanel(stage),
    torso: `<g data-neck="${cut.neck}">${bodice(stage)}${lowerBody}</g>`,
    split: cut.lower === 'trousers' || cut.lower === 'shorts',
    trousers: cut.lower === 'trousers',
    ankle: (knee: V, ankle: V) =>
      limb(
        from(knee, ankle, cut.hem === 'calf' ? 0.38 : 0.85),
        ankle,
        (cut.hem === 'calf' ? 12 : 9) * b.fit.calf,
        8 * b.fit.calf,
        hosieryColor(p.hosiery) || stage.skin,
        1,
      ),
    leg: (i: number) => (cut.lower === 'shorts' || cut.lower === 'trousers' ? trouserLeg(stage, i) : ''),
    sleeve: (a: Limb) => sleeveOn(stage, a, b.arms.indexOf(a)),
  }
}
