import { option, subjectFor, mirrorCue, type Recipe, type Prompt, type Language } from './engine.ts'
import { portraitPart } from './portrait.ts'
import { stylePhrase } from './styling.ts'
import { sectionIds } from './brief.ts'
import { readingMotion } from './rig-presets.ts'
import { closetText } from './closet.ts'
import { nearShoulder, type Orbit } from './orbit-shot.ts'
import { hiddenPalms } from './contact-visibility.ts'

// A gesture, object and hand stay in one unit. Keep free-form SD weighting
// expressions intact, even when they contain nested, escaped commas.
function phrases(text: string) {
  const out: string[] = []
  let start = 0,
    depth = 0
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '\\') i++
    else if ('([{'.includes(text[i])) depth++
    else if (')]}'.includes(text[i])) depth = Math.max(0, depth - 1)
    else if (!depth && text[i] === ',') {
      out.push(text.slice(start, i).trim())
      start = i + 1
    }
  }
  out.push(text.slice(start).trim())
  return out.filter(Boolean)
}

function unique(words: string[]) {
  const seen = new Set<string>()
  return words.filter((word) => {
    const key = word.trim().toLowerCase()
    if (!key || seen.has(key)) return false
    seen.add(key)
    return true
  })
}

/** Prioritise a complete gesture over camera metadata and background objects.
 * Reordering happens only inside generated blocks, never across a hand edit. */
export function modelTags(blocks: Prompt['blocks'], weighted: boolean) {
  const block = (name: string) => blocks.find((b) => b.name === name)?.text ?? ''
  const [subject, ...traits] = phrases(block('人物'))
  const clothes = unique(phrases(block('服饰')))
  const action = unique(phrases(block('动作')))
  const contact = action.filter((t) =>
    /\b(?:hands?|palms?|fingertips?|fingers?|wrist|grip(?:ping)?|holding|pocket|support(?:ing|ed)?|braced|reading|chin|prone|elbows?|eyes lowered|gaze lowered|crossed feet|looking back)\b/i.test(
      t,
    ),
  )
  const camera = phrases(block('镜头')).filter((t) => !/aspect ratio|^solo$|^clean composition$/.test(t))
  const place = phrases(block('环境'))
  const emphasis = clothes
    .slice(0, 3)
    .map((tag, i) =>
      weighted && !/[()[\]:]/.test(tag) ? '(' + tag + ':' + (i === 0 ? 1.25 : 1.13) + ')' : tag,
    )
  return unique([
    subject,
    ...emphasis,
    ...contact,
    ...action,
    ...camera,
    ...clothes.slice(3),
    ...place,
    ...traits,
    block('补充'),
  ]).join(', ')
}

const degrees = /(?:约| about )?[-+]?\d+(?:\.\d+)?°/g

function photographicMotion(live: string, zh: boolean) {
  // Keep the gesture and supporting contacts. Per-joint measurements and
  // individual finger settings remain available in the professional text.
  const clauses = live.split(zh ? /[。，]/ : /(?:, |\. (?=[A-Z]))/)
  const detail = zh
    ? /^(?:人物[左右][肘膝](?:弯曲约|接近伸直)|四指并拢、|手腕[内外][屈偏]|指尖[内外]倾)/
    : /^(?:her (?:left|right) (?:elbow|knee) (?:bent about|almost straight)|(?:thumb|index finger|middle finger|ring finger|little finger) (?:slightly bent|bent|curled|extended)|wrist (?:flexed|extended) about)/i
  return clauses
    .filter((t) => t && !detail.test(t))
    .map((t) => t.replace(degrees, ''))
    .join(zh ? '，' : ', ')
}

// Stale paragraph edits remain attached for undo, but only a section
// actually present in the current text suppresses automatic reordering.
export function manualSection(r: Recipe, lang: Language, p: Prompt, i: number) {
  const id = sectionIds[i]
  return (
    !!id &&
    r.script?.lang === lang &&
    r.script.edits[id] != null &&
    r.script.edits[id] === p.blocks[i]?.text
  )
}

/** Use the actual camera, current garments and contact cues, without the
 * professional draft's numerical articulation or reference-sheet directions. */
export function photoBrief(
  r: Recipe,
  lang: Language,
  p: Prompt,
  ratio: string,
  rear: boolean,
  studyVisible: boolean,
  orbit?: Orbit,
) {
  if (r.edit?.lang === lang) return p.positive
  const manual = (i: number) => manualSection(r, lang, p, i)
  if (lang === 'sd') return p.blocks.some((_, i) => manual(i)) ? p.positive : modelTags(p.blocks, false)
  const zh = lang === 'zh'
  const text = (i: number) => p.blocks[i]?.text ?? ''
  const comma = zh ? '，' : ', '
  const line = (values: string[]) => unique(values).join(comma)
  const finish = (value: string) => {
    if (!value) return ''
    const s = value.replace(/[。.]+$/, '')
    if (!s) return ''
    return zh ? s + '。' : s[0].toUpperCase() + s.slice(1) + '.'
  }
  const word = (k: 'hair' | 'mood' | 'angle' | 'frame') => {
    const o = option(r, k)
    return zh ? o.zh : o.en || o.zh
  }
  const identity = portraitPart(r, lang, !rear, !rear)
  const hair = orbit && !orbit.head ? '' : line([identity.withoutColor(word('hair')), identity.hair])
  const hidden =
    rear || (!r.custom.pose?.headEdited && ['closed', 'occluded'].includes(r.custom.pose?.view ?? ''))
  const mood = hidden ? '' : stylePhrase(r, 'mood', lang) || word('mood')
  const subject = r.accents?.light === 'XL047' ? text(0) : line([subjectFor(r, lang), hair, mood])
  const live = orbit ? text(2) : (p.core?.action ?? text(2))
  const reading =
    studyVisible && readingMotion(r, lang, orbit?.points, false, orbit && hiddenPalms(orbit.guide))
  const motion = reading || (live.includes('°') ? photographicMotion(live, zh) : live)
  const wardrobe =
    r.closet && !r.accents?.accessory && r.accents?.light !== 'XL047'
      ? (closetText(r, lang, true) ?? text(1))
      : (p.core?.wardrobe ?? text(1))
  const crop =
    r.parts.frame === 1 && !r.parts.shoes
      ? zh
        ? '全身入镜，手脚周围留少量余地'
        : 'full figure with room around hands and feet'
      : rear && r.parts.frame === 3
        ? zh
          ? '头肩近景'
          : 'close crop of the head and shoulders'
        : word('frame')
  const lens = orbit
    ? line([
        zh ? orbit.label : orbit.labelEn,
        nearShoulder(orbit, lang),
        zh ? orbit.pitch : orbit.pitchEn,
        zh ? orbit.crop : orbit.cropEn,
      ])
    : line([stylePhrase(r, 'camera', lang) || word('angle'), crop])
  const camera = line([ratio + (zh ? ' 画幅' : ' aspect ratio'), lens, mirrorCue(r, lang)])
  const section = (i: number, value: string) => (manual(i) ? text(i) : finish(value))
  return [
    section(0, subject),
    section(2, motion),
    section(1, wardrobe),
    section(3, p.core?.scene ?? text(3)),
    section(4, camera),
    text(5),
  ]
    .filter(Boolean)
    .join(zh ? '' : ' ')
}
