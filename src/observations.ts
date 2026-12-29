export type Point = { x: number; y: number; v: number }
export type Rect = [number, number, number, number]
export type Detection = {
  type: string
  name: string
  score: number
  box: Rect
  position: string
  near: boolean
}
type Color = { hex: string; name: string }
export type Palette = { colors: Color[]; contrast: string; light: string; vertical: string }
export type Report = {
  unavailable?: string
  palette: Palette
  boxes: Detection[]
  poses: Point[][]
  hands: Point[][]
  action: Motion | null
  gestures: string[]
}
export type Motion = {
  head: number
  torso: number
  left: number | null
  right: number | null
  legs: number | null
  frame: number
  features: string[]
  notes: string[]
}
const en =
  'person,bicycle,car,motorcycle,airplane,bus,train,truck,boat,traffic light,fire hydrant,stop sign,parking meter,bench,bird,cat,dog,horse,sheep,cow,elephant,bear,zebra,giraffe,backpack,umbrella,handbag,tie,suitcase,frisbee,skis,snowboard,sports ball,kite,baseball bat,baseball glove,skateboard,surfboard,tennis racket,bottle,wine glass,cup,fork,knife,spoon,bowl,banana,apple,sandwich,orange,broccoli,carrot,hot dog,pizza,donut,cake,chair,couch,potted plant,bed,dining table,toilet,tv,laptop,mouse,remote,keyboard,cell phone,microwave,oven,toaster,sink,refrigerator,book,clock,vase,scissors,teddy bear,hair drier,toothbrush'.split(
    ',',
  )
const cn =
  '人物,自行车,汽车,摩托车,飞机,公交车,列车,货车,船,交通灯,消防栓,停车标志,停车计时器,长椅,鸟,猫,狗,马,绵羊,牛,大象,熊,斑马,长颈鹿,双肩包,雨伞,手提包,领带,旅行箱,飞盘,双板滑雪板,单板滑雪板,球,风筝,棒球棍,棒球手套,滑板,冲浪板,网球拍,瓶子,高脚杯,杯子,餐叉,餐刀,汤匙,碗,香蕉,苹果,三明治,橙子,西兰花,胡萝卜,热狗,披萨,甜甜圈,蛋糕,椅子,沙发,盆栽,床,餐桌,坐便器,电视,笔记本电脑,鼠标,遥控器,键盘,手机,微波炉,烤箱,烤面包机,水槽,冰箱,书本,时钟,花瓶,剪刀,玩具熊,吹风机,牙刷'.split(
    ',',
  )
