import { contour } from './illustration-contour.ts'
import { handbag } from './illustration-bags.ts'
import { setPiece } from './illustration-seat.ts'
import { bareArm, handArt, legArt, ankleSock } from './illustration-limbs.ts'
import { faceGeometry, portrait, portraitSpace } from './illustration-portrait.ts'
import { linePoseId } from './shisei.ts'
import { lineDrawing } from './pose3d-lines.ts'
import { fittedRig, lineJoints, poseContact, poseRig, projectBody } from './pose3d-rig.ts'
/**
 * Small parametric fashion sketch using viewer-relative coordinates. It does not
 * process, modify or identify people in photos. Geometry is an approximate guide.
 */
import { shoeAtAnkle, hosieryColor, bootShaft } from './finishing.ts'
import { buildTraits, describeBuild, ratios, type Parts } from './catalog.ts'
import type { Custom, Language, Recipe } from './engine.ts'
import { buildTags } from './tags.ts'
import { cropRank } from './wardrobe.ts'
import {
  garment,
  textile,
  tailoredSleeve,
  bodiceOutline,
  hemLine,
  type Figure,
  legLevel,
  type V,
  type Limb,
  type Leg,
  sides,
  path,
  line,
  ellipse,
  g,
  pos,
  from,
  angle,
  limb,
} from './garment.ts'

let uid = 0
export function buildPhrase(index: number, frame: number, back: boolean, lang: Language) {
  const traits = lang === 'sd' ? buildTags[index] : buildTraits[index]?.[lang]
  return traits ? describeBuild(traits, frame, back, lang === 'zh' ? '，' : ', ') : ''
}

// Index order follows catalog.builds. Measurements are illustration controls,
// independent of the camera angle, the material and the selected pose.
const figures: Figure[] = [
  { shoulder: 1, bust: 40, waist: 31, hips: 44, arm: 1, thigh: 1, calf: 1, length: 1, neck: 0 },
  {
    shoulder: 0.91,
    bust: 35,
    waist: 27,
    hips: 39,
    arm: 0.88,
    thigh: 0.87,
    calf: 0.87,
    length: 1.07,
    neck: 3,
  },
  {
    shoulder: 1.105,
    bust: 43,
    waist: 34,
    hips: 45,
    arm: 1.12,
    thigh: 1.08,
    calf: 1.09,
    length: 1,
    neck: 0,
  },
  {
    shoulder: 1.04,
    bust: 48,
    waist: 29,
    hips: 48,
    arm: 0.96,
    thigh: 0.98,
    calf: 0.87,
    length: 1.03,
    neck: 1,
  },
  {
    shoulder: 1.02,
    bust: 45,
    waist: 30,
    hips: 46,
    arm: 0.95,
    thigh: 0.96,
    calf: 0.93,
    length: 1.11,
    neck: 5,
  },
  {
    shoulder: 0.88,
    bust: 41,
    waist: 27,
    hips: 43,
    arm: 0.9,
    thigh: 0.91,
    calf: 0.91,
    length: 0.91,
    neck: -2,
  },
  {
    shoulder: 0.98,
    bust: 37,
    waist: 27,
    hips: 40,
    arm: 0.9,
    thigh: 0.91,
    calf: 0.95,
    length: 1.08,
    neck: 6,
  },
  {
    shoulder: 1.09,
    bust: 47,
    waist: 32,
    hips: 50,
    arm: 1.09,
    thigh: 1.13,
    calf: 1.04,
    length: 1,
    neck: 2,
  },
]
function figure(index: number, details?: Recipe['portrait']): Figure {
  const f = figures[index] ?? figures[0]
  if (!details) return f
  const { height: h = -1, legs: l = -1, shoulder: s = -1, waist: w = -1 } = details
  return {
    ...f,
    neck: f.neck + ([1, 0, 4, -1, 1][s] ?? 0),
    shoulder: f.shoulder * ([1, 0.94, 0.98, 1.06, 0.99][s] ?? 1),
    waist: f.waist * ([1, 0.93, 1.04, 0.96, 1][w] ?? 1),
    bust: f.bust * ([1, 1.07, 0.94, 0.98, 1][w] ?? 1),
    hips: f.hips * ([1.05, 1, 1, 0.99, 0.93][l] ?? 1),
    calf: f.calf * ([0.95, 0.94, 1.04, 1.03, 1][l] ?? 1),
    thigh: f.thigh * ([0.94, 0.98, 1.03, 1, 0.95][l] ?? 1),
    length: Math.min(1.11, f.length * (l === 1 ? 1.035 : 1) * (h < 0 ? 1 : 0.946 + h * 0.014)),
  }
}

