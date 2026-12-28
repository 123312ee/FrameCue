/** Shared sketch primitives and garment shapes anchored to the studio's existing joints. */
import type { Custom } from './engine.ts'
import type { Parts } from './catalog.ts'
import { hosieryColor } from './finishing.ts'
import { contour } from './illustration-contour.ts'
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
export function limb(
  start: V,
  end: V,
  w1: number,
  w2: number,
  color: string,
  bend = 0,
  surface?: (d: string) => string,
) {
  const len = Math.hypot(start[1] - end[1], start[0] - end[0])
  const d = `M${-w1} 0C${-w1 - bend} ${0.42 * len} ${-w2} ${0.78 * len} ${-w2} ${len}a${w2} ${w2} 0 0 0 ${2 * w2} 0C${w2} ${0.75 * len} ${w1 + bend} ${0.42 * len} ${w1} 0a${w1} ${w1} 0 0 0 ${-w1 * 2} 0`
  return g(pos(start) + ` rotate(${angle(start, end)})`, path(d, color) + (surface?.(d) ?? ''))
}

type Body = {
  fit: Figure
  dx: number
  dy: number
  width: number
  slope: number
  seated: boolean
  arms: Limb[]
  head: V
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
  if (/泡泡?袖|蓬松小袖|蓬起的(?:露肩)?袖|蓬松(?:的)?短袖/.test(text)) return 'puff'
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
  const pleats = /百褶|褶裙|密褶|短褶|压褶|细褶/.test(text)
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
  check:
    path('M0 0H7V14H0Z', gleam, 'none', 0, 0.65) +
    path('M0 0H14V7H0Z', gleam, 'none', 0, 0.65) +
    path('M7 7H14V14H7Z', seam, 'none', 0, 0.28) +
    line('M8 0V14M0 8H14', seam, 0.44, 0.46),
  dot: ellipse(3, 3, 1.65, 1.65, gleam) + ellipse(10, 10, 1.65, 1.65, gleam),
  horizontal: line('M0 3H14M0 10H14', '#233d62', 3),
  stripe: line('M3 0V14M10 0V14', gleam, 0.95, 0.77),
  flower:
    line('M-2 10Q8 11 16 0M8 7C2 -1 0 6 8 7C15 14 15 7 8 7Z', gleam, 1.4) +
    ellipse(8, 7, 1.6, 1.6, gold),
  diamond: line('M0 7L7 0L14 7L7 14Z', gleam, 1.4) + ellipse(7, 7, 1.1, 1.1, gold),
  damask: line(
    'M7 0Q1 4 5 7Q7 10 8 7C9 3 3 6 6 11L7 14M0 7Q4 2 6 4M9 4Q10 2 14 7M9 8Q11 7 12 10',
    gleam,
    0.55,
    0.22,
  ),
  rib:
    line('M1 0V14M4.5 0V14M8 0V14M11.5 0V14', seam, 0.86, 0.19) +
    line('M1.8 0V14M5.3 0V14M8.8 0V14M12.3 0V14', gleam, 0.63, 0.27),
  denim:
    line('M-7 14L7 0M0 14L14 0M7 14L21 0', seam, 0.96, 0.15) +
    line('M-4 14L10 0M3 14L17 0M10 14L24 0', gleam, 1.12, 0.26),
  linen:
    line('M0 4H14M0 9H14M4 0V14M11 0V14', seam, 0.5, 0.15) +
    line('M0 3H14M0 10H14M5 0V14M12 0V14', gleam, 0.66, 0.31),
  lace:
    line('M0 0L14 14M0 14L14 0M7 0L14 7L7 14L0 7Z', seam, 0.57, 0.42) +
    line('M0 12Q7 9 14 2M8 7C1 -2 -1 6 8 7C15 16 17 7 8 7Z', gleam, 1.36, 0.98) +
    ellipse(8, 7, 1.36, 1.36, gleam),
  mesh:
    line('M0 0L14 14M0 14L14 0M0 7L7 0M0 7L7 14M7 0L14 7M7 14L14 7', gleam, 0.85) +
    line('M0 1L13 14M1 14L14 1M0 8L8 0M0 6L8 14M6 0L14 8M6 14L14 6', seam, 0.62, 0.51),
  voile:
    line('M1 0V14M4.5 0V14M8 0V14M11.5 0V14', gleam, 1.23, 0.74) +
    line('M7 0V14M13 0V14', seam, 0.7, 0.25),
  chiffon:
    line('M3 0Q9 6 3 14M10 0Q16 6 10 14', gleam, 1.68, 0.76) + line('M9 0Q15 6 9 14', seam, 1.15, 0.37),
  organza:
    line('M4 0V14M11 0V14M0 4H14M0 11H14', gleam, 1.3, 0.87) +
    line('M5 0V14M12 0V14M0 5H14M0 12H14', seam, 0.76, 0.46),
}

