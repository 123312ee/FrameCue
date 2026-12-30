import { strToU8, zipSync } from 'fflate'
import { option, subjectFor, type Recipe } from './engine.ts'
import { buildPhrase } from './drawing.ts'
import { stylePhrase } from './styling.ts'
import { portraitPart } from './portrait.ts'
import { direction } from './direction.ts'
import { portraitCamera } from './portrait-search.mjs'
import { gestureLimbs } from './rig-import.ts'
import { edges, renderSkeleton, type PoseDocument } from './skeleton.ts'
import { unsafeText } from './plan-options.ts'
import { saveData } from './assets.ts'

type Photo = {
  asset_id: string
  width: number
  height: number
  view: string
  framing: string
  clothing: string
  scene: string
  source: {
    page: string
    author: string
    license: string
    license_url: string
    attribution?: string
    notice?: string
    changes?: string
  }
}
type Pose = { canvas_width: unknown; canvas_height: unknown; people: Record<string, unknown>[] }

// Captions often end with editorial frame comparisons. They describe a
// second pose and can produce a diptych if sent to an image model.
export function singleFrame(description: string) {
  const [motion, hidden] = description.replaceAll('\r', '').split(/\n\s*遮挡与画面边界\s*\n/)
  const clean = (text: string) =>
    text
      .split(/(?<=[。！？])|\n+/)
      .map((s) => s.trim())
      .filter(
        (s) =>
          s &&
          !/^(与|和|较|相比|对比|相较|比|对照|同组|跟|不同于|本张与|本帧与|这一张与|变化).{0,22}(?:同组|前一|后一|上[张帧幅一]|下[张帧幅一]|另一张|邻帧|首张|首帧|相比|对照|比较)|^(上一[张幅帧]|前一[张幅帧]|同组[的源底另第])/.test(
            s,
          ),
      )
      .join('')
  return [clean(motion), hidden ? clean(hidden) : ''].filter(Boolean).join('\n')
}
function sentence(s?: string) {
  const value = s?.trim()
  return !value ? '' : /[。！？.]$/.test(value) ? value : value + '。'
}

// The photographed contact is more important than a generic styling
// default. Never invent a new support for a pose or rewrite the source TXT.
const hairStyle =
  /[长短卷直湿披束盘编寸]发|[发盘]髻|马尾|丸子头|刘海|辫|发型|发尾齐|头发(?:高束|盘|扎|挽|束)/
const garmentAnchors = [
  /裙摆|裙边|裙身|裙面|裙褶|裙角|裙料|裙侧|长裙|短裙|裙子|裙下|裙腰/,
  /裤腰|裤袋|裤脚|裤线|裤管|长裤|短裤|裤腿/,
  /袖口|衣袖|长袖|短袖/,
  /领带|领结/,
  /衣领|领口|翻领/,
  /口袋|衣袋/,
  /腰带|束带/,
  /手套/,
  /墨镜|眼镜/,
  /帽檐|帽子|礼帽/,
  /手提包|手袋|提包|背带包/,
  /冰鞋|冰刀/,
  /高跟鞋|细跟/,
]
const sceneAnchors = [
  /水面|池水|池壁|水下|泳池|岸边/,
  /冰面|冰场/,
  /椅背|椅面|凳面|座椅|长椅|长凳/,
  /沙发/,
  /床沿|床边|床面/,
  /台阶|楼梯|阶梯/,
  /扶手|栏杆|护栏/,
  /窗台|窗帘|窗沿/,
  /桌面|桌沿|桌角|桌边|桌子/,
  /平台|台面|台沿|吧台/,
  /车门|车座/,
  /话筒|麦克风/,
]

function pairedMotion(action: string, scene: boolean) {
  // A red carpet or poolside qualifier can follow the old photograph
  // into a studio shot. Keep the support itself and all contact points.
  return scene
    ? action
        .replace(/(?:泳池边|池畔|池边)平台/g, '平台')
        .replace(/(?:红毯|(?:深色|浅色)?地毯)/g, '地面')
        .replace(/舞台(?:前沿|边缘)/g, '平台边缘')
    : action
}

export function photoDependencies(raw: string, text: string, outfit: boolean, scene: boolean) {
  if (!outfit && !scene) return []
  const movement = pairedMotion(singleFrame(raw), scene)
  const matches = [...(outfit ? garmentAnchors : []), ...(scene ? sceneAnchors : [])]
  const refs = matches.flatMap((re) => {
    const match = movement.match(re)?.[0]
    return match && text.includes(match) ? [match] : []
  })
  return [...new Set(refs)]
}

