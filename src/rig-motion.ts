import type { Recipe, Language } from './engine.ts'
import { orbitMotion } from './orbit-motion.ts'
import { framedStudy } from './pose3d-still-view.ts'
import { fittedRig, poseRig, projectBody } from './pose3d-rig.ts'

// No mesh allocation in the text editor. The studio sheet and the orbit
// path each supply the same language routine with their actual projection.
export function editedMotion(r: Recipe, lang: Language = 'zh') {
  const rig = poseRig(r)
  const { w, h, project, half, axis } = fittedRig(r, rig)
  return orbitMotion(
    r,
    framedStudy(rig, { w, h, project }),
    projectBody(rig, w, h, project, half, axis),
    lang,
    axis,
  )
}