function motif(text: string) {
  for (const [pattern, tag] of [
    [/菱格/, 'diamond'],
    [/格纹|千鸟格|小格|细格/, 'check'],
    [/圆点|波点|星点|星芒/, 'dot'],
    [/横条|海魂/, 'horizontal'],
    [/条纹/, 'stripe'],
    [/暗纹|提花|织锦|云纹/, 'damask'],
    [/蕾丝|花边网/, 'lace'],
    [/雏菊|碎花|小花|印花|叶纹|花藤|花枝|瓷花/, 'flower'],
    [/罗纹|坑条|绞花/, 'rib'],
    [/牛仔/, 'denim'],
    [/亚麻|棉麻/, 'linen'],
    [/网纱|网眼/, 'mesh'],
    [/欧根纱/, 'organza'],
    [/雪纺/, 'chiffon'],
    [/薄纱/, 'voile'],
    [/缎面|真丝|绢面|亮面|漆皮/, 'satin'],
    [/天鹅绒|丝绒/, 'velvet'],
  ] as const)
    if (pattern.test(text)) return tag
  return ''
}

// Pattern strokes sit on solid garment fills. A change in material can change
// the weave or sheen, never the opacity of the foundation underneath it.
export function textile(p: Parts, card: Custom | undefined, key: string, rear: boolean) {
  const id = key + 'weave-'
  const { active, fabric, cover, panel } = fabricRule(p)
  const c = card ?? { zh: '' }
  const same = card && (card.lower === card.swatch || !card.lower)
  const clauses = c.zh.split(/[，。]/)
  const split = same ? -1 : clauses.findIndex((clause) => /裙|裤/.test(clause))
  const original = card
    ? motif(split < 0 ? c.zh : clauses.slice(0, split).join(''))
    : ['rib', 'linen', '', '', 'denim', 'satin'][p.outfit]
  const second = card
    ? split < 0
      ? ''
      : motif(clauses.slice(split).join(''))
    : ['denim', '', '', '', 'denim', 'satin'][p.outfit]
  const localSleeve = /只在泡袖|肩袖布满|半透雪纺袖|肩袖散布|罩衫是透光/.test(c.zh)
  const localSide = /侧腰菱形/.test(c.zh)
  const overlaySkirt = /半透明雪纺(?:裹裙|只在膝下)|网纱仅作外罩/.test(c.zh)
  const current = ['', 'voile', 'chiffon', 'lace', 'organza', 'mesh'][fabric]
  const used = new Set<string>()
  const fineCheck = /小格|细格/.test(c.zh)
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
    const tag = apply ? current : standard
    if (!tag) return ''
    used.add(tag)
    return path(
      d,
      `url(#${id}${tag})`,
      'none',
      1,
      tag === 'horizontal' ? 0.89 : apply ? 0.55 : tag === 'check' ? 0.91 : 0.62,
    )
  }
  function surface(shape: ReturnType<typeof contour>, area: 'sleeve' | 'bottom') {
    if (
      Math.abs(shape.turn) < 14 ||
      (!active && ['satin', 'velvet'].includes(area === 'sleeve' ? original : second || original))
    )
      return overlay(shape.outline, area)
    const { upper, lower } = shape.panels()
    const coat = overlay(upper, area)
    return coat ? coat + g(shape.joint, overlay(lower, area)) : ''
  }
  const defs = () =>
    [...used]
      .map((tag) => {
        const name = id + tag
        if (tag === 'satin' || tag === 'velvet') {
          const glossy = tag === 'satin'
          return `<linearGradient id="${name}" x2=".93" y2=".22"><stop stop-color="${seam}" stop-opacity=".43"/><stop offset="${glossy ? 0.23 : 0.42}" stop-color="${gleam}" stop-opacity="${glossy ? 0.65 : 0.24}"/><stop offset=".55" stop-color="${seam}" stop-opacity=".18"/><stop offset=".83" stop-color="${gleam}" stop-opacity="${glossy ? 0.43 : 0.13}"/><stop offset="1" stop-color="${seam}" stop-opacity=".4"/></linearGradient>`
        }
        const scale =
          tag === 'check' && fineCheck
            ? 0.68
            : tag === 'denim'
              ? 0.37
              : tag === 'linen'
                ? 0.43
                : tag === 'rib'
                  ? 0.77
                  : 1
        return `<pattern id="${name}" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="scale(${scale})">${tags[tag]}</pattern>`
      })
      .join('')
  // A check wraps over the seated lap, then falls with the pleats. Keep its
  // two sets of threads continuous from the gathered waist to the hem.
  let drape = ''
  function draped(d: string, top: V, w: number, base: V, radius: number, tilt: number) {
    if ((active && (cover === 3 || !panel)) || (second || (same ? original : '')) !== 'check')
      return overlay(d, 'bottom')
    const [x, h] = top,
      [shift, y] = base
    const dist = fineCheck ? 9.3 : 13.7
    const topWidth = (w + radius) * 0.56
    const bend = shift * 0.79
    const num = (v: number) => Number(v.toFixed(1))
    let warp = '',
      weft = ''
    const fraction = dist / radius
    for (let t = -1.5; t < 1.5; t += fraction) {
      const u = t + fraction * 0.5
      const yarn = (v: number, z: number, k: number) => num(v + z * k)
      const start = (v: number) => yarn(x, topWidth, v)
      const center = (v: number) => yarn(bend, radius * 1.03, v)
      const end = (v: number) => yarn(shift, radius * 1.09, v)
      const lap = num((h + y) * 0.5)
      warp += `M${start(t)} ${h}Q${center(t)} ${lap} ${end(t)} ${y + 43}H${end(u)}Q${center(u)} ${lap} ${start(u)} ${h}Z`
    }
    for (let v = h; v < y + 36; v += dist) {
      const t = (v - h) / (y - h)
      const skew = num(tilt * t)
      const k = num(7 * t + 12 * Math.sin(Math.PI * t))
      weft += `M${shift - radius - 33} ${num(v - skew)}Q${shift} ${num(v + k)} ${shift + radius + 33} ${num(v + skew)}`
    }
    return path(warp, gleam, 'none', 0, 0.54) + line(weft, gleam, dist * 0.5, 0.56)
  }
  function restrict(d: string, paint: string) {
    const clip = key + 'drape'
    drape = `<clipPath id="${clip}"><path d="${d}"/></clipPath>`
    return `<g clip-path="url(#${clip})">${paint}</g>`
  }
  return {
    defs: () => defs() + drape,
    restrict,
    surface,
    draped,
    overlay,
    ink: (s: string) => `url(#${key}${s})`,
  }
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
  const top = 'M-44 -9Q-29 -10 -13 -14Q0 -19 13 -14Q29 -10 44 -9'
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

