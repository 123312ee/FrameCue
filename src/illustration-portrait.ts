/** Portrait layers for the studio's vector fashion plates. The nose, ears
 * and eye centres are also consumed by the exported COCO-18 control map. */
import type { Recipe } from './engine.ts'
import { expressionPose } from './character-sets.ts'
import { makeupSets } from './makeup.ts'
const palettes = new Map(makeupSets.map((card) => [card.id, card]))
const pigments = (recipe: Recipe) => palettes.get(recipe.styling?.makeup || '')
import { visible } from './accents.ts'
import { ellipse, g, line, path, sides } from './garment.ts'
import { headwear, headroom } from './illustration-hats.ts'

export function faceGeometry(r: Recipe) {
  const p = r.parts
  const face = r.custom.face?.zh || ''
  const x = [0, 0, 5.3, 0, 0, 3, -5.3][p.head]
  const y = [0, 0, 0, 4.8, -3.4, 0.5, 0][p.head]
  return {
    x,
    y,
    noseX: x * 1.38,
    noseY: y * 0.89,
    noseHeight: [1, 0.98, 1.04, 0.91, 1.01][r.portrait?.nose ?? -1] ?? 1,
    noseWidth: [1, 0.94, 0.93, 1.05, 0.88][r.portrait?.nose ?? -1] ?? 1,
    sx: [0.877, 0.887, 0.843, 0.916, 0.886, 0.866][p.face] * (/窄|细颌/.test(face) ? 0.974 : 1),
    sy: [0.894, 0.89, 0.923, 0.895, 0.852, 0.9][p.face] * (/长椭圆|长鹅蛋/.test(face) ? 1.027 : 1),
  }
}

export function portraitSpace(r: Recipe) {
  const code = visible(r, 'accessory')?.code || ''
  return Math.max(headroom(code), r.parts.hair === 4 ? 13 : 0)
}

const plum = '#633844',
  cream = '#fff9ef',
  umber = '#482029'
const tone = (x: number) => Number(x.toFixed(2))
const shadow = (d: string, k = 0.16) => path(d, '#aa5554', 'none', 0, k)
const light = (d: string, k = 0.5) => path(d, cream, 'none', 0, k)
const tint = (id: string, k: string) => 'url(#' + id + k + ')'

type Pigment = [string, string, string]
function pigment(recipe: Recipe): Pigment {
  if (recipe.portrait?.tint != null) {
    const colors: Pigment[] = [
      ['#171320', '#24232b', '#665e65'],
      ['#101421', '#1e2536', '#4b5674'],
      ['#392222', '#674330', '#ab8056'],
      ['#321824', '#794134', '#c47b56'],
      ['#17131a', '#3e2925', '#755551'],
      ['#6e513a', '#bc976e', '#efd7ab'],
      ['#745041', '#a58367', '#dcc4a4'],
      ['#4b2021', '#893527', '#da7140'],
      ['#392e39', '#796367', '#b59da2'],
      ['#1f1720', '#54352c', '#996754'],
      ['#786e6c', '#c3b7ad', '#fff7ea'],
      ['#6e4153', '#b57085', '#ffb7bd'],
    ]
    return colors[recipe.portrait.tint]
  }
  const name = recipe.custom.hair?.zh || ''
  const black: Pigment = ['#140f1b', '#302632', '#645359']
  if (/乌黑|黑色|黑发/.test(name)) return black
  if (/黑茶/.test(name)) return ['#190f19', '#3b2831', '#7d635b']
  if (/蜜|焦糖/.test(name)) return ['#4d2922', '#995631', '#e6a368']
  if (/雾棕/.test(name)) return ['#38232a', '#745353', '#bc9b83']
  if (/茶棕|栗棕/.test(name)) return ['#2c1520', '#754131', '#c17f59']
  if (/深棕/.test(name)) return ['#25141d', '#4c2e29', '#9e6549']
  const color: Pigment[] = [
    ['#301621', '#764132', '#c9875e'],
    ['#21121b', '#54332b', '#a37256'],
    black,
    ['#1f1219', '#462c29', '#8d6553'],
    ['#482425', '#915439', '#dda075'],
    black,
  ]
  return color[recipe.parts.hair]
}

