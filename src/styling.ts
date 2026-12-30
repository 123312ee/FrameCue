import type { Recipe, Language } from './engine.ts'
import { refitPlan } from './plan-card.ts'
import { makeupSets, type MakeupSet } from './makeup.ts'
import { characterSets, characterText, type CharacterSet } from './character-sets.ts'
import { photoRecipes, type PhotoRecipe } from './photo-album.ts'
export const styleSections = {
  makeup: '妆容',
  mood: '表情',
  build: '身形',
  light: '灯光',
  camera: '机位',
  style: '风格',
}
export type StyleKind = keyof typeof styleSections
export type Styling = Partial<Record<StyleKind, string>>
export type StylingCard = CharacterSet | PhotoRecipe | MakeupSet
export const styleCards: StylingCard[] = [...makeupSets, ...characterSets, ...photoRecipes]
const byId = new Map(styleCards.map((row) => [row.id, row]))
export function readStyling(v: unknown): Styling | undefined {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw Error('样式选择格式无效')
  const parsed: Styling = {}
  for (const [kind, id] of Object.entries(v)) {
    if (!Object.hasOwn(styleSections, kind) || typeof id !== 'string' || byId.get(id)?.kind !== kind)
      throw Error('未知的样式编号。')
    parsed[kind as StyleKind] = id
  }
  return Object.keys(parsed).length ? parsed : undefined
}
export function chosenStyle(r: Recipe, k: StyleKind) {
  const card = byId.get(r.styling?.[k] ?? '')
  return card?.kind === k ? card : undefined
}
export function stylePhrase(
  r: Recipe,
  k: StyleKind,
  lang: Language,
  frame = r.parts.frame,
  rear = false,
) {
  const card = chosenStyle(r, k)
  if (!card) return ''
  if (card.kind === 'build' || card.kind === 'mood') return characterText(card, lang, frame, rear)
  return lang === 'zh' ? card.zh : lang === 'sd' ? card.keywords : card.en
}
// A subsequent manual pick takes precedence over any card that previously
// set this control. Never let an old preset label mask a changed value.
export function releaseStyle(recipe: Recipe, k: StyleKind) {
  if (recipe.styling?.[k]) delete recipe.styling[k]
  if (recipe.styling && Object.keys(recipe.styling).length === 0) delete recipe.styling
}
export function useStyle(r: Recipe, card: StylingCard) {
  const next = structuredClone(r)
  delete next.edit
  next.styling = { ...next.styling, [card.kind]: card.id }
  if (card.kind === 'makeup') {
    next.portrait = { ...next.portrait, makeup: card.base, lip: card.lip }
  } else if (card.kind === 'build') {
    next.parts.build = card.base
    refitPlan(r, next)
    next.portrait = { ...next.portrait, ...card.portrait }
  } else if (card.kind === 'mood') next.parts.mood = card.base
  else {
    if (card.kind === 'light') {
      next.parts.light = card.base
      if (next.accents?.light) delete next.accents.light
      if (next.environment) {
        delete next.environment.source
        delete next.environment.fill
      }
    } else if (card.kind === 'camera') {
      next.parts.angle = card.base
      if (next.environment) {
        delete next.environment.lens
        delete next.environment.lensFocus
      }
    } else {
      next.parts.style = card.base
      if (next.environment) delete next.environment.palette
    }
    if (next.environment && !Object.keys(next.environment).length) delete next.environment
    if (next.accents && !Object.keys(next.accents).length) delete next.accents
  }
  return next
}
