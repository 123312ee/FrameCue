import { elevatedSupport } from './plan-context.ts'
import type { Recipe } from './engine.ts'
import type { Point } from './observations.ts'
import type { Rig } from './pose3d-rig.ts'
import { dot, cross, sub, unit, Y } from './rig-vectors.ts'

// Evaluate the step in body space. Camera X reverses on the rear view,
// anatomical sides and the leading leg do not. A pose can be in motion
// even in a torso crop where detailed feet would contradict the frame.
export function legCue(
  recipe: Recipe,
  r: Rig,
  p: Point[],
  zh: boolean,
  location: (x: number) => string,
) {
  const [right, left] = r.legs
  const code = recipe.parts.legs
  const knees = p[9].v && p[12].v,
    feet = p[10].v && p[13].v
  const x = unit(sub(left.hip, right.hip)),
    z = unit(cross(x, Y))
  const front = dot(sub(right.ankle, left.ankle), z)
  const width = dot(sub(left.ankle, right.ankle), x)
  const spread = dot(sub(left.knee, right.knee), x)
  const changed = !!(r.edits?.rightLeg || r.edits?.leftLeg || r.edits?.body?.pelvis)
  const leading = front > 0 ? 0 : 1
  const subject = (i: number) => (zh ? (i ? '人物左' : '人物右') : i ? 'her left ' : 'her right ')
  const foot = (i: number) => subject(i) + (zh ? '脚' : 'foot')
  const knee = (i: number) => subject(i) + (zh ? '膝' : 'knee')
  const comma = zh ? '，' : ', '
  const two = (a: string, b: string) => a + comma + b
  const tall = left.knee[1] > right.knee[1] ? 1 : 0
  const hovering = (i: number) => {
    if (elevatedSupport(recipe, r, i)) return false
    const l = r.legs[i]
    return l.ankle[1] - r.ground > Math.max(7, 7 * l.shoe[1][1] - 17 * l.shoe[2][1]) + 4
  }
  if (r.mode === 'stand') {
    if (!r.plan && code === 2 && (!changed || Math.abs(front) > 13)) {
      const pace = zh ? '自然迈步行走' : 'walking mid-stride'
      if (!feet) return pace
      const lead = r.legs[leading],
        trail = r.legs[1 - leading]
      const heel = lead.shoe[2][1] > -0.07 && !hovering(leading)
      const push = trail.shoe[2][1] < -0.18 && !hovering(1 - leading)
      return [
        pace,
        foot(leading) +
          (zh
            ? heel
              ? '在前，脚跟刚落地'
              : '向前迈出'
            : heel
              ? ' forward, heel touching down'
              : ' stepping forward'),
        foot(1 - leading) +
          (zh
            ? push
              ? '在后，脚跟抬起，前脚掌蹬地'
              : '留在后方'
            : push
              ? ' behind with heel raised, pushing off the toes'
              : ' trailing behind'),
      ].join(comma)
    }
    if (!r.plan && code === 8 && (!changed || Math.abs(left.knee[1] - right.knee[1]) > 8)) {
      const pace = zh ? '轻快小跑' : 'jogging mid-stride'
      if (!knees) return pace
      return [
        pace,
        knee(tall) + (zh ? '向前抬起' : ' driving forward'),
        feet
          ? foot(1 - tall) +
            (zh
              ? hovering(1 - tall)
                ? '向后悬空'
                : '向后蹬地'
              : hovering(1 - tall)
                ? ' lifted behind'
                : ' pushing off behind')
          : '',
      ]
        .filter(Boolean)
        .join(comma)
    }
    if (!feet) return
    if (!r.plan && code === 4 && hovering(tall)) {
      const support = subject(1 - tall) + (zh ? '腿承重' : 'leg bearing her weight')
      const side = width > 40,
        behind = dot(sub(r.legs[tall].ankle, r.root), z) < -10
      const move = zh
        ? side
          ? '向侧方抬起'
          : behind
            ? '屈膝向后抬起'
            : '屈膝提起'
        : side
          ? ' lifted to the side'
          : behind
            ? ' bent and lifted back'
            : ' raised with the knee bent'
      return two(support, subject(tall) + (zh ? '腿' : 'leg') + move)
    }
    if (width < -1 && Math.abs(front) > 4)
      return two(
        zh ? '双脚前后交叉站立' : 'standing with ankles crossed',
        foot(leading) + (zh ? '交叉在前，脚尖向下' : ' crossed in front, toes pointed down'),
      )
    if (
      !r.plan &&
      code === 3 &&
      left.knee[1] < left.hip[1] - 8 &&
      right.knee[1] < right.hip[1] - 8 &&
      knees &&
      r.legs.every((l) => l.hip[1] - l.ankle[1] < 79 * r.fit.length)
    ) {
      return zh ? '双脚分开站稳，屈膝降低重心' : 'feet planted apart, knees bent with weight lowered'
    }
    if (!r.edits) return
    if (hovering(0) || hovering(1)) {
      if (hovering(0) && hovering(1)) return zh ? '双脚同时离地' : 'both feet airborne'
      return foot(hovering(0) ? 1 : 0) + (zh ? '单脚支撑' : ' supporting her weight')
    }
    const span = 2 * r.fit.shoulders
    const stance = zh
      ? width > span * 1.12
        ? '双脚站得比肩宽'
        : width < 13
          ? '双脚靠近站立'
          : width > span * 0.85
            ? '双脚分开与肩同宽'
            : '双脚自然分开站立'
      : width > span * 1.12
        ? 'feet set wider than her shoulders'
        : width < 13
          ? 'standing with feet close together'
          : width > span * 0.85
            ? 'feet shoulder-width apart'
            : 'standing with feet comfortably apart'
    return Math.abs(front) > 11 ? two(stance, foot(leading) + (zh ? '在前' : ' set forward')) : stance
  }
  if (r.mode === 'seat' && knees) {
    if (spread < 1 && Math.abs(left.knee[1] - right.knee[1]) > 3) {
      const crossed = zh
        ? '稳坐，' + knee(tall) + '叠在' + (tall ? '右' : '左') + '膝上'
        : 'seated with ' + knee(tall) + ' crossed over her ' + (tall ? 'right' : 'left')
      if (!feet || r.edits) return crossed
      return [
        crossed,
        foot(tall) + (zh ? '悬空在' : ' suspended at ') + location(p[10 + 3 * tall].x),
        foot(1 - tall) +
          (zh ? '在' : ' planted at ') +
          location(p[10 + 3 * (1 - tall)].x) +
          (zh ? '踩实地面' : ''),
      ].join(comma)
    }
    if (!feet) return zh ? '坐在座面上，双膝自然弯曲' : 'seated with knees bent'
    if (width < 0)
      return zh
        ? '双腿并向同一侧，脚踝交叠坐在椅边'
        : 'seated on a chair edge, legs angled to one side and ankles crossed'
    if (r.edits) {
      const seat =
        spread < 15
          ? zh
            ? '坐稳，膝盖并近'
            : 'seated with knees close together'
          : zh
            ? '坐稳，双膝分开'
            : 'seated with knees apart'
      return Math.abs(front) > 13
        ? two(seat, foot(leading) + (zh ? '向前伸出' : ' extended forward'))
        : seat
    }
  }
  if (!knees || !feet) return
  if (r.mode === 'mat') {
    if (width < -5)
      return zh ? '盘腿坐在地面上，双膝向外打开' : 'seated cross-legged on the ground with knees open'
    if (r.legs.every((l) => l.ankle[1] > l.hip[1] + 30))
      return zh
        ? '坐在地面，双腿向斜上方伸展'
        : 'seated on the ground, both legs reaching diagonally upward'
    if (r.legs.every((l) => Math.abs(l.ankle[0] - r.root[0]) > 34))
      return zh ? '坐在地面，双腿屈膝折向一侧' : 'seated on the ground with bent legs folded to one side'
    if (r.legs.every((l) => l.knee[1] > l.hip[1] + 13))
      return zh ? '席地而坐，双膝并拢屈起' : 'seated on the ground with both knees drawn up'
    if (Math.abs(left.knee[1] - right.knee[1]) > 12)
      return two(
        zh ? '坐在地面' : 'seated on the ground',
        knee(tall) + (zh ? '屈起，另一腿放低' : ' raised and the other leg relaxed low'),
      )
    if (r.legs.every((l) => l.ankle[2] - l.hip[2] > 70))
      return zh ? '坐在地面，双腿向前伸展' : 'seated on the ground with legs extended forward'
  }
  if (r.mode === 'lunge') {
    const up = right.ankle[2] > left.ankle[2] ? 0 : 1
    return (
      knee(1 - up) +
      (zh ? '跪地，' : ' on the ground, ') +
      foot(up) +
      (zh ? '向前踩稳' : ' planted in front')
    )
  }
  if (r.mode === 'squat')
    return spread > 38
      ? zh
        ? '下蹲，双膝向外打开'
        : 'squatting with knees opened outward'
      : zh
        ? '屈膝深蹲'
        : 'knees bent in a deep squat'
  if (r.mode === 'supine' && r.legs.every((l) => l.ankle[1] > l.hip[1] + 45))
    return zh ? '仰卧，双腿向上抬起' : 'lying on her back with both legs raised'
  if (r.mode === 'prone' && r.legs.every((l) => l.ankle[1] > l.hip[1] + 20))
    return zh ? '俯卧，屈膝抬起小腿' : 'lying face down, knees bent with lower legs lifted'
  return undefined
}
