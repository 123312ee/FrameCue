import type { PhotoRecipe } from './photo-album.ts'
import { at, dot, ellipse, group, line, path, rect, repeat, series } from './places-draw.ts'

const tint = 'url(#tint)',
  sky = 'url(#sky)',
  lamp = 'url(#lamp)',
  sheen = 'url(#sheen)',
  skin = 'url(#skin)',
  cloth = 'url(#cloth)'
const grad = (id: string, c: string, v = 'x2="0" y2="1"') => {
  const radial = v === 'r'
  const tag = radial ? 'radialGradient' : 'linearGradient'
  return (
    '<' +
    tag +
    ' id="' +
    id +
    '" ' +
    (radial ? '' : v) +
    '>' +
    c
      .split(' ')
      .map(
        (s, i, list) =>
          '<stop offset="' +
          i / (list.length - 1) +
          '" stop-color="@' +
          s[0] +
          '" stop-opacity="' +
          (s.substring(1) || 1) +
          '"/>',
      )
      .join('') +
    '</' +
    tag +
    '>'
  )
}
type Rand = (n: number) => number
function defs(x: number, y: number, soft: number, rand: Rand, mode: string) {
  const dx = Math.round(x * 2 - 100) / 100,
    dy = Math.round(y * 2 - 100) / 100
  const dir = `x1="${0.5 + dx * 0.5}" y1="${0.5 + dy * 0.5}" x2="${0.5 - dx * 0.5}" y2="${0.5 - dy * 0.5}"`
  const deep = soft < 31 ? 'h m d i' : 'h m d'
  const warmth = soft > 52 ? 'h h m h' : 'h h m d'
  return (
    '<defs>' +
    grad('sky', mode === 'city' || mode === 'night' ? 'i d m' : 'd m h') +
    grad('lamp', 'h h.34 h0', 'r') +
    grad('sheen', 'a.8 a.25 a0', 'r') +
    grad('skin', warmth, dir) +
    grad('cloth', deep, dir) +
    grad('tint', 'h.23 a0 i.41', dir) +
    '<pattern id="grain" width="36" height="34" patternUnits="userSpaceOnUse">' +
    repeat(44, () =>
      dot(rand(36), rand(34), 0.45 + rand(12) / 12, rand(2) ? 'i' : 'h', 0.15 + rand(4) / 10),
    ) +
    '</pattern>' +
    '<pattern id="dots" width="8" height="8" patternUnits="userSpaceOnUse">' +
    dot(2, 2, 1.4, 'i', 0.62) +
    dot(6, 6, 1.3, 'i', 0.62) +
    '</pattern>' +
    '<pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse">' +
    line('M0 0L8 8M-4 0 4 8M4 0 12 8', 'd', 1, 0.54) +
    '</pattern>' +
    '<clipPath id="face">' +
    path(face) +
    '</clipPath></defs>'
  )
}
const face =
  'M-39 -23Q-30 -59 2-57C25-57 46-28 40 4L39 17Q38 29 32 38Q13 60 2 59C-9 58-27 49-34 37Q-40 27-41 13Z'
const fringe =
  'M-49-3C-52-38-33-73 1-70C14-76 49-55 48-12Q50 16 38 18Q36-13 11-22L1-36Q-13-12-39 2L-38 21Q-47 17-49-3Z'
const hair =
  'M-29-59Q1-83 27-60C69-46 42 23 68 53Q80 69 75 95Q38 130-8 114Q-78 118-71 66C-53 38-68-39-29-59'
