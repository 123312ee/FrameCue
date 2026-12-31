/** Compare JSON-shaped shot data, including arrays whose order matters.
 * The saved-plan reader reorders some fields and omits undefined keys. */
export function sameData(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false
  if (Array.isArray(a) || Array.isArray(b))
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((x, i) => sameData(x, b[i]))
    )
  const left = a as Record<string, unknown>,
    right = b as Record<string, unknown>
  for (const key of Object.keys(left)) {
    if (left[key] !== undefined && (!Object.hasOwn(right, key) || !sameData(left[key], right[key])))
      return false
  }
  return Object.keys(right).every(
    (key) => right[key] === undefined || (Object.hasOwn(left, key) && left[key] !== undefined),
  )
}
