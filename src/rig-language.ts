import { elevatedSupport } from './plan-context.ts'
import type { Language, Recipe } from './engine.ts'
import type { Point } from './observations.ts'
import type { Arm, Rig } from './pose3d-rig.ts'
import { props } from './catalog.ts'
import { dot, len, sub, rad, type V } from './rig-vectors.ts'
import { digits, handNames, handNamesEn, type Dials } from './rig-edits.ts'
import { flexion } from './rig-solve.ts'
import { selectedHand } from './rig-hand-presets.ts'

const nearest = (n: number) => Math.round(Math.abs(n))
const degrees = (y: number, x: number) => Math.atan2(y, x) / rad(1)
const places = (zh: boolean, i: number, region: string, word: string) =>
  zh ? '人物' + (i ? '左' : '右') + region : 'her ' + (i ? 'left ' : 'right ') + word + ' '
function fingers(d: Dials, zh: boolean) {
  const selected = selectedHand(d)
  // A preset changes fingertips only. Avoid naming objects that do not
  // exist or moving a hand to the face merely because of a gallery title.
  if (selected && !/^[ABGHCT]/.test(selected.id)) {
    const forms: Record<string, [string, string]> = {
      N01: ['指尖依次自然微屈', selected.en],
      W09: ['五指微张，指腹放平', 'open fingers with flattened fingertips'],
      F04: ['食指和中指比窄 V', selected.en],
      F07: ['手指柔和张开呈弧形', 'softly fanned fingers held in a shallow curve'],
      F09: ['食指伸直，其他指节轻收', 'index extended, remaining fingers loosely folded'],
      F10: ['四指并拢微弯', 'fingers gathered and gently bent'],
    }
    return forms[selected.id]?.[zh ? 0 : 1] ?? (zh ? selected.name : selected.en)
  }
  const text: string[] = []
  const manual = digits.some((k) => d[k] !== undefined)
  if (!manual && d.shape) text.push(zh ? handNames[d.shape] : handNamesEn[d.shape])
  const cn = ['拇指', '食指', '中指', '无名指', '小指']
  const en = ['thumb', 'index finger', 'middle finger', 'ring finger', 'little finger']
  if (d.splay)
    text.push(
      zh
        ? d.splay > 0
          ? '指间自然分开'
          : '四指并拢'
        : d.splay > 0
          ? 'fingers spaced apart'
          : 'long fingers together',
    )
  if (d.thumbYaw)
    text.push(
      zh
        ? d.thumbYaw > 0
          ? '拇指向食指靠拢'
          : '拇指向外伸展'
        : d.thumbYaw > 0
          ? 'thumb angled toward index'
          : 'thumb extended outward',
    )
  if (d.opposition)
    text.push(
      zh
        ? d.opposition > 0
          ? '拇指内转'
          : '拇指外转'
        : d.opposition > 0
          ? 'thumb opposing the fingers'
          : 'thumb rotated out',
    )
  if (d.touch)
    text.push(zh ? '拇指与' + cn[d.touch] + '指尖相触' : 'thumb meeting the ' + en[d.touch] + ' tip')
  if (manual) {
    if (d.shape)
      text.push(zh ? '以' + handNames[d.shape] + '为基础' : 'starting from ' + handNamesEn[d.shape])
    for (const [j, k] of digits.entries()) {
      const curl = d[k]
      if (curl === undefined || (d.touch && (j === 0 || j === d.touch))) continue
      const severity = curl < 12 ? 0 : curl < 46 ? 1 : curl < 83 ? 2 : 3
      text.push(
        zh
          ? cn[j] + ['伸直', '轻弯', '弯曲', '收向掌心'][severity]
          : en[j] + [' extended', ' slightly bent', ' bent', ' curled into palm'][severity],
      )
    }
  }
  return text.join(zh ? '、' : ', ')
}
export function axial(r: Rig, points: Point[], zh: boolean) {
  const body = r.edits?.body
  const words: string[] = []
  if (points[1].v || points[8].v || points[11].v) {
    const lean = degrees(r.body[1][2], r.body[1][1]),
      roll = degrees(r.body[1][0], r.body[1][1])
    const yaw = degrees(r.body[2][0], r.body[2][2])
    if (r.body[1][1] > 0.42) {
      if (Math.abs(yaw) > 5 && Math.abs(yaw) < 115)
        words.push(
          zh
            ? '上身向人物' + (yaw > 0 ? '左' : '右') + '侧转约' + nearest(yaw) + '°'
            : 'torso turned about ' + nearest(yaw) + '° to her ' + (yaw > 0 ? 'left' : 'right'),
        )
      if (Math.abs(lean) > 4)
        words.push(
          zh
            ? (lean > 0 ? '上身前倾' : '上身后仰') + '约' + nearest(lean) + '°'
            : 'leaning ' + (lean > 0 ? 'forward' : 'backward') + ' about ' + nearest(lean) + '°',
        )
      if (Math.abs(roll) > 5)
        words.push(
          zh
            ? '向人物' + (roll > 0 ? '左' : '右') + '侧弯约' + nearest(roll) + '°'
            : 'side bend about ' + nearest(roll) + '° to her ' + (roll > 0 ? 'left' : 'right'),
        )
    }
    if ((points[8].v || points[11].v) && Math.abs(r.root[0]) > 1)
      words.push(
        zh
          ? '重心移向人物' + (r.root[0] > 0 ? '左侧' : '右侧')
          : 'weight shifted to her ' + (r.root[0] > 0 ? 'left' : 'right'),
      )
    if (body?.sink && body.sink > 4 && points[8].v && points[11].v)
      words.push(zh ? '重心下沉' : 'hips lowered')
    if (body?.pelvis && (points[8].v || points[11].v))
      words.push(
        zh
          ? '骨盆向人物' + (body.pelvis > 0 ? '左' : '右') + '侧旋转'
          : 'hips turned to her ' + (body.pelvis > 0 ? 'left' : 'right'),
      )
  }
  return words
}
export function gaze(r: Rig, zh: boolean, closed: boolean, viewer?: V) {
  const d = r.edits?.face
  const words: string[] = []
  const normal = r.face[2]
  const yaw = degrees(dot(normal, r.body[0]), dot(normal, r.body[2]))
  const pitch = degrees(-normal[1], Math.hypot(normal[0], normal[2]))
  const tilt = degrees(r.face[1][0], r.face[1][1])
  if (Math.abs(yaw) > 6)
    words.push(
      zh
        ? '头部相对肩线向人物' + (yaw > 0 ? '左' : '右') + '侧转约' + nearest(yaw) + '°'
        : 'head turned about ' +
            nearest(yaw) +
            '° to her ' +
            (yaw > 0 ? 'left' : 'right') +
            ' relative to shoulders',
    )
  if (Math.abs(pitch) > 6 && r.body[1][1] > 0.4)
    words.push(
      zh
        ? (pitch > 0 ? '下巴收低' : '下巴抬起') + '约' + nearest(pitch) + '°'
        : 'chin ' + (pitch > 0 ? 'lowered' : 'raised') + ' about ' + nearest(pitch) + '°',
    )
  if (Math.abs(tilt) > 5 && Math.abs(tilt) < 70 && r.body[1][1] > 0.4)
    words.push(
      zh
        ? '头向人物' + (tilt > 0 ? '左' : '右') + '肩轻偏'
        : 'head tilted to her ' + (tilt > 0 ? 'left' : 'right') + ' shoulder',
    )
  if (!closed) {
    const glance = []
    if (d?.gazeX)
      glance.push(
        zh ? '人物' + (d.gazeX > 0 ? '左' : '右') : 'to her ' + (d.gazeX > 0 ? 'left' : 'right'),
      )
    if (d?.gazeY || r.downward)
      glance.push(zh ? (d?.gazeY && d.gazeY > 0 ? '上' : '下') : d?.gazeY && d.gazeY > 0 ? 'up' : 'down')
    if (glance.length)
      words.push(
        zh
          ? '眼睛相对面部看向' + glance.join('') + '方'
          : 'eyes glancing ' + glance.join(' and ') + ' relative to the face',
      )
    else if (viewer && dot(normal, viewer) > 0.974)
      words.push(zh ? '双眼直视镜头' : 'looking directly into the lens')
    else if (viewer || d?.yaw || d?.tilt) words.push(zh ? '视线跟随脸的朝向' : 'gaze following the face')
  }
  return words
}

