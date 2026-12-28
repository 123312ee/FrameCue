import { visible } from './accents.ts'
import type { Recipe } from './engine.ts'
import type { Sculpt } from './pose3d-mesh.ts'
import { axes, clamp, fittedRig, initialOrbit, local, type Rig } from './pose3d-rig.ts'
import {
  sax,
  trumpet,
  flute,
  telescope,
  cameraStill,
  headphones,
  microphone,
} from './pose3d-still-studio.ts'
import {
  parasol,
  fan,
  palace,
  gaiwan,
  scroll,
  lamp,
  crystal,
  hourglass,
  roses,
} from './pose3d-still-atelier.ts'
import { Piece, type Contact } from './pose3d-still-kit.ts'
import { bowed, plucked, zither } from './pose3d-still-strings.ts'
import { bicycle, racket, skate, skateboard, surfboard } from './pose3d-still-sport.ts'

// The composition pass can project contacts without reverse-engineering a mesh.
// Keep them with the live, unmodified pose, never in saved recipes or a global scene.
const feet = new WeakMap<Rig, Contact[]>()
export function stillContacts(rig: Rig): readonly Contact[] {
  return feet.get(rig) ?? []
}

/** Place a single accent outside the actor bounds. Never change the fitted rig:
 * a camera orbit reveals the backs of stands and the real distance to the prop. */
export function stillLife(m: Sculpt, rig: Rig, r: Recipe) {
  feet.delete(rig)
  const id = visible(r, 'prop')?.code
  if (!id) return
  const contacts: Contact[] = []
  feet.set(rig, contacts)
  placeStill(m, fittedRig(r, rig), r.parts.angle, id, contacts)
}

// The prompt inspector uses the same placement with a projection-only sink.
// No contact or other live scene state is needed for a visibility query.
export function placeStill(
  m: Sculpt,
  lens: ReturnType<typeof fittedRig>,
  angle: number,
  id: string,
  contacts: Contact[] = [],
) {
  const { rig, project, w, scale, frame } = lens
  const { yaw } = initialOrbit(rig, angle)
  const stage = local([rig.root[0], 0, rig.root[2]], axes(yaw))
  const center = project(rig.root)[0] / w
  const low = rig.root[1] < 60
  const sofa = rig.mode === 'seat' && rig.tags.some((t) => ['sofa', 'armchair', 'bed'].includes(t))
  // Low tables must sit in front of a deep upholstered base. Use the side
  // away from crossed feet there, otherwise leave room for the active hand.
  const side = sofa
    ? rig.legs.reduce((n, l) => n + project(l.ankle)[0], 0) > w
      ? -1
      : 1
    : rig.prop
      ? project(rig.anchor)[0] > w * 0.5
        ? -1
        : 1
      : center > 0.6
        ? -1
        : 1
  const height = sofa ? rig.seat + 28 : clamp(rig.root[1] + 4, 32, frame === 0 ? 92 : 78)
  const lowTop = sofa ? rig.seat + 3 : Math.max(21, height - 21)
  const wideSquat =
    rig.mode === 'squat' &&
    Math.abs(project(rig.legs[1].knee)[0] - project(rig.legs[0].knee)[0]) > w * 0.58
  // Resolve a projected target to a floor coordinate at the object's depth.
  // X in this level stage is parallel to the camera's right vector; therefore
  // projected pixels per centimetre are constant along this one axis. The
  // near/far limits keep the base off the actor and inside the orbit radius.
  const set = (subject: number, depth: number, heading = -15, target = 0.834, near = 31, far = 88) => {
    const [x, , pixel] = project(stage(0, subject, depth))
    const shift = clamp((((side === 1 ? target : 1 - target) * w - x) * side) / pixel, near, far)
    return new Piece(m, stage(shift * side, 0, depth), axes(yaw + side * heading), 1, contacts)
  }
  // Larger displays sit behind a sofa, low trays in front. Their tops use
  // their own physical height even if a tight crop cuts off the table legs.
  const plinth = (level = height, heading = -18) => {
    if (sofa && level === lowTop) return set(level + 8, 41, heading, 0.85, 29)
    return set(
      level + 8,
      sofa ? -102 : low || heading > 30 ? -53 : -29,
      heading,
      sofa ? 0.801 : 0.838,
      26,
    )
  }
  switch (id) {
    case 'XT001':
      return plucked(set(52, -47), 'acoustic')
    case 'XT002':
      return plucked(
        set(52, low ? -23 : -39, -28, 0.802).part([0, 0, 0], 0, 0, 0, low ? 0.856 : 1),
        'electric',
      )
    case 'XT003':
      return bowed(set(41, -39, -14, 0.868), true)
    case 'XT004':
      return bowed(
        (low ? set(55, -118, -19, 0.767) : set(56, 21, -47, 0.856, 36, 55)).part(
          [0, 0, 0],
          0,
          0,
          0,
          0.866,
        ),
        false,
      )
    case 'XT005':
      return sax(set(48, -41, -18, 0.85))
    case 'XT006':
      return trumpet(plinth(lowTop, 41), lowTop)
    case 'XT007':
      return flute(plinth(height, 51), height)
    case 'XT008':
      return zither(set(69, -115, 43, 0.64, 8), true)
    case 'XT009':
      return plucked(set(50, -51, -15, 0.849), 'pipa')
    case 'XT011':
      return zither(set(66, -92, 39, 0.665, 12), false)
    case 'XT013':
      return parasol(set(41, -81, -22, 0.796), true)
    case 'XT014':
      return fan(plinth(), height, false)
    case 'XT015':
      return fan(plinth(), height, true)
    case 'XT016':
      return palace(
        set(143, -113, -18, 0.856, 19),
        Math.max(105, rig.head[1] - 12),
        frame === 0 ? 0.72 : 1,
      )
    case 'XT018':
      return gaiwan(plinth(lowTop), lowTop)
    case 'XT019':
      return scroll(plinth(height, 37), height)
    case 'XT021':
      return telescope(set(98, -94, 57, 0.841))
    case 'XT022':
      return lamp(plinth(lowTop), lowTop)
    case 'XT023':
      return crystal(plinth(), height)
    case 'XT024':
      return hourglass(plinth(), height)
    case 'XT025':
      return parasol(set(41, -98, -28, 0.768), false)
    case 'XT026':
      return roses(plinth(lowTop, side > 0 ? -123 : 57), lowTop)
    case 'XT027':
      return cameraStill(plinth(), height, false)
    case 'XT028':
      return cameraStill(plinth(), height, true)
    case 'XT029':
      return headphones(plinth(), height)
    case 'XT030':
      return microphone(set(101, -14, -12, 0.864), height, true)
    case 'XT031':
      return microphone(plinth(), height, false)
    case 'XT032':
      return racket(set(40, -21, -18, 0.83))
    case 'XT033':
      return skateboard(wideSquat ? set(7, 33, 78, 0.871, 39) : set(7, -48, 57, 0.822, 32))
    case 'XT034':
      return surfboard(set(85, scale > 3.3 ? -162 : -64, low ? -54 : -28, low ? 0.827 : 0.84))
    case 'XT035':
      return skate(plinth(height, 24), height)
    case 'XT036':
      return bicycle(set(54, -135, low ? 43 : 47, low ? 0.669 : 0.757, 7))
  }
}
