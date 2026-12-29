/** Vector fashion flats. Coordinates are shared by the stack, individual
 * thumbnails and the material loupe. No photos or remote SVG references. */
import { designFor, type Closet, type Piece, type ClosetSlot } from './closet.ts'
import { fabric, rgb, validHex } from './closet-materials.ts'
import { slotNames } from './closet-catalog.ts'
import { cutLength, cutNeck, cutPattern, cutSleeve, heightByLength, narrowStraps } from './closet-cut.ts'
let sequence = 0
const gold = '#b38651'
function tint(c: string, t: number) {
  const values = rgb(c).map((v) => Math.round(v + (t > 0 ? 255 - v : v) * t))
  return '#' + values.map((v) => v.toString(16).padStart(2, '0')).join('')
}
const group = (transform: string, s: string) => '<g transform="' + transform + '">' + s + '</g>'
const path = (d: string, color: string, stroke = 'none', w = 0.85, opacity = 1) =>
  `<path d="${d}" fill="${color}" stroke="${stroke}" stroke-width="${w}" opacity="${opacity}" stroke-linecap="round" stroke-linejoin="round"/>`
const line = (d: string, color: string, w = 0.85, opacity = 1) => path(d, 'none', color, w, opacity)
const ellipse = (x: number, y: number, rx: number, ry: number, c: string, s = 'none', o = 1) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}" stroke="${s}" stroke-width=".8" opacity="${o}"/>`
const both = (d: string) => d + group('translate(264 0) scale(-1 1)', d)
const curve = (x: number, y: number, scale: number, c: string) =>
  group(
    `translate(${x} ${y}) scale(${scale})`,
    path(
      'M0 0Q-9-9-11-7L-10 4Q-6 6 0 1Q6 5 10 3L11-7Q8-9 0 0M-2 1L-10 12L-6 11L-5 13L0 1L4 13L6 11L9 12L2 0',
      c,
      tint(c, -0.45),
      0.65,
    ) + ellipse(0, 0, 2.6, 2.3, tint(c, 0.2)),
  )
const repeats = (count: number, f: (i: number) => string) =>
  Array.from({ length: count }, (_, i) => f(i)).join('')
