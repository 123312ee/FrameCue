import {
  angle,
  limb,
  ellipse,
  from,
  g,
  line,
  path,
  pos,
  type Figure,
  type textile,
  type Limb,
  type Leg,
  type V,
} from './garment.ts'
import { contour } from './illustration-contour.ts'

const skinLine = '#a55f56'
const ivory = '#fff2da'

function bone(a: V, b: V) {
  return `${pos(a)} rotate(${angle(a, b)})`
}

export function bareArm({ shoulder, elbow, wrist }: Limb, rate: number, id: string) {
  const { outline, joint, turn, len, span, crease } = contour(
    shoulder,
    elbow,
    wrist,
    [11.3 * rate, 7.3 * rate, 4.75 * rate],
    [2.1 * rate, 2.42 * rate],
    true,
  )
  if (Math.abs(turn) > 122) {
    const paint = `url(#${id}skin)`
    return (
      limb(shoulder, elbow, 11.3 * rate, 7.9 * rate, paint, 1.4) +
      limb(elbow, wrist, 7.8 * rate, 4.75 * rate, paint, 2.23)
    )
  }
  const mark = turn > 0 ? -1 : 1
  return g(
    bone(shoulder, elbow),
    path(outline, `url(#${id}skin)`) +
      path(outline, `url(#${id}shoulder)`) +
      line(crease(0.85), skinLine, 0.65, 0.08) +
      ellipse(-2, len * 0.39, 7 * rate, len * 0.47, `url(#${id}sun)`, 0.51) +
      g(
        joint,
        ellipse(-1, span * 0.4, 5.4 * rate, span * 0.43, `url(#${id}sun)`, 0.58) +
          (Math.abs(turn) > 14
            ? g(
                `scale(${mark * rate} 1)`,
                path('M5 -4Q3 1 -2 2Q1 3 4 1Q5 -1 5 -4', skinLine, 'none', 0, 0.29) +
                  line('M3 4Q1 3 0 5', skinLine, 0.63, 0.32),
              )
            : ''),
      ),
  )
}

// The raised arm, hand on the knee and crossed-forearm poses have different
// silhouettes. A tapered palm crossfades into the wrist without round tips.
const relaxed =
  'M-4.6 -2Q-4.5 1 -6 4Q-7 8 -10 12C-11.5 15 -9.2 16 -7.4 13L-5.6 10L-5.8 16L-6.1 24C-6.1 27 -3.45 27.5 -3 25L-2.35 16L-2.3 27.5C-2.2 30.6 .45 30.7 .76 27.5L1.21 16L1.64 26C1.9 28.6 4.53 28.1 4.61 25L4.62 15L5.9 22C6.4 24.4 8.9 24.5 8.63 21.27L7.11 8C7.05 4.7 4.8 2.41 4.61 -2'
const openPalm =
  'M-4.5 -2C-4.7 6 -12 8 -15 13C-15 16 -11.6 15 -9.4 13L-6 11L-8 25C-8 28 -5 28.5 -4.6 25L-3 15L-2 28C-1.7 32 1.5 31 1.48 28L1.2 15L4.8 26.5C5.6 29 8.3 27.8 7.6 25L4.55 14.9L9.65 22C11 24.1 13 22.6 12 20L7.4 10Q5 4 4.6 -2'
const holding =
  'M-4.71 -2Q-6 3 -9 6C-12 11 -8 16 -5.5 15Q-3 18 -.5 16Q2 19.2 4 16Q9 16 8 10Q7.6 6 5 3L4.7 -2'
const support =
  'M-4.7 -2Q-7 3 -8 9Q-11 15 -7 17Q-5 19 -4 16L-3 13Q-1 20 5 22Q9.5 23 9 21Q14 21 13 18Q17 16 14 14L10 11Q7 8 5.7 5L4.7 -2'
const profile =
  'M-4.68 -2Q-5 4 -5.9 9Q-7 14 -8.3 20Q-9 23 -6 23L-4.3 19L-5.35 28C-5.6 31 -2.54 31 -2 28L-.54 21L-1.18 30C-1.5 33 .45 33 1.6 30L3.6 19L2.7 27C2.3 31 4.8 30 5.5 27L7.6 14Q8.1 7 4.6 -2'
