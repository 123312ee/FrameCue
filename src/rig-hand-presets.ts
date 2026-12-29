import handGroups from '../art/hands.json' with { type: 'json' }
import { fingerDials, setDials, type Dials } from './rig-edits.ts'
import type { Recipe } from './engine.ts'

// Curl percentages in anatomical order, extra finger spread, thumb swivel,
// opposition, optional pad meeting the thumb (index=1 … little=4).
type Row = [
  name: string,
  en: string,
  thumb: number,
  index: number,
  middle: number,
  ring: number,
  little: number,
  splay: number,
  thumbYaw: number,
  opposition: number,
  touch?: number,
]
export type HandPreset = { id: string; group: string; name: string; en: string; dials: Dials }
function family(key: string, group: string, rows: Row[]): HandPreset[] {
  return rows.map(
    ([name, en, thumb, index, middle, ring, little, splay, thumbYaw, opposition, touch], i) => ({
      id: key + String(i + 1).padStart(2, '0'),
      name,
      en,
      group,
      dials: {
        thumb,
        index,
        middle,
        ring,
        little,
        splay,
        thumbYaw,
        opposition,
        ...(touch && { touch }),
      },
    }),
  )
}
export const handPresets = (handGroups as [string, string, Row[]][]).flatMap(([code, label, entries]) =>
  family(code, label, entries),
)

const signature = (d: Dials) => fingerDials.map((k) => d[k] ?? 0).join('/')
const byDigits = new Map(handPresets.map((h) => [signature(h.dials), h]))
export function selectedHand(d: Dials) {
  if (d.shape || d.index === undefined) return
  return byDigits.get(signature(d))
}
export function applyHandPreset(
  recipe: Recipe,
  part: 'leftArm' | 'rightArm',
  preset: HandPreset,
): Recipe {
  const next = {
    ...recipe,
    rig: setDials(recipe.rig, part, { shape: undefined, touch: undefined, ...preset.dials }),
  }
  delete next.edit
  return next
}