function tint(color: string, amount: number) {
  const value = parseInt(color.slice(1), 16)
  return (
    '#' +
    [16, 8, 0]
      .map((b) => {
        const c = (value >> b) & 255
        return Math.round(amount > 0 ? c + (255 - c) * amount : c * (1 + amount))
          .toString(16)
          .padStart(2, '0')
      })
      .join('')
  )
}
const grad = (id: string, color: string, a = 0.23, b = -0.18) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="95%" y2="24%"><stop stop-color="${tint(color, b)}"/><stop offset=".28" stop-color="${tint(color, a)}"/><stop offset=".63" stop-color="${color}"/><stop offset="1" stop-color="${tint(color, b * 0.92)}"/></linearGradient>`
function legs(id: number, seat: boolean, fit: Figure): Leg[] {
  const layouts: number[][] = [
    [-24, 359, -39, 471, 22, 360, 30, 472],
    [-20, 362, 9, 474, 15, 359, -13, 466],
    [-25, 349, -57, 475, 18, 353, 58, 451],
    [-54, 350, -85, 453, 61, 338, 78, 455],
    [-16, 360, -20, 475, 34, 355, 87, 292],
    [-13, 298, -19, 408, 14, 299, 18, 407],
    [30, 290, 41, 396, 50, 293, 22, 402],
    [9, 301, 6, 395, -16, 283, -47, 359],
    [-54, 330, -76, 454, 67, 299, 52, 388],
    [-36, 357, -65, 467, 36, 357, 65, 467],
  ]
  const layout = layouts[id]
  return sides.map((s, i) => {
    const [x, y, a, b] = layout.slice(i * 4)
    const hip = fit.hips - 24 * fit.thigh
    return {
      hip: [s * hip, seat ? 253 : 247],
      knee: [x, legLevel(y, seat, fit)],
      ankle: [a, legLevel(b, seat, fit)],
    }
  })
}
function posture(p: Parts, contact?: string, traits?: Recipe['portrait']) {
  const fit = figure(p.build, traits),
    seated = [5, 6, 7].includes(p.legs),
    feet = legs(p.legs, seated, fit)
  const dx = [0, 8, -4, -20, 19, 3][p.torso],
    dy = [0, 1, 10, 3, -3, 0][p.torso]
  const width = fit.shoulder * [1, 0.91, 1, 0.95, 0.97, 0.79][p.torso]
  const slope = [0, 6, 1, -8, 8, 9][p.torso]
  const head: V = [dx + [0, 2, -3, -4, 5, 5][p.torso], 68 + dy - fit.neck]
  const turn = [0, 10, 4, -4, -7, -11, -6][p.head] + [0, 0, -3, -5, 6, -4][p.torso]
  const arms: Limb[] = sides.map((s, i) => {
    const shoulder: V = [dx + s * 44 * width, 127 + dy + s * slope]
    const [kx, ky] = feet[i].knee
    const hand = i === 0 ? p.left : p.right
    const controls: number[][] = [
      [s * 55, 196, s * 62, 263],
      [s * 91, 137 + dy, head[0] + s * 43, head[1] + 20],
      [s * 67, 182, dx * 0.18 + s * (fit.hips - 6), 226],
      [s * 78, 179, dx * 0.37 + s * (fit.waist + 11), 198 + dy * 0.4],
      [s * 87, 140, s * 92, 73],
      [s * 51, 196 + s * 7, dx * 0.61 - s * 31, 182 - s * 6],
      [s * 60, 199, s * 29, 179],
      [s * 55, 199, s * 13, 201],
      [s * 58, 188, s * 13, 223],
      [s * 63, 64, s * 50, -4],
      [s * 106, 122 + dy, s * 169, 116 + dy],
      [s * 57, 208, kx, Math.min(ky - 13, 286)],
      [s * 55, 171, head[0] + s * 30, head[1] + 34],
      [s * 51, 187, -s * 29 + dx, 142],
      [s * 53, 180, s * 18, 179],
    ]
    // In a crossed seat, the far-side knee sits below the hand on
    // screen left. Preserve any manually selected arm gesture.
    if (p.legs === 7 && s === -1 && hand === 11) {
      const [x, y] = feet[1].knee
      controls[11] = [-56, 203, x - 5, y - 17]
    }
    if (p.legs === 7 && s === 1 && hand === 0) controls[0] = [58, 196, 62, 258]
    if (hand === 6) {
      const grips: Record<number, number[]> = {
        1: [s * 60, 198, s * 29, 179],
        2: [s * 65, 193, s * 49, 161],
        3: [s * 59, 195, 6 + s * 9, 196 + s * 5],
        4: [s * 55, 216, s * 11, 213],
        5: [s * 56, 195, s * 33, 193],
        6: [s * 63, 190, s * 22, 159],
        7: [s * 54, 196, s * 61, 257],
        8: [s * 59, 186, s * 26, 157],
        9: [s * 63, 197, s * 33, 177],
        10: [s * 62, 197, s * 32, 181],
        11: [s * 54, 196, s * 61, 257],
        12: [s * 67, 182, s * 51, 174],
        13: [s * 61, 193, s * 16, 198],
        14: [s * 61, 185, s * 80, 245],
        15: [s * 63, 197, s * 65, 206],
        16: [s * 61, 193, s * 19, 187],
      }
      if (grips[p.prop]) controls[6] = grips[p.prop]
    }
    if (hand === 7 && p.prop === 4) controls[7] = [s * 52, 213, s * 16, 221]
    if (hand === 7 && p.prop === 5) controls[7] = [s * 53, 209, s * 25, 210]
    if (hand === 7 && p.prop === 8) controls[7] = [s * 58, 190, s * 8, 174]
    if (hand === 7 && p.prop === 10) controls[7] = [s * 61, 206, s * 26, 208]
    if (hand === 7 && p.prop === 12) controls[7] = [s * 67, 196, s * 44, 194]
    if (hand === 7 && p.prop === 16) controls[7] = [s * 55, 191, s * 23, 185]
    // Keep contact targets in the same geometry as the exported wrists.
    switch (contact) {
      case 'frame':
        controls[hand] = [s * 75, 136, head[0] + s * 29, head[1] + 18]
        break
      case 'clap':
        controls[hand] = [s * 87, 122, head[0] + s * 44, head[1] + 12]
        break
      case 'call':
        controls[hand] = [s * 59, 143, head[0] + s * 19, head[1] + 21]
        break
      case 'vase':
        controls[hand] = i ? [69, 197, 26, 171] : [-61, 203, -8, 215]
        break
      case 'curtain':
        controls[hand] = i ? [105, 175, 95, 193] : [-30, 191, 36, 206]
        break
      case 'strings':
        controls[hand] = i ? [47, 186, -20, 151] : [-68, 191, -20, 196]
        break
      case 'volley':
      case 'wipe':
        if (i) controls[hand] = [62, 185, 21, 196]
        else if (contact === 'wipe') controls[hand] = [-92, 92, head[0] - 29, head[1]]
        break
    }
    const [ex, ey, wx, wy] = controls[hand]
    return { shoulder, elbow: [ex + dx * 0.48, ey], wrist: [wx, wy], hand }
  })
  // If only one forearm is crossed, the opposite upper arm may already be
  // raised. Reach its current location without changing that other gesture.
  for (const [i, arm] of arms.entries()) {
    const other = arms[1 - i]
    if (arm.hand !== 5 || other.hand === 5 || other.elbow[1] >= 170) continue
    const sign = i ? 1 : -1
    const target = from(other.shoulder, other.elbow, 0.28)
    arm.wrist = [target[0] + sign * 16, target[1] + 8]
    arm.elbow = [arm.elbow[0] - sign * 13, arm.elbow[1] - 10]
  }
  return { dx, dy, width, slope, head, turn, arms, feet, seated, fit }
}
export const outfitColors = ['#f04423', '#92aa91', '#bc926a', '#fffefa', '#729ab8', '#9f2338']
/** The prop picker and the live sketch share the same flower asset. */
function bouquet() {
  const foliage = `M-7 24L10 -49M1 26L-4 -46M6 23L-11 -45`
  let item =
    line(foliage, '#34523c', 3.66) +
    line(foliage, '#709448', 1.09) +
    path('M-42 -60L8 -77L37 -36L7 13L-11 10Z', '#c78d55')
  for (const [x, y, a, k] of [
    [-18, -43, -39, 1.34],
    [18, -47, 37, 1.18],
    [-18, -48, -81, 0.73],
    [12, -49, 56, 0.95],
    [-1, -65, -14, 0.79],
  ]) {
    item += g(
      `translate(${x} ${y}) rotate(${a}) scale(${k})`,
      path('M0 0Q-14 -16 1 -33Q14 -19 0 0Z', '#32533c') +
        path('M0 0Q-12 -20 1 -33L1 -8Z', '#678b4d') +
        line('M0 -2L1 -29M0 -7L8 -17M0 -14L-5 -22', '#d4dba1', 0.6, 0.7),
    )
  }
  const colors = ['#f89e74', '#ffefdc', '#ffc498', '#fff5d8']
  for (const [x, y, size, i] of [
    [-16, -74, 0.95, 0],
    [8, -76, 1, 1],
    [24, -56, 1, 3],
    [-30, -55, 0.89, 2],
    [0, -54, 1.18, 0],
    [15, -39, 0.86, 2],
    [-16, -38, 1.12, 1],
  ]) {
    const flower =
      'M-2 -12C2 -18 9 -15 10 -9C17 -8 17 1 13 3C17 9 8 16 3 12C0 17 -8 16 -10 10C-17 9 -16 1 -13 -2C-18 -8 -8 -17 -2 -12Z'
    item += g(
      `translate(${x} ${y}) rotate(${x * 3}) scale(${size})`,
      path(flower, colors[i], '#ce714f', 0.52) +
        line(
          'M-1 -11Q-7 -7 0 0M10 -9Q3 -11 1 -1M12 2Q9 -4 2 -1M3 12Q9 5 2 2M-10 10Q0 12 1 2M-13 -2Q-12 6 -1 1',
          '#bc614a',
          0.9,
          0.62,
        ) +
        path('M-5 -2Q-5 -9 2 -7Q8 -8 7 -1Q9 5 2 6Q-4 9 -6 4Q-11 -1 -5 -2Z', colors[i], '#e38a62', 0.74) +
        ellipse(0, 0, 3.61, 3.45, '#be542e') +
        ellipse(-0.37, -0.4, 2.75, 2.64, '#f9b637') +
        ellipse(0.8, -1.3, 1, 0.93, '#ffe3ad') +
        line('M-11 1Q-12 -6 -6 -8M2 10Q5 11 7 7M5 -4Q3 -6 0 -5', '#fff9ea', 1.08, 0.85),
    )
  }
  return (
    item +
    path('M-46 -39L18 -15L7 13L-12 12ZM35 -37L-17 -11L-11 11L15 14Z', '#e7b881', '#a16a43', 0.81) +
    path('M-45 -38L-12 12L-2 6L-19 -27ZM34 -35L9 -7L15 12Z', '#f3d4ac') +
    line('M-26 -17L-13 -5M-34 -32L-7 -19M31 -32L-16 -9', '#fff3d5', 1.03, 0.86) +
    line('M-13 4L16 -1M-12 -2L10 5', '#a64634', 3) +
    path('M6 1Q28 -15 19 2Q15 5 8 3L18 24L9 18L3 6Q-16 12 -9 2Q-8 -3 6 1Z', '#c04f3c', '#873429', 0.8) +
    line('M8 1Q18 -6 17 -1M1 2L-7 5', '#ffd7ad', 0.87)
  )
}
function props(prop: number, arms: Limb[], id: string, contact?: string) {
  const index = arms.findIndex((a) => [6, 14].includes(a.hand))
  const ix = index < 0 ? arms.findIndex((a) => a.hand === 7) : index
  const held = ix >= 0 ? arms[ix].wrist : [0, 187],
    side = ix === 0 ? -1 : 1
  const X = held[0],
    Y = held[1]
  switch (prop) {
    case 1:
      return g(
        `translate(${index < 0 ? X : X - (arms[ix].hand === 14 ? 0 : side * 29)} ${Y + (index < 0 ? -21 : 0)}) scale(${side} 1)`,
        line('M17 -8Q35 -17 31 2Q30 12 18 10', '#cabdb3', 6) +
          line('M17 -8Q35 -17 31 2Q30 12 18 10', '#fff8e9', 4.2) +
          path('M-20-13L-18 12Q-17 20 0 20T18 12L20 -13Z', `url(#${id}white)`, '#bca998', 1) +
          path('M-18 -11Q-17 21 -6 17Q-13 12 -12 -10Z', '#e8d7ca') +
          line('M-15 14Q-1 20 14 14', '#d4c4ac', 0.98) +
          ellipse(0, -13, 20.5, 5, '#fffef7') +
          ellipse(0, -12.5, 18, 3.6, '#895737') +
          line('M-13 -12Q-2 -17 11-12Q-3 -8 -5-12M-4 -13Q-2 -11 7 -12', '#ecd1ad', 0.81) +
          line('M8 -6Q10 0 8 12', '#fff', 2.44, 0.86),
      )
    case 2:
      return g(
        `translate(${X} 0) scale(${side} 1)`,
        path(
          'M-133 33Q-113-55 0-53Q109-54 134 33Q101 23 68 33Q35 23 0 33Q-28 23-63 33Q-100 23-133 33Z',
          '#dceffd',
          '#f1f9ff',
          1.7,
          0.69,
        ) +
          line(
            'M-133 33Q-86 -40 0-53Q-42 -45 -63 33M0 33V-61M0-53Q54-33 68 33M0-53Q76-36 134 33',
            '#eaf9fd',
            1.5,
            0.86,
          ) +
          line(`M0 -59V${Y + 7}`, '#5a666c', 3) +
          line(`M0 ${Y - 7}v33q-2 16-15 8`, '#543527', 6),
      )
    case 3:
      return g(
        `translate(${X} ${Y}) rotate(${side * (contact ? 36 : 47)})`,
        line('M-27 -66L0-28L29-66M0-28V28', '#25364a', 5.5) +
          line('M0-19V23', '#f8f5ef', 8) +
          line('M0-16V21', '#39444b', 1) +
          `<ellipse cx="0" cy="-93" rx="36" ry="48" fill="url(#${id}mesh)" stroke="#1c2839" stroke-width="6"/><ellipse cx="0" cy="-93" rx="33" ry="45" fill="none" stroke="#d3fd57" stroke-width="1.4"/>`,
      )
    case 4:
      if (contact === 'vase')
        return g(
          `translate(${X - 11} ${Y})`,
          path('M-99 57L-77 46H79L97 57V64H-99Z', '#b88559') +
            path('M-99 57L-77 46H79L97 57Z', '#e1b88f') +
            path('M-90 64V300H-78V64M78 64V300H90V64', '#a67552') +
            ellipse(2, 55, 20, 3, '#946546', 0.58) +
            path('M-9 24Q-8 30 -13 34Q-20 44 -12 54Q0 57 12 54Q20 44 13 34Q8 30 9 24Z', '#88b6be') +
            ellipse(0, 24, 10, 3, '#e0f0ee') +
            ellipse(0, 24, 8, 2.1, '#406e72') +
            line('M9 36Q13 42 10 49', '#e0f0ee', 2.3, 0.72) +
            g('scale(.63)', bouquet()),
        )
      return g(`translate(${X - side * 8} ${Y}) rotate(${side * 9})`, bouquet())
    case 5:
      return g(
        `translate(${index < 0 ? 0 : X} ${Y - 4}) rotate(-4)`,
        path('M-39-43Q-9-41 0-34Q8-41 39-43V5Q14 4 0 10Q-20 5-39 5Z', '#204a7f', '#143255', 2) +
          line('M-37-45Q-9-43 0-36Q8-43 39-45', '#fff7d6', 3) +
          line('M0-35V7', '#91b3cf', 2) +
          line(
            'M-35 -38Q-18 -37 -5 -33V2Q-26 -2 -35 1ZM5 -33Q24 -39 35 -38V1Q21 -3 5 2Z',
            '#d9b96a',
            0.88,
            0.84,
          ) +
          line('M-32 -47Q-20 -48 -1 -38M2 -38Q15 -47 32 -47', '#fffce5', 1.69) +
          line('M10 -21L30 -23M12 -18L25 -20', '#e4c876', 1.02) +
          path('M27 -45L32 -46V-27L29 -29L27 -26Z', '#c14842'),
      )
    case 6:
      return g(
        `translate(${X - side * 5} ${Y - 12}) rotate(${side * 10})`,
        `<rect x="-11" y="-23" width="22" height="44" rx="4" fill="#282f3b" stroke="#747785" stroke-width="1.5"/>` +
          ellipse(-5, -16, 3, 3, '#12141c') +
          ellipse(2, -16, 2, 2, '#12141c') +
          ellipse(-5, -9.5, 2.7, 2.8, '#111622') +
          ellipse(2, -10, 1.55, 1.46, '#ebede1') +
          ellipse(-4.4, -17, 1, 0.74, '#879bba') +
          ellipse(-4.4, -10.5, 0.99, 0.69, '#99acc1') +
          line('M8 -17V14Q8 18 3 18', '#7c8894', 0.86),
      )
    case 7:
      return g(
        `translate(${X} ${Y})`,
        line('M-20 23Q-19-4 0-2T20 23', '#68381a', 4) +
          path('M-29 22H29L34 68H-34Z', '#b96330', '#76381d', 2) +
          path('M-28 23L-1 48L29 23Z', '#d99152') +
          ellipse(0, 46, 4, 4, '#f8dc88') +
          line('M-26 24L-30 65H30L26 24M-25 26L0 50L24 26', '#ffd39a', 0.9, 0.76) +
          path('M-29 24L-23 28L-21 68H-33Z', '#813a21', 'none', 0, 0.64) +
          ellipse(0.76, 45.5, 1.75, 1.46, '#fff7ca'),
      )
    case 8:
      return g(
        'translate(0 156)',
        line('M29 -7 C49 4 53 56 35 60 Q24 63 23 9', '#975f3f', 2) +
          '<rect x="-30" y="-16" width="60" height="33" rx="4" fill="#33343c" stroke="#c6c7c8" stroke-width="3"/>' +
          path('M-30 -15 H30 V-7 H-30Z M-11 -14 L-8 -21H8L12 -14Z', '#d7dbda') +
          ellipse(1, 2, 15, 15, '#a7abad') +
          ellipse(1, 2, 12, 12, '#292b33') +
          ellipse(1, 2, 8, 8, '#10252f') +
          ellipse(-2, -2, 3, 2, '#86b5ce') +
          ellipse(4, 4, 1.78, 1.65, '#5c7778') +
          path('M-26 -13H-16V-8H-26Z', '#1d2130') +
          line('M-27 14L-13 14M14 14L26 14M18 -18L25 -18', '#969a97', 1.09) +
          ellipse(10, -11, 1.25, 1.29, '#b9462a'),
      )
    case 9:
      return g(
        `translate(${X} ${Y})`,
        path(
          'M-7 -36 H7V-29L13 -22V24 Q12 28 7 28H-7Q-13 28-13 24V-22L-7 -29Z',
          '#c4e9fb',
          '#5a8fad',
          1.4,
          0.92,
        ) +
          path('M-11 -5H11V23Q11 26 7 26H-7Q-11 26-11 22Z', '#6ab0d9') +
          line('M-8-20 V13', '#fff', 2, 0.7) +
          line('M-7-37H7', '#467594', 7),
      )
    case 10:
      return g(
        'translate(0 181)',
        ellipse(0, 0, 36, 36, '#d76b29') +
          line('M-36 0 H36 M0-36V36 M-26-24Q-4 0-26 24 M26 -24Q4 0 26 24', '#663b2a', 2.3) +
          path('M-35 3Q-5 39 32 12C16 45 -26 48 -35 3', '#842f11', 'none', 0, 0.46) +
          ellipse(-11, -20, 12, 5, '#ffbf7f', 0.55) +
          line('M-22 -20L-16 -23M-8 -26L-.5 -26', '#ffc680', 1.08),
      )
    case 11:
      return g(
        `translate(${X} ${Y})`,
        line('M-18 27 L0 0 L18 27M-12 27 L0 0 L23 27', '#695340', 2.2) +
          path('M-29 26 H32 V95 H-29Z', '#f1dcbc', '#ad8c62', 1.5) +
          path('M20 26H32V95H20Z', '#cea76e') +
          line('M25 28V80L20 94M25 80L32 95', '#ae8554', 1),
      )
    case 12:
      return g(
        'translate(0 170)',
        path('M-53-18L-19-12L18-22L54-17V24L18 20L-19 29L-53 23Z', '#fff4d9', '#d4b590', 1.2) +
          path('M-19-12L18-22V20L-19 29Z', '#e4d9b7') +
          line('M-51 9L-12 3L-8-9L16-1L37-2L52-10', '#7dac89', 3) +
          line('M-38-14L-25 6L9 11L19 7L38 19', '#c47f5c', 1.7) +
          line('M-19 -11V28M18 -21V19', '#a08571', 0.89, 0.53) +
          line(
            'M-48 -14L-47 20M-42 -13V21M0 -14V20M9 -15V17M26 -17V15M35 -14V15M-48 0L47 6',
            '#b09679',
            0.77,
            0.48,
          ) +
          ellipse(-9, 2, 3.12, 3.27, '#de5034') +
          ellipse(-9, 2, 1.35, 1.32, '#ffffde'),
      )
    case 13:
      return g(
        `translate(${X} ${Y}) rotate(${side * 9})`,
        path('M0 0L-64 -33Q0 -106 64 -33Z', '#a2d5c1', '#4d8471', 1) +
          Array.from({ length: 13 }, (_, i) =>
            g(`rotate(${(i - 6) * 10})`, line('M0 0V-65', '#927048', 1, 0.75)),
          ).join('') +
          ellipse(0, 0, 3, 3, '#dec88a'),
      )
    case 14:
      return g(
        `translate(${X} ${Y})`,
        line('M-15 100V0H15V100', '#586579', 4) +
          line('M-17 0H17 M-22 221V240 M22 221V240', '#282e31', 9) +
          '<rect x="-38" y="102" width="76" height="128" rx="11" fill="#305e55" stroke="#132f2a" stroke-width="3"/>' +
          [-23, -12, 0, 12, 23].map((x) => line(`M${x} 115V217`, '#638a7e', 4)).join(''),
      )
    case 15:
      return g(
        `translate(${X} ${Y})`,
        line('M-13 34L0 0 L13 34M0 108V134', '#9d4130', 2.5) +
          ellipse(0, 72, 32, 42, '#d83f2d') +
          ellipse(0, 72, 20, 41, '#fc6a30') +
          ellipse(0, 72, 8, 40, '#ffb645') +
          line('M-12 32H12 M-12 112H12M0 126V141', '#b67828', 6),
      )
    case 16:
      return g(
        `translate(${X} ${Y - 15})`,
        line('M0 0Q-2-13 0-18', '#6e4c33', 2.8) +
          path('M0-14Q12-25 16-20Q12-12 0-14', '#72904a') +
          ellipse(-4, 0, 10, 13, '#be302c') +
          ellipse(4, 0, 10, 13, '#de4431') +
          ellipse(6, -5, 3, 2, '#ffc0a5'),
      )
    default:
      return ''
  }
}
// Shared by the item selector and portrait so thumbnails and silhouettes agree.
export function propIcon(id: number) {
  // The prop is positioned relative to a real wrist below. The icon's
  // square includes the grip, overhanging corners and a 10% margin.
  const bounds = [
    '',
    '-38 148 64 64',
    '-211 -94 324 324',
    '-149 48 209 209',
    '-93 96 166 166',
    '-84 121 99 99',
    '-46 117 58 58',
    '-103 247 85 85',
    '-41 126 99 99',
    '-72 133 79 79',
    '-44 137 89 89',
    '-117 247 115 115',
    '-64 109 130 130',
    '-105 82 167 167',
    '-225 220 291 291',
    '-150 191 171 171',
    '-43 145 42 42',
  ]
  const holder = id === 10 || id === 16 ? 7 : 6
  const pt = posture({
    left: holder,
    right: 0,
    prop: id,
    head: 0,
    legs: 0,
    build: 0,
    torso: 0,
  } as Parts).arms
  const key = 'prop' + uid++
  return `<svg aria-hidden="true" viewBox="${bounds[id]}" class="object-art"><defs>${grad(key + 'white', '#fff8ed')}<pattern id="${key}mesh" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 0H8V8" stroke="#738290" fill="none" stroke-width="1"/></pattern></defs>${props(id, pt, key)}</svg>`
}
function clothes(
  p: Parts,
  body: ReturnType<typeof posture>,
  cloth: string,
  accent: string,
  stroke: string,
  white: string,
  skin: string,
  shape: string,
  rear: boolean,
  weave: ReturnType<typeof textile>,
  custom?: Custom,
) {
  const { dx, dy, width, seated, fit } = body
  const { transform, base, darts } = bodiceOutline(body, rear)
  const sideInserts = darts.map(({ panel }) => weave.overlay(panel, 'side')).join('')
  const collar = g(transform, path(base, cloth, stroke, 0.8) + weave.overlay(base, 'upper'))
  const [wx, wy] = [dx * 0.37, 204 + dy * 0.4]
  const w = fit.waist,
    hip = fit.hips
  let detail = ''
  const neck = path('M-15-31Q-11-5-23 2Q-15 22 0 24Q16 23 23 2Q12-2 15-31Z', skin)
  if ([0, 4].includes(p.outfit) || (custom && shape === 'pants')) {
    detail = path('M-25 1Q-20 19 0 20Q20 19 25 1L30 94Q3 101-30 94Z', white) + neck
    for (const s of sides) {
      const panel = `M17 -2L${42 * width} ${12 + body.slope * s}Q39 46 31 80L37 97Q26 102 12 100L20 42Z`
      detail += g(
        `scale(${s} 1)`,
        path(panel, cloth) +
          weave.overlay(panel, 'upper') +
          line('M15 96L21 44L17 1', stroke, 2, 0.68) +
          line('M19 91L24 47L21 8', accent, 1, 0.65) +
          line('M28 91L36 89M25 84L33 81', stroke, 1, 0.35),
      )
    }
    for (let n = 0; n < 4; n++)
      detail += ellipse(22 - n * 0.65, 45 + n * 16, 2.6, 2.6, p.outfit === 4 ? '#dcd6be' : '#783617')
    if (p.outfit === 4) detail += line('M-36 44L-28 47L-17 43M24 40L36 39', '#fffbec', 1.2)
  } else if (p.outfit === 5 && (!custom || custom.neck === 'stand')) {
    detail =
      path('M-16-9Q0-2 16-9L17 4Q5 11-17 6Z', cloth, '#ecc46f', 0.95) +
      line('M16 1Q12 10 0 14T-29 49M-5 44Q12 34 16 13M8 33L26 31', '#f5d78b', 1.16)
    for (let j = 0; j < 4; j++)
      detail += g(
        `translate(${4 + j * 3} ${37 - j * 5}) rotate(${-25 + j * 21})`,
        path('M0 0Q4-11 12-5Q9 0 0 0M0-1Q0-12-7-12Q-10-5 0-1', '#e9b859'),
      )
    for (let i = 0; i < 3; i++) detail += line(`M${-i * 8 - 2} ${19 + i * 8}l-7 -6`, '#fbd77e', 2.3)
  } else if (custom && (shape === 'dress' || shape === 'short')) {
    const top =
      custom.neck === 'crew'
        ? 'M-21 1Q-2-4 21 1Q18 23 0 22Q-18 23-21 1Z'
        : custom.neck === 'wide'
          ? 'M-35 12L-14-3H14L35 12Q0 24-35 12Z'
          : custom.neck === 'halter'
            ? 'M-13 1L13 1L0 34Z'
            : 'M-26 4Q0-6 26 4L0 51Z'
    detail = neck + path(top, skin) + line(top, accent, 1.1)
    if (custom.neck === 'wrap')
      detail += line('M-34 7L1 52L-27 71M32 3L0 52L-32 17M32 17L3 54L-23 66', stroke, 1.2, 0.5)
    if (custom.sleeve === 'bare') detail += path('M-41 16L-20-2L-24 18ZM41 16L20-2L24 18Z', skin)
    detail += line('M-28 80L2 69L30 60M-29 87L28 72M-26 88L22 82', stroke, 1.2, 0.42)
  } else {
    const coat = shape === 'coat',
      trim = p.outfit === 3 ? '#203553' : stroke
    detail = neck + path('M-19 0L0 32L19 0Q1 9-19 0', skin)
    for (const s of sides)
      detail += g(
        `scale(${s} 1)`,
        path(
          coat ? 'M17-1L35 11L24 17L35 25L-7 69L7 30Z' : 'M15-4L27 7L21 25L4 15Z',
          accent,
          trim,
          1.3,
        ) + line('M4 15L0 33', trim, 1.3),
      )
    if (!coat) detail += line('M0 32L-3 99', stroke, 1.2, 0.7)
    for (let j = 0; j < (p.outfit === 3 ? 2 : 4); j++)
      detail += ellipse(
        coat ? -16 : -1,
        35 + j * 16,
        coat ? 3 : 1.7,
        coat ? 3 : 1.7,
        coat ? '#5f3c2a' : '#fffffa',
      )
    if (coat)
      detail +=
        path('M-33 81H33L34 92L-35 94Z', cloth, stroke, 1) +
        path('M12 86L34 91L33 112L22 95L9 120L10 89', '#b68557', stroke, 0.7)
  }
  const d = `translate(${dx} ${113 + dy}) skewX(${-dx * 0.38}) scale(${Math.min(width, 1.03)} 1)`
  let lower = '',
    below = ''
  if (shape === 'pants') {
    const panel = `M${wx - w} ${wy}Q${wx} ${wy + 5} ${wx + w} ${wy}C${wx + w} ${wy + 12} ${hip} 222 ${hip} 249L${hip - 8} 266L0 258L${8 - hip} 266L${-hip} 249C${-hip} 222 ${wx - w} ${wy + 12} ${wx - w} ${wy}Z`,
      finish = white === cloth ? cloth : accent
    lower =
      path(panel, finish) +
      weave.overlay(panel, 'bottom') +
      line(`M${wx - w} ${wy + 8}Q${wx} ${wy + 14} ${wx + w} ${wy + 8}`, '#673c29', 6) +
      (rear
        ? line('M-34 229H-11L-12 246L-22 251L-33 246ZM34 229H11L12 246L22 251L33 246Z', stroke, 1.1, 0.6)
        : g(`translate(${wx} ${wy + 11})`, path('M-7 -4H7V4H-7Z', 'none', '#efc576', 1.8)) +
          line('M0 221L0 245M-18 222Q-21 234-38 237M18 222Q21 234 38 237', stroke, 1.1, 0.64))
  } else {
    const length = legLevel(
      seated
        ? shape === 'short'
          ? 286
          : 312
        : shape === 'short'
          ? 290
          : shape === 'coat'
            ? 364
            : p.outfit === 1
              ? 394
              : 413,
      seated,
      fit,
    )
    const minimum =
      ((seated ? 55 : shape === 'short' ? 65 : shape === 'coat' ? 70 : shape === 'dress' ? 53 : 67) *
        hip) /
      44
    const shift = seated && p.legs === 6 ? 33 : 0
    const hem = hemLine(body, shift, length, minimum)
    const x = hem.radius
    below = hem.below
    const skirt = `M${wx - w} ${wy}C${wx - w} ${wy + 12} ${-hip} 225 ${-hip} 249Q${-hip} ${(249 + length) / 2} ${hem.at(-1)}Q${shift} ${length + 12} ${hem.at(1)}Q${hip} ${(249 + length) / 2} ${hip} 249C${hip} 225 ${wx + w} ${wy + 12} ${wx + w} ${wy}Z`,
      trim = `${hem.edge}l-5 -16Q${shift} ${length - 4} ${shift - x + 5} ${length - 16}Z`
    lower =
      path(skirt, accent, stroke, 0.8) + weave.overlay(skirt, 'bottom') + weave.overlay(trim, 'hem')
    if (!custom && [1, 3].includes(p.outfit)) {
      for (let k = -4; k <= 4; k++)
        lower += line(
          `M${wx + (k * w) / 5} ${wy + 15}L${shift + (k * x) / 5} ${length + 1}`,
          '#9e948d',
          1.7,
          0.42,
        )
      lower += line(`M${wx - w + 2} ${wy + 7}Q${wx} ${wy + 11} ${wx + w - 2} ${wy + 7}`, accent, 10)
    } else if (shape === 'dress')
      lower += line(
        `M-30 220Q20 229 32 217 M31 248Q${41 + shift} 288 ${shift + 41} ${length - 5}`,
        stroke,
        1.6,
        0.47,
      )
    else lower += line(`M-4 221L-7 ${length}`, stroke, 1.5, 0.5)
  }
  if (rear) detail = line('M-14 -1Q0 8 14 -1M0 5V87', stroke, 1.1, 0.6)
  return { torso: collar + lower + g(d, detail) + (sideInserts ? g(transform, sideInserts) : ''), below }
}