// A new photo composition is independent of the old camera, expression,
// animation, and free-text draft. Reuse only the chosen character and layers.
export function photoPrompt(recipe: Recipe, photo: Photo, raw: string, outfit = false, scene = false) {
  const action = pairedMotion(singleFrame(raw), scene)
  if (!action) throw Error('没有可用的单帧动作说明。')
  const { angle, distance } = portraitCamera(photo)
  const rear =
    angle === '背面' ||
    /背对镜头.{0,8}(未回头|脸部不可见)|脸部(?:完全)?(被挡|不可见|在画外)/.test(action)
  const frame = distance === '全身' ? 1 : distance === '七分身' ? 2 : distance === '半身' ? 0 : 3
  const r = {
    ...recipe,
    parts: { ...recipe.parts, frame },
    custom: { ...recipe.custom, pose: undefined },
    edit: undefined,
    script: undefined,
  }
  const id = portraitPart(r, 'zh', !rear, !rear && !/闭眼|闭目|双眼闭/.test(action))
  const build = stylePhrase(r, 'build', 'zh', frame, rear)
  const priorHair = hairStyle.test(action) || (!outfit && hairStyle.test(photo.clothing))
  const who = [
    subjectFor(r, 'zh'),
    rear || id.featureOverride ? '' : option(r, 'face').zh,
    id.features,
    priorHair ? '' : id.withoutColor(option(r, 'hair').zh),
    priorHair ? '' : id.hair,
    build || (id.bodyOverride ? '' : buildPhrase(r.parts.build, frame, rear, 'zh')),
    build ? '' : id.proportion,
  ]
    .filter(Boolean)
    .map((v) => v.replace(/[，。]+$/, ''))
    .join('，')
  const selected = outfit || scene ? direction(r, 'zh', false).look : undefined
  const dress = outfit && selected ? selected.wardrobe : photo.clothing
  const environment = scene && selected ? selected.setting : photo.scene
  const format = photo.width === photo.height ? '方形' : photo.width > photo.height ? '横幅' : '竖幅'
  const lens = [format + '单人写真', photo.view, photo.framing].filter(Boolean).join('，')
  return [
    sentence(who),
    sentence(dress),
    sentence(action),
    sentence(environment),
    scene || outfit
      ? '保留动作需要的支撑物和接触位置。衣物和背景按本次搭配，布料褶皱跟随关节弯曲。'
      : '',
    sentence(lens) +
      '按人物自身区分左右，保留画面边界和遮挡。皮肤纹理自然，手指分明，光影和接触阴影一致。只出一张照片，画面无文字或界面。',
  ]
    .filter(Boolean)
    .join('\n\n')
}

// Draw a separate, portable control at the source aspect. Do not project
// through the 3D editor, restore hidden joints or embed facial landmarks.
function photoJoints(input: unknown): PoseDocument | undefined {
  gestureLimbs(input)
  const pose = input as Pose
  const w = Number(pose.canvas_width),
    h = Number(pose.canvas_height)
  const scale = Math.min(1, 1024 / Math.max(w, h))
  const width = Math.round(w * scale),
    height = Math.round(h * scale)
  if (Math.min(width, height) < 2) return
  const points = (key: string, n: number) => {
    const input = pose.people[0][key]
    if (!Array.isArray(input) || input.length !== n * 3) return []
    const out: number[] = []
    for (let i = 0; i < input.length; i += 3) {
      const [x, y, c] = input.slice(i, i + 3)
      if (
        ![x, y, c].every(Number.isFinite) ||
        x < 0 ||
        x > w - 1 ||
        y < 0 ||
        y > h - 1 ||
        c < 0.55 ||
        c > 1
      )
        out.push(0, 0, 0)
      else out.push((x * (width - 1)) / (w - 1), (y * (height - 1)) / (h - 1), c)
    }
    return out
  }
  const body = points('pose_keypoints_2d', 18)
  return {
    version: 1.3,
    canvas_width: width,
    canvas_height: height,
    people: [
      {
        pose_keypoints_2d: body,
        face_keypoints_2d: [],
        hand_left_keypoints_2d: points('hand_left_keypoints_2d', 21),
        hand_right_keypoints_2d: points('hand_right_keypoints_2d', 21),
      },
    ],
  }
}

function hasControlEdge(map: PoseDocument) {
  const body = map.people[0].pose_keypoints_2d
  return edges.some(
    ([a, b]) =>
      body[3 * a + 2] &&
      body[3 * b + 2] &&
      (body[3 * a] !== body[3 * b] || body[3 * a + 1] !== body[3 * b + 1]),
  )
}
export function photoControl(input: unknown) {
  const map = photoJoints(input)
  return map && hasControlEdge(map) ? map : undefined
}

