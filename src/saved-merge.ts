import { accentKinds } from './accents.ts'
import { readSaved, type Saved } from './engine.ts'

// Use the backup reader's defaults and allowlist on a fresh copy. Set order
// and the order of JSON keys do not change a look. Titles, language, camera
// settings and even an explicitly empty set of locks remain significant.
function importKey(item: Saved) {
  const [row] = readSaved({ format: 'framecue/1', items: [item] })
  row.locks?.sort()
  for (const card of Object.values(row.recipe.custom)) {
    card.requires?.sort()
    card.provides?.sort()
  }
  const accents = row.recipe.accents
  if (accents) row.recipe.accents = Object.fromEntries(accentKinds.map((key) => [key, accents[key]]))
  return JSON.stringify(row)
}

/** Merge validated rows inside the storage lock. Keep all existing copies
 * and their relative order. Storage checks capacity on this final list. */
export function mergeSaved(current: Saved[], incoming: Saved[]) {
  const seen = new Set(current.map(importKey))
  const added = incoming.filter((entry) => {
    const key = importKey(entry)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
  return added.length ? [...added, ...current] : current
}
