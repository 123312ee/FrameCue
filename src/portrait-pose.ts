import type { Recipe } from './engine.ts'
import { applyRigPreset, eveningPoses, rigPresets } from './rig-presets.ts'
import { fingerDials, hasLockedAnkle, setDials } from './rig-edits.ts'
import { baseline, fitPhotoChains, gestureLimbs, uprightPair, withEdits } from './rig-import.ts'
import { poseRig } from './pose3d-rig.ts'
import { chain, clearance, moveEnd, setPole } from './rig-solve.ts'
import { add, clamp, cross, dot, len, mul, rad, sub, unit, type V } from './rig-vectors.ts'

// Only explicit pose / support cues can suggest a starting rig. Never infer
// coordinates from text, the set, another photo, or an occlusion note.
const bases: [string, string, RegExp, RegExp?][] = [
  ['EZ01', '俯卧', /俯卧|趴卧/],
  ['EY01', '仰卧', /仰卧|平躺|仰躺/],
  ['EZ05', '侧卧', /侧卧|侧躺/],
  ['AP06', '单膝跪地', /单膝跪|单膝着地|单膝点地|一膝跪/],
  ['AP04', '直跪', /直跪|跪直|跪立/],
  ['AP01', '跪坐', /跪坐|双膝跪/],
  ['AP08', '下蹲', /下蹲|蹲下|蹲姿|深蹲|蹲坐/],
  ['AO01', '盘腿', /盘腿|盘坐/],
  [
    'AO06',
    '席地屈膝坐',
    /屈膝|抱膝|(?:双|两|并)膝.{0,6}(?:屈起|支起|弯起)/,
    /席地|坐在(?:地面|地上|席|毯|草地|榻榻米)|(?:席面|榻榻米|地面).{0,4}坐|臀部.{0,5}(?:席边|席面|地上|地面|榻榻米)/,
  ],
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
  // A raised knee alone does not distinguish a chair from a floor pose.
  const match = bases.find(
    ([, , pattern, support]) =>
      cues.some((s) => pattern.test(s)) && (!support || cues.some((s) => support.test(s))),
  )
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

export function suggestedDoubleSupport(pose: unknown, mask: number, id: string) {
  if (id !== 'AA01' || !Number.isInteger(mask) || mask < 12 || mask > 15) return false
  try {
    return uprightPair(pose)
  } catch {
    return false
  }
}

// A ray can choose a backwards knee. Once the IK twist limit is applied that
// branch can throw the knee out to the side. Search the forward arc around
// the actual hip–ankle line, preserving the ankle and both segment lengths.
function alignKnee(
  r: Recipe,
  key: 'rightLeg' | 'leftLeg',
  sensor: (x: V) => V,
  kneeGoal: V,
  ankleGoal: V,
  both: boolean,
) {
  const [hip, knee, ankle] = chain(poseRig(r), key)
  // With both soles grounded, a mismatch in torso/leg proportions cannot
  // be corrected by bending sideways. Keep the observed knee height as
  // a fraction of the visible hip-to-ankle span on this camera.
  const y = sensor(hip)[1]
  const target: V = [...kneeGoal]
  if (both && ankleGoal[1] < y - 1 && sensor(ankle)[1] < y) {
    target[1] = y + ((kneeGoal[1] - y) * (sensor(ankle)[1] - y)) / (ankleGoal[1] - y)
  }
  const axis = unit(sub(ankle, hip))
  const center = add(hip, mul(axis, dot(sub(knee, hip), axis)))
  const side = sub(knee, center),
    forward = cross(axis, side)
  const initial = r.rig?.[key]?.twist ?? 0
  let twist = initial,
    error = len(sub(sensor(knee), target))
  function scan(start: number, stop: number, step: number) {
    for (let angle = Math.max(-60, start); angle <= Math.min(60, stop); angle += step) {
      const t = rad(angle - initial)
      const point = add(center, add(mul(side, Math.cos(t)), mul(forward, Math.sin(t))))
      const residual = len(sub(sensor(point), target))
      if (residual < error) {
        error = residual
        twist = angle
      }
    }
  }
  if (error > 0.05) {
    scan(-60, 60, 5)
    scan(twist - 5, twist + 5, 0.25)
  }
  const next = twist === initial ? r : withEdits(r, setDials(r.rig, key, { twist }))
  return { next, knee: error, ankle: len(sub(sensor(ankle), ankleGoal)) }
}

// Constrain an explicitly grounded stance without moving the pelvis. A
// foreshortened standing pair can otherwise leave one foot in mid-air.
function support(
  r: Recipe,
  selected: number,
  standing: boolean,
  both: boolean,
  sensor: (x: V) => V,
  offset: (i: number, j: number) => V,
) {
  const rig = poseRig(r)
  if (rig.mode !== 'stand' || !(selected & 12)) return r
  const feet = rig.legs.map((leg, i) => ({
    i,
    gap: leg.ankle[1] - rig.ground - Math.max(2, clearance(leg.shoe)),
  }))
  const chosen = feet.filter((x) => selected & (4 << x.i)).sort((a, b) => a.gap - b.gap)
  const grounded = feet.some((x) => x.gap <= 1)
  let result = r
  for (const foot of chosen) {
    const part = foot.i ? 'leftLeg' : 'rightLeg'
    const [hip, knee, ankle] = chain(rig, part)
    const i = 8 + 3 * foot.i
    const kneeGoal = add(sensor(hip), offset(i, i + 1))
    const ankleGoal = add(sensor(hip), offset(i, i + 2))
    const align = (recipe: Recipe) => alignKnee(recipe, part, sensor, kneeGoal, ankleGoal, both)
    if (foot.gap <= (both ? 0.01 : 1) || (!both && (grounded || foot !== chosen[0]))) {
      result = align(result).next
      continue
    }
    const y = ankle[1] - foot.gap
    const reach = len(sub(hip, knee)) + len(sub(knee, ankle)) - 0.05
    const available = Math.sqrt(Math.max(0, reach ** 2 - (hip[1] - y) ** 2))
    const [dx, , dz] = sub(ankle, hip)
    const factor = Math.min(1, available / Math.max(0.01, Math.hypot(dx, dz)))
    const origin = baseline(result, part)
    const land = (x: number, z: number) => {
      const goal: V = [hip[0] + x, y, hip[2] + z]
      const moved = moveEnd(result.rig, part, origin, goal)
      const solved = poseRig(withEdits(result, moved))
      return align(withEdits(result, setPole(moved, part, chain(solved, part), knee)))
    }
    let best = land(dx * factor, dz * factor)
    // Radial shortening can lose the lateral placement of a foot. Also
    // try the standing preset's neutral depth, keeping a walking stride.
    if (standing) {
      const z = clamp(origin[2] - hip[2], -available, available)
      const width = Math.sqrt(Math.max(0, available ** 2 - z ** 2))
      const candidate = land(clamp(ankleGoal[0] - hip[0], -width, width), z)
      if (
        candidate.ankle <= best.ankle &&
        candidate.knee <= best.knee &&
        candidate.ankle + candidate.knee < best.ankle + best.knee - 0.1
      )
        best = candidate
    }
    result = best.next
  }
  return result
}

// Changed geometry belongs to the editable workbench. The original OpenPose
// and the photo's aligned skeleton remain independent of these defaults.
export function fitPortrait(
  current: Recipe,
  pose: unknown,
  mask: number,
  id = '',
  doubleSupport = true,
) {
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
    // A body chain ends at the wrist. The base pose is cloned, so clearing
    // its unrelated finger curl and palm rotation cannot alter either the
    // template or a user's edits when fitting onto the current pose.
    for (const [bit, arm] of (['rightArm', 'leftArm'] as const).entries()) {
      const d = base.rig?.[arm]
      if (d && mask & (1 << bit)) {
        for (const key of ['yaw', 'tilt', 'roll', 'shape', ...fingerDials] as const) delete d[key]
      }
    }
    base.custom.pose = { ...base.custom.pose!, code: 'RIG-EDIT', name: poseBases[id] }
  }
  const both = doubleSupport && suggestedDoubleSupport(pose, mask, id)
  return fitPhotoChains(
    base,
    pose,
    mask,
    id === 'AO06',
    id === 'AA01' || id === 'AG01'
      ? (r, sensor, offset) => support(r, mask, id === 'AA01', both, sensor, offset)
      : undefined,
  )
}
