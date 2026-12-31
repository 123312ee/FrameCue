// The transient camera includes the projected mesh. Only lens data goes into a saved view. Data in
// projection is exactly the export projection, not a fit of the preview PNG.
import {
  type Recipe,
  type Prompt,
  type Language,
  subjectFor,
  option,
  prompt,
  mirrorCue,
} from './engine.ts'
import { type Camera, projectMesh } from './pose3d-render.ts'
import { type Rig, type V, dot, mix, projectBody } from './pose3d-rig.ts'
import type { Mesh } from './pose3d-mesh.ts'
import { poseDocument } from './skeleton.ts'
import { planLens, planMotionCrop } from './plan-card.ts'
import { orbitMotion } from './orbit-motion.ts'
import { hiddenPalms } from './contact-visibility.ts'
import { framedStudy } from './pose3d-still-view.ts'
import { fields, ratios } from './catalog.ts'
import { frameSize } from './saved-view.ts'
import { keywords } from './tags.ts'
import { buildPhrase } from './drawing.ts'
import { stylePhrase } from './styling.ts'
import { portraitPart } from './portrait.ts'
import { notesFor, cameraStyle } from './setting.ts'
import { photoMotion } from './rig-presets.ts'
import { matchesTurnLens } from './template-turn.ts'

export type ViewSettings = {
  view: Camera
  follow: boolean
  size?: { w: number; h: number }
  depth: boolean
  bones: boolean
  move: boolean
}
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)

export function captureOrbit(
  r: Recipe,
  mesh: Mesh,
  rig: Rig,
  settings: ViewSettings,
  w: number,
  h: number,
) {
  const { view, follow } = settings
  const projection = projectMesh(mesh, rig, view, w, h)
  const { project, basis } = projection
  const half = !!rig.id?.startsWith('U') && view.upper
  const points = projectBody(rig, w, h, project, half, basis[2])
  if (!points.some((x) => x.v)) return
  const doc = poseDocument(points, w, h)
  const inside = (point: V) => {
    const [x, y] = project(point)
    return x >= 0 && x < w && y >= 0 && y < h
  }
  const head = inside(rig.head)
  const face = !!(points[14].v || points[15].v)
  const feet = points[10].v && points[13].v
  // COCO has no thigh midpoint. Test the projected femur itself so that
  // the medium and mid-thigh crops survive a trip through the 3D camera.
  const hips = points[8].v || points[11].v
  const thigh = !half && hips && rig.legs.some((l) => inside(mix(l.hip, l.knee, 0.5)))
  const frame = feet ? 1 : points[9].v || points[12].v ? 2 : thigh ? 4 : hips ? 0 : 3
  const k = dot(rig.body[2], basis[2])
  const side = dot(rig.body[0], basis[2])
  const rear = k < -0.25
  const facing = k > 0.9 ? 'front' : k > 0.39 ? 'diag' : rear && k < -0.75 ? 'back' : 'side'
  const idx = facing === 'front' ? 0 : facing === 'diag' ? 1 : facing === 'side' ? (rear ? 3 : 2) : 4
  const label = ['正面', '斜前方', '侧面', '斜后方', '背面'][idx]
  const labelEn = [
    'front view',
    'three-quarter front view',
    'side view',
    'three-quarter rear view',
    'rear view',
  ][idx]
  const looking = dot(rig.face[2], basis[0])
  const lift = Math.round(view.pitch)
  const pitch =
    lift >= 85
      ? '正上方'
      : lift >= 30
        ? '高位俯拍'
        : lift >= 12
          ? '微俯拍'
          : lift <= -6
            ? '低机位仰拍'
            : '近平视'
  const pitchEn =
    lift >= 85
      ? 'overhead'
      : lift >= 30
        ? 'high angle looking down'
        : lift >= 12
          ? 'slightly elevated view'
          : lift <= -6
            ? 'low angle looking up'
            : 'near eye level'
  const lens = label + ' · ' + pitch
  const n = gcd(w, h)
  // A borrowed 9:16 canvas is rounded to 1013 × 1800. Keep the
  // familiar model preset while retaining the original projection.
  const standard = ratios.find((label) => {
    const [x, y] = label.split(':').map(Number)
    const grid = frameSize(x, y)
    return grid.w === w && grid.h === h
  })
  const ratio = follow ? ratios[r.ratio] : (standard ?? w / n + ':' + h / n)
  let x0 = w,
    y0 = h,
    x1 = 0,
    y1 = 0
  for (let i = 0; i < mesh.bodyEnd * 3; i += 3) {
    const x = projection.screen[i],
      y = projection.screen[i + 1]
    x0 = Math.min(x0, x)
    x1 = Math.max(x1, x)
    y0 = Math.min(y0, y)
    y1 = Math.max(y1, y)
  }
  const cut = { left: x0 < 0, top: y0 < 0, right: x1 > w, bottom: y1 > h }
  const complete = !(cut.left || cut.top || cut.right || cut.bottom)
  const crop = !head
    ? '局部构图'
    : complete
      ? '完整轮廓'
      : frame === 1
        ? '全身局部裁切'
        : fields.frame[frame].name
  const cropEn = !head
    ? 'detail crop'
    : complete
      ? 'entire silhouette'
      : frame === 1
        ? 'tightly cropped full figure'
        : frame === 2
          ? 'crop near the knees'
          : frame === 4
            ? 'mid-thigh shot'
            : frame === 0
              ? 'waist-up framing'
              : 'close framing'
  const center = (Math.max(0, x0) + Math.min(w, x1)) / (2 * w)
  const occupied = [
    Math.round((100 * (Math.min(w, x1) - Math.max(0, x0))) / w + 1e-5),
    Math.round((100 * (Math.min(h, y1) - Math.max(0, y0))) / h + 1e-5),
  ]
  return {
    settings: structuredClone(settings),
    guide: { mesh, rig, projection, w, h, doc },
    points,
    frame,
    ratio,
    face,
    head,
    rear,
    facing,
    side,
    looking,
    cut,
    complete,
    center,
    occupied,
    lens,
    crop,
    cropEn,
    pitch,
    pitchEn,
    label,
    labelEn,
    lift,
  }
}
export type Orbit = NonNullable<ReturnType<typeof captureOrbit>>