function gaze(x: number) {
  return at(
    x,
    5,
    path('M-11 1Q-2-8 10 0Q4 7-11 1', 'h') +
      ellipse(0, 0, 4.4, 5, 'd') +
      dot(0, 0, 3, 'i') +
      dot(1.8, -1, 1, 'h') +
      line('M-11 0Q-3 -9 11 0L14-3', 'i', 1.9) +
      line('M-10-12Q-1-16 10-11', 'd', 2.6),
  )
}
function portrait(mode: string, left: boolean, contrast: number, full: boolean) {
  const cast = 'M12-62Q-4-18 1-2L8 21L-1 30Q10 43-3 61H57V-63Z'
  const reverse = left ? '' : 'translate(5 0) scale(-1 1)'
  const cheek =
    mode === 'split'
      ? 'M0-67H48V68H0Z'
      : mode === 'butterfly'
        ? 'M-7 21Q-3 22 0 19Q3 22 7 21Q4 29 0 26Q-5 29-7 21 M-38 37Q0 51 37 36V66H-40Z'
        : mode === 'low'
          ? 'M-47-65H47V-8Q1-30-47 2Z M0 10 4 19H-4Z'
          : mode === 'slash'
            ? 'M-49-75H49V66H-49ZM-46 1V27L43-5V-31Z'
            : cast
  const shadow = group(
    reverse,
    path(
      mode === 'rim' || mode === 'halo'
        ? 'M-41-66H43V66H-41Z'
        : mode === 'split' || mode === 'butterfly' || mode === 'slash' || mode === 'low'
          ? cheek
          : cast,
      'i',
      contrast,
    ) + (mode === 'triangle' ? path('M9 14Q17 19 28 11L14 29Z', 'h', 0.77) : ''),
  )
  const eye = gaze(-17) + gaze(16)
  const detail = mode === 'comic' || mode === 'ink' || mode === 'poster'
  const top =
    path('M-61 87Q-42 73-21 66L17 66Q51 78 64 96L73 194Q33 217-14 211L-77 202Z', cloth) +
    path('M-18 65 1 83 18 65 33 75 5 112 -2 112 -34 75Z', 'h', 0.9) +
    path('M-17 64 -1 82 18 65 8 79 0 87Z', 'd') +
    line('M-31 74 -53 96 -27 96 -43 113 0 177 3 210M30 74 51 94 25 95 42 113 0 177', 'i', 2, 0.59) +
    repeat(3, (i) => dot(1, 140 + 20 * i, 2.4, 'i')) +
    path(
      'M-56 87Q-77 94-81 122L-97 235 -75 241 -51 154ZM54 89Q76 92 80 119L101 223 81 234 47 142Z',
      cloth,
    )
  const head =
    path(hair, 'i') +
    line('M-53 8Q-43-82 6-64Q41-68 48-29', 'm', 2, 0.5) +
    path('M-16 40V66L1 83L17 65 14 39Z', skin) +
    path('M-16 40V64Q-2 66 15 50L14 32Z', 'd', 0.29) +
    ellipse(-39, 19, 6, 10, 'm') +
    ellipse(39, 19, 6, 10, 'm') +
    path(face, skin) +
    path('M-25 32Q-15 44-8 43Q-29 45-31 35Z', 'a', 0.18) +
    (detail ? line(face, 'i', 1) : '') +
    eye +
    line('M1 9 -2 21 3 22', 'd', 1, 0.54) +
    path('M-9 33Q-3 29 0 32Q6 29 11 33Q3 42-9 33', 'a') +
    line('M-9 33Q-2 35 11 33', 'i', 0.8, 0.76) +
    '<g clip-path="url(#face)" fill-rule="evenodd">' +
    shadow +
    '</g>' +
    path(fringe, 'i') +
    line('M-45-9Q-43-45-14-57M-38-13Q-13-33-7-53M8-57Q32-45 40-23', 'm', 1.6, 0.53) +
    line('M-36 0Q-51 21-28 66M40 2Q48 22 34 64', 'd', 1.4) +
    dot(-41, 29, 2.5, 'h') +
    dot(41, 29, 2.5, 'h') +
    line(
      left
        ? 'M-84 137Q-77 100-61 93M-67 59Q-52 21-54-7Q-52-61-8-67'
        : 'M82 139Q77 100 66 94M63 50Q48 21 48-9Q48-56 20-63',
      'h',
      mode === 'rim' || mode === 'halo' ? 4 : 1.6,
      0.74,
    )
  return full ? fullLength(head, top) : head + top
}
function backdrop(mode: string, rand: Rand, vanish: number, hy: number) {
  let v = rect(-94, -100, 688, 530, sky)
  if (
    [
      'night',
      'stars',
      'zoom',
      'city',
      'neon',
      'rain',
      'glow',
      'flash',
      'tele',
      'traffic',
      'street',
      'cinema',
      'cyber',
      'candid',
      'film',
    ].includes(mode)
  ) {
    v += repeat(13, (i) => {
      const w = 36 + rand(22),
        h = 41 + rand(172)
      return at(
        -36 + i * 44,
        hy,
        rect(0, -h, w, h, 'i', 0, 0.82) +
          rect(0, -h, 7, h, 'm', 1, 0.44) +
          repeat(3, (j) => rect(12, -h + 9 + j * 10, 6 + rand(w - 19), 4, rand(2) ? 'h' : 'a', 1, 0.62)),
      )
    })
  } else if (
    [
      'window',
      'blinds',
      'grid',
      'pane',
      'portrait',
      'interior',
      'shade',
      'bounce',
      'square',
      'studio',
      'natural',
      'frame',
      'arch',
    ].includes(mode)
  ) {
    v +=
      rect(-70, -20, 680, hy + 20, 'd') +
      repeat(
        5,
        (i) =>
          rect(-64 + i * 126, 15, 113, hy - 26, sky, mode === 'arch' ? 56 : 2) +
          rect(-64 + i * 126, 14, 113, hy - 25, 'h', 0, 0.22),
      ) +
      rect(-95, hy - 12, 680, 9, 'i')
  } else if (
    [
      'reflection',
      'field',
      'flower',
      'leaf',
      'travel',
      'scenic',
      'sun',
      'pastel',
      'water',
      'ink',
      'paper',
      'coast',
      'wide',
      'drone',
      'trees',
      'print',
      'sky',
      'lake',
    ].includes(mode)
  ) {
    v +=
      path(
        `M-72 ${hy}q52-97 152-107Q258 ${hy - 15} 323 ${hy - 83}Q411 ${hy - 176} 599 ${hy}Z`,
        'd',
        0.63,
      ) +
      path(`M-72 ${hy}Q101 ${hy - 74} 241 ${hy - 26}T588 ${hy - 75}V${hy}Z`, 'm') +
      dot(366, 71, 32, 'h', 0.82)
  } else {
    v += rect(-58, -56, 673, hy + 55, 'm', 0, 0.2) + ellipse(199, 97, 288, 221, 'h', 0.12)
  }
  v += rect(-87, hy, 690, 480, 'd')
  if (mode === 'reflection' || mode === 'coast' || mode === 'lake' || mode === 'water')
    v +=
      rect(-92, hy, 690, 100, 'm') +
      repeat(12, (i) => rect(rand(470), hy + rand(78), 15 + rand(80), (i % 3) + 1, 'h', 0, 0.44))
  else if (
    [
      'road',
      'traffic',
      'city',
      'candid',
      'street',
      'frame',
      'diagonal',
      'wide',
      'arch',
      'stairs',
      'lines',
      'interior',
      'window',
      'tele',
      'aerial',
    ].includes(mode)
  ) {
    v +=
      path(`M${vanish - 49} ${hy}H${vanish + 49}L540 490H-60Z`, 'm', 0.53) +
      repeat(8, (i) => line('M' + vanish + ' ' + hy + 'L' + (i * 212 - 483) + ' 445', 'h', 2, 0.4))
    if (mode === 'stairs')
      v += repeat(6, (i) => rect(-23, hy + 6 + i * (13 + 3 * i), 570, 3 + i * 2, 'i', 0, 0.46))
  } else v += path(`M-84 ${hy + 24}Q253 ${hy - 65} 603 ${hy + 29}V560H-93Z`, 'm', 0.46)
  if (['field', 'flower', 'leaf', 'trees', 'travel', 'scenic'].includes(mode))
    v += repeat(8, (i) =>
      at(
        i < 4 ? rand(90) - 22 : 361 + rand(165),
        hy + rand(78),
        rect(-3, -137, 6, 139, 'i') +
          ellipse(0, -135, 25 + rand(40), 100, 'd', 0.86) +
          dot(-18, -150, 35, 'm', 0.71),
      ),
    )
  return v
}
function lighting(mode: string, x: number, y: number, r: number, rand: Rand) {
  const positionX = x * 4.8,
    positionY = y * 3.6,
    left = x < 51
  let v = backdrop(mode, rand, 212, 259)
  const shape = mode === 'window' || mode === 'blinds' || mode === 'grid' || mode === 'pane'
  const center = left ? 274 : 206
  if (shape)
    v +=
      rect(positionX - 67, positionY - 108, 134, 224, 'h', 4, 0.78) +
      rect(positionX - 3, positionY - 110, 6, 226, 'i') +
      rect(positionX - 68, positionY - 23, 136, 5, 'i')
  if (mode === 'neon' || mode === 'tube' || mode === 'split')
    v +=
      rect(positionX - 8, positionY - 135, 16, 268, 'a', 7) + rect(468 - positionX, 70, 8, 215, 'h', 4)
  if (mode === 'halo' || mode === 'rim') v += dot(center, 133, r + 73, 'h', 0.82)
  if (mode === 'stage' || mode === 'spot' || mode === 'beam' || mode === 'triangle')
    v += path(`M${positionX - 10} ${positionY}h20L${center + 183} 360H${center - 140}Z`, 'h', 0.21)
  if (mode === 'ring')
    v += line(`M${positionX - 57} ${positionY}a57 57 0 1 0 114 0a57 57 0 1 0-114 0`, 'h', 10, 0.8)
  if (mode === 'lamp' || mode === 'candle')
    v +=
      rect(positionX - 5, positionY + 39, 10, 270, 'i') +
      ellipse(positionX, positionY, 27, 51, 'a') +
      dot(positionX, positionY, 28, 'h', 0.86)
  if (['night', 'rain', 'rainbow', 'glow', 'flash'].includes(mode))
    v += repeat(16, () => dot(rand(488), rand(260), rand(17) + 4, rand(2) ? 'h' : 'a', 0.46))
  v += dot(positionX, positionY, 95 + r * 2, lamp)
  if (mode === 'sun' || mode === 'hard' || mode === 'flash')
    v += dot(positionX, positionY, 18 + r * 0.29, 'h', 0.86)
  const dark = ['rim', 'halo'].includes(mode)
    ? 0.56
    : mode === 'split'
      ? 0.41
      : Math.max(0.03, 0.51 - 0.0052 * r)
  v += at(center, 164, portrait(mode, left, dark, false), 1.81)
  if (mode === 'blinds' || mode === 'slash')
    v += group(
      'rotate(' + (left ? -25 : 22) + ' 240 180)',
      repeat(mode === 'blinds' ? 7 : 2, (i) =>
        rect(
          -130,
          -53 + i * (mode === 'blinds' ? 66 : 231),
          760,
          mode === 'blinds' ? 26 : 99,
          'i',
          0,
          0.38,
        ),
      ),
    )
  if (mode === 'rain')
    v += repeat(29, () => line('M' + rand(490) + ' ' + rand(360) + 'l-4 23', 'h', 2, 0.42))
  if (mode === 'leaf')
    v += repeat(20, () => ellipse(rand(490), rand(370), rand(24) + 7, rand(23) + 5, 'd', 0.26))
  if (mode === 'bounce' || mode === 'butterfly') v += ellipse(center, 323, 185, 108, lamp, 0.43)
  if (mode === 'neon' || mode === 'tube' || mode === 'rainbow')
    v += ellipse(left ? 443 : 33, 172, r + 108, 253, sheen, 0.85)
  if (mode === 'rainbow')
    v += group(
      'rotate(-24 240 180)',
      repeat(5, (i) => rect(107, 130 + i * 9, 370, 9, ['a', 'h', 'm', 'd', 'a'][i], 2, 0.48)),
    )
  if (mode === 'caustic')
    v += repeat(5, (i) =>
      line('M-34 ' + (210 + i * 28) + 'q33-23 66 0t77 0t88 0t60 0t97 0t147 0', 'h', 2 + i * 0.5, 0.59),
    )
  if (mode === 'painting')
    v +=
      line('M-30 336Q323 298 109 158Q33 80 213 54Q344 33 520 113', 'h', 8, 0.89) +
      line('M-50 358Q305 305 93 162Q20 80 214 37Q347 16 520 97', 'a', 4, 0.92)
  if (mode === 'grid')
    v += group(
      'rotate(-21 240 180)',
      repeat(6, (i) => rect(-120, -25 + i * 77, 678, 10, 'd', 0, 0.31)) +
        repeat(6, (i) => rect(-38 + 93 * i, -117, 10, 604, 'd', 0, 0.28)),
    )
  return v + dot(positionX, positionY, 58 + r * 1.6, lamp, 0.63)
}