const reclining = (r: Rig) => r.mode === 'prone' || r.mode === 'supine' || r.mode === 'side'

// A forearm extended along a mat points toward the head in torso space
// even if the wrist is resting well below the face. Compare actual heights.
function recliningHand(r: Rig, a: Arm, zh: boolean) {
  const y = a.palm[1]
  if (Math.abs(y - r.ground) <= 6) return zh ? '靠近支撑面' : 'near the supporting surface'
  if (y - r.head[1] > 10) return zh ? '抬到脸部上方' : 'raised above face level'
  if (Math.abs(y - r.head[1]) <= 6) return zh ? '与脸同高' : 'at face height'
  if (Math.abs(y - a.shoulder[1]) <= 6) return zh ? '接近肩高' : 'at shoulder height'
  return y < a.shoulder[1]
    ? zh
      ? '低于肩部'
      : 'below the shoulder'
    : zh
      ? '高于肩部'
      : 'above the shoulder'
}

function describeHand(r: Rig, a: Arm, zh: boolean) {
  const delta = sub(a.wrist, r.root)
  // Body-relative height follows the torso when it bends. A hand at the
  // shoe can then appear to be at chest height. Use the actual ankle
  // distance for foot contact, including a lifted leg and crossed hands.
  const ankle = r.legs.some((l) => len(sub(a.palm, l.ankle)) < 14)
  const height = dot(delta, r.body[1])
  const lying = reclining(r)
  const near = len(sub(a.palm, r.head)) <= 16
  const section = near
    ? 0
    : height > 75
      ? 1
      : height > 55
        ? 2
        : height > 41
          ? 3
          : height > 23
            ? 4
            : height > 8
              ? 5
              : height > -8
                ? 6
                : 7
  const where =
    ankle && !near
      ? zh
        ? '靠近脚踝'
        : 'near the ankle'
      : lying && !near
        ? recliningHand(r, a, zh)
        : zh
          ? [
              '靠近脸侧',
              '举过头顶',
              '与脸同高',
              '接近肩高',
              '与胸口同高',
              '与腰同高',
              '与胯同高',
              '落在胯部下方',
            ][section]
          : [
              'beside the face',
              'overhead',
              'at face height',
              'at shoulder height',
              'at chest height',
              'at waist height',
              'at hip height',
              'below hip level',
            ][section]
  const relation = lying ? 0 : dot(delta, r.body[2])
  const contact =
    relation > 17
      ? zh
        ? '向身前伸出'
        : 'extended in front of the torso'
      : relation < -10
        ? zh
          ? '放在身后'
          : 'behind her back'
        : ''
  const palm = lying ? a.inside[1] : dot(a.inside, r.body[1]),
    front = dot(a.inside, r.body[2])
  const axis =
    palm > 0.65
      ? 0
      : palm < -0.65
        ? 1
        : front > 0.62
          ? 2
          : front < -0.62
            ? 3
            : dot(a.inside, r.body[0]) * a.side < 0
              ? 4
              : 5
  const turn = zh
    ? ['掌心向上', '掌心向下', '掌心向前', '掌心向后', '掌心向内', '掌心向外'][axis]
    : ['palm up', 'palm down', 'palm forward', 'palm back', 'palm inward', 'palm outward'][axis]
  const d = a.adjusted || {}
  const held =
    !r.study && r.prop && [6, 7, 14].includes(a.hand) ? (zh ? '持物' : 'holding the prop') : ''
  const still = len([d.dx || 0, d.dy || 0, d.dz || 0]) < 7
  // Moving a wrist alone (including fitting a 2D chain) transports the old
  // palm basis. Its direction is ambiguous until the user turns the hand.
  const specified = still || d.tilt || d.yaw || d.roll
  const other = r.arms[a.side < 0 ? 1 : 0]
  const target =
    !r.study && !a.gesture && still && a.hand === 2 && height < 25
      ? zh
        ? '手指落在侧袋位置'
        : 'fingers at the side-pocket line'
      : !a.gesture && a.hand === 3 && still && height < 25
        ? zh
          ? '轻扶腰侧'
          : 'resting at the waist'
        : !r.study && a.hand === 11 && r.legs.some((l) => len(sub(a.palm, l.knee)) < 10)
          ? zh
            ? '轻搭膝上'
            : 'resting lightly on the knee'
          : a.hand === 13 && len(sub(a.palm, other.shoulder)) < 15
            ? zh
              ? '伸向对侧肩头'
              : 'reaching for the opposite shoulder'
            : a.hand === 5 && dot(delta, r.body[0]) * a.side < 0 && height < 40
              ? zh
                ? '前臂横过身前'
                : 'forearm across the torso'
              : a.hand === 1 && near
                ? zh
                  ? '抬到耳侧'
                  : 'raised beside her ear'
                : !a.gesture &&
                    still &&
                    (a.hand === 0 || a.hand === 8) &&
                    (r.mode === 'seat' || r.mode === 'mat') &&
                    Math.abs(a.palm[1] - r.seat) < 6
                  ? zh
                    ? r.mode === 'seat'
                      ? '轻撑座面'
                      : '掌心撑地'
                    : r.mode === 'seat'
                      ? 'braced on the seat'
                      : 'braced on the ground'
                  : ''
  const wrist = d.tilt
    ? zh
      ? '手腕' + (d.tilt > 0 ? '内屈' : '后伸') + '约' + nearest(d.tilt) + '°'
      : 'wrist ' + (d.tilt > 0 ? 'flexed' : 'extended') + ' about ' + nearest(d.tilt) + '°'
    : ''
  return [target || where, contact, specified ? turn : '', wrist, fingers(d, zh), held]
    .filter(Boolean)
    .join(zh ? '，' : ', ')
}