function compactLimb(a: V, b: V, c: V, widths: [number, number, number], color: string, leg = false) {
  const { outline } = contour(a, b, c, widths, leg ? [3.5, 6.7] : [1.9, 2.3], true)
  return g(`${pos(a)} rotate(${angle(a, b)})`, path(outline, color))
}
function footTransform(pose: number, i: number, ankle: V) {
  const side = (i ? 1 : -1) * ([1, 6, 7].includes(pose) ? -1 : 1)
  const tilt = i ? (pose === 7 ? -26 : pose === 4 ? 58 : pose === 2 ? 30 : 0) : 0
  return `${pos(ankle)} rotate(${tilt}) scale(${side} 1)`
}
function compactFoot(pose: number, i: number, ankle: V, cloth: string) {
  return g(footTransform(pose, i, ankle), path('M-9 -3H7L28 11Q32 17 26 17H-10Z', cloth))
}

/** Same stance, fitted dress and scale for every build. The bodice and legs
 * share their measurements with the large preview to make comparison useful. */
export function buildThumbnail(index: number, traits?: Recipe['portrait']) {
  const fit = figure(index, traits),
    { arm, thigh, calf, shoulder, waist: w, hips: h } = fit
  const { base, transform } = bodiceOutline({ fit, dx: 0, dy: 0, width: shoulder, slope: 0 })
  const skin = '#dba080',
    cloth = '#354457',
    accent = '#f6784e'
  const feet = legs(0, false, fit)
  const hem = legLevel(300, false, fit)
  let body = ellipse(0, legLevel(488, false, fit), 80, 8, '#233245', 0.1)
  for (const [i, side] of sides.entries()) {
    const { hip, knee, ankle } = feet[i]
    const socket: V = [side * 44 * shoulder, 127],
      elbow: V = [side * 65, 194],
      wrist: V = [side * 71, 260]
    body +=
      compactLimb(hip, knee, ankle, [22 * thigh, 11.7 * calf, 7.7 * calf], skin, true) +
      compactFoot(0, i, ankle, cloth) +
      compactLimb(socket, elbow, wrist, [11.8 * arm, 8 * arm, 5 * arm], skin) +
      g(`${pos(wrist)} scale(${side} 1)`, path('M-5 -1Q-7 7 -4 10L-2 25Q1 28 4 22Q8 16 5 -1Z', skin))
  }
  body +=
    line('M0 69V121', skin, 24) +
    g(transform, path(base, cloth)) +
    path(
      `M${-w} 204C${-w} 220 ${-h} 225 ${-h} 247L${-h + 2} ${hem}Q0 ${hem + 8} ${h - 2} ${hem}L${h} 247C${h} 225 ${w} 220 ${w} 204Z`,
      cloth,
    ) +
    line(`M${-w} 206Q0 210 ${w} 206`, accent, 8) +
    g(
      `translate(0 ${64 - fit.neck})`,
      ellipse(-4, -35, 18, 16, cloth) +
        ellipse(0, -6, 30, 36, cloth) +
        path('M-24-7Q-3-9 6-23Q11-9 25-4C24 17 9 33 0 33C-12 33-24 16-24-7Z', skin),
    )
  return `<svg class="build-art" viewBox="0 0 64 128" aria-hidden="true">${g('translate(32 1) scale(.24)', body)}</svg>`
}