function fullLength(head: string, top: string) {
  return (
    path('M-47 218L-61 304 -43 554H-11L-2 349 17 554H51L66 304 50 218Z', 'i') +
    path('M-45 282 -29 504 -19 330ZM27 306 31 503 48 301Z', 'd') +
    path('M-43 551L-68 575H-13V551ZM17 551V575H74L48 551Z', 'i') +
    path('M-95 314Q-109 346-95 365L-75 320ZM81 312L93 349Q109 346 98 299Z', skin) +
    group('scale(.86)', head) +
    group('translate(0 -41) scale(1 1.58)', top)
  )
}

// A lens example can be about an object or texture. Keep the focus reticle
// attached to that plane and give objects the same tonal scale as the sitter.
function productFrame(mode: string) {
  const cuff =
    path('M-120-56H-5L-16 54H-122Z', cloth) + line('M-31-55V53', 'h', 2, 0.72) + dot(-16, -3, 6, 'i')
  const heels =
    path('M-117-116H-32L-20-34 81 16Q120 26 88 42H-4L-69-1 -74 43H-89L-101-24Z', 'a') +
    path('M-80-44Q-17 5 91 29Q-2-29-28-49L-35-120H-90Z', skin) +
    line('M-88 44H-72M-43 22Q-8 51 98 39', 'i', 6)
  const chain =
    line('M-85-92C-68 13-12 12 0 45C19 7 48 18 88-93', 'd', 5) +
    line('M-85-92C-68 13-12 12 0 45C19 7 48 18 88-93', 'h', 2) +
    path('M0 39 22 67 0 100 -22 67Z', 'a') +
    path('M0 39 0 100 -22 67Z', 'd', 0.56) +
    path('M0 39 22 67 -22 67Z', 'h', 0.52) +
    dot(1, 42, 5, 'h')
  const palm =
    path(
      'M-79-37Q-22-32 23-54Q52-62 80-89Q101-96 98-83L71-50L124-61Q146-54 129-45L89-30L147-30Q165-20 153-12L98-6L142-1Q156 7 144 15L83 16L114 26Q129 39 112 43L36 33Q0 48-52 20L-92 24Z',
      skin,
    ) + line('M-13-20Q24-23 39-7M74-25Q50-9 45 16', 'd', 2, 0.34)
  if (mode === 'shoes')
    return (
      ellipse(-13, 68, 246, 18, 'i', 0.42) +
      at(-53, -16, heels, 1.25) +
      at(41, 31, heels, 1.1) +
      path('M-209-228H-80L-89-93H-206Z M-98-235H21L16-68H-87Z', cloth)
    )
  if (mode === 'bag')
    return (
      path('M-188-210H-77L-104-123H-182Z', cloth) +
      path('M-164-133Q-117-149-97-120L-67-73 -72-41 -126-58Z', skin) +
      line('M-99-4Q-66-164 9-71L43-12', 'd', 18) +
      line('M-99-4Q-66-164 9-71L43-12', 'a', 8) +
      path('M-133-36H125L143 118H-155Z', 'i') +
      path('M-124-25H115L124 105H-140Z', 'a') +
      path('M-129-24 3 43 119-24Z', 'd') +
      rect(-19, 14, 38, 44, 'h', 4) +
      rect(-11, 19, 22, 30, 'd', 3)
    )
  if (mode === 'necklace')
    return (
      path('M-229-16Q-151-53-69-72L-70-164H70V-73Q179-49 232-1V199H-229Z', skin) +
      path('M-259-17 -144-42 1 142 157-46 251-22V222H-259Z', cloth) +
      at(0, -53, chain, 1.22)
    )
  if (mode === 'earring')
    return (
      path('M-231-229H317V220H-231Z', 'i') +
      ellipse(-172, -91, 178, 249, skin) +
      ellipse(8, -44, 33, 61, 'm') +
      line('M26-37Q12-85-4-52', 'd', 4) +
      dot(3, -9, 8, 'h') +
      line('M1-4L-10 26M0-4L19 30', 'a', 3) +
      at(4, 32, chain, 0.52) +
      path('M-76-225Q-12-164-9-87L-32-137Q-55-46-21 116Q-96-83-76-225Z', 'i')
    )
  if (mode === 'hands')
    return (
      rect(-283, -213, 566, 426, 'm') +
      at(-106, 38, group('rotate(-22)', palm + cuff), 1.24) +
      at(147, -53, group('rotate(166)', palm + cuff)) +
      dot(1, 1, 34, 'd') +
      dot(1, 1, 27, 'h') +
      dot(1, 1, 20, 'm') +
      line('M1-15V2L14 5', 'd', 3)
    )
  if (mode === 'accessories')
    return (
      rect(-289, -221, 595, 439, 'm') +
      at(100, 3, chain, 1.43) +
      at(-189, 27, palm + cuff, 0.98) +
      repeat(2, (i) =>
        at(
          15,
          67 * i - 32,
          dot(0, 0, 21, 'd') + dot(0, 0, 15, 'h') + dot(0, 0, 11, 'm') + dot(4, -12, 7, 'a'),
        ),
      )
    )
  return (
    path('M-221-185H243V218H-246Z', cloth) +
    path('M-178-178 0 104 186-178 136-178 -2 44 -111-178Z', 'h') +
    path('M-174-182 3 116 155-177 225-82 114-63 156-22 0 154 -141-24 -105-57 -223-93Z', 'd', 0.63) +
    repeat(16, (i) =>
      line(
        'M' +
          (-125 + i * 7) +
          ' ' +
          (-132 + i * 11) +
          'l4 6M' +
          (125 - i * 7) +
          ' ' +
          (-132 + i * 11) +
          'l-4 6',
        'h',
        3,
        0.74,
      ),
    )
  )
}

