import { actionParts } from './catalog.ts'
import { changeCloset, currentCloset, pieceFor, pieceOptions, type Piece } from './closet.ts'
import { validHex } from './closet-materials.ts'
import { applyPose, change, fromPreset, matchingPose, type Recipe } from './engine.ts'
import { mirrorEdits } from './rig-edits.ts'
import { applyRigPreset, matchesRig, rigPresets } from './rig-presets.ts'

const tops = { A: 't01', B: 't42', C: 't167' } as const
const poses = ['AA01', 'BM00', 'BM08'] as const
const lights = [0, 4] as const
const relaxed = rigPresets.find((p) => p.id === 'AA01')!
type Outfit = keyof typeof tops
type Pose = (typeof poses)[number]
type Choice = { id: string; outfit: Outfit; pose: Pose; light: number; recipe: Recipe }
const outfits = Object.keys(tops) as Outfit[]
const options = Object.keys(pieceOptions) as (keyof typeof pieceOptions)[]
const choice = (outfit: Outfit, pose: Pose, recipe: Recipe): Choice => {
  const light = recipe.parts.light
  return { id: '001-' + outfit + '-' + pose + '-L' + light, outfit, pose, light, recipe }
}

// Build independent editable recipes. Leave the original BW0 implicit so
// #001 still qualifies for the existing sample without acquiring a closet.
export function fittingPlan(): Choice[] {
  const plans: Choice[] = []
  for (const outfit of outfits) {
    let base = fromPreset(0)
    if (outfit !== 'A') {
      const closet = currentCloset(base)
      delete closet.pieces.outer
      closet.pieces.top = pieceFor(tops[outfit])
      base = changeCloset(base, closet)
    }
    for (const pose of poses) {
      const look =
        pose === 'AA01' ? applyRigPreset(base, relaxed) : applyPose(base, pose === 'BM00' ? 0 : 8)
      for (const light of lights) plans.push(choice(outfit, pose, change(look, { light })))
    }
  }
  return plans
}

function supports(piece: Piece | undefined, id: string) {
  return (
    piece?.id === id &&
    !piece.source &&
    validHex(piece.color) &&
    piece.fabric === pieceFor(id).fabric &&
    (piece.opacity ?? 100) === 100 &&
    options.every((key) => piece[key] === undefined)
  )
}

function outfitFor(r: Recipe): Outfit | undefined {
  if (!r.closet) return r.custom.outfit ? undefined : 'A'
  if (r.custom.outfit && r.custom.outfit.code !== 'fc-mix') return
  const { pieces, order } = r.closet
  if (!supports(pieces.bottom, 'b01')) return
  const outfit = outfits.find((k) => supports(pieces.top, tops[k]))
  if (!outfit || Object.keys(pieces).length !== (outfit === 'A' ? 3 : 2)) return
  if (outfit === 'A' && !supports(pieces.outer, 'o01')) return
  // A change in layering also changes which garment covers the waistband.
  const layers = order.filter((slot) => pieces[slot]).join('/')
  if (layers !== (outfit === 'A' ? 'top/bottom/outer' : 'top/bottom')) return
  return outfit
}

function poseFor(r: Recipe): Pose | undefined {
  // Mirroring swaps anatomical limbs and reflects their offsets. Undo the
  // transform for comparison only, preserving the actual rig in the result.
  const normal = r.rig?.mirror ? { ...r, rig: mirrorEdits(r.rig) } : r
  if (!r.custom.pose) {
    const index = matchingPose(normal)
    return index === 0 ? 'BM00' : index === 8 ? 'BM08' : undefined
  }
  if (
    r.custom.pose.view !== relaxed.pose.view ||
    r.custom.pose.bodyZh !== relaxed.pose.bodyZh ||
    !actionParts.every((k) => r.parts[k] === relaxed.parts[k]) ||
    !matchesRig(normal, relaxed)
  )
    return
  return 'AA01'
}

// Eligibility for a local asset, never evidence that the file is installed
// or that a new photo was generated. Camera and copy are independent.
export function fittingChoice(r: Recipe): ReturnType<typeof fittingPlan>[number] | undefined {
  const p = r.parts
  if (
    ![
      p.face,
      p.hair,
      p.build,
      p.mood,
      p.outfit,
      p.fabric,
      p.cover,
      p.panel,
      p.shoes,
      p.hosiery,
      p.scene,
      p.style,
    ].every((x) => x === 0) ||
    (p.light !== 0 && p.light !== 4) ||
    r.subject ||
    r.portrait ||
    r.accents ||
    r.custom.face ||
    r.custom.hair ||
    r.custom.scene ||
    Object.keys(r.styling ?? {}).some((k) => k !== 'camera') ||
    Object.keys(r.environment ?? {}).some((k) => k !== 'lens' && k !== 'lensFocus')
  )
    return
  const outfit = outfitFor(r)
  const pose = outfit && poseFor(r)
  return outfit && pose ? choice(outfit, pose, structuredClone(r)) : undefined
}