// When the wrist is outside the crop the visible upper arm still tells us
// whether the actor is reaching, raising or lowering it. Describe only the
// segment in view. Naming a cropped hand can force unwanted wider framing.
export function croppedArm(r: Rig, i: number, p: Point[], zh: boolean) {
  const start = p[2 + i * 3],
    middle = p[3 + i * 3]
  if (!start.v && !middle.v) return ''
  const arm = r.arms[i]
  const u = middle.v ? arm.wrist : arm.elbow
  const dir = sub(u, middle.v ? arm.elbow : arm.shoulder)
  const n = len(dir)
  const lateral = dot(dir, r.body[0]) * arm.side
  const rise = reclining(r) ? dir[1] : dot(dir, r.body[1])
  const depth = dot(dir, r.body[2])
  const prefix = middle.v ? places(zh, i, '前臂', 'forearm') : places(zh, i, '上臂', 'upper arm')
  const words = zh
    ? ['向上抬起', '自然下垂', '向身前伸展', '向身后伸展', '向外侧平举', '横向身前']
    : [
        'raised',
        'lowered naturally',
        'reaching forward',
        'extended behind her',
        'extended out to the side',
        'crossing her body',
      ]
  if (rise > 0.61 * n) return prefix + words[0]
  if (rise < -0.61 * n) return prefix + words[1]
  if (reclining(r) && Math.abs(dot(dir, r.body[1])) > Math.abs(lateral))
    return (
      prefix +
      (dot(dir, r.body[1]) > 0
        ? zh
          ? '向头侧伸展'
          : 'extended toward her head'
        : zh
          ? '向脚侧伸展'
          : 'extended toward her feet')
    )
  if (Math.abs(depth) > Math.abs(lateral)) return prefix + words[depth > 0 ? 2 : 3]
  return prefix + words[lateral > 0 ? 4 : 5]
}

