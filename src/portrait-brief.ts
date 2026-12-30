import { strToU8, zipSync } from 'fflate'
import { option, subjectFor, type Recipe } from './engine.ts'
import { buildPhrase } from './drawing.ts'
import { stylePhrase } from './styling.ts'
import { portraitPart } from './portrait.ts'
import { direction } from './direction.ts'
import { pickEdit, portraitCamera, shotNumber } from './portrait-search.mjs'
import { gestureLimbs } from './rig-import.ts'
import { edges, renderSkeleton, type PoseDocument } from './skeleton.ts'
import { unsafeText } from './plan-options.ts'
import { saveData } from './assets.ts'

type Photo = {
  asset_id: string
  sha256?: string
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

// A comparison can span several sentences at the end of the motion block.
// The separately labelled occlusions still describe the selected frame.
const comparison =
  /^(与|和|较|相比|对比|相较|比|对照|同组|跟|不同于|本张与|本帧与|这一张与|变化).{0,22}(?:同组|前一|后一|上[张帧幅一]|下[张帧幅一]|另一张|邻帧|首张|首帧|相比|对照|比较)|^(上一[张幅帧]|前一[张幅帧]|同组[的源底另第])/
export function singleFrame(description: string) {
  const [motion, hidden] = description.replaceAll('\r', '').split(/\n\s*遮挡与画面边界\s*\n/)
  function clean(text: string) {
    const kept = []
    for (const part of text.split(/(?<=[。！？])|\n+/)) {
      const s = part.trim()
      if (!s) continue
      if (comparison.test(s)) {
        if (kept.length) break
        continue
      }
      kept.push(s)
    }
    return kept.join('')
  }
  return [clean(motion), clean(hidden ?? '')].filter(Boolean).join('\n')
}
function sentence(s?: string) {
  const value = s?.trim()
  return !value ? '' : /[。！？.]$/.test(value) ? value : value + '。'
}

// The photographed contact is more important than a generic styling
// default. Never invent a new support for a pose or rewrite the source TXT.
const hairStyle =
  /[长短卷直湿披束盘编寸]发|[发盘]髻|马尾|丸子头|刘海|辫|发型|发尾齐|头发(?:高束|盘|扎|挽|束)/
const barefoot = /赤足|赤脚|裸足|光脚|光着脚|赤着脚/
const bareContact = new RegExp('(?:' + barefoot.source + ')(前掌|脚|站|走|踩|坐|跑|跪|踏|蹲|迈)?', 'g')
const garmentAnchors = [
  /裙摆|裙边|裙身|裙面|裙褶|裙角|裙料|裙侧|长裙|短裙|裙子|裙下|裙腰/,
  /裤腰|裤袋|裤脚|裤线|裤管|长裤|短裤|裤腿/,
  /袖口|衣袖|长袖|短袖|宽袖/,
  /领带|领结/,
  /衣领|领口|翻领/,
  /口袋|衣袋/,
  /腰带|束带/,
  /手套/,
  /墨镜|眼镜/,
  /帽檐|帽子|礼帽/,
  /肩带|泳装系带|吊带/,
  /腕表|手表|手链|表链/,
  /冰鞋|冰刀/,
  /高跟鞋|细跟/,
  barefoot,
]
const sceneAnchors = [
  /水面|池水|池壁|水下|泳池|岸边/,
  /冰面|冰场/,
  /椅背|椅面|凳面|座椅|长椅|长凳/,
  /沙发|卡座/,
  /床沿|床边|床面/,
  /榻榻米|席边|席面/,
  /软垫|靠垫|小垫|坐垫|垫子|垫面|贴垫/,
  /石沿|石面/,
  /台阶|楼梯|阶梯/,
  /扶手|栏杆|护栏/,
  /窗台|窗帘|窗沿/,
  /桌面|桌沿|桌角|桌边|桌子/,
  /平台|台面|台沿|吧台/,
  /车门|车座/,
  /瓷瓶|托盘|器皿/,
  /灯罩|亮灯/,
]
// These may be part of either the outfit or the set. Keep visible
// obstructions too, without assuming the subject is holding them.
const propAnchors = [
  /手提包|手袋|提包|背带包|手包(?!住|裹|覆|着)|拿包/,
  /话筒杆|话筒|麦克风/,
  /枫叶|红叶|叶片|叶柄/,
  /手机/,
  /圆柄|短柄/,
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

// "手和话筒都在画外" is not a prompt to supply a microphone. Check
// independent clauses so a cropped hand cannot cancel a visible support.
function visibleCues(text: string) {
  return text
    .split(/[，。！？；,;\n]/)
    .filter(
      (s) =>
        !/画外|出画|出框|画(?:面|框)外|取景之外|没入画面|不在(?:画|镜|取景)|(?:未|不|没有)(?:入画|入镜|拍到|拍下)|是否|没法|无法|不能|没有|并未|不再|未见|看不[出清到见]|不确定/.test(
          s,
        ),
    )
    .join('。')
}

export function photoDependencies(raw: string, text: string, outfit: boolean, scene: boolean) {
  if (!outfit && !scene) return []
  const movement = visibleCues(pairedMotion(singleFrame(raw), scene))
  const draft = visibleCues(text)
  const matches = [...(outfit ? garmentAnchors : []), ...(scene ? sceneAnchors : []), ...propAnchors]
  const refs = new Set<string>()
  for (const re of matches) {
    for (const [cue] of movement.matchAll(new RegExp(re, 'g'))) {
      if (!draft.includes(cue)) continue
      refs.add(cue)
      break
    }
  }
  return [...refs]
}

// Neutralise an explicit barefoot qualifier only when the replacement
// actually specifies footwear. Keep the contact point and crop intact.
function withFootwear(action: string, dress: string) {
  if (!/鞋|靴|布履|高跟|细跟/.test(dress) || barefoot.test(dress) || dress.includes('不穿鞋'))
    return action
  return action.replace(bareContact, (_, part) => (part === '前掌' ? '前脚掌' : part || '脚'))
}

// Keep the saved TXT verbatim. Only add observations to the drawing draft
// when the source digest matches the reviewed photograph.
export function referenceStyling(photo: Photo) {
  if (!photo.sha256 || 'FC' + photo.sha256.slice(0, 16).toUpperCase() !== photo.asset_id) return
  const notes = pickEdit(photo.asset_id)
  return notes?.hair ? notes : undefined
}

export function photoPrompt(
  recipe: Recipe,
  photo: Photo,
  raw: string,
  outfit = false,
  scene = false,
  myHair = false,
) {
  const notes = referenceStyling(photo)
  const number = notes && shotNumber(photo.asset_id)
  let action = pairedMotion(singleFrame(raw), scene)
  if (number === 836) action = action.replace('脚跟相抵', '两脚在画面中靠近')
  if (number === 854) action = action.replace('以指节抵住下巴', '指节靠近下巴')
  if (number === 29)
    action = action
      .replace('，没法确认手里是否仍握着道具', '')
      .replace('双手及话筒没入画面下方', '双手在画面下方出画')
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
  const sourceHair = myHair ? '' : (notes?.hair ?? '')
  const priorHair = sourceHair || hairStyle.test(action) || (!outfit && hairStyle.test(photo.clothing))
  const who = [
    subjectFor(r, 'zh'),
    rear || id.featureOverride ? '' : option(r, 'face').zh,
    id.features,
    sourceHair,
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
  const setting = number === 29 ? photo.scene.replace('、黑柄银头话筒', '') : photo.scene
  const environment =
    scene && selected ? selected.setting : [setting, notes?.light].filter(Boolean).join('。')
  const format = photo.width === photo.height ? '方形' : photo.width > photo.height ? '横幅' : '竖幅'
  const lens = [format + '单人写真', photo.view, photo.framing].filter(Boolean).join('，')
  return [
    sentence(who),
    sentence(dress),
    sentence(outfit ? withFootwear(action, dress) : action),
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
  return savePoseZip(photo.asset_id, preparePhotoGuide(photo, control, text, wrist))
}

export async function savePoseZip(
  id: string,
  { map: control, prompt, credit }: { map: PoseDocument; prompt: string; credit: string },
) {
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
  saveData(new Blob([zipSync(files, { level: 1 })]), 'application/zip', 'FrameCue-' + id + '-pose.zip')
}