/** For clothing and light only. Never re-rig the body using the new crop or
 * these temporary front/back flags. Keep artist-authored notes and edits. */
export function orbitFrame(r: Recipe, o: Orbit): Recipe {
  const pose = r.custom.pose
  const parts = {
    ...r.parts,
    frame: o.frame,
    angle: o.lift >= 70 ? 3 : o.lift >= 12 ? 1 : o.lift <= -6 ? 2 : 0,
  }
  if (!pose && !o.rear) return { ...r, parts: { ...parts, torso: parts.torso === 5 ? 0 : parts.torso } }
  return {
    ...r,
    parts,
    custom: {
      ...r.custom,
      pose: {
        ...(pose || { code: 'ORBIT', name: '当前动作', zh: '固定动作' }),
        view: o.rear ? 'back' : pose?.view === 'closed' ? 'closed' : 'front',
        fixedShot: false,
      },
    },
  }
}
// The direction belongs to the subject, independent of which side of the
// image the shoulder lands on. Avoid naming shoulders outside a tight crop.
export function nearShoulder(o: Orbit, lang: Language) {
  if (
    o.facing === 'front' ||
    o.facing === 'back' ||
    Math.abs(o.side) < 0.25 ||
    !o.points[2].v ||
    !o.points[5].v
  )
    return ''
  if (lang === 'zh') return o.side > 0 ? '人物左肩靠近镜头' : '人物右肩靠近镜头'
  return o.side > 0
    ? 'her left shoulder closer to the camera'
    : 'her right shoulder closer to the camera'
}
function orbitCamera(r: Recipe, o: Orbit, lang: Language) {
  const lens = planLens(r, o)
  const zh = lang === 'zh'
  const style = fields.style[r.parts.style]
  const lenses = notesFor(r, lang, 'lens', 'lensFocus', 'palette')
  const near = lens ? '' : nearShoulder(o, lang)
  const mirror = mirrorCue(r, lang)
  if (lang === 'sd')
    return [
      cameraStyle(r, keywords.style[r.parts.style], lang),
      lenses,
      lens?.lensTags ?? o.labelEn,
      near,
      mirror,
      lens ? '' : o.pitchEn,
      lens ? '' : o.cropEn,
      o.ratio + ' aspect ratio',
      !o.face ? 'face not visible' : '',
    ]
      .filter(Boolean)
      .join(', ')
  const gaze = !o.face
    ? zh
      ? '不展示正脸或双眼'
      : 'keep the face out of view'
    : Math.abs(o.looking) > 0.27
      ? zh
        ? o.looking > 0
          ? '面部朝画面右侧'
          : '面部朝画面左侧'
        : o.looking > 0
          ? 'face angled toward frame right'
          : 'face angled toward frame left'
      : ''
  const placement =
    o.center < 0.43
      ? zh
        ? '偏左'
        : 'left of center'
      : o.center > 0.57
        ? zh
          ? '偏右'
          : 'right of center'
        : zh
          ? '居中'
          : 'centered'
  const pitch = zh ? o.pitch : o.pitchEn
  const tilt =
    Math.abs(o.lift) < 2 || o.lift >= 85
      ? pitch
      : pitch +
        (zh
          ? o.lift > 0
            ? '，镜头向下约'
            : '，镜头向上约'
          : o.lift > 0
            ? ', angled down about '
            : ', angled up about ') +
        Math.abs(o.lift) +
        '°'
  const border = Object.values(o.cut).flatMap((flag, i) =>
    flag ? [(zh ? ['左', '上', '右', '下'] : ['left', 'top', 'right', 'bottom'])[i]] : [],
  )
  const crop = border.length
    ? zh
      ? '允许画面从' + border.join('、') + '侧裁切'
      : 'preserve the crop at the ' + border.join(' and ') + ' edges'
    : ''
  const cover = zh
    ? '保留自然遮挡，不强行露出被身体或道具挡住的手脚'
    : 'preserve natural occlusion, without exposing limbs hidden by the body or props'
  const layout = zh
    ? '主体' +
      placement +
      '，可见轮廓约占画面宽度的 ' +
      o.occupied[0] +
      '%、高度的 ' +
      o.occupied[1] +
      '%'
    : 'subject ' +
      placement +
      ', visible silhouette spanning about ' +
      o.occupied[0] +
      '% of image width and ' +
      o.occupied[1] +
      '% of height'
  const frame = zh
    ? o.ratio + ' 画幅，单幅成片，无文字、界面或分栏'
    : o.ratio + ' aspect ratio, a single image without text, UI or panels'
  return (
    [
      cameraStyle(r, zh ? style.zh : style.en, lang),
      lenses,
      lens ? (zh ? lens.zh : lens.en) : zh ? o.label : o.labelEn,
      near,
      mirror,
      o.head ? gaze : '',
      lens
        ? Math.abs(o.lift) > 3
          ? (zh
              ? o.lift > 0
                ? '镜头向下约'
                : '镜头向上约'
              : o.lift > 0
                ? 'angled down about '
                : 'angled up about ') +
            Math.abs(o.lift) +
            '°'
          : ''
        : tilt,
      lens ? '' : zh ? o.crop : o.cropEn,
      crop,
      layout,
      cover,
      frame,
    ]
      .filter(Boolean)
      .join(zh ? '，' : ', ') + (zh ? '。' : '.')
  )
}

