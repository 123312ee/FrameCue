import people from '../art/people.json' with { type: 'json' }
import type { Language } from './engine.ts'
import { traits, type Portrait } from './portrait.ts'

export type CharacterSet = {
  id: string
  kind: 'build' | 'mood'
  name: string
  group: string
  zh: string
  en: string
  keywords: string
  base: number
  portrait: Portrait
}
type Phrase = [zh: string, en: string]
type BodyRow = [
  name: string,
  base: number,
  height: number,
  shoulder: number,
  waist: number,
  legs: number,
  upper: Phrase,
  back: Phrase,
  hips: Phrase,
  limbs: Phrase,
]
// Smile curvature, lid opening, inner brow rise, outer brow slope,
// lip separation, optional single-sided accent, horizontal lip width.
type FacePose = [number, number, number, number, number, number?, number?]
type MoodRow = [name: string, base: number, zh: string, en: string, keywords: string, pose: FacePose]
const poses = new Map<string, FacePose>()
const bodyRows = new Map<string, BodyRow>()
export const characterSets: CharacterSet[] = []
const number = (i: number) => String(i).padStart(3, '0')

export function expressionPose(id?: string) {
  return id ? poses.get(id) : undefined
}

// Select the visible clauses of a body study from the actual camera crop.
// The shoulder line remains useful in a tight portrait, the abdomen and
// lower body do not. Character identity and head pose stay independent.
export function characterText(card: CharacterSet, lang: Language, frame = 1, rear = false) {
  const zh = lang === 'zh'
  if (card.kind === 'mood') return rear ? '' : zh ? card.zh : lang === 'sd' ? card.keywords : card.en
  const body = bodyRows.get(card.id)
  if (!body) return zh ? card.zh : card.en
  const [, , height, shoulder, , , upper, back, hips, limbs] = body
  const full = frame === 1
  const k = zh ? 0 : 1
  const label = (trait: 'height' | 'shoulder', i: number) =>
    traits[trait][zh ? 'words' : 'translations'][i]
  const word =
    rear && shoulder === 4
      ? zh
        ? '肩颈过渡自然'
        : 'a smooth nape-to-shoulder line'
      : label('shoulder', shoulder)
  return [
    full && label('height', height),
    word,
    frame !== 3 && (rear ? back : upper)[k],
    [1, 2, 4].includes(frame) && hips[k],
    full && limbs[k],
  ]
    .filter(Boolean)
    .join(zh ? '，' : ', ')
}

function builds(group: string, rows: BodyRow[]) {
  for (const row of rows) {
    const [name, base, height, shoulder, waist, legs] = row
    const id = 'FCB' + number(bodyRows.size + 1)
    bodyRows.set(id, row)
    const card: CharacterSet = {
      id,
      kind: 'build',
      name,
      group,
      base,
      portrait: { height, shoulder, waist, legs },
      zh: '',
      en: '',
      keywords: '',
    }
    card.zh = characterText(card, 'zh')
    card.en = characterText(card, 'en')
    card.keywords = characterText(card, 'sd')
    characterSets.push(card)
  }
}
function moods(group: string, rows: MoodRow[]) {
  for (const [name, base, zh, en, keywords, pose] of rows) {
    const id = 'FCM' + number(poses.size + 1)
    poses.set(id, pose)
    characterSets.push({ id, kind: 'mood', name, group, base, portrait: {}, zh, en, keywords })
  }
}

for (const { group, rows } of people.builds) builds(group, rows as BodyRow[])
for (const { group, rows } of people.moods) moods(group, rows as MoodRow[])
