import type { Recipe } from './engine.ts'
import { isEveningId } from './closet-catalog.ts'

// Shared by saved work, imports and the catalogue. This leaf depends on no
// view or selection state, so checking a manifest cannot create a Studio.
export function restricted(r: Recipe) {
  return (
    !!r.custom.pose?.code.startsWith('FC2-E') ||
    Object.values(r.closet?.pieces ?? {}).some((p) => isEveningId(p?.id))
  )
}
