import { describePose, type Report, type Detection, type Motion } from './observations.ts'
import { change, type Recipe, type Lock } from './engine.ts'
import { type Parts } from './catalog.ts'

export type Draft = {
  enabled: boolean[]
  names: string[]
  motion: string
  gesture: boolean
  color: boolean
  extra: string
  person: number
  motionEdited: boolean
  drawBoxes: boolean
  drawPose: boolean
  description: string | null
}
export const selected = (report: Report, draft: Draft): Detection[] =>
  report.boxes
    .map((a, i) => ({ ...a, name: draft.names[i]?.trim() || a.name }))
    .filter((_, i) => draft.enabled[i])
export function motionFor(report: Report, draft: Draft, aspect: number): Motion | null {
  const row = report.poses[draft.person]
  if (!row) return null
  return describePose(row, aspect, selected(report, draft))
}
export function startDraft(report: Report, aspect: number): Draft {
  const d: Draft = {
    enabled: report.boxes.map((x) => x.score >= 0.5),
    names: report.boxes.map((x) => x.name),
    motion: '',
    gesture: false,
    color: true,
    person: 0,
    motionEdited: false,
    extra: '',
    drawBoxes: true,
    drawPose: true,
    description: null,
  }
  d.motion = motionFor(report, d, aspect)?.features.join('，') || ''
  return d
}
const end = (s: string) => s.trim().replace(/[。！.，,\s]+$/, '')
export function describe(report: Report, draft: Draft): string {
  const { palette, gestures } = report
  const objects = selected(report, draft)
  const body = [palette.vertical]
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
    body.push(loc + o.name + (o.near && !draft.motion.includes(o.name) ? '，位置与手部接近' : ''))
  }
  if (end(draft.motion)) body.push(end(draft.motion))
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
}
export function transfer(r: Recipe, report: Report, d: Draft, aspect: number, locks: Set<Lock>) {
  const m = motionFor(report, d, aspect)
  if (!m) return r
  const props = report.boxes.filter(
    (b, i) => d.enabled[i] && b.near && propMap[b.type] && b.name === d.names[i],
  )
  const prop = props.length ? propMap[props[0].type] : 0
  const values: Partial<Parts> = { prop, frame: m.frame }
  if (m.features.some((f) => /面部|头部|脸朝/.test(f))) values.head = m.head
  if (m.features.some((f) => f.includes('肩'))) values.torso = m.torso
  if (m.left !== null) values.left = m.left
  if (m.right !== null) values.right = m.right
  if (m.legs !== null) values.legs = m.legs
  if (prop === 1 && values.left === 6 && values.right === 6) values.right = 7
  if (prop === 2 && ![values.left, values.right].includes(6)) values.right = 6
  if (!prop) {
    for (const k of ['left', 'right'] as const)
      if ([6, 7, 14].includes(values[k] ?? r.parts[k])) values[k] = 0
  }
  return change(r, values, locks)
}