// Join the collarbone to the actual chin, even on a heavily tilted shoulder
// line. The points at the neck are specified in world space and inverted
// through the same matrix as the bodice.
function yoke(b: Body, cut: Cut, edge: string, cloth: string, weave: Drape['weave'], rear: boolean) {
  const { head, dx, dy, width, slope, fit } = b
  const tilt = slope / 44,
    lean = (-dx * 0.63) / (77 - dy * 0.6)
  const local = (x: number, y: number): V => {
    const h = y - 127 - dy
    const u = (x - dx - lean * h) / (width - lean * tilt)
    return [u, h - tilt * u]
  }
  const shoulder = 11 * fit.arm
  const chin = (side: number, height = 20) => local(head[0] + side * 11.5, head[1] + height)
  const neck = (side: number) => local(dx + side * 11, 106 + dy)
  const corner = (side: number) => local(dx + side * 16, 110 + dy + side * tilt * 16)
  const edgeLine =
    edge +
    `L44 ${-shoulder}Q26 ${-shoulder - 0.6} ${corner(1)}C${neck(1)} ${chin(1, 31)} ${chin(1)}` +
    `L${chin(-1)}C${chin(-1, 31)} ${neck(-1)} ${corner(-1)}Q-26 ${-shoulder - 0.6} -44 ${-shoulder}Z`
  let paint = path(edgeLine, weave.ink('yoke'))
  if (!rear) {
    const chinShade = `M${chin(-1)}L${chin(1)}L${chin(1, 38)}Q${local(head[0] - 2, head[1] + 42)} ${chin(-1, 43)}Z`
    paint +=
      path(chinShade, weave.ink('underJaw')) +
      path(
        `M${chin(1, 31)}Q${neck(1)} ${corner(1)}Q6 -14 5 -7L${chin(1, 31)}`,
        '#a85950',
        'none',
        0,
        0.14,
      )
  }
  const bare = ['straight', 'off', 'straps', 'halter', 'one'].includes(cut.neck)
  if (!rear && bare) {
    const mark =
      path('M3 -4C12 -9 22 -4 32 -8Q28 -5 17 -5Q11 -5 3 -4', '#a2544e', 'none', 0, 0.38) +
      path('M4 -5Q14 -9 27 -8Q14 -7 9 -5Z', gleam, 'none', 0, 0.55)
    paint +=
      (cut.neck === 'one' ? g('scale(-1 1)', mark) : mirror(mark)) +
      path('M-3 -6Q0 -3 3 -6Q0 -1 -3 -6', '#b45f51', 'none', 0, 0.22)
  }
  if (!bare || cut.neck === 'one') {
    const panel = `M44 1L${cut.neck === 'one' ? '25 -10' : '16 -13'}L16 -16Q30 -15 44 ${-14 * fit.arm}Z`
    const side =
      path(panel, cloth) +
      weave.overlay(panel, 'upper') +
      line(`M17 -16Q30 -15 44 ${-14 * fit.arm}`, gleam, 0.97, 0.52)
    paint += cut.neck === 'one' ? side : mirror(side)
  }
  return paint
}