export const labels = new Map(en.map((v, i) => [v, cn[i]]))
export function label(type: string) {
  return labels.get(type) ?? type
}
export function areaLabel(x: number, y: number) {
  const xPos = x < 0.34 ? '左' : x > 0.66 ? '右' : '',
    yPos = y < 0.36 ? '上' : y > 0.64 ? '下' : ''
  return xPos && yPos ? xPos + yPos + '方' : xPos ? xPos + '侧' : yPos ? yPos + '方' : '中央'
}
export function distToBox(p: Point, [x, y, w, h]: Rect, r = 1) {
  return Math.hypot(Math.max(0, x - p.x, p.x - x - w) * r, Math.max(0, y - p.y, p.y - y - h))
}
const visible = (p: Point, v = 0.56) => p && p.v >= v && p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1
// Image-normalized distances in units of image height. An umbrella detector
// often sees only its canopy, so test the narrow axis below the canopy.
export function contactDistance(p: Point, b: Detection, aspect: number) {
  if (!visible(p)) return Infinity
  if (b.type !== 'umbrella') return distToBox(p, b.box, aspect)
  const [x, y, w, h] = b.box
  if (p.y < y + h * 0.45 || p.y > y + h + 0.36) return Infinity
  return Math.abs(p.x - x - w / 2) * aspect
}
export const contactRadius = 0.045
// A wrist may sit a palm's length outside the object. Scale that allowance
// with shoulder width, but keep a conservative cap on close portraits.
export function wristReach(p: Point[], aspect: number) {
  if (!visible(p[11]) || !visible(p[12])) return contactRadius
  return Math.max(contactRadius, Math.min(0.1, 0.27 * length(p[11], p[12], aspect)))
}
export function wristDistances(p: Point[], b: Detection, aspect: number, hands: Point[][] = []) {
  const sides = p[11].x < p[12].x ? [0, 1] : [1, 0]
  const wrists = sides.map((i) => (visible(p[11 + i]) && visible(p[15 + i]) ? p[15 + i] : null))
  const distances = wrists.map((w) => (w ? contactDistance(w, b, aspect) : Infinity))
  if (b.type !== 'umbrella' || !hands.length) return distances

  // A canopy's centre line is only a guess. Prefer fingers close to that line
  // over a body-model wrist near it, but only with a clear wrist-to-hand match.
  const supported = [Infinity, Infinity]
  const reach = wristReach(p, aspect)
  for (const hand of hands) {
    if (!visible(hand[0])) continue
    const [left, right] = wrists.map((w) => (w ? length(w, hand[0], aspect) : Infinity))
    if (Math.min(left, right) >= reach || Math.abs(left - right) <= 0.01) continue
    const side = left < right ? 0 : 1
    const distance = Math.min(...[8, 9, 12].map((i) => contactDistance(hand[i], b, aspect)))
    if (distance < contactRadius) supported[side] = Math.min(supported[side], distance)
  }
  return supported.some(Number.isFinite) ? supported : distances
}
const mid = (a: Point, b: Point): Point => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
  v: Math.min(a.v, b.v),
})
const length = (a: Point, b: Point, r: number) => Math.hypot((a.x - b.x) * r, a.y - b.y)
// The hand model returns an independent list, not pose-indexed landmarks.
// Suppress ambiguous hand assignments instead of borrowing a neighbour’s gesture.
export function subjectHands(report: Report, person: number, aspect: number) {
  const { poses, hands, gestures } = report
  if (poses.length < 2) return { hands, gestures }
  const indices = hands.flatMap((hand, i) => {
    if (!visible(hand[0])) return []
    const matches = poses
      .map((pose, actor) => ({
        actor,
        distance: Math.min(
          ...pose
            .slice(15, 17)
            .filter((p) => visible(p))
            .map((p) => length(p, hand[0], aspect)),
        ),
      }))
      .sort((a, b) => a.distance - b.distance)
    const [nearest, second] = matches
    return nearest.actor === person &&
      nearest.distance < 0.06 &&
      second.distance - nearest.distance > 0.01
      ? [i]
      : []
  })
  return {
    hands: indices.map((i) => hands[i]),
    gestures: indices.map((i) => gestures[i]).filter(Boolean),
  }
}
export function bend(a: Point, b: Point, c: Point, r: number) {
  const x = length(a, b, r),
    y = length(b, c, r),
    z = length(a, c, r)
  return (
    (Math.acos(Math.min(1, Math.max(-1, (x * x + y * y - z * z) / Math.max(1e-7, 2 * x * y)))) * 180) /
    Math.PI
  )
}
export function coarseGesture(h: Point[], r: number) {
  const f = [8, 12, 16, 20].map((i) => length(h[0], h[i], r) > length(h[0], h[i - 2], r) * 1.13)
  if (length(h[4], h[8], r) < length(h[5], h[17], r) * 0.35) return '拇指和食指相近'
  if (f.every((v) => v)) return '手指伸展'
  if (f.every((v) => !v)) return '手指收拢'
  if (f[0] && f[1] && !f[2] && !f[3]) return '食指和中指伸出'
  return '部分手指弯曲'
}
/** All directions are relative to the viewer. Landmarks outside the photo are not observations. */
export function describePose(p: Point[], r: number, boxes: Detection[], hands: Point[][] = []): Motion {
  const features: string[] = [],
    notes: string[] = []
  const s = mid(p[11], p[12]),
    hip = mid(p[23], p[24]),
    eye = mid(p[2], p[5])
  const sw = Math.max(0.05, length(p[11], p[12], r)),
    height = Math.max(sw * 0.7, Math.min(sw * 2.3, Math.abs(hip.y - s.y)))
  let head = 0,
    torso = 0,
    legs: number | null = null
  const hasHip = visible(p[23]) && visible(p[24]),
    hasKnee = visible(p[25]) && visible(p[26]),
    hasFoot = visible(p[27]) && visible(p[28])
  if (visible(eye) && visible(p[0])) {
    const tilt =
      (Math.atan2(Math.abs(p[2].y - p[5].y), Math.max(0.001, Math.abs(p[2].x - p[5].x) * r)) * 180) /
      Math.PI
    const ear = mid(p[7], p[8])
    const dx = visible(ear)
      ? ((p[0].x - ear.x) * r) / Math.max(0.02, length(p[7], p[8], r))
      : ((p[0].x - eye.x) * r) / Math.max(0.01, length(p[2], p[5], r))
    if (tilt > 9) {
      head = 1
      features.push('头部稍向一侧倾斜')
    } else if (Math.abs(dx) > 0.27) {
      head = dx < 0 ? 6 : 2
      features.push('脸朝画面' + (dx < 0 ? '左' : '右') + '侧')
    } else if (visible(s)) features.push('面部接近正面')
  } else notes.push('五官被遮挡或不在画内，视线需要确认')
  if (visible(s) && hasHip && Math.abs(hip.x - s.x) * r > sw * 0.2) {
    torso = 1
    features.push('肩部偏离髋部中心，身体略向一侧倾斜')
  }
  if (visible(s) && Math.abs(p[11].y - p[12].y) > sw * 0.15) features.push('两肩一高一低')
  const leftIndex = p[11].x < p[12].x ? 0 : 1
  const nearby = boxes
    .filter((b) => b.near)
    .map((b) => ({ b, distances: wristDistances(p, b, r, hands) }))
  let folded = 0
  function arm(i: 0 | 1, side: string) {
    const sh = p[11 + i],
      elbow = p[13 + i],
      wrist = p[15 + i]
    if (!visible(sh) || !visible(wrist)) {
      notes.push(side + '手腕不可见或位置不确定')
      return null
    }
    const message = (v: number, m: string) => {
      features.push(side + m)
      return v
    }
    const close = nearby
      .map(({ b, distances }) => ({ b, distance: distances[i === leftIndex ? 0 : 1] }))
      .filter((item) => item.distance < wristReach(p, r))
      .sort((a, b) => a.distance - b.distance)[0]?.b
    if (close)
      return message(6, '手靠近' + close.name + (close.type === 'umbrella' ? '的伞轴延伸位置' : ''))
    if (visible(eye) && wrist.y < eye.y - sw * 0.35) return message(9, '手举过头顶')
    if (visible(eye) && length(wrist, eye, r) < sw * 0.71 && wrist.y < s.y)
      return message(1, '手抬到脸侧')
    if (wrist.y < sh.y - height * 0.18) return message(4, '手高于肩部')
    if (
      visible(s) &&
      (wrist.x - s.x) * (sh.x - s.x) < 0 &&
      // A wrist near the centre line can simply be reaching for an object.
      Math.abs(wrist.x - s.x) * r > sw * 0.15 &&
      wrist.y < s.y + height * 0.89
    ) {
      folded++
      return message(5, '前臂横过身前')
    }
    if (Math.abs(wrist.x - sh.x) * r > sw * 0.65 && Math.abs(wrist.y - sh.y) < height * 0.25)
      return message(10, '手臂向外伸展')
    if (hasHip && length(wrist, p[23 + i], r) < height * 0.34) return message(3, '手落在腰胯附近')
    if (visible(elbow) && bend(sh, elbow, wrist, r) < 117) return message(7, '手臂屈肘，手在身前')
    return message(0, '手臂向下放松')
  }
  const left = arm(leftIndex, '画面左侧'),
    right = arm(leftIndex === 0 ? 1 : 0, '画面右侧')
  // A missing hip is common in waist-up photos. Keep room for visible arms
  // instead of cropping every such portrait at the upper chest.
  const needsRoom = [left, right].some((arm) => arm !== null && ![1, 4, 12, 13].includes(arm))
  const frame = hasFoot ? 1 : hasKnee ? 2 : hasHip || needsRoom ? 0 : 3
  if (folded === 2) features.push('双臂在身前交叠')
  if (hasKnee && hasHip && hasFoot) {
    const sides = [0, 1].map((i) => {
      const thigh = p[23 + i],
        knee = p[25 + i],
        ankle = p[27 + i]
      return {
        bent: bend(thigh, knee, ankle, r) < 128,
        level: Math.abs(knee.y - thigh.y) < height * 0.43,
        lower: ankle.y > knee.y,
      }
    })
    const seated = sides.every((side) => side.level && side.bent && side.lower)
    const wide = length(p[27], p[28], r) > sw * 1.2
    const crossed = (p[23].x - p[24].x) * (p[27].x - p[28].x) < 0
    if (seated) {
      legs = 5
      features.push('双膝接近髋部高度，双腿弯曲，接近坐姿')
    } else if (sides[0].bent !== sides[1].bent && (sides.some((side) => side.level) || !wide)) {
      legs = 4
      features.push('一侧腿部弯曲')
    } else if (crossed) {
      legs = 1
      features.push('双腿交叠')
    } else if (wide) {
      legs = 3
      features.push('双脚分开站立')
    } else if (sides.every((side) => !side.bent)) {
      legs = 0
      features.push('双腿大致直立')
    } else {
      features.push('双膝弯曲')
    }
  }
  if (legs === null) notes.push('下肢信息不完整，未推断完整站姿或坐姿')
  return { head, torso, left, right, legs, frame, features, notes }
}
function colorName(r: number, g: number, b: number) {
  const mx = Math.max(r, g, b),
    mn = Math.min(r, g, b),
    d = mx - mn,
    l = (mx + mn) / 2
  if (l < 29) return '墨黑'
  if (l > 235) return '亮白'
  if (d < 17) return l > 180 ? '浅灰' : l > 80 ? '中灰' : '炭灰'
  const h =
    ((((mx === r ? (g - b) / d : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60) % 360) + 360) % 360
  if (h < 16 || h >= 345) return l < 104 ? '暗红' : l > 185 ? '浅粉' : '朱红'
  if (h < 46) return l > 175 ? '米杏' : l < 116 ? '棕褐' : '暖橙'
  if (h < 72) return l > 175 ? '奶黄' : '金黄'
  if (h < 159) return l < 85 ? '墨绿' : l > 153 ? '浅绿' : '草绿'
  if (h < 193) return '青碧'
  if (h < 255) return l < 95 ? '深蓝' : l > 165 ? '浅蓝' : '海蓝'
  return h < 302 ? '青紫' : '玫紫'
}
export function scenePalette(c: HTMLCanvasElement): Palette {
  const w = c.width,
    h = c.height,
    px = c.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, w, h).data
  const cells = new Map<number, number[]>()
  let a = 0,
    b = 0,
    na = 0,
    nb = 0,
    l2 = 0
  const step = Math.max(1, Math.floor(Math.sqrt((w * h) / 20000)))
  for (let y = 0; y < h; y += step)
    for (let x = 0; x < w; x += step) {
      const i = (y * w + x) * 4
      if (px[i + 3] < 96) continue
      const r = px[i],
        g = px[i + 1],
        bl = px[i + 2]
      const lum = r * 0.2126 + g * 0.7152 + bl * 0.0722
      if (x < w / 2) {
        a += lum
        na++
      } else {
        b += lum
        nb++
      }
      l2 += lum * lum
      const code = (r >> 5) * 64 + (g >> 5) * 8 + (bl >> 5)
      const v = cells.get(code) ?? [0, 0, 0, 0]
      v[0]++
      v[1] += r
      v[2] += g
      v[3] += bl
      cells.set(code, v)
    }
  const n = Math.max(1, na + nb),
    diff = a / Math.max(na, 1) - b / Math.max(nb, 1),
    std = Math.sqrt(l2 / n - ((a + b) / n) ** 2)
  const colors: Color[] = []
  for (const [n, r, g, b] of [...cells.values()].sort((u, v) => v[0] - u[0])) {
    const name = colorName(r / n, g / n, b / n)
    if (colors.some((v) => v.name === name)) continue
    colors.push({
      hex:
        '#' +
        [r, g, b]
          .map((v) =>
            Math.round(v / n)
              .toString(16)
              .padStart(2, '0'),
          )
          .join(''),
      name,
    })
    if (colors.length >= 5) break
  }
  return {
    colors,
    contrast: std > 65 ? '明暗对比鲜明' : std < 32 ? '明暗过渡柔和' : '明暗层次适中',
    light: Math.abs(diff) < 18 ? '左右亮度接近' : (diff > 0 ? '画面左侧' : '画面右侧') + '较亮',
    vertical: w / h < 0.94 ? '竖向构图' : w / h > 1.06 ? '横向构图' : '方形构图',
  }
}