function motif(kind: string, color: string, base: string) {
  const light = tint(base, 0.6)
  switch (kind) {
    case 'line':
      return line('M0 5H16', color, 3)
    case 'pin':
      return line('M0 2H16M0 6H16M0 10H16M0 14H16', color, 0.65)
    case 'stripe':
      return line('M4 0V16M12 0V16', color, 1.5)
    case 'rib':
      return repeats(
        4,
        (i) => line(`M${4 * i + 1} 0V16`, color, 0.9) + line(`M${4 * i + 2.5} 0V16`, light, 0.6),
      )
    case 'rope':
      return repeats(
        2,
        (i) =>
          line(`M${8 * i + 4} 0C${8 * i + 13} 6 ${8 * i - 5} 10 ${8 * i + 4} 16`, color, 2) +
          line(`M${8 * i + 4} 0C${8 * i - 5} 6 ${8 * i + 13} 10 ${8 * i + 4} 16`, light, 1.5),
      )
    case 'linen':
      return (
        line('M2 0V16M8 3V8M8 11V15M12 0V7M12 10V16M0 4H8M3 9H16M7 13H12', color, 0.8) +
        line('M1 2H10M6 5V11M9 8H16', light, 0.65)
      )
    case 'twill':
      return line('M0 0L8 8L16 0M0 8L8 16L16 8M0 4L8 12L16 4M0-4L8 4L16-4M0 12L8 20L16 12', color, 0.85)
    case 'check':
      return (
        line('M5 0V16M0 5H16', color, 4, 0.75) +
        line('M10 0V16M0 10H16', light, 1.5) +
        line('M13 0V16M0 13H16', gold, 0.8)
      )
    case 'quilt':
    case 'net':
      return (
        line('M0 8L8 0L16 8L8 16Z', color, kind === 'quilt' ? 1.35 : 0.7) +
        ellipse(8, 8, 1.3, 1.3, light)
      )
    case 'stars':
      return path('M8 2L9 7L14 8L9 9L8 14L7 9L2 8L7 7Z', light)
    case 'water':
      return line('M0 4Q4 0 8 4T16 4M0 9Q4 5 8 9T16 9M0 14Q4 10 8 14T16 14', color, 1.1)
    case 'dot':
      return ellipse(4, 4, 1.9, 1.9, color) + ellipse(12, 12, 1.9, 1.9, color)
    case 'petal':
      return (
        repeats(5, (i) => group('rotate(' + i * 72 + ' 8 8)', ellipse(8, 4.7, 2.2, 3, color, light))) +
        ellipse(8, 8, 1.6, 1.6, gold)
      )
    default:
      return ''
  }
}
function paint(p: Piece, key: string, zoom = 1) {
  const c = validHex(p.color) ? p.color : '#e8ddcd'
  const material = fabric(p.fabric)
  const shiny = p.sheen
    ? p.sheen === 'polished' || p.sheen === 'iridescent'
    : ['gloss', 'silk', 'metal'].includes(material.weave)
  const pattern = cutPattern(p, designFor(p))
  const weave = pattern ?? material.weave
  const light = tint(c, 0.47),
    dark = tint(c, -0.49)
  const [r, g, b] = rgb(c)
  const contrast = r * 2 + g * 5 + b > 1050 ? dark : tint(c, 0.65)
  const w = ['dot', 'net', 'linen', 'twill', 'rib', 'pin'].includes(weave) ? 0.62 : 1
  const motifPath = motif(weave, contrast, c)
  const shimmer = shiny ? 0.48 : 0.19
  const stops = [-0.16, 0.06, -0.08, 0.08, shimmer, 0.04, -0.16, 0.03, 0.12, -0.09]
  const gradient = (s: number[]) =>
    s
      .map(
        (t, i) =>
          `<stop offset="${Math.round((i * 100) / (s.length - 1))}%" stop-color="${tint(c, t)}"/>`,
      )
      .join('')
  const mask = (id: string) => 'url(#' + key + id + ')'
  const texScale = (pattern ? 1 : w) * zoom
  const defs = `<defs><linearGradient id="${key}g" x1="0" y1="0" x2="100%" y2="12%">${gradient(stops)}</linearGradient><linearGradient id="${key}s" x1="0" y1="0" x2="100%" y2="0">${gradient([-0.34, 0.05, 0.29, -0.02, -0.35])}</linearGradient>${motifPath ? '<pattern id="' + key + 'm" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="scale(' + texScale + ')">' + motifPath + '</pattern>' : ''}</defs>`
  const opacity = (p.opacity ?? 100) / 100
  const fill = (d: string, texture = true) => {
    const foundation = opacity < 1 ? path(d, tint(c, 0.68), dark, 0.8) : ''
    return (
      foundation +
      path(d, mask('g'), dark, 0.85, opacity) +
      (texture && motifPath
        ? path(d, mask('m'), 'none', 0, (pattern?.length ? 0.5 : 0.23) * opacity)
        : '')
    )
  }
  const seam = (d: string, k = 0.58) => line(d, dark, 0.85, k)
  const fold = (d: string, a = 0.35) => path(d, mask('s'), 'none', 0, a)
  const button = (x: number, y: number, s = 1.75) =>
    ellipse(x, y, s, s, gold, tint(gold, -0.32)) +
    ellipse(x - 0.35, y - 0.5, s * 0.58, s * 0.34, '#fff6d5')
  return { defs, c, dark, light, contrast, fill, seam, fold, button }
}
type Paint = ReturnType<typeof paint>
const narrow = ['slip', 'strap', 'halter', 'bandeau', 'one', 'gown', 'off']
const plain = ['tee', 'puff', 'off', 'qipao', 'polo', 'romper']
function sleeve(p: Piece, form: string, f: Paint) {
  const kind = cutSleeve(p, designFor(p))
  if (kind === 'bare') return ''
  if (kind === 'puff' || kind === 'lantern') {
    const y = kind === 'puff' ? 110 : 193
    return both(
      f.fill(`M100 58Q67 36 62 78Q44 ${y - 5} 72 ${y}L88 ${y - 3}Q98 92 100 58Z`) +
        f.fill(`M67 ${y - 5}Q79 ${y - 3} 90 ${y - 12}L91 ${y - 4}Q82 ${y + 3} 68 ${y + 3}Z`) +
        f.seam('M79 58Q75 60 74 71M84 59L82 65') +
        f.fold(`M86 58Q64 82 74 ${y - 5}Q76 81 86 58Z`),
    )
  }
  if (kind === 'short') {
    const s = designFor(p).detail
    const trim = /三角网纱|三角开口/.test(s)
      ? path('M67 88L79 70L81 94Z', f.contrast, f.light, 0.65, 0.5)
      : /插肩/.test(s)
        ? f.seam('M91 57L76 104')
        : ''
    return both(
      f.fill('M95 55Q82 53 74 69L54 99L82 112L98 92Z') +
        f.seam('M57 95L85 107') +
        f.fold('M93 63L71 103L79 106Z') +
        trim,
    )
  }
  const y = kind === 'rolled' || kind === 'elbow' ? 143 : form === 'kimono' ? 164 : 194
  const x = y === 143 ? 53 : 39
  const end = kind === 'bell' ? x - 14 : x
  const inner = kind === 'bell' ? x + 32 : x + 22
  const d = `M99 54Q82 54 78 70L${x + 15} ${y - 39}Q${x + 12} ${y - 27} ${end} ${y}L${inner} ${y + 7}L94 103L105 82Z`
  let left =
    f.fill(d) +
    f.fold(`M88 62L${x + 3} ${y - 4}L${x + 12} ${y}Q${x + 17} ${y - 39} 88 62Z`) +
    f.seam(`M${end + 1} ${y - 4}L${inner + 1} ${y + 3}`) +
    f.seam(`M${x + 13} ${y - 27}l14 11M${x + 11} ${y - 24}l10 8`, 0.34)
  if (kind !== 'bell' && kind !== 'elbow') {
    left += f.fill(`M${x + 2} ${y - 9}l24 8l-4 13l-24-8Z`) + f.seam(`M${x} ${y - 4}l24 8`)
    if (form === 'shirt') left += f.button(x + 6, y)
  }
  const s = designFor(p).detail
  if (/反光条/.test(s)) left += line(`M78 71L${x + 5} ${y - 9}`, f.light, 2.6)
  if (/反折双层袖口|袖扣/.test(s))
    left += line(`M${x} ${y - 9}l24 8`, f.contrast, 1.15) + f.button(x + 10, y - 4)
  if (/拇指孔/.test(s)) left += ellipse(x + 4, y - 3, 1.8, 3.4, f.dark)
  if (/袖下.*荷叶/.test(s))
    left += repeats(7, (j) =>
      ellipse(end + 2 + ((inner - end) * j) / 7, y + j, 4.2, 4.6, f.light, f.dark),
    )
  if (/袖口.*镶边/.test(s)) left += line(`M${x + 1} ${y}l22 7`, gold, 2)
  return both(left)
}
function neck(p: Piece, form: string, f: Paint) {
  const d = designFor(p),
    s = d.name + d.detail
  const h = cutNeck(p, d)
  const thin = narrowStraps(p, d)
  const bridge =
    h === 'square'
      ? 'H155'
      : h === 'v' || h === 'deep'
        ? 'L132 ' + (h === 'v' ? 98 : 110) + 'L155 81'
        : h === 'heart'
          ? 'Q119 71 132 86Q145 71 155 81'
          : /荡领|垂褶/.test(s)
            ? 'Q132 110 155 81'
            : 'Q132 100 155 81'
  const trace = thin
    ? 'M96 94L107 52Q110 49 113 52L109 81' + bridge + 'L151 52Q154 49 157 52L168 94'
    : h === 'halter'
      ? 'M96 94L117 52Q132 62 147 52L168 94'
      : h === 'one'
        ? 'M96 92Q122 80 142 51L157 54L168 94'
        : h === 'off'
          ? 'M92 94L85 78Q132 86 179 78L172 94'
          : !p.neck && form === 'bandeau'
            ? 'M96 94L98 80Q132 86 166 80L168 94'
            : h === 'heart'
              ? 'M96 94L102 65Q119 60 132 76Q145 60 162 65L168 94'
              : !p.neck && form === 'tank' && h === 'round'
                ? 'M96 94L98 58L114 50Q132 102 150 50L166 58L168 94'
                : 'M93 94L90 58L113 50' +
                  (h === 'v'
                    ? 'L132 92L151 50'
                    : h === 'deep'
                      ? 'L132 111L151 50'
                      : h === 'square'
                        ? 'V75H151V50'
                        : h === 'boat'
                          ? 'Q132 65 151 50'
                          : h === 'high'
                            ? 'V40Q132 45 151 40V50'
                            : 'Q132 83 151 50') +
                  'L174 58L171 94'
  let extra = ''
  if (thin) {
    if (/每肩两|两组|双带|双肩带/.test(s)) extra += both(line('M116 52L115 84', f.c, 3.5))
    if (/平结|肩结|肩带系|肩头结/.test(s)) extra += both(curve(110, 51, 0.73, f.c))
    if (/荡领|垂褶/.test(s) && !p.neck) extra += f.seam('M106 85Q131 118 158 85M105 90Q132 121 159 90')
    if (/花边|蕾边/.test(s))
      extra += both(
        repeats(8, (i) =>
          ellipse(111 + i * 2.75, h === 'v' ? 84 + i * 2 : 84 + i, 1.9, 1.8, f.light, f.dark, 0.84),
        ),
      )
    if (/公主线/.test(s)) extra += both(f.seam('M109 84Q117 112 113 141'))
    if (/调节环/.test(s)) extra += both(line('M106 64L113 65', gold, 2.3))
  }
  if (h === 'collar' || (form === 'bow' && !p.neck)) {
    extra += f.fill('M128 65H136V107H128Z', false) + repeats(3, (i) => f.button(132, 77 + i * 12))
    extra += both(f.fill('M112 49Q116 55 132 65L116 79L104 53Z', false))
  }
  if (form === 'shirt' || form === 'denim' || form === 'romper')
    extra += f.seam('M128 104V155M136 104V155') + repeats(3, (i) => f.button(132, 115 + i * 16))
  if (form === 'polo' && h === 'collar') extra += both(line('M109 54L117 73L128 64', f.contrast, 1.6))
  if (h === 'off') extra += f.fill('M83 75Q132 81 181 75L188 91Q132 99 76 91Z', false)
  if (form === 'wrap' && !p.neck)
    extra +=
      f.seam('M151 52L105 143M113 53L132 88M106 143Q132 150 158 142', 1) + curve(104, 145, 0.8, f.dark)
  if (form === 'bow' && !p.neck) extra += curve(132, 70, 1.7, f.c)
  if (form === 'qipao' && !p.neck)
    extra +=
      f.seam('M132 52Q133 69 167 75V155', 0.9) +
      repeats(4, (i) => line(`M${149 + i * 4} ${68 + i * 10}q5 -3 9 1`, gold, 1.8))
  if (form === 'hood' && !p.neck)
    extra +=
      f.fill('M111 67Q75 37 126 34Q188 32 153 67L132 79Z') +
      path('M110 57Q132 36 154 57L132 76Z', f.dark) +
      both(line('M120 72L117 113', '#fff5e6', 1.9))
  if (!p.neck) {
    if (/长领尖|法式衬衣/.test(s)) extra += both(f.fill('M105 53L118 89L131 65Z', false))
    if (/固定领尖/.test(s)) extra += both(f.button(116, 73))
    if (/圆角小领|圆角领/.test(s)) extra += both(f.fill('M104 55Q103 92 131 66L115 51Z'))
    if (/波浪领|荷叶领/.test(s))
      extra += repeats(9, (i) =>
        ellipse(114 + i * 4.5, 56 + 13 * Math.sin((i * Math.PI) / 8), 3.5, 4.5, f.light, f.dark),
      )
    if (/扇褶/.test(s))
      extra += repeats(6, (i) => f.fill(`M104 94L${104 + i * 9} ${77 - i * 2}l11 2Z`, false))
    if (/花片组成/.test(s))
      extra += both(
        repeats(3, (i) =>
          group(`translate(${106 - i} ${51 + i * 9}) scale(.55)`, motif('petal', f.light, f.c)),
        ),
      )
    if (/嵌骨条|支撑骨/.test(s)) extra += both(f.seam('M105 83Q101 104 111 135M115 84L118 134'))
    if (/领口有短斜襟|右斜襟/.test(s))
      extra += line('M132 62L158 94', f.contrast, 1.7) + f.button(150, 84)
    if (/高圆领/.test(s)) extra += f.fill('M111 53Q132 62 153 53Q132 89 111 53Z')
    if (/白色硬领/.test(s)) extra += both(path('M111 50L132 64L118 75L106 55Z', '#faf8ef', f.dark, 0.65))
  }
  return { trace, extra }
}
function hemHeight(p: Piece, form: string) {
  const l = cutLength(p, designFor(p))
  if (l) return heightByLength[l]
  if (['mini', 'pleatmini', 'skort', 'tee', 'polo', 'bandeau', 'one', 'puff', 'off'].includes(form))
    return 232
  if (['long', 'tier', 'gown', 'mermaid'].includes(form)) return 359
  if (['circle', 'wrap', 'qipao'].includes(form)) return 275
  return 309
}
function skirt(p: Piece, form: string, f: Paint) {
  const y = hemHeight(p, form)
  const source = designFor(p),
    text = source.name + source.detail
  const pleat = p.hem
    ? p.hem === 'pleat'
    : /pleat|skort|polo/.test(form) || /褶裙|百褶|细褶|压褶/.test(text)
  const flare = p.hem
    ? p.hem === 'flared'
    : ['circle', 'gown', 'tier', 'halter', 'off'].includes(form) || /伞裙|外扩|散摆/.test(text)
  const fitted =
    !flare &&
    !pleat &&
    (p.fit
      ? p.fit === 'close' || p.fit === 'tailored'
      : ['pencil', 'qipao', 'slip', 'one', 'bandeau', 'long', 'mermaid'].includes(form))
  const x = fitted ? 88 : p.hem === 'straight' ? 85 : flare ? 30 : pleat ? 48 : 63
  const swing = (p.hem ? p.hem === 'asymmetric' : /斜摆|不对称|斜裁下摆/.test(text)) ? 24 : 0
  const hem =
    p.hem === 'scallop'
      ? repeats(10, () => `q${(132 - x) / 10} 7 ${(132 - x) / 5} 0`)
      : `Q132 ${y + (fitted ? 8 : 28)}  ${264 - x} ${y - swing}`
  let d = `M103 148Q87 166 87 193L${x} ${y}${hem}L177 193Q177 166 161 148Z`
  if (form === 'mermaid' && y > 300 && !p.hem)
    d = `M103 148Q82 180 96 229L100 262Q102 302 50 ${y}Q132 ${y + 25} 214 ${y}Q162 302 164 262L168 229Q182 180 161 148Z`
  let out = f.fill(d)
  if (!fitted || form === 'mermaid') {
    const width = 132 - x
    const n = pleat ? (/宽箱褶|四道方褶/.test(text) ? 4 : 12) : 7
    out += repeats(n, (i) => {
      const t = ((i + 0.5) / n) * 2 - 1
      const u = 132 + t * 27,
        end = 132 + t * width * 0.91
      const bottom = y + (1 - t * t) * (fitted ? 4 : 12) - (swing * (t + 1)) / 2
      return (
        f.fold(
          `M${u - 1} 156L${end - (width / n) * 0.7} ${bottom}L${end + (width / n) * 0.7} ${bottom}Z`,
          pleat ? 0.54 : 0.27,
        ) + (pleat ? f.seam(`M${u} 156L${end} ${bottom}`, 0.55) : '')
      )
    })
  } else out += both(f.fold(`M109 163Q91 187 101 ${y}L112 ${y + 2}Q104 215 109 163Z`))
  if (form === 'tier')
    out += repeats(2, (i) =>
      f.seam(
        `M${90 - (90 - x) * (0.44 + i * 0.25)} ${168 + (y - 168) * (0.42 + i * 0.31)} q${42 + (90 - x) * (0.44 + i * 0.25)} 18 ${84 + 2 * (90 - x) * (0.44 + i * 0.25)} 0`,
      ),
    )
  if (p.hem ? p.hem === 'slit' : form === 'pencil' || /开衩|开叉|侧衩/.test(text))
    out += f.seam(`M${x + 14} ${y + 1}V${y - 34}`, 1)
  if (p.hem ? p.hem === 'wrap' : /裹身|交叠|包裹|围裹/.test(text))
    out += f.seam(`M151 153Q113 ${(y + 150) / 2} ${x + 8} ${y}`, 1) + curve(154, 158, 0.8, f.c)
  if (/纽扣|排扣|侧扣/.test(text))
    out += repeats(4, (i) => f.button(/侧/.test(text) ? 107 : 132, 166 + (i * (y - 180)) / 4, 2.2))
  if (/贴袋|口袋/.test(text))
    out += both(f.fill('M94 170L109 173L106 191L92 188Z') + f.seam('M94 174L108 177'))
  if (/帷幔|宽幅弧褶/.test(text))
    out += repeats(3, (i) => f.seam(`M98 158Q122 ${224 + i * 16} 173 ${178 + i * 9}`, 0.88))
  if (/金属拉链|斜拉链/.test(text))
    out += line(`M136 162L${/斜/.test(text) ? 106 : 136} ${y - 17}`, gold, 1.6) + f.button(137, 164)
  if (form === 'qipao') out += both(line(`M92 192L92 ${y - 2}`, gold, 0.8))
  return out
}
function pants(p: Piece, form: string, f: Paint) {
  const d = designFor(p),
    s = d.name + d.detail
  const short = ['shorts', 'romper', 'bermuda', 'bike', 'swim'].includes(form)
  const length = cutLength(p, d)
  const y = length
    ? heightByLength[length]
    : form === 'bermuda'
      ? 257
      : form === 'bike'
        ? 244
        : form === 'swim'
          ? 205
          : short
            ? 222
            : 362
  const flare = p.hem === 'flared' || (!p.hem && form === 'flare')
  const loose = p.fit === 'relaxed' || p.fit === 'oversized'
  const width =
    p.fit === 'close'
      ? 11
      : form === 'wide' || loose
        ? 25
        : flare
          ? 26
          : ['slim', 'bike', 'carrot'].includes(form)
            ? 12
            : 19
  const mid = y < 264 ? 108 : 99
  const leftEdge = mid - width
  const rightEdge = Math.min(mid + width, 130)
  const cusp = form === 'swim' ? 199 : 194
  const dx = rightEdge - leftEdge
  const knee = 184 + (y - 184) * 0.46
  const cropped = /九分|七分|卷起|卷边|反折/.test(s) && !p.length
  const turn = p.hem === 'asymmetric' ? Math.min(10, (y - 185) / 5) : 0
  const hem = p.hem === 'scallop' ? repeats(5, () => `q${dx / 10} 5 ${dx / 5} 0`) : `l${dx} ${2 - turn}`
  const leg = `M104 150Q85 169 87 194${flare ? 'L92 ' + knee : ''}L${leftEdge} ${y}${hem}${flare ? 'L116 ' + knee : ''}L132 ${cusp}V151Z`
  let left =
    f.fill(leg) +
    f.seam(`M${leftEdge} ${y - 4}l${dx} ${2 - turn}`) +
    f.seam('M98 160Q102 173 91 181') +
    f.fold(`M109 171Q98 188 ${mid - width * 0.5} ${y - 4}L${mid + 3} ${y - 2}Z`)
  if (cropped)
    left +=
      f.fill(`M${leftEdge - 1} ${y - 11}l${dx + 2} 2v12l-${dx + 2} -2Z`, false) +
      f.seam(`M${leftEdge} ${y - 8}l${dx} 2`)
  if (form === 'cargo' || /工装|袋盖|立体袋/.test(s)) {
    const edge = Math.min(y - 32, 202)
    left +=
      f.fill(`M88 ${edge}l20 3l-2 25l-19 -3Z`) + f.seam(`M88 ${edge + 8}l19 3`) + f.button(97, edge + 7)
  }
  if (/双褶|褶裥|腰褶/.test(s) || p.hem === 'pleat') left += f.seam('M108 161L106 183M112 161L110 178')
  if (/中线|压线|西裤/.test(s)) left += f.seam(`M108 170L${mid} ${y - 6}`)
  if (/侧条|侧线|侧缝|包边/.test(s)) left += line(`M89 194L${leftEdge + 2} ${y - 2}`, f.contrast, 1.6)
  if (p.hem === 'slit' || /开衩|开叉|小衩/.test(s)) left += f.seam(`M${leftEdge + 4} ${y}l3 -17`, 1)
  if (/松紧脚|束脚|罗口/.test(s))
    left += f.fill(`M${leftEdge + 1} ${y - 10}l${dx - 2} 2v11l-${dx - 2} -2Z`)
  if (/破洞|撕裂|磨破/.test(s))
    left += repeats(3, (i) => line(`M96 ${knee + i * 3}l${17 - i * 2} 1`, f.light, 1.8))
  if (/踩脚|脚心/.test(s) && y > 320)
    left += line(`M${leftEdge + 1} ${y}q${width} 19 ${dx - 1} 0`, f.c, 3.7)
  if (/反光/.test(s))
    left += line(`M${leftEdge + 3} ${y - 29}l${dx / 2} 10l${dx / 2 - 4} -15`, f.light, 2.8)
  if (/翻覆|靴面/.test(s))
    left += f.fill(`M${leftEdge} ${y - 14}l-5 18q${width + 3} -3 ${dx + 8} -1l-3 -17Z`)
  return both(left) + f.seam('M136 160V180Q136 187 132 187')
}
function body(p: Piece, form: string, f: Paint, dress: boolean) {
  const { trace, extra } = neck(p, form, f)
  const source = designFor(p),
    s = source.name + source.detail
  const length = cutLength(p, source)
  const y = dress
    ? 152
    : p.wear === 'tucked'
      ? 150
      : length
        ? heightByLength[length]
        : form === 'strap' || form === 'bandeau'
          ? 142
          : 165
  const loose = p.fit
    ? p.fit === 'oversized' || p.fit === 'relaxed'
    : /hood|sweat/.test(form) || /宽松|宽版|廓形/.test(s)
  const width = loose
    ? p.fit === 'oversized'
      ? 51
      : 46
    : p.fit === 'close'
      ? 29
      : p.fit === 'straight'
        ? 39
        : p.fit === 'tailored'
          ? 32
          : dress
            ? 29
            : 37
  const x = 132 - width
  const skew = !dress && (p.wear === 'half' || p.hem === 'asymmetric') ? 14 : 0
  const hem =
    !dress && p.hem === 'scallop'
      ? repeats(8, () => `q-${width / 8} 6 -${width / 4} 0`)
      : `Q132 ${y + (dress ? 1 : 6)} ${x} ${y - skew}`
  const d =
    trace +
    `Q${loose ? 182 : 174} 110 ${132 + width} ${y}${hem}Q${loose ? 82 : 90} 110 ${trace.slice(1).match(/^[0-9]+ [0-9]+/)![0]}Z`
  let trim = f.seam(`M${x + 1} ${y - 4 - skew} Q132 ${y} ${131 + width} ${y - 4}`) + extra
  if (form === 'hood') trim += f.fill('M113 121H151Q151 132 164 138V150H100V138Q113 132 113 121Z')
  if (/胸袋|贴袋|胸前口袋/.test(s))
    trim += f.fill('M143 89L161 88L162 106L153 112L143 108Z') + f.seam('M144 93L160 92')
  if (/公主线|腰省/.test(s)) trim += both(f.seam(`M112 91Q120 117 111 ${y - 5}`))
  if (/刺绣|绣花|胸花/.test(s))
    trim += group('translate(151 95) scale(.75)', motif('petal', f.light, f.c))
  if (/抽绳|侧褶|抽褶|侧边褶/.test(s))
    trim += repeats(4, (i) => f.seam(`M${x + 3} ${y - 11 - i * 5}l${14 + i} -4`))
  if (!dress && (p.wear ? p.wear === 'side' : /侧结|侧腰打结|侧边打结/.test(s)))
    trim += curve(x + 1, y - skew, 1.1, f.c)
  if (!dress && p.hem === 'slit') trim += f.seam(`M${x + 7} ${y}l2 -16`, 1)
  if (!dress && (p.hem === 'wrap' || p.wear === 'half'))
    trim += f.seam(`M${x + 3} ${y - skew}Q132 ${y - 16} ${132 + width - 4} 113`, 1)
  if (!p.hem && !dress && /双层斜摆|层叠衣摆/.test(s))
    trim += f.fill(`M${x} ${y - 12}l${width * 2} 12l2 10l-${width * 2} -13Z`)
  if (!p.hem && !dress && /波浪状拷边/.test(s))
    trim += line(`M${x + 1} ${y}` + repeats(8, () => `q${width / 8} 5 ${width / 4} 0`), f.contrast, 1.6)
  if (/拼条|拼色运动/.test(s)) trim += both(line(`M98 92L${x + 3} ${y - 4}`, f.light, 4.8))
  if (/错位叠合/.test(s)) trim += both(line('M104 57L110 89', f.light, 4))
  if (/宽下围/.test(s))
    trim += f.fill(
      `M${x} ${y - 12}Q132 ${y - 6} ${132 + width} ${y - 12}V${y}Q132 ${y + 5} ${x} ${y}Z`,
      false,
    )
  if (/半拉链|拉链止于/.test(s)) trim += line('M132 69V108', f.dark, 1.9) + f.button(132, 78)
  if (/棒球排扣|排扣门襟/.test(s))
    trim += both(line(`M128 89V${y}`, f.contrast, 1.5)) + repeats(4, (i) => f.button(132, 96 + 15 * i))
  if (/宽腰片|腰封上衣/.test(s))
    trim += f.fill('M100 122H164V143H100Z', false) + path('M139 128H152V138H139Z', 'none', gold, 2)
  if (/左肩.*按扣/.test(s)) trim += repeats(3, (i) => f.button(96 + i * 5, 60 - i * 1.6))
  return (
    sleeve(p, form, f) +
    f.fill(d) +
    both(f.fold(`M99 97Q109 112 105 ${y - skew}H112Q115 107 99 97`)) +
    trim
  )
}
function outfit(p: Piece, f: Paint, d: DesignType) {
  const form = d.form
  const lower = [
    'wide',
    'straight',
    'flare',
    'cargo',
    'carrot',
    'slim',
    'jumpsuit',
    'romper',
    'shorts',
    'bermuda',
    'bike',
    'swim',
  ].includes(form)
    ? pants(p, form, f)
    : skirt(p, form, f)
  const text = d.name + d.detail
  let belt =
    f.fill('M101 148Q132 152 163 148L167 160Q132 165 97 160Z') + f.seam('M101 151Q132 155 163 151')
  if (/腰带|带袢|裤袢|牛仔/.test(text))
    belt += both(repeats(2, (i) => f.fill(`M${104 + i * 12} 149h4v13h-4Z`, false)))
  if (/系带|抽绳|蝴蝶结/.test(text)) belt += curve(132, 155, 0.82, f.c)
  if (/双扣/.test(text)) belt += f.button(125, 156)
  if (/松紧腰|收褶腰/.test(text)) belt += repeats(12, (i) => f.seam(`M${102 + i * 5} 151l-.8 8`))
  if (d.slot === 'bottom') return lower + belt + f.button(132, 156)
  return lower + body(p, form, f, true) + (form === 'wrap' || form === 'puff' ? belt : '')
}
type DesignType = ReturnType<typeof designFor>
function jacket(p: Piece, f: Paint, d: DesignType) {
  const form = d.form
  const length = cutLength(p, d)
  const text = d.name + d.detail
  const y = length
    ? heightByLength[length]
    : form === 'longcardi' || form === 'coat' || form === 'duffle'
      ? 295
      : form === 'trench'
        ? 248
        : form === 'shrug'
          ? 116
          : form === 'blazer'
            ? 190
            : 164
  const gap =
    p.wear === 'closed'
      ? 0
      : p.wear === 'open'
        ? 18
        : form === 'shrug'
          ? 20
          : form === 'cardi' || form === 'longcardi'
            ? 17
            : 13
  const flare =
    form === 'cape'
      ? 35
      : p.fit === 'close'
        ? 93
        : p.fit === 'tailored'
          ? 88
          : p.fit === 'oversized'
            ? 61
            : y > 205
              ? 67
              : 82
  const hem = 132 - gap
  const lapel = p.neck ? p.neck === 'collar' : ['blazer', 'trench', 'coat', 'biker'].includes(form)
  const zipper = ['wind', 'puffer', 'biker', 'bomber', 'duffle'].includes(form)
  const panel = `M116 48L88 56Q75 81 ${form === 'cape' ? 63 : 87} 115L${flare} ${y}Q${(flare + hem) / 2} ${y + 5} ${hem} ${y}L${hem - 1} 104Q${hem - 5} 84 116 48Z`
  const lapels = lapel
    ? f.fill('M115 47L95 66L105 71L94 78L119 122L113 79Z', false) + f.seam('M115 49L108 72L118 116')
    : form === 'denim' || form === 'shirt'
      ? f.fill('M114 47L98 57L110 83L118 66Z', false)
      : ''
  const folds = f.fold(`M98 93Q${flare + 8} 141 ${flare + 9} ${y}L${flare + 20} ${y + 1}Q98 132 98 93Z`)
  const pocket =
    y < 156
      ? ''
      : form === 'denim' || form === 'shirt'
        ? f.fill('M88 85H108L109 108L97 112L86 108Z') + f.seam('M88 90L98 95L108 90') + f.button(98, 92)
        : f.seam(`M${flare + 11} ${Math.min(185, y - 17)}l16 -8`, 1)
  const buttons = zipper
    ? line(`M${hem - 2} 97L${hem - 2} ${y - 4}`, f.contrast, 1)
    : repeats(y < 151 ? 2 : y < 182 ? 4 : 6, (i) =>
        f.button(hem - 5, 99 + i * ((y - 107) / (y < 151 ? 2 : y < 182 ? 4 : 6))),
      )
  const quilt =
    form === 'puffer'
      ? repeats(Math.floor((y - 71) / 22), (i) => f.seam(`M88 ${71 + i * 22}q14 4 ${hem - 88} 0`))
      : ''
  let trim = ''
  if (/腰带|腰封|系带/.test(text) && y > 163)
    trim += f.fill(`M84 144H${hem}V156H82Z`, false) + f.button(hem - 4, 150)
  if (/牛角扣/.test(text)) trim += repeats(3, (i) => line(`M${hem - 15} ${107 + i * 20}h14`, gold, 3.5))
  if (/贴袋|口袋/.test(text) && y > 179)
    trim += f.fill(`M${flare + 5} ${y - 39}l19 2v23l-19 -2Z`) + f.seam(`M${flare + 6} ${y - 34}l17 2`)
  if (/肩袢|覆肩/.test(text)) trim += f.fill('M86 58L108 48L110 54L87 66Z', false) + f.button(106, 53)
  if (p.neck === 'high' || (!p.neck && /高领|立领/.test(text)))
    trim += f.fill(`M108 51L114 36H${hem}V60Z`)
  if (p.hem === 'slit' || /开衩|侧衩/.test(text)) trim += f.seam(`M${flare + 6} ${y}l4 -24`)
  if (/斜线拼接/.test(text)) trim += path('M89 65L117 106L109 111L88 87Z', f.contrast, 'none', 0, 0.38)
  if (/灯芯绒翻领|翻毛领|绒毛/.test(text))
    trim += path('M114 47L98 57L109 83L118 67Z', f.light, f.dark, 0.75)
  if (/驳领/.test(text) && form === 'cape') trim += f.fill('M115 48L97 63L109 72L104 79L119 103Z')
  if (/撞色礼服|黑缎/.test(text))
    trim += path('M115 47L98 66L106 71L119 109L113 79Z', '#1d202b', f.light, 0.45)
  if (/黑缎|灯芯绒翻领/.test(text)) trim += line('M91 129L109 127', f.contrast, 2.1)
  if (/防雪|弹力束带/.test(text)) trim += f.fill('M85 132L118 134V146H83Z', false)
  const hood =
    /连帽|兜帽/.test(text) && !p.neck ? f.fill('M104 65Q74 20 132 27Q190 20 160 65Q132 44 104 65Z') : ''
  return (
    hood +
    (form === 'cape' || p.wear === 'drape' ? '' : sleeve(p, form, f)) +
    both(f.fill(panel) + folds + lapels + pocket + buttons + quilt + trim)
  )
}