function suitFront(text: string, cloth: string, white: string, dark: string) {
  const black = /黑色?驳领|黑领/.test(text)
  const lapel = black ? '#1e1821' : cloth
  const edge = black ? '#1c1823' : dark
  const collar = 'M-19 -14L-32 -4L-25 3L-36 6L-3 39L0 37Z'
  let paint =
    path('M-19 -12Q0 7 19 -12L0 39Z', white) +
    mirror(
      path(collar, lapel, edge, 1.15) +
        line('M-20 -11L-1 35M-31 -4L-24 2L-19 -1', gleam, 0.93, 0.51) +
        path('M-35 7L-4 40L-8 39Z', seam, 'none', 0, 0.35),
    )
  const double = /双排/.test(text)
  const button = (x: number, y: number) =>
    g(
      `translate(${x} ${y})`,
      ellipse(0, 0.43, 2.85, 2.75, seam, 0.53) +
        ellipse(0, 0, 2.53, 2.4, gold) +
        ellipse(0, 0.13, 1.79, 1.75, '#ad773a') +
        ellipse(-0.67, -0.7, 1.13, 0.8, gleam, 0.86),
    )
  if (/西装|西服|套装|制服|风衣|领外套/.test(text)) {
    paint += line(double ? 'M0 37L-17 51L-17 78' : 'M0 37V74', edge, 1.23, 0.79)
    for (const y of [49, 67]) paint += double ? button(-12, y) + button(12, y) : button(0, y)
    paint +=
      path('M21 22L35 19L35 22L21 25Z', cloth, dark, 0.75) + line('M21 22L35 19', gleam, 0.72, 0.76)
  }
  return paint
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
    detail +=
      path(panel, seam, 'none', 0, 0.12) + weave.overlay(panel, 'side') + line(stitch, seam, 0.85, 0.29)
  // Fold shadows and edge glints sit above the motif, below the trimmings.
  const centre = (b.fit.bust / b.fit.shoulder) * 0.47
  detail += mirror(
    g(`translate(${centre} 29) rotate(-19)`, ellipse(0, 0, 16, 12, weave.ink('sun'), 0.34)) +
      ellipse(centre * 0.94, 27, 12, 2.9, weave.ink('sun'), 0.18) +
      path('M34 35C32 47 17 51 4 51Q23 54 31 46Z', seam, 'none', 0, 0.13) +
      path('M27 54Q18 57 9 56Q23 57 25 59', gleam, 'none', 0, 0.43) +
      path('M25 66Q18 68 12 66Q21 69 25 69', seam, 'none', 0, 0.15),
  )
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
    case 'off': {
      const strapped = /细带|细肩带|窄肩带|肩带/.test(text)
      edge = strapped ? 'M-44 13Q0 15 44 13' : 'M-44 9Q0 13 44 9'
      if (strapped) {
        const strap = 'M-22 14Q-23 -1 -26 -12.5'
        trim +=
          mirror(
            line(strap, dark, 3.55) +
              line(strap, cloth, 2.25) +
              line(strap, gleam, 0.74, 0.62) +
              path('M-25 7H-21V10H-25Z', 'none', gold, 0.75),
          ) + line('M-42 15Q0 17 42 15', gleam, 1.5, 0.68)
      } else {
        const fold = 'M-44 9Q0 13 44 9L43 26Q0 31 -43 26Z'
        trim +=
          path(fold, cloth, dark, 0.85) +
          weave.overlay(fold, 'sleeve') +
          line(/交叉/.test(text) ? 'M-43 11L42 24M-42 24L43 11' : 'M-42 23Q0 28 42 23', gleam, 2, 0.58)
      }
      break
    }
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
            : 'M-27 15L-29 -12'
      trim += mirror(
        line(strap, dark, 3.75) +
          line(strap, cloth, 2.35) +
          line(strap, gleam, 0.72, 0.43) +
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
        if (neck === 'lapel') trim += suitFront(text, cloth, white, dark)
        else if (/交领|曲裾|斜领|绕襟/.test(text)) {
          const border = /黑(?:色)?(?:宽)?缘/.test(text)
            ? '#241b21'
            : /朱线/.test(text)
              ? '#9c3826'
              : /白/.test(text)
                ? '#ecdfca'
                : dark
          const v = 'M-18 -13Q-12 7 1 24M19 -13Q8 22 -31 61'
          trim +=
            line(v, seam, 9.2, 0.48) +
            line(v, border, 7.7) +
            line('M-16 -14Q-9 8 2 20M17 -13Q6 20 -32 58', gleam, 0.88, 0.85) +
            line('M20 -12Q8 25 -30 63', gold, 0.96, 0.75)
        } else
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
    yoke(b, cut, edge, cloth, weave, rear) +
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
// Both the catalogue cuts and the six starter outfits use this seam line.
// The two surface panels meet across a single continuous sleeve.
export function tailoredSleeve(
  a: Limb,
  rate: number,
  fabric: string,
  fraction: number,
  weave?: Drape['weave'],
  style = 'long',
  trim = '',
) {
  const { shoulder, elbow, wrist } = a
  const last = from(elbow, wrist, fraction)
  const tip = (style === 'bell' ? 20 : style === 'lantern' ? 10 : style === 'rolled' ? 10.5 : 8.1) * rate
  const middle = (style === 'bell' ? 13 : style === 'lantern' ? 15 : 10.95) * rate
  const shape = contour(
    shoulder,
    elbow,
    last,
    [(style === 'gigot' ? 21 : 14.54) * rate, middle, tip],
    [1.8, style === 'lantern' ? 12 : style === 'bell' ? -3 : 2],
  )
  const { outline, joint, cuff, len, span, turn, crease } = shape
  if (Math.abs(turn) > 122) {
    const [upper, fore] = [segment(shoulder, elbow), segment(elbow, last)]
    const top = tube(upper.len, 14.5 * rate, middle, 1.4)
    const arm = tube(fore.len, middle, tip, 1.9)
    const band = `M${-tip} ${fore.len - 3}q${tip} 3 ${tip * 2} 0`
    return (
      upper.place(path(top, fabric) + (weave?.overlay(top, 'sleeve') ?? '')) +
      fore.place(
        path(arm, fabric) +
          (weave?.overlay(arm, 'sleeve') ?? '') +
          line(band, trim || seam, 4.9, 0.65) +
          line(band, gleam, 0.93, 0.76),
      )
    )
  }
  const side = turn > 0 ? -1 : 1
  const t = Math.min(1, Math.abs(turn) / 78 + 0.18)
  let layers =
    path(outline, fabric) +
    (weave?.surface(shape, 'sleeve') ?? '') +
    line(crease(0.81), seam, 0.98, 0.19) +
    line(crease(-0.6), gleam, 0.79, 0.22) +
    path(
      `M${-rate * 9} 3Q${-rate * 12} ${len * 0.33} ${-rate * 7} ${len * 0.74}Q${-rate * 8} ${len * 0.2} ${-rate * 4} 3Z`,
      gleam,
      'none',
      0,
      0.11,
    )
  layers += g(
    `${joint} scale(${side * rate} 1)`,
    path('M7 -4Q4 .7 -9 7Q-2 6 5 -1Z', seam, 'none', 0, 0.27 * t) +
      path('M5 3Q1 7 -4 8Q.7 7 5 2Z', gleam, 'none', 0, 0.24 * t) +
      line('M-6 10Q.7 6 5 6', seam, 0.79, 0.32 * t) +
      path(`M6 9Q5 ${span * 0.68} 5 ${span * 0.76}Q2 ${span * 0.5} 6 9`, seam, 'none', 0, 0.09),
  )
  const border = `M${-tip} -5q${tip} 3 ${tip * 2} 0`
  layers += g(
    cuff,
    path(border + `v5q${-tip} 2 ${-tip * 2} 0Z`, trim || fabric) +
      line(border, seam, 1.5, 0.51) +
      line(`M${-tip} -.6q${tip} 3 ${tip * 2} 0`, gleam, 1.15, 0.73) +
      (style === 'long' && !trim ? ellipse(4.2, -2.9, 1.03, 1.03, gold) : ''),
  )
  return g(`${pos(shoulder)} rotate(${angle(shoulder, elbow)})`, layers)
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
  const length = short ? (sleeve === 'elbow' ? 0.94 : puff ? 0.64 : 0.44) : 1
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
    const d = puff
      ? `M${-s} 0C${-s - 6} ${len * 0.27} ${-s - 6} ${len * 0.85} ${-t} ${len}q${t} 3 ${2 * t} 0C${s + 6} ${len * 0.85} ${s + 6} ${len * 0.27} ${s} 0` +
        (cap ? `Q0 ${-2 * s} ${-s} 0` : `Q0 2 ${-s} 0`) +
        'Z'
      : tube(len, s, t, full, cap)
    const border = `M${-t} ${len - 3}q${t} 3 ${t * 2} 0`
    let layers = path(d, fabric) + weave.overlay(d, 'sleeve')
    layers += line(
      `M${-s * 0.74} 4Q${-(s + t + full) * 0.47} ${len / 2} ${-t * 0.75} ${len - 6}`,
      seam,
      0.95,
      0.22,
    )
    if (puff) {
      for (const v of [-0.78, -0.37, 0.09, 0.52, 0.93]) {
        const x = t * v
        layers +=
          path(
            `M${x} ${len}Q${x - 2} ${len * 0.8} ${x * 1.19} ${len * 0.47}Q${x} ${len * 0.61} ${x + 2} ${len}Z`,
            seam,
            'none',
            0,
            0.26,
          ) + line(`M${x + 0.9} ${len - 2}L${x * 1.15 + 1} ${len * 0.64}`, gleam, 0.81, 0.75)
      }
      layers +=
        ellipse(-3, len * 0.37, s * 0.88, len * 0.43, weave.ink('sun'), 0.7) +
        path(`M${-t} ${len - 4}q${t} 2 ${2 * t} 0v5q${-t} 3 ${-2 * t} 0Z`, fabric, seam, 0.39)
    }
    if (start === shoulder && /肩窗/.test(text))
      layers += ellipse(0, 10, 8 * rate, 12, seam) + ellipse(0, 10, 6.5 * rate, 10.5, skin)
    if (last)
      layers +=
        line(border, /球衫|运动翻领/.test(text) ? lower : seam, 5, 0.31) + line(border, gleam, 1.7, 0.7)
    if (!cap) layers += line(`M${-s} 1H${s}`, gleam, 1.3, 0.71)
    return place(layers)
  }
  const start = off ? from(shoulder, elbow, 0.17) : shoulder
  if (!short && !off && !/肩窗/.test(text)) {
    const panel = tailoredSleeve(
      a,
      rate,
      fabric,
      cuff,
      weave,
      sleeve,
      /黑色宽缘/.test(text) ? '#2d2429' : '',
    )
    return `<g data-sleeve="${sleeve}">${panel}</g>`
  }
  const upper = piece(
    start,
    from(shoulder, elbow, length),
    (sleeve === 'gigot' ? 21 : puff ? 15.8 : 14.6) * rate,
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
  if (short) return `<g data-leg="${i}">${piece(hip, from(hip, knee, length), thigh, joint, true)}</g>`
  const finish = from(knee, ankle, hem === 'calf' ? 0.46 : 0.93)
  const shape = contour(hip, knee, finish, [thigh, joint, end], [1.9, wide ? 0.6 : 1.07])
  const { outline, crease, cuff, joint: hinge, turn } = shape
  const edge = `M${-end} -4q${end} 3 ${2 * end} 0`
  const ink =
    path(outline, lower) +
    weave.surface(shape, 'bottom') +
    line(crease(i ? -0.9 : 0.9), seam, 1.2, 0.41) +
    line(crease(0), seam, 0.96, 0.38) +
    line(crease(0.06), gleam, 0.98, 0.38) +
    g(
      hinge,
      path(
        `M${-joint * 0.75} -3Q1 5 ${joint * 0.75} 3Q-4 9 ${-joint * 0.75} -3`,
        seam,
        'none',
        0,
        Math.min(0.28, 0.13 + Math.abs(turn) * 0.002),
      ) + line(`M${-joint * 0.65} 8L${joint * 0.58} 4`, gleam, 0.92, 0.28),
    ) +
    g(
      cuff,
      weave.overlay(`M${-end} -13H${end}V0H${-end}Z`, 'hem') +
        line(edge, seam, 1, 0.55) +
        line(edge, gleam, /翻出|翻边|宽边/.test(text) ? 6 : 1.5, 0.49),
    )
  return `<g data-leg="${i}">${segment(hip, knee).place(ink)}</g>`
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

function skirt({ b, cut, lower, weave, rear }: Drape, wx: number, wy: number, w: number) {
  const { hem, full, pleats, fitted, text } = cut
  const { seated, feet, fit } = b,
    rate = fit.hips / 44,
    [{ knee: l }, { knee: r }] = feet
  const short = hem === 'short',
    fish = !seated && hem === 'ankle' && /鱼尾/.test(text),
    tulip = /花苞/.test(text)
  const crossed = seated && l[0] > r[0]
  const lengths = seated ? [280, 295, 316, 378] : [304, 354, 394, 457]
  const y = legLevel(lengths[short ? 0 : hem === 'knee' ? 1 : hem === 'midi' ? 2 : 3], seated, fit)
  const shift = (l[0] + r[0]) * 0.5 * (short ? 0.55 : 1) + (crossed ? -8 : 0)
  const spread = Math.max(Math.abs(l[0] - shift), Math.abs(r[0] - shift))
  const room = Math.max((fitted ? 43 : 48) * rate, spread + (short ? 19 : fitted ? 21 : 27) * rate)
  const minimum = Math.max(
    room,
    ((fitted ? 44 : seated ? (full ? 69 : 56) : short ? (pleats ? 77 : 63) : full ? 99 : 68) +
      (fish ? 14 : 0)) *
      rate,
  )
  const hip = (tulip ? 81 : 46) * rate
  const tilt = /斜向下摆/.test(text)
    ? 22
    : /斜摆|斜襟短裙|一侧比另一侧/.test(text)
      ? 10
      : crossed
        ? 11
        : seated
          ? 3
          : 0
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
  const seatedSide = (s: number) => {
    const start = wx + s * w
    const seat = s * hip * 1.08
    const knee = at(s)[0] * 0.91
    const turn = (249 + y) * 0.5
    return s < 0
      ? `C${start - 4} ${wy + 8} ${seat} 222 ${seat} 248C${seat} 261 ${knee} ${turn - tilt} ${at(-1)}`
      : `C${knee} ${turn + tilt} ${seat} 261 ${seat} 248C${seat} 222 ${start + 4} ${wy + 8} ${start} ${wy}`
  }
  const left =
    `M${wx - w} ${wy}` +
    (seated
      ? seatedSide(-1)
      : fish
        ? `C${-hip} 255 ${shift - room} ${flare - 39} ${shift - room} ${flare}Q${shift - room} ${sweep} ${at(-1)}`
        : fitted
          ? fittedSide(-1)
          : `C${-hip} ${wy + 28} ${control(-1)} ${at(-1)}`)
  const right = seated
    ? seatedSide(1)
    : fish
      ? `Q${shift + room} ${sweep} ${shift + room} ${flare}C${shift + room} ${flare - 39} ${hip} 255 ${wx + w} ${wy}`
      : fitted
        ? fittedSide(1)
        : `C${control(1)} ${hip} ${wy + 28} ${wx + w} ${wy}`
  const d = `${left}Q${shift} ${y + 12} ${at(1)}${right}Z`
  let layers = seated
    ? weave.draped(d, [wx, wy], w, [shift, y], radius, tilt)
    : weave.overlay(d, 'bottom')
  const count = fitted && !fish ? 2 : pleats ? 9 : full ? 7 : 4
  const midY = fish ? flare + 3 : wy + (y - wy) * 0.46
  const shade = (t: number) => {
    const xx = wx + t * w
    const center = seated ? shift * 0.55 + t * hip : shift + t * room
    const toe = at(t)
    if (!seated) return `M${xx} ${wy + 5}Q${center} ${midY} ${toe}`
    return `M${xx} ${wy + 5}C${xx} ${wy + 14} ${center} 234 ${center} 247Q${toe[0] * 0.91} ${(y + 246) * 0.5} ${toe}`
  }
  for (let i = 1 - count; i < count; i++) {
    const t = i / count
    if (/马面/.test(text) && Math.abs(t) < 0.34) continue
    const fold = shade(t),
      tip = at(t),
      foot = at(t + 0.54 / count),
      k = wx + t * w
    layers +=
      path(
        `${fold}L${foot}Q${tip[0] * 0.84} ${midY} ${k} ${wy + 5}Z`,
        seam,
        'none',
        0,
        pleats ? 0.19 : 0.12,
      ) + line(fold, gleam, pleats ? 1.04 : 0.83, pleats ? 0.53 : 0.31)
    if (pleats) layers += path(`M${k} ${wy + 8}l.72 14l2 -13Z`, seam, 'none', 0, 0.29)
  }
  if (seated) {
    if (crossed) {
      layers +=
        path('M-45 248C-29 257 14 250 37 244Q4 256 -26 270Q-26 264 -45 248', seam, 'none', 0, 0.16) +
        path('M-43 263C-24 254 1 253 19 250Q-8 260 -27 270Q-37 270 -43 263', gleam, 'none', 0, 0.32) +
        path('M-26 270Q8 254 41 249Q32 250 -26 270Z', seam, 'none', 0, 0.33)
    }
    const top = feet[crossed ? 1 : 0].knee
    const [kx, ky] = top
    const width = radius * 0.66
    layers += ellipse(shift, 239, width, 30, weave.ink('shade'), 0.91)
    if (ky + 10 < y) {
      layers += g(
        `translate(${kx} ${ky - 12}) rotate(${crossed ? -12 : 0})`,
        ellipse(0, 0, 27, 17, weave.ink('sun'), 0.98) +
          path('M-24 6Q-1 23 23 9Q8 23 -8 18Q-21 13 -24 6', seam, 'none', 0, 0.13) +
          line('M-12 13Q-7 16 6 16', gleam, 1.04, 0.62),
      )
    }
    const cx = crossed ? -16 : shift * 0.45
    layers +=
      path(
        `M${cx - 21} 258Q${cx + 3} 248 ${cx + 41} 232Q${cx + 21} 251 ${cx - 21} 258Z`,
        seam,
        'none',
        0,
        0.22,
      ) +
      path(
        `M${cx - 35} 247Q${cx - 4} 248 ${cx + 33} 230Q${cx + 3} 251 ${cx - 35} 247Z`,
        gleam,
        'none',
        0,
        0.51,
      ) +
      line(`M${cx - 17} 244Q${cx} 241 ${cx + 18} 231`, seam, 1.13, 0.34)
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
  if (/两圈[^，。]{0,6}(?:带|边)/.test(text)) {
    const band = /棕色/.test(text) ? '#63351f' : seam
    layers +=
      g('translate(0 -12) scale(.969 1)', line(edge, band, 4.15) + line(edge, gleam, 0.54, 0.59)) +
      g('translate(0 -5.6) scale(.984 1)', line(edge, band, 2.54))
  }
  if (!rear && /扇骨|金线.*胯/.test(text) && /鱼尾/.test(text)) {
    const cx = wx - w * 0.86,
      cy = wy + 23
    const reach = [
      [0.03, 0.92],
      [0.2, 0.94],
      [0.38, 0.91],
      [0.56, 0.8],
      [0.77, 0.65],
      [0.95, 0.48],
      [1.12, 0.26],
      [1.22, 0.12],
    ]
    for (const [dx, dy] of reach) {
      const xx = cx + dx * w * 1.52,
        yy = cy + dy * (seated ? 55 : 90)
      layers +=
        line(`M${cx} ${cy}Q${cx + dx * 14} ${cy + 19} ${xx} ${yy}`, gold, 1.08) +
        ellipse(xx, yy, 1.3, 1.3, gold)
    }
    for (let i = 0; i < 8; i++)
      layers += ellipse(
        cx + 4 * Math.sin((i * Math.PI) / 4),
        cy + 4 * Math.cos((i * Math.PI) / 4),
        2.05,
        2.05,
        gold,
      )
    layers += ellipse(cx, cy, 2.6, 2.6, '#ffdf97')
  }
  if (cut.lower === 'skort') layers += g('translate(0 -9)', line(edge, gleam, 2, 0.85))
  if (/曲裾|绕襟/.test(text)) {
    const ribbon = 'M-59 228Q0 241 59 206M-64 247Q-12 267 70 228'
    layers += line(ribbon, '#2d2328', 6.8) + line(ribbon, gold, 0.94, 0.9)
  }
  return { layers: path(d, lower, seam, 0.5) + weave.restrict(d, layers), below }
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
  if (cut.neck === 'lapel' && /西装|西服|套装|制服|风衣|领外套/.test(cut.text) && !rear) {
    const { hips } = b.fit
    const double = /双排/.test(cut.text)
    const flap = `M${x - w} ${y - 1}H${x + w}C${x + w} ${y + 11} ${hips + 4} 225 ${hips + 2} 248Q${hips - 4} 253 5 251L-2 247L-7 251Q${-hips + 4} 253 ${-hips - 2} 248C${-hips - 4} 225 ${x - w} ${y + 11} ${x - w} ${y - 1}Z`
    const seamLine = `M${x - (double ? 15 : 0)} ${y - 1}Q${double ? -12 : 0} 236 -2 247`
    layers +=
      path(flap, stage.cloth) +
      weave.overlay(flap, 'upper') +
      line(seamLine, seam, 1.09, 0.76) +
      line(
        `M${-hips} 248Q${-hips + 8} 252 -7 251L-2 247L5 251Q${hips - 11} 252 ${hips} 248`,
        seam,
        1.66,
        0.48,
      )
    const pocket = Math.min(hips - 6, w + 3)
    layers += g(
      `translate(${x * 0.73} 0)`,
      mirror(
        path(
          `M${pocket - 15} 217L${pocket} 221L${pocket - 1} 227L${pocket - 15} 222Z`,
          stage.cloth,
          stage.dark,
          0.81,
        ) + line(`M${pocket - 14} 217L${pocket} 221`, gleam, 0.72, 0.77),
      ),
    )
    if (double)
      for (const s of sides) {
        layers +=
          ellipse(x + s * 10.4, y + 8, 2.4, 2.3, gold) +
          ellipse(x + s * 10.4 - 0.6, y + 7, 1.01, 0.86, gleam)
      }
  }
  return { lowerBody: `<g data-lower="${cut.lower}" data-hem="${cut.hem}">${layers}</g>`, below }
}

export function garment(
  c: Custom,
  p: Parts,
  b: Body,
  id: string,
  dark: string,
  rear: boolean,
  weave = textile(p, c, id, rear),
) {
  const cut = cutOf(c)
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