// All IDs and colours originate in this drawing. No imported SVG, masks,
// foreignObject, filter URLs or document-level styling are needed on export.
function palette(id: string, [deep, mid, shine]: Pigment, recipe: Recipe) {
  const blush = pigments(recipe)?.swatch[1]
  const iris = ['#4a3028', '#82542f', '#984430', '#9e723f', '#71846f', '#cca34b'][
    recipe.portrait?.iris ?? -1
  ]
  const lip = ['#aa5d63', '#cc7461', '#ba4e66', '#ee6863', '#9f4437', '#b83761', '#a54229', '#ce1733'][
    recipe.portrait?.lip ?? -1
  ]
  const gradient = (name: string, attrs: string, colors: [number, string, number?][]) => {
    const tag = attrs.startsWith('c') ? 'radialGradient' : 'linearGradient'
    return `<${tag} id="${id}${name}" ${attrs}>${colors.map(([offset, color, opacity = 1]) => `<stop offset="${offset}" stop-color="${color}" stop-opacity="${opacity}"/>`).join('')}</${tag}>`
  }
  return (
    gradient('skin', 'x2="1" y2=".18"', [
      [0, '#dfa088'],
      [0.13, '#f4bfa6'],
      [0.37, '#ffdcc4'],
      [0.67, '#f7c7b0'],
      [0.88, '#eca990'],
      [1, '#d99584'],
    ]) +
    gradient('yoke', 'x2="1" y2=".12"', [
      [0, '#f8c7af'],
      [0.19, '#f8c9ad'],
      [0.44, '#ffdbc6'],
      [0.7, '#f8c9b3'],
      [1, '#f7c6af'],
    ]) +
    gradient('shoulder', 'gradientUnits="userSpaceOnUse" x1="0" y1="-14" x2="0" y2="23"', [
      [0, '#f8c7af'],
      [0.44, '#f8c7af', 0.88],
      [1, '#f8c7af', 0],
    ]) +
    gradient('palm', 'x2=".22" y2="1"', [
      [0, '#f1b9a0'],
      [0.36, '#ffdac1'],
      [0.81, '#f6bea2'],
      [1, '#e29d89'],
    ]) +
    gradient('face', 'cx=".38" cy=".53" r=".64"', [
      [0, '#ffe4cb'],
      [0.36, '#ffdcc6'],
      [0.68, '#f7c5ae'],
      [0.89, '#df9e8d'],
      [1, '#b77370'],
    ]) +
    gradient('underJaw', 'x2=".25" y2="1"', [
      [0, '#8b3e40', 0.56],
      [0.48, '#a44a42', 0.48],
      [1, '#af594c', 0],
    ]) +
    gradient('sun', 'cx=".5" cy=".5" r=".5"', [
      [0, cream, 0.56],
      [1, cream, 0],
    ]) +
    gradient('rouge', 'cx=".5" cy=".5" r=".5"', [
      [0, blush || '#e46f74', 0.55],
      [0.45, blush || '#f37774', 0.32],
      [1, '#f77d6b', 0],
    ]) +
    gradient('shade', 'cx=".5" cy=".5" r=".5"', [
      [0, '#692d40', 0.35],
      [1, '#843948', 0],
    ]) +
    gradient('eye', 'x2="0" y2="1"', [
      [0, '#241613'],
      [0.42, '#301b22'],
      [0.75, iris || '#6d3f2a'],
      [1, iris || '#a96746'],
    ]) +
    gradient('lips', 'x2=".1" y2="1"', [
      [0, '#b34555'],
      [0.4, lip || '#cd5766'],
      [0.7, lip || '#fb9692'],
      [1, '#db686d'],
    ]) +
    gradient('hair', 'cx=".38" cy=".28" r=".69"', [
      [0, shine],
      [0.3, mid],
      [0.67, mid],
      [1, deep],
    ]) +
    gradient('hairback', 'x2=".97" y2="0"', [
      [0, mid],
      [0.22, deep],
      [0.51, deep],
      [0.93, mid],
      [1, deep],
    ]) +
    gradient('strand', 'x2=".14" y2=".98"', [
      [0, mid],
      [0.19, shine],
      [0.38, mid],
      [0.67, deep],
      [0.86, mid],
      [1, shine],
    ])
  )
}

