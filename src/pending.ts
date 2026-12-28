import { readSaved, type Recipe, type TrialSettings, type Language, type Lock } from './engine.ts'
import { unsafeText } from './plan-options.ts'

// A temporary same-tab bookmark. Reading a bookmark only resumes GET polling,
// never submits a new generation or sends the saved recipe to the worker.
export type Pending = {
  id: string
  since: number
  recipe: Recipe
  language?: Language
  locks?: Lock[]
  options: TrialSettings
  key: string
  skipped: string[]
}

const name = 'framecue.pending/1'
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/
const required = (value: unknown) => typeof value === 'string' && value.length <= 24

export function parseTicket(text: string, now = Date.now()): Pending | undefined {
  if (text.length > 96000) return
  try {
    const { id, since, recipe, options, key, skipped, language, locks } = JSON.parse(text)
    if (
      typeof id !== 'string' ||
      !uuid.test(id) ||
      !Number.isSafeInteger(since) ||
      since > now ||
      now - since > 60 * 60000 ||
      typeof key !== 'string' ||
      key.length > 4096 ||
      !Array.isArray(skipped) ||
      skipped.length > 5 ||
      !skipped.every(required)
    )
      return
    const [item] = readSaved({
      format: 'framecue/1',
      items: [{ title: 'pending', recipe, shot: options, language, locks }],
    })
    if (item.shot && !unsafeText(item))
      return {
        id,
        since,
        recipe: item.recipe,
        options: item.shot,
        key,
        skipped,
        ...(item.language ? { language: item.language } : {}),
        ...(item.locks ? { locks: item.locks } : {}),
      }
  } catch {
    /* Malformed session data cannot start or cancel tasks. */
  }
  return undefined
}

export function resumeTicket() {
  try {
    const text = sessionStorage.getItem(name)
    if (!text) return
    const ticket = parseTicket(text)
    if (!ticket) sessionStorage.removeItem(name)
    return ticket
  } catch {
    return
  }
}
export function pinTicket(value: Pending) {
  try {
    const text = JSON.stringify(value)
    if (!parseTicket(text)) return false
    sessionStorage.setItem(name, text)
    return true
  } catch {
    return false
  }
}
export function forgetTicket(id: string) {
  try {
    if (resumeTicket()?.id === id) sessionStorage.removeItem(name)
  } catch {
    /* Storage disabled. */
  }
}
