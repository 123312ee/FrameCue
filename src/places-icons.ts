import {
  at,
  dot,
  ellipse,
  glass,
  group,
  halo,
  ink,
  line,
  path,
  rect,
  repeat,
  roof,
  shadow,
  sky,
  spot,
  wash,
} from './places-draw.ts'

// The origin is a contact point on the floor. Each symbol is drawn 100 units
// tall, except for thin elements such as a distant flock. Negative scales in
// the score turn a symbol to face the opposite direction.
const sunfruit = (c: string) =>
  repeat(6, (i) => dot([-24, 27, 4, 18, -16, -21][i], [-49, -67, -79, -44, -85, -71][i], 4, c))
const canopy = (c: string, f: string) =>
  path('M1-75 13-57 29-72 14-48 8-4 1 0 -5-39 -23-67 -7-55Z', 'k') +
  path('M4-48 9-20 6-1 -8 0 -4-40 -17-50Z', 'd') +
  path(
    'M-36-41C-53-52-42-72-32-73C-36-89-13-93-7-91C4-111 27-99 30-83C50-84 50-58 42-56C44-44 30-33 21-37C13-29 0-33-5-40C-14-32-25-34-36-41',
    c,
  ) +
  path(
    'M-36-41C-45-49-48-65-32-73C-22-70-31-55-12-60C-4-51 3-54 13-58Q20-47 39-62Q37-32 16-39Q5-30-9-43Q-21-31-36-41Z',
    'd',
    0.36,
  ) +
  sunfruit(f)
const boughs = repeat(6, (i) =>
  group(
    'rotate(' + (-60 + 24 * i) + ' 0 -35)',
    path('M0-35Q-15-63 3-88Q11-53 0-35', 'g') + line('M0-36V-80', 'd', 1, 0.45),
  ),
)
const pine =
  path('M0-100 19-63 12-65 29-40 18-41 34-15H-35L-17-42 -29-41 -12-66 -19-63Z', 'd') +
  path('M0-100 2-68 11-54 -3-57 4-39 -11-42 1-15H-35L-17-42 -29-41 -12-66 -19-63Z', 'g') +
  rect(-3, -16, 7, 16, 'k')
const stone =
  path('M-58-4 -45-40 -41-73 -15-95 29-87 42-54 63-9 41 0H-37Z', 'b') +
  path('M-44-73 -15-95 29-87 8-72Z', 'l') +
  path('M15-75 29-87 57-13 47-2H-17L2-34Z', 'd') +
  line('M-24-66 -15-47 -21-33', 'i', 1.4, 0.6)
const top = rect(-57, -60, 114, 6, 'k', 1) + rect(-57, -61, 114, 2, 'l')
const pot =
  path('M-21-32H21L15 0H-15Z', 'k') +
  rect(-24, -35, 48, 7, 'a', 1) +
  path('M-18-28H-8L-6-1H-13Z', 'l', 0.35)
const shade =
  path('M-47-85H47L57-57H-57Z', 'a') +
  repeat(6, (i) => rect(-57 + i * 19, -59, 19, 10, i % 2 ? 'w' : 'a', 4)) +
  repeat(3, (i) => path(`M${-33 + i * 32}-85h14l${(i - 1) * 7} 27h-19Z`, 'w'))
const beam = rect(-4, -96, 8, 96, 'k') + rect(-4, -96, 2, 92, 'l')
const seat = (w: number) => shadow(w) + rect(-w + 12, -24, 6, 24, 'i') + rect(w - 18, -24, 6, 24, 'i')
const panel = (c: string) => rect(-40, -100, 80, 100, c) + rect(-37, -98, 74, 98, 'l', 2, 0.16)
const shelf = repeat(3, (j) =>
  at(
    0,
    -29 * j,
    rect(-46, -30, 92, 4, 'k') +
      repeat(10, (i) =>
        rect(
          -41 + 8 * i,
          -24 + ((i * 7 + j * 3) % 11),
          7,
          23 - ((i * 7 + j * 3) % 11),
          ['d', 'l', 'm', 'a', 'k'][(i * 7 + j) % 5],
          0.5,
        ),
      ),
  ),
)
const vase =
  path('M-13-95H14Q9-72 22-51T13 0H-14Q-40-36-22-51T-13-95Z', 'l') +
  ellipse(0, -95, 14, 4, 'd') +
  path('M7-86Q7-58 18-47Q30-26 9 0H-1Q19-38 7-51L4-85Z', 'k', 0.45) +
  line('M-27-34Q-12-24 27-32M-27-30Q-12-19 26-27', 'a', 3)
