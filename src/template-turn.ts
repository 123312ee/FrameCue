import type { Recipe } from './engine.ts'
import type { Orbit } from './orbit-shot.ts'
import type { RigPreset } from './rig-presets.ts'
import { initialOrbit, poseRig } from './pose3d-rig.ts'
import { studioOrbitCamera } from './pose3d-render.ts'
import { poseScene } from './pose3d-scene.ts'
import { dials, isArm, sections, setDials, type Limb } from './rig-edits.ts'
import { baseline, withEdits } from './rig-import.ts'
import { chain, moveEnd, setPole } from './rig-solve.ts'
import { add, axes, dot, len, local, mix, sub, type V } from './rig-vectors.ts'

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
export const usesTurnCamera = (id: string) => turns.has(id)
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
    const origin = baseline(r, part)
    let moved = moveEnd(r.rig, part, origin, goal)
    const solved = chain(poseRig(withEdits(r, moved)), part)
    // When the collision solver pushed a wrist along the torso normal,
    // store its cleared target so opening the shot needs no second push.
    // A reach limit or planted hand can move in a different direction.
    const delta = sub(solved[2], goal)
    if (isArm(part) && len(delta) > 0.6 && Math.abs(dot(delta, pose.body[2])) > len(delta) - 0.01)
      moved = moveEnd(moved, part, origin, solved[2])
    r = withEdits(r, setPole(moved, part, solved, pole))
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

function turnCamera(
  recipe: Recipe,
  id: string,
  turn: number,
  { rig, mesh }: Pick<Orbit['guide'], 'rig' | 'mesh'>,
) {
  const { pitch } = initialOrbit(rig, recipe.parts.angle)
  const view = studioOrbitCamera(mesh, rig, recipe, turn - rearAngle, pitch)
  // Keep the seated crop above the knees and both raised elbows in frame.
  if (id === 'EP11') view.panX += 0.13
  if (id === 'E209') {
    view.zoom *= 0.86
    view.panX = 0
  }
  return view
}

// Solve from a fresh catalogue preset. Callers keep the resulting offsets
// and lens, never a projected mesh or a second copy of the template.
export function templateTurn(original: Recipe, id: string) {
  const turn = turns.get(id)
  if (turn === undefined || original.parts.angle !== 0) return
  const recipe = turnForStudy(original, id, turn)
  const view = turnCamera(recipe, id, turn, poseScene(recipe, 'interaction'))
  return { recipe, view }
}

// A saved pose code alone does not prove the hands or camera still match.
// Regenerate only the expected offsets from the unmodified preset, never
// apply a second turn to the edited, mirrored or restored pose.
export function matchesTemplateTurn(r: Recipe, pose: RigPreset) {
  const turn = turns.get(pose.id)
  if (
    turn === undefined ||
    r.custom.pose?.code !== pose.pose.code ||
    r.custom.pose.view !== pose.pose.view ||
    r.rig?.mirror ||
    r.rig?.face?.yaw !== -65 ||
    r.parts.head !== pose.parts.head ||
    r.parts.torso !== pose.parts.torso
  )
    return false
  const expected = turnForStudy({ ...r, rig: pose.rig }, pose.id, turn)
  return sections.every((part) =>
    dials[part].every((key) => r.rig?.[part]?.[key] === expected.rig?.[part]?.[key]),
  )
}

export function matchesTurnLens(r: Recipe, orbit?: Orbit) {
  const id = r.custom.pose?.code.slice(4)
  if (!id) return false
  const turn = turns.get(id)
  if (
    turn === undefined ||
    !orbit?.settings.follow ||
    !orbit.rear ||
    !orbit.face ||
    orbit.frame !== r.parts.frame ||
    r.parts.angle !== 0 ||
    r.rig?.mirror ||
    r.rig?.face?.yaw !== -65
  )
    return false
  // The fitted crop depends on silhouette extrema. A high-detail export
  // has a denser mesh, so compare its settings against the same sketch
  // used to stage the shot. A full figure has no silhouette-based crop.
  const scene = r.parts.frame === 1 ? orbit.guide : poseScene(r, 'interaction')
  const expected = turnCamera(r, id, turn, scene)
  const view = orbit.settings.view
  return (
    view.yaw === expected.yaw &&
    view.pitch === expected.pitch &&
    view.upper === expected.upper &&
    view.zoom === expected.zoom &&
    view.panX === expected.panX &&
    view.panY === expected.panY
  )
}
