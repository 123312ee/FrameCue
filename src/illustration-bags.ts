/** Accessory placement follows the cue: worn shoulder and waist bags attach
 * to the figure, table and floor props are never added to a free hand. */
import { visible } from './accents.ts'
import { ellipse, g, line, path, sides, type Limb, type Leg } from './garment.ts'
import type { Recipe } from './engine.ts'

const palettes: Record<string, [string, string]> = {
  XC445: ['#814626', '#d29761'],
  XC446: ['#17141c', '#574750'],
  XC447: ['#313720', '#7c8750'],
  XC448: ['#763b27', '#b97645'],
  XC449: ['#5a1726', '#ad394d'],
  XC450: ['#a48065', '#ffebcd'],
  XC451: ['#074239', '#1a9872'],
  XC452: ['#172134', '#445875'],
  XC453: ['#344333', '#747c50'],
  XC455: ['#7e2c18', '#c55a3a'],
  XC456: ['#a89377', '#fff4d9'],
  XC457: ['#120f18', '#454454'],
  XC459: ['#171e3c', '#414d69'],
  XC460: ['#986338', '#e7bf78'],
  XC461: ['#966223', '#ffdd81'],
  XC462: ['#6d0e25', '#c82b40'],
  XC463: ['#1a2751', '#3d6294'],
  XC464: ['#512e23', '#a4603d'],
}
const gold = '#e3ae54',
  cream = '#fff1db'