const bottles = repeat(5, (i) =>
  at(
    i * 16 - 32,
    -1,
    rect(-7, -34, 14, 34, i % 2 ? 'g' : 'd', 5) +
      rect(-3, -48, 6, 20, i % 2 ? 'g' : 'd', 2) +
      rect(-7, -25, 14, 12, 'l'),
    0.8 + (i % 3) * 0.23,
  ),
)
const paper =
  rect(-28, -100, 56, 89, 'i') +
  rect(-25, -97, 50, 83, 'l') +
  dot(8, -76, 9, 'a') +
  path('M-24-23V-54L-12-67 23-42V-23Z', 'm') +
  path('M-24-23V-38L24-67V-23Z', 'd')
const led =
  rect(-50, -91, 100, 87, ink, 15) + rect(-45, -86, 90, 73, 'm', 10) + rect(-41, -82, 82, 64, glass, 9)
const timber =
  path('M-52-56L0-89 52-56V0H-52Z', 'l') +
  rect(12, -38, 25, 38, 'k') +
  rect(-42, -35, 35, 22, 'd') +
  line('M-25-35V-13M-42-24H-7', 'b', 2) +
  path('M-62-57 0-98 62-57 55-50 0-85 -55-50Z', roof)
const gate =
  rect(-37, -73, 8, 73, 'a') +
  rect(29, -73, 8, 73, 'a') +
  rect(-47, -74, 94, 7, 'k') +
  rect(-29, -64, 58, 5, 'a') +
  path('M-61-94Q-39-82-13-92L0-100 13-92Q38-80 61-94L48-74H-48Z', 'i') +
  line('M-58-92Q0-69 58-92', 'l', 2, 0.6)
const roadWheel = dot(0, 0, 20, 'i') + dot(0, 0, 16, 'l') + dot(0, 0, 12, 'm') + dot(0, 0, 6, 'd')
const lightbulb = dot(0, 0, 34, halo) + dot(0, 0, 8, 'y')
const glazed =
  path('M-25-80Q-14-102 0-99Q16-102 25-80L25-25Q20-8 0-7Q-18-8-25-25Z', 'a') +
  rect(-10, -99, 20, 4, 'k') +
  rect(-9, -7, 18, 4, 'k') +
  ellipse(0, -48, 32, 62, halo) +
  repeat(6, (i) => line('M-24 ' + (-78 + i * 10) + 'q24 6 48 0', 'k', 1, 0.7))
const lamp =
  beam + rect(-13, -5, 26, 5, 'i', 2) + path('M-11-100H11L19-72H-19Z', 'l') + dot(0, -77, 32, halo)
