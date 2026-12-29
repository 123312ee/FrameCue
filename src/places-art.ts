import type { LocationCard } from './places.ts'
import {
  at,
  blend,
  dot,
  ellipse,
  glass,
  ground,
  group,
  halo,
  ink,
  line,
  path,
  rect,
  repeat,
  roof,
  sea,
  series,
  sky,
  spot,
  wash,
} from './places-draw.ts'
import { landmark } from './places-icons.ts'

// Ambient, sky, horizon, sun, distance, ink, dark, medium, pale, accent, timber, floor, foliage.
// Each palette is also used for all objects and the reflected light on the ground.
const swatches: Record<string, string> = {
  azure: '0 61b0d5 d6f4ec fff6c7 789da7 102d40 205669 359d9f d5f0e9 e16143 bb8659 e0c59f 699865',
  reef: '3 249dc8 cefff4 fffecb 85bdad 062b45 075e77 2bbdb1 ebbf8c ff674c b68e63 efdab0 398969',
  dune: '5 b77e68 f7cf92 ffe9b5 c98254 331f32 763532 dd7954 ffd5a8 ff9346 985733 eaba82 736f4d',
  ember: '5 6a759a f7a181 ffd49e b07e79 24203a 45416a b6605d f7af88 f15544 883e39 d58b72 4c5b68',
  bronze: '5 948077 f7d79b ffe6b4 af9277 2c2530 554240 ca8961 f8ddb9 f4ad60 95643f ba916c 687350',
  mist: '4 829ca3 f5e7cf f6eacf 98ae9f 192c39 37595b 81918b d4d6bd c54b3b 8f6a54 afaca1 84946d',
  moss: '4 749c8b e7e5ae fff1b9 91b088 172d2f 214d40 5e9464 d5db7c ef794d 94664a b6a970 7a9d51',
  wheat: '0 85b7c8 ffe0a2 fff6cf aab18c 2d302b 495535 dbab4f f6e4b4 d8693b 925c37 dcb56b 88a252',
  sage: '1 93bcb2 fef0cf ffffda a5b597 213839 486357 83a594 e8dab9 df8056 ae7752 dfd0b0 85a259',
  frost: '1 7ba1bd e8f4ff fffff4 95b5ca 19324b 355872 91afce eaf5ff d85649 99725a dce8ee 538990',
  fjord: '0 6082a2 f5c69a fff3c4 939cac 132d42 2b506d 658ba5 f8d7ad ea754c 905d44 b2bdc1 436566',
  rain: '2 274969 8092ac ffd690 546480 13172c 242f4b 455c75 b1cedd ef6952 794646 445d74 416464',
  indigo: '2 141b42 756cad ffe6af 565282 0b122c 262450 514e83 9aa8e1 ff7363 753c52 353759 376b80',
  neon: '2 191945 965494 88f6ff 643c82 0b1022 211e50 365994 b39acf ff5e93 9d4168 35436f 3a998c',
  aqua: '2 133450 6dbec1 fff8d6 296584 0d1f36 154052 28778a adddda fd864f 814635 31677f 519076',
  ruby: '2 321e36 ba6044 ffc980 8a4444 1f1925 4f2531 a02e2b f7bc7b f25336 713335 784048 386054',
  peach: '0 f2b1a6 ffeace fff6dc c4a399 382938 885351 e8a289 ffe5c9 d65352 a36c51 e7c3a9 7e9572',
  sakura: '1 c09eae ffe3da fff9db c8a2aa 43273e 71405a d393a6 ffe5d0 da5769 98604b dfb4ac 54836c',
  lilac: '1 9994ca f6d6d1 fff7e0 9f90b7 292947 535275 9b85b6 f9dbd9 c9618e 885657 c3b0c1 597d78',
  ivory: '1 b6ced0 fff2da fffefa ccbdad 342c31 735e50 c3aa8a fcebd6 995f45 a06e4d dec8ab 859363',
  cocoa: '5 b17d5d f9dba6 fff3c8 b78a6d 281b20 50312a ab6946 f2c695 d9964e 744532 c2845e 65724b',
  ink: '4 98a1ae f7e9d8 fff4d9 8d98a2 191e28 38424b 75818a ced1c9 b9463f 886252 b1b5b2 61756b',
  brass: '2 514054 d09962 ffdfa2 93624d 16191e 343331 98663b f6c185 d54b37 633a2c 765343 496050',
  lagoon: '0 6eafb7 fbe2b7 fff3ba 80a7a6 132e34 1a5554 629c92 eddebc df6d47 975336 c5a87f 53825d',
  pop: '3 51bad1 e2edbf fffedc 83b8ba 112d4e 255183 ff814c fff1c4 f9405c 944644 f6bc5b 539d74',
}
export function paletteLight(id: string) {
  if (!Object.hasOwn(swatches, id)) throw Error('Unknown palette ' + id)
  return Number(swatches[id][0])
}
function grad(id: string, c: string, v = 'x2="0" y2="1"') {
  const radial = v === 'r',
    kind = radial ? 'radialGradient' : 'linearGradient'
  return (
    '<' +
    kind +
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
    kind +
    '>'
  )
}
function defs(night: boolean) {
  return (
    '<defs>' +
    grad('sky', 's h') +
    grad('sea', 'm d') +
    grad('ink', 'd i') +
    grad('glass', 'l.8 h.13 l.6 b.3', 'x2="1" y2="1"') +
    grad('roof', 'i d') +
    grad('halo', 'y.72 y.26 y0', 'r') +
    grad('spot', 'y.5 y0', 'r') +
    grad('wash', 'l.03 l.65') +
    grad('ground', night ? 'd f i' : 'f f k') +
    grad('blend', 'y.36 y0 i.32', 'x2=".7" y2="1"') +
    '<pattern id="hatch" width="5" height="6" patternUnits="userSpaceOnUse">' +
    line('M0 1.5h5', 'i', 0.6, 0.06) +
    dot(2, 4, 0.5, 'w', 0.23) +
    '</pattern></defs>'
  )
}
function skyView(light: number, x: number, rand: (n: number) => number) {
  const night = light === 2
  const sunY = light === 5 ? 226 : 85 + rand(60)
  let background = rect(0, 0, 480, 330, sky)
  if (night) background += repeat(32, () => dot(rand(470), rand(200), 1, 'w', 0.3 + rand(7) / 10))
  if (light !== 4) background += dot(x, sunY, 145, halo) + dot(x, sunY, night ? 19 : 30, 'y', 0.96)
  return (
    background +
    repeat(4, (i) =>
      at(
        rand(355) - 32,
        55 + i * 52 + rand(25),
        path(
          'M0 0q12-9 43-8c14-15 40-15 54-8q9 5 27 4q28 2 34 7l48 2q-72 8-206 3',
          'h',
          night ? 0.09 : 0.54,
        ),
        0.45 + rand(9) / 10,
      ),
    )
  )
}
function ridges(rand: (n: number) => number, tall = false) {
  const y = tall ? 85 : 210
  return (
    repeat(2, (j) => {
      let x = -40
      return repeat(7, () => {
        const height = y + rand(tall ? 84 : 44) + j * (tall ? 81 : 37),
          cx = x + 40 + rand(48)
        const v =
          path(`M${x - 122} 307L${cx} ${height}L${cx + 138} 308Z`, j ? 'd' : 'b', j ? 0.82 : 1) +
          path(`M${cx - 17} ${height + 27}l17-27 136 ${308 - height}H${cx + 45}l-27 -31Z`, 'i', 0.11) +
          (tall && !j
            ? at(cx, height, path('M-39 37 0 0 42 33 8 17 15 36 -5 17 -16 26 -16 19Z', 'w', 0.83))
            : '')
        x += 76
        return v
      })
    }) + rect(0, tall ? 156 : 235, 480, tall ? 153 : 74, wash)
  )
}
function metropolis(rand: (n: number) => number, night: boolean) {
  return repeat(2, (j) => {
    let x = -5
    return repeat(12, () => {
      const w = 28 + rand(45),
        h = 42 + rand(j ? 83 : 131)
      const here = x
      x += w - 2
      if (here > 480) return ''
      return at(
        here,
        309,
        rect(0, -h, w, h, j ? 'd' : 'b') +
          rect(w - 9, -h, 9, h, 'i', 0, 0.22) +
          rect(6, -h - 6, w / 3, 7, j ? 'd' : 'b') +
          line(`M8 -${h}v-${rand(38)}`, j ? 'd' : 'b', 1.2) +
          repeat(Math.ceil(h / 20), (i) =>
            rect(
              6,
              -h + 10 + i * 17,
              4 + rand(w - 22),
              3,
              night ? (rand(3) ? 'l' : 'y') : 'h',
              0,
              night ? 0.56 : 0.22,
            ),
          ),
      )
    })
  })
}
function water(rand: (n: number) => number, x: number) {
  return (
    rect(0, 299, 480, 221, sea) +
    rect(0, 299, 480, 50, wash, 0, 0.47) +
    ellipse(x, 319, 94, 64, spot) +
    repeat(43, (i) =>
      rect(
        i % 2 ? rand(460) : x - 32 + rand(50),
        302 + rand(105),
        7 + rand(65),
        1 + rand(2),
        i % 2 ? 'l' : 'y',
        1,
        i % 2 ? 0.45 : 0.66,
      ),
    )
  )
}
function boards(c: string, top: number, v: number, style = 'wood') {
  const fine = style === 'wood'
  return (
    rect(0, top, 480, 640 - top, c) +
    repeat(12, (i) =>
      line(`M${Math.round(v * 0.58 + (i - 3) * 32)} ${top}L${(i - 3) * 109} 642`, 'i', 1.3, 0.21),
    ) +
    (fine
      ? repeat(8, (i) => line(`M0 ${top + 6 + i * (14 + 2 * i)}h480`, 'i', 1, 0.1))
      : repeat(4, (i) => line(`M0 ${top + 18 + i * (36 + 6 * i)}h480`, 'i', 1, 0.21))) +
    path(`M0 ${top}H480v30L0 ${top + 18}Z`, 'i', 0.1)
  )
}
function landscape(layout: string, rand: (n: number) => number, x: number, night: boolean) {
  let v = ''
  if (['city', 'street', 'wet', 'metro', 'space', 'dock', 'balcony'].includes(layout)) {
    v += metropolis(rand, night)
  } else if (!['sea', 'sand', 'beach'].includes(layout)) {
    v += ridges(rand, ['alpine', 'meadow', 'summit', 'rapids'].includes(layout))
  }
  if (['coast', 'sea', 'alpine', 'lake', 'rapids', 'dock', 'beach', 'bank'].includes(layout))
    v += water(rand, x)
  if (['coast', 'sea', 'alpine', 'dock', 'lake'].includes(layout)) {
    const edge = 389 + rand(29)
    v += boards(ground, edge, x, 'wood') + rect(0, edge, 480, 5, 'l', 0, 0.66)
    if (layout === 'dock') v += path('M0 458 266 640H0Z', 'i', 0.28)
  } else if (['city', 'balcony', 'hut', 'summit'].includes(layout)) {
    v +=
      boards(ground, 306, x, 'stone') +
      path('M0 352 224 640H0Z', 'i', 0.25) +
      path('M426 306H480V640H272Z', 'i', 0.14)
  } else if (['street', 'wet', 'metro', 'space'].includes(layout)) {
    const street = layout === 'wet' || layout === 'street'
    const begin = street ? 304 : 376
    v += boards(ground, begin, x, 'stone')
    if (street)
      v += path('M203 304H311L537 640H-86Z', 'i', 0.25) + line('M57 642 245 306 365 643', 'l', 3, 0.6)
    if (layout === 'metro')
      v +=
        rect(0, 295, 480, 80, ink) +
        rect(0, 315, 480, 6, 'i') +
        rect(0, 377, 480, 18, 'a') +
        rect(0, 399, 480, 3, 'y')
    if (layout === 'wet')
      v +=
        repeat(25, () =>
          rect(
            rand(456) - 18,
            312 + rand(273),
            12 + rand(46),
            2 + rand(4),
            rand(2) ? 'h' : 'a',
            3,
            0.33,
          ),
        ) + repeat(5, (i) => ellipse(30 + i * 113, 370 + rand(70), 27, 94, spot))
    if (layout === 'space')
      v +=
        rect(0, 307, 480, 72, ink) +
        rect(0, 310, 480, 6, 'y') +
        rect(0, 371, 480, 3, 'a') +
        line('M50 0 4 162V355L120 640M430 0 476 162V355L360 640', 'd', 35)
  } else if (['beach', 'bank', 'rapids', 'sand'].includes(layout)) {
    if (layout === 'sand') v += path('M-40 280Q162 243 222 282T530 229V479H-40Z', 'm')
    const coast = 'M-10 346Q94 322 184 384T491 358V645H-10Z'
    v +=
      path(coast, ground) +
      line(coast, 'l', 6, 0.72) +
      repeat(18, () => ellipse(rand(512) - 8, 407 + rand(230), 1 + rand(10), 1.5, 'i', 0.16))
    if (layout === 'bank' || layout === 'rapids')
      v += path('M-10 363C252 338 267 489 487 365V640H-10Z', 'g', 0.62)
  } else {
    v +=
      path('M-10 272Q235 371 505 275V679H-10Z', 'g') + path('M-20 362Q212 273 510 355V692H-20Z', ground)
    if (layout === 'field')
      v += repeat(8, (i) => path(`M${141 + i * 26} 314L${(i - 2) * 120 + 50} 654h-66Z`, 'g', 0.92))
    else if (layout === 'meadow' || layout === 'forest' || layout === 'trail' || layout === 'grove')
      v +=
        path('M-20 378Q174 285 502 340V650H-20Z', 'g', 0.76) +
        path('M323 311Q80 372 177 447T102 649H432Q295 566 277 458T335 311Z', 'f', 0.91)
    if (layout === 'forest' || layout === 'grove') {
      v +=
        repeat(15, () =>
          at(
            rand(532) - 20,
            266 + rand(115),
            path('M-5 0 -16-400H14L4 0Z', 'd', 0.57) + ellipse(0, -315, 57, 135, 'g', 0.56),
            0.92 + rand(9) / 10,
          ),
        ) + ellipse(304, 210, 223, 380, spot)
    }
    if (layout === 'meadow' || layout === 'field' || layout === 'grove')
      v += repeat(34, () => dot(rand(520) - 20, 345 + rand(287), 1 + rand(5), rand(2) ? 'l' : 'a', 0.82))
  }
  return v
}