export type WristMode = 'source' | 'hand' | 'body'
// Some photos have two measured wrist locations. Keep the source intact.
// Only the disposable OpenPose export may opt into one detector's location.
export function controlWrists(map: PoseDocument, mode: WristMode = 'source') {
  const p = map.people[0]
  const pose = p.pose_keypoints_2d.slice()
  const drift: string[] = []
  let hands = 0,
    paired = 0
  for (const [name, wrist, hand] of [
    ['右', 4, p.hand_right_keypoints_2d],
    ['左', 7, p.hand_left_keypoints_2d],
  ] as const) {
    if (!hand?.length || !hand.some((c, i) => i % 3 === 2 && c > 0)) continue
    hands++
    const i = wrist * 3
    if (!pose[i + 2] || !hand[2]) continue
    paired++
    const gap =
      Math.hypot(hand[0] - pose[i], hand[1] - pose[i + 1]) /
      Math.min(map.canvas_width, map.canvas_height)
    if (gap > 0.04) drift.push(name + '腕相差约 ' + (100 * gap).toFixed(1) + '%')
    if (mode === 'hand') pose.splice(i, 3, ...hand.slice(0, 3))
  }
  const adjusted =
    mode === 'source'
      ? map
      : {
          ...map,
          people: [
            {
              ...p,
              pose_keypoints_2d: pose,
              ...(mode === 'body' ? { hand_left_keypoints_2d: [], hand_right_keypoints_2d: [] } : {}),
            },
          ],
        }
  return { map: adjusted, hands, paired, drift }
}

// A 2D guide only needs a drawable segment. A limb imported into the 3D
// editor requires a complete three-joint chain, checked separately.
export function photoGuideStatus(pose: unknown) {
  const map = photoJoints(pose)
  if (!map) return 'none'
  const warning = !!controlWrists(map).drift.length
  // An isolated wrist can disagree with the hand detector even when there
  // is no reliable pair of body joints to draw (e.g. a very tight crop).
  if (!hasControlEdge(map)) return warning ? 'isolated' : 'none'
  return warning ? 'wrist' : 'pose'
}

export function checkedBrief(text: string) {
  const value = text.trim()
  if (!value) throw Error('请先填写绘图提示词。')
  if (unsafeText(value)) throw Error('文本中可能有密钥或控制字符。请先检查内容。')
  return value
}

export function preparePhotoGuide(
  photo: Photo,
  control: PoseDocument,
  text: string,
  wrist: WristMode = 'source',
) {
  const prompt = checkedBrief(text)
  const { author, page, license, license_url, attribution, notice, changes } = photo.source
  const credit = [
    photo.asset_id,
    author,
    attribution !== author ? attribution : '',
    page,
    license,
    license_url,
    changes,
    notice,
    '衍生处理保留原片的平面姿态和画幅比例，按标注的许可条款使用。仅输出可见的身体和手部关节。未检出点在 OpenPose 兼容副本中为零置信度。',
    wrist === 'body'
      ? '此副本只保留身体骨架，未导出手指。'
      : wrist === 'hand'
        ? '此副本使用同侧手部检测器已测得的腕点替换身体腕点，不填补缺失关节。'
        : '此副本保留身体和手部检测器各自测得的腕点。',
    'openpose.png 是已经画好的黑底控制图。请选兼容的 OpenPose 控制模型，关闭再次检测骨架的预处理器。保持画幅比例。',
    'openpose.json 与控制图共用坐标系。原片、抠图、透明骨架和原尺寸关键点可从写真详情单独下载。',
    '提示词可以编辑。使用个人补充内容或分享前请检查授权。',
  ]
    .filter(Boolean)
    .join('\n')
  if (unsafeText(credit)) throw Error('来源资料可能包含密钥，请检查后再导出。')
  return { map: control, prompt, credit }
}

export async function savePhotoGuide(
  photo: Photo,
  control: PoseDocument,
  text: string,
  wrist: WristMode = 'source',
) {
  const { prompt, credit } = preparePhotoGuide(photo, control, text, wrist)
  const blob = await new Promise<Blob | null>((resolve) =>
    renderSkeleton(control).toBlob(resolve, 'image/png'),
  )
  if (!blob) throw Error('当前浏览器无法绘制骨架。')
  const files = {
    'prompt-zh.txt': strToU8(prompt + '\n'),
    'openpose.json': strToU8(JSON.stringify(control, null, 2)),
    'openpose.png': new Uint8Array(await blob.arrayBuffer()),
    'ATTRIBUTION.txt': strToU8(credit + '\n'),
  }
  saveData(
    new Blob([zipSync(files, { level: 1 })]),
    'application/zip',
    'FrameCue-' + photo.asset_id + '-pose.zip',
  )
}
