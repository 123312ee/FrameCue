// Some published examples use an explicitly chosen camera. Only the built-in
// example carries that metadata, never an arbitrary book number or user URL.
import { resumeView, type SavedView } from './saved-view.ts'
import { ratios } from './catalog.ts'
import type { Recipe } from './engine.ts'
import { identifyExample, type Pack } from './packs.ts'
import { captureOrbit, type Orbit, type ViewSettings } from './orbit-shot.ts'
import { camera } from './pose3d-render.ts'
import { poseScene } from './pose3d-scene.ts'

/** Only the visual selection can supply an implicit camera. A handwritten
 * brief changes the request, not the projection of a single joint. */
export function compositionView(r: Recipe, pack?: Pack): ViewSettings | undefined {
  const ex = identifyExample(r, pack)
  if (!ex?.lens) return
  return {
    view: camera(ex.lens.yaw, ex.lens.pitch),
    follow: true,
    bones: false,
    depth: false,
    move: false,
  }
}
export function sampleView(r: Recipe, pack?: Pack) {
  if (!r.note && !r.edit) return compositionView(r, pack)
  return undefined
}
export function sampleOrbit(r: Recipe, pack?: Pack, edge = 1800) {
  const settings = compositionView(r, pack)
  if (!settings) return
  const [a, b] = ratios[r.ratio].split(':').map(Number)
  const scale = Math.min(2048, Math.max(100, edge)) / Math.max(a, b)
  const { mesh, rig } = poseScene(r)
  return captureOrbit(r, mesh, rig, settings, Math.round(a * scale), Math.round(b * scale))
}

// Owned by a single camera gesture. Recipe edits create a new value. Never cache
// projection, visibility or final output, all of which must follow the lens.
export type OrbitMeshes = WeakMap<Recipe, ReturnType<typeof poseScene>>
export function replayOrbit(
  r: Recipe,
  saved: SavedView,
  edge?: number,
  quick = false,
  moving?: OrbitMeshes,
) {
  const settings = resumeView(saved, r.ratio)
  const cache = quick ? moving : undefined
  const scene = cache?.get(r) ?? poseScene(r, quick ? 'interaction' : false)
  cache?.set(r, scene)
  const { mesh, rig } = scene
  const k = edge ? Math.min(1, edge / Math.max(saved.width, saved.height)) : 1
  return captureOrbit(
    r,
    mesh,
    rig,
    settings,
    Math.max(1, Math.round(saved.width * k)),
    Math.max(1, Math.round(saved.height * k)),
  )
}

/** Never show a prior result as a match after the user pans, rotates,
 * switches to the free canvas, zooms or changes the portrait crop. */
export function matchesLens(r: Recipe, pack?: Pack, orbit?: Orbit) {
  const s = sampleView(r, pack)
  if (!s || !orbit) return !s && !orbit
  const { view, follow } = orbit.settings
  return (
    follow &&
    s.view.yaw === view.yaw &&
    s.view.pitch === view.pitch &&
    s.view.zoom === view.zoom &&
    s.view.panX === view.panX &&
    s.view.panY === view.panY &&
    s.view.upper === view.upper
  )
}
