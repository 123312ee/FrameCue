import { props } from './catalog.ts'
import { keywords } from './tags.ts'
import { inflateSync, strFromU8 } from 'fflate'
import merges from '../art/clip-merges.json' with { type: 'json' }
import type { Paragraphs, SectionId } from './brief.ts'

// Ranking data derived from OpenAI CLIP (MIT), see licenses/OpenAI-CLIP.txt.
// Decompress only if the user needs CLIP. No network, text or image storage.
let ranks: Map<string, number> | undefined
const map = Array.from({ length: 256 }, (_, i) => String.fromCharCode(i))
let alt = 256
for (let i = 0; i < 256; i++)
  if (i < 33 || (i > 126 && i < 161) || i === 173) map[i] = String.fromCharCode(alt++)
const encoder = new TextEncoder()
const memo = new Map<string, number>()
function size(word: string) {
  const saved = memo.get(word)
  if (saved != null) return saved
  if (word === '<|startoftext|>' || word === '<|endoftext|>') return 1
  if (!ranks) {
    const raw = inflateSync(Uint8Array.from(atob(merges), (s) => s.charCodeAt(0)))
    ranks = new Map(
      strFromU8(raw)
        .trim()
        .split('\n')
        .map((pair, i) => [pair, i]),
    )
  }
  const pieces = Array.from(encoder.encode(word), (b) => map[b])
  pieces[pieces.length - 1] += '</w>'
  // Simultaneously merge every non-overlapping pair of the same rank.
  for (;;) {
    let rank = Infinity,
      at = -1
    for (let j = 1; j < pieces.length; j++) {
      const value = ranks.get(pieces[j - 1] + ' ' + pieces[j])
      if (value != null && value < rank) {
        at = j
        rank = value
      }
    }
    if (at < 0) break
    const a = pieces[at - 1],
      b = pieces[at]
    let end = 0
    for (let i = 0; i < pieces.length; i++) {
      if (pieces[i] === a && pieces[i + 1] === b) {
        pieces[end++] = a + b
        i++
      } else pieces[end++] = pieces[i]
    }
    pieces.length = end
  }
  if (memo.size > 2304) memo.clear()
  if (word.length <= 56) memo.set(word, pieces.length)
  return pieces.length
}
// For extremely long runs of letters, cap the word size to keep mobile
// editing responsive. Comfy weights, BREAK, concepts, and model-specific
// Unicode normalization can alter the actual tokenization.
export function clipTokens(s: string) {
  const words =
    s
      .normalize('NFC')
      .toLowerCase()
      .match(
        /<\|startoftext\|>|<\|endoftext\|>|'s|'t|'re|'ve|'m|'ll|'d|[\p{L}]{1,240}|\p{N}|[^\s\p{L}\p{N}]{1,240}/gu,
      ) ?? []
  let count = 0
  for (const w of words) count += size(w)
  return count
}

// Preserve the prop a gesture acts on before spending the remaining budget
// on adjectives, secondary lighting and camera specs.
const objectPhrases = new Map(
  props.slice(1).flatMap((prop, i) => {
    const short = keywords.prop[i + 1].split(',')[0]
    return [
      [short, short],
      [prop.en.split(',')[0], short],
    ] as [string, string][]
  }),
)
const weight: Record<SectionId, number> = { person: 78, wardrobe: 94, pose: 92, scene: 78, camera: 71 }
const compact = (s: string) =>
  s
    .replace(/^one (2[0-5])-year-old adult Asian woman$/i, '$1 year old adult Asian woman')
    .replace(
      /^(?:a )?(petite |narrow |small |slim )?(oval|heart-shaped|diamond-shaped) face .+$/i,
      '$1$2 face',
    )
    .replace(/^(?:bright |gentle |large )?(almond eyes) and .+$/i, '$1')
    .replace(/^soft white grained leather low-top sneakers$/i, 'white sneakers')
    .replace(/^soft white rib knit square-neck sweater$/i, 'white square neck knit sweater')
    .replace(/^mist blue denim high-rise straight jeans$/i, 'light blue high waist jeans')
    .replace(/^((?:left|right) arm) hanging relaxed$/i, '$1 down')
    .replace(/^soft white /i, 'white ')
    .replace(/^mist blue /i, 'light blue ')
    .replace(/^(.+?) in (?:grained leather|denim)$/i, '$1')
    .replace(/^(.+?) in flax linen$/i, '$1, linen')
    .replace(/^(.+?) in rib knit$/i, '$1, ribbed knit')
    .replace(/^waist-up framing$/i, 'waist up')
    .replace(/^close framing$/i, 'close up')
    .replace(/^crop near the knees$/i, 'knee length shot')
    .replace(
      /^her (left|right) hand fingers wrapped around a handle and thumb resting against it$/i,
      '$1 hand gripping handle',
    )
    .replace(
      /^her (left|right) hand palm supporting the object from below with a relaxed wrist$/i,
      '$1 palm underneath',
    )
    .replace(/^looking directly into the lens$/i, 'eye contact')
    .replace(/^(white |black |light blue )?(?:low-top |leather )?sneakers$/i, '$1sneakers')
    .replace(/^(white |black |light blue )?square-neck sweater$/i, '$1square neck knit sweater')
    .replace(/^(white |black |light blue )?high-rise straight jeans$/i, '$1high waist jeans')
    .replace(/^sitting on a (?:firm )?chair with knees together$/i, 'seated, knees together')
    .replace(/^((?:leaning|tilted|looking) (?:forward|back|sideways|down|up)) about \d+°.*$/i, '$1')
    .replace(/^torso turned about \d+° to her (right|left)$/i, 'torso turned $1')
    .replace(/^(?:one )?(?:white )?ceramic mug$/i, 'white ceramic mug')
    .replace(/^walking mid-stride$/i, 'walking')
    .replace(/^seaside promenade$/i, 'seaside boardwalk')
    .replace(/^turquoise sea$/i, 'blue ocean waves')
    .replace(/^sunlit rim light$/i, 'sunlight')
    .replace(/^entire silhouette$/i, 'full body')
    .replace(/^her (right|left) hand relaxed by her side$/i, '$1 arm down')
    .replace(/^her (right|left) foot forward$/i, '$1 foot forward')
    .replace(/^frame (left|right) /i, '$1 ')
    .replace(/^looking at viewer$/i, 'eye contact')
    .replace(/^natural proportions$|^clean composition$|^\d+:\d+ aspect ratio$/i, '')
    .trim()