/** A compact version for pose swatches. Uses the same elbow, wrist, knee
 * and ankle geometry as the larger preview. */
export function thumbnail(p: Parts) {
  const pose = posture(p)
  const { arms, feet, head, dx, dy, turn, seated, fit } = pose
  const { arm, thigh, calf, waist: w, hips: h } = fit
  const main = '#384452',
    back = '#808b97',
    spot = '#fc6137'
  const { transform, base } = bodiceOutline(pose)
  const x = dx * 0.37,
    y = 204 + dy * 0.4
  const body =
    line(`M${head}L${dx} ${126 + dy}`, main, 24) +
    g(transform, path(base, main)) +
    path(`M${x - w} ${y}Q${-h} 225 ${-h} 253H${h}Q${h} 225 ${x + w} ${y}Z`, main)
  const legs = feet
    .map(({ hip, knee, ankle }, i) => {
      const tone = i ? main : back
      return (
        compactLimb(hip, knee, ankle, [24 * thigh, 13 * calf, 9 * calf], tone, true) +
        compactFoot(p.legs, i, ankle, tone)
      )
    })
    .join('')
  const faceX = [0, 0, 9, 0, 0, 6, -9][p.head]
  const faceY = [0, 0, 0, 5, -5, 0, 0][p.head]
  const face = g(
    `${pos(head)} rotate(${turn})`,
    ellipse(-7, -34, 20, 16, main) +
      path('M-31 -9C-35 -52 34 -57 33 -9Q34 33 4 37Q-32 32 -31 -9Z', main) +
      g(
        `translate(${faceX} ${faceY})`,
        path('M-23 -4Q-6 -5 4 -24L22 -5Q21 25 0 31Q-22 23 -23 -4Z', '#f5d7be'),
      ),
  )
  const hands = arms
    .map(({ shoulder, elbow, wrist, hand }, i) => {
      const tone = i ? back : main
      return (
        compactLimb(shoulder, elbow, wrist, [15 * arm, 11 * arm, 8 * arm], tone) +
        (hand === 8
          ? ''
          : g(
              `${pos(wrist)} rotate(${angle(elbow, wrist)})`,
              path('M-8 -5Q-13 4 -10 11L-4 22Q3 25 8 19Q13 6 8 -5Z', spot),
            ))
      )
    })
    .join('')
  const symbol = p.prop
    ? ellipse(arms.find((a) => a.hand === 6)?.wrist[0] || 0, 184, 22, 23, spot, 0.4)
    : ''
  const seat = seated ? line('M-68 398V270H66V398', '#b3b8b8', 11) : ''
  return `<svg class="figure-mini" viewBox="-194 -32 388 560" aria-hidden="true">${seat + legs + body + face + hands + symbol}</svg>`
}
/** A fixed occluder limits how far out we can frame a pose. Keep tighter
 * user crops and leave the original request available to the issue checker. */