const symbols: Record<string, string> = {
  net:
    rect(-172, -98, 344, 55, 'i', 0, 0.21) +
    line('M-173 0V-100H173V0', 'd', 6) +
    repeat(5, (i) => rect(-171, -92 + 11 * i, 342, 1, 'l')) +
    repeat(35, (i) => rect(-169 + i * 10, -99, 1, 56, 'l')) +
    rect(-175, -103, 350, 7, 'w'),
  boxing:
    rect(-153, -112, 14, 114, 'a', 7) +
    rect(138, -112, 14, 114, 'a', 7) +
    repeat(3, (i) => rect(-147, -97 + i * 32, 291, 5, i === 1 ? 'l' : 'a', 2)),
  ping:
    shadow(113) +
    line('M-87 0V-72H86V0M-82 0 56-71M83 0 -55-70', 'd', 6) +
    path('M-114-69 -78-96H73L112-69Z', 'd') +
    line('M-111-69 -76-95H71L110-69H-111M0-68V-94', 'l', 2) +
    rect(-95, -97, 190, 17, 'i', 0, 0.63) +
    rect(-99, -99, 197, 2, 'l'),

  pine,
  tree: canopy('g', 'l'),
  orange: canopy('g', 'a'),
  blossom: canopy('m', 'w'),
  leaves: canopy('a', 'l'),
  fir:
    pine +
    path(
      'M0-100 13-75 3-81 -3-76 -12-75Z M-12-64 -4-55 4-60 24-46 -21-47Z M-16-41 16-40 23-31 6-34 -4-29 -21-33Z',
      'w',
    ),
  cypress: shadow(16) + beam + ellipse(0, -58, 14, 46, 'd') + ellipse(-4, -62, 7, 39, 'g'),
  palm:
    path('M-21 0Q-14-47-3-82H5Q-10-49-9 0Z', 'k') +
    repeat(8, (i) =>
      group(
        'rotate(' + (-117 + i * 33) + ' 0 -79)',
        path('M1-80Q7-105 41-109L25-101 32-100 16-91 21-89Z', i % 2 ? 'g' : 'd'),
      ),
    ),
  bamboo: repeat(4, (i) =>
    at(
      -20 + i * 11,
      0,
      rect(0, -103, 5, 103, 'g') +
        repeat(5, (j) => rect(-1, -19 * j - 13, 6, 1, 'l')) +
        path('M0-36Q-5-61-16-55L0-47Q12-68 23-61L3-52V-76L14-87 5-85Z', 'd'),
    ),
  ),
  bush: at(0, 30, canopy('g', 'l'), 1.3),
  plant: shadow(25) + boughs + pot,
  reeds: repeat(7, (i) =>
    at(
      11 * i - 32,
      1,
      group(
        'rotate(' + (-20 + i * 6) + ')',
        line('M0 0Q4-25 0-75', 'g', 3) +
          ellipse(0, -83, 3, 13, 'k') +
          path('M0 0Q-23-48-9-57L1-23Q24-56 19-68L13-19Z', 'g'),
      ),
      0.6 + ((i * 7) % 6) / 10,
    ),
  ),
  flowers: repeat(6, (i) =>
    at(
      13 * i - 34,
      0,
      group(
        'rotate(' + (-14 + i * 6) + ')',
        line('M0 0Q-2-48 0-76', 'g', 2) +
          dot(0, -76, 13, i % 2 ? 'a' : 'l') +
          dot(1, -76, 6, 'y') +
          path('M0-23Q6-56 19-49Q17-30 0-23', 'g'),
      ),
      0.6 + (i % 3) * 0.25,
    ),
  ),
  lotus:
    ellipse(0, -31, 91, 12, 'd') +
    line('M0-29V-51', 'g', 4) +
    repeat(5, (i) =>
      group(
        'rotate(' + (-50 + i * 25) + ' 0 -49)',
        path('M0-49Q-15-69 0-97Q18-72 0-49', i % 2 ? 'a' : 'l'),
      ),
    ),
  stone,
  cliff: at(-39, 2, stone, 0.77) + stone + at(49, 2, stone, 0.62),
  birds: line(
    'M-71-63q10-6 19 5q4-15 19-15M-8-80q14-7 25 6q6-18 26-19M24-44q8-1 14 8q7-11 16-10',
    'd',
    2,
  ),
  falls:
    stone +
    path('M-29-84L18-84Q8-46 28-5H-22Z', 'l') +
    line('M-18-80V-13M2-79Q-3-57 9-22', 'm', 2) +
    ellipse(7, -5, 52, 6, 'l'),
  arch:
    shadow() +
    path('M-50 0V-61A50 46 0 0 1 50-61V0H30V-57A30 27 0 0 0-30-57V0Z', 'k') +
    line('M-46-1V-61A46 41 0 0 1 46-61V-2', 'l', 4, 0.54) +
    rect(-56, -61, 31, 7, 'b') +
    rect(25, -61, 31, 7, 'b'),
  bridge:
    path('M-120 0Q0-141 120 0H93Q0-103-93 0Z', 'k') +
    line('M-119-21Q0-172 119-21', 'd', 5) +
    repeat(7, (i) => rect(-92 + i * 30, -97 + Math.round((i - 3) ** 2 * 5.5), 4, 29, 'd')),
  fence:
    repeat(6, (i) => rect(-77 + 30 * i, -94, 6, 94, 'k')) +
    rect(-85, -97, 170, 8, 'd', 3) +
    rect(-85, -98, 170, 2, 'l') +
    rect(-82, -37, 164, 4, 'd'),
  rail:
    rect(-90, -97, 180, 5, 'i') +
    rect(-90, -97, 180, 2, 'l') +
    line('M-80 0V-96M0 0V-96M80 0V-96M-87-55H88M-87-35H88', 'd', 3),
  buoy:
    ellipse(0, -5, 41, 4, 'l', 0.6) +
    rect(-3, -94, 6, 70, 'i') +
    dot(0, -85, 8, 'a') +
    path('M-28-6 -9-54H9L28-6Z', 'a') +
    rect(-17, -36, 34, 10, 'l'),
  light:
    ellipse(0, -4, 34, 5, 'd') +
    path('M-22-5 -10-75H10L22-5Z', 'w') +
    path('M-14-49H14L18-28H-18Z', 'a') +
    rect(-5, -20, 10, 16, 'd') +
    rect(-10, -88, 20, 14, 'y') +
    rect(-14, -76, 28, 4, 'i') +
    path('M-15-88 0-100 15-88Z', 'a') +
    dot(0, -82, 29, halo),
  sail:
    ellipse(0, -1, 78, 3, 'l', 0.6) +
    path('M-58-18H56L40-4H-39Z', 'a') +
    rect(-2, -100, 3, 85, 'd') +
    path('M-5-98V-22H-46Z', 'w') +
    path('M4-82 42-22H4Z', 'l'),
  junk:
    ellipse(0, -2, 80, 4, 'l') +
    path('M-71-27Q0-13 72-28L41-5H-46Z', 'k') +
    rect(-21, -98, 3, 77, 'd') +
    path('M-35-99Q2-98 24-76L13-29H-39Z', 'a') +
    line('M-35-79H24M-37-62H20M-37-43H16', 'k', 2),
  boat:
    ellipse(0, -3, 129, 4, 'l', 0.62) +
    path('M-102-41Q2-19 103-44L75-10Q0 4-73-9Z', 'k') +
    path('M-60-32V-55H38L64-31Z', 'l') +
    rect(-54, -51, 30, 17, 'd') +
    rect(-18, -51, 32, 17, 'd') +
    rect(-58, -64, 103, 9, 'a') +
    line('M-12-64V-97', 'd', 3) +
    path('M-10-96H25L1-85Z', 'a'),
  wind:
    timber +
    repeat(4, (i) =>
      group(
        'rotate(' + (i * 90 + 32) + ' 0 -72)',
        rect(-3, -125, 9, 54, 'a') + rect(-4, -131, 13, 35, 'l'),
      ),
    ) +
    dot(0, -72, 7, 'd'),
  hut: timber,
  tent:
    path('M-84 0 -19-91 24-91 91 0Z', 'm') +
    path('M-84 0 -19-91 39 0Z', 'l') +
    path('M-38 0 -19-91 -6 0Z', 'i') +
    line('M-95 0 -17-95M39 0 -20-98', 'k', 3),
  pagoda:
    rect(-19, -86, 38, 86, 'a') +
    repeat(3, (i) =>
      at(
        0,
        -i * 27,
        path('M-49-39Q-22-26 0-50Q27-28 49-39L39-22H-39Z', 'i') + rect(-18, -20, 36, 5, 'l'),
        1 - i * 0.13,
      ),
    ) +
    rect(-2, -99, 4, 35, 'i'),
  gate,
  door:
    panel('k') +
    rect(-32, -93, 64, 85, 'd') +
    repeat(6, (i) => rect(-28 + i * 10, -92, 5, 80, 'k')) +
    dot(21, -41, 4, 'y'),
  stairs: repeat(
    6,
    (i) =>
      rect(-75 - i * 8, -96 + i * 16, 150 + i * 16, 16, 'b') +
      rect(-75 - i * 8, -96 + i * 16, 150 + i * 16, 5, 'l'),
  ),
  tower:
    panel('d') +
    repeat(5, (i) =>
      at(
        0,
        -87 + i * 16,
        repeat(5, (j) => rect(-33 + j * 14, -4, 8, 11, i === j ? 'y' : 'b', 0, 0.75)),
      ),
    ),
  clock:
    rect(-16, -87, 32, 87, 'k') +
    path('M-23-70 0-101 23-70Z', 'd') +
    dot(0, -57, 12, 'l') +
    line('M0-64V-57L7-54', 'i', 2) +
    rect(-5, -35, 10, 35, 'd', 3),
  mast:
    line('M-29 0 0-103 29 0M-23-23H23L-13-55H13L0-80M-37-64H37M-29-80H29', 'i', 4) +
    line('M-110-63Q-65-38-36-64M37-64Q72-40 110-64', 'd', 2),
  balloon:
    ellipse(0, -65, 33, 35, 'a') +
    ellipse(0, -65, 18, 35, 'l') +
    ellipse(0, -65, 8, 35, 'a') +
    line('M-14-32 -7-13H7L14-32', 'k', 2) +
    rect(-10, -15, 20, 15, 'k'),

  bus:
    shadow(103) +
    rect(-98, -96, 196, 87, 'a', 11) +
    rect(-95, -77, 190, 42, 'i', 6) +
    repeat(6, (i) => rect(-89 + 30 * i, -73, 26, 32, sky, 3)) +
    rect(-95, -32, 190, 6, 'l') +
    at(-61, -17, roadWheel, 0.82) +
    at(63, -17, roadWheel, 0.82) +
    dot(93, -26, 6, 'y'),
  car:
    shadow(125) +
    path('M-117-51L-62-58 -27-91H55L89-58 123-52V-17H-117Z', 'a') +
    path('M-49-59 -24-84H11V-59ZM17-58V-84H51L75-58Z', sky) +
    rect(-111, -34, 226, 4, 'l') +
    at(-73, -19, roadWheel) +
    at(69, -19, roadWheel) +
    dot(111, -42, 7, 'y'),
  bike:
    shadow(98) +
    line('M-90-28a29 29 0 1 0 58 0a29 29 0 1 0-58 0M32-28a29 29 0 1 0 58 0a29 29 0 1 0-58 0', 'i', 4) +
    line('M-61-28H-1L41-73H-18L-61-28M-1-28 -24-85M61-28 31-96H51', 'a', 5) +
    line('M-38-89H-10', 'd', 8),
  wheel:
    line('M-20 0 0-59 20 0M-43-59a43 43 0 1 0 86 0a43 43 0 1 0-86 0', 'd', 3) +
    repeat(10, (i) =>
      group(
        'rotate(' + i * 36 + ' 0 -59)',
        line('M0-59V-101', 'd', 1.2) + dot(0, -101, 5, i % 2 ? 'a' : 'y'),
      ),
    ) +
    dot(0, -59, 7, 'a'),
  signal:
    beam +
    rect(-9, -99, 18, 48, 'i', 5) +
    dot(0, -88, 6, 'a') +
    dot(0, -76, 5, 'k') +
    dot(0, -63, 6, 'g'),
  post: beam + rect(-12, -100, 24, 10, 'd') + rect(-13, -8, 26, 8, 'i') + rect(-8, -92, 16, 3, 'l'),
  mailbox:
    shadow(32) +
    rect(-17, -76, 34, 76, 'a', 5) +
    path('M-23-73Q0-119 23-73Z', 'a') +
    rect(-25, -79, 50, 6, 'k') +
    rect(-12, -62, 24, 6, 'i') +
    rect(-10, -47, 20, 14, 'l'),
  sign:
    beam +
    path('M-40-93H29L44-81 29-68H-40Z', 'd') +
    path('M40-62H-29L-44-50 -29-36H40Z', 'a') +
    line('M-26-81H25M-22-49H31', 'l', 3),
  board:
    shadow(46) +
    path('M-32 0 -19-98H23L38 0Z', 'k') +
    path('M-31 0 -31-97H29L21-23H-26Z', 'd') +
    line('M-19-79H11M-18-72H8M-6-48H11', 'l', 2) +
    dot(-14, -48, 7, 'a'),
  stall:
    rect(-52, -36, 104, 36, 'k') +
    rect(-52, -42, 104, 8, 'l') +
    line('M-46-42V-80M46-42V-80', 'd', 5) +
    at(0, -14, shade) +
    repeat(7, (i) => dot(-39 + 13 * i, -47, 7, i % 2 ? 'a' : 'g')),
  shop:
    panel('l') +
    rect(-33, -72, 66, 72, 'd') +
    rect(-29, -67, 27, 37, sky) +
    rect(3, -67, 26, 63, glass) +
    shade,
  cart:
    rect(-56, -48, 112, 32, 'm', 4) +
    rect(-61, -55, 119, 9, 'l') +
    at(55, -56, beam, 0.45) +
    at(-57, -54, beam, 0.45) +
    at(0, -31, shade, 0.85) +
    at(-39, -15, roadWheel, 0.72) +
    at(37, -15, roadWheel, 0.72),
  umbrella:
    beam +
    path('M-86-52Q-69-98 0-99Q65-98 86-52Z', 'a') +
    path('M-57-52Q-42-91 0-99Q-21-77-27-52ZM57-52Q42-91 0-99Q21-77 27-52Z', 'l') +
    line('M-86-52H86', 'i', 2),
  lantern: glazed,
  festoon:
    path('M-110-98Q0-12 110-98V-95Q0-10-110-95Z', 'd') +
    repeat(7, (i) => at(-90 + i * 30, -25 - 3.1 * (i - 3) ** 2, glazed, 0.36)),
  streetlight:
    beam +
    rect(-9, -14, 18, 14, 'i') +
    line('M0-82Q0-109 26-96L31-87', 'd', 5) +
    at(31, -83, lightbulb) +
    path('M20-84Q32-102 43-84Z', 'i'),
  feather:
    repeat(11, (i) => at(i * 22 - 109, -71 + Math.floor(38 * Math.sin(i * 0.31)), lightbulb, 0.71)) +
    line('M-120-78Q0-2 120-78', 'i', 1.5),
  parasol:
    beam +
    path('M-72-66Q-15-89 0-100Q22-87 72-66Z', 'a') +
    repeat(7, (i) => line('M0-98L' + (i * 20 - 60) + '-67', 'k', 1)) +
    rect(-70, -66, 140, 5, 'k'),
  bench:
    seat(104) +
    rect(-104, -37, 208, 14, 'k', 3) +
    rect(-110, -39, 218, 5, 'l') +
    line('M-92-39V-95M92-39V-95', 'i', 6) +
    repeat(3, (i) => rect(-105, -97 + 18 * i, 210, 13, 'k', 2)),
  table:
    shadow(75) +
    line('M-66 0 -56-92H57L67 0', 'k', 8) +
    rect(-78, -100, 156, 13, 'k', 3) +
    rect(-78, -100, 156, 5, 'l', 2),
  desk:
    shadow(77) +
    rect(-73, -95, 47, 95, 'k', 3) +
    line('M68 0V-91', 'i', 7) +
    rect(-81, -100, 162, 10, 'k', 2) +
    rect(-81, -100, 162, 3, 'l') +
    repeat(3, (i) => rect(-68, -84 + 26 * i, 37, 22, 'd', 1) + rect(-54, -78 + 26 * i, 9, 2, 'l')),
  round:
    shadow(68) +
    ellipse(0, -6, 37, 7, 'd') +
    rect(-5, -97, 10, 95, 'd') +
    ellipse(0, -87, 74, 15, 'k') +
    ellipse(0, -91, 74, 14, 'l'),
  stool:
    shadow(46) +
    line('M-36 0 -17-86H23L37 0M-23-39H32', 'k', 7) +
    ellipse(0, -86, 44, 11, 'k') +
    ellipse(0, -91, 44, 10, 'l'),
  chair:
    seat(44) +
    path('M-34-90Q-13-111 23-94L28-55Q29-39 44-41V-29H-32Z', 'k') +
    rect(-21, -87, 35, 38, 'm', 11) +
    ellipse(5, -38, 39, 9, 'l'),
  couch:
    seat(110) +
    rect(-103, -94, 206, 77, 'd', 19) +
    rect(-95, -93, 95, 62, 'm', 12) +
    rect(1, -93, 94, 62, 'm', 12) +
    rect(-91, -54, 182, 29, 'l', 13) +
    rect(-112, -64, 38, 45, 'm', 13) +
    rect(71, -64, 38, 45, 'm', 13) +
    group('rotate(-19)', rect(-54, -94, 43, 43, 'a', 9)),
  arm:
    seat(59) +
    rect(-55, -94, 102, 77, 'd', 21) +
    rect(-55, -98, 97, 67, 'm', 22) +
    rect(-40, -47, 76, 27, 'l', 12) +
    rect(-64, -60, 28, 43, 'm', 11) +
    rect(36, -60, 28, 43, 'm', 11),
  bed:
    shadow(128) +
    rect(-111, -95, 222, 91, 'k', 11) +
    rect(-101, -83, 94, 50, 'l', 14) +
    rect(7, -83, 94, 50, 'l', 14) +
    rect(-119, -49, 238, 47, 'd', 9) +
    rect(-123, -58, 246, 45, 'w', 12) +
    path('M-115-54H123V-9H-92Q-90-43-115-54Z', 'm') +
    rect(-112, -55, 231, 9, 'l', 4),
  mat:
    ellipse(0, -33, 104, 35, 'a', 0.74) +
    ellipse(0, -34, 94, 31, 'm') +
    ellipse(0, -34, 75, 23, 'l', 0.61),
  tub:
    shadow(105) +
    rect(-85, -21, 14, 21, 'd') +
    rect(72, -21, 14, 21, 'd') +
    path('M-119-84H119Q117-16 68-14H-66Q-110-15-119-84Z', 'l') +
    ellipse(0, -84, 119, 15, 'w') +
    ellipse(0, -86, 109, 11, 'm') +
    line('M-76-83V-103Q-77-114-62-111L-59-96', 'k', 6),
  cabinet:
    panel('k') +
    repeat(4, (i) => rect(-36, -96 + 23 * i, 72, 21, 'm') + rect(-6, -93 + 23 * i, 12, 3, 'l')),
  mirror:
    rect(-34, -100, 68, 100, 'k', 32) +
    rect(-30, -96, 60, 92, 'b', 30) +
    rect(-29, -96, 59, 92, glass, 29) +
    line('M-24-46 20-72M-23-39 13-58', 'w', 1.6, 0.62),
  looking:
    dot(0, -50, 50, 'k') +
    dot(0, -50, 46, 'b') +
    dot(0, -50, 46, glass) +
    line('M-39-41 23-76M-35-30 27-65', 'w', 2, 0.69),
  drape:
    path('M-35-99H34Q4-56 39 0L-40-4Q-27-58-35-99Z', 'l', 0.85) +
    path('M-17-99Q-31-26-23-4L-8-2Q-21-41-7-99ZM12-99Q-9-30 17-3H27Q-1-58 22-99Z', 'k', 0.26),
  screen: repeat(3, (i) =>
    at(
      -37 + 37 * i,
      0,
      rect(-19, -97, 39, 98, 'k') +
        rect(-17, -95, 34, 88, 'l') +
        repeat(5, (j) => rect(-17, -78 + j * 15, 34, 2, 'k')) +
        rect(-1, -95, 2, 88, 'k'),
    ),
  ),
  lamp,
  pendant:
    line('M0-103V-30', 'i', 2) +
    at(0, -26, lightbulb) +
    path('M-32-21Q-19-63 0-50Q19-63 32-21Z', 'd') +
    ellipse(0, -22, 32, 4, 'y'),
  softbox:
    line('M-27 0 0-25 27 0M0-25V-96', 'i', 3) +
    path('M-34-84 -11-99 16-95 34-73 23-48 0-39 -25-47 -34-63Z', 'i') +
    ellipse(-4, -71, 26, 28, 'l') +
    ellipse(-4, -71, 23, 25, 'w'),
  boxes:
    rect(-58, -60, 57, 59, 'k') +
    rect(-55, -58, 50, 52, 'm') +
    rect(-1, -42, 54, 41, 'l') +
    rect(-11, -99, 51, 58, 'k') +
    rect(13, -99, 8, 54, 'f') +
    rect(-31, -58, 6, 49, 'l'),
  shelf: panel('d') + shelf + rect(-45, -93, 90, 4, 'k'),
  vase,
  bottles,
  painting: paper,
  print:
    rect(-58, -90, 116, 82, 'i') +
    rect(-56, -88, 112, 78, 'l') +
    dot(-25, -55, 21, 'a') +
    path('M-53-16V-23L19-69 53-44V-16Z', 'm') +
    path('M-53-15 53-39V-15Z', 'd'),
  rack:
    line('M-60 0V-94H60V0', 'i', 4) +
    repeat(4, (i) =>
      at(
        -36 + i * 24,
        0,
        line('M0-94V-84L-13-77H13L1-83', 'k', 2) +
          path('M-11-79H11L21-54 12-50V-13H-13V-54L-19-52Z', ['d', 'a', 'l', 'k'][i]),
      ),
    ),
  easel: line('M-42 0 2-98 42 0M0-97V0', 'k', 5) + at(0, 4, paper, 0.95) + at(0, 39, top, 0.77),
  monitor:
    rect(-48, -87, 96, 55, 'd', 4) +
    rect(-43, -82, 86, 44, sky) +
    path('M-35-43 -10-74 6-53 17-62 37-44Z', 'a') +
    line('M0-31V-6M-15-4H16', 'i', 6),
  radio:
    led +
    dot(-21, -48, 20, 'i') +
    dot(-21, -48, 14, 'b') +
    rect(4, -68, 32, 28, 'd', 3) +
    line('M8-60H32M8-55H32M8-50H32', 'l', 2) +
    dot(10, -29, 6, 'a') +
    dot(30, -29, 6, 'l'),
  piano:
    seat(106) +
    rect(-107, -98, 214, 73, 'i', 4) +
    rect(-98, -88, 196, 31, 'd') +
    rect(-110, -54, 220, 18, 'l') +
    repeat(32, (i) => rect(-106 + i * 6.6, -54, 3, i % 4 === 0 ? 16 : 10, 'i')) +
    rect(-20, -83, 40, 27, 'l'),
  record:
    dot(0, -50, 50, 'd') +
    dot(0, -50, 45, 'i') +
    dot(0, -50, 41, 'd') +
    dot(0, -50, 39, 'i') +
    dot(0, -50, 18, 'a') +
    dot(0, -50, 4, 'l'),
  globe:
    line('M0-81V-6M-25-3H25', 'k', 5) +
    dot(0, -56, 45, 'd') +
    dot(0, -56, 41, sky) +
    path('M-23-89 6-92 -9-62 4-57 17-42 -12-21 -17-42 -31-55Z', 'g'),
  mug:
    line('M43-66Q88-65 68-26Q57-11 42-23', 'l', 10) +
    rect(-49, -87, 99, 84, 'l', 19) +
    ellipse(0, -83, 49, 12, 'w') +
    ellipse(0, -84, 42, 9, 'k') +
    rect(-50, -57, 98, 11, 'a'),
  bowl:
    ellipse(0, -64, 104, 29, 'l') +
    path('M-104-65Q-80-8-27 0H27Q80-6 104-65Z', 'l') +
    ellipse(0, -65, 92, 23, 'k') +
    line('M-75-35Q0-3 75-35', 'm', 7),
  railball:
    beam +
    rect(-33, -97, 66, 44, 'l') +
    rect(-16, -80, 32, 24, 'a') +
    rect(-11, -76, 22, 17, 'l') +
    rect(-22, -59, 44, 3, 'a') +
    line('M-19-56 -11-35H11L19-56', 'l', 3),
  ball:
    shadow(54) +
    dot(0, -50, 50, 'a') +
    line('M-50-50H50M0-99V-1M-30-90Q-6-57-30-10M30-90Q6-57 30-10', 'i', 3) +
    dot(-17, -73, 17, spot),
  ring:
    line('M-43-50a43 43 0 1 0 86 0a43 43 0 1 0-86 0', 'a', 14) +
    line('M-42-67 -44-42M42-68 44-42M-13-92H13M-14-8H13', 'w', 14),
  rope: line('M-100-81Q0 0 100-81', 'a', 4) + at(-100, 0, beam) + at(100, 0, beam),
  portal:
    line('M-45-50a45 45 0 1 0 90 0a45 45 0 1 0-90 0', 'y', 5) +
    dot(0, -50, 43, wash) +
    dot(0, -50, 65, halo) +
    line('M-34-49a34 34 0 1 0 68 0a34 34 0 1 0-68 0', 'l', 1),
  crystal:
    path('M-21-52 0-100 23-46 0 0Z', 'm') +
    path('M0-100 -8-48 0 0 -21-52Z', 'l') +
    path('M0-100 23-46 8-47Z', 'a') +
    dot(0, -59, 33, spot),
  orb:
    dot(0, -50, 44, sky) +
    dot(0, -50, 45, spot) +
    group('rotate(-23 0 -50)', ellipse(0, -50, 73, 11, 'l', 0.55) + ellipse(0, -50, 64, 7, 'd', 0.41)),
  rocket:
    rect(-19, -72, 38, 57, 'l', 10) +
    path('M-19-66Q-16-85 0-100Q16-85 19-66Z M-18-39 -34-4 -18-16Z M18-39 34-4 18-16Z', 'a') +
    dot(0, -55, 12, 'd') +
    dot(0, -55, 9, sky) +
    rect(-12, -16, 24, 11, 'k'),
}
export function landmark(id: string) {
  if (!Object.hasOwn(symbols, id)) throw Error('Unknown landmark ' + id)
  return symbols[id]
}
