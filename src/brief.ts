import { drapeNotes } from './fabric-guide.ts'
import { sensitiveText } from './plan-options.ts'
import type { Language, Prompt, Recipe } from './engine.ts'

// The text editor, compare view and local VLM all use the same stable keys.
// Never parse translated prose to recover a user's selection.
export const sectionIds = ['person', 'wardrobe', 'pose', 'scene', 'camera'] as const
export type SectionId = (typeof sectionIds)[number]
export type Paragraphs = Partial<Record<SectionId, string>>
export type Script = {
  lang: Language
  edits: Paragraphs
  source: Paragraphs
  pins: SectionId[]
}
export function readScript(v: unknown): Script {
  const fail = () => {
    throw Error('段落编辑数据无效。')
  }
  if (!v || typeof v !== 'object') return fail()
  const { lang, edits, source, pins } = v as Script
  if (
    !['zh', 'en', 'sd'].includes(lang) ||
    !edits ||
    !source ||
    !Array.isArray(pins) ||
    pins.some((k) => !sectionIds.includes(k))
  )
    return fail()
  const out: Script = { lang, source: {}, edits: {}, pins: [...new Set(pins)] }
  for (const k of sectionIds)
    for (const key of ['edits', 'source'] as const) {
      const s = (key === 'edits' ? edits : source)[k]
      if (s === undefined) continue
      if (typeof s !== 'string' || s.length > 3000 || sensitiveText(s)) return fail()
      out[key][k] = s
    }
  return out
}
export function readParagraphs(blocks: Prompt['blocks']): Paragraphs {
  return Object.fromEntries(sectionIds.map((k, i) => [k, blocks[i]?.text ?? '']))
}
export function applyParagraphs(blocks: Prompt['blocks'], r: Recipe, lang: Language) {
  if (r.script?.lang !== lang) return
  const script = r.script
  sectionIds.forEach((k, i) => {
    // Replace only the sections whose structured inputs still match. Changing
    // a shoe must not discard an edited face; changing a pose may affect crops.
    const text = script.edits[k]
    if (text != null && script.source[k] === blocks[i].text) blocks[i].text = text
  })
}
const pairs = (zh: string, en: string) => [zh, en] as const
const skins = [
  pairs(
    '保留细小的肤色变化，眉尾和鬓边有纤细绒毛，面颊向下颌的明暗过渡自然。',
    'Preserve subtle shifts in skin tone, fine hairs along the temples and gradual shading across the cheek and jaw.',
  ),
  pairs(
    '光线沿发束形成零散亮边，发丝交叠处保留层次，侧颈留有柔和的投影。',
    'Subtle highlights trace overlapping locks of hair, with a soft cast shadow at the side of the neck.',
  ),
  pairs(
    '脸颊用薄层透明色叠染，发丝边缘透出细碎的纸白。',
    'Thin washes shape the cheeks, with flecks of unpainted paper between fine locks of hair.',
  ),
]
const stock = [
  pairs(
    '手机主摄等效约 26 毫米，人物靠近光轴，边缘轻微透视，远景仍能辨认。保留暗部少量噪点，不用人像模式的涂抹虚化。',
    'Use the phone’s main camera, approximately 26 mm equivalent. Keep the subject near the optical axis and the surroundings legible, with a little shadow grain and no artificial portrait blur.',
  ),
  pairs(
    '采用传统相机视角，亮部缓慢过渡，深色区域略抬起。保留细小、不规则的胶片颗粒，浅景深只柔化远景。',
    'Use a normal lens, a gentle highlight roll-off and slightly lifted blacks. Fine irregular grain crosses the frame, with only the distant planes falling out of focus.',
  ),
  pairs(
    '采用约 40 毫米视角，以前景和远处亮点拉开纵深。中间调保持自然，最亮处保留层次，避免背景细节抢过人物。',
    'A roughly 40 mm field of view separates the near plane from distant highlights. Keep natural midtones and texture in the brightest areas, with the background subordinate to the figure.',
  ),
  pairs(
    '适度拉开拍摄距离，以中长焦压缩背景，焦平面覆盖衣物主体。校准面料本色，保留缝线、收边和反光之间的差异。',
    'Step back with a moderate telephoto perspective. Hold the garment within the focus plane and render its true color, stitching, edges and sheen distinctly.',
  ),
  pairs(
    '以疏密不同的湿画法区分远近，轮廓线在受光处自然中断。背景留出少量纸白，纸纹贯穿整张画面。',
    'Vary wet washes across planes. Break contour lines on the lit side and leave small areas of white paper in the background, with continuous paper grain.',
  ),
  pairs(
    '以银灰中间调衔接深黑和亮白，接触处的小片暗影仍能辨认。用纹理、轮廓和灰阶区分衣物和背景。',
    'Connect deep black and clean white through silver midtones, retaining small contact shadows. Separate the garment and background by texture, line and grayscale value.',
  ),
]
const light = [
  pairs(
    '在背光一侧保留环境反光，发丝与衣物的亮边朝向同一光源，暗部仍有材质层次。',
    'Reflected light gently fills the shadow side. Highlights on the hair and cloth share one direction, retaining texture in shade.',
  ),
  pairs(
    '靠近窗户的一侧最亮，光线越过人物后逐渐减弱，远处的反差和清晰度随距离降低。',
    'The window side is brightest. Illumination falls away across the subject, with lower contrast and less fine detail in the distance.',
  ),
  pairs(
    '暖光只落在朝向灯源的局部，阴影延续环境冷色。远处灯点亮而不泛白，暗部保留微弱层次。',
    'Warm highlights are localized on surfaces facing the lamp. Cool ambient shadows and small, unclipped pools of light retain detail in the distance.',
  ),
  pairs(
    '高光边缘清楚，衣褶内侧保留短而集中的投影，明亮区域仍能辨认织物的颗粒。',
    'Use crisp highlights and compact shadows inside the folds. Keep weave texture in the brighter areas.',
  ),
  pairs(
    '柔光从大面积天空散射下来，物体交接处的阴影最深，边缘缓慢化开，背景亮度略低于主体。',
    'Broad skylight creates soft-edged shadows that deepen at points of contact, with the background just dimmer than the subject.',
  ),
  pairs(
    '受光边缘泛暖，阴影留有周围景物的反射色。背景的斑驳亮点随距离逐渐变软。',
    'Warm edges catch the light, and the shadows take on reflected surroundings. Dappled points of light soften in the distance.',
  ),
]
const motion = [
  pairs(
    '承重一侧髋部略高，另一侧放松，肩线形成很小的反向倾角。',
    'The supporting hip sits a little higher and the opposite side relaxes, with a small counter-tilt of the shoulders.',
  ),
  pairs(
    '骨盆重心位于支撑腿上方，前脚的脚尖轻触地面，接触处有小片阴影。',
    'Keep the pelvis over the supporting leg, the front toes barely grazing the ground with a small contact shadow.',
  ),
  pairs(
    '重心正从后脚移向前脚，两侧髋部随步幅错开，衣摆略迟于身体移动。',
    'Weight transfers from the trailing foot to the leading foot, the hips alternating with the stride. The hem trails the movement slightly.',
  ),
  pairs(
    '上身重心落在两脚之间，膝盖与脚尖方向协调，布料在弯曲处自然堆叠。',
    'Keep the center of mass between the feet and each knee aligned with its toes. Fabric bunches at the bends.',
  ),
  pairs(
    '躯干保持平衡，重心落在着地脚掌上，抬起的一侧与地面之间留出可见空隙。',
    'The torso balances above the planted foot. A visible gap separates the raised foot from the ground.',
  ),
  pairs(
    '坐骨落在座面上，髋部的面料受到挤压，靠近座面的衣褶更密。',
    'The pelvis bears weight on the seat, compressing the fabric into close folds near the contact surface.',
  ),
  pairs(
    '坐骨压住座面边缘，侧腰随腿部方向自然转动，靠近支点的一侧衣料收紧。',
    'The pelvis rests on the seat edge. The waist turns subtly with the legs and fabric draws taut beside the support.',
  ),
  pairs(
    '上方腿部压在支撑腿上，交叠处有细小的接触阴影，肩颈放松。',
    'The upper leg rests on the supporting leg with a small contact shadow where they cross. Shoulders and neck remain relaxed.',
  ),
  pairs(
    '重心随蹬地动作前移，发梢和衣摆沿运动反方向滞后，面部轮廓清晰。',
    'Momentum carries the body forward. Hair tips and the hem trail behind the movement while facial contours stay clear.',
  ),
  pairs(
    '重心落在两腿之间，髋部保持平衡，脚底与地面接触处有清晰而短的阴影。',
    'The weight stays between both legs, hips balanced, with tight contact shadows under the feet.',
  ),
]
const focus = [
  pairs(
    '人物和近处物件的遮挡关系清楚，画面边缘避开手腕和指尖。',
    'Keep overlaps with foreground objects legible and keep wrists and fingertips clear of the crop.',
  ),
  pairs(
    '头顶与脚下都留有余量，四肢与周围环境比例协调。',
    'Leave air above the head and a strip of ground below the feet, maintaining scale relative to the surroundings.',
  ),
  pairs(
    '取景下缘绕开膝关节，上下留白与身体朝向协调。',
    'Keep the lower edge clear of the knee joints and balance the margins with the direction of the body.',
  ),
  pairs(
    '主要轮廓与背景有轻微的明度差，近处细节清楚，远处只留柔和的形状。',
    'Separate the main contour from the background with a slight tonal difference. Resolve near detail clearly and simplify distant shapes.',
  ),
  pairs(
    '画面下缘落在大腿中段，手势周围留出可见空隙。',
    'Frame to mid-thigh with breathing room around visible gestures.',
  ),
]
export function addDetail(blocks: Prompt['blocks'], r: Recipe, lang: Language, hidden: boolean) {
  if (!r.rich || lang === 'sd') return
  const en = lang === 'en',
    ix = en ? 1 : 0,
    p = r.parts,
    silhouette = r.accents?.light === 'XL047'
  const glue = (i: number, value: string) => {
    if (!value || blocks[i].text.includes(value)) return
    blocks[i].text += (en ? ' ' : '') + value
  }
  if (!silhouette) {
    glue(0, skins[hidden ? 1 : p.style === 4 ? 2 : 0][ix])
    if (!r.closet) glue(1, drapeNotes(r, en).text)
  }
  if (
    !r.custom.pose &&
    !r.rig &&
    (p.frame === 1 || p.frame === 2) &&
    !(p.frame === 2 && [1, 2, 3, 4, 8, 9].includes(p.legs))
  )
    glue(2, motion[p.legs][ix])
  else if (!r.rig && p.frame !== 3 && ![p.left, p.right].every((x) => x === 8)) {
    if (r.propName || p.prop)
      glue(
        2,
        pairs(
          '手指与握持面自然接触，手腕延续前臂方向，物件在掌心和指缝之间形成局部遮挡。',
          'Fingers meet the grip with the wrist following the forearm. Part of the object is occluded by the palm and fingers.',
        )[ix],
      )
    else
      glue(
        2,
        pairs(
          '可见关节平滑过渡，肘弯与肩线带动周围的衣褶，身体和支撑面间保留接触阴影。',
          'Keep natural joint transitions. Folds follow the shoulders and bent elbows, with contact shadows where the body meets a support.',
        )[ix],
      )
  }
  if (
    !r.styling?.light &&
    r.environment?.source == null &&
    r.environment?.time == null &&
    !r.accents?.light &&
    !(r.custom.scene && r.custom.scene.ambient === p.light)
  )
    glue(3, light[p.light][ix])
  if (p.frame !== 3)
    glue(
      3,
      pairs(
        '前景保留少量环境线索，主体轮廓与后景线条错开，远处细节逐渐简化。',
        'Keep a little environmental context in front, offset background lines from the silhouette and simplify detail with distance.',
      )[ix],
    )
  if (!r.custom.pose?.fixedShot) glue(4, focus[p.frame][ix])
  if (
    !r.styling?.camera &&
    !r.styling?.style &&
    r.environment?.lens == null &&
    r.environment?.lensFocus == null &&
    r.environment?.palette == null
  )
    glue(4, stock[p.style][ix])
}

