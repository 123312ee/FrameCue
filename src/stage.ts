import { ratios } from './catalog.ts'
import { fittingGuide } from './fitting-detail.ts'
import { type Recipe, type Saved, type Language, matchingPreset } from './engine.ts'
import { direction, studioFrame } from './direction.ts'
import { sampleSource } from './assets.ts'
import { identifyExample, type Pack } from './packs.ts'
import {
  cameraGuide,
  layer,
  surface,
  cardCanvas,
  sceneCard,
  stageArt,
  type Guide,
} from './shot-guide.ts'
import { sameData } from './same-data.ts'
import { compositionView, replayOrbit, sampleOrbit, type OrbitMeshes } from './sample-view.ts'
import { frameSize, type SavedView } from './saved-view.ts'
import { type Camera, studioOrbitCamera, depthImage } from './pose3d-render.ts'
import { initialOrbit, clamp, add, type V } from './pose3d-rig.ts'
import { type Limb, type RigPart, setDials } from './rig-edits.ts'
import { chain, moveEnd, setPole, dragVector } from './rig-solve.ts'
import { baseline, withEdits } from './rig-import.ts'
import { renderSkeleton } from './skeleton.ts'
import { regionNames } from './mixes.ts'

export type Mode = 'photo' | 'model' | 'bones' | 'depth'
export type Shot = Pick<Saved, 'recipe' | 'orbit' | 'reference'>
export function exampleFor({ recipe: r, orbit }: Shot, pack: Pack) {
  if (orbit || r.note || r.edit || r.script) return
  const sample = identifyExample(r, pack)
  if (sample) return () => cardCanvas(sample.photo)
  const index = matchingPreset(r)
  if (index >= 0 && !r.styling && !r.closet && r.ratio === 0) return () => sampleSource(index)
  return undefined
}
export function compose(work: Shot, pack: Pack, edge = 900, quick = false, moving?: OrbitMeshes) {
  const { recipe: r, orbit } = work
  const view = orbit ? replayOrbit(r, orbit, edge, quick, moving) : sampleOrbit(r, pack, edge)
  if (orbit && !view) throw Error('人物已离开画面，请重置镜头')
  let cached: Guide | undefined = view?.guide
  return {
    work,
    pack,
    view,
    guide: () => (cached ??= cameraGuide(r, edge, undefined, quick)),
    text: (lang: Language) => direction(r, lang, false, view),
  }
}
export type Frame = ReturnType<typeof compose>
export function savedCamera(r: Recipe, view: Camera): SavedView {
  const [a, b] = ratios[r.ratio].split(':').map(Number)
  const { w, h } = frameSize(a, b)
  return { view, follow: true, references: false, width: w, height: h }
}
// A preset lens must become explicit when we leave that preset. A hand-picked
// camera, a free canvas and a saved plan override this automatic inheritance.
export function inheritedLens(previous: Shot, next: Recipe, pack: Pack, current = previous.orbit) {
  const source = compositionView(next, pack)
  if (current) {
    if (source && current.follow && !current.references && sameData(source.view, current.view)) return
    return current
  }
  const before = compositionView(previous.recipe, pack)
  if (before && !source) return savedCamera(next, before.view)
  return undefined
}

export function startLens(frame: Frame): Camera {
  const view = frame.view?.settings.view
  if (view) return { ...view }
  const { mesh, rig } = frame.guide()
  const r = studioFrame(frame.work.recipe)
  const { yaw, pitch } = initialOrbit(rig, r.parts.angle)
  return studioOrbitCamera(mesh, rig, r, yaw, pitch)
}
export function rotate(shot: Shot, from: Camera, x: number, y: number, pan = false) {
  const v = { ...from }
  if (pan) {
    v.panX = clamp(v.panX + x, -0.45, 0.45)
    v.panY = clamp(v.panY + y, -0.45, 0.45)
  } else {
    v.yaw = ((((v.yaw - x * 200 + 180) % 360) + 360) % 360) - 180
    v.pitch = clamp(v.pitch + y * 130, -40, 90)
  }
  return { recipe: shot.recipe, orbit: savedCamera(shot.recipe, v) }
}
export const limbs: Limb[] = ['leftArm', 'rightArm', 'leftLeg', 'rightLeg']
export const handleLabel = (part: RigPart, pole = false) =>
  part === 'body' || part === 'face'
    ? regionNames[part]
    : regionNames[part][0] + (part.endsWith('Arm') ? (pole ? '肘' : '手腕') : pole ? '膝盖' : '脚踝')
