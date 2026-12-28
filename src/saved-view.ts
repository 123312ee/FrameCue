import { ratios } from './catalog.ts'
import type { Camera } from './pose3d-render.ts'
import type { Orbit, ViewSettings } from './orbit-shot.ts'

/** Store the camera independently of a recipe. Never persist a rendered scene,
 * imported picture, clipboard data or transient inspection modes. */
export type SavedView = {
  view: Camera
  width: number
  height: number
  follow: boolean
  references: boolean
}

export const frameEdge = 1800

export function frameSize(a: number, b: number) {
  const edge = Math.max(a, b)
  return {
    w: Math.max(1, Math.round((frameEdge * a) / edge)),
    h: Math.max(1, Math.round((frameEdge * b) / edge)),
  }
}

const valid = (v: unknown, lo: number, hi: number): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

// A free viewport can have a non-standard aspect ratio. The recorded pixel
// grid must still be a bounded export the editor can produce itself.
export function readSavedView(raw: unknown, ratio: number): SavedView {
  const error = () => Error('3D 机位参数无效，请检查角度、缩放和画幅。')
  if (!isRecord(raw) || !isRecord(raw.view)) throw error()
  const { width, height, follow, references } = raw
  const { yaw, pitch, zoom, panX, panY, upper } = raw.view
  if (
    !valid(width, 1, frameEdge) ||
    !valid(height, 1, frameEdge) ||
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    Math.max(width, height) !== frameEdge ||
    typeof follow !== 'boolean' ||
    typeof references !== 'boolean' ||
    !valid(yaw, -180, 180) ||
    !valid(pitch, -40, 90) ||
    !valid(zoom, 0.55, 3) ||
    !valid(panX, -0.45, 0.45) ||
    !valid(panY, -0.45, 0.45) ||
    typeof upper !== 'boolean'
  )
    throw error()
  if (follow) {
    const [a, b] = ratios[ratio].split(':').map(Number)
    const { w, h } = frameSize(a, b)
    if (width !== w || height !== h) throw error()
  }
  return { view: { yaw, pitch, upper, zoom, panX, panY }, width, height, follow, references }
}

export function saveView(o: Orbit, references: boolean): SavedView {
  return {
    view: { ...o.settings.view },
    width: o.guide.w,
    height: o.guide.h,
    follow: o.settings.follow,
    references,
  }
}

/** Match the original crop across devices. An explicitly saved rectangle
 * wins over the aspect ratio of an unrelated outfit when borrowing a lens. */
export function resumeView(v: SavedView, ratio: number): ViewSettings {
  const [a, b] = ratios[ratio].split(':').map(Number)
  const { w, h } = frameSize(a, b)
  const follow = v.follow && v.width === w && v.height === h
  return {
    view: { ...v.view },
    follow,
    bones: false,
    depth: false,
    move: false,
    ...(!follow ? { size: { w: v.width, h: v.height } } : {}),
  }
}

export function lensSummary(v: SavedView) {
  return Math.round(v.view.yaw) + '° / ' + Math.round(v.view.pitch) + '° · ' + v.width + ' × ' + v.height
}