function positionedPortrait(mode: string) {
  if (mode === 'profile') {
    const head =
      path('M-31-39Q1-81 32-47C57-14 27 30 49 79L-35 79Z', 'i') +
      path('M-24-39Q26-68 33-22L26-5Q53 12 32 15L28 21Q33 29 25 28Q24 48 9 48L11 76H-22L-20 29Z', skin) +
      path('M-22 6Q2 6 8-40L35-13Q33-79-18-57C-43-59-45 24-38 62L-34 80Q-30 36-22 6Z', 'i') +
      ellipse(-9, 15, 8, 12, 'm') +
      dot(-5, 29, 3, 'h') +
      at(20, -6, gaze(0), 0.69) +
      line('M18 25 26 25', 'a', 2)
    return fullLength(
      head,
      path('M-42 227 -36 84 -19 62 19 74 38 111 29 226Z', cloth) +
        path('M-32 84Q-16 62 6 96L-11 219H-58Z', 'd'),
    )
  }
  const head =
    path(hair, 'i') +
    line('M-27-45Q-47-10-49 71M-8-50Q-24 17-10 71M7-45Q26 8 11 79M25-42Q48 31 38 71', 'd', 2)
  const suit =
    path(
      'M-81 119Q-79 91-53 84L-21 66H16L62 87Q81 96 86 142L98 223H81L64 178 62 216H-60L-58 163 -78 229 -99 229Z',
      cloth,
    ) +
    path('M-57 91Q0 126 59 91L42 76H-31Z', 'd', 0.7) +
    line('M1 77V206M-47 101Q-27 141-39 202M46 107Q27 144 38 207', 'd', 2)
  return fullLength(head, suit)
}