// Store the editable source alongside custom output. A formatted Midjourney
// line or a natural-language paragraph cannot reliably be split after the fact.
export type Workshop = {
  id: string
  fields: Paragraphs
  rich: boolean
  template: string
  negative: string
  note: string
  pins: SectionId[]
}
export function readWorkshop(value: unknown): Workshop {
  const invalid = () => {
    throw Error('工坊草稿格式无效')
  }
  if (!value || typeof value !== 'object') return invalid()
  const { id, fields, pins, rich, template, note, negative } = value as Workshop
  if (typeof id !== 'string' || !/^[a-z0-9]{1,16}$/.test(id) || typeof rich !== 'boolean')
    return invalid()
  const checked = readScript({ source: {}, edits: fields, pins, lang: 'zh' })
  for (const [s, n] of [
    [template, 600],
    [note, 600],
    [negative, 3000],
  ] as const)
    if (typeof s !== 'string' || s.length > n || sensitiveText(s)) return invalid()
  return { id, fields: checked.edits, pins: checked.pins, rich, template, note, negative }
}

// Restrict a one-section request to the matching text. Unstructured manual
// edits take priority over the automatic description.
const focusHints: Record<SectionId, string> = {
  person: '补充面部受光或发丝层次的可见变化，用一个短句。保留现有年龄和身份。',
  wardrobe: '写出一处衣料的结构细节和它受力或受光后的变化。只用一个完整短句，避开已提过的纹理和剪裁。',
  pose: '补一句可见的肢体支撑、朝向或重心细节，保持原来的左右和手部动作。',
  scene: '补充已出现的物件与人物的远近、空间关系或光影，只写一个新细节。',
  camera: '按现有取景补充光线落点、景深或明暗过渡，只写一个新细节。',
}
export function detailInput(
  original: string,
  focus: string | undefined,
  source?: Pick<Prompt, 'positive' | 'blocks'>,
) {
  const keys = sectionIds.filter((k) => !focus || focus === 'all' || k === focus)
  const single = keys.length === 1 ? keys[0] : undefined
  const text = single && source?.positive === original && readParagraphs(source.blocks)[single]
  return {
    keys,
    base: text && original.includes(text) ? text : original,
    style: single
      ? focusHints[single]
      : '只输出尚未写出的具体细节，每个键只补一句。原文会原样保留，请不要摘抄原文。',
  }
}