function eye(r: Recipe, id: string, s: number, closed: boolean, deep: string) {
  const p = r.parts
  const { x, y } = faceGeometry(r)
  const f = r.custom.face?.zh || ''
  const eyeType = r.portrait?.eye
  const browType = r.portrait?.brow
  const tilted = eyeType != null ? [0, 3, 6].includes(eyeType) : /挑|上扬/.test(f) || p.face === 5
  const long = /略长|狭长|长的杏/.test(f) || p.face === 2
  const arch = /弧/.test(f) || p.face === 0
  const droop = p.head === 3
  const flat = browType != null ? browType === 0 || browType === 5 : /直眉/.test(f) || p.face === 2
  const calm = p.mood === 4 || p.mood === 1
  const art = pigments(r)
  const pose = expressionPose(r.styling?.mood)
  const dx = tone(11.5 * s + x)
  const dy = tone(3 + y)
  const iris = tone(s * (p.head === 5 ? -x * 0.18 : x * 0.235))
  const sy =
    (pose?.[1] ?? 1) *
    (eyeType != null
      ? [1.02, 0.78, 1.13, 0.75, 1.08, 0.96, 0.88, 0.73][eyeType]
      : long
        ? 0.79
        : droop
          ? 0.8
          : calm
            ? 0.92
            : 1)
  const upper = tilted ? -1.75 : calm ? -0.65 : -1.12
  const brow = flat
    ? 'M-7 -7.1Q-6 -9 0 -9.1Q5.5 -9.5 9 -7.2Q5 -8.3 1 -7.7Q-5 -6.7 -7 -7.1'
    : 'M-7 -7.5C-4 -9.2 1.5 -11 5 -10Q8 -9.5 9.6 -7Q7 -8.9 4.2 -8.7C1 -8.6 -4 -6.5 -7 -7.5'
  const lashes = closed
    ? 'M-6 -.4C-3 1 3.4 1.7 7 -.65Q2 3.35 -6 -.4Z'
    : 'M-6 0C-1 -4.6 4 -3.6 7 -1Q0 -3.6 -6 0Z'
  const crease = droop ? 'M-5 -.9Q1 -4 6 -2.6' : 'M-5 -.8Q-.7 -5.1 5.7 -2.8'
  let layer = ellipse(0, -2, 10, 5.3, tint(id, 'shade'), closed ? 0.66 : 0.88)
  if (art) {
    const text = art.name + art.zh
    const shade = /蓝|青/.test(text)
      ? '#4e83b5'
      : /绿|冷杉/.test(text)
        ? '#39786a'
        : /紫/.test(text)
          ? '#815183'
          : /银灰|银白/.test(text)
            ? '#8fa2ae'
            : art.swatch[0]
    const wing = /眼线|眼尾|猫眼|双翼|上扬|红唇/.test(text)
    const heavy = /烟熏|浓缩|晕染|午夜|深夜/.test(text)
    layer += path(
      'M-6 .1C-2.8 -6 4 -6.5 9 -3.5L6.5 0Q-1 -3 -6 .1Z',
      shade,
      'none',
      0,
      heavy ? 0.57 : 0.24,
    )
    if (wing) layer += path('M3 -2.6Q7.5 -1.7 10 -4Q9 -1.5 6 -.2Z', /白线/.test(text) ? cream : deep)
    if (/双翼|双线|悬浮/.test(text)) layer += line('M2 -4Q7 -3 10 -5.8', shade, 0.57)
    if (/银点|珠光|珍珠|碎钻|细闪|星屑|亮片|金箔/.test(text))
      for (const i of [0, 1, 2]) layer += ellipse(2.5 + i * 1.75, 3.85 - 0.53 * i, 0.53, 0.55, cream)
    if (/眼角|卧蚕/.test(text)) layer += line('M-6 .7Q-4 3 -1 3', cream, 0.8, 0.86)
  }
  const browY = pose ? tone(-5 * (pose[2] + s * (pose[5] ?? 0))) : p.mood === 3 ? 1.5 : arch ? -0.6 : 0
  const browRot =
    (browType === 2 ? -9 : browType === 4 ? 7 : 0) +
    (pose ? tone(-pose[3] * 28) : p.mood === 3 ? -12 : 0)
  layer += g(
    `translate(0 ${browY}) rotate(${browRot} 0 -8)`,
    path(brow, deep, 'none', 0, flat ? 0.8 : 0.75) +
      line('M-6.5 -7.1L-5.7 -8.15M-4.8 -7.4L-3.9 -8.5M-3.1 -7.85L-1 -8.7', deep, 0.28, 0.4),
  )
  const shut = closed || (pose ? sy < 0.25 : p.mood === 2)
  if (shut) {
    layer +=
      shadow('M-6 .4Q1 -6 7 -.3Q1 2 -6 .4', 0.25) +
      path(lashes, umber) +
      line(closed ? 'M-5 0Q.5 3 7 -.7L8.2 -1.45' : 'M-5 .2Q1 -4.2 7 -1L8.1 -1.9', deep, 0.75) +
      line('M4 .5Q6.7 1 7.5 .05M6 -.2L8.3 -.75', deep, 0.42, 0.87) +
      line(crease, '#ad5756', 0.5, 0.55)
  } else {
    layer += ellipse(0.4, 2, 8.8, 3.1, tint(id, 'rouge'), 0.52)
    let inside =
      path(`M-6.2 .5C-3.2 -2.6 1.6 -3.65 6.9 ${upper}C5.8 1.7 1 3.6 -6.2 .5Z`, '#fff6e9') +
      shadow('M-6.2 .5Q-1 -3.1 6.9 -.85Q3.7 -1.6 0 -.85Q-3 -.84 -6.2 .5', 0.42)
    inside += g(
      `translate(${iris} ${droop ? 0.35 : p.head === 4 ? -0.32 : 0})`,
      path(
        'M-2.78 -1.7Q-1 -2.8 2.65 -2C3.78 3.06 -3.5 4.14 -2.78 -1.7Z',
        tint(id, 'eye'),
        '#25161e',
        0.28,
      ) +
        ellipse(0, -0.22, 1.69, 1.94, '#21131b') +
        line('M-1.65 1.3Q-.5 2.38 .8 1.9', '#eab17b', 0.42, 0.75) +
        ellipse(-s * 1.11, -0.86, 0.81, 0.7, '#fff', 0.98) +
        ellipse(s * 1.2, 0.78, 0.39, 0.38, '#fff5ec', 0.75),
    )
    inside += path(
      `M-6.2 .5C-2.7 -3.2 1.8 -4.3 6.5 ${upper - 0.5}Q7.4 ${upper} 8.9 ${upper - 1.5}Q7.2 ${upper + 1.45} 5.5 ${upper + 0.55}C2.7 -2.45 -2.6 -2.5 -6.2 .5Z`,
      deep,
    )
    inside += line('M-5 -.3Q0 -5 5.2 -3.25', '#a1504f', 0.48, 0.7)
    inside += line(
      `M3.8 -2.2Q5.4 -2 6.3 -3.6M5.8 ${upper}Q7.6 ${upper - 0.52} 8 ${upper - 1.9}M5 -.9Q7.1 ${upper + 1.8} 8.2 ${upper - 0.18}`,
      deep,
      0.46,
      0.78,
    )
    inside += line(
      'M2.75 1.6Q5.4 1.1 6.43 -.1M3.1 1.55L4 2.42M4.6 1.03L5.45 1.74M5.7 .28L6.53 .89',
      plum,
      0.38,
      0.88,
    )
    inside +=
      line('M-4.2 .94Q-.13 3.42 2.2 2.01', '#fff3d7', 0.49, 0.96) +
      line('M-4.7 2.81Q-.6 5.34 4.5 3.1', '#b96664', 0.45, 0.58)
    layer += g(`scale(1 ${sy})`, inside)
  }
  return g(
    `translate(${dx} ${dy}) scale(${s} 1) rotate(${tilted ? -5 : eyeType === 4 ? 7 : 0})`,
    shadow('M-6 -.6Q1 -6 7 -2.1Q4 -4 -6 -.6', 0.21) + g(`scale(${tone(1 - 0.023 * x * s)} 1)`, layer),
  )
}

