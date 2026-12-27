/**
 * Small parametric fashion sketch using viewer-relative coordinates. It does not
 * process, modify or identify people in photos. Geometry is an approximate guide.
 */
import { shoeAtAnkle, hosieryColor } from './finishing.ts'
import { ratios, type Parts } from './catalog.ts'
import { type Custom, type Recipe } from './engine.ts'
import { cropRank } from './wardrobe.ts'
import {
  garment,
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
function legs(id: number, seat: boolean): Leg[] {
  const layouts: number[][] = [
    [-24, 359, -39, 471, 22, 360, 30, 472],
    [-20, 362, 9, 474, 15, 359, -13, 466],
    [-25, 349, -57, 475, 18, 353, 58, 451],
    [-54, 350, -85, 453, 61, 338, 78, 455],
    [-16, 360, -20, 475, 34, 355, 87, 292],
    [-13, 298, -19, 408, 14, 299, 18, 407],
    [30, 290, 41, 396, 50, 293, 22, 402],
    [-11, 298, -21, 404, -23, 282, 48, 364],
    [-54, 330, -76, 454, 67, 299, 52, 388],
    [-36, 357, -65, 467, 36, 357, 65, 467],
  ]
  const layout = layouts[id]
  return sides.map((s, i) => {
    const [x, y, a, b] = layout.slice(i * 4)
    return { hip: [s * 20, seat ? 253 : 247], knee: [x, y], ankle: [a, b] }
  })
}
function posture(p: Parts) {
  const seated = [5, 6, 7].includes(p.legs),
    feet = legs(p.legs, seated)
  const dx = [0, 8, -4, -20, 19, 3][p.torso],
    dy = [0, 1, 10, 3, -3, 0][p.torso]
  const width = [1, 0.91, 1.105, 1.04][p.build] * [1, 0.91, 1, 0.95, 0.97, 0.79][p.torso]
  const slope = [0, 6, 1, -8, 8, 9][p.torso]
  const head: V = [dx + [0, 2, -3, -4, 5, 5][p.torso], 64 + dy]
  const turn = [0, 10, 4, -4, -7, -11, -6][p.head] + [0, 0, -3, -5, 6, -4][p.torso]
  const arms: Limb[] = sides.map((s, i) => {
    const shoulder: V = [dx + s * 44 * width, 127 + dy + s * slope]
    const [kx, ky] = feet[i].knee
    const hand = i === 0 ? p.left : p.right
    const controls: number[][] = [
      [s * 55, 196, s * 62, 263],
      [s * 91, 137 + dy, head[0] + s * 43, head[1] + 20],
      [s * 67, 182, s * 38, 226],
      [s * 78, 179, s * 42, 198],
      [s * 87, 140, s * 92, 73],
      [s * 51, 196 + s * 7, -s * 36, 182 - s * 6],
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
    const [ex, ey, wx, wy] = controls[hand]
    return { shoulder, elbow: [ex + dx * 0.48, ey], wrist: [wx, wy], hand }
  })
  return { dx, dy, width, slope, head, turn, arms, feet, seated }
}
export const outfitColors = ['#f04423', '#92aa91', '#bc926a', '#fffefa', '#729ab8', '#9f2338']
const hairColors = ['#693d29', '#4f2f24', '#201b21', '#37252a', '#885337', '#231d21']
function faceDetails(p: Parts, hair: string, skin: string, shade: string, closed = false) {
  const x = [0, 0, 6, 0, 0, 4, -6][p.head]
  const y = [0, 0, 0, 5, -4, 1, 0][p.head]
  const jaw = [18, 16, 16, 21, 17, 16][p.face]
  const eyes = [1, 1, 0.81, 0.94, 1, 0.9][p.face]
  let out = ellipse(-28, 3, 5, 9, shade) + ellipse(28, 3, 5, 9, shade)
  out += path(
    `M-28-15Q-23-34 0-34T28-15L27 6Q26 21 ${jaw - 4 + x * 0.7} 30Q${5 + x} 37 ${x} 37Q${-5 + x} 37 ${-jaw + 4 + x * 0.7} 30Q-26 20-27 6Z`,
    skin,
    '#7a433f',
    0.55,
  )
  out += path('M-26-9Q-27 21 -5 34Q-23 28 -28 10Z', '#bf7766', 'none', 0, 0.25)
  const mood = p.mood
  for (const s of sides) {
    out += ellipse(s * 16 + x * 0.64, 13 + y * 0.5, 6, 3.5, '#ef8a7e', 0.32)
    out += g(
      `translate(${s * 12 + x} ${3 + y}) scale(${s} ${eyes}) rotate(${p.face === 5 ? -5 : 0})`,
      line(`M-6 ${mood === 3 ? -6 : -9}Q2 -11 9 -8`, '#563733', 1.5) +
        (mood === 2 || closed
          ? line(closed ? 'M-5 0Q0 4 7 0' : 'M-5 1Q0-4 7 0', '#381c1b', 1.7)
          : path('M-6 0Q0-5 7-1Q1 5-6 0', '#fffdf7') +
            ellipse(x * 0.18 * s, 0, 2.9, 3.1, '#4c3029') +
            ellipse(x * 0.18 * s, -0.4, 1.9, 2.3, '#281e22') +
            ellipse(x * 0.18 * s - s * 0.9, -1.3, 0.82, 0.82, '#fff') +
            line('M-6 0Q0-5 6-1L8 -2', '#332125', 1.6) +
            line('M3 2L6 1', '#90524c', 0.65)),
    )
    out += ellipse(s * 29, 13, 1.5, 2, '#ffe1a6')
  }
  out += g(
    `translate(${x * 1.3} ${y * 0.8})`,
    line('M0 6Q-2 12 -2 13L1 14', '#cc8273', 1.02) +
      line('M2 12L3 12', '#fff6e6', 1.1) +
      (mood === 2
        ? path('M-8 20Q0 22 8 20Q0 32-8 20', '#bc525d') + path('M-6 21Q0 22 6 21Q1 26-6 21', '#fff')
        : path('M-6 21Q-3 19 0 20Q3 19 6 21Q1 26-6 21', '#ce6067') +
          line(
            `M-7 ${mood === 0 ? 19 : 21}Q0 ${mood === 0 ? 24 : 21} 7 ${mood === 0 ? 19 : 21}`,
            '#9a3d48',
            0.92,
          )),
  )
  if (p.hair === 0 || p.hair === 4)
    out += path(
      'M-31 7Q-47-46-3-46Q40-45 32 5L26-7Q15-16 10-30Q9-17 13-11Q6-15 4-27Q3-12-6-10Q-2-18-3-26Q-12-10-15-10Q-12-16-12-24Q-16-14-25-8L-26 14Z',
      hair,
    )
  else
    out += path(
      'M-28 13Q-40 -6-31-26Q-23-45 -3-44Q21-46 31-24Q38-10 29 9Q29-13 19-17Q8-22 3-33Q-3-17-22-12Q-28-5-28 13Z',
      hair,
    )
  out += line('M-28 -12Q-16-19 -13-33M-28 -21Q-22-31 -13-35M12-35Q19-32 25-20', '#ffd6ab', 1.5, 0.24)
  if (p.hair === 0)
    out += path('M-28 -16Q-37 19 -21 40Q-42 30 -38-10Z M29-18Q35 11 23 40Q39 31 37-10Z', hair)
  else out += line('M-23 -15C-33 1-25 13-29 33M22-19Q36-3 26 28', hair, 2.6)
  return out
}

function hands(arm: Limb, side: number, skin: string, outline: string) {
  const { elbow, wrist, hand } = arm
  if ([2, 8].includes(hand)) return ''
  const a = side * [0, 157, 0, 55, 168, 102, 86, 96, 0, 165, 90, 17, 154, 126, 98][hand]
  const direction = hand === 0 || hand === 9 ? angle(elbow, wrist) : a
  const grip = hand === 6,
    open = hand === 4
  const f = [-4.2, -1.4, 1.5, 4.3]
    .map((x, i) => {
      const len = grip ? 4 : [10, 12, 10, 7][i]
      const d = `M${x} 6q${x * (open ? 0.4 : 0.14)} ${len * 0.5} ${x * (open ? 1 : 0.23)} ${len}`
      return line(d, outline, 3.6, 0.8) + line(d, skin, 2.9)
    })
    .join('')
  return g(
    pos(wrist) + ` rotate(${direction}) scale(${side} 1)`,
    ellipse(0, 4.5, 6.4, 8, skin) +
      f +
      line('M-4 1 Q-9 6 -8 10', outline, 4.6) +
      line('M-4 1 Q-9 6 -8 10', skin, 3.7),
  )
}
function props(prop: number, arms: Limb[], id: string) {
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
          ellipse(0, -13, 20.5, 5, '#fffef7') +
          ellipse(0, -12.5, 18, 3.6, '#895737') +
          line('M-13 -12Q-2 -17 11-12Q-3 -8 -5-12', '#ecd1ad', 1),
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
        `translate(${X} ${Y}) rotate(${side * 47})`,
        line('M-27 -66L0-28L29-66M0-28V28', '#25364a', 5.5) +
          line('M0-19V23', '#f8f5ef', 8) +
          line('M0-16V21', '#39444b', 1) +
          `<ellipse cx="0" cy="-93" rx="36" ry="48" fill="url(#${id}mesh)" stroke="#1c2839" stroke-width="6"/><ellipse cx="0" cy="-93" rx="33" ry="45" fill="none" stroke="#d3fd57" stroke-width="1.4"/>`,
      )
    case 4:
      return g(
        `translate(${X - side * 8} ${Y}) rotate(${side * 9})`,
        line('M-7 24L10-49M1 26L-4-46M6 23L-11-45', '#4b774d', 4) +
          path('M-42-60L8-77L37-36L7 13L-11 10Z', '#d2a16b') +
          path('M-19-29 Q-58-64 -45-82Q-22-74-19-29M13-47Q17-88 40-90Q53-69 13-47', '#476b42') +
          [
            [-17, -72],
            [6, -74],
            [22, -55],
            [-29, -55],
            [0, -50],
            [10, -36],
            [-15, -39],
          ]
            .map(([a, b], k) =>
              g(
                `translate(${a} ${b})`,
                Array.from({ length: 6 }, (_, n) =>
                  g(
                    'rotate(' + n * 60 + ')',
                    ellipse(0, -7, 6, 8, ['#ff976d', '#ffeadb', '#feeee4', '#fac0ae'][k % 4]),
                  ),
                ).join('') + ellipse(0, 0, 5, 5, '#ebad47'),
              ),
            )
            .join('') +
          path('M-45-37L18-15L7 13L-12 12ZM35-36L-17-11L-11 11L15 14Z', '#f2d2a7', '#b88459', 0.7) +
          line('M-13 4L16-1M-12-2L10 5', '#c15940', 3),
      )
    case 5:
      return g(
        `translate(${index < 0 ? 0 : X} ${Y - 4}) rotate(-4)`,
        path('M-39-43Q-9-41 0-34Q8-41 39-43V5Q14 4 0 10Q-20 5-39 5Z', '#204a7f', '#143255', 2) +
          line('M-37-45Q-9-43 0-36Q8-43 39-45', '#fff7d6', 3) +
          line('M0-35V7', '#91b3cf', 2),
      )
    case 6:
      return g(
        `translate(${X - side * 5} ${Y - 12}) rotate(${side * 10})`,
        `<rect x="-11" y="-23" width="22" height="44" rx="4" fill="#282f3b" stroke="#747785" stroke-width="1.5"/>` +
          ellipse(-5, -16, 3, 3, '#12141c') +
          ellipse(2, -16, 2, 2, '#12141c'),
      )
    case 7:
      return g(
        `translate(${X} ${Y})`,
        line('M-20 23Q-19-4 0-2T20 23', '#68381a', 4) +
          path('M-29 22H29L34 68H-34Z', '#b96330', '#76381d', 2) +
          path('M-28 23L-1 48L29 23Z', '#d99152') +
          ellipse(0, 46, 4, 4, '#f8dc88'),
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
          ellipse(-2, -2, 3, 2, '#86b5ce'),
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
          ellipse(-11, -20, 12, 5, '#ffbf7f', 0.55),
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
          line('M-38-14L-25 6L9 11L19 7L38 19', '#c47f5c', 1.7),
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
  const bounds = [
    '',
    '-46 141 92 75',
    '-199 -83 302 302',
    '-140 56 180 180',
    '-67 105 128 139',
    '-47 140 95 95',
    '-54 108 75 75',
    '-108 247 94 92',
    '-48 109 100 111',
    '-82 128 96 96',
    '-45 136 90 90',
    '-124 244 124 124',
    '-62 113 124 124',
    '-98 96 163 163',
    '-217 224 278 278',
    '-151 188 172 172',
    '-53 136 60 60',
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
  custom?: Custom,
) {
  const { dx, dy, width, arms, seated } = body
  const [l, r] = arms.map((a) => a.shoulder)
  const b = [40, 36, 41, 44][p.build] * width,
    w = [30, 26, 31, 29][p.build]
  const [wx, wy] = [dx * 0.37, 204 + dy * 0.4]
  const collar = path(
    `M${dx - 17} ${112 + dy}Q${dx} ${109 + dy} ${dx + 17} ${112 + dy}L${r}Q${dx + b} 152 ${dx + b} 162 Q${wx + w - 3} 195 ${wx + w} ${wy}L40 236Q0 251-40 236L${wx - w} ${wy}Q${wx - w + 3} 195 ${dx - b} 162Q${dx - b} 152 ${l}Z`,
    cloth,
    stroke,
    0.8,
  )
  let detail = ''
  const neck = path('M-15-31Q-11-5-23 2Q-15 22 0 24Q16 23 23 2Q12-2 15-31Z', skin)
  if ([0, 4].includes(p.outfit) || (custom && shape === 'pants')) {
    detail = path('M-25 5Q-22 41 0 39Q22 41 25 5L30 94Q3 101-30 94Z', white) + neck
    for (const s of sides)
      detail += g(
        `scale(${s} 1)`,
        path(
          `M17 -2L${42 * width} ${12 + body.slope * s}Q39 46 31 80L37 97Q26 102 12 100L20 42Z`,
          cloth,
        ) +
          line('M15 96L21 44L17 1', stroke, 2, 0.68) +
          line('M19 91L24 47L21 8', accent, 1, 0.65) +
          line('M28 91L36 89M25 84L33 81', stroke, 1, 0.35),
      )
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
  let lower = ''
  if (shape === 'pants') {
    lower =
      path(
        'M-34 211Q0 216 34 211L43 249L35 266L0 252L-35 266L-43 249Z',
        white === cloth ? cloth : accent,
      ) +
      line('M-32 213Q0 219 32 213', '#673c29', 6) +
      path('M-7 212H7V220H-7Z', 'none', '#efc576', 1.8) +
      line('M0 221L0 245M-18 222Q-21 234-38 237M18 222Q21 234 38 237', stroke, 1.1, 0.64)
  } else {
    const length = seated
      ? shape === 'short'
        ? 286
        : 312
      : shape === 'short'
        ? 290
        : shape === 'coat'
          ? 364
          : p.outfit === 1
            ? 394
            : 413
    const x = seated ? 55 : shape === 'short' ? 65 : shape === 'coat' ? 70 : shape === 'dress' ? 53 : 67
    const shift = seated && p.legs === 6 ? 33 : 0
    lower = path(
      `M-30 206 Q-47 232 ${-x + shift} ${length}Q${shift} ${length + 10} ${x + shift} ${length}Q47 232 30 206Z`,
      accent,
      stroke,
      0.8,
    )
    if (!custom && [1, 3].includes(p.outfit)) {
      for (let k = -4; k <= 4; k++)
        lower += line(`M${k * 6.4} 221L${shift + (k * x) / 5} ${length + 1}`, '#9e948d', 1.7, 0.42)
      lower += line('M-31 212Q0 215 31 212', accent, 10)
    } else if (shape === 'dress')
      lower += line(
        `M-30 220Q20 229 32 217 M31 248Q${41 + shift} 288 ${shift + 41} ${length - 5}`,
        stroke,
        1.6,
        0.47,
      )
    else lower += line(`M-4 221L-7 ${length}`, stroke, 1.5, 0.5)
  }
  return collar + lower + g(d, detail)
}

/** A compact version for pose swatches. Uses the same elbow, wrist, knee
 * and ankle geometry as the larger preview. */
export function thumbnail(p: Parts) {
  const { arms, feet, head, dx, dy, turn, seated } = posture(p)
  const main = '#384452',
    back = '#808b97',
    spot = '#fc6137'
  const body = path(
    `M${arms[0].shoulder}Q${dx} ${105 + dy} ${arms[1].shoulder}L26 200L40 253H-40L-26 200Z`,
    main,
  )
  return `<svg class="figure-mini" viewBox="-194 -32 388 552" aria-hidden="true">${seated ? line('M-68 398V270H66V398', '#c8c6c2', 14) : ''}
 ${feet.map(({ hip, knee, ankle }, i) => limb(hip, knee, 24, 16, i ? main : back) + limb(knee, ankle, 16, 11, i ? main : back) + line(`M${ankle}l${i ? 19 : -19} 12`, i ? main : back, 20)).join('')}
 ${body}${g(pos(head) + ' rotate(' + turn + ')', ellipse(0, 0, 37, 43, main) + ellipse([0, 0, 25, 0, 0, 18, -25][p.head], [1, 0, 0, 21, -22, 0, 0][p.head], 10, 8, '#f5e1c5'))}
 ${arms.map(({ shoulder, elbow, wrist }, i) => limb(shoulder, elbow, 17, 13, i ? back : main) + limb(elbow, wrist, 14, 10, i ? back : main) + ellipse(wrist[0], wrist[1], 14, 15, spot)).join('')}
 ${p.prop ? ellipse(arms.find((a) => a.hand === 6)?.wrist[0] || 0, 184, 22, 23, spot, 0.4) : ''}</svg>`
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
  const body = posture(p)
  const { arms, head, seated } = body
  const [rw, rh] = ratios[recipe.ratio].split(':').map(Number)
  const aspect = rw / rh
  const top = p.prop === 2 ? -80 : arms.some((a) => a.hand === 9) ? -42 : p.hair === 4 ? -17 : 1
  const limits = [281, seated ? 448 : 516, seated ? 343 : 393, 153, seated ? 290 : 321]
  const end = limits[frame]
  const sideSpace =
    Math.max(...arms.flatMap((a) => [Math.abs(a.elbow[0]) + 17, Math.abs(a.wrist[0]) + 23])) * 2
  const propSpace =
    p.prop === 2 ? 392 : p.prop === 3 ? 275 : p.prop === 14 ? 270 : p.prop === 15 ? 228 : 0
  const w = Math.max(
    (end - top) * aspect,
    mini ? 213 : frame === 3 ? 125 : Math.max(sideSpace, propSpace, frame === 1 ? 213 : 180),
  )
  const vh = w / aspect
  const ox = frame === 3 ? head[0] : 0
  let oy = top - Math.max(0, vh - (end - top)) * (frame === 1 ? 0.55 : 0.15)
  // A narrow canvas can grow taller to keep an outstretched wrist in view.
  // Put any excess above the subject instead of uncovering the hidden legs.
  if (pose?.fixedShot && pose.shot !== undefined && pose.shot !== 1)
    oy = Math.min(oy, limits[pose.shot] - vh)
  return { body, w, vh, ox, oy }
}
/** COCO-18 right/left joints are anatomical. The drawn figure faces the viewer. */
export function studioJoints(recipe: Recipe) {
  const {
    body: { head, turn, arms, feet },
    w,
    vh,
    ox,
    oy,
  } = geometry(recipe)
  const { angle, head: direction } = recipe.parts
  const project = ([x, y]: V) => {
    const v = angle === 1 ? 0.956 : angle === 2 ? 1.018 : 1
    const nx = x + Math.tan(((angle === 1 ? -0.9 : angle === 2 ? 0.9 : 0) * Math.PI) / 180) * y * v
    const ny = y * v + (angle === 1 ? 8 : angle === 2 ? -4 : 0)
    return { x: (nx - ox + w / 2) / w, y: (ny - oy) / vh, v: 1 }
  }
  const t = (turn * Math.PI) / 180
  const face = (x: number, y: number): V => [
    head[0] + x * Math.cos(t) - y * Math.sin(t),
    head[1] + x * Math.sin(t) + y * Math.cos(t),
  ]
  const target = [0, 0, 6, 0, 0, 4, -6][direction],
    height = [0, 0, 0, 5, -4, 1, 0][direction]
  return [
    face(target, 11 + height),
    from(arms[0].shoulder, arms[1].shoulder, 0.5),
    ...arms.flatMap((a) => [a.shoulder, a.elbow, a.wrist]),
    ...feet.flatMap((a) => [a.hip, a.knee, a.ankle]),
    face(-12 + target, 3 + height),
    face(12 + target, 3 + height),
    face(-28, 4),
    face(28, 4),
  ].map(project)
}
export function drawing(recipe: Recipe, mini = false) {
  const id = 'art' + uid++,
    p = recipe.parts,
    { custom } = recipe
  const { body, w, vh, ox, oy } = geometry(recipe, mini)
  const { dx, dy, head, turn, arms, feet, seated } = body
  const ref = (n: string) => `url(#${id}${n})`
  const color = custom.outfit?.swatch || outfitColors[p.outfit],
    dark = tint(color, -0.37),
    bright = tint(color, 0.23)
  const cloth = ref('fabric'),
    skin = ref('skin'),
    hair = ref('hair'),
    white = ref('white')
  const shape = custom.outfit?.shape || ['pants', 'skirt', 'coat', 'short', 'pants', 'dress'][p.outfit]
  const lowerColor = custom.outfit
    ? custom.outfit.lower || (shape === 'pants' ? '#788fab' : color)
    : ['#86accd', '#f9eeda', '#252d36', '#fcfcf9', '#5484ac', '#9f2338'][p.outfit]
  const defs =
    grad(id + 'fabric', color, 0.19, -0.19) +
    grad(id + 'skin', '#f3bc9b', 0.29, -0.13) +
    grad(id + 'hair', hairColors[p.hair], 0.11, -0.33) +
    grad(id + 'legs', lowerColor) +
    grad(id + 'white', '#fcf8ec', 0.14, -0.09) +
    `<pattern id="${id}mesh" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 0H6V6" fill="none" stroke="#fff" stroke-width="1.3"/></pattern>`
  const overpants = ['pants', 'coat'].includes(shape),
    shoeColor = p.outfit === 5 ? '#391d2c' : '#fffbed'
  const legcolor = overpants ? ref('legs') : hosieryColor(p.hosiery) || skin
  const rate = [1, 0.88, 1.11, 1.03][p.build]
  const outfit = custom.outfit?.shape
    ? garment(custom.outfit, p, body, id, rate, dark, custom.pose?.view === 'back')
    : undefined
  let content = ellipse(0, seated ? 423 : 494, 105, 9, '#1f2638', 0.21)
  if (seated)
    content +=
      line('M-65 405L-56 265V186M55 183V265L65 405', '#573d2b', 8) +
      path('M-67 180H66V225H-67Z', '#956846') +
      line('M-70 268H70', '#d6a476', 18)
  if (p.torso === 3)
    content +=
      path('M-139 -88H-81V541H-139Z', p.scene === 5 ? '#753124' : '#9b8470') +
      line('M-88-60V530', '#f4ccb0', 3, 0.55)
  if (outfit) content += outfit.back
  for (const [i, { hip, knee, ankle }] of feet.entries()) {
    const k = i ? 1 : -1
    if (outfit?.trousers) content += outfit.ankle(knee, ankle)
    else {
      // The lap of a seated skirt covers both thighs, including a sideways seat.
      if (!outfit || outfit.split || !seated)
        content += limb(
          hip,
          knee,
          (outfit?.split ? 21 : 23) * rate,
          (overpants ? 18 : 13) * rate,
          legcolor,
          outfit?.split ? 1 : 2,
        )
      content += limb(
        knee,
        ankle,
        (overpants ? 18 : 13) * rate,
        (overpants ? 15 : 8) * rate,
        legcolor,
        overpants ? 0 : 7,
      )
    }
    if (outfit) content += outfit.leg(i)
    else if (overpants)
      content += line(
        `M${hip[0] + k * 16} ${hip[1] + 8}L${knee[0] + k * 14} ${knee[1]}L${ankle[0] + k * 11} ${ankle[1]}`,
        '#e5dbca',
        0.95,
        0.75,
      )
    if (!overpants && [8, 9, 10].includes(p.hosiery)) {
      const edge = from(knee, ankle, p.hosiery === 9 ? 0.55 : 0.8)
      const sock = p.hosiery === 9 ? '#9697a2' : '#fff9ed'
      content += limb(edge, ankle, p.hosiery === 9 ? 13 : 10, 9, sock)
      content += g(
        pos(edge) + ' rotate(' + angle(edge, ankle) + ')',
        line('M-10 0H10', p.hosiery === 10 ? '#2c4660' : '#d3c8bc', 1.7) +
          (p.hosiery === 10 ? line('M-10 3H10', '#2c4660', 1.7) : ''),
      )
    }
    const ang = p.legs === 4 && i === 1 ? 58 : p.legs === 2 && i === 1 ? 30 : 0
    const instep = [2, 3, 4, 5, 6, 9, 11].includes(p.shoes)
      ? path(
          [4, 5].includes(p.shoes)
            ? 'M-8 -4H7Q9 3 19 10L20 13 10 10 -8 4Z'
            : 'M-8 -3H7Q9 4 20 8L24 12 13 14 -8 10Z',
          hosieryColor(p.hosiery) || skin,
        )
      : ''
    content += g(
      pos(ankle) + ` rotate(${ang}) scale(${k} 1)`,
      p.shoes
        ? instep + shoeAtAnkle(p.shoes)
        : path('M-10-3L9-3Q14 5 27 9Q33 15 27 19L-12 18Z', shoeColor, '#75655f', 1.1) +
            line('M-10 14L27 15M12 4L7 9M17 6L13 11', '#948779', 1.05),
    )
  }
  const translate =
    pos(head) +
    ` rotate(${turn}) scale(${[1, 0.99, 0.94, 1.02, 0.99, 0.98][p.face]} ${[1, 0.99, 1.05, 1, 0.94, 1][p.face]})`
  let back = ellipse(0, -3, 36, 43, hair)
  if (p.hair === 0) back += path('M-34-18Q-52 58-31 49Q1 39 33 48Q46 29 34-21Z', hair)
  if (p.hair === 1 || p.hair === 2)
    back += path(
      p.hair === 1
        ? 'M-33-10C-44 15-35 27-49 47S-50 85 -48 105Q-11 142 51 112C60 82 45 54 45 44Q37 15 30-13Z'
        : 'M-35-6Q-39 112-47 138Q-5 155 48 138Q34 60 34-9Z',
      hair,
    )
  if (p.hair === 3)
    back +=
      path('M5-38C45-64 56-36 58 8Q65 65 89 83C51 90 42 43 33 21L11-13Z', hair) +
      ellipse(22, -34, 8, 6, dark)
  if (p.hair === 4) back += ellipse(4, -47, 23, 19, hair) + ellipse(-4, -49, 18, 15, hair)
  if (p.hair === 5) back += ellipse(-19, 27, 26, 21, hair)
  content +=
    g(translate, back) +
    path(
      `M${head[0] - 14} ${head[1] + 24}L${dx - 13} ${117 + dy}Q${dx} ${127 + dy} ${dx + 13} ${117 + dy}L${head[0] + 14} ${head[1] + 24}Z`,
      skin,
    )
  const armDrawing = (a: Limb) => {
    const { shoulder, elbow, wrist } = a
    const short = custom.outfit?.sleeve
        ? custom.outfit.sleeve === 'short'
        : [3, 5].includes(p.outfit) && shape !== 'coat',
      rolled = p.outfit === 1
    let out =
      limb(shoulder, elbow, 12 * rate, 9 * rate, skin) +
      limb(elbow, wrist, 9 * rate, 5.5 * rate, skin, 1)
    if (outfit) return out + outfit.sleeve(a)
    if (custom.outfit?.sleeve === 'bare') return out
    const hem = short ? from(shoulder, elbow, 0.4) : from(elbow, wrist, rolled ? 0.3 : 0.86)
    if (short) out += limb(shoulder, hem, 15 * rate, 14 * rate, cloth)
    else
      out +=
        limb(shoulder, elbow, 15.2 * rate, 12 * rate, cloth, 1) +
        limb(elbow, hem, 12 * rate, 9 * rate, cloth, 2)
    out += g(
      pos(hem) + ` rotate(${short ? angle(shoulder, elbow) : angle(elbow, wrist)})`,
      line(short ? 'M-14 3H14' : 'M-9 4H9', rolled ? bright : cloth, short ? 6 : 9) +
        line(short ? 'M-14 6H14' : 'M-9 7H9', p.outfit === 3 ? '#2b3c50' : dark, 1.2),
    )
    return out
  }
  for (const a of arms) if (a.hand === 8) content += armDrawing(a)
  const accent = shape === 'coat' || shape === 'dress' ? cloth : ref('legs')
  content += outfit?.torso ?? clothes(p, body, cloth, accent, dark, white, skin, shape, custom.outfit)
  if (p.hair === 1)
    content += g(
      pos(head),
      path(
        'M-32 7Q-24 36-38 69Q-52 105-25 125C-41 74-4 45-32 7M32 4C23 52 46 55 37 98C57 56 29 34 32 4',
        hair,
      ),
    )
  content += g(
    translate,
    custom.pose?.view === 'back'
      ? ellipse(0, 0, 35, 43, hair) +
          line(
            'M-24 -16Q-30 7-19 31M-17 -30Q-11 17-14 38M5 -31Q15 9 7 39M18 -25Q33 13 17 31',
            '#fff',
            0.9,
            0.16,
          )
      : faceDetails(p, hair, skin, '#eeb095', custom.pose?.view === 'closed' && !custom.pose.headEdited),
  )
  for (const a of arms) if (a.hand !== 8) content += armDrawing(a)
  if (p.prop) content += props(p.prop, arms, id)
  arms.forEach((a, i) => (content += hands(a, i === 0 ? -1 : 1, skin, '#cf8f70')))
  if (p.angle === 1 || p.angle === 2)
    content = g(
      `translate(0 ${p.angle === 1 ? 8 : -4}) skewX(${p.angle === 1 ? -0.9 : 0.9}) scale(1 ${p.angle === 1 ? 0.956 : 1.018})`,
      content,
    )
  return `<svg class="fashion" viewBox="${ox - w / 2} ${oy} ${w} ${vh}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="人物构图示意"><defs>${defs}${outfit?.defs() ?? ''}</defs>${content}</svg>`
}