export function effectiveFrame(recipe: Recipe): number {
  const { frame } = recipe.parts
  const pose = recipe.custom.pose
  return pose?.fixedShot && pose.shot !== undefined && cropRank[frame] > cropRank[pose.shot]
    ? pose.shot
    : frame
}

function geometry(recipe: Recipe, mini = false) {
  const p = recipe.parts
  const frame = effectiveFrame(recipe)
  const pose = recipe.custom.pose
  const body = posture(p, poseContact(recipe), recipe.portrait)
  const { arms, head, seated, fit } = body
  const [rw, rh] = ratios[recipe.ratio].split(':').map(Number)
  const aspect = rw / rh
  const headTop = 1 - portraitSpace(recipe) - fit.neck
  const top = frame === 3 ? headTop : p.prop === 2 ? -80 : arms.some((a) => a.hand === 9) ? -42 : headTop
  const level = (y: number) => legLevel(y, seated, fit)
  const floorLimit = Math.max(level(seated ? 448 : 516), p.prop === 14 ? 506 : 0)
  const limits = [281, floorLimit, level(seated ? 343 : 393), 153 - fit.neck, level(seated ? 290 : 321)]
  const end = limits[frame]
  const sideSpace =
    Math.max(
      ...arms.flatMap((a) => [
        Math.abs(a.elbow[0]) + 17,
        Math.abs(a.wrist[0]) + (a.hand === 10 ? 35 : 23),
      ]),
    ) * 2
  const propSpace =
    p.prop === 2 ? 392 : p.prop === 3 ? 275 : p.prop === 14 ? 270 : p.prop === 15 ? 228 : 0
  const cameraView = camera(p.angle)
  let w: number,
    ox = 0
  if (frame === 3) {
    // A vertical close-up can lose both shoulder landmarks on wider builds.
    // Keep a small margin at the sockets, centering the face within that range.
    const [left, right] = arms.map(({ shoulder }) => cameraView.apply(shoulder)[0])
    w = Math.max((end - top) * aspect, 90, right - left + 8)
    const faceX = cameraView.apply(head)[0]
    ox = Math.max(right + 4 - w / 2, Math.min(faceX, left - 4 + w / 2))
  } else {
    w = Math.max(
      (end - top) * aspect,
      mini ? 213 : Math.max(sideSpace, propSpace, frame === 1 ? 213 : 160),
    )
  }
  const vh = w / aspect
  const above = frame === 1 ? 0.55 : frame === 3 ? 0.45 : 0.15
  let oy = top - Math.max(0, vh - (end - top)) * above
  // A narrow canvas can grow taller to keep an outstretched wrist in view.
  // Put any excess above the subject instead of uncovering the hidden legs.
  if (pose?.fixedShot && pose.shot !== undefined && pose.shot !== 1)
    oy = Math.min(oy, limits[pose.shot] - vh)
  return { body, w, vh, ox, oy, cameraView }
}
// Use the SVG transform order for the control points as well as the drawing.
function camera(angle: number) {
  const scale = angle === 1 ? 0.956 : angle === 2 ? 1.018 : 1
  const tilt = angle === 1 ? -0.9 : angle === 2 ? 0.9 : 0
  const offset = angle === 1 ? 8 : angle === 2 ? -4 : 0
  const shear = Math.tan((tilt * Math.PI) / 180)
  return {
    transform: `translate(0 ${offset}) skewX(${tilt}) scale(1 ${scale})`,
    apply: ([x, y]: V): V => [x + shear * y * scale, y * scale + offset],
  }
}