const pocket = 'M-4.6 -2Q-6 5 -6 12L1 11Q2 14 5 15Q8 17 8 14L6 8Q5 4 4.6 -2'

export function handArt(
  { elbow, wrist, hand }: Limb,
  side: number,
  id: string,
  bench: boolean,
  rate: number,
) {
  if (hand === 8) return ''
  const braced = hand === 0 && bench && side > 0
  const twirl = [0, 146, 30, 61, 169, 104, 85, 92, 0, 167, -88, 16, 148, 124, 93][hand]
  if (braced) {
    const shape =
      'M-4.5 -2Q-4.6 5 -2 9Q3 14 10 14L17 14Q19 13 18 12Q21 12 21 10Q23 8 21 7L12 5L16 5Q20 4 16 3L8 2Q5 1 4.6 -2'
    return g(
      `${pos(wrist)} scale(${rate} 1)`,
      ellipse(9, 12, 18, 4.4, `url(#${id}contact)`, 0.78) +
        path(shape, `url(#${id}palm)`) +
        line(shape, skinLine, 0.58, 0.71) +
        line('M9 9L18 12M10 7L21 10M12 5L7 5', skinLine, 0.59, 0.61) +
        ellipse(9, 7, 6, 3, `url(#${id}sun)`),
    )
  }
  const direction = hand === 0 || hand === 9 ? angle(elbow, wrist) : side * twirl
  const grip = hand === 6 || hand === 12
  const palm = [7, 14].includes(hand)
  const resting = [0, 10].includes(hand)
  const silhouette =
    hand === 2
      ? pocket
      : grip
        ? holding
        : palm
          ? support
          : resting
            ? profile
            : hand === 4
              ? openPalm
              : relaxed
  let fingers = path(silhouette, `url(#${id}palm)`) + line(silhouette, skinLine, 0.58, 0.69)
  if (grip) {
    fingers +=
      line('M-6.1 10Q-7 14 -5.5 15M-1.6 10Q-3 14 -.5 16M3.2 10Q2.4 13 4 16', skinLine, 0.69, 0.72) +
      path(
        'M-4.9 1Q-9 3 -10 8Q-11.5 11 -9 11L-4 7Q-.2 9 1.7 8Q3 5 -4.9 4',
        `url(#${id}palm)`,
        skinLine,
        0.54,
      ) +
      ellipse(-0.9, 6.6, 1.66, 0.81, ivory)
  } else if (palm) {
    fingers += line('M-1 9Q3 16 9 21M2 8Q6 14 13 18M6 8Q9 13 14 14', skinLine, 0.72, 0.66)
  } else if (hand === 2) {
    fingers +=
      line('M-11.5 12L5 8', '#211e27', 2.19, 0.71) +
      line('M-11.5 13L4 9', ivory, 0.91, 0.66) +
      ellipse(6.7, 13.7, 0.74, 1.55, ivory)
  } else if (hand === 4) {
    fingers += line('M-7 10Q-3 8 -1 5M-4 14Q0 12 4 14', skinLine, 0.68, 0.48)
  } else {
    fingers += line('M-3 8Q-1 4 -2 .8M1 10L0 4', ivory, 0.75, 0.56)
    const nails = resting
      ? [
          [-3.54, 28],
          [0.19, 30.1],
          [4, 26.9],
        ]
      : [
          [-4.5, 24.46],
          [-0.65, 27.52],
          [3.1, 25.62],
          [7, 21.42],
        ]
    for (const [x, y] of nails)
      fingers +=
        ellipse(x, y, 0.99, 1.13, '#e9ac9a') + ellipse(x - 0.1, y - 0.61, 0.55, 0.67, ivory, 0.68)
  }
  const reach = hand === 1 || hand === 11 ? 0.84 : hand === 5 ? 0.77 : hand === 3 ? 0.85 : 1
  return g(
    `${pos(wrist)} rotate(${direction}) scale(${side * rate} ${reach})`,
    ([3, 5, 11, 13].includes(hand) ? ellipse(1, 14, 10, 20, `url(#${id}contact)`, 0.54) : '') + fingers,
  )
}