function socks(p: Piece, f: Paint, form: string) {
  const i = Number(form)
  if (i === 11) return line('M115 322L88 368M91 325L114 364', '#a9a398', 2)
  const d = designFor(p),
    s = d.name + d.detail
  const high = i < 8,
    tall = !high && /滑雪|球袜|长筒|小腿套|高筒|护胫|膝下/.test(s)
  const low = /船袜|隐形/.test(s)
  const y = high ? 178 : low ? 352 : tall ? 266 : i === 9 ? 304 : 343
  const end = /七分/.test(s) ? 311 : /无脚|小腿套/.test(s) ? 350 : 367
  const pathLeg = high
    ? `M95 176L128 178L121 268L107 ${end}H89L95 275Z`
    : `M87 ${y}H111L107 ${end}L88 ${end - 1}Z`
  let leg = f.fill(pathLeg) + f.seam(high ? 'M96 182L127 184' : `M89 ${y + 4}H110`)
  if (!high && !low && /运动|球袜|滑板|条纹|棒球/.test(s))
    leg += line(`M88 ${y + 6}H110M88 ${y + 10}H110`, f.contrast, 1.9)
  if (/蕾边|荷叶|花边|褶边/.test(s))
    leg += repeats(6, (n) => ellipse((high ? 98 : 90) + n * (high ? 5 : 4), y, 2.6, 3, f.light, f.dark))
  if (/后缝|后线|直缝/.test(s)) leg += f.seam('M111 183L108 271L99 365', 1)
  if (/交叉带|吊带纹/.test(s)) leg += line('M98 185L125 212M126 185L96 212', f.contrast, 2)
  if (/拼片|拼色|拼接|双色/.test(s))
    leg += path(
      high ? 'M96 180L111 195L104 273L92 333L96 267Z' : `M88 ${y}H98V${end}H89Z`,
      f.contrast,
      'none',
      0,
      0.4,
    )
  if (/透窗/.test(s))
    leg += repeats(3, (n) => path(`M92 ${y + 9 + n * 13}h10v10h-10Z`, f.light, f.dark, 0.65, 0.65))
  if (/堆|褶/.test(s) && !low)
    leg += repeats(4, (n) => line(`M90 ${end - 9 - n * 5}q8 6 17 2`, f.contrast, 1, 0.55))
  if (/绒结|系带|蝴蝶结|缎带/.test(s)) leg += curve(high ? 99 : 88, high ? 195 : y + 7, 0.72, f.c)
  if (/玫瑰|藤蔓|花纹|叶脉|花片/.test(s))
    leg += repeats(4, (n) =>
      group(
        `translate(${95 + Math.sin(n) * 4} ${201 + n * 34}) scale(.92)`,
        motif('petal', f.contrast, f.c),
      ),
    )
  if (/亮线|金线/.test(s)) leg += repeats(3, (j) => line(`M99 362L${95 + 8 * j} 277`, gold, 0.85))
  const foot =
    end < 367
      ? ''
      : f.fill('M89 358L108 364Q112 379 96 381L71 386Q64 379 79 373Z') +
        (/分趾|开趾/.test(s) ? f.seam('M72 376L77 382M75 374L81 382M78 372L84 380') : '') +
        (/撞色|拼色|加固/.test(s)
          ? path('M72 376L77 372L83 383L71 386Z', f.contrast, 'none', 0, 0.65)
          : '')
  return both(leg + foot)
}
function footwear(p: Piece, f: Paint, form: string, single = false) {
  const d = designFor(p),
    s = d.name + d.detail
  const i = Number(form),
    boot = [7, 8, 10].includes(i),
    sandal = i === 9 || i === 11
  const heel = i === 4 || i === 5 || /细跟|高跟|猫跟|跟靴|方跟|坡跟/.test(s)
  const soleHeight = /厚底|防水台|厚跟/.test(s) ? 7 : 3
  const thin = /细跟|细高跟|高跟/.test(s) && !/方跟|粗跟/.test(s)
  const h = i === 4 || /高跟|防水台/.test(s) ? 17 : i === 5 || /猫跟|低跟/.test(s) ? 7 : 11
  const back = -h + 6
  const strapHeel = heel && !boot && i !== 2
  const toe = /尖头|足尖/.test(s)
    ? 'M-48 8Q-49 6 -32 0'
    : /方头|方口/.test(s)
      ? 'M-45 8V-1L-33 -2'
      : 'M-44 8Q-50 1 -32 -1'
  const sole = strapHeel
    ? path(
        `M-45 7H-24L4 ${back - 1}L12 ${back - 2}L10 11H${thin ? 7 : 0}L${thin ? 5 : 0} ${back + 4}L-21 11H-45Z`,
        f.dark,
      )
    : path(
        `M-43 ${8 - soleHeight}L11 ${7 - soleHeight}L12 11H-43Z`,
        [1, 10, 12].includes(i) ? '#ece7df' : f.dark,
        '#524736',
        0.55,
      )
  const bootY = i === 8 ? (/过膝/.test(s) ? -96 : -77) : i === 7 ? -32 : -22
  const silhouette = boot
    ? `M-41 5Q-42 -5 -25 -7L-13 -14L${i === 8 ? -17 : -14} ${bootY}L${i === 8 ? 15 : 13} ${bootY}L11 4Z`
    : sandal
      ? strapHeel
        ? `M-43 8L-23 7L9 ${back - 4}L10 ${back}L-22 10L-43 11Z`
        : 'M-42 2Q-23 0 10 1L11 5H-42Z'
      : strapHeel
        ? toe + `Q-19 4 1 ${back - 4}L10 ${back - 7}Q15 ${back - 1} 10 ${back + 2}L-23 10H-46Z`
        : [2, 3, 6].includes(i)
          ? /方头|方口/.test(s)
            ? 'M-42 5V-5L-22-10Q-5-6 9 -11L12 5Z'
            : 'M-42 5Q-45-6-29-8L-22-10Q-5-6 9 -11L12 5Z'
          : 'M-43 5Q-47 -3-28 -6L-13-17Q-2 -10 9 -16Q14 -8 11 4Z'
  let art = sole + f.fill(silhouette) + f.seam(strapHeel ? 'M-39 7L-24 6' : 'M-36 2Q-7 0 10 2')
  if (/坡跟|楔跟/.test(s)) art += path(`M-21 10L11 ${back}V11Z`, f.light, f.dark, 0.7)
  if (boot) {
    art += f.seam(`M-14 ${bootY + 4}H12M-13 -16Q-6 -11 10 -15`)
    if (/翻边|绒口|羊毛/.test(s))
      art += path(
        `M-17 ${bootY}H15V${bootY + 8}Q0 ${bootY + 11} -17 ${bootY + 8}Z`,
        f.light,
        f.dark,
        0.6,
      )
    if (/切尔西|弹力/.test(s)) art += path('M-8 -29H5L3 -10Q-2 -6 -8 -10Z', f.dark, 'none', 0, 0.75)
    if (/压褶|皱|褶靴/.test(s)) art += repeats(6, (n) => f.seam(`M-12 ${-20 - n * 7}q14 4 24 0`))
    if (/西部|牛仔|刺绣|绣边/.test(s))
      art += line(`M-12 ${bootY + 6}l10 10l11 -10M-9 ${bootY + 5}l7 7l8 -7`, f.contrast, 1.2)
    if (/扣|束带|马术|束腰/.test(s))
      art += line(`M-13 ${bootY + 7}h25`, f.contrast, 3) + f.button(8, bootY + 7)
    if (/拉链/.test(s)) art += line(`M6 ${bootY + 2}L3 -5`, gold, 1.3)
  }
  if (sandal) {
    const straps = /单带|拖鞋|夹脚|夹趾|人字/.test(s) ? 1 : 2
    art += repeats(straps, (n) =>
      f.fill(`M${-36 + n * 11} ${strapHeel ? 7 : 2}l5 -13l${i === 11 ? 12 : 4} -2l-4 15Z`),
    )
    if (straps > 1 || /罗马|缠带/.test(s))
      art += line(
        `M-12 ${strapHeel ? 0 : 3}L-5 ${strapHeel ? back - 10 : -13}H8L9 ${strapHeel ? back : 3}`,
        f.c,
        3,
      )
    if (/罗马|缠带/.test(s)) art += line('M-10 -9L9 -26H-9L8 -9', f.dark, 1.9)
    if (/金属圈|环形扣/.test(s))
      art +=
        line('M-17 -7L-6 -13M-16 -6L-12 0', f.c, 3) +
        ellipse(-17, -7, 4, 4, f.light, f.dark) +
        ellipse(-17, -7, 2, 2, f.c)
    else if (/交叠|交编/.test(s)) art += line('M-33 -9L-21 2M-21 -10L-33 2', f.dark, 1.8)
  }
  if (/蝶结|缎结|扭结/.test(s)) art += curve(/后饰|后跟/.test(s) ? 7 : -28, -9, 0.65, f.c)
  if (/印花|绣花|花瓣|刺绣|绣鞋/.test(s))
    art += group('translate(-34 -12) scale(.78)', motif('petal', f.light, f.c))
  if (/流苏/.test(s)) art += repeats(5, (j) => line(`M${-25 + j * 1.3} -8l-3 7`, f.contrast, 0.84))
  if (i === 2 || /交带|盘扣/.test(s)) {
    const n = /三带/.test(s) ? 3 : /双扣|双带|交带/.test(s) ? 2 : 1
    art += repeats(n, (j) =>
      group(
        `translate(${-6 * j} ${3 * j})`,
        path('M-15 -7Q-11 -19 -2 -18V-13Q-7 -13 -12 -6Z', f.c, f.dark, 0.6) + f.button(-4, -15, 1.7),
      ),
    )
    if (/丁字带/.test(s)) art += line('M-10 -15L-22 -8', f.c, 3)
  }
  if (i === 6 || /金属扣|金扣|竹扣/.test(s)) art += line('M-26 -7L-21 -2L-15 -7', gold, 1.9)
  if (/踝|系带高跟/.test(s) && !boot)
    art += line('M5 -8L8 -26H-6L-6 -23H8', f.c, 1.75) + f.button(6, -24)
  if (/珍珠|水晶|镶宝石|宝石扣|亮片/.test(s))
    art += repeats(5, (j) => ellipse(-34 + j * 2.5, -1 - j * 0.8, 1.4, 1.4, '#fff9e8', gold))
  if (/魔术贴/.test(s))
    art += repeats(2, (j) => line(`M${-23 + j * 7} ${-7 - j * 4}l8 6`, f.contrast, 4))
  else if (
    ([1, 12, 10, 7].includes(i) && !/一脚蹬|袜靴|切尔西|袜套|雨靴|西部|雪地/.test(s)) ||
    /系带|绑带|德比|牛津/.test(s)
  )
    art += repeats(boot ? Math.floor((-bootY - 4) / 3) : 4, (j) =>
      line(`M${-26 + Math.min(3, j) * 4} ${-6 - j * 3}l6 3`, f.light, 1.35),
    )
  if (i === 12 || /拼接|复古训练/.test(s)) art += line('M-20-5L-6-2L4-9', f.light, 2)
  if (/鱼嘴/.test(s)) art += ellipse(-39, -1, 4, 2.5, '#eed6c2', f.dark)
  if (/深齿|钉鞋/.test(s)) art += repeats(6, (j) => path(`M${-41 + j * 6} 10l2 5l2 -5Z`, f.dark))
  if (/双孔短带/.test(s)) art += f.button(-10, -19, 2.1) + f.button(-10, -25, 2.1)
  if (/撞色鞋带/.test(s)) art += line('M-19 -9L-11 -16L-17 -22L-9 -27', f.contrast, 1.65)
  if (/旱冰/.test(s)) art += repeats(2, (j) => ellipse(-31 + j * 31, 13, 4.2, 4.2, f.light, f.dark))
  if (/花滑/.test(s)) art += line('M-37 9L-35 15H6V9M-42 13L-35 15', f.contrast, 2)
  if (d.id === 'day50')
    art +=
      line('M-28 -2Q-5 -2 7 -12', '#275986', 3) + line('M-19 -9l6 1m-3 -5l6 1m-3 -5l5 1', '#8596a5', 1.1)
  if (d.id === 'day51') art += line('M-9 -19h5v6h-6zM-8 -16h3', gold, 1.15)
  if (d.id === 'eve248') art += line('M-25 -2L-22 -8M-1 -9L4 -14', f.dark, 2) + f.button(3, -13, 1.3)
  if (d.id === 'eve81')
    art += line('M-10 -13l7 -4l-7 -4l7 -4l-7 -4M-3 -13l-7 -4l7 -4l-7 -4l7 -4', f.light, 1.2)
  if (single) return group('translate(149 381)', art)
  return both(group('translate(99 381)', art))
}
function bag(p: Piece, f: Paint, form: string) {
  const d = designFor(p),
    s = d.name + d.detail
  const round = /圆球|圆饼|贝壳|半圆|云朵褶/.test(s)
  const arch = /医生|托特|手提|提包|竹柄|公文|篮/.test(s) || form === 'tote'
  const strapPath = arch
    ? 'M204 211C204 161 240 161 240 211'
    : `M204 212Q192 ${form === 'cross' ? 91 : 141} 242 209`
  const strap = form === 'clutch' ? '' : line(strapPath, f.dark, 4) + line(strapPath, f.c, 2.5)
  const shape = round
    ? 'M194 225Q194 197 222 197T250 225Q250 254 222 254T194 225Z'
    : /手机/.test(s)
      ? 'M204 196H239V255H204Z'
      : /云朵|褶|束口|抽绳|水桶/.test(s) || form === 'bucket'
        ? 'M204 204Q221 211 243 204Q263 262 222 264Q189 259 204 204Z'
        : /马鞍|马蹄|月牙/.test(s) || form === 'baguette'
          ? 'M191 205Q221 213 250 205Q259 243 220 242Q186 241 191 205Z'
          : form === 'tote'
            ? 'M191 203H253L246 261H199Z'
            : 'M191 205Q221 202 253 205L254 239Q221 244 190 239Z'
  let trim = round
    ? f.seam('M198 213Q221 231 246 213') + f.button(222, 221, 2.6)
    : form === 'tote'
      ? f.seam('M204 204V256M240 204V256')
      : form === 'bucket'
        ? line('M201 214Q223 222 245 214', gold, 1.5) + curve(227, 219, 0.83, f.c)
        : /手机/.test(s)
          ? f.seam('M205 209H238M205 234L238 228') + f.button(222, 207, 2)
          : f.seam('M192 207L222 223L252 207', 0.9) + f.button(222, 224, 3)
  if (/肩带|斜挎|链条|斜带/.test(s)) trim += f.button(205, 206, 2.6) + f.button(241, 206, 2.6)
  if (/褶|抽绳|束口|水桶/.test(s))
    trim += repeats(6, (i) => f.fold(`M${207 + i * 6} 212l${i - 5} 39l5 2Z`))
  if (/拉链/.test(s)) trim += line('M198 215H247', f.dark, 1.4) + f.button(201, 215, 2.3)
  if (/绗线|绗缝/.test(s))
    trim += repeats(4, (i) => f.seam(`M${192 + i * 13} 212l16 25M${192 + i * 13} 237l16 -25`))
  if (/流苏/.test(s))
    trim += repeats(14, (i) => line(`M${197 + i * 3.5} 237l-1 ${14 + (i % 4)}`, f.c, 2.3))
  if (/手挽|手腕/.test(s)) trim += line('M193 218Q166 184 198 188Q208 196 193 218', f.c, 2.4)
  if (/珠绣|珍珠|串珠|水晶/.test(s))
    trim += repeats(11, (i) => ellipse(201 + i * 4.3, 235, 2, 2, f.light, f.dark))
  if (/绣花|花瓣|螺旋|刺绣/.test(s))
    trim += group('translate(211 211) scale(1.45)', motif('petal', f.contrast, f.c))
  if (/外置|邮差|包盖|搭扣|皮扣/.test(s))
    trim += repeats(
      2,
      (i) => f.fill(`M${203 + i * 32} 205h5v23h-5Z`, false) + f.button(205 + i * 32, 225),
    )
  return strap + f.fill(shape) + trim
}
function pendant(f: Paint, s: string) {
  if (/绳结|编结/.test(s))
    return repeats(3, (i) => group('rotate(' + i * 60 + ')', ellipse(0, 0, 4.8, 2.6, 'none', f.dark)))
  if (/方框|空框/.test(s)) return path('M-4 -6H4V6H-4Z', 'none', f.c, 1.7) + line('M-4 5H4', gold, 1.5)
  if (/星/.test(s)) return path('M0 -6L2 -2H6L3 1L4 6L0 3L-4 6L-3 1L-6 -2H-2Z', f.c, f.dark, 0.55)
  if (/月|弧线/.test(s)) return path('M3 -5C-7 -5 -7 6 3 5Q-4 0 3 -5Z', f.c, f.dark, 0.55)
  if (/花|雏菊|扇形/.test(s)) return group('translate(-6 -6) scale(.75)', motif('petal', f.c, f.light))
  if (/方|矩形|锁(?!骨)|盒|格/.test(s))
    return path('M-4 -4H4V4H-4Z', f.c, f.dark, 0.7) + line('M-2 -2H2V2', f.light, 1.1)
  if (/三角|几何|尖锥/.test(s))
    return path('M-5 -3H5L0 6Z', f.c, f.dark, 0.6) + line('M-3 -2H3L0 4', f.light, 0.7)
  if (/蝶/.test(s))
    return bothLocal(
      ellipse(-2.5, -1, 2.7, 3.6, f.c, f.dark) + ellipse(-2, 2, 2.1, 2.6, f.light, f.dark),
    )
  if (/船锚/.test(s))
    return (
      ellipse(0, -5, 1.4, 1.4, 'none', f.dark) +
      line('M0 -3V6M-4 -1H4M-6 1Q0 10 6 1M-6 4V1H-4M4 1H6V4', f.dark, 1.4)
    )
  if (/贝壳/.test(s))
    return (
      path('M0 -5Q-9 -2 -6 5Q0 8 6 5Q9 -2 0 -5Z', f.c, f.dark) +
      line('M0 -4L-4 5M0 -4V6M0 -4L4 5', gold, 0.65)
    )
  if (/心形|爱心/.test(s)) return path('M0 -2C-6 -9 -8 -1 0 5C8 -1 6 -9 0 -2Z', f.c, f.dark, 0.55)
  if (/漩涡|螺旋/.test(s)) return line('M0 0Q4 -3 3 2C1 7 -7 2 -3 -3Q1 -7 5 -2', f.c, 1.9)
  if (/横杆|直线|短条/.test(s)) return path('M-6 -1H6V1H-6Z', f.c, f.dark, 0.5)
  if (/叶/.test(s))
    return path('M1 -6Q8 0 -1 6Q-8 0 1 -6Z', f.c, f.dark, 0.55) + line('M1 -4L-1 4', f.light, 0.7)
  if (/水滴|泪滴|坠|切面/.test(s))
    return path('M0 -6Q-10 5 0 6Q10 5 0 -6Z', f.c, f.dark, 0.75) + ellipse(-1.4, 1, 1.1, 2.1, f.light)
  return ellipse(0, 0, 4.3, 4.3, f.c, f.dark) + ellipse(-1.3, -1.4, 1.5, 1.4, f.light)
}
const bothLocal = (s: string) => s + group('scale(-1 1)', s)
function accessories(p: Piece, d: DesignType, f: Paint, single = false) {
  const { form, slot } = d
  const s = d.name + d.detail
  if (slot === 'hat') {
    if (form === 'band') {
      const band = 'M106 34C97 -3 168 -3 158 34'
      const slim = /珍珠|细钻|细双线/.test(s)
      let trim = /蝴蝶|扭结|绞结/.test(s) ? curve(111, 19, 0.86, f.c) : ''
      if (/珍珠|细钻/.test(s))
        trim += repeats(11, (i) =>
          ellipse(
            132 - 26 * Math.cos((i * Math.PI) / 10),
            31 - 25 * Math.sin((i * Math.PI) / 10),
            2.5,
            2.5,
            f.c,
            f.dark,
          ),
        )
      if (/双线/.test(s)) trim += group('translate(0 5)', line(band, f.c, 2))
      if (/头巾/.test(s)) trim += f.fill('M104 28Q102 0 132 3Q163 2 160 27L171 43L145 35L137 41L109 31Z')
      return line(band, f.dark, slim ? 3 : 8) + line(band, f.c, slim ? 2 : 6) + trim
    }
    if (form === 'bow')
      return /缠辫/.test(s)
        ? line('M123 4L142 14L122 25L142 37M142 4L122 14L142 25L122 37', f.c, 3.1)
        : /发圈/.test(s)
          ? repeats(12, (i) =>
              group('rotate(' + i * 30 + ' 132 20)', ellipse(132, 7, 5, 7, f.c, f.dark)),
            )
          : curve(132, 17, /短尾/.test(s) ? 1 : 1.5, f.c)
    if (form === 'pin') {
      const clip = /夹|梳/.test(s)
      let result =
        line('M109 32L152 12', clip ? f.dark : gold, clip ? 5 : 1.8) +
        group('translate(147 14) scale(1.5)', pendant(f, s))
      if (/流苏|垂链|步摇/.test(s))
        result += repeats(
          3,
          (i) => line(`M${143 + i * 3} 16v${12 + i * 3}`, gold, 1) + f.button(143 + i * 3, 28 + i * 3),
        )
      if (/珍珠/.test(s))
        result += repeats(9, (i) => ellipse(112 + i * 4, 31 - i * 1.9, 2.5, 2.5, f.c, f.dark))
      if (/梳|抓夹|爪/.test(s))
        result += repeats(6, (i) => line(`M${112 + i * 5} ${30 - i * 2.4}l6 10`, f.c, 2))
      return result
    }
    let trim = ''
    if (/丝巾|系带|颌下|护耳/.test(s)) trim += both(line('M106 29L110 46', f.dark, 1.7))
    if (/刺绣|花饰|小花/.test(s))
      trim += group('translate(108 15) scale(.85)', motif('petal', f.contrast, f.c))
    if (/毛球/.test(s)) trim += ellipse(132, 4, 7, 7, f.light, f.dark)
    if (form === 'beret')
      return f.fill('M102 25Q102 0 144 6Q183 12 150 38L108 33Z') + f.seam('M108 28L153 33') + trim
    const w = form === 'sun' ? 51 : form === 'beanie' ? 24 : 32
    const crown = /空顶/.test(s)
      ? f.fill('M102 18H162V26H102Z')
      : /平顶|平檐|船帽|帽顶平直/.test(s)
        ? f.fill('M104 29L108 5H156L160 29Z')
        : f.fill('M105 31Q101 5 132 4Q164 5 159 31Z') + f.seam('M132 5V29')
    const brim =
      form === 'beanie'
        ? f.fill('M104 23H160V36H104Z')
        : form === 'cap'
          ? f.fill('M104 24Q134 28 154 24L176 32Q147 43 112 34Z') + f.button(132, 6, 2)
          : f.fill(
              `M105 25Q132 30 159 25L${132 + w} ${form === 'sun' ? 32 : 39}Q132 42 ${132 - w} ${form === 'sun' ? 32 : 39}Z`,
            ) + line('M106 24Q132 31 158 24', f.contrast, 2.4)
    return crown + brim + trim
  }
  if (slot === 'accessory') {
    if (form === 'scarf') {
      if (/披肩|披巾/.test(s))
        return (
          f.fill(
            'M114 48Q132 60 150 48L167 62L176 107L153 91L146 70Q132 82 118 70L111 96L90 104L97 64Z',
          ) + both(f.seam('M105 67L95 97'))
        )
      if (/围脖|围领/.test(s))
        return f.fill('M110 48Q132 53 154 48L158 68Q132 81 106 68Z') + f.seam('M109 55Q132 66 155 55')
      return (
        f.fill(
          'M115 52Q132 70 149 52Q145 65 142 70L164 107L148 104L136 79L127 92L125 74Q120 68 115 52Z',
        ) +
        f.seam('M124 66Q132 72 143 63M138 74L152 99') +
        (/流苏|围巾/.test(s)
          ? repeats(5, (i) => line(`M${149 + i * 3} ${103 + i}l3 7`, f.c, 1.25))
          : curve(133, 65, 0.65, f.c))
      )
    }
    if (form === 'bow')
      return /窄领带|绳结领带/.test(s)
        ? f.fill('M126 56H138L135 65L139 100L132 107L125 100L129 65Z') + f.seam('M129 65H135')
        : curve(132, 65, 1.28, f.c)
    if (form === 'beads') {
      const n = /米粒/.test(s) ? 29 : 17
      const row = (length: number) =>
        repeats(n, (i) =>
          ellipse(
            132 - 19 * Math.cos((i * Math.PI) / (n - 1)),
            53 + length * Math.sin((i * Math.PI) / (n - 1)),
            n === 29 ? 1.4 : 2.6,
            n === 29 ? 1.4 : 2.6,
            f.c,
            f.dark,
          ),
        )
      return (
        row(/长/.test(d.name) ? 40 : 23) +
        (/金珠/.test(s)
          ? repeats(5, (i) =>
              f.button(
                132 - 19 * Math.cos(((i * 3 + 2) * Math.PI) / 16),
                53 + 23 * Math.sin(((i * 3 + 2) * Math.PI) / 16),
                2.15,
              ),
            )
          : '') +
        (/双|两圈/.test(s) ? row(38) : '')
      )
    }
    if (form === 'choker' && /开口/.test(s))
      return both(line('M113 52Q118 66 128 61', f.c, 3.5) + f.button(128, 61))
    if (form === 'choker')
      return (
        line('M113 52Q132 66 151 52', f.dark, 6) +
        line('M113 52Q132 66 151 52', f.c, 4.4) +
        group('translate(132 61) scale(.72)', pendant(f, s))
      )
    if (/蛇骨/.test(s))
      return line('M113 52Q132 94 151 52', f.dark, 3.2) + line('M113 52Q132 94 151 52', f.light, 1.4)
    const bottom = /长链|纵向|长坠/.test(s) ? 98 : 81
    const chain = `M115 52Q116 ${bottom - 7} 132 ${bottom}Q148 ${bottom - 7} 149 52`
    return (
      line(chain, f.dark, 1.65) +
      line(chain, f.light, 0.65) +
      (/双层|两道/.test(s) ? line('M115 52Q132 92 149 52', f.c, 1.6) : '') +
      group(`translate(132 ${bottom + 4})`, pendant(f, s))
    )
  }
  if (slot === 'earrings') {
    // The small preview shows a single earring at useful scale.
    const pair = (art: string) => (single ? art : both(art))
    if (form === 'hoop' && /开口耳环/.test(s)) return pair(line('M76 27C61 30 72 54 82 40', f.c, 3.4))
    if (form === 'hoop' && /扁耳扣|麻花/.test(s))
      return pair(ellipse(76, 34, 6.8, 7.2, 'none', f.dark) + line('M72 30Q84 39 76 41', f.c, 2.5))
    if (form === 'hoop' && /贴耳圈/.test(s))
      return pair(ellipse(76, 32, 4.6, 5.6, f.c, f.dark) + ellipse(76, 33, 2.8, 2.9, f.light))
    if (/米珠耳排/.test(s))
      return pair(
        repeats(5, (i) =>
          ellipse(68 + 4 * i, 31 + 4 * Math.sin((i * Math.PI) / 4), 2.15, 2.15, f.c, f.dark),
        ),
      )
    if (/鱼尾/.test(s))
      return pair(
        line('M76 26V39', gold, 1.35) +
          group('translate(72 43) rotate(33)', pendant(f, s)) +
          group('translate(80 43) rotate(-33)', pendant(f, s)),
      )
    if (/小镜片|三枚薄圆片/.test(s))
      return pair(repeats(3, (i) => ellipse(76, 30 + i * 8, 4, 4, f.c, f.dark)))
    if (d.id === 'day64')
      return pair(line('M76 30C68 30 67 47 72 46S76 50 81 45S81 30 76 30', f.dark, 2.2))
    if (d.id === 'eve260')
      return pair(ellipse(76, 38, 5, 9, 'none', f.dark, 2.5) + line('M72 35Q70 45 77 46', f.light, 1.3))
    if (d.id === 'eve98')
      return pair(
        ellipse(76, 36, 6, 6, 'none', f.dark) +
          ellipse(76, 36, 5.3, 5.2, 'none', f.c) +
          ellipse(76, 36, 4.6, 4.6, 'none', f.light),
      )
    const hoop = /方圈/.test(s)
      ? path('M69 32H83V47H69Z', 'none', f.c, 2.5)
      : ellipse(76, 38, 6.1, 8.5, 'none', f.dark) + ellipse(76, 38, 5.2, 7.5, 'none', f.c)
    if (form === 'hoop')
      return pair(
        hoop +
          (/双环|双扣|双轨|叠/.test(s) ? group('translate(2 6)', hoop) : '') +
          (/珍珠|编|串|绳/.test(s)
            ? repeats(13, (i) =>
                ellipse(
                  76 + 5.5 * Math.sin((i * Math.PI) / 6.5),
                  38 + 8 * Math.cos((i * Math.PI) / 6.5),
                  1.45,
                  1.45,
                  f.c,
                  f.dark,
                ),
              )
            : ''),
      )
    if (form === 'stud') return pair(group('translate(76 35) scale(1.5)', pendant(f, s)))
    const drop = /流苏|扇面|羽片/.test(s)
      ? repeats(7, (i) => line(`M76 37L${70 + i * 2} ${51 - Math.abs(i - 3) * 0.4}`, f.c, 1.45))
      : group('translate(76 46)', pendant(f, s))
    return pair(ellipse(76, 29, 3, 3, f.c, f.dark) + line('M76 31V44', gold, 1.2) + drop)
  }
  if (slot === 'belt') {
    if (form === 'sash') {
      const detail = /系绳|交叉/.test(s)
        ? repeats(3, (i) => line(`M${118 + i * 9} 149l9 14m0 -14l-9 14`, f.contrast, 1.3))
        : /褶/.test(s)
          ? repeats(3, (i) => f.seam(`M99 ${150 + i * 4}q31 4 66 0`))
          : curve(109, 155, 1.36, f.c)
      return f.fill('M96 147Q132 153 168 147V164Q134 166 96 164Z') + detail
    }
    if (form === 'chain') {
      if (/粗链节|蛇骨/.test(s))
        return (
          line('M97 151Q132 174 167 151', f.dark, /粗链/.test(s) ? 5 : 2) +
          line('M97 151Q132 174 167 151', f.light, 1.1)
        )
      if (/双扣|挂钩/.test(s))
        return line('M124 150Q147 179 168 151', f.c, 2) + f.button(124, 150) + f.button(168, 151)
      if (/流苏/.test(s))
        return (
          line('M95 150Q132 176 168 149', f.c, 2) +
          repeats(9, (i) => line(`M${99 + i * 4} ${152 + i * 1.3}v${10 + (i % 3)}`, f.c, 1.6))
        )
      const extras = /珠|圆片|木环/.test(s)
        ? repeats(15, (i) =>
            ellipse(
              132 + 33 * Math.cos((i * Math.PI) / 14),
              151 + 13 * Math.sin((i * Math.PI) / 14),
              2,
              2,
              f.c,
              f.dark,
            ),
          )
        : group('translate(132 167) scale(.86)', pendant(f, s))
      return line('M95 150Q132 185 168 149M95 149Q132 167 168 149', f.c, 1.8) + extras
    }
    let hardware = /圆|椭圆|环/.test(s)
      ? ellipse(132, 158, 7.3, 6.8, f.dark, gold)
      : path('M125 152H139V164H125Z', 'none', gold, 2)
    if (/铆钉|气眼|孔/.test(s)) hardware += both(repeats(4, (i) => f.button(101 + i * 6, 157, 1.5)))
    if (/腰包|小袋|扣袋/.test(s))
      hardware += f.fill('M142 151H167V170H142Z') + f.seam('M143 157L154 163L166 157')
    return f.fill('M96 153Q132 156 168 153V161Q132 165 96 161Z') + hardware
  }
  return bag(p, f, form)
}
// Mirror one drafted half about the same centreline as every other flat.
function intimate(p: Piece, d: DesignType, f: Paint) {
  const { form, id } = d
  const { dark, light, fill, seam, button } = f
  const strapless = /无肩带|抹胸/.test(d.detail)
  const halter = cutNeck(p, d) === 'halter'
  const high = /高腰/.test(d.name + d.detail)
  const lace = ['chantilly', 'lace', 'guipure', 'mesh'].includes(p.fabric)
  const edge = (x: number, y: number, n: number) =>
    repeats(n, (i) => line('M' + (x + i * 4) + ' ' + y + 'q2 4 4 0', dark, 1))
  const tie = (s: string, w = 3.4) => line(s, dark, w) + line(s, f.c, w - 1.2) + line(s, light, 0.4)
  if (form === 'brief') {
    const h = high ? 143 : 159
    return both(
      fill('M132 ' + (h + 6) + 'Q108 ' + (h + 6) + ' 85 ' + h + 'L83 172Q115 178 120 200H132Z') +
        seam('M132 ' + (h + 12) + 'Q108 ' + (h + 12) + ' 85 ' + (h + 6)) +
        seam('M132 181Q114 180 106 ' + (h + 4)) +
        line('M84 170Q116 176 122 198', light, 1) +
        (lace ? edge(86, h + 6, 10) : '') +
        (/交带|金环/.test(d.name) ? tie('M85 158L106 178M85 170L108 161', 2) + button(96, 167) : ''),
    )
  }
  const long = form !== 'bra',
    body = form === 'teddy'
  const bottom = body
    ? 'L86 170Q112 178 122 199H132'
    : long
      ? 'L92 148Q106 146 132 157'
      : 'L87 113Q105 119 132 116'
  const strap = halter ? 'M96 83L122 42Q127 39 132 39' : 'M93 89Q92 41 103 42Q115 44 112 86'
  return (
    both(
      (strapless ? '' : tie(strap) + button(halter ? 107 : 96, 61, 1.4)) +
        fill('M132 91L89 87Q83 99 87 111' + (long ? 'Q96 132 92 146' : '') + bottom + 'Z') +
        (long
          ? seam('M108 110Q115 131 108 150M111 110Q118 131 111 150M128 110V154') +
            line('M101 108Q109 131 101 147', light, 1)
          : '') +
        fill('M132 97C121 83 105 91 94 75C75 92 87 112 107 112Q126 114 132 97Z') +
        seam('M94 80Q99 93 117 91Q111 100 110 111') +
        line('M91 93Q93 108 104 108', light, 1.2) +
        (lace ? edge(88, 106, 10) : '') +
        (id === 'eve202' ? line('M110 110L93 88M110 110L104 88M110 110L117 94', '#c6a883', 1.5) : '') +
        (id === 'eve201'
          ? repeats(3, (i) => line('M91 ' + (120 + i * 8) + 'l15 3', f.light, 1.4))
          : '') +
        (id === 'eve02' || id === 'eve08' ? tie('M126 96L99 50', 1.7) : '') +
        (long && !body
          ? repeats(
              4,
              (i) => button(128, 116 + i * 9, 1.2) + line('M128 ' + (116 + i * 9) + 'l8 6', light, 1),
            )
          : ''),
    ) + button(132, 99, 2.2)
  )
}
function suspenders(f: Paint) {
  return both(
    f.fill('M132 146Q113 146 90 139L86 162Q102 153 132 160Z') +
      f.seam('M132 150L90 143M105 144L104 156') +
      ['M92 160L85 215', 'M113 157L106 218']
        .map((s) => line(s, f.dark, 4) + line(s, f.c, 2.4))
        .join('') +
      f.button(90, 178) +
      f.button(111, 176) +
      f.button(85, 215) +
      f.button(106, 218),
  )
}