// Detail requests are additive. Never replace hand-crafted text with an echo
// or a fragment clipped at the model's JSON string bound.
export function extendPrompt(original: string, fields: Paragraphs, lang: Language) {
  const zh = lang === 'zh',
    sd = lang === 'sd'
  const flatten = (s: string) => s.toLowerCase().replace(/[\p{P}\s]/gu, '')
  let seen = flatten(original)
  const additions: string[] = []
  for (const key of sectionIds) {
    let line = fields[key]?.trim() || ''
    if (line.length >= (zh ? 65 : sd ? 175 : 265)) line = line.replace(/[^。！？，.!?,]*$/u, '')
    const parts = line.split(zh ? /[，。；、\n]/u : sd ? /[,;\n]/u : /[.!?]\s+|\n/u)
    const kept = []
    for (const phrase of parts) {
      const id = flatten(phrase)
      if (zh && id.length <= 10 && /(?:部分|方面|细节|区域|描述|部位)$/.test(id)) continue
      if (id.length < (zh ? 4 : 3) || seen.includes(id) || sensitiveText(phrase)) continue
      seen += id
      kept.push(phrase.trim().replace(/[.。]+$/u, ''))
    }
    if (kept.length)
      additions.push(kept.join(zh ? '，' : sd ? ', ' : '. ') + (zh ? '。' : sd ? '' : '.'))
  }
  return additions.length ? [original, ...additions].filter(Boolean).join(sd ? ', ' : '\n\n') : original
}
