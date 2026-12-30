import { ratios } from './catalog.ts'
import type { Recipe } from './engine.ts'
import type { Pack } from './packs.ts'
import { templateById, templateShot, type Template } from './templates.ts'
import { compose, type Frame } from './stage.ts'
import { captureOrbit } from './orbit-shot.ts'
import { initialOrbit, poseRig } from './pose3d-rig.ts'
import { studioOrbitCamera } from './pose3d-render.ts'
import { poseScene } from './pose3d-scene.ts'
import { setDials, type Limb } from './rig-edits.ts'
import { baseline, withEdits } from './rig-import.ts'
import { chain, moveEnd, setPole } from './rig-solve.ts'
import { add, axes, local, mix, type V } from './rig-vectors.ts'

// These original stills look back over the right shoulder. The angles and
// contact targets are staging estimates in model space, not measured depth.
// Leave the seat and knees angled towards the open side of the frame.
const turns = new Map([
  ['EP11', 19],
  ['EQ01', 0],
  ['EQ11', 0],
  ['ET02', 0],
  ['ET10', 0],
  ['EM02', 10],
  ['E209', 6],
  ['E404', 0],
  ['E504', 16],
])
const rearAngle = 118

function turnForStudy(original: Recipe, id: string, yaw: number) {
  let r = withEdits(original, setDials(original.rig, 'body', { yaw }))
  r = withEdits(r, setDials(r.rig, 'face', { yaw: -65 }))
  const pose = poseRig(r)
  const at = local(pose.root, axes(yaw))
  const camera = local(pose.root, axes(yaw - rearAngle))
  const head = local(pose.head, pose.face)
  const collar = local(pose.collar, axes(yaw))
  function place(part: Limb, goal: V, pole: V) {
    const moved = moveEnd(r.rig, part, baseline(r, part), goal)
    r = withEdits(r, moved)
    r = withEdits(r, setPole(moved, part, chain(poseRig(r), part), pole))
  }

  // A narrow stride runs into the picture. Preserve the relative heights
  // of the feet and let the existing solver enforce limb and shoe limits.
  if (pose.mode === 'stand' && id !== 'E209') {
    const narrow = id === 'EQ01' || id === 'EQ11' || id === 'ET02'
    for (const [i, leg] of pose.legs.entries()) {
      const sign = i ? 1 : -1
      const height = leg.ankle[1] - pose.root[1]
      place(
        i ? 'leftLeg' : 'rightLeg',
        camera(sign * (narrow ? -2 : -10), height, sign * (narrow ? 22 : 3)),
        camera(-sign * 4, -40, -40),
      )
    }
  }
  const lowerRight = () => place('rightArm', at(-23, 1, 3), at(-25, 22, 1))
  if (id === 'EQ01' || id === 'ET10') {
    lowerRight()
    place('leftArm', at(12, 12, -12), at(38, 22, -18))
  } else if (id === 'EQ11') {
    place('rightArm', head(-2, -10, 17), at(-46, 15, 15))
    place('leftArm', at(24, 1, -7), at(30, 22, -2))
  } else if (id === 'ET02') {
    lowerRight()
    place('leftArm', at(3, 75, 8), at(25, 68, -8))
    r = withEdits(r, setDials(r.rig, 'leftArm', { tilt: 50 }))
  } else if (id === 'E209') {
    place('rightArm', at(1, 49, 4), collar(-30, -25, 40))
    place('leftArm', at(4, 54, -20), collar(30, -9, -20))
    r = withEdits(r, setDials(r.rig, 'rightArm', { tilt: -50, roll: 30 }))
    r = withEdits(r, setDials(r.rig, 'leftArm', { tilt: -68, roll: -25, yaw: -80 }))
  } else if (id === 'E404') {
    for (const side of [-1, 1])
      place(
        side < 0 ? 'rightArm' : 'leftArm',
        at(side * 34, 6, -side * 13),
        at(side * 27, 25, -side * 3),
      )
  } else {
    for (const [i, { hip, knee }] of pose.legs.entries()) {
      const side = i ? 1 : -1
      const target = add(id === 'E504' ? knee : mix(hip, knee), [side * 2, 12, 0])
      place(i ? 'leftArm' : 'rightArm', target, at(22 * side, 30, -1))
    }
  }
  return r
}

// Template previews and their two export sizes share one orbit. Always
// start with the catalogue shot so a user's partial edits or saved camera
// cannot enter the projection. Preserve the authored text and source rig.
export function correctedTemplateFrame(t: Template, pack: Pack, edge = 1024): Frame {
  const shot = templateShot(t)
  const base = compose(shot, pack, edge, true)
  const id = t.pose.id,
    turn = turns.get(id)
  if (
    turn === undefined ||
    t.variation ||
    !t.night ||
    t.cast < 0 ||
    t.cast > 2 ||
    templateById(t.id) !== t ||
    base.view ||
    shot.recipe.parts.angle !== 0
  )
    return base
  const recipe = turnForStudy(shot.recipe, id, turn)
  const { mesh, rig } = poseScene(recipe, 'interaction')
  const { pitch } = initialOrbit(rig, recipe.parts.angle)
  const view = studioOrbitCamera(mesh, rig, recipe, turn - rearAngle, pitch)
  // Keep the seated crop above the knees and both raised elbows in frame.
  if (id === 'EP11') view.panX += 0.13
  if (id === 'E209') {
    view.zoom *= 0.86
    view.panX = 0
  }
  const settings = { view, follow: true, bones: false, depth: false, move: false }
  const [a, b] = ratios[recipe.ratio].split(':').map(Number)
  const scale = Math.min(2048, Math.max(100, edge)) / Math.max(a, b)
  const orbit = captureOrbit(recipe, mesh, rig, settings, Math.round(a * scale), Math.round(b * scale))
  return orbit ? { ...base, view: orbit, guide: () => orbit.guide } : base
}
