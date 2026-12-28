import {
  type Language,
  type Recipe,
  type Saved,
  prompt,
  readRecipe,
  readSaved,
  snapshot,
  titleFor,
} from './engine.ts'
import { unsafeText } from './plan-options.ts'

export type Wording = { title: string; positive: string; negative: string }
export type EditDraft = Wording & { base: Saved; applied?: true }
export const draftLimit = 10
export const draftsKey = 'framecue.drafts.1'

export function originalWording(recipe: Recipe, language: Language): Wording {
  const { positive, negative } = prompt(recipe, language)
  return { title: (titleFor(recipe) + ' · 手改稿').slice(0, 50), positive, negative }
}

// The lock state can change without affecting the text. Keep it with the
// restorable copy, not the identity. Normalize legacy fields and key order.
function identity(r: Recipe, l: Language) {
  return JSON.stringify([l, readRecipe(snapshot(r, l).recipe)])
}
function decode(value: unknown): EditDraft | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return
  const { base, title, positive, negative } = value as Partial<EditDraft>
  if (
    typeof title !== 'string' ||
    title.length > 50 ||
    typeof positive !== 'string' ||
    positive.length > 8000 ||
    typeof negative !== 'string' ||
    negative.length > 3000
  )
    return
  try {
    const [source] = readSaved({ format: 'framecue/1', items: [base] })
    if (!source.language || source.shot || source.plan) return
    const applied =
      (value as Partial<EditDraft>).applied === true &&
      source.recipe.edit?.positive === positive &&
      source.recipe.edit.negative === negative
    const entry: EditDraft = {
      base: source,
      title,
      positive,
      negative,
      ...(applied ? { applied: true } : {}),
    }
    if (!unsafeText(entry)) return entry
  } catch {
    /* Ignore only the unreadable entry. */
  }
  return undefined
}
type StorageArea = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
// Only manually edited text and its selectable settings live here. No image,
// browser permission, agent instruction or generated file is retained.
export class DraftShelf {
  readonly entries: EditDraft[] = []
  private ids = new WeakMap<EditDraft, string>()
  volatile = false
  private area: () => StorageArea
  constructor(area: () => StorageArea = () => sessionStorage) {
    this.area = area
    try {
      const raw = area().getItem(draftsKey)
      if (!raw || raw.length > 2500000) return
      const items = JSON.parse(raw)
      if (!Array.isArray(items)) return
      for (const row of items.slice(0, draftLimit)) {
        const entry = decode(row)
        if (!entry || this.find(entry.base.recipe, entry.base.language!)) continue
        this.entries.push(entry)
        this.ids.set(entry, identity(entry.base.recipe, entry.base.language!))
      }
    } catch {
      this.volatile = true
    }
  }
  find(r: Recipe, lang: Language) {
    if (!this.entries.length) return
    const key = identity(r, lang)
    return this.entries.find((entry) => this.ids.get(entry) === key)
  }
  private flush() {
    try {
      const storage = this.area()
      const list = this.entries.filter((d) => !unsafeText(d))
      if (list.length) storage.setItem(draftsKey, JSON.stringify(list))
      else storage.removeItem(draftsKey)
      this.volatile = false
    } catch {
      this.volatile = true
    }
  }
  remove(entry?: EditDraft) {
    const index = entry ? this.entries.indexOf(entry) : -1
    if (index < 0) return
    this.entries.splice(index, 1)
    this.flush()
  }
  pending(r: Recipe, lang: Language) {
    const found = this.find(r, lang)
    return !!found && !found.applied
  }
  update(base: Saved, wording: Wording, applied = false) {
    const { recipe, language } = base
    if (!language) throw Error('缺少草稿语言')
    const start = originalWording(recipe, language)
    const old = this.find(recipe, language)
    const { title, positive, negative } = wording
    if (
      !applied &&
      title === start.title &&
      positive === start.positive &&
      negative === start.negative
    ) {
      this.remove(old)
      return
    }
    if (old) this.entries.splice(this.entries.indexOf(old), 1)
    const entry: EditDraft = { base, title, positive, negative, ...(applied ? { applied: true } : {}) }
    this.entries.unshift(entry)
    this.ids.set(entry, identity(recipe, language))
    if (this.entries.length > draftLimit) this.entries.length = draftLimit
    this.flush()
    return entry
  }
}
