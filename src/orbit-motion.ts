import { plannedAction, type PlanLens } from './plan-card.ts'
import { legCue } from './rig-stance.ts'
import { readingMotion } from './rig-presets.ts'
import { articulated, axial, gaze, croppedArm } from './rig-language.ts'
// A card can describe "the hand on the left of the image". After an orbit,
// describe the *anatomical* hand from its socket and give its new position.
// Do not reuse an authored camera-relative clause for a different vantage.
import { contactVerb, keywords } from './tags.ts'
import { arms, legs, props } from './catalog.ts'
import type { Recipe } from './engine.ts'
import type { Gesture } from './pose3d-patterns.ts'
import type { Arm, Rig, V } from './pose3d-rig.ts'
import type { Point } from './observations.ts'

type Phrase = readonly [string, string]
const contact: Record<Gesture, Phrase> = {
  down: ['自然下垂', 'hanging by her side'],
  waist: ['贴腰，肘部外张', 'on her waist with the elbow out'],
  ear: ['拨耳侧头发', 'sweeping hair off the ear'],
  cheek: ['轻触面颊', 'lightly touching the cheek'],
  shoulder: ['搭在对肩', 'resting on the opposite shoulder'],
  out: ['向身侧伸展', 'extended out to the side'],
  up: ['向上伸展', 'reaching straight up'],
  back: ['绕到身后', 'tucked behind her back'],
  support: ['在身旁撑稳', 'braced beside her hip'],
  floor: ['掌心撑地', 'palm braced on the floor'],
  thigh: ['放在大腿上', 'resting on the thigh'],
  knee: ['轻放在膝盖上', 'resting on the knee'],
  shin: ['轻扶小腿', 'resting against the shin'],
  ankle: ['扶住脚踝', 'holding the ankle'],
  wrap: ['环住屈起的腿', 'wrapped around the bent leg'],
  lap: ['放在膝间', 'resting in her lap'],
  toes: ['伸向脚尖', 'reaching toward the toes'],
  high: ['高举', 'raised high'],
  crown: ['搭在头顶', 'on the crown of her head'],
  nape: ['扶在后颈', 'against the nape'],
  summit: ['举过头顶，掌心向内', 'above the head, palm inward'],
  forehead: ['放在额前', 'near the forehead'],
  chest: ['放在胸前', 'in front of her chest'],
  'brace-arm': ['前臂撑在身前', 'forearm braced in front'],
  rest: ['松放在身旁', 'resting beside her'],
  reach: ['向下伸出', 'reaching down'],
  arch: ['在头顶弯成弧线', 'curving above the head'],
  ground: ['沿地面伸展', 'extended along the ground'],
  pillow: ['垫在头下', 'tucked beneath her head'],
  sphinx: ['前臂贴地支撑上身', 'forearm on the ground supporting the torso'],
  chin: ['轻托下巴', 'cupping the chin'],
  prone: ['叠放在脸前', 'folded in front of her face'],
  supine: ['松放在头侧', 'resting next to her head'],
  loose: ['放松下垂', 'hanging loosely'],
  elbow: ['托头，肘尖支撑', 'supporting the head with the elbow braced'],
  belly: ['搭在腹前', 'resting over the abdomen'],
  'fold-arm': ['前臂交叠放在身前', 'forearm folded across the other in front'],
  drape: ['垂在膝前', 'draped over the knee'],
  heart: ['在胸前比心', 'forming half a heart at chest level'],
  overheart: ['在头顶比心', 'forming half a heart above the head'],
  tiny: ['拇指与食指比小心', 'thumb and index finger forming a small heart'],
  peace: ['脸旁比 V', 'making a V sign next to her face'],
  reverse: ['掌心向内比 V', 'making a V sign with the palm inward'],
  fist: ['在脸旁轻握拳', 'lightly closed by the cheek'],
  bunny: ['在头上比兔耳', 'making bunny ears above the head'],
  paw: ['屈腕做猫爪手势', 'wrist curled in a paw gesture'],
  claw: ['在脸旁弯曲手指', 'fingers curled beside the cheek'],
  one: ['在脸侧竖起食指', 'index finger pointing up beside her face'],
  open: ['掌心向上伸出', 'reaching forward palm up'],
  flower: ['在下巴旁展开', 'open beneath the chin'],
  poke: ['食指轻点脸颊', 'index fingertip touching the cheek'],
  prayer: ['贴合另一只手，指尖向上', 'pressed against the other hand, fingers pointing up'],
  plead: ['在胸前合掌', 'meeting the other palm in front of the chest'],
  frame: ['在眼旁比取景框', 'framing the eye with her fingers'],
  clap: [
    '举到耳侧，掌心朝向另一只手，停在击掌前',
    'beside the ear, palm facing the other hand before a clap',
  ],
  ears: ['轻掩耳朵', 'covering the ear'],
  call: ['掌心围在嘴角，指尖朝前', 'cupped beside her mouth with fingertips pointing forward'],
  wipe: ['抬起，腕内侧轻碰太阳穴', 'raised with the inner wrist against her temple'],
  curtain: ['稳住收拢的纱帘', 'steadying the gathered curtain'],
  tie: ['把束带拉成小环', 'pulling a small loop in the curtain tieback'],
  vase: ['扶住桌上的矮花瓶', 'steadying a short vase on the tabletop'],
  salute: ['抬至眉梢敬礼', 'raised to the brow in a salute'],
  point: ['食指向前指', 'index finger pointing forward'],
  cover: ['抬起遮住面部', 'raised to cover her face'],
  half: ['轻挡半边脸', 'partly covering the face'],
  peek: ['挡在脸前，指间留缝', 'fingers parted in front of her face'],
  collar: ['捏住领口', 'touching the collar'],
}
const stance: Record<Rig['mode'], Phrase> = {
  stand: ['站立', 'standing'],
  seat: ['坐在座面上', 'seated'],
  mat: ['坐在地面上', 'seated on the ground'],
  kneel: ['双膝跪地', 'kneeling'],
  tall: ['跪姿挺身', 'kneeling upright'],
  lunge: ['单膝跪地', 'on one knee'],
  prone: ['俯卧', 'lying face down'],
  supine: ['仰卧', 'lying on her back'],
  side: ['侧卧', 'lying on her side'],
  squat: ['下蹲', 'crouching'],
}
const location = (x: number, zh: boolean) => {
  const i = x < 0.26 ? 0 : x < 0.45 ? 1 : x < 0.55 ? 2 : x < 0.74 ? 3 : 4
  return zh
    ? ['画面左侧', '画面中间偏左', '画面中央', '画面中间偏右', '画面右侧'][i]
    : ['frame left', 'just left of center', 'center frame', 'just right of center', 'frame right'][i]
}
function hand(rig: Rig, arm: Arm, zh: boolean) {
  const i = zh ? 0 : 1
  if (rig.contact === 'strings' && arm.gesture === 'point')
    return zh ? '食指轻压拍框内侧的拍线' : 'pressing the racket strings with her index finger'
  if (arm.gesture) return contact[arm.gesture][i]
  if (rig.contact === 'vase')
    return zh
      ? '握住短茎花，茎端悬在瓶口正上方'
      : 'holding short-stemmed flowers just above the vase opening'
  if ([0, 8].includes(arm.hand) && rig.mode === 'seat')
    return zh ? '轻撑在身旁座面上' : 'braced on the seat by her side'
  if ([0, 8].includes(arm.hand) && rig.mode === 'mat') return contact.floor[i]
  if (
    arm.hand === 11 &&
    rig.mode === 'seat' &&
    arm.side < 0 &&
    rig.legs[1].knee[1] > rig.legs[0].knee[1] + 2
  )
    return zh ? '轻搭在上方的膝盖上' : 'resting on the raised knee'
  if (arm.hand === 14) return zh ? '将物品向身前递出' : 'offering the object in front of her'
  if (arm.hand === 8) return zh ? '绕到身后' : 'resting behind her back'
  if (arm.hand === 0)
    return zh ? '自然垂在身侧，手指放松微弯' : 'relaxed by her side, fingers softly curved'
  if (arm.hand === 3) return zh ? '轻扶腰侧，肘部朝外' : 'resting against her waist with the elbow out'
  if (arm.hand === 4)
    return zh ? '抬起挥动，掌心向前，手指微张' : 'waving, palm facing forward with fingers parted'
  if (arm.hand === 5)
    return zh ? '搭在对侧手臂上，前臂横过腰腹' : 'on the opposite arm, forearm folded across her waist'
  if (arm.hand === 9) return zh ? '举过头顶，手肘微屈' : 'raised overhead, elbow slightly bent'
  if (arm.hand === 10)
    return zh ? '向身侧平展，掌心略向下' : 'extended to the side, palm turned slightly down'
  if (arm.hand === 11) return zh ? '轻落在膝上' : 'resting lightly on the knee'
  if (arm.hand === 12) return zh ? '抬起，指节轻托脸侧' : 'raised with the knuckles supporting her cheek'
  if (arm.hand === 13)
    return zh
      ? '伸向对侧肩头，指尖轻触衣料'
      : 'crossing toward the opposite shoulder, fingertips touching fabric'
  return arms[arm.hand][zh ? 'zh' : 'en']
}
function lower(r: Recipe, rig: Rig, zh: boolean, points: Point[]) {
  const hasKnee = points[9].v || points[12].v
  const full = points[10].v && points[13].v
  const leg = r.parts.legs
  const sit = stance[rig.mode][zh ? 0 : 1]
  const action = legCue(r, rig, points, zh, (x) => location(x, zh))
  if (action) return action
  if (!hasKnee) return sit
  const base = rig.plan?.base
  if (full && base) {
    const standing: Partial<Record<typeof base, Phrase>> = {
      tilt: [
        '重心移到人物左腿，右脚向身侧斜点地面',
        'weight shifted onto her left leg, right foot set diagonally out to the side',
      ],
      wide: ['双脚分开，比肩略宽', 'feet planted slightly wider than shoulder width'],
      cross: [
        '双脚在脚踝附近交叉，前脚轻轻点地',
        'ankles crossed, the toes of the front foot touching down lightly',
      ],
      'feet-in': ['双脚并近，脚尖自然分开', 'feet close together, toes slightly apart'],
      toe: ['立起脚跟，前脚掌承重', 'heels raised, weight on the balls of the feet'],
      brace: ['双脚向前放稳，膝盖略弯', 'feet planted forward and knees slightly bent'],
    }
    const detail = standing[base]
    if (detail) return sit + (zh ? '，' : ', ') + detail[zh ? 0 : 1]
  }
  if (!rig.plan && rig.mode === 'seat' && leg === 7) {
    const cross = zh ? '稳坐，人物左膝叠在右膝上' : 'seated with her left knee crossed over her right'
    if (!full) return cross
    return zh
      ? cross +
          '，左脚悬空在' +
          location(points[13].x, zh) +
          '，右脚在' +
          location(points[10].x, zh) +
          '踩实地面'
      : cross +
          ', her left foot suspended at ' +
          location(points[13].x, zh) +
          ', right foot planted at ' +
          location(points[10].x, zh)
  }
  if (!rig.plan && full && (rig.mode === 'stand' || rig.mode === 'seat'))
    return legs[leg][zh ? 'zh' : 'en']
  const lines = [sit]
  for (const [i, { knee, hip, ankle }] of rig.legs.entries()) {
    const joint = points[9 + i * 3]
    if (!joint.v) continue
    const angle =
      knee.reduce((s, v, j) => s + (hip[j] - v) * (ankle[j] - v), 0) / (42 * 41 * rig.fit.length ** 2)
    const label = zh ? ['右膝', '左膝'][i] : ['right knee ', 'left knee '][i]
    const a = angle < -0.91 ? 0 : angle < -0.52 ? 1 : angle < 0.25 ? 2 : 3
    const bend = zh
      ? ['近乎伸直', '略屈', '弯曲', '深屈'][a]
      : ['nearly straight', 'softly bent', 'bent', 'folded tightly'][a]
    lines.push(label + bend + (zh ? '，位于' : ' at ') + location(joint.x, zh))
  }
  return lines.join(zh ? '，' : ', ')
}
export function orbitMotion(
  r: Recipe,
  rig: Rig,
  points: Point[],
  lang: 'zh' | 'en' | 'sd',
  viewer?: V,
  visibleHead = true,
  lens?: PlanLens,
  hidden: boolean[] = [],
) {
  const directed = plannedAction(r, rig, lang, visibleHead, viewer, lens)
  if (directed) return directed
  const zh = lang === 'zh',
    sd = lang === 'sd'
  const occlusion = (i: number) => (!hidden[i] ? '' : zh ? '，掌心受遮挡' : ' with palm occluded')
  const contact = (a: Arm) =>
    (!a.gesture && rig.contact !== 'vase' && contactVerb(a.hand, r.propName ? 0 : rig.prop, zh)) ||
    hand(rig, a, zh)
  if (rig.edits) {
    const reading = rig.study && readingMotion(r, lang, points, !!rig.studyHidden, hidden)
    if (reading && sd) return reading
    const title = legCue(r, rig, points, zh, (x) => location(x, zh)) ?? stance[rig.mode][zh ? 0 : 1]
    return articulated(
      r,
      rig,
      points,
      lang,
      reading || title,
      contact,
      (x) => location(x, zh),
      viewer,
      !!reading,
      hidden,
    )
  }
  const words = [lower(r, rig, zh, points), ...axial(rig, points, zh)]
  if (rig.tags.includes('post')) words.push(zh ? '肩背倚柱' : 'shoulder resting against the post')
  // Standard rigs encode prop contact as 6 (grip), 7 (support), 14 (offer).
  // Condense the entire action into one unbreakable short-model phrase.
  const grips = rig.arms.map(
    (arm, i) =>
      !!(
        sd &&
        !arm.gesture &&
        rig.prop &&
        !contactVerb(arm.hand, r.propName ? 0 : rig.prop, zh) &&
        [6, 7, 14].includes(arm.hand) &&
        points[4 + i * 3].v
      ),
  )
  for (const [i, arm] of rig.arms.entries()) {
    if (grips[i]) continue
    const wrist = points[4 + i * 3]
    if (!wrist.v) {
      const visible = croppedArm(rig, i, points, zh)
      if (visible) words.push(visible)
      continue
    }
    const motion = contact(arm)
    const name = zh ? ['人物右手', '人物左手'][i] : ['her right hand ', 'her left hand '][i]
    const place = location(wrist.x, zh)
    const label =
      name + motion + occlusion(i) + (sd ? ' at ' + place : (zh ? '，手腕在' : ', wrist at ') + place)
    if (!words.includes(label)) words.push(label)
  }
  if (r.parts.prop && (points[4].v || points[7].v) && (rig.contact !== 'vase' || r.propName))
    if (grips.some(Boolean)) {
      const name = r.propName || keywords.prop[r.parts.prop].split(',')[0]
      const i = grips.indexOf(true)
      const motion = rig.arms[i].hand === 14 ? 'offering ' : 'holding '
      words.push(
        motion +
          name +
          ' in ' +
          (grips.every(Boolean) ? 'both hands' : i === 0 ? 'right hand' : 'left hand') +
          (grips.every(Boolean)
            ? hidden.every(Boolean) && hidden.length
              ? ' with both palms occluded'
              : ''
            : occlusion(i)),
      )
    } else words.push(r.propName || props[r.parts.prop][zh ? 'zh' : 'en'])
  if (points[14].v || points[15].v) {
    if (rig.downward) {
      if (sd) words.push('looking down')
      else if (rig.downward.step && points[10].v)
        words.push(
          zh ? '低头确认鞋尖前的干地' : 'looking down at the dry ground ahead of the leading foot',
        )
      else words.push(zh ? '下巴微收，目光向下' : 'chin lowered, eyes looking down')
    } else if (
      (!r.custom.pose || r.custom.pose.headEdited) &&
      r.parts.head === 4 &&
      rig.face[2][1] > 0
    ) {
      words.push(zh ? '下巴微抬，目光向上' : 'looking up')
    } else
      words.push(...gaze(rig, zh, r.custom.pose?.view === 'closed' && !r.custom.pose.headEdited, viewer))
  }
  return words.join(zh ? '，' : ', ') + (sd ? '' : zh ? '。' : '.')
}