function face(r: Recipe, id: string, deep: string) {
  const p = r.parts
  const { x, y, noseX: nx, noseY: ny, noseWidth, noseHeight } = faceGeometry(r)
  const closed = r.custom.pose?.view === 'closed' && !r.custom.pose.headEdited
  const face = r.custom.face?.zh || ''
  const jaw = [16.5, 14.7, 16.8, 19, 17, 15.3][p.face] - (/V|收尖|瓜子|细窄/.test(face) ? 1.8 : 0)
  const chin =
    [4, 3.2, 4.5, 5.6, 4, 6.4, 2.8, 5][r.portrait?.shape ?? -1] ??
    (/尖/.test(face) ? 3 : 5.3) - (p.face === 1 ? 0.75 : 0)
  const mx = x * 0.8
  const height = 37 + (p.head === 4 ? -2 : 0)
  const outline = `M-27 -12C-28 -27 -19 -36 0 -36S28 -27 27 -12L26.6 6C25.3 18 ${jaw + mx + 3} 24 ${jaw + mx - 3} 29C${x + chin} ${height - 1} ${x + chin * 0.68} ${height} ${x} ${height}C${x - chin * 0.68} ${height} ${x - chin} ${height - 1} ${mx - jaw + 3} 29C${mx - jaw - 3} 24 -25 18 -26.6 6Z`
  let out = ''
  for (const s of sides)
    out += g(
      `scale(${s} 1)`,
      path('M25 -1Q34 -10 31 6Q28 17 25 13Z', '#e7a089') +
        line('M28 .5Q31 -2 28 6Q26 7 27 10', '#ab605f', 0.78, 0.68),
    )
  out += path(outline, tint(id, 'face'), '#905949', 0.43)
  out += shadow(`M-24 -14Q-29 20 ${x} ${height}Q-22 25 -26.6 5Z`, 0.2)
  out += shadow(`M21 -16Q25.5 15 ${x + 6} ${height - 3}Q26 22 26 6Z`, 0.14)
  out += ellipse(-5 + x * 0.3, -12, 18, 14, tint(id, 'sun'), 0.77)
  out += ellipse(x, 29, 7, 5, tint(id, 'sun'), 0.89)
  out += ellipse(x, 26, 8, 2, tint(id, 'shade'), 0.42)
  for (const s of sides) {
    const cx = s * 15.3 + x * 0.62,
      cy = 11.6 + y * 0.59
    out += g(
      `translate(${cx} ${cy}) rotate(${-15 * s})`,
      ellipse(0, 0, 10.6, 6.8, tint(id, 'rouge'), 0.8) +
        ellipse(-s * 0.1, -2, 5.4, 1.45, tint(id, 'sun'), 0.61),
    )
    out += eye(r, id, s, !!closed, deep)
  }
  const sign = p.head === 6 ? -1 : 1
  out += g(
    `translate(${nx} ${ny})` +
      (noseHeight === 1 && noseWidth === 1 ? '' : ` scale(${noseWidth} ${noseHeight})`),
    shadow('M0 6Q-2 12 -3.5 12Q-.83 15 1 14.53Q-.08 10 0 6', 0.19) +
      g(
        `scale(${sign} 1)`,
        shadow('M-.35 1C-.8 5 -1.2 10 -3.6 12Q-3 15 .6 14.8Q-.1 10 -.35 1', 0.21) +
          shadow(
            'M-3.55 13Q-2.6 12.4 -.7 13Q1 13.6 3.7 12.81Q3.08 14.6 0 14.65Q-1.9 13.9 -3.55 13',
            0.45,
          ) +
          line('M-3.05 13.01L-1.99 13.4M1.9 13.4L2.8 13.1', '#8e5049', 0.43, 0.81) +
          ellipse(0.75, 10.8, 1.5, 1.3, tint(id, 'sun')) +
          ellipse(0.6, 10.45, 0.67, 0.43, '#fff6db', 0.9) +
          light('M0 4.2Q.14 7 .69 9.1L1.39 9Q.9 6.41 0 4.2', 0.73),
      ),
  )
  const art = pigments(r)
  if (art && /晒斑|雀斑/.test(art.zh + art.name)) {
    for (const s of sides)
      for (const [fx, fy] of [
        [4, 11],
        [9, 10],
        [12, 13],
        [15, 9],
        [16, 13],
        [18.5, 11],
        [7, 14],
      ])
        out += ellipse(nx + s * fx, ny + fy, 0.4, 0.46, '#9c543e', 0.5)
  }
  const expression = expressionPose(r.styling?.mood)
  if (expression) {
    const [smile, , , , open, side = 0, width = 1] = expression
    const l = tone(20.45 - smile * 2.73 - 3 * side),
      rt = tone(20.45 - smile * 2.73 + 3 * side),
      y = tone(20.56 + smile * 0.88)
    const upper = tone(y - open * 2.2),
      lower = tone(y + open * 4.5)
    const lineD = `M-7 ${l}Q0 ${upper} 7 ${rt}`
    const lx = [1, 1.09, 0.94, 1.08, 1.02, 0.91][r.portrait?.lips ?? -1] ?? 1
    const ly = [1, 1.05, 0.93, 1.29, 0.74, 1.07][r.portrait?.lips ?? -1] ?? 1
    out += g(
      `translate(${x * 1.09} ${ny * 0.67 + 21}) scale(${width * lx} ${ly}) translate(0 -21)`,
      path(
        `M-7 ${l}Q-3 ${18.37 - open} -1.7 ${18.73 - open}L0 ${19.17 - open}Q1.6 ${17.98 - open} 3 ${18.98 - open}L7 ${rt}Q0 ${25.94 + open * 3.48} -7 ${l}`,
        tint(id, 'lips'),
      ) +
        (open > 0.04 ? path(lineD + `Q0 ${lower} -7 ${l}`, '#82323c') : '') +
        (smile > 0.35 && open > 0.17 ? path(lineD + `Q0 ${upper + open * 4} -7 ${l}`, '#fff6e7') : '') +
        line(lineD, '#7f3045', open > 0.04 ? 0.29 : 0.48, 0.82) +
        line(
          `M-2.2 ${22.01 + open * 1.8}q1 .3 2.2 .15`,
          '#ffe0c9',
          0.52,
          /哑光/.test(art?.zh || '') ? 0.28 : 0.84,
        ),
    )
    return out
  }
  const smile = p.mood === 0 || p.mood === 2
  const k = smile ? 18.8 : 20.6
  const lips = `M-7.1 ${k}Q-4 19.3 -2.2 18.65L0 19.15Q2.63 17.64 4.47 19.32L7 ${k}C3.86 ${p.mood === 2 ? 26.67 : 24.96} -3.21 ${p.mood === 2 ? 26.89 : 24.63} -7.1 ${k}Z`
  out += g(
    `translate(${x * 1.09} ${ny * 0.67}) translate(0 21) scale(${[1, 1.09, 0.94, 1.08, 1.02, 0.91][r.portrait?.lips ?? -1] ?? 1} ${[1, 1.05, 0.93, 1.29, 0.74, 1.07][r.portrait?.lips ?? -1] ?? (/薄/.test(face) ? 0.93 : 1)}) translate(0 -21)`,
    path(lips, tint(id, 'lips')) +
      (p.mood === 2
        ? path('M-7 18.82Q0 21 7 18.82Q0 27 -7 18.82', '#8d373f') +
          path('M-5.87 19.51Q0 20.53 5.8 19.51Q.41 23.62 -5.87 19.51', '#fff9ee')
        : line(`M-7.3 ${k}Q-.51 ${smile ? 22.4 : 20.32} 7.05 ${k}`, '#962d43', 0.66, 0.93)) +
      line(`M-2 21.65Q-.46 22.09 .59 21.87M1.41 21.79L1.88 21.69`, '#ffd5c5', 0.5, 0.82) +
      (smile ? line('M-7.69 18.56L-7.2 19.38M7.7 18.56L7.19 19.4', '#a85251', 0.46, 0.85) : ''),
  )
  return out
}

