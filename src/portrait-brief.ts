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

// A new photo composition is independent of the old camera, expression,
// animation, and free-text draft. Reuse only the chosen character and layers.
export function photoPrompt(recipe: Recipe, photo: Photo, raw: string, outfit = false, scene = false) {
  const action = singleFrame(raw)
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
  const who = [
    subjectFor(r, 'zh'),
    rear || id.featureOverride ? '' : option(r, 'face').zh,
    id.features,
    id.withoutColor(option(r, 'hair').zh),
    id.hair,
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
export function photoControl(input: unknown): PoseDocument | undefined {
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
  if (
    !edges.some(
      ([a, b]) =>
        body[3 * a + 2] &&
        body[3 * b + 2] &&
        (body[3 * a] !== body[3 * b] || body[3 * a + 1] !== body[3 * b + 1]),
    )
  )
    return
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

export function checkedBrief(text: string) {
  const value = text.trim()
  if (!value) throw Error('请先填写绘图提示词。')
  if (unsafeText(value)) throw Error('文本中可能有密钥或控制字符。请先检查内容。')
  return value
}

export async function savePhotoGuide(photo: Photo, control: PoseDocument, text: string) {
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
    'openpose.png 是已经画好的黑底控制图。请选兼容的 OpenPose 控制模型，关闭再次检测骨架的预处理器。保持画幅比例。',
    'openpose.json 与控制图共用坐标系。原片、抠图、透明骨架和原尺寸关键点可从写真详情单独下载。',
    '提示词可以编辑。使用个人补充内容或分享前请检查授权。',
  ]
    .filter(Boolean)
    .join('\n')
  if (unsafeText(credit)) throw Error('来源资料可能包含密钥，请检查后再导出。')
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
