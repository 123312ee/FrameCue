/** Foreground brims overlap the hairline. The back brim goes behind the
 * crown and the model so the face remains readable in the small cards. */
import { ellipse, g, line, path, sides } from './garment.ts'

const gold = '#f2c074',
  milk = '#ffefd1',
  wine = '#a71f37'
const felt: Record<string, [string, string, string]> = {
  XC405: ['#2c2732', '#746973', '#1a1722'],
  XC406: ['#834325', '#d8a468', '#422326'],
  XC410: ['#bf803e', '#f8d597', '#261820'],
  XC411: ['#89603b', '#d3ae73', '#bd8656'],
  XC416: ['#56182c', '#b64155', '#702638'],
  XC418: ['#753b25', '#c88b50', '#502825'],
  XC432: ['#403e56', '#d1c5c3', '#514457'],
  XC433: ['#844d20', '#e1b46c', '#a36435'],
  XC440: ['#946039', '#efd99b', '#b4753b'],
}
const soft: Record<string, [string, string, string]> = {
  XC407: ['#621625', '#bd3a2c', '#721a1a'],
  XC408: ['#181720', '#444152', '#15121a'],
  XC412: ['#0e1734', '#375289', '#111b37'],
  XC413: ['#934218', '#eead30', '#ad6017'],
  XC420: ['#857978', '#fffaf1', '#cea892'],
  XC437: ['#5d1831', '#c93c48', '#273347'],
  XC439: ['#872139', '#e2a653', '#812d45'],
  XC443: ['#533124', '#825041', '#c5aead'],
}
const ornaments = ['XC421', 'XC422', 'XC423', 'XC428', 'XC429', 'XC430', 'XC431', 'XC434']
export const headroom = (code: string) =>
  code === 'XC421' ? 24 : code === 'XC429' ? 16 : felt[code] || soft[code] ? 10 : 0

function flower(color: string, scale: number) {
  let s = ''
  for (let i = 0; i < 7; i++)
    s += g(
      'rotate(' + (i * 360) / 7 + ')',
      path('M-.7 -1Q-5.5 -9 .15 -8Q5.3 -8 .7 -1Z', color, gold, 0.46) +
        line('M0 -2L.2 -5.4', milk, 0.47, 0.67),
    )
  return g(`scale(${scale})`, s + ellipse(0, 0, 2.55, 2.4, gold) + ellipse(-0.5, -0.8, 1, 0.8, milk))
}
function ornament(code: string) {
  const silver = code === 'XC423' || code === 'XC431'
  const metal = silver ? '#eee5e1' : gold,
    stone = silver ? '#449e8c' : code === 'XC434' ? '#fa7b95' : wine
  const diadem = code === 'XC421'
  const wings = code === 'XC429'
  if (code === 'XC430' || code === 'XC431')
    return (
      path('M-34 -19Q0 -12 34 -19L32 -10Q0 -3 -33 -11Z', silver ? '#122645' : wine, metal, 0.9) +
      g('translate(0 -12)', flower(stone, 0.66))
    )
  let out = ''
  if (diadem || wings) {
    out += wings
      ? path(
          'M-13 -40C-49 -59 -70 -54 -62 -32Q-34 -35 0 -24Q28 -30 59 -28Q72 -55 11 -40Z',
          '#201727',
          '#975d3a',
          0.85,
        )
      : path(
          'M-31 -17Q-40 -37 -41 -48L-20 -41L-24 -61L-9 -48L0 -70L9 -48L24 -61L20 -41L41 -48Q41 -28 31 -17Q2 -27 -31 -17Z',
          '#bb7328',
          gold,
          1.25,
        )
    for (const s of sides) {
      let stones = ''
      for (let i = 1; i <= 4; i++) {
        const x = i * 8.1
        stones += g(
          `translate(${x} ${-28 + 0.008 * x * x})`,
          flower(i % 2 === 0 ? '#259299' : metal, 0.64),
        )
        stones += ellipse(x, -36 - 0.1 * x, 2.1, 3.1, '#dcf1d4')
      }
      out += g(
        `scale(${s} 1)`,
        stones + line('M7 -38Q15 -55 25 -42T38 -38Q26 -52 20 -44', metal, 1.12, 0.97),
      )
    }
    out += g('translate(0 -34)', flower(stone, wings ? 2.25 : 1.65))
  }
  for (const s of diadem || wings ? sides : [1]) {
    let piece = ''
    if (code !== 'XC434') {
      for (let i = 0; i < 3; i++) {
        const x = 1 + i * 3
        const length = 22 + i * 7
        piece +=
          line(`M${x} 3V${length}`, metal, 0.62, 0.9) +
          ellipse(x, length, 1.37, 2.3, stone) +
          ellipse(x, length - 4, 1.18, 1, milk)
      }
    }
    out += g(
      `scale(${s} 1) translate(31 -21) rotate(${s * -8})`,
      piece + g('translate(5 -4)', flower(milk, 0.72)) + flower(stone, code === 'XC434' ? 1.45 : 1.04),
    )
  }
  return out
}