function camera(mode: string, x: number, percent: number, roll: number, base: number, rand: Rand) {
  const px = x * 4.8,
    hy = [201, 128, 269, 40][base],
    v = mode === 'center' ? 240 : x < 48 ? 310 : 162
  const product = ['hands', 'shoes', 'earring', 'bag', 'accessories', 'necklace', 'textile'].includes(
    mode,
  )
  const angle = roll
  let frame = backdrop(mode, rand, v, hy)
  if (mode === 'column')
    frame += repeat(4, (i) =>
      at(
        242 + i * 72,
        0,
        rect(0, -41, 12 + i * 17, 340 + i * 21, 'd') +
          rect(0, -41, 6 + i * 5, 340 + i * 21, 'i', 0, 0.61),
      ),
    )
  if (base === 3)
    frame =
      rect(-145, -231, 815, 876, 'm') +
      repeat(7, (i) => line('M-100 ' + i * 74 + 'h700M' + i * 88 + ' -100v550', 'd', 2, 0.3)) +
      path('M-80 30 426-75 610 246 -13 173Z', 'h', 0.32)
  if (mode === 'frame' || mode === 'arch' || mode === 'mirror')
    frame += path(
      'M-160-100H654V500H-160ZM34 426V184Q36 31 240 16Q446 27 446 184V420Z',
      'i',
      0.84,
    ).replace('<path ', '<path fill-rule="evenodd" ')
  if (mode === 'bokeh' || mode === 'tele' || mode === 'night' || mode === 'swirl')
    frame += repeat(17, () => {
      const a = rand(360)
      return mode === 'swirl'
        ? group('rotate(' + a + ' 240 170)', ellipse(250, rand(57), 32, 11, rand(2) ? 'h' : 'a', 0.61))
        : dot(rand(540) - 26, rand(285) - 22, rand(22) + 8, rand(2) ? 'h' : 'a', 0.48)
    })
  if (mode === 'stars')
    frame += repeat(8, () =>
      at(
        rand(480),
        42 + rand(190),
        dot(0, 0, 42, lamp) + path('M0-32 3-3 34 0 3 3 0 32 -3 3 -34 0 -3-3Z', 'h'),
      ),
    )
  if (mode === 'tilt' || mode === 'roof' || mode === 'low' || mode === 'floor')
    frame += repeat(5, (i) => at(-52 + i * 146, 369, rect(0, -180 - rand(60), 28, 215, 'd', 0, 0.62)))
  if (mode === 'fisheye')
    frame +=
      repeat(7, (i) =>
        line('M-35 ' + (85 * i - 97) + 'Q240 ' + (51 * i + 8) + ' 522 ' + (85 * i - 97), 'h', 4, 0.5),
      ) + line('M16-35Q144 180 21 423M460-32Q333 180 459 423', 'd', 68, 0.88)
  const scale = mode === 'reflection' ? 0.28 : percent / 180
  const fy = product
    ? 177
    : base === 3
      ? 72
      : mode === 'reflection'
        ? 57
        : percent > 210
          ? 121
          : percent > 115
            ? 83
            : Math.max(51, 324 - percent * 3.18)
  const pose = base === 3 ? 'rotate(50)' : ''
  if (product) frame += at(px, fy, productFrame(mode))
  else {
    const subject = group(
      pose,
      mode === 'rear' || mode === 'profile'
        ? positionedPortrait(mode)
        : portrait(mode, true, 0.18, true),
    )
    if (base === 3) frame += at(px + 9, fy + 12, group(pose, ellipse(0, 230, 79, 339, 'i', 0.32)), scale)
    else if (percent <= 91)
      frame += ellipse(px + 13, fy + 570 * scale, 107 * scale, 12 * scale, 'i', 0.46)
    if (mode === 'reflection') frame += at(px, 365, group('scale(1 -.85)', subject), scale, 0.67)
    frame += at(px, fy, subject, scale)
  }
  if (
    mode === 'foreground' ||
    mode === 'flower' ||
    mode === 'trees' ||
    mode === 'macro' ||
    mode === 'through'
  )
    frame += repeat(12, (i) =>
      ellipse(
        i < 6 ? rand(80) - 26 : 426 + rand(91),
        rand(390),
        19 + rand(44),
        41 + rand(44),
        rand(2) ? 'd' : 'a',
        0.66,
      ),
    )
  if (mode === 'motion' || mode === 'speed' || mode === 'follow')
    frame += repeat(13, () =>
      rect(rand(462) - 30, rand(273) + 71, rand(117) + 41, 2 + rand(3), 'h', 3, 0.63),
    )
  if (mode === 'mirror') frame += line('M47 314 271 30M89 339 360 33', 'h', 8, 0.22)
  if (mode === 'prism')
    frame +=
      path('M263 378 468 157 535 175 328 383Z', 'a', 0.59) +
      path('M351 385 473 246 491 252 366 385Z', 'h', 0.72)
  if (mode === 'drops')
    frame += repeat(21, () =>
      at(
        rand(461),
        rand(332),
        ellipse(0, 0, 9, 14, 'h', 0.48) + ellipse(1, 0, 7, 12, 'd', 0.43) + dot(-2, -6, 3, 'h'),
      ),
    )
  if (mode === 'zoom')
    frame += repeat(31, (i) =>
      group(
        'rotate(' + i * 11.6 + ' 240 180)',
        rect(-65, 180, rand(140) + 101, 2 + rand(5), 'h', 2, 0.59),
      ),
    )
  if (mode === 'reflection')
    frame +=
      rect(-31, 217, 544, 161, 'm', 0, 0.46) +
      repeat(24, () => rect(rand(481), 249 + rand(116), 17 + rand(66), 2, 'h', 1, 0.36))
  const border = 'M25 53V26H55M425 26H455V53M24 307V334H55M425 334H455V307'
  const reticle = 'M-27-12V-25H-11M11-25H27V-12M27 12V25H11M-11 25H-27V12'
  const tilted = group('rotate(' + angle + ' 240 180)', frame)
  const u = (angle * Math.PI) / 180
  const fx = (px - 240) * Math.cos(u) - (fy - 180) * Math.sin(u) + 240
  const focusY = (px - 240) * Math.sin(u) + (fy - 180) * Math.cos(u) + 180
  return (
    rect(0, 0, 480, 360, 'd') +
    tilted +
    line(border, 'h', 3, 0.93) +
    line('M160 28V332M320 28V332M27 120H453M27 240H453', 'h', 1, 0.26) +
    at(fx, focusY, line(reticle, 'i', 4, 0.5) + line(reticle, 'h', 2.4))
  )
}

