import { poseRig, add } from '../src/pose3d-rig.ts'
import { hand } from '../src/pose3d-figure.ts'
import { Sculpt } from '../src/pose3d-mesh.ts'
import { toneSkin } from '../src/rig-styling.ts'
export function handModel(r, side, preset) {
  const rig = poseRig(r),
    model = new Sculpt()
  const palm = rig.root
  const sign = side === 'rightArm' ? -1 : 1
  const arm = {
    ...rig.arms[sign === 1 ? 1 : 0],
    adjusted: preset.dials,
    palm,
    wrist: add(palm, [0, -4.2, 0]),
    forward: [0, 1, 0],
    inside: [0, 0, 1],
  }
  hand(model, arm)
  const mesh = model.finish()
  toneSkin(mesh, r)
  return { mesh, rig }
}
import { camera, projectMesh } from '../src/pose3d-render.ts'
export function handGuide(preset, w, h, r) {
  const { mesh, rig } = handModel(r, 'rightArm', preset)
  return { mesh, rig, w, h, projection: projectMesh(mesh, rig, camera(18, 5), w, h) }
}