export function legArt(
  { hip, knee, ankle }: Leg,
  fit: Figure,
  color: string,
  id: string,
  covered: boolean,
  split: boolean,
  hosiery: number,
  side: number,
  weave: ReturnType<typeof textile>,
) {
  const { calf, thigh } = fit
  const shape = contour(
    hip,
    knee,
    ankle,
    [(split ? 21 : 22) * thigh, (covered ? 17 : 11.3) * calf, (covered ? 14.8 : 6.86) * calf],
    [3.1 * thigh, (covered ? 1.1 : 7.47) * calf],
    true,
  )
  const { outline, len, span, joint, crease } = shape
  const shadow = `url(#${id}shade)`,
    light = `url(#${id}sun)`
  let body = path(outline, color)
  if (covered) {
    const strip = `M${-14 * calf} -14h${28 * calf}V0h${-28 * calf}Z`
    const trim = weave.overlay(strip, 'hem')
    body += weave.surface(shape, 'bottom') + (trim ? g(joint, g(`translate(0 ${span})`, trim)) : '')
    return g(
      bone(hip, knee),
      body + line(crease(0.75), '#011334', 1.09, 0.13) + line(crease(-0.4), ivory, 0.78, 0.26),
    )
  }
  if (hosiery) {
    if (hosiery === 2) for (let i = -3; i <= 3; i++) body += line(crease(i / 4), '#bcae92', 0.73, 0.66)
    if (hosiery === 5) body += path(outline, `url(#${id}dots)`)
    if (hosiery === 6) {
      let lace = ''
      for (let k = 0; k < 4; k++) {
        const y = span * (0.08 + k * 0.19)
        lace += g(
          `translate(4 ${y}) scale(.73 ${span / 112})`,
          line('M.3 0Q-6 6 0 12Q5 16 0 22', '#ded1ca', 0.73, 0.79) +
            path('M-1 10Q-11 1 -6 10Q-3 12 -1 10M0 11Q6 -3 6 7Q7 11 0 11', '#ede1de', 'none', 0, 0.61) +
            ellipse(0.35, 12, 1.42, 1.42, '#fff6d4', 0.82),
        )
      }
      body += g(joint, g(`scale(${side * calf} 1)`, lace))
    }
    if ([1, 4, 7].includes(hosiery)) body += line(crease(-0.36), ivory, 1.7, 0.19)
    return g(bone(hip, knee), body)
  }
  const volume =
    ellipse(-2, len * 0.37, 10 * thigh, len * 0.58, light, 0.53) +
    g(
      joint,
      ellipse(0, 1, 9 * calf, 18 * calf, shadow, 0.41) +
        ellipse(-1, -3, 8 * calf, 9 * calf, light, 0.67) +
        ellipse(-1, span * 0.39, 9 * calf, span * 0.5, light, 0.68) +
        path(`M${-9 * calf} 3Q0 16 ${7 * calf} 5Q0 14 ${-9 * calf} 3`, '#a1605d', 'none', 0, 0.17),
    )
  return g(bone(hip, knee), body + volume)
}

export function ankleSock({ knee, ankle }: Leg, rate: number, hosiery: number, id: string) {
  const tall = hosiery === 9
  const edge = from(knee, ankle, tall ? 0.56 : 0.8)
  const h = Math.hypot(edge[0] - ankle[0], edge[1] - ankle[1])
  const w = tall ? 13 : 9.6
  const shade = tall ? '#706e7c' : '#c8b6a4'
  const stripe = hosiery === 10 ? '#2c4660' : shade
  const d = `M${-w} 0Q0 2 ${w} 0Q8.5 ${h * 0.6} 8.2 ${h}Q0 ${h + 4} -8.2 ${h}Q-8.5 ${h * 0.6} ${-w} 0Z`
  let out =
    path(d, tall ? '#9697a2' : `url(#${id}white)`, shade, 0.44) +
    line(`M${-w} -.7Q0 1.9 ${w} -.7`, stripe, 1.66) +
    line(`M${-w} 3Q0 5 ${w} 3`, stripe, hosiery === 10 ? 1.7 : 0.76, 0.88)
  for (let i = -3; i <= 3; i++) out += line(`M${i * w * 0.22} 4L${i * 1.84} ${h - 3}`, shade, 0.52, 0.49)
  if (hosiery === 8)
    out += line('M-9.8 0Q-8 -4 -6 0Q-4 -4 -2 0Q0 -4 2 0Q4 -4 6 0Q8 -4 9.8 0', ivory, 1.86)
  return g(`${bone(edge, ankle)} scale(${rate} 1)`, out)
}
