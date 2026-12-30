import specs from '../art/shoot-plans.json' with { type: 'json' }
import { readRigEdits } from './rig-edits.ts'
import { clearance } from './rig-solve.ts'
import type { Recipe } from './engine.ts'
import type { Arm, Rig } from './pose3d-rig.ts'
import { add, sub, len, mul } from './rig-vectors.ts'
import { castHair } from './rig-hair.ts'

export const grip = (a: Arm) => add(add(a.palm, mul(a.forward, 1.8)), mul(a.inside, 2.75))
export function towelReach(rig: Rig, recipe?: Recipe) {
  const [right, left] = rig.edits?.mirror ? [rig.arms[1], rig.arms[0]] : rig.arms
  const hand = grip(right),
    nape = grip(left)
  const reach = recipe ? (castHair(recipe)?.end ?? ([1, 2].includes(recipe.parts.hair) ? 45 : 0)) : 45
  return { hand, nape, reaches: reach >= len(sub(hand, nape)) + 2 && len(sub(nape, rig.head)) < 23 }
}

// Only substitute words inside our own authored action and camera cues.
// A user note, a borrowed scene caption or an edited prompt is never touched.
export function seatType(r: Recipe, rig: Rig) {
  if (r.accents?.furniture === 'XF013' || rig.tags.includes('bench')) return ['长椅', 'bench']
  if (rig.tags.includes('bed')) return ['床', 'bed']
  if (rig.tags.includes('sofa')) return ['沙发', 'sofa']
  if (rig.tags.includes('armchair')) return ['扶手椅', 'armchair']
  return ['凳子', 'stool']
}
export function adaptCue(words: string, id: number, scene: string, r: Recipe, rig: Rig) {
  if ([1, 2, 6].includes(id)) {
    const [zh, en] = seatType(r, rig)
    words = words
      .replace(/沙发前沿|床沿|凳子前沿|座面前沿/g, zh === '床' ? '床沿' : zh + '前沿')
      .replace(/\b(?:sofa|bed|stool)\b/g, en)
    if (en !== 'sofa') words = words.replace('坐垫前沿', '座面前沿').replace('cushion edge', 'seat edge')
  }
  if (id === 7 && r.custom.scene?.code !== scene) {
    words = words
      .replace('顺着岸线向前迈步', '向前迈步')
      .replace('沙面', '地面')
      .replace(/along (?:the shoreline|shore)/g, 'forward')
      .replace(/(?:the )?sand\b/g, 'the ground')
  }
  if (id === 9 && !towelReach(rig, r).reaches) {
    words = words
      .replace(/左手伸到后颈.+?斜落到右手。/, '左手扶在后颈。右肘放低，右手轻握毛巾，靠近右肩。')
      .replace(
        /Her left elbow rises.+?from nape to hand\./,
        'Her left elbow rises as her left hand rests at the nape. Her right elbow stays lower, her right hand holding the towel near her right shoulder.',
      )
      .replace(
        'left hand gathering wet hair at nape toward right shoulder, right hand wrapping ends in towel',
        'left hand on nape, right hand holding towel near right shoulder',
      )
      .replace('沿发束找到两只手', '保留双手与毛巾')
      .replace('following the hair from one hand to the other', 'including both hands and the towel')
  }
  return words
}

export const reflectedAction = (words: string) =>
  words.replace(
    /左|右|\bleft\b|\bright\b/gi,
    (t) => ({ 左: '右', 右: '左', left: 'right', right: 'left', Right: 'Left', Left: 'Right' })[t] ?? t,
  )

// These are authored poses in the editor's own rig coordinates. Never read
// them as measured landmarks or treat a clothing sample as a source photo.
export const plans = specs.map((s) => ({
  ...s,
  code: 'FC2-ESF' + String(s.id).padStart(2, '0'),
  rig: readRigEdits(s.rig)!,
}))
export type Plan = (typeof plans)[number]
const byCode = new Map(plans.map((c) => [c.code, c]))
export function planById(id: number) {
  const p = plans[id - 1]
  if (!p || p.id !== id) throw Error('未找到这个拍摄方案。')
  return p
}
export function currentPlan(r: Recipe) {
  const pose = r.custom.pose
  if (!pose || !r.rig) return
  const p = byCode.get(pose.code)
  if (p && (['left', 'right', 'torso', 'legs', 'prop'] as const).every((k) => p.parts[k] === r.parts[k]))
    return p
  return undefined
}

export const stepRise = 17
export function elevatedSupport(recipe: Recipe, rig: Rig, i: number) {
  const id = currentPlan(recipe)?.id
  if (!id) return
  const { ankle, shoe } = rig.legs[i]
  const sole = ankle[1] - clearance(shoe)
  if (id === 6 && i === (rig.edits?.mirror ? 0 : 1) && sole > 4)
    return ['踩在脚踏上', 'resting on the footrest']
  if (
    (id === 4 || id === 5) &&
    Math.abs(sole - stepRise) < 2.5 &&
    (id === 4 ? ankle[2] > 10 : ankle[2] < 8)
  )
    return ['踏在高一级台阶上', 'on the upper step']
  return undefined
}
