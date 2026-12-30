import type { Model } from './model-photo.ts'
import type { Template } from './templates.ts'

// Display order only. The source array also owns bookmarks and template URLs.
const opening = [
  ['EP07', 'EP05', 'EP09'],
  ['EP10', 'EP08', 'EP06'],
  ['ES01', 'E211', 'ER06'],
  ['ER07', 'E411', 'EP03'],
  ['E107', 'EM08', 'EP12'],
  ['ER04', 'ES05', 'E512'],
  ['EP01', 'E208', 'ES06'],
  ['E101', 'EP11', 'EM09'],
].flat()
const order = new Map(opening.map((id, position) => [id, position]))

export function featuredTemplates(rows: Template[]) {
  const rank = (t: Template) => order.get(t.pose.id) ?? opening.length
  return rows.slice().sort((a, b) => rank(a) - rank(b))
}

// A nearby pose can contradict the selected gesture or even its stance.
// Match the reviewed pose/source pairs only. A new source or a personal
// photo can replace a retired preview without changing any bookmark.
const mismatches = new Map([
  ['EJ06', 'EP08'],
  ['EJ10', 'EP08'],
  ['EG04', 'EP10'],
  ['EI04', 'EP07'],
  ['EA08', 'C166'],
  ['ED02', 'X016-0'],
  ['ED09', 'Y014-0'],
  ['EF02', 'X019-0'],
  ['EG09', 'E39'],
  ['EG10', 'E47'],
  ['EH02', 'Z047-1'],
  ['EH05', 'EH05-0'],
  ['EH10', 'EH08-2'],
  ['EK09', 'E45'],
  ['EL01', 'EA05-0'],
  ['EL09', 'ED07-0'],
  ['EW10', 'Y020-0'],
  ['EX02', 'EH08-0'],
  ['EX07', 'E41'],
  ['EY03', 'E41'],
  ['EX08', 'EH05-0'],
  ['EX10', 'EN08'],
])

type Reference = Pick<Model, 'url' | 'name' | 'custom' | 'sourceId'>
type Lookup = (id: string) => Reference | undefined
export function mismatchedReference(id: string, ref: Reference | undefined) {
  return !!ref?.sourceId && !ref.custom && ref.name === '同类动作' && mismatches.get(id) === ref.sourceId
}

// The posture and gaze match. The hand contact differs. Use in the gallery
// only, always labelled as approximate, never as an exact pose or export.
export function similarStill(id: string, ref: Reference | undefined, lookup: Lookup) {
  if (id !== 'EJ10' || (ref && !mismatchedReference(id, ref))) return
  const candidate = lookup('ES06')
  if (candidate?.name === 'AI 样片' && !candidate.custom && candidate.sourceId === 'ES06') return 'ES06'
  return undefined
}

// modelAt resolves the same figure ID to the same cutout URL, even offline.
// Resolve only the visible cards to keep assets lazy.
export function repeatedReferences(page: Template[], lookup: Lookup) {
  const owners = new Map<string, { id: string; near: boolean }>()
  const repeated = new Set<string>()
  for (const t of page) {
    if (!t.night || t.variation) continue
    const ref = lookup(t.pose.id)
    if (!ref || ref.custom) continue
    const near = ref.name === '同类动作'
    if (mismatchedReference(t.pose.id, ref)) {
      repeated.add(t.id)
      continue
    }
    const prior = owners.get(ref.url)
    if (prior && near) repeated.add(t.id)
    else {
      if (prior?.near) repeated.add(prior.id)
      owners.set(ref.url, { id: t.id, near })
    }
  }
  return repeated
}