/** Structured selection, only for automatic drafts. Avoid blindly cutting
 * the tail of the text where composition and light normally live. */
export function clipDraft(p: Paragraphs, note = '', budget = 75): Paragraphs {
  const rows = (Object.entries(p) as [SectionId, string][]).flatMap(([k, value]) =>
    value
      .replace(
        /frame left arm down, frame right arm down|her (?:left|right) hand relaxed by her side, her (?:left|right) hand relaxed by her side/gi,
        'arms relaxed',
      )
      .replace(/walking, mid-stride/gi, 'walking')
      .split(/,\s*/)
      .map((word, index) => {
        const held = k === 'pose' ? objectPhrases.get(word.trim().toLowerCase()) : undefined
        const text = held || compact(word)
        let priority = weight[k] - index * 5
        if (k === 'person' && index === 0) priority = 200
        if (k === 'wardrobe' && index <= 1) priority = 130 - index
        if (k === 'scene' && index === 0) priority = 125
        if (k === 'scene' && index > 0 && index <= 2) priority = 111 - index * 0.2
        if (k === 'pose' && index === 0) priority = 91
        if (k === 'pose' && /heel|toe|foot/i.test(text)) priority = 56
        if (k === 'person' && /\b(?:face|eyes|build|proportions)\b/i.test(text))
          priority = 106 - index * 0.2
        if (k === 'wardrobe' && /\b(?:shoes|sneakers|boots|sandals|heels|loafers)\b/i.test(text))
          priority = 105
        if (k === 'camera' && index === 0) priority = 125
        if (
          k === 'camera' &&
          /\b(?:full body|full figure|detail crop|cropped|chest up|waist[- ]up|medium shot|close[- ]up|portrait|overhead|angle|thigh|knee|head to)\b/i.test(
            text,
          )
        )
          priority = 120
        if (
          k === 'camera' &&
          /\b(?:full body|full figure|detail crop|cropped|chest up|waist[- ]up|medium shot|close[- ]up|knee length|mid[- ]thigh|three-quarter shot|head to)\b/i.test(
            text,
          )
        )
          priority = 143
        if (k === 'person' && /\b(?:hair|bob|ponytail|braids|bun|pixie)\b/i.test(text)) priority = 112
        if (
          k === 'pose' &&
          /\b(?:kneel\w*|walk\w*|strid\w*|seated|sitting|squatt\w*|lying|reclin\w*|run\w*|jump\w*|lean\w*)\b/i.test(
            text,
          )
        )
          priority = 115
        if (k === 'camera' && /\b(?:back view|rear view|side view|facing away)\b/i.test(text))
          priority = 124
        if (k === 'pose' && /\b(?:holding|hand|wrist|arms relaxed)\b/i.test(text)) priority = 110
        if (k === 'scene' && /\b(?:lights?|lit|night|lighting|sun\w*|dawn|dusk|backlit)\b/i.test(text))
          priority = /lighting/i.test(text) ? 96 : 103
        if (
          k === 'pose' &&
          (held ||
            /\b(?:cup|mug|bouquet|bag|phone|smartphone|umbrella|apple|paper lantern|racket|wineglass|handbag|suitcase|camera|bottle|basketball|book|folding fan|travel map)\b/i.test(
              text,
            ))
        )
          priority = 140
        if (
          k === 'pose' &&
          /^(?:holding|offering) .+ in (?:both hands|(?:left|right) hand)$/i.test(text)
        )
          priority = 147
        if (k === 'pose' && /\b(?:sitting|seated|kneel\w*|walking|running)\b/i.test(text)) priority = 122
        return { k, index, text, priority }
      })
      .filter((row) => row.text),
  )
  const picked = new Set<string>()
  // Always retain at least one complete idea from every present section,
  // even if a long user field pushes the estimate past this target.
  let remaining = budget - clipTokens(note) - (note.trim() ? 1 : 0) + 1
  const reserve = new Set(rows.map((row) => row.k))
  for (const row of [...rows].sort((a, b) => b.priority - a.priority)) {
    const cost = clipTokens(row.text) + 1
    if (picked.has(row.text.toLowerCase()) || (!reserve.has(row.k) && cost > remaining)) continue
    picked.add(row.text.toLowerCase())
    reserve.delete(row.k)
    remaining -= cost
  }
  const out: Paragraphs = {}
  for (const row of rows) {
    if (!picked.delete(row.text.toLowerCase())) continue
    out[row.k] = (out[row.k] ? out[row.k] + ', ' : '') + row.text
  }
  return out
}