// Alternate mark-making for the styles whose silhouette itself must
// change. Keep the face anchor stable for a side-by-side palette comparison.
function pixel() {
  const tiles = [
    '       iiii      ',
    '     iidddii     ',
    '    iddmmddii    ',
    '   idmddidmdii   ',
    '   idddhhiddii   ',
    '   idhhhhhmidi   ',
    '  iididhhhidhii  ',
    '  iidihhhhhihii  ',
    '  iidhhhhmhmhii  ',
    '  iiidhhaaamiii  ',
    '  idiiihhmmiiii  ',
    '  idiiimmmiiidi  ',
    ' iiiiihhmmhiiiii ',
    ' iiiddihhhidddii ',
    ' iiddmdihidmmddi ',
    '  ddmmmdidmmmdd  ',
    ' ddmmmmdidmmmmdd ',
    ' idmmmdmidmdmmmi ',
    'idmmmmmdhmdmmmmdi',
    'idmmmmmmdmmmmmmdi',
    'idmmmmmmdmmmmmmdi',
    'idmmmmmmhmmmmmmdi',
  ]
  return at(
    -85,
    -72,
    tiles
      .map((row, i) =>
        row
          .split('')
          .map((tone, j) => (tone === ' ' ? '' : rect(j * 10, i * 10, 10, 10, tone)))
          .join(''),
      )
      .join(''),
  )
}
function facets() {
  return (
    path('M-77 131 -67 72 -48 47 -51-26 -15-65 19-72 46-37 58 47 78 96 72 186H-72Z', 'i') +
    path('M-51-26 -15-65 8-51 -23-11 -50 7Z', 'd') +
    path('M-40-12 -1-46 41-13 36 31 4 58 -27 41Z', 'm') +
    path('M-40-12 -1-46 1-6 -17 12 -36 8Z', 'h') +
    path('M1-6 -1-46 41-13 14-17Z', 'a') +
    path('M-36 8 -17 12 6 28 -27 41Z', 'h', 0.84) +
    path('M-17 12 1-6 6 28Z', 'h') +
    path('M1-6 16 12 6 28Z', 'd') +
    path('M16 12 41-13 36 31 6 28Z', 'd', 0.69) +
    path('M-27 41 6 28 4 58Z', 'h', 0.63) +
    path('M-30 0 -14-4 -6 1 -19 4Z M11 1 26-5 35 0 23 4Z', 'i') +
    path('M-11 35 8 31 17 35 3 41Z', 'a') +
    path('M-15 48H18V79H-19Z', 'd') +
    path('M-78 190 -68 94 -23 66 0 83 22 66 64 89 86 191Z', 'm') +
    path('M-69 94 -23 66 -8 128Z M-8 128 66 90 85 190Z', 'h') +
    path('M0 83 22 66 64 89 -8 128Z', 'a') +
    path('M-78 190 -8 128 9 190Z', 'd')
  )
}
function sketched() {
  return (
    path(hair, 'h', 0.81) +
    line(hair, 'i', 1.1) +
    line(fringe, 'd', 1.5) +
    line(face, 'd', 1) +
    gaze(16) +
    gaze(-16) +
    line(
      'M1 7 -2 22 3 22M-7 33Q2 29 11 32M-5 36Q1 39 8 35M-15 52 -17 68 -59 91 -81 163M16 52 17 70 58 90 74 160M-29 77 -1 93 21 70M-37 81 11 162M36 84 5 145',
      'i',
      1.4,
    ) +
    repeat(10, (i) =>
      line(
        `M${-53 + i * 2} ${i * 2 - 24}Q-44 ${47 - i} ${-63 + i} ${89 + i * 0.5}M${46 - i} ${22 + i}Q${56 + i} 57 ${57 + i} 87`,
        'd',
        0.5,
        0.8,
      ),
    )
  )
}
function drawing(mode: string, base: number) {
  if (mode === 'pixel') return pixel()
  if (mode === 'facets') return facets()
  if (mode === 'sketch') return sketched()
  if (mode === 'double')
    return (
      portrait('ink', true, 0.2, false) +
      repeat(5, (i) =>
        at(
          -49 + 23 * i,
          85,
          path(
            'M0-124 -14-74 -7-76 -21-45 -11-48 -28-14 0-19 27-14 12-47 21-46 8-76 14-74Z',
            'm',
            0.69,
          ) + rect(-2, -20, 4, 31, 'd'),
          i === 2 ? 0.32 : 0.64 + i * 0.08,
          0.62,
        ),
      )
    )
  if (mode === 'cut')
    return (
      at(5, 5, portrait('poster', true, 0.32, false), 1, 0.47) +
      portrait('poster', true, 0.23, false) +
      line(hair, 'h', 2.7)
    )
  return portrait(mode, true, base === 5 ? 0.34 : mode === 'minimal' ? 0.05 : 0.19, false)
}