export function orbitPrompt(src: Recipe, r: Recipe, o: Orbit, lang: Language, still: boolean): Prompt {
  const p = prompt(src, lang, still)
  if (r.edit?.lang === lang) return p
  const zh = lang === 'zh',
    sd = lang === 'sd'
  const term = (k: 'face' | 'hair' | 'mood') => {
    const item = option(r, k)
    if (sd) {
      const custom = k !== 'mood' && r.custom[k]
      if (!custom) return keywords[k][r.parts[k]]
      if (custom.keywords) return custom.keywords
    }
    return zh ? item.zh : item.en || item.zh
  }
  const closed = r.custom.pose?.view === 'closed' && !r.custom.pose.headEdited
  const expression = closed
    ? zh
      ? '双眼轻闭'
      : 'eyes closed'
    : stylePhrase(r, 'mood', lang) || term('mood')
  const identity = portraitPart(src, lang, o.face, !closed)
  const customBody = stylePhrase(r, 'build', lang, o.frame, o.rear)
  const character =
    [
      subjectFor(r, lang),
      o.face && !closed && !identity.featureOverride ? term('face') : '',
      identity.features,
      o.head ? identity.withoutColor(term('hair')) : '',
      o.head ? identity.hair : '',
      o.face ? expression : '',
      customBody ||
        (identity.bodyOverride ? '' : buildPhrase(r.parts.build, o.frame, o.rear, lang, o.head)),
      customBody ? '' : identity.proportion,
    ]
      .filter(Boolean)
      .join(zh ? '，' : ', ') + (sd ? '' : zh ? '。' : '.')
  const original = matchesTurnLens(r, o) && photoMotion(r, lang)
  const motion = original
    ? original.text + (sd ? '' : zh ? '。' : '.')
    : orbitMotion(
        r,
        framedStudy(o.guide.rig, o.guide),
        o.points,
        lang,
        o.guide.projection.basis[2],
        o.head,
        planLens(r, o) ?? planMotionCrop(r, o),
        hiddenPalms(o.guide),
      )
  const camera = orbitCamera(r, o, lang)
  const blocks = p.blocks.map((b) => ({
    ...b,
    text:
      b.name === '人物'
        ? o.face &&
          o.head &&
          o.frame === r.parts.frame &&
          r.script?.lang === lang &&
          r.script.edits.person === b.text
          ? b.text
          : character
        : b.name === '动作'
          ? motion
          : b.name === '镜头'
            ? camera
            : b.text,
  }))
  const negative = o.complete
    ? p.negative
    : p.negative.replace('脚部出画、裁断鞋底、', '').replace('cropped feet, cut off shoes, ', '')
  return {
    ...p,
    blocks,
    negative,
    positive: blocks
      .map((b) => b.text)
      .filter(Boolean)
      .join(sd ? ', ' : zh ? '' : ' '),
  }
}