// Authored details that distinguish cuts sharing a base block.
function signature(id: string, f: Paint) {
  const navy = '#214065'
  switch (id) {
    case 'day12':
      return line('M97 95Q126 82 146 53', f.light, 6) + line('M95 99Q127 87 150 54', f.dark, 0.7)
    case 'day18':
      return line('M101 164Q92 202 69 223M56 221Q132 246 208 221', navy, 3)
    case 'day30':
      return (
        line('M109 260Q108 204 148 175M114 225l28 -16M122 201l-10 -12', navy, 1.6) +
        path('M119 209q-19 -12 -11 -26zm13 4q13 -27 22 -17zm-21 18q14 -19 21 -10z', navy)
      )
    case 'day42':
      return both(line('M50 161l17 5M51 157l17 5M110 64v64', f.contrast, 1.4))
    case 'day66':
      return line('M107 21Q132 26 157 21', navy, 3.6) + curve(151, 22, 0.65, navy)
    case 'day69':
      return (
        line('M131 158h11M139 151v14', gold, 1.5) +
        repeats(3, (i) => ellipse(149 + i * 5, 158, 1, 1, f.dark))
      )
    case 'day78':
      return (
        ellipse(145, 69, 6, 6, 'none', gold, 2.5) +
        line('M160 135l-16 4m17 0l-18 5m17 -1l-13 5', f.dark, 0.8)
      )
    case 'day98':
      return both(
        path('M94 79L112 74L115 158L95 155Z', f.light, 'none', 0, 0.44) + line('M96 81L98 151', navy, 1),
      )
    case 'eve176':
      return both(line('M132 116L101 84M132 119L103 89', '#beac91', 0.9))
    case 'eve193':
      return line('M173 160L179 191M171 160L177 191', '#d2c7ac', 1.1) + f.button(173, 163, 2.6)
    case 'eve227':
      return f.button(134, 144, 4) + both(line('M102 57L123 111L110 99', '#6e727d', 2))
    case 'eve234':
      return both(line('M100 190L99 251M106 287L100 338', '#fff5de', 3.5, 0.55))
    case 'eve251':
      return line('M132 68V84M127 73H137', '#a5acbd', 2.5)
    case 'eve145':
      return both(line('M87 203Q92 227 90 244T97 317', f.light, 2.3, 0.59))
    case 'eve32':
      return both(
        repeats(7, (i) => {
          const x = 87 + i * 5,
            y = 229 + (i % 3) * 4
          return line('M' + x + ' 215V' + y, f.dark, 0.6) + ellipse(x, y, 1.8, 3, f.light, f.dark)
        }),
      )
    case 'eve66':
      return both(line('M94 194Q100 260 99 349', f.light, 2.4, 0.7))
    case 'eve90':
      return ellipse(132, 65, 4, 4, 'none', gold) + line('M117 51l6 2l-1 6l-6 -2z', gold, 1.1)
    case 'eve95':
      return (
        repeats(11, (i) =>
          ellipse(102 + i * 6, 153 + 16 * Math.sin((Math.PI * i) / 10), 2.2, 2.2, f.light, f.dark),
        ) + f.button(164, 153, 3)
      )
    default:
      return ''
  }
}
function art(p: Piece, single = false) {
  const f = paint(p, 'ccb' + ++sequence)
  const d = designFor(p)
  if (['bra', 'bustier', 'brief', 'teddy'].includes(d.form)) return f.defs + intimate(p, d, f)
  if (d.slot === 'belt' && d.name.includes('吊袜')) return f.defs + suspenders(f)
  const drawing =
    d.slot === 'top'
      ? body(p, d.form, f, false)
      : d.slot === 'bottom' || d.slot === 'dress'
        ? outfit(p, f, d)
        : d.slot === 'outer'
          ? jacket(p, f, d)
          : d.slot === 'socks'
            ? socks(p, f, d.form)
            : d.slot === 'shoes'
              ? footwear(p, f, d.form, single)
              : accessories(p, d, f, single)
  return f.defs + drawing + signature(d.id, f)
}
const start = (box: string, label: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" role="img" aria-label="${label}" focusable="false">`
const bounds: Record<ClosetSlot, string> = {
  top: '20 22 224 193',
  bottom: '20 135 224 257',
  dress: '18 23 228 370',
  outer: '18 20 228 194',
  socks: '51 167 162 235',
  shoes: '92 338 81 72',
  hat: '72 -9 120 58',
  accessory: '84 41 98 80',
  bag: '178 148 87 125',
  earrings: '58 14 36 48',
  belt: '84 133 96 54',
}
export function piecePreview(p: Piece) {
  const d = designFor(p)
  let box = bounds[d.slot]
  if (
    d.slot === 'top' &&
    (narrow.includes(d.form) || d.form === 'tank' || d.form === 'vest') &&
    !p.sleeve
  )
    box = '62 37 140 148'
  if (d.slot === 'top' && plain.includes(d.form) && !p.sleeve) box = '40 31 184 156'
  if (d.slot === 'top' && d.form === 'bandeau' && !p.sleeve) box = '67 49 130 125'
  if (d.slot === 'earrings') return start(box, '耳饰缩略图') + art(p, true) + '</svg>'
  if (d.slot === 'outer' && /coat|longcardi|trench|duffle/.test(d.form)) box = '20 27 224 282'
  if (d.slot === 'shoes' && d.form === '8') box = '91 278 84 124'
  if (d.slot === 'socks' && Number(d.form) >= 8)
    box = /滑雪|球袜|长筒|小腿套|高筒|护胫|膝下/.test(d.name + d.detail)
      ? '51 252 162 149'
      : '53 285 158 114'
  if (d.slot === 'bottom' && /mini|shorts|bike|bermuda|skort/.test(d.form)) box = '20 131 224 148'
  if (d.slot === 'dress' && hemHeight(p, d.form) < 280 && d.form !== 'jumpsuit') box = '19 21 226 275'
  if (d.slot === 'dress' && ['swim', 'romper'].includes(d.form)) box = '20 20 224 238'
  const length = cutLength(p, d)
  if ((d.slot === 'top' || d.slot === 'outer') && length && heightByLength[length] > 205)
    box = '20 20 224 ' + (heightByLength[length] + 6)
  if (d.slot === 'bottom' && length && heightByLength[length] >= 268)
    box = '20 132 224 ' + (heightByLength[length] - 108)
  if (d.slot === 'dress' && length && heightByLength[length] >= 268)
    box = '18 20 228 ' + (heightByLength[length] + 6)
  if (d.slot === 'top' && cutSleeve(p, d) !== 'bare' && (!length || heightByLength[length] < 205))
    box = '15 22 234 196'
  if (d.slot === 'hat' && d.form === 'pin') box = '87 0 90 51'
  if (d.form === 'bra') box = '65 26 134 108'
  if (d.form === 'bustier') box = '68 29 128 139'
  if (d.form === 'brief') box = '70 125 124 96'
  if (d.form === 'teddy') box = '57 26 150 191'
  if (d.slot === 'belt' && d.name.includes('吊袜')) box = '60 116 144 128'
  return start(box, slotNames[d.slot] + '缩略图') + art(p, true) + '</svg>'
}
export function closetPreview(c: Closet) {
  return (
    start('0 -4 264 410', '当前单品叠放示意图') +
    c.order
      .map((slot) => {
        const piece = c.pieces[slot]
        if (!piece || piece.id === 's11') return ''
        return '<g data-layer="' + slot + '">' + art(piece) + '</g>'
      })
      .join('') +
    '</svg>'
  )
}
export function texturePreview(p: Piece) {
  const f = paint(p, 'ccb' + ++sequence, 1.4)
  return (
    start('0 0 80 80', '面料颜色和纹理') +
    f.defs +
    f.fill('M40 3A37 37 0 1 1 40 77A37 37 0 1 1 40 3') +
    ellipse(35, 24, 23, 14, '#ffffff', 'none', 0.14) +
    line('M11 50Q25 73 55 68', f.dark, 2.2, 0.26) +
    '</svg>'
  )
}