export function handbag(
  r: Recipe,
  id: string,
  arms: Limb[],
  feet: Leg[],
  seated: boolean,
  hips: number,
) {
  const code = visible(r, 'accessory')?.code || ''
  const swatch = palettes[code]
  if (!swatch) return { front: '', back: '', defs: '' }
  const [deep, shine] = swatch
  const defs = `<linearGradient id="${id}bag"><stop stop-color="${deep}"/><stop offset=".23" stop-color="${shine}"/><stop offset=".76" stop-color="${shine}"/><stop offset="1" stop-color="${deep}"/></linearGradient>`
  const fill = `url(#${id}bag)`
  const shadow = `url(#${id}contact)`
  const body = (d: string) => path(d, fill, deep, 1.12)
  const seam = (d: string) => line(d, deep, 1, 0.76) + line(d, cream, 0.5, 0.41)
  const buckle = (x: number, y: number) =>
    ellipse(x, y, 2.63, 2.3, deep) +
    ellipse(x, y, 2.1, 1.9, gold) +
    ellipse(x - 0.49, y - 0.6, 0.98, 0.61, cream)
  const straps = (d: string, color = deep, width = 4) =>
    line(d, color, width) + line(d, cream, 0.77, 0.49)
  const wrap = (s: string) => `<g data-accessory="${code}">${s}</g>`
  const rear = r.custom.pose?.view === 'back'
  const [left, right] = arms
  const near = [1, 4, 6, 9, 10].includes(right.hand) ? -1 : 1
  const [x, y] = near === 1 ? right.shoulder : left.shoulder
  const sx = x * near - 9,
    sy = y - 12
  const bx = hips + 21,
    by = seated ? 211 : 219
  const floor = Math.max(...feet.map((f) => f.ankle[1])) + 18
  const side = (s: string) => g(`scale(${near} 1)`, s)
  const pin = (x: number, y: number, s: string) => g(`translate(${x} ${y})`, s)
  const shortHandles = straps('M-15 -6Q-15 -25 0 -25Q15 -25 15 -6', deep, 3.3)
  const shelf = ['XC449', 'XC450', 'XC451'].includes(code)
  const floorProp = ['XC459', 'XC460', 'XC463'].includes(code)
  let art = ''
  if (shelf || floorProp) {
    const bench =
      seated &&
      (visible(r, 'furniture')?.provides?.includes('bench') ||
        (!visible(r, 'furniture') && r.parts.legs === 7))
    const z = bench ? 270 : shelf ? 263 : floor
    const center = bench ? 93 : 116
    const base =
      ellipse(0, 0, 46, 5, shadow) +
      (shelf && !bench
        ? path(`M-39 0H39V6H-39ZM-28 6V${floor - z}H-32L-35 6ZM28 6V${floor - z}H32L35 6Z`, '#765443') +
          line('M-39 .45H39', '#deaf78', 2)
        : '')
    if (code === 'XC451')
      art =
        body('M-29 -24H29V0H-29Z') +
        path('M-29 -24L0 -6L29 -24Z', deep, gold, 1) +
        buckle(0, -7) +
        line('M-26 -21L-3 -7', cream, 1.08)
    else if (code === 'XC459')
      art =
        body('M-42 -7Q-42 -33 -26 -36H27Q43 -34 43 -7Q43 -1 35 0H-33Q-42 -1 -42 -7Z') +
        straps('M-20 -1L-17 -35Q-17 -53 -5 -53Q13 -54 15 -35L19 -1', '#8c4a2b', 5) +
        seam('M-29 -33Q-19 -25 -24 -1M36 -31Q24 -26 25 -1') +
        buckle(16, -29)
    else if (code === 'XC463')
      art =
        body(
          'M-29 -7Q-36 -23 -6 -37L-15 -49Q-2 -50 0 -41L18 -47L7 -35Q36 -26 31 -6Q30 2 0 0Q-22 2 -29 -7Z',
        ) +
        line('M-21 -17Q-6 -26 -3 -36L13 -17M-7 -35L5 -37', cream, 1.3, 0.68) +
        Array.from({ length: 11 }, (_, i) =>
          ellipse(i * 4 - 20, -8 - (i % 3) * 6, 1.4, 1.4, cream, 0.81),
        ).join('')
    else if (code === 'XC460')
      art =
        pin(0, -25, shortHandles) +
        body('M-34 -31H34L26 -1H-26Z') +
        Array.from({ length: 8 }, (_, i) =>
          line(`M${-26 - i} ${-i * 3.57 - 3}h${52 + 2 * i}`, deep, 1.06, 0.77),
        ).join('') +
        straps('M-15 -32V-22M15 -32V-22', deep, 4)
    else
      art =
        pin(0, -29, shortHandles) +
        body('M-23 -34H23L31 -1Q0 2 -31 -1Z') +
        seam('M-21 -30H21L26 -4H-26ZM-20 -27H20') +
        buckle(-14, -30) +
        buckle(14, -30)
    return { defs, back: wrap(side(pin(center, z, base + art))), front: '' }
  }
  if (code === 'XC452' || code === 'XC453') {
    const center = (left.shoulder[0] + right.shoulder[0]) * 0.5
    const pack = pin(
      center,
      136,
      body('M-46 5Q-44 -19 0 -19Q44 -19 46 5L49 73Q42 90 0 88Q-44 90 -49 73Z') +
        body('M-37 44Q-34 35 0 35Q34 35 37 44V74Q0 80 -37 74Z') +
        seam('M-31 45H31M-39 29Q-44 -11 0 -11Q44 -11 39 29') +
        buckle(24, 46),
    )
    const strapsFront = arms
      .map(({ shoulder: [x, y] }, i) => {
        const dir = i ? 1 : -1
        return (
          straps(
            `M${x - dir * 12} ${y - 12}Q${x - dir * 22} ${y + 5} ${x - dir * 5} ${y + 61}`,
            deep,
            8.5,
          ) + buckle(x - dir * 10, y + 44)
        )
      })
      .join('')
    return { defs, back: rear ? '' : pack, front: wrap(rear ? pack : strapsFront) }
  }
  if (code === 'XC457')
    art =
      straps(`M${-hips * 0.57} 204Q0 211 ${hips * 0.66} 201`, deep, 5.1) +
      pin(
        hips * 0.58,
        206,
        body('M-27 -5Q-4 -11 24 -6Q25 17 7 21Q-19 23 -27 -5Z') +
          seam('M-22 1Q2 -2 18 0') +
          buckle(14, -1),
      )
  else if (code === 'XC462')
    art = pin(
      hips - 6,
      204,
      line('M-8 1L5 23L10 21L-6 1', gold, 1.34) +
        body('M1 21H13C23 34 15 41 6 42Q-9 40 1 21Z') +
        path('M7 34C-5 33 1 24 7 31C11 22 18 32 7 34Z', '#f6b6ac', gold, 0.62) +
        line('M6 43L3 57M7 43L7 57M8 43L11 56', deep, 1.65) +
        buckle(7, 43),
    )
  else {
    const cross = code === 'XC447' || code === 'XC464'
    const chain = code === 'XC461'
    const reach = cross ? -(Math.abs((near === 1 ? left : right).shoulder[0]) - 8) : sx
    const strap = `M${bx - 19} ${by}Q${(reach + bx - 32) / 2} ${(sy + by) * 0.55} ${reach} ${sy}`
    const second = `M${reach} ${sy}Q${bx + 11} ${sy + 8} ${bx + 20} ${by}`
    art = straps(cross ? strap : strap + second, chain ? gold : deep, chain ? 2 : 3.72)
    let bag = ''
    if (cross) {
      bag =
        body('M-26 0Q0 -3 26 0V31Q25 37 20 37H-20Q-26 37 -26 31Z') +
        body('M-27 0H27V12Q27 18 20 18H-20Q-27 18 -27 12Z') +
        line('M-22 14H22', cream, 0.73, 0.84)
      if (code === 'XC464')
        for (const s of sides) bag += straps(`M${s * 16} 1V26`, deep, 5) + buckle(s * 16, 18)
      else bag += buckle(0, 17)
    } else if (chain)
      bag =
        body('M-20 1Q0 -2 20 1Q25 13 20 24Q0 27 -20 24Q-25 12 -20 1Z') +
        line('M-20 2H20', cream, 1.52) +
        buckle(-2, 0) +
        buckle(2, 0)
    else if (code === 'XC448')
      bag = body('M-23 -5Q-2 16 21 -5C41 41 -40 51 -23 -5Z') + seam('M-18 2Q1 19 19 2')
    else if (code === 'XC455')
      bag =
        body('M-22 1Q0 8 22 1Q31 34 20 47Q0 52 -20 47Q-32 33 -22 1Z') +
        straps('M-22 9Q-2 16 22 9M0 12L5 31M-2 12L-7 29', deep, 2) +
        buckle(0, 12)
    else
      bag =
        body('M-25 0H26L30 48Q-1 53 -30 48Z') +
        seam('M-23 4H23M-22 7L-26 45H25L22 6') +
        path('M-13 49Q-14 19 -18 11Q-9 28 -6 47M15 46Q23 29 16 15Q25 29 21 46', deep, 'none', 0, 0.25) +
        buckle(-19, 3) +
        buckle(19, 3)
    art += pin(bx, by, bag)
  }
  return { defs, front: wrap(side(art)), back: '' }
}
