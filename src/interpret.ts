import {
  contactRadius,
  subjectHands,
  wristDistances,
  wristReach,
  describePose,
  type Report,
  type Detection,
  type Motion,
} from './observations.ts'
import { change, clean, type Recipe, type Lock } from './engine.ts'
import { propArms, type Parts } from './catalog.ts'

export type Draft = {
  enabled: boolean[]
  names: string[]
  motion: string
  gesture: boolean
  color: boolean
  extra: string
  person: number
  aspect: number
  // Detection index per person. -1 explicitly excludes all props.
  propByPerson: Record<number, number>
  motionEdited: boolean
  motionByPerson: Partial<Record<number, string>>
  drawBoxes: boolean
  drawPose: boolean
  description: string | null
}
// A global near-hand flag is a coarse filter only. Match the actual wrists
// again for the active person. Shared boxes require an explicit assignment.
function contact(report: Report, person: number, b: Detection, aspect: number) {
  if (!b.near || !report.poses[person]) return null
  const distances = (i: number) =>
    wristDistances(report.poses[i], b, aspect, subjectHands(report, i, aspect).hands)
  const [left, right] = distances(person)
  const distance = Math.min(left, right)
  const radius = wristReach(report.poses[person], aspect)
  if (distance >= radius) return null
  const other = Math.min(...report.poses.flatMap((_, i) => (i === person ? [] : distances(i))))
  if (other + 0.01 < distance) return null
  return {
    left,
    right,
    distance,
    both: Math.max(left, right) < radius,
    shared: other < radius && other <= distance + 0.01,
  }
}
export const selected = (report: Report, draft: Draft, aspect = draft.aspect): Detection[] =>
  report.boxes.flatMap((a, i) =>
    draft.enabled[i]
      ? [
          {
            ...a,
            name: draft.names[i]?.trim() || a.name,
            near: report.poses.length ? !!contact(report, draft.person, a, aspect) : a.near,
          },
        ]
      : [],
  )
