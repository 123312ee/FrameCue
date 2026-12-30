import { linePoseId } from './shisei.ts'
import { fittedRig, poseRig, projectBody } from './pose3d-rig.ts'
import { buildTraits, describeBuild } from './catalog.ts'
import type { Language, Recipe } from './engine.ts'
import { buildTags } from './tags.ts'
import { cropRank } from './wardrobe.ts'

export function buildPhrase(index: number, frame: number, back: boolean, lang: Language, head = true) {
  const traits = lang === 'sd' ? buildTags[index] : buildTraits[index]?.[lang]
  if (!traits) return ''
  const visible: typeof traits = head ? traits : ['', '', traits[2], traits[3]]
  return describeBuild(visible, frame, back, lang === 'zh' ? '，' : ', ')
}

export function effectiveFrame(recipe: Recipe): number {
  const { frame } = recipe.parts
  const pose = recipe.custom.pose
  return pose?.fixedShot && pose.shot !== undefined && cropRank[frame] > cropRank[pose.shot]
    ? pose.shot
    : frame
}

// One projection drives prompts, OpenPose export, and the visible 3D canvas.
export function framedJoints(recipe: Recipe) {
  const frame = effectiveFrame(recipe)
  const r = frame === recipe.parts.frame ? recipe : { ...recipe, parts: { ...recipe.parts, frame } }
  const rig = poseRig(r)
  const { w, h, project, half, axis } = fittedRig(r, rig)
  return projectBody(rig, w, h, project, half, axis)
}

// A standing pose viewed from overhead may show only the crown, while the
// same lens can show both eyes on a reclining figure. Test the projection.
export function eyesOutOfView(recipe: Recipe) {
  if (!recipe.rig && !linePoseId(recipe) && recipe.parts.angle !== 3 && !recipe.custom.pose?.fixedAngle)
    return false
  const joints = framedJoints(recipe)
  return !joints[14].v && !joints[15].v
}

export { framedJoints as studioJoints }