function style(mode: string, x: number, scale: number, texture: number, base: number, rand: Rand) {
  const px = x * 4.8
  let v = backdrop(mode, rand, px, 223) + ellipse(122, 118, 215, 170, lamp, 0.46)
  if (['film', 'cinema', 'night', 'flash', 'street', 'rain', 'city', 'cyber'].includes(mode))
    v += repeat(17, () => dot(rand(450), rand(243), 6 + rand(13), rand(2) ? 'a' : 'h', 0.46))
  if (
    mode === 'minimal' ||
    mode === 'poster' ||
    mode === 'comic' ||
    mode === 'lacquer' ||
    mode === 'collage' ||
    mode === 'graphic' ||
    mode === 'pixel' ||
    mode === 'facets' ||
    mode === 'cut'
  )
    v += path('M-15 327L319 -22H570V393H-16Z', 'a', 0.62) + dot(px - 33, 142, 117, 'h', 0.63)
  if (base === 4 && mode !== 'pixel' && mode !== 'facets')
    v += repeat(9, () =>
      ellipse(rand(512), rand(414), 32 + rand(71), 46 + rand(89), rand(2) ? 'h' : 'a', 0.19),
    )
  const gain = scale / 100
  v += at(px, Math.max(158, 365 - gain * (mode === 'pixel' ? 141 : 178)), drawing(mode, base), gain)
  if (mode === 'brush' || mode === 'wash')
    v += repeat(58, () => {
      const dx = rand(535) - 43,
        dy = rand(387) - 27
      const quiet = Math.abs(dx - px) < 78 && dy < 229
      return at(
        dx,
        dy,
        group(
          'rotate(' + rand(62) + ')',
          path(
            'M-39-6L38-11 29-5 53-5 49 2 33 4 35 8 -29 8 -39 1 -24 0Z',
            rand(3) ? 'a' : 'h',
            quiet ? 0.055 : mode === 'brush' ? 0.32 : 0.18,
          ),
        ),
        0.33 + rand(75) / 100,
      )
    })
  if (mode === 'collage')
    v +=
      path('M-10 84 132 22 176 54 -11 131Z M356 389 397 271 474 205 517 398Z', 'h', 0.8) +
      path('M338 376 378 334 453 269 478 253 511 361Z', 'a', 0.89)
  if (mode === 'lacquer')
    v += repeat(22, (i) =>
      at(
        i % 2 ? rand(81) : 389 + rand(97),
        rand(368),
        group('rotate(' + rand(180) + ')', ellipse(0, 0, 9, 35, 'h', 0.62) + line('M0-27V36', 'a', 1)),
      ),
    )
  if (mode === 'rain')
    v += repeat(36, () => line('M' + rand(512) + ' ' + rand(324) + 'l-16 48', 'h', 1.5, 0.62))
  if (mode === 'glow' || mode === 'pastel' || mode === 'natural' || mode === 'high')
    v += dot(329, 38, 339, lamp, 0.47)
  if (mode === 'film' || mode === 'vintage' || mode === 'analog')
    v += ellipse(0, 109, 116, 270, sheen, 0.57) + rect(430, 0, 8, 360, 'h', 1, 0.18)
  if (mode === 'night' || mode === 'neon' || mode === 'cyber')
    v += ellipse(450, 193, 273, 318, sheen, 0.83)
  if (mode === 'cinema' || mode === 'anamorphic')
    v += rect(0, 0, 480, 19, 'i') + rect(0, 341, 480, 19, 'i') + ellipse(160, 63, 365, 8, lamp, 0.57)
  if (mode === 'motion')
    v += repeat(27, () => rect(rand(539) - 83, rand(321), 75 + rand(135), 1 + rand(7), 'h', 4, 0.33))
  const grain =
    mode === 'comic' || mode === 'print'
      ? 'dots'
      : mode === 'ink' || mode === 'etch' || mode === 'paper'
        ? 'hatch'
        : 'grain'
  return v + rect(0, 0, 480, 360, 'url(#' + grain + ')', 0, texture / 100)
}
export function drawPhoto(card: PhotoRecipe, design: string) {
  const [mode, a, b, c] = design.split(' ')
  const x = Number(a),
    y = Number(b),
    z = Number(c)
  if (!mode || ![x, y, z].every(Number.isFinite)) throw Error('摄影示意参数缺失 ' + card.id)
  const light = card.kind === 'light',
    lens = card.kind === 'camera'
  const colors: Record<string, string> = {}
  card.swatch.forEach((v, i) => {
    colors['idmha'[i]] = v
  })
  const rand = series(Number(card.id.substring(2)))
  const defsSvg = defs(light ? x : 18, light ? y : 21, light ? z : 51, rand, mode)
  const picture = light
    ? lighting(mode, x, y, z, rand)
    : lens
      ? camera(mode, x, y, z, card.base, rand)
      : style(mode, x, y, z, card.base, rand)
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360" viewBox="0 0 480 360" stroke-linecap="round" stroke-linejoin="round">' +
    (defsSvg + picture + rect(0, 0, 480, 360, tint, 0, 0.76))
      .replace(/(id="|url\(#)([a-z]+)/g, (_, prefix, id) => prefix + card.id + '-' + id)
      .replace(/@([a-z])/g, (_, k) => colors[k]) +
    '</svg>'
  )
}
