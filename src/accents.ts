import records from '../art/accents.json' with { type: 'json' }
import type { Language, Recipe } from './engine.ts'

export const accentKinds = ['accessory', 'prop', 'furniture', 'light'] as const
export type AccentKind = (typeof accentKinds)[number]
export type Accents = Partial<Record<AccentKind, string>>
export type Accent = {
  code: string
  kind: AccentKind
  name: string
  group: string
  zh: string
  en: string
  cue: string
  ambient?: number
  tags: string
  provides?: string[]
  hideClose?: boolean
}
export const accentNames = { accessory: '配饰', prop: '静物', furniture: '家具', light: '布光' }
export const accents: readonly Accent[] = records as Accent[]
const byCode = new Map(accents.map((r) => [r.code, r]))

export function selected(r: Recipe, kind: AccentKind): Accent | undefined {
  const id = r.accents?.[kind]
  const entry = id && byCode.get(id)
  return entry && entry.kind === kind ? entry : undefined
}
export function visible(r: Recipe, kind: AccentKind, frame = r.parts.frame, still?: boolean) {
  const item = selected(r, kind)
  // A projected prop can enter or leave a free camera independently of the body crop.
  if (kind === 'prop' && still !== undefined) return still ? item : undefined
  return item?.hideClose && frame === 3 ? undefined : item
}
/** Closed catalog of reference IDs. Free text, URLs, and cross-category IDs
 * cannot become a prompt, a network request, or an executable option. */
export function readAccents(value: unknown): Accents | undefined {
  if (value == null) return
  if (
    typeof value !== 'object' ||
    Array.isArray(value) ||
    Object.keys(value).length > accentKinds.length
  )
    throw Error('配饰与布景选项无效')
  const next: Accents = {}
  for (const [key, code] of Object.entries(value)) {
    const record = typeof code === 'string' ? byCode.get(code) : undefined
    if (!record || record.kind !== key) throw Error('无法识别的配饰或布景图卡')
    next[record.kind] = record.code
  }
  return Object.keys(next).length ? next : undefined
}
export function sameAccents(a: Recipe, b: Recipe) {
  return accentKinds.every((k) => a.accents?.[k] === b.accents?.[k])
}
export function changeAccents(r: Recipe, values: Accents) {
  const next = structuredClone(r)
  const result = readAccents(values)
  if (result) next.accents = result
  else delete next.accents
  if (next.accents?.light && next.styling?.light) {
    delete next.styling.light
    if (!Object.keys(next.styling).length) delete next.styling
  }
  if (!sameAccents(r, next)) delete next.edit
  return next
}
export function accentText(
  r: Recipe,
  kind: AccentKind,
  lang: Language,
  requires?: string[],
  still?: boolean,
) {
  const card = visible(r, kind, r.parts.frame, still)
  if (!card) return ''
  const support = card.provides?.some((v) => requires?.includes(v))
  if (lang === 'sd') return card.cue
  if (support)
    return lang === 'zh'
      ? '人物使用的支撑物为' + card.name
      : `the model is supported by ${/^[aeiou]/i.test(card.cue) ? 'an' : 'a'} ${card.cue}`
  return card[lang]
}
export function extraSupports(r: Recipe) {
  return visible(r, 'furniture')?.provides ?? []
}
export function activeAccents(r: Recipe, frame = r.parts.frame, still?: boolean): Accents | undefined {
  if (!r.accents) return
  const allowed: Accents = {}
  for (const k of accentKinds) {
    const entry = visible(r, k, frame, still)
    if (entry) allowed[k] = entry.code
  }
  return Object.keys(allowed).length ? allowed : undefined
}