/** COCO-18 sides are anatomical. Keep unclamped coordinates for crop warnings;
 * `v` indicates whether the point belongs in an exported pose or control map. */
export function studioJoints(recipe: Recipe) {
  const line = lineJoints(recipe)
  if (line) return line
  const {
    body: { head, turn, arms, feet },
    w,
    vh,
    ox,
    oy,
    cameraView,
  } = geometry(recipe)
  const { x, y, sx, sy, noseX, noseY, noseHeight } = faceGeometry(recipe)
  const rear = recipe.custom.pose?.view === 'back'
  const order = rear ? [1, 0] : [0, 1]
  const t = (turn * Math.PI) / 180
  const face = (u: number, v: number): V => [
    head[0] + u * sx * Math.cos(t) - v * sy * Math.sin(t),
    head[1] + u * sx * Math.sin(t) + v * sy * Math.cos(t),
  ]
  const points = [
    face(noseX, 12 * noseHeight + noseY),
    from(arms[0].shoulder, arms[1].shoulder, 0.5),
    ...order.flatMap((i) => [arms[i].shoulder, arms[i].elbow, arms[i].wrist]),
    ...order.flatMap((i) => [feet[i].hip, feet[i].knee, feet[i].ankle]),
    face(-11.5 + x, 3 + y),
    face(11.5 + x, 3 + y),
    face(-28, 3),
    face(28, 3),
  ]
  return points.map((point, index) => {
    const [px, py] = cameraView.apply(point)
    const x = (px - ox + w / 2) / w,
      y = (py - oy) / vh
    const hidden = rear && (index === 0 || index >= 14)
    return { x, y, v: !hidden && x >= 0 && x <= 1 && y >= 0 && y <= 1 ? 1 : 0 }
  })
}
/** The studio surface and local pose guide use the same projection. Only
 * the optional flat illustration uses the separate SVG construction above. */