export function articulated(
  recipe: Recipe,
  r: Rig,
  p: Point[],
  lang: Language,
  stance: string,
  originalHand: (a: Arm) => string,
  location: (x: number) => string,
  viewer?: V,
  describedContact = false,
  hidden: boolean[] = [],
) {
  const zh = lang === 'zh',
    tags = lang === 'sd'
  const sections: string[] = [stance]
  const append = (list: string[]) => {
    if (list.length) sections.push(list.join(zh ? '，' : ', '))
  }
  append(axial(r, p, zh))
  if (!describedContact && (p[14].v || p[15].v))
    append(gaze(r, zh, recipe.custom.pose?.view === 'closed' && !recipe.custom.pose.headEdited, viewer))
  for (const [i, a] of r.arms.entries()) {
    const shoulder = p[2 + i * 3],
      elbow = p[3 + i * 3],
      wrist = p[4 + i * 3]
    const words: string[] = []
    if (!tags && shoulder.v && a.adjusted?.lift)
      words.push(
        places(zh, i, '肩', 'shoulder') +
          (zh ? (a.adjusted.lift > 0 ? '抬高' : '下沉') : a.adjusted.lift > 0 ? 'raised' : 'lowered'),
      )
    if (!tags && elbow.v) {
      const bend = nearest(flexion([a.shoulder, a.elbow, a.wrist]))
      words.push(
        places(zh, i, '肘', 'elbow') +
          (bend < 13
            ? zh
              ? '接近伸直'
              : 'almost straight'
            : zh
              ? '弯曲约' + bend + '°'
              : 'bent about ' + bend + '°'),
      )
    }
    if (!wrist.v) {
      const detail = croppedArm(r, i, p, zh)
      if (detail) words.push(detail)
    } else {
      const d = a.adjusted
      const moving = !!(
        d ||
        r.edits?.body ||
        (r.edits?.face && len(sub(a.palm, r.head)) < 22) ||
        ((r.edits?.leftLeg || r.edits?.rightLeg) && [11, 7].includes(a.hand))
      )
      const text = moving ? describeHand(r, a, zh) : originalHand(a)
      if (!describedContact)
        words.push(
          places(zh, i, '手', 'hand') +
            text +
            (hidden[i] ? (zh ? '，掌心受遮挡' : ' with palm occluded') : '') +
            (tags && !moving ? ' at ' + location(wrist.x) : ''),
        )
      if (!tags) words.push(zh ? '手腕在' + location(wrist.x) : 'wrist at ' + location(wrist.x))
    }
    append(words)
  }
  if (r.study) {
    if (!r.studyHidden && !describedContact) sections.push(zh ? r.study.name : r.study.en)
  } else if (recipe.parts.prop && (p[4].v || p[7].v) && (r.contact !== 'vase' || recipe.propName))
    sections.push(recipe.propName || props[recipe.parts.prop][zh ? 'zh' : 'en'])
  for (const [i, l] of r.legs.entries()) {
    const knee = p[9 + i * 3],
      ankle = p[10 + i * 3]
    const words: string[] = []
    if (knee.v) {
      const bend = nearest(flexion([l.hip, l.knee, l.ankle]))
      const degree = zh ? '弯曲约' + bend + '°' : 'bent about ' + bend + '°'
      const simple = zh ? '近乎伸直' : 'almost straight'
      words.push(places(zh, i, '膝', 'knee') + (bend < 15 ? simple : tags ? 'bent' : degree))
    }
    if (ankle.v) {
      const lifted = l.ankle[1] > r.ground + Math.max(9, 7 * l.shoe[1][1] - 17 * l.shoe[2][1]) + 3
      const support = elevatedSupport(recipe, r, i)
      const foot = support
        ? support[zh ? 0 : 1]
        : lifted
          ? zh
            ? '悬空'
            : 'off the floor'
          : l.shoe[2][1] < -0.3
            ? zh
              ? '跟抬起'
              : 'with the heel raised'
            : zh
              ? '靠近地面'
              : 'near the floor'
      words.push(
        places(zh, i, '脚', 'foot') +
          foot +
          (tags ? '' : zh ? '，位于' + location(ankle.x) : ' at ' + location(ankle.x)),
      )
      const tip = dot(l.shoe[2], r.body[0]) * l.side
      if (Math.abs(tip) > 0.34 && !tags)
        words.push(
          zh
            ? tip > 0
              ? '脚尖外展'
              : '脚尖内收'
            : tip > 0
              ? 'toes pointing outward'
              : 'toes turned in',
        )
    }
    append(words)
  }
  if (!zh && !tags) return sections.map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join('. ') + '.'
  return sections.join(tags ? ', ' : '。') + (tags ? '' : '。')
}
