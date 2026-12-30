import detached from '../art/shoot-detached.json' with { type: 'json' }
import { adaptCue, reflectedAction, towelReach } from './plan-context.ts'
import fitTable from '../art/shoot-fits.json' with { type: 'json' }
import { plans, currentPlan, type Plan } from './plan-context.ts'
export { plans, currentPlan, planById, type Plan } from './plan-context.ts'
import type { Recipe, Language } from './engine.ts'
import type { Rig, V } from './pose3d-rig.ts'
import type { Orbit } from './orbit-shot.ts'
import { wardrobe } from './pose3d-clothes.ts'
import { gaze } from './rig-language.ts'
import {
  mirrorEdits,
  dials,
  sections,
  type RigPart,
  type Dials,
  type RigEdits,
  setDials,
} from './rig-edits.ts'

// Recalibrated wrist offsets for each editor body preset. The values are
// set in model centimetres, never transferred to the photo index.
type ArmPatch = Partial<Record<'leftArm' | 'rightArm', Dials>>
const fits: Record<number, Record<number, ArmPatch>> = fitTable
function fitted(p: Plan, build: number) {
  const adjustment = fits[p.id]?.[build]
  let rig = p.rig
  if (adjustment) {
    for (const arm of ['rightArm', 'leftArm'] as const) {
      if (adjustment[arm]) rig = setDials(rig, arm, adjustment[arm])!
    }
  }
  return rig
}
const calibrated = plans.map((p) => Array.from({ length: 8 }, (_, i) => fitted(p, i)))
const reflected = calibrated.map((row) => row.map((r) => mirrorEdits(r)!))
export function planRig(p: Plan, build: number, mirror = false): RigEdits {
  return (mirror ? reflected : calibrated)[p.id - 1][build] ?? p.rig
}
function samePart(r: Recipe, p: Plan, key: RigPart) {
  const base = planRig(p, r.parts.build, r.rig?.mirror)
  return dials[key].every((d) => d === 'locked' || r.rig?.[key]?.[d] === base[key]?.[d])
}
export function refitPlan(previous: Recipe, next: Recipe) {
  if (previous.parts.build === next.parts.build || !previous.rig || !next.rig) return
  const p = currentPlan(previous)
  if (!p || currentPlan(next) !== p || previous.rig.mirror !== next.rig.mirror) return
  const target = planRig(p, next.parts.build, next.rig.mirror)
  for (const arm of ['rightArm', 'leftArm'] as const) {
    if (
      samePart(previous, p, arm) &&
      dials[arm].every((d) => previous.rig?.[arm]?.[d] === next.rig?.[arm]?.[d])
    ) {
      next.rig[arm] = structuredClone(target[arm])
    }
  }
}
// Do not claim a pinched cuff, shoe strap or hat brim after that garment
// has been replaced. Colour and fabric changes keep the contact valid.
const anchors: Record<number, string> = {
  2: 'f26',
  5: 'd44',
  6: 'eve353',
  8: 'day42',
  11: 'd107',
  13: 'b221',
  14: 't161',
  15: 'h01',
  16: 'o14',
}
export function hasContact(r: Recipe, p: Plan) {
  const item = anchors[p.id]
  if (!item) return true
  const piece = Object.values(r.closet?.pieces ?? {}).find((piece) => piece?.id === item)
  if (!piece) return false
  switch (p.id) {
    case 8:
      return piece.sleeve !== 'bare' && piece.wear !== 'closed' && piece.wear !== 'drape'
    case 13:
      return (
        !['close', 'tailored', 'straight'].includes(piece.fit ?? '') &&
        !['crop', 'hip', 'thigh'].includes(piece.length ?? '')
      )
    case 14:
      return !r.closet?.pieces.outer && (!piece.sleeve || piece.sleeve === 'long')
    case 16:
      return !piece.neck || piece.neck === 'collar'
    default:
      return true
  }
}
export function directedPlan(r: Recipe) {
  const plan = currentPlan(r)
  if (!plan || r.propName) return
  if (sections.every((k) => k === 'face' || samePart(r, plan, k))) return plan
  return undefined
}
export function planIntact(r: Recipe) {
  const plan = directedPlan(r)
  return plan && samePart(r, plan, 'face') && !r.custom.pose?.headEdited ? plan : undefined
}
type Movement = { zh: string; en: string; tags: string }
const withoutWardrobe: Record<number, Movement & { a?: Movement; b?: Movement }> = detached
export type PlanLens = Plan['cameras'][number] & {
  motionZh?: string
  motionEn?: string
  side?: 'a' | 'b'
}
export function plannedAction(
  r: Recipe,
  rig: Rig,
  lang: Language,
  visibleHead: boolean,
  viewer?: V,
  lens?: PlanLens,
) {
  const plan = directedPlan(r)
  if (!plan || r.parts.frame === 3) return
  const zh = lang === 'zh'
  const loose = !hasContact(r, plan) ? withoutWardrobe[plan.id] : undefined
  const alt = (lens?.side && loose?.[lens.side]) || loose
  const adjust = (v: string) => {
    const spoken = adaptCue(v, plan.id, plan.scene, r, rig)
    return r.rig?.mirror ? reflectedAction(spoken) : spoken
  }
  if (lens && lang === 'sd') return adjust(alt?.tags ?? lens.tags)
  let words = adjust(
    zh ? (alt?.zh ?? lens?.motionZh ?? plan.zh) : (alt?.en ?? lens?.motionEn ?? plan.en),
  )
  if (
    !visibleHead ||
    !samePart(r, plan, 'face') ||
    r.custom.pose?.headEdited ||
    r.parts.head !== plan.parts.head
  ) {
    // The last sentence alone describes the face and gaze.
    const stop = zh ? '。' : '.'
    const i = words.lastIndexOf(stop, words.length - 2)
    words = i < 0 ? '' : words.slice(0, i + 1)
    const face = visibleHead ? gaze(rig, zh, false, viewer) : []
    if (face.length) words += (zh ? '' : ' ') + face.join(zh ? '，' : ', ') + stop
  }
  if (lang === 'sd') return words.replace(/\.$/, '').replace(/(?:^|\. )She /g, (_, i) => (i ? ', ' : ''))
  return words
}
export function planNotes(r: Recipe, p: Plan, rig?: Rig) {
  const notes: string[] = []
  if ([2, 6].includes(p.id) && wardrobe(r, 0).skirted)
    notes.push('抬膝幅度较大，请复核裙摆与膝盖的遮挡，特别是手腕贴近小腿的位置。')
  if (!hasContact(r, p)) notes.push('原方案接触的衣物已更换，已按实际姿势描述。请检查手指和衣料的位置。')
  if (p.id === 9 && rig && !towelReach(rig, r).reaches)
    notes.push('当前发型够不到毛巾。已保留发型和双手姿势，改为手握毛巾。')
  const fixture: Record<number, string> = {
    3: '窗帘',
    4: '泳池台阶与扶手',
    5: '台阶与扶手',
    6: '小脚凳',
    10: '窗框',
    12: '车门',
    14: '窗框',
  }
  if (fixture[p.id] && p.scene !== r.custom.scene?.code)
    notes.push('动作带入' + fixture[p.id] + '，请确认新场景中有合适的支点。')
  return notes
}
// Mirroring, a manual zoom or a pan can invalidate the camera description.
// The action must still omit feet cropped below the knees.
export function planMotionCrop(r: Recipe, o: Orbit): PlanLens | undefined {
  if (o.frame !== 2 || o.cut.top || !o.cut.bottom) return
  const plan = planIntact(r)
  const lens = plan?.cameras.find((c) => c.crop === 'knees')
  if (!plan || !lens) return
  return { ...lens, side: lens === plan.cameras[0] ? 'a' : 'b' }
}
export function planLens(r: Recipe, o: Orbit): PlanLens | undefined {
  const p = planIntact(r)
  const v = o.settings.view
  if (!p || v.upper || r.rig?.mirror) return
  const c = p.cameras.find(
    (c) =>
      c.yaw === v.yaw &&
      c.pitch === v.pitch &&
      (c.crop === 'none'
        ? o.complete && Math.abs(v.zoom - 1) < 0.1 && Math.abs(v.panX) < 0.04 && Math.abs(v.panY) < 0.04
        : c.crop === 'shoes'
          ? o.cut.top && !o.head && !o.cut.bottom
          : o.frame === 2 && !o.cut.top && o.cut.bottom),
  )
  if (!c) return
  const side = c === p.cameras[0] ? 'a' : 'b'
  if (!hasContact(r, p))
    return {
      ...c,
      side,
      zh: o.label + '，' + o.crop,
      en: o.labelEn + ', ' + o.cropEn,
      lensTags: [o.labelEn, o.pitchEn, o.cropEn].filter(Boolean).join(', '),
    }
  const adjust = (str: string) => adaptCue(str, p.id, p.scene, r, o.guide.rig)
  return { ...c, side, zh: adjust(c.zh), en: adjust(c.en), lensTags: adjust(c.lensTags) }
}