export function framedJoints(recipe: Recipe) {
  const frame = effectiveFrame(recipe)
  const r = frame === recipe.parts.frame ? recipe : { ...recipe, parts: { ...recipe.parts, frame } }
  const rig = poseRig(r)
  const { w, h, project, half, axis } = fittedRig(r, rig)
  return projectBody(rig, w, h, project, half, axis)
}

// A standing pose viewed from overhead may show only the crown, while the
// same lens can show both eyes on a reclining figure. Test the projection.
export function eyesOutOfView(recipe: Recipe) {
  if (!recipe.rig && !linePoseId(recipe) && recipe.parts.angle !== 3 && !recipe.custom.pose?.fixedAngle)
    return false
  const joints = framedJoints(recipe)
  return !joints[14].v && !joints[15].v
}

export function drawing(recipe: Recipe, mini = false) {
  const id = 'art' + uid++,
    p = recipe.parts,
    { custom } = recipe
  const lineArt = lineDrawing(recipe, id)
  if (lineArt) return lineArt
  const { body, w, vh, ox, oy, cameraView } = geometry(recipe, mini)
  const { dx, dy, head, turn, arms, feet, seated, fit } = body
  const ref = (n: string) => `url(#${id}${n})`
  const color = custom.outfit?.swatch || outfitColors[p.outfit],
    dark = tint(color, -0.37),
    bright = tint(color, 0.23)
  const headArt = portrait(recipe, id)
  const setting = setPiece(recipe, id, seated, feet)
  const accessory = handbag(recipe, id, arms, feet, seated, fit.hips)
  const cloth = ref('fabric'),
    skin = ref('skin'),
    white = ref('white')
  const shape = custom.outfit?.shape || ['pants', 'skirt', 'coat', 'short', 'pants', 'dress'][p.outfit]
  const lowerColor = custom.outfit
    ? custom.outfit.lower || (shape === 'pants' ? '#788fab' : color)
    : ['#86accd', '#f9eeda', '#252d36', '#fcfcf9', '#5484ac', '#9f2338'][p.outfit]
  const knit = hosieryColor(p.hosiery)
  const defs =
    (knit ? grad(id + 'stocking', knit, p.hosiery === 3 ? 0.05 : 0.16, -0.26) : '') +
    (p.hosiery === 5
      ? `<pattern id="${id}dots" width="7" height="10" patternUnits="userSpaceOnUse">${ellipse(1, 1, 0.95, 0.95, '#30242c') + ellipse(4.5, 6, 0.95, 0.95, '#30242c')}</pattern>`
      : '') +
    grad(id + 'fabric', color, 0.19, -0.19) +
    headArt.defs +
    setting.defs +
    accessory.defs +
    grad(id + 'legs', lowerColor) +
    grad(id + 'white', '#fcf8ec', 0.14, -0.09) +
    `<pattern id="${id}mesh" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 0H6V6" fill="none" stroke="#fff" stroke-width="1.3"/></pattern>`
  const overpants = ['pants', 'coat'].includes(shape),
    shoeColor = p.outfit === 5 ? '#391d2c' : '#fffbed'
  const legcolor = overpants ? ref('legs') : knit ? ref('stocking') : skin
  const { arm: rate, thigh, calf } = fit
  const rear = custom.pose?.view === 'back'
  const weave = textile(p, custom.outfit, id, rear)
  const outfit = custom.outfit?.shape
    ? garment(custom.outfit, p, body, id, dark, rear, weave)
    : undefined
  const accent = shape === 'coat' || shape === 'dress' ? cloth : ref('legs')
  const { torso, below } =
    outfit ?? clothes(p, body, cloth, accent, dark, white, skin, shape, rear, weave, custom.outfit)
  const clip = below ? `<clipPath id="${id}hem"><path d="${below}"/></clipPath>` : ''
  let content = setting.layer + accessory.back
  if (outfit) content += outfit.back
  if (clip) content += `<g clip-path="${ref('hem')}">`
  for (const [i, { hip, knee, ankle }] of feet.entries()) {
    const k = i ? 1 : -1
    if (outfit?.trousers) content += outfit.ankle(knee, ankle)
    else
      content += legArt(
        feet[i],
        fit,
        legcolor,
        id,
        overpants,
        !!outfit?.split,
        knit ? p.hosiery : 0,
        k,
        weave,
      )
    if (outfit) content += outfit.leg(i)
    else if (overpants)
      content += line(
        `M${hip[0] + k * 16 * thigh} ${hip[1] + 8}L${knee[0] + k * 14 * calf} ${knee[1]}L${ankle[0] + k * 11 * calf} ${ankle[1]}`,
        '#e5dbca',
        0.95,
        0.75,
      )
    if (!overpants && [8, 9, 10].includes(p.hosiery)) content += ankleSock(feet[i], calf, p.hosiery, id)
    if (p.shoes === 8 && !overpants)
      content += g(
        `${pos(knee)} rotate(${angle(knee, ankle)})`,
        bootShaft(Math.hypot(ankle[0] - knee[0], ankle[1] - knee[1]), calf),
      )
    const instep = [2, 3, 4, 5, 6, 9, 11].includes(p.shoes)
      ? path(
          [4, 5].includes(p.shoes)
            ? 'M-8 -4H7Q9 3 19 10L20 13 10 10 -8 4Z'
            : 'M-8 -3H7Q9 4 20 8L24 12 13 14 -8 10Z',
          [8, 9, 10].includes(p.hosiery)
            ? p.hosiery === 9
              ? '#9697a2'
              : white
            : hosieryColor(p.hosiery) || skin,
        )
      : ''
    content += g(
      footTransform(p.legs, i, ankle),
      p.shoes
        ? instep + shoeAtAnkle(p.shoes)
        : path('M-10-3L9-3Q14 5 27 9Q33 15 27 19L-12 18Z', shoeColor, '#75655f', 1.1) +
            line('M-10 14L27 15M12 4L7 9M17 6L13 11', '#948779', 1.05),
    )
  }
  if (clip) content += '</g>'
  const { sx, sy } = faceGeometry(recipe)
  const translate = pos(head) + ` rotate(${turn}) scale(${sx} ${sy})`
  content += g(translate, headArt.back)
  if (!outfit)
    content +=
      path(
        `M${head[0] - 11.7} ${head[1] + 19}Q${dx - 9.5} ${109 + dy} ${dx - 14} ${114 + dy}L${dx - 14} ${123 + dy}Q${dx} ${132 + dy} ${dx + 14} ${123 + dy}L${dx + 14} ${114 + dy}Q${dx + 10} ${109 + dy} ${head[0] + 12.3} ${head[1] + 19}Z`,
        skin,
      ) + g(`translate(${dx} ${dy})`, path('M-11 85L-11 109Q-3 115 10 106L11 86Z', ref('underJaw')))
  const armDrawing = (a: Limb) => {
    const { shoulder, elbow } = a
    const short = custom.outfit?.sleeve
        ? custom.outfit.sleeve === 'short'
        : [3, 5].includes(p.outfit) && shape !== 'coat',
      rolled = p.outfit === 1
    let out = bareArm(a, rate, id)
    if (outfit) return out + outfit.sleeve(a)
    if (custom.outfit?.sleeve === 'bare') return out
    if (!short)
      return (
        out +
        tailoredSleeve(
          a,
          rate,
          cloth,
          rolled ? 0.31 : 0.93,
          weave,
          rolled ? 'rolled' : 'long',
          rolled ? bright : cloth,
        )
      )
    const hem = from(shoulder, elbow, 0.4)
    out +=
      limb(shoulder, hem, 15 * rate, 14 * rate, cloth, 0, (d) => weave.overlay(d, 'sleeve')) +
      g(
        pos(hem) + ` rotate(${angle(shoulder, elbow)}) scale(${rate} 1)`,
        line('M-14 3H14', cloth, 6) + line('M-14 6H14', p.outfit === 3 ? '#2b3c50' : dark, 1.2),
      )
    return out
  }
  for (const a of arms) if (a.hand === 8) content += armDrawing(a)
  content += torso + accessory.front
  content += g(translate, headArt.front)
  for (const a of arms) if (a.hand !== 8) content += armDrawing(a)
  const contact = poseContact(recipe)
  if (p.prop) content += props(p.prop, arms, id, contact)
  if (contact === 'curtain')
    content += g(
      'translate(72 204)',
      path('M-22 -265H50Q12 -30 11 0Q19 101 44 315H-28Q-10 105 -10 0Q-8 -55 -22 -265', '#e8dfcd') +
        line('M-16 -260Q-4 -40 -7 0L-15 315M35 -260L7 0L29 315', '#b3a896', 3.3, 0.63) +
        line('M-2 -261L0 0L4 315M22 -260L4 0L16 315', '#fffaf3', 5.2, 0.73) +
        line('M-12 -1Q0 2 12 -1M-7 1Q-23 -9 -23 1T-7 1L-13 43', '#bf8642', 3.3),
    )
  arms.forEach((a, i) => {
    const s = i ? 1 : -1
    if (contact === 'frame' || contact === 'call') {
      const outline =
        contact === 'frame'
          ? 'M-5 2Q-10 -11 -6 -23L-3 -30Q0 -33 0 -28L0 -24L3 -30Q6 -32 6 -27L5 -23Q8 -26 12 -26H24Q27 -24 24 -21L10 -19Q5 -15 7 -10L20 -7Q24 -4 19 -3L8 -4L4 2'
          : 'M-5 1Q-10 -7 -9 -17Q-8 -24 -4 -19Q-2 -24 1 -18L5 -10Q12 -9 8 -6L4 1'
      content += g(`${pos(a.wrist)} scale(${-s} 1)`, path(outline, ref('palm'), '#bd8674', 0.66))
    } else {
      const hand = contact === 'curtain' ? 6 : contact === 'clap' ? 1 : a.hand
      content += handArt({ ...a, hand }, s, id, p.legs === 7, rate)
    }
  })
  if (p.angle === 1 || p.angle === 2) content = g(cameraView.transform, content)
  return `<svg class="fashion" viewBox="${ox - w / 2} ${oy} ${w} ${vh}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="人物构图示意"><defs>${defs}${clip}${weave.defs()}</defs>${content}</svg>`
}