/** Curves end in a point so the painted locks align at card and poster sizes. */
function coiffure(r: Recipe, id: string, [deep, , shine]: Pigment, hat: boolean) {
  const style = r.custom.hair?.zh || ''
  const p = r.parts.hair,
    rear = r.custom.pose?.view === 'back'
  const mid =
    /锁骨|肩头|中发|肩发|中长|肩下短|翻边|微卷斜搭|齐肩|复古翻边/.test(style) &&
    p === 1 &&
    !/长卷|背后|披发|长波/.test(style)
  const curl = /小卷|细密|纵卷|羊毛|木马|绒面|细弯|发尾松卷/.test(style)
  const crop = /精灵|耳上|露耳|短狼尾|耳侧碎剪/.test(style),
    pearl = /珍珠/.test(style)
  const braid = /麻花辫|鱼骨辫|编辫|绳辫|一条长辫|荷兰辫|绳索辫|发辫/.test(style),
    ribbon = /缎带/.test(style)
  const pony = /马尾/.test(style) && /低|一侧/.test(style)
  const blunt = /公主切|修齐/.test(style)
  const side =
    /偏分|侧分|斜搭|一侧|不对称/.test(style) ||
    r.portrait?.bangs === 3 ||
    (p === 1 && !/中分/.test(style))
  const fringe =
    r.portrait?.bangs != null
      ? [0, 2, 3, 4].includes(r.portrait.bangs)
      : (p === 0 && !pearl) || blunt || pony || ribbon
  const loose = p === 1 || p === 2 || (p === 0 && !crop)
  const openShoulder = /细带|吊带|细肩带|露肩袖/.test(r.custom.outfit?.zh || '')
  const long = p === 1 || p === 2
  const hair = tint(id, 'hair'),
    behind = tint(id, 'hairback'),
    strand = tint(id, 'strand')
  const lock = (d: string, back = false) => path(d, back ? behind : hair, deep, 0.44)
  const gleam = (d: string, k = 0.3) => path(d, shine, 'none', 0, k)
  const stray = (d: string, k = 0.62) => line(d, deep, 0.45, k)
  const sheen = (d: string, k = 0.31) => line(d, shine, 0.7, k)
  const piece = (d: string, k = 0.32) => path(d, deep, 'none', 0, k)
  const xshift = tone((side ? 12 : crop ? 14 : 2) + faceGeometry(r).x * 0.49)
  let back = '',
    front = ''
  if ((p === 4 && !hat) || p === 5) {
    const bun =
      lock('M-20 -5C-18 -23 13 -24 21 -9Q29 3 15 15Q-10 22 -21 10Q-25 5 -20 -5Z') +
      piece('M-20 -2Q-3 16 12 7Q2 16 -17 8Q-23 6 -20 -2M-16 -8Q-7 4 21 1Q-9 9 -16 -8') +
      gleam('M-14 -11Q-10 -6 11 -3Q-2 -7 -4 -13Q-10 -13 -14 -11M-19 -7Q-15 5 8 7Q-10 4 -19 -7', 0.52) +
      stray('M-19 -3Q-3 13 19 5M-14 -14Q-4 -20 9 -17Q21 -14 23 -4M-22 -2Q-29 10 -8 14') +
      sheen('M-15 -12Q-4 -18 9 -14M-14 -5Q-8 1 6 3')
    if (/双小丸子|低双丸子|两个小|两侧各有/.test(style)) {
      for (const direction of sides)
        back += g(
          'translate(' + direction * (p === 4 ? 26 : 25) + ' ' + (p === 4 ? -34 : 28) + ') scale(.74)',
          bun,
        )
    } else back = g(p === 4 ? 'translate(3 -47) rotate(-15)' : 'translate(-13 30) rotate(26)', bun)
  } else if (p === 3 && !pony && !braid) {
    const tail =
      lock(
        'M0 -34C24 -63 56 -48 55 -12C54 16 69 47 81 55C93 66 82 85 63 79Q78 82 78 64C75 77 57 73 52 62Q63 68 64 59C63 37 22 19 28 -12Z',
        true,
      ) +
      path('M21 -42C56 -35 41 0 59 27Q77 52 71 65Q86 58 69 39C41 2 66 -47 21 -42', strand) +
      piece('M26 -35C54 -19 32 11 60 39Q27 9 26 -35M56 45C74 69 82 48 65 33Q93 70 56 45') +
      gleam(
        'M24 -48Q50 -43 50 -16Q43 -43 20 -41M53 -19Q51 -3 54 6Q51 -12 55 -21M63 35Q81 57 71 71Q90 61 63 35',
      ) +
      stray('M19 -45C50 -59 60 -32 56 -14Q50 17 76 48M61 40Q96 94 57 77M44 6Q48 23 57 37') +
      path('M9 -38Q9 -46 19 -50L30 -39L17 -30Z', '#201620')
    back += g(
      ribbon
        ? 'translate(3 4) scale(.82 .7)'
        : /短马尾/.test(style)
          ? 'translate(3 -14) scale(.68 .55)'
          : 'translate(-2 -2)',
      tail,
    )
    if (ribbon)
      back +=
        lock('M-26 2C-46 22 -28 44 -43 65Q-11 80 36 60Q29 34 31 -6Z', true) +
        path('M12 -36Q20 -54 31 -48L23 -35Q41 -41 43 -30Q39 -24 21 -30L29 13L19 -18L15 7Z', '#18151a')
  }
  if (long || loose) {
    const silhouette =
      p === 2
        ? 'M-34 -19C-38 30 -34 92 -49 130Q-43 130 -36 113L-41 132L-19 139L-15 121L-14 141L26 137L26 122L30 137L47 129Q34 93 34 -17Z'
        : p === 1
          ? 'M-32 -21C-42 0 -27 19 -44 38C-64 62 -33 65 -47 86C-68 115 -43 126 -30 119Q-57 109 -34 100Q-48 133 -9 120Q9 137 32 112Q56 127 54 95C47 123 32 99 39 95C61 82 39 68 48 53Q53 38 38 20L33 -21Z'
          : pearl
            ? 'M-33 -14Q-37 -3 -37 12C-54 34 -21 32 -36 38Q-25 45 -16 32Q-2 37 12 33Q27 49 36 30Q43 26 37 -5L28 -16Z'
            : 'M-32 -14Q-39 -3 -37 15C-37 38 -25 44 -11 39Q-17 40 -22 34Q-7 42 16 36Q21 42 26 40Q49 33 31 -18Z'
    back += lock(silhouette, true)
    for (const s of sides)
      back += g(
        `scale(${s} 1)`,
        p === 1
          ? stray('M35 5C35 31 62 43 46 62C28 84 61 91 47 111') +
              sheen('M30 -8Q28 20 40 38Q47 53 38 73M35 21C36 36 53 42 46 58')
          : long
            ? stray('M35 -2Q38 87 45 111M34 36Q37 121 51 126') +
              sheen('M26 13L34 117M31 15Q31 76 43 122')
            : stray('M33 -4Q50 35 24 41'),
      )
  }
  if (mid) back = g('translate(0 1) scale(.95 .48)', back)
  back += lock('M-32 -14Q-30 -45 -2 -45Q29 -46 34 -14Q35 24 16 31Q0 40 -17 33Q-36 24 -32 -14', true)
  if (!rear) {
    for (const s of sides)
      front += g(
        `scale(${s} 1)`,
        ellipse(28.15, 11.45, 1.35, 1.6, '#d99a54') + ellipse(27.94, 11.18, 0.88, 1, cream),
      )
  }
  const cap = rear
    ? 'M-34 -12C-30 -52 29 -57 34 -13Q38 21 16 33Q-4 44 -17 33Q-39 17 -34 -12'
    : `M-29 9C-53 -30 -11 -56 17 -42Q42 -31 30 5Q19 -9 ${xshift} -28Q${xshift - 5} -17 -10 -12Q-26 -6 -29 9Z`
  if (!rear) front += shadow(`M-25 -2Q-5 -6 ${xshift} -21Q22 -8 26 11L29 -16L-4 -35L-29 -11Z`, 0.34)
  front += lock(cap)
  for (const s of sides) {
    const stem = s * xshift
    let sweep =
      path(`M${stem} -37C${stem + 4} -17 28 -19 29 4Q34 -16 22 -30Q11 -42 ${stem} -37`, strand) +
      gleam(`M${stem} -38C${stem + 6} -25 25 -29 29 -6C27 -28 ${stem + 12} -32 ${stem} -38`, 0.58) +
      piece(
        `M${stem} -31Q${stem + 2} -18 18 -13Q24 -11 26 -4Q24 -11 16 -17Q${stem + 3} -26 ${stem} -31`,
      ) +
      sheen(`M${stem + 1} -29C${stem + 5} -21 22 -21 28 -9M${stem + 2} -38Q29 -37 33 -11`) +
      stray(`M${stem} -36C${stem + 1} -27 20 -27 28 -10M${stem} -44Q32 -43 34 -14`, 0.48)
    if (!rear) {
      if (loose && !(p === 2 && side && s === 1) && !(p === 1 && openShoulder && s === 1)) {
        if (p === 1)
          sweep +=
            lock(
              'M28 -22Q36 -16 34 9C31 39 56 36 39 69C29 87 50 93 46 108Q45 120 28 121Q46 115 34 104C20 91 24 73 30 62Q43 43 27 29Q18 20 25 4Q29 -7 22 -18Z',
            ) +
            path(
              'M27 -19C42 3 21 16 37 36Q48 51 35 73C29 85 48 99 41 111Q40 105 34 98Q19 84 36 56C45 33 22 33 26 9Q30 -11 27 -19Z',
              strand,
            ) +
            gleam('M32 1Q22 19 38 36Q27 18 32 1M32 74Q27 82 39 96Q29 81 39 69', 0.43) +
            stray(
              'M22 -12C35 11 14 18 31 37C40 47 35 56 29 66C17 82 20 94 33 105C36 107 37 111 32 115M35 25Q58 40 39 73Q33 82 48 98Q55 110 42 119',
            ) +
            sheen('M32 -12Q35 -8 31 8M27 15C28 35 52 42 32 73Q26 83 34 93M42 98Q48 109 40 114')
        else if (p === 2)
          sweep +=
            lock(
              blunt
                ? 'M25 -11Q28 3 20 25L32 22L32 -7Z'
                : 'M23 -24C42 2 22 80 38 126Q22 115 23 64L22 125Q19 91 22 50Q30 -3 23 -24Z',
            ) +
            sheen(blunt ? 'M29 -9Q29 8 25 19' : 'M29 12Q25 68 28 105') +
            stray(blunt ? 'M23 -6Q25 12 18 21' : 'M24 -9Q26 19 19 39Q13 67 18 93')
        else
          sweep +=
            lock(
              pearl
                ? 'M27 -20Q35 -12 35 5C34 15 40 12 35 25Q31 35 23 30Q33 26 25 19C21 14 32 6 23 -12Z'
                : 'M28 -22Q38 -5 34 21Q31 35 17 36Q29 29 26 12L20 27Q30 -4 21 -17Z',
            ) +
            gleam('M29 -9Q35 7 30 19Q32 6 29 -9') +
            sheen('M31 -6Q35 9 31 17') +
            stray('M23 -13Q34 5 16 33M26 -4Q34 14 21 24')
      } else {
        sweep +=
          path('M23 -13Q27 -3 21 12Q20 21 26 26C19 15 30 12 26 -7Z', deep, 'none', 0, 0.73) +
          stray('M26 -13Q27 -6 23 7Q19 17 24 24M28 -10Q24 -4 26 1', 0.61)
      }
    } else
      sweep +=
        piece('M0 -23Q30 -17 13 27Q34 -13 0 -23') + sheen('M7 -27Q30 -19 18 21M13 -35Q36 -18 27 13')
    if (curl) {
      const wave =
        lock('M28 2Q40 5 32 15Q26 22 34 26Q28 32 26 23Q20 17 29 12Q34 6 28 2Z') +
        sheen('M32 4Q40 10 30 16T32 26')
      for (let i = 0; i < (crop ? 1 : mid || p === 0 ? 2 : 4); i++)
        sweep += g('translate(' + i * 2 + ' ' + (i * 18 - 4) + ') scale(1 .84)', wave)
    }
    if (/水母|短狼尾/.test(style)) sweep += lock('M25 7Q23 30 36 53Q23 40 25 7')
    if (/羽毛|外翘|向外|鱼尾|翻边/.test(style))
      sweep += lock('M30 18Q35 42 46 31Q35 49 27 28') + sheen('M32 30Q36 40 42 36')
    if (/湿/.test(style))
      sweep += line('M18 -34Q33 -21 26 7T36 43M15 -29Q32 -22 24 3', shine, 0.68, 0.83)
    if (/半扎|半披|耳上扭结|侧编披发/.test(style))
      sweep += lock('M5 -36Q26 -13 35 -15Q30 0 5 -36') + sheen('M8 -32Q24 -14 34 -12', 0.7)
    if (/细辫|麻花辫|小花边辫|侧编披发|双辫/.test(style) && p === 1 && (s < 0 || /双|两/.test(style))) {
      for (let i = 0; i < 16; i++)
        sweep += g(
          'translate(' + (25 + i * 0.7) + ' ' + (-12 + i * 5) + ') scale(' + (i % 2 ? 1 : -1) + ' 1)',
          lock('M-1 -3Q-4 2 2 4Q3 0 -1 -3') + sheen('M-2 0L1 3'),
        )
    }
    if (mid) sweep = g('translate(0 -18)', g('scale(1 .51)', g('translate(0 38)', sweep)))
    front += g(`scale(${s} 1)`, sweep)
  }
  if (fringe && !rear) {
    if (crop)
      front +=
        lock('M15 -33Q-8 0 -27 1Q-13 -7 -11 -15L-27 -3L-20 -27L9 -39Z') +
        sheen('M11 -34Q-12 -20 -19 -8M4 -35L-22 -17') +
        stray('M15 -34Q6 -13 -19 -4')
    else if (blunt || r.portrait?.bangs === 4 || r.portrait?.bangs === 2)
      front +=
        lock(
          'M-24 -20Q-23 -11 -24 -5L-15 -7L-14 -15L-14 -7L-4 -7L-2 -12L-2 -7L13 -7L12 -14L15 -7L25 -6L21 -23Q2 -40 -24 -20',
        ) + sheen('M-8 -24L-10 -9M5 -26L9 -10M-19 -17L-20 -8')
    else {
      const bang =
        'M-28 -6C-28 -31 -14 -41 0 -40Q29 -40 27 -5Q21 -18 13 -18L17 -7Q11 -9 9 -17Q11 -9 7 -4Q7 -14 2 -19C4 -10 -2 -8 -3 -5Q-.5 -12 -3 -19Q-5 -11 -14 -6Q-11 -9 -11 -16Q-14 -9 -24 -4L-19 -12Z'
      front +=
        path(bang, hair) +
        gleam(
          'M-25 -12C-23 -31 -5 -39 2 -39Q-19 -30 -25 -12M-12 -15Q-11 -31 -1 -35Q-8 -30 -12 -15M20 -19Q18 -32 5 -39Q20 -34 20 -19',
          0.41,
        ) +
        piece(
          'M-26 -8Q-25 -23 -15 -29Q-21 -21 -26 -8M12 -12Q11 -27 2 -34Q15 -25 12 -12M-6 -11Q-4 -21 -8 -18Q-7 -22 -2 -29Q-5 -24 -6 -11',
          0.43,
        ) +
        stray(
          'M-19 -3Q-8 -16 -10 -23M-2 -22Q-1 -15 -6 -5M16 -4Q7 -12 5 -26M-20 -8Q-13 -15 -12 -25M2 -7Q5 -15 4 -19',
          0.69,
        ) +
        sheen('M1 -35Q9 -27 9 -15M-4 -33Q-9 -27 -10 -18M-14 -28Q-20 -23 -21 -17', 0.42)
    }
  }
  if (pony || braid) {
    let tail = ''
    if (braid) {
      tail += lock('M16 17Q22 26 34 22L31 38L16 33Z')
      for (let i = 9; i >= 0; i--) {
        const x = 26 + i * 1.45 + 3 * Math.sin(i * 0.43)
        const y = 23 + i * 8.85
        tail += g(
          `translate(${tone(x)} ${tone(y)}) scale(${tone((i % 2 ? 1 : -1) * (1 - i * 0.045))} 1)`,
          lock('M-9 -4Q-20 9 -2 15Q9 16 8 1Q-1 3 -9 -4Z') + gleam('M-10 0Q-10 10 5 11Q-7 7 -10 0', 0.65),
        )
      }
      tail += lock('M37 110Q25 129 36 139Q29 130 45 109Z') + line('M34 111L43 113', '#cd9a4c', 3)
    } else
      tail +=
        lock('M17 27Q45 19 45 46Q35 83 50 94C57 118 34 125 29 112Q44 119 33 93C23 67 37 57 17 27Z') +
        gleam('M32 33C49 43 27 58 45 101C23 67 46 51 32 33', 0.72) +
        stray('M40 36Q53 48 44 66T47 90Q59 110 45 121')
    if (/分节|泡泡/.test(style)) tail += line('M28 39L42 36 M31 55L42 55 M30 72L43 73', '#41262e', 2)
    if (/绳索|绳辫|编绳/.test(style))
      tail += line('M22 27L38 40L30 49L43 61 M34 26L23 40L38 50L29 59', '#e6c38c', 1.3)
    if (/丝巾|发扣/.test(style)) tail += line('M23 26L35 27 M23 29L36 30', '#f3ce9b', 2.5)
    if (/半扎/.test(style)) tail = g('scale(.83 .8)', tail)
    front += g('translate(0 3)', tail)
    if (/双|两条|两束|两股贴/.test(style)) front += g('translate(0 3) scale(-1 1)', tail)
  }
  if (/鬓边露耳/.test(style))
    for (const side of sides)
      front += g(
        'scale(' + side + ' 1)',
        lock('M5 -38Q39 -36 30 1Q27 -21 5 -38') + sheen('M14 -34Q35 -20 31 -8'),
      )
  if (/羽毛/.test(style))
    for (const side of sides)
      front += g('scale(' + side + ' 1)', lock('M26 3Q26 23 41 12Q36 24 27 19Q33 27 42 21Q32 34 26 24Z'))
  if (/运动双辫/.test(style))
    for (const side of sides)
      front += g(
        'scale(' + side + ' 1)',
        line('M5 -44Q25 -39 28 -25T32 -4', shine, 2.8, 0.6) +
          line('M13 -45L6 -39M21 -41L13 -35M27 -36L21 -31M31 -30L24 -25M34 -24L26 -18', deep, 1.3),
      )
  if (/银色|一字夹|边夹/.test(style)) front += line('M21 -12L31 -14 M21 -16L31 -10', '#eadbd0', 1.5)
  if (/发箍/.test(style)) front += line('M-30 2Q-30 -50 4 -45Q30 -43 32 1', '#1a1520', 3)
  if (/发簪|银簪|乌木簪/.test(style)) front += line('M22 -41L41 -53 M35 -49L41 -50', '#ba9950', 1.3)
  if (/蝴蝶结|缎带/.test(style))
    front += path('M18 -32Q36 -51 30 -27L22 -30L34 -14L27 -15L20 -30Q2 -25 11 -41Z', '#72394a')
  if (pearl) {
    for (let i = 0; i < 5; i++) front += ellipse(23 + i * 2.3, -10 + i * 1.2, 1.82, 1.91, cream)
  }
  return { back, front }
}

export function portrait(r: Recipe, id: string) {
  const c = pigment(r)
  const code = visible(r, 'accessory')?.code || ''
  const hat = headwear(code, id)
  const hair = coiffure(r, id, c, !!hat.defs)
  return {
    defs: palette(id, c, r) + hat.defs,
    back: ellipse(0, -3, 36, 42, tint(id, 'hairback'), 0.92) + hat.back + hair.back,
    front:
      (r.custom.pose?.view === 'back' ? '' : face(r, id, c[0])) +
      hair.front +
      (hat.front ? `<g data-accessory="${code}">${hat.front}</g>` : ''),
  }
}