export function motionFor(report: Report, draft: Draft, aspect: number): Motion | null {
  const row = report.poses[draft.person]
  if (!row) return null
  return describePose(
    row,
    aspect,
    selected(report, draft, aspect),
    subjectHands(report, draft.person, aspect).hands,
  )
}
export function startDraft(report: Report, aspect: number): Draft {
  const d: Draft = {
    enabled: report.boxes.map((x) => x.score >= 0.5),
    names: report.boxes.map((x) => x.name),
    motion: '',
    gesture: false,
    color: true,
    person: 0,
    aspect,
    propByPerson: {},
    motionEdited: false,
    motionByPerson: {},
    extra: '',
    drawBoxes: true,
    drawPose: true,
    description: null,
  }
  d.motion = motionFor(report, d, aspect)?.features.join('，') || ''
  return d
}
// Keep manual descriptions, including an intentionally empty one. Automatic
// descriptions are regenerated for the current subject and enabled objects.
export function selectPerson(d: Draft, index: number) {
  if (d.motionEdited) d.motionByPerson[d.person] = d.motion
  d.person = index
  const saved = d.motionByPerson[index]
  d.motionEdited = saved !== undefined
  d.motion = saved ?? ''
}
const end = (s: string) => s.trim().replace(/[。！.，,\s]+$/, '')
export function describe(report: Report, draft: Draft): string {
  const { palette } = report
  const { gestures } = subjectHands(report, draft.person, draft.aspect)
  const objects = selected(report, draft)
  const body = [palette.vertical]
  const motion = draft.motionEdited
    ? draft.motion
    : motionFor(report, draft, draft.aspect)?.features.join('，') || ''
  const people = objects.filter((o) => o.type === 'person')
  if (people.length)
    body.push(
      people.length === 1
        ? '画面' + people[0].position + '有' + people[0].name
        : people.map((x) => x.position + '的' + x.name).join('、'),
    )
  for (const o of objects) {
    if (o.type === 'person') continue
    const loc =
      o.type === 'dining table' && o.name === '餐桌' && o.box[2] > 0.88
        ? '画面大部分区域为'
        : '画面' + o.position + '有'
    body.push(loc + o.name + (o.near && !motion.includes(o.name) ? '，位置与手部接近' : ''))
  }
  if (end(motion)) body.push(end(motion))
  if (gestures.length && draft.gesture)
    body.push('画面中可见的手势包括' + [...new Set(gestures)].join('、'))
  if (end(draft.extra)) body.push(end(draft.extra))
  if (draft.color) {
    if (palette.colors.length)
      body.push(
        '主要色调为' +
          palette.colors
            .slice(0, 4)
            .map((a) => a.name)
            .join('、'),
      )
    body.push(palette.light + '，' + palette.contrast)
  }
  body.push('保持物品之间的相对位置、遮挡和材质细节，单幅画面，无水印或界面文字')
  return body.join('。') + '。'
}
export const propMap: Record<string, number> = {
  cup: 1,
  umbrella: 2,
  'tennis racket': 3,
  book: 5,
  'cell phone': 6,
  handbag: 7,
  bottle: 9,
  'sports ball': 10,
  suitcase: 14,
  apple: 16,
}
export function propReview(report: Report, d: Draft, aspect = d.aspect) {
  const options = report.boxes
    .flatMap((b, index) => {
      if (!d.enabled[index] || !Object.hasOwn(propMap, b.type)) return []
      const match = contact(report, d.person, b, aspect)
      if (!match) return []
      const name = d.names[index]?.trim() || b.name
      return [{ ...match, index, name, prop: propMap[b.type] }]
    })
    .sort((a, b) => a.distance - b.distance || a.index - b.index)
  const choice = d.propByPerson[d.person]
  const only = options.length === 1 ? options[0] : null
  // A ball's sport and an umbrella's handle are not directly observed.
  // Don't automatically pick a weak, shared or competing detection.
  const suggested =
    only &&
    !only.shared &&
    report.boxes[only.index].score >= 0.5 &&
    ![2, 10].includes(only.prop) &&
    ((only.both && only.distance < contactRadius) || only.distance === 0)
      ? only
      : null
  const chosen = choice === undefined ? suggested : (options.find((o) => o.index === choice) ?? null)
  return { options, chosen, suggested }
}

export function transfer(r: Recipe, report: Report, d: Draft, aspect: number, locks: Set<Lock>) {
  const row = report.poses[d.person]
  if (!row) return r
  const { chosen } = propReview(report, d, aspect)
  // Estimate bare arms independently: an excluded object must not leave a
  // phantom grip. Only apply grip geometry for the selected prop.
  const m = describePose(row, aspect, [])
  const keepProp = locks.has('prop')
  const prop = keepProp ? r.parts.prop : (chosen?.prop ?? 0)
  // A tight face crop omits the prop entirely in generated prompts.
  const values: Partial<Parts> = { prop, frame: prop && m.frame === 3 ? 0 : m.frame }
  if (m.features.some((f) => /面部|头部|脸朝/.test(f))) values.head = m.head
  if (m.features.some((f) => f.includes('肩'))) values.torso = m.torso
  if (m.legs !== null) values.legs = m.legs
  for (const k of ['left', 'right'] as const) {
    const arm = m[k] ?? r.parts[k]
    if (keepProp && [6, 7, 14].includes(r.parts[k])) continue
    if ([6, 7, 14].includes(arm)) values[k] = 0
    else if (m[k] !== null) values[k] = arm
  }
  if (chosen && !keepProp) {
    const [a, b] = propArms[prop]
    if (chosen.both && a && b) {
      values.left = a
      values.right = b
    } else {
      const side = chosen.left <= chosen.right ? 'left' : 'right'
      values[side] = a || b
    }
  }
  const result = change(r, values, locks)
  if (chosen && !keepProp && (chosen.name !== report.boxes[chosen.index].name || prop === 10)) {
    result.propName = clean(chosen.name, 90)
    if (result.propName !== r.propName) delete result.edit
  }
  return result
}