const exteriors = [
  'coast',
  'beach',
  'sea',
  'dock',
  'summit',
  'meadow',
  'alpine',
  'lake',
  'bank',
  'rapids',
  'field',
  'grove',
  'trail',
  'forest',
  'sand',
  'metro',
  'wet',
  'street',
  'city',
  'balcony',
  'hut',
  'space',
]
const rooms = [
  'window',
  'loft',
  'grid',
  'arc',
  'lobby',
  'hall',
  'cellar',
  'gallery',
  'studio',
  'study',
  'room',
  'cabin',
  'stage',
  'suite',
  'screen',
  'pod',
  'pool',
  'train',
  'shop',
  'gallery2',
]
function interior(layout: string, rand: (n: number) => number, x: number, night: boolean) {
  const sunlight = !night && !['cellar', 'stage', 'pod', 'hall'].includes(layout)
  const left = x < 240
  let v =
    rect(0, 0, 480, 640, night ? ink : 'b') +
    boards(ground, 391, x, layout === 'gallery' || layout === 'lobby' ? 'stone' : 'wood')
  const mirror = (content: string) => (left ? content : group('translate(480 0) scale(-1 1)', content))
  if (layout === 'stage' || layout === 'gallery2') {
    v += rect(0, 0, 480, 387, layout === 'stage' ? ink : 'm') + rect(0, 379, 480, 11, 'i')
    v += mirror(
      path('M0 0H235Q187 188 60 250L109 427Q42 437 0 419Z', 'm') +
        path('M0 0H192Q124 204 42 242L63 426H0Z', 'd') +
        line('M55 0Q63 128 12 237M123 0Q84 169 27 246L46 421', 'i', 9, 0.38) +
        path('M-5 235 69 246V254L-5 246Z', 'a') +
        path('M272 -12H311L447 466H84Z', 'y', 0.12) +
        ellipse(264, 467, 172, 38, spot),
    )
  } else if (layout === 'arc' || layout === 'lobby' || layout === 'hall') {
    v += repeat(3, (i) =>
      at(
        i * 173 - 10,
        391,
        path('M-6 0V-198A76 76 0 0 1 146-198V0Z', layout === 'hall' ? ink : sky) +
          line('M-12 0V-198A82 82 0 0 1 152-198V0', 'l', 5, 0.55) +
          rect(-22, -203, 35, 9, 'k') +
          rect(-25, -16, 40, 16, 'k') +
          path('M-6 -54L90 -99L147 -50V0H-6Z', 'd', 0.35),
      ),
    )
    v += rect(0, 0, 480, 77, roof) + rect(0, 76, 480, 7, 'l') + rect(0, 89, 480, 7, 'd', 1, 0.71)
  } else if (layout === 'cabin' || layout === 'train' || layout === 'pod') {
    const space = layout === 'pod'
    v +=
      rect(0, 0, 480, 385, layout === 'cabin' ? 'k' : 'd') +
      repeat(3, (i) =>
        at(
          i * 185 - 27,
          0,
          rect(0, 73, 178, 198, 'i', space ? 63 : 21) +
            rect(5, 77, 168, 185, sky, space ? 60 : 18) +
            (space
              ? repeat(7, () => dot(35 + rand(110), 103 + rand(138), 1 + rand(2), 'w', 0.75))
              : path('M5 220L47 163L118 233L173 209V236H5Z', 'b')) +
            rect(5, 221, 168, 39, glass, 18) +
            rect(0, 294, 178, 59, 'i', 7, 0.19) +
            rect(7, 296, 161, 2, 'l', 1, 0.72),
        ),
      ) +
      rect(0, 43, 480, 8, space ? 'y' : 'b') +
      rect(0, 355, 480, 18, 'i')
  } else if (layout === 'studio' || layout === 'gallery' || layout === 'cellar') {
    v += rect(0, 0, 480, 391, layout === 'cellar' ? ink : 'm')
    if (layout === 'studio')
      v +=
        path('M25 50H457V386Q456 416 489 441V649H-7V440Q25 416 25 386Z', night ? sky : wash) +
        rect(18, 37, 445, 18, 'd', 8) +
        ellipse(240, 277, 301, 412, spot)
    if (layout === 'gallery')
      v +=
        rect(0, 0, 480, 364, 'l', 0, 0.9) +
        rect(0, 0, 480, 19, 'd') +
        repeat(3, (i) =>
          at(28 + 167 * i, 16, rect(0, 0, 29, 18, 'i', 4) + path('M1 18H26L134 333H-71Z', 'y', 0.27)),
        )
    if (layout === 'cellar')
      v += repeat(
        12,
        (i) =>
          rect(0, 12 + i * 32, 480, 2, 'l', 1, 0.09) +
          rect(i % 2 ? 58 : 120, 13 + i * 32, 2, 31, 'l', 1, 0.09),
      )
  } else {
    const pane = layout === 'suite' || layout === 'loft' || layout === 'grid' || layout === 'pool'
    const n = pane ? 6 : 3,
      u = pane ? 82 : 76,
      h = layout === 'study' ? 187 : layout === 'room' ? 218 : layout === 'shop' ? 237 : pane ? 324 : 277
    v += mirror(
      rect(0, 0, 480, 390, 'm', 0, 0.71) +
        rect(0, 328, 480, 63, 'd', 0, 0.34) +
        rect(0, 319, 480, 6, 'k') +
        rect(-6, 29, n * u + 3, h + 24, ink) +
        rect(0, 39, n * u - 6, h, sky) +
        (layout === 'suite' && !night
          ? rect(0, 190, 480, 167, sea) +
            repeat(16, () => rect(rand(450), 192 + rand(126), 13 + rand(39), 2, 'l', 1, 0.4))
          : layout === 'grid' || layout === 'loft' || night
            ? group('translate(0 64) scale(1 .69)', metropolis(rand, night))
            : path(`M0 ${h * 0.61}Q87 ${h * 0.86} ${n * u - 7} ${h * 0.67}V${h + 36}H0Z`, 'b')) +
        (!pane
          ? rect(n * u, 0, 480 - n * u, 390, night ? ink : 'm') +
            rect(0, h + 43, 480, 347 - h, 'd') +
            rect(0, h + 57, 480, 9, 'k')
          : '') +
        repeat(
          n,
          (i) =>
            rect(i * u, 39, u - 5, h, glass) +
            rect(i * u + u - 6, 38, 7, h + 5, 'd') +
            line(`M${i * u + u - 7} 39v${h}`, 'l', 2, 0.43),
        ) +
        rect(0, pane ? 131 : 99, n * u, 7, 'd') +
        rect(0, h + 48, n * u + 17, 10, 'k') +
        rect(0, 0, 480, 19, 'd') +
        rect(0, 382, 480, 8, 'd'),
    )
    if (layout === 'screen') v += repeat(9, (i) => rect(0, 55 + i * 36, 226, 3, 'k'))
    if (layout === 'pool')
      v +=
        rect(0, 360, 480, 85, sea) +
        repeat(23, () => ellipse(rand(490), 365 + rand(73), rand(40), 2, 'l', 0.4)) +
        rect(0, 446, 480, 11, 'w')
  }
  if (sunlight)
    v += mirror(
      path('M0 46 395 390H99L0 217Z', 'y', 0.12) +
        path('M98 390H387L567 635H312Z', 'y', 0.3) +
        line('M168 390 357 640M239 390 420 640M310 390 485 640', 'i', 5, 0.09),
    )
  return v
}
export function picture(scene: LocationCard) {
  const { palette, layout } = scene
  const light = paletteLight(palette)
  const night = light === 2,
    seed = Number(scene.code.substring(2)),
    rand = series(seed),
    x = (light === 0 || light === 1 ? 58 : light === 2 || light === 5 ? 324 : rand(325)) + rand(99)
  const colors: Record<string, string> = { w: '#fffbee' }
  swatches[palette]
    .split(' ')
    .slice(1)
    .forEach((c, i) => {
      colors['shybidmlakfg'[i]] = '#' + c
    })
  let v = defs(night) + rect(0, 0, 480, 640, 'f')
  if (rooms.includes(layout)) v += interior(layout, rand, x, night)
  else if (exteriors.includes(layout)) v += skyView(light, x, rand) + landscape(layout, rand, x, night)
  else throw Error('Unknown layout ' + layout)
  v += scene.objects
    .split(' ')
    .map((data) => {
      const [symbol, sx, sy, sh] = data.split(':')
      const t = Number(sh)
      if (!t || !(Number(sx) >= -80 && Number(sy) >= -20))
        throw Error(scene.code + ' malformed landmark ' + data)
      return group(
        'translate(' + sx + ' ' + sy + ') scale(' + t / 100 + ' ' + Math.abs(t) / 100 + ')',
        landmark(symbol),
      )
    })
    .join('')
  if (layout === 'wet')
    v += repeat(31, () => line('M' + rand(490) + ' ' + rand(630) + 'l-8 19', 'h', 1.3, 0.32))
  if (palette === 'frost') v += repeat(40, () => dot(rand(482), rand(606), 1 + rand(4), 'w', 0.7))
  v += rect(0, 0, 480, 640, blend, 0, 0.64) + rect(0, 0, 480, 640, 'url(#hatch)')
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="640" viewBox="0 0 480 640" stroke-linejoin="round" stroke-linecap="round">' +
    v.replace(/@([a-z])/g, (_, slot) => colors[slot]) +
    '</svg>'
  )
}