export function pins(g: Guide, selected: RigPart) {
  const tag = (key: RigPart, v: V, pole = false) => {
    const [x, y] = g.projection.project(v)
    if (x < 0 || x > g.w || y < 0 || y > g.h) return ''
    const name = handleLabel(key, pole)
    return (
      '<button class="pin ' +
      (key === selected ? 'active ' : '') +
      (pole ? 'pole' : '') +
      '" style="left:' +
      (100 * x) / g.w +
      '%;top:' +
      (100 * y) / g.h +
      '%" data-pin="' +
      key +
      (pole ? ' pole' : '') +
      '" aria-label="拖动' +
      name +
      '" title="' +
      name +
      '"></button>'
    )
  }
  const { rig } = g
  return (
    tag('face', rig.head) +
    tag('body', rig.collar) +
    limbs
      .map((k) => {
        const [, b, c] = chain(rig, k)
        return tag(k, b, true) + tag(k, c)
      })
      .join('')
  )
}
export function dragJoint(frame: Frame, part: RigPart, pole: boolean) {
  const shot = frame.work,
    r = shot.recipe
  const { rig, projection, w, h } = frame.guide()
  const [u, v] = projection.basis
  if (part === 'face' || part === 'body') {
    const initial = r.rig?.[part]
    return (x: number, y: number) => ({
      ...shot,
      recipe: withEdits(
        r,
        setDials(r.rig, part, {
          yaw: (initial?.yaw ?? 0) + x * 150,
          tilt: (initial?.tilt ?? 0) + y * 125,
        }),
      ),
    })
  }
  if (r.rig?.[part]?.locked) throw Error('请先解锁该脚踝')
  const joints = chain(rig, part),
    point = joints[pole ? 1 : 2],
    base = baseline(r, part)
  const scale = projection.scale * projection.project(point)[2]
  return (x: number, y: number) => {
    const dest = add(point, dragVector(u, v, x * w, y * h, scale))
    const rig = pole ? setPole(r.rig, part, joints, dest) : moveEnd(r.rig, part, base, dest)
    return { ...shot, recipe: withEdits(r, rig) }
  }
}

// Only the latest scene may replace the stage. Dropping a slow image load
// here also prevents the previous workspace from flashing on a mode switch.
let sequence = 0
let backdrop: { key: string; pack: Pack; image: ReturnType<typeof sceneCard> } | undefined
export function cancelPaint() {
  sequence++
  backdrop = undefined
}
export async function paint(frame: Frame, mode: Mode, quick = false, independent = false, plan = false) {
  const n = independent ? 0 : ++sequence
  const { pack, work } = frame
  const r = work.recipe
  const photo = mode === 'photo' && exampleFor(work, pack)
  if (photo) {
    const c = await photo()
    return n === sequence ? c : undefined
  }
  const g = frame.guide()
  if (mode === 'bones') return renderSkeleton(g.doc)
  const key = [r.parts.scene, r.custom.scene?.code, r.custom.scene?.zh].join('/')
  if (!backdrop || backdrop.key !== key || backdrop.pack !== pack)
    backdrop = { key, pack, image: sceneCard(r, pack).catch(() => undefined) }
  const bg = await backdrop.image
  if (n && n !== sequence) return
  const display = mode === 'model' && (!independent || plan) ? fittingGuide(g, r, quick) : g
  const { pixels, depth } = surface(display, !quick, quick)
  if (mode === 'depth') {
    depthImage(depth, g.projection.screen, pixels)
    return layer(pixels, g.w, g.h)
  }
  return stageArt(layer(pixels, g.w, g.h), r, bg, g)
}
