import type { Recipe } from './engine.ts'
import { LocalList } from './storage.ts'
import { readPreferences, rateLook, ratingOf, preferenceCount, type Preferences } from './stylist.ts'

export type Taste = { enabled: boolean; preferences: Preferences }
export type Rating = -1 | 0 | 1
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
const initial = (): Taste => ({ enabled: true, preferences: readPreferences() })
function decode(raw: unknown): Taste[] {
  if (
    !raw ||
    typeof raw !== 'object' ||
    !('version' in raw) ||
    raw.version !== 1 ||
    !('enabled' in raw) ||
    typeof raw.enabled !== 'boolean' ||
    !('preferences' in raw)
  )
    throw Error('偏好格式无法识别，未覆盖原记录。')
  return [{ enabled: raw.enabled, preferences: readPreferences(raw.preferences) }]
}

/** Ratings are stored separately from the working recipe, favorites and exports.
 * Use the shared origin lock so a change in one tab can't erase a newer vote. */
export function createTaste(area?: () => Store) {
  const store = new LocalList<Taste>(
    'framecue.taste.1',
    decode,
    ([state]) => JSON.stringify({ version: 1, ...state }),
    area,
  )
  const current = () => store.read()[0] ?? initial()
  const change = async (edit: (state: Taste) => Taste) => {
    const next = await store.update(([state = initial()]) => {
      const value = edit(state)
      const { likes, dislikes } = preferenceCount(value.preferences)
      return value.enabled && !likes && !dislikes ? [] : [value]
    })
    return next[0] ?? initial()
  }
  return {
    key: store.key,
    get temporary() {
      return store.temporary
    },
    current,
    toggle: (enabled: boolean) => change((state) => ({ ...state, enabled })),
    clear: () => change((state) => ({ ...state, preferences: readPreferences() })),
    rate: (recipe: Recipe, value: Rating) =>
      change((state) =>
        state.enabled ? { ...state, preferences: rateLook(state.preferences, recipe, value) } : state,
      ),
    rating: (recipe: Recipe) => ratingOf(current().preferences, recipe),
  }
}
