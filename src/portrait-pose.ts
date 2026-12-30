import type { Recipe } from './engine.ts'
import { applyRigPreset, eveningPoses, rigPresets } from './rig-presets.ts'
import { hasLockedAnkle } from './rig-edits.ts'
import { baseline, gestureLimbs, readGesture, withEdits } from './rig-import.ts'
import { poseRig } from './pose3d-rig.ts'
import { chain, clearance, moveEnd, setPole } from './rig-solve.ts'
import { len, sub, type V } from './rig-vectors.ts'

// Only explicit pose / support cues can suggest a starting rig. Never infer
// coordinates from text, the set, another photo, or an occlusion note.
const bases: [string, string, RegExp][] = [
  ['EZ01', '俯卧', /俯卧|趴卧/],
  ['EY01', '仰卧', /仰卧|平躺|仰躺/],
  ['EZ05', '侧卧', /侧卧|侧躺/],
  ['AP06', '单膝跪地', /单膝跪|单膝着地|单膝点地|一膝跪/],
  ['AP04', '直跪', /直跪|跪直|跪立/],
  ['AP01', '跪坐', /跪坐|双膝跪/],
  ['AP08', '下蹲', /下蹲|蹲下|蹲姿|深蹲|蹲坐/],
  ['AO01', '盘腿', /盘腿|盘坐/],
  ['AO08', '席地侧坐', /席地|贴地侧坐|坐在地面|坐地|坐在毯|坐在地上|坐在草地|坐在席上/],
  ['AN03', '交腿坐', /交叉?腿坐|翘腿坐|坐.{0,5}交腿/],
  ['AN01', '侧坐', /侧坐|斜坐/],
  ['AM03', '正坐', /坐姿|坐在|落座|坐下|正坐|并坐|并膝坐|坐稳|端坐|坐椅|坐于|靠坐|坐到/],
  ['AG01', '行走', /行走|走路|迈步|跨步|走向|走过/],
  [
    'AA01',
    '站立',
    /站立|站定|站姿|分腿站|并脚站|站在|站唱|站开|站正|侧站|侧立|并脚直立|并腿直立|并立|屈膝立姿|错开站|背向直立/,
  ],
]
const source = new Map([...rigPresets, ...eveningPoses].map((p) => [p.id, p]))
export const poseBases = Object.fromEntries([
  ['', '保持当前姿势'],
  ...bases.map(([id, label]) => [id, label]),
])
export function suggestedBase(action: string, details?: string[]) {
  const cues = [action, ...(details ?? [])].filter(
    (s) =>
      typeof s === 'string' &&
      !/上一|上张|前一|前帧|相比|改为|换成|不清|不能确认|无法判断|未见|并非|画外|不可见|无法辨|被遮|未拍到|看不见|无法确定|承重点/.test(
        s,
      ),
  )
  if (cues.some((s) => /腾空|空中|倒转|倒立|凌空|悬空翻|跃起|跳起|两脚离|双脚离|入水|水下/.test(s)))
    return ''
  const match = bases.find(([, , pattern]) => cues.some((s) => pattern.test(s)))
  if (match) return match[0]
  const grounded =
    /(?:脚|鞋|腿|冰刀|刀刃).{0,9}(?:承重|贴地|踩地|着地|落地|踏实|贴冰|踩住|踏住|踩实|踏在|冰面|贴板|贴住地面|踩在|贴在板端|平踩)|脚前掌.{0,5}支撑|单脚支撑|脚掌落在板|立在[双两]脚|重心.{0,8}[脚腿]|重[量心].{0,6}[两双]脚|刀全刃贴冰|脚点冰|脚掌承重|分开站/
  if (
    !cues.some((s) => /坐|蹲|卧|跪|躺|悬挂|吊在/.test(s.replace('往后坐', ''))) &&
    cues.some((s) => grounded.test(s))
  )
    return 'AA01'
  return ''
}

export function lockedLimbs(r: Recipe) {
  return (r.rig?.rightLeg?.locked ? 4 : 0) | (r.rig?.leftLeg?.locked ? 8 : 0)
}

// 2D foreshortening often puts both reconstructed feet above the floor. For
// an explicitly grounded stance, keep one support point on the shoe plane,
// shortening horizontal reach to stay within the actual two-bone leg length.
function support(r: Recipe, selected: number) {
  const rig = poseRig(r)
  if (rig.mode !== 'stand' || !(selected & 12)) return r
  const feet = rig.legs.map((leg, i) => ({
    i,
    gap: leg.ankle[1] - rig.ground - Math.max(2, clearance(leg.shoe)),
  }))
  if (feet.some((x) => x.gap <= 1)) return r
  const foot = feet.filter((x) => selected & (4 << x.i)).sort((a, b) => a.gap - b.gap)[0]
  if (!foot) return r
  const part = foot.i ? 'leftLeg' : 'rightLeg'
  const [hip, knee, ankle] = chain(rig, part)
  const y = ankle[1] - foot.gap
  const reach = len(sub(hip, knee)) + len(sub(knee, ankle)) - 0.05
  const available = Math.sqrt(Math.max(0, reach ** 2 - (hip[1] - y) ** 2))
  const [dx, , dz] = sub(ankle, hip)
  const factor = Math.min(1, available / Math.max(0.01, Math.hypot(dx, dz)))
  const goal: V = [hip[0] + factor * dx, y, hip[2] + factor * dz]
  const moved = moveEnd(r.rig, part, baseline(r, part), goal)
  const solved = poseRig(withEdits(r, moved))
  return withEdits(r, setPole(moved, part, chain(solved, part), knee))
}

// Changed geometry belongs to the editable workbench. The original OpenPose
// and the photo's aligned skeleton remain independent of these defaults.
export function fitPortrait(current: Recipe, pose: unknown, mask: number, id = '') {
  const available = gestureLimbs(pose)
  if (!Number.isInteger(mask) || mask < 1 || mask > 15 || (mask & available) !== mask)
    throw Error('请选择有完整关节的手臂或腿。')
  if (lockedLimbs(current) & mask) throw Error('请先解锁要导入的脚踝。')
  let base = current
  if (id) {
    if (hasLockedAnkle(current)) throw Error('切换基础姿势前请先解锁脚踝。')
    const preset = source.get(id)
    if (!preset || !bases.some(([code]) => code === id)) throw Error('无法使用这套基础姿势。')
    base = applyRigPreset(current, preset, false)
    base.custom.pose = { ...base.custom.pose!, code: 'RIG-EDIT', name: poseBases[id] }
  }
  const result = readGesture(base, pose, mask).recipe
  return id === 'AA01' || id === 'AG01' ? support(result, mask) : result
}
