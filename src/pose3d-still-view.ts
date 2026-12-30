import { visible } from './accents.ts'
import { effectiveFrame } from './drawing.ts'
import type { Recipe } from './engine.ts'
import type { Orbit } from './orbit-shot.ts'
import { Sculpt, tau } from './pose3d-mesh.ts'
import { cameraDistance, fittedRig, poseRig, type V } from './pose3d-rig.ts'
import { placeStill } from './pose3d-still.ts'
import { drawStudyProp, foldedTop, luggage } from './pose3d-study.ts'
import type { Rig } from './pose3d-rig.ts'
import { studyProp } from './study-props.ts'

type View = { w: number; h: number; project: (p: V) => V }

// A long edge can cross a narrow crop even when no vertex is inside. Test
// the rectangle axes, then the three edge normals of the projected triangle.
function intersects(a: V, b: V, c: V, w: number, h: number) {
  if (
    Math.max(a[0], b[0], c[0]) < 0 ||
    Math.min(a[0], b[0], c[0]) > w ||
    Math.max(a[1], b[1], c[1]) < 0 ||
    Math.min(a[1], b[1], c[1]) > h
  )
    return false
  const sign = Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]))
  const overlap = (p: V, q: V) => {
    const x = (p[1] - q[1]) * sign
    const y = (q[0] - p[0]) * sign
    return x * ((x > 0 ? w : 0) - p[0]) + y * ((y > 0 ? h : 0) - p[1]) >= 0
  }
  return !!sign && overlap(a, b) && overlap(b, c) && overlap(c, a)
}

// Sample only the chosen still. Reuse the modelling primitives and ring
// topology, skipping colour, normals, indices, the actor and the rasterizer.
class Probe extends Sculpt {
  readonly view: View
  hit = false
  constructor(view: View) {
    super()
    this.view = view
  }
  override rings(rows: number, n: number, point: (i: number, angle: number) => V) {
    if (this.hit) return
    const { w, h, project } = this.view
    let prev: V[] = []
    for (let i = 0; i < rows; i++) {
      const row: V[] = []
      for (let j = 0; j < n; j++) {
        const [u, v, z] = point(i, (j * tau) / n)
        const p = project([Math.fround(u), Math.fround(v), Math.fround(z)])
        row.push(p)
        if (p[0] >= 0 && p[0] <= w && p[1] >= 0 && p[1] <= h) {
          this.hit = true
          return
        }
      }
      if (i)
        for (let j = 0; j < n; j++) {
          const k = (j + 1) % n
          if (intersects(prev[j], prev[k], row[j], w, h) || intersects(prev[k], row[k], row[j], w, h)) {
            this.hit = true
            return
          }
        }
      prev = row
    }
  }
}

// Use the same object geometry for prompt crops and the rendered view.
// Keep the original rig intact when a view leaves the object outside.
export function framedStudy(rig: Rig, view: View | Orbit['guide']): Rig {
  if (!rig.study || rig.studyHidden) return rig
  const viewport =
    'projection' in view ? { w: view.w, h: view.h, project: view.projection.project } : view
  const probe = new Probe(viewport)
  if (rig.study.id === 'EM03') {
    const top = new Probe(viewport)
    luggage(probe, rig)
    foldedTop(top, rig)
    if (probe.hit !== top.hit) {
      const [name, en] = top.hit
        ? ['浅色折叠上衣', 'folded light top']
        : ['打开的旅行箱', 'open suitcase']
      return { ...rig, study: { ...rig.study, name, en } }
    }
  } else drawStudyProp(probe, rig, true)
  return probe.hit ? rig : { ...rig, studyHidden: '道具在取景外' }
}
export function studyInShot(r: Recipe, orbit?: Pick<Orbit, 'guide'>) {
  if (!studyProp(r)) return
  const rig = orbit?.guide.rig ?? poseRig(r)
  return framedStudy(rig, orbit?.guide ?? fittedRig(r, rig))
}

/** Always pass the original selection with an orbit. Reframing the recipe
 * would move its furniture or hide an item still visible in a tight crop.
 * Test the camera bounds only. Partial and naturally occluded props stay. */
export function stillInFrame(r: Recipe, orbit?: Pick<Orbit, 'guide'>): boolean {
  if (!r.accents?.prop) return false
  const guide = orbit?.guide
  const frame = guide ? r.parts.frame : effectiveFrame(r)
  const id = visible(r, 'prop', frame)?.code
  if (!id) return false
  const source = frame === r.parts.frame ? r : { ...r, parts: { ...r.parts, frame } }
  const rig = guide?.rig ?? poseRig(source)
  const lens = fittedRig(source, rig)
  // The rasterizer drops all freestanding geometry below the ground plane.
  if (guide ? guide.projection.underFloor : rig.root[1] + cameraDistance * lens.axis[1] < 0) return false
  const probe = new Probe(guide ? { w: guide.w, h: guide.h, project: guide.projection.project } : lens)
  placeStill(probe, lens, source.parts.angle, id)
  return probe.hit
}
