import {
  readSaved,
  exportSaved,
  snapshot,
  type Saved,
  type Recipe,
  type Language,
  type Lock,
} from './engine.ts'
import { unsafeText } from './plan-options.ts'
const key = 'framecue-autosave-v2'
let lastWrite = ''
type State = {
  recipe: Recipe
  lang: Language
  locks: Set<Lock>
  section: number
  source?: Saved
  flatPreview?: boolean
}
type Session = { item: Saved; section: number; flat: boolean }
export function lastSession(): Session | undefined {
  try {
    const v = JSON.parse(localStorage.getItem(key) || 'null')
    if (
      !v ||
      v.version !== 1 ||
      unsafeText(v) ||
      !Number.isInteger(v.section) ||
      v.section < 0 ||
      v.section > 4
    )
      return
    const [item] = readSaved(v.data)
    if (!item) return
    return { item, section: v.section, flat: v.flat === true }
  } catch {
    return
  }
}
export function storeSession(s: State) {
  try {
    const item = snapshot(s.recipe, s.lang, s.source?.title, s.locks)
    if (s.source?.shot) item.shot = s.source.shot
    if (s.source?.plan && item.recipe.edit) item.plan = s.source.plan
    if (unsafeText(item)) return false
    const data = JSON.parse(exportSaved([item]))
    const encoded = JSON.stringify({ version: 1, data, section: s.section, flat: !!s.flatPreview })
    // Closing an idle tab should not overwrite a more recent edit in another.
    if (encoded !== lastWrite) {
      localStorage.setItem(key, encoded)
      lastWrite = encoded
    }
    return true
  } catch {
    return false
  }
}
