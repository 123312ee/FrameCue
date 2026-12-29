import { type Parts, type Part, type BuildTraits, describeBuild, ratios } from './catalog.ts'

export const buildTags: BuildTraits[] = [
  ['natural proportions', 'relaxed shoulders', '', ''],
  ['slender build, slim arms', 'narrow back, long arms', '', 'long slender legs'],
  ['athletic build, toned arms', 'athletic back, toned arms', '', 'defined calves'],
  [
    'curvy build, full bust, tapered waist',
    'relaxed shoulders, tapered waist',
    'rounded hips',
    'slender legs',
  ],
  ['tall, long neck, full bust', 'tall, long neck', 'curved waist and hips', 'long legs'],
  [
    'petite adult, narrow shoulders, full bust',
    'petite adult, narrow shoulders',
    'defined waist, rounded hips',
    'balanced legs',
  ],
  [
    'dancer physique, long neck, lean arms',
    'dancer physique, long neck',
    'slim hips',
    'long toned legs',
  ],
  ['strong arms, full bust, defined waist', 'strong back, defined waist', 'full hips', 'muscular legs'],
]

/** Short, portable conditioning tags, independent of any checkpoint/LoRA. */
export const keywords: Record<Part, string[]> = {
  face: [
    'petite oval face, almond eyes',
    'heart-shaped face, curved eyes',
    'slender jaw, straight brows, long eyes',
    'defined cheekbones, expressive eyes',
    'short oval face, delicate chin',
    'tapered jaw, arched brows',
  ],
  hair: [
    'chestnut bob, wispy bangs',
    'long wavy brown hair, side part',
    'long straight black hair, center part',
    'high ponytail, loose wisps',
    'honey brown messy bun',
    'black hair, low chignon',
  ],
  build: buildTags.map((traits) => describeBuild(traits)),
  mood: ['gentle smile', 'calm expression', 'open smile', 'focused expression', 'composed expression'],
  outfit: [
    'open red ribbed knit cardigan, ivory tank top, full-length light blue jeans, thin belt',
    'sage linen shirt, rolled sleeves, cream pleated skirt',
    'camel trench coat, wide lapels, waist belt, dark trousers',
    'white tennis polo, navy trim, pleated skort, court shoes',
    'washed denim jacket, white tank top, straight jeans',
    'burgundy qipao, mandarin collar, golden leaf embroidery',
  ],
  scene: [
    'seaside promenade, white railing, turquoise sea',
    'wooden cafe, window seat, warm counter',
    'rainy street, blue hour, wet pavement, bokeh',
    'outdoor tennis court, green fence, white lines',
    'flower stall, bouquets in metal buckets',
    'Chinese courtyard, wooden lattice windows',
  ],
  light: [
    'sunlit rim light, side lighting',
    'soft window light, catchlights',
    'cool ambient light, warm streetlight',
    'direct afternoon sun, directional shadows',
    'diffused daylight, overcast sky',
    'warm backlight, dappled shadows',
  ],
  style: [
    'candid smartphone photo, 1x lens, natural skin texture',
    '35mm color film, fine grain',
    'cinematic still, cool shadows, warm highlights',
    'fashion photography, crisp texture',
    'watercolor illustration, textured paper',
    'black and white photography, tonal contrast',
  ],
  frame: [
    'medium shot, head to hips',
    'full body, feet visible',
    'three-quarter shot',
    'close-up portrait, eyes in focus',
    'mid-thigh shot',
  ],
  angle: ['eye level', 'slight high angle', 'subtle low angle', 'overhead shot'],
  head: [
    'looking at viewer',
    'head tilt, looking at viewer',
    'looking right',
    'looking down',
    'looking up',
    'looking back over shoulder',
    'looking left',
  ],
  torso: [
    'front view',
    'slight turn',
    'leaning forward',
    'leaning on support',
    'side stretch',
    'torso turned away',
  ],
  left: [
    'arm down',
    'tucking hair',
    'hand in pocket',
    'hand on hip',
    'waving',
    'arm across waist',
    'gripping',
    'supporting from below',
    'hand behind back',
    'arm raised overhead',
    'arm extended sideways',
    'hand on knee',
    'hand on cheek',
    'touching opposite shoulder',
    'offering to viewer',
  ],
  right: [],
  legs: [
    'standing, weight shift',
    'crossed ankles',
    'walking, mid-stride',
    'wide stance, bent knees',
    'one leg lifted behind',
    'seated on chair, knees together',
    'sitting sideways, crossed ankles',
    'sitting on a bench, left knee over right, raised foot to image left, grounded foot to image right',
    'jogging',
    'standing, wide stance',
  ],
  fabric: [
    'original fabric',
    'misty voile',
    'translucent chiffon',
    'floral lace, fine mesh',
    'sheer organza',
    'transparent fine mesh',
  ],
  cover: [
    'original lining',
    'fully lined',
    'opaque base with sheer inserts',
    'secure opaque coverage at bust, pelvis and seat, sheer outer fabric',
  ],
  panel: [
    'outer panels',
    'sheer shoulders',
    'side waist panels',
    'back panel',
    'outer hem',
    'light overshirt',
  ],
  hosiery: [
    'existing hosiery',
    'matte black tights',
    'ribbed ivory tights',
    'opaque gray tights',
    'mocha stockings',
    'black dotted tights',
    'floral lace tights',
    'wine velvet tights',
    'ivory lace socks',
    'gray crew socks',
    'striped white sports socks',
    'bare legs',
  ],
  shoes: [
    'existing shoes',
    'white sneakers',
    'black Mary Janes',
    'champagne ballet flats',
    'black pointed pumps',
    'red slingback kitten heels',
    'brown leather loafers',
    'black lace-up boots',
    'brown knee-high boots',
    'gold sandals',
    'navy high tops',
    'apricot house slippers',
    'blue running shoes',
  ],
  prop: [
    '',
    'white ceramic mug',
    'transparent umbrella',
    'tennis racket',
    'wrapped flower bouquet',
    'blue hardcover book',
    'smartphone',
    'brown leather handbag',
    'silver rangefinder camera, wrist strap',
    'blue water bottle',
    'orange basketball',
    'cream paper shopping bag',
    'unfolded travel map',
    'open jade folding fan, bamboo ribs',
    'green rolling suitcase, extended handle',
    'red paper lantern, tassel',
    'red apple',
  ],
}
keywords.right = keywords.left
export function poseTags(p: Parts, propName?: string, hideGaze = false) {
  const visible = p.frame !== 3
  const arms: string[] = []
  if (visible) {
    if (p.left === p.right && p.left === 5) arms.push('crossed arms')
    else if (p.left === p.right && p.left === 6) arms.push('two-handed grip')
    else {
      const arm = (side: 'left' | 'right') =>
        (p.frame === 1 || p.frame === 2) && p.legs === 7 && !p.prop && p.left === 11 && p.right === 0
          ? side === 'left'
            ? 'palm on upper knee'
            : 'palm on bench beside hip'
          : p[side] === 11 && (p.frame === 0 || p.frame === 4)
            ? 'forearm lowered'
            : keywords[side][p[side]]
      arms.push('frame left ' + arm('left'))
      arms.push('frame right ' + arm('right'))
    }
    if (p.prop) arms.push(propName || keywords.prop[p.prop])
    if (p.frame === 1) arms.push(keywords.legs[p.legs])
    else if ([5, 6, 7].includes(p.legs)) arms.push('seated')
  }
  return [hideGaze ? '' : keywords.head[p.head], keywords.torso[p.torso], ...arms]
    .filter(Boolean)
    .join(', ')
}
export function cameraTags(p: Parts, ratio: number, hidden = false, art = '', angle = '') {
  return [
    art || keywords.style[p.style],
    angle || keywords.angle[p.angle],
    hidden && p.frame === 3 ? 'close-up, hair and shoulders' : keywords.frame[p.frame],
    ratios[ratio] + ' aspect ratio',
    'solo, clean composition',
  ].join(', ')
}