export function headwear(code: string, id: string) {
  const colors = felt[code] ?? soft[code]
  if (!colors) return { defs: '', front: ornaments.includes(code) ? ornament(code) : '', back: '' }
  const [deep, high, ribbon] = colors
  const defs = `<linearGradient id="${id}hat"><stop stop-color="${deep}"/><stop offset=".32" stop-color="${high}"/><stop offset=".7" stop-color="${high}"/><stop offset="1" stop-color="${deep}"/></linearGradient>`
  const hat = 'url(#' + id + 'hat)'
  const highlight = (d: string, w = 1) => line(d, milk, w, 0.41)
  const contour = (d: string, w = 0.8) => line(d, deep, w, 0.75)
  const detail = (d: string, c: string = hat) => path(d, c, deep, 0.81)
  let front = '',
    back = ''
  if (felt[code]) {
    const straw = ['XC410', 'XC433', 'XC440'].includes(code)
    const conic = ['XC433', 'XC440'].includes(code)
    const low = ['XC411', 'XC416'].includes(code)
    const cowboy = code === 'XC418'
    const wide = straw || code === 'XC432'
    const w = wide ? 64 : low ? 43 : 55
    const brim = g(
      `scale(${w / 55} 1)`,
      detail(
        cowboy
          ? 'M-35 -23Q-54 0 -58 -32C-58 0 42 5 58 -29Q41 -8 35 -23Q-6 -15 -35 -23Z'
          : low
            ? 'M-34 -24L-56 -6Q-7 -14 53 -7L36 -24Q-5 -16 -34 -24Z'
            : 'M-34 -25C-56 -22 -65 -16 -44 -13Q-2 -5 41 -11Q77 -18 34 -24Q0 -12 -34 -25Z',
      ) +
        highlight(
          cowboy
            ? 'M-55 -18Q-6 9 53 -21'
            : low
              ? 'M-50 -9Q-17 -15 49 -10'
              : 'M-51 -16C-37 -11 -1 -9 28 -11',
          1.45,
        ),
    )
    back = ellipse(0, -14, w, 9, deep)
    if (code === 'XC432')
      back += path('M-63 -15L-67 106Q-8 118 66 106L63 -15Z', '#dbcdd0', '#655767', 0.5, 0.72)
    front = detail(
      conic
        ? 'M-59 -19L-4 -58Q0 -60 4 -57L60 -18Q12 -13 -59 -19Z'
        : low || wide
          ? 'M-34 -21Q-34 -57 0 -56Q34 -56 35 -20Q0 -10 -34 -21Z'
          : 'M-34 -19Q-31 -53 -24 -56Q-17 -59 2 -53C16 -51 23 -61 28 -50L35 -19Q0 -10 -34 -19Z',
    )
    if (!(low || wide))
      front +=
        path('M-24 -52C-8 -58 9 -42 25 -52C19 -40 3 -45 -6 -48Q-16 -52 -24 -52', deep, 'none', 0, 0.48) +
        highlight('M-28 -42Q-27 -57 -14 -54L1 -50') +
        contour('M-27 -33Q-28 -46 -18 -44', 1.37)
    if (straw) {
      for (let i = 0; i < 11; i++) {
        const y = -51 + i * 3,
          w = conic ? 10 + i * 4.1 : 18 + 14 * Math.sqrt(i / 10)
        front += contour(`M${-w} ${y}Q-4 ${y + 5.5} ${w} ${y}`, 0.46)
      }
    }
    if (!conic)
      front +=
        path('M-33 -30Q0 -23 33 -30L35 -20Q1 -10 -34 -20Z', ribbon) +
        highlight('M-33 -30Q0 -23 33 -30', 0.68) +
        path('M20 -27L31 -31L30 -20L23 -23L16 -19L15 -28Z', ribbon, deep, 0.58) +
        line('M21 -27L22 -20', gold, 1.55)
    front += brim
    if (code === 'XC432')
      front += path(
        'M-64 -14L-67 107L-38 110L-31 -10M66 -15L68 108L40 112L30 -10',
        '#d6cbcc',
        '#6b6068',
        0.44,
        0.72,
      )
  } else if (code === 'XC407' || code === 'XC408' || code === 'XC437') {
    front =
      detail(
        'M-35 -14C-66 -33 -18 -51 -6 -51L-5 -56Q-3 -60 -1 -56L-1 -51C32 -57 48 -39 33 -24Q-8 -24 -35 -14Z',
      ) +
      detail('M-36 -23Q-16 -36 34 -31L33 -23Q0 -26 -35 -14Z', ribbon) +
      highlight('M-38 -32Q-33 -42 -11 -47') +
      contour('M-27 -29Q-20 -44 -6 -51M29 -31Q24 -45 30 -34') +
      ellipse(27, -27, 2.25, 2.1, gold)
    if (code === 'XC437') front += ellipse(-3, -52, 9, 8, wine)
  } else if (code === 'XC412' || code === 'XC420') {
    if (code === 'XC412')
      front =
        detail('M-36 -17Q-35 -55 0 -55Q34 -55 35 -19Q0 -9 -36 -17Z') +
        contour('M0 -55Q-19 -49 -21 -24M0 -55Q17 -48 22 -24') +
        ellipse(0, -54, 4, 2, deep)
    front +=
      detail('M-35 -28Q-7 -34 35 -24L34 -17Q-6 -27 -36 -15Z') +
      detail('M-30 -19Q4 -25 30 -18Q17 -6 9 -7L-43 -10Q-48 -11 -30 -19Z') +
      highlight('M-40 -12L8 -9Q14 -8 21 -13', 0.72)
  } else {
    front =
      detail('M-36 -14Q-39 -57 0 -57Q36 -57 36 -17Z') +
      detail('M-37 -27Q0 -36 37 -26L36 -10Q0 -18 -36 -10Z', code === 'XC443' ? ribbon : hat)
    if (code === 'XC443' || code === 'XC439')
      for (const s of sides)
        front += g(`scale(${s} 1)`, detail('M27 -11L37 -21Q46 2 36 16Q28 18 27 -11Z', ribbon))
    for (let x = -31; x <= 31; x += 3.1)
      front += line(`M${x} ${-30 + x * x * 0.0037}v14`, ribbon, 0.85, 0.81)
    front += highlight('M-35 -25Q-1 -34 34 -25')
  }
  return { defs, front: g('rotate(-4)', front), back: g('rotate(-4)', back) }
}
