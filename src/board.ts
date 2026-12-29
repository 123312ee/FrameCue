import { matchingPose, type Recipe, type Extend } from './engine.ts'
import type { Pack } from './packs.ts'
// This view keeps the selected artwork separate from the pose mannequin.
// Matching the caption as well as the ID prevents cross-pack substitutions.
export function visualFor(r: Recipe, kind: Extend, pack?: Pack) {
  const custom = r.custom[kind]
  if (custom)
    return pack?.entries.find(
      (e) => e.kind === kind && e.data.code === custom.code && e.data.zh === custom.zh,
    )?.visual
  const id = kind === 'pose' ? matchingPose(r) : r.parts[kind]
  return pack?.entries.find((e) => e.kind === kind && e.builtin && e.base === id)?.visual
}
