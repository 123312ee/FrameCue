import { matchesRig, rigPresets, eveningPoses } from './rig-presets.ts'
import { stillInFrame, studyInShot } from './pose3d-still-view.ts'
import {
  type Recipe,
  type Language,
  subjectFor,
  prompt,
  option,
  matchingPose,
  problems,
  reviewNotes,
} from './engine.ts'
import { poses, ratios, fields } from './catalog.ts'
import { activeAccents, visible } from './accents.ts'
import { effectiveFrame, eyesOutOfView } from './drawing.ts'
import { drapeWarning } from './pose3d-clothes.ts'
import { drapeNotes } from './fabric-guide.ts'
import { fabricRule } from './wardrobe.ts'
import { planIntact, currentPlan, hasContact, planNotes } from './plan-card.ts'
import { orbitFrame, orbitPrompt, type Orbit } from './orbit-shot.ts'

export function poseName(r: Recipe) {
  const plan = planIntact(r)
  if (plan && hasContact(r, plan)) return (r.rig?.mirror ? '镜像 · ' : '') + plan.name
  if (r.rig) {
    const card = r.custom.pose
    const base =
      card &&
      (rigPresets.find((p) => p.pose.code === card.code) ??
        eveningPoses.find((p) => p.pose.code === card.code))
    return base && matchesRig(r, base) ? base.name : card ? '已调整 · ' + card.name : '自由动作'
  }
  return r.custom.pose?.name ?? poses[matchingPose(r)]?.name ?? '自定义动作'
}
export function studioFrame(r: Recipe) {
  const frame = effectiveFrame(r)
  return frame === r.parts.frame ? r : { ...r, parts: { ...r.parts, frame } }
}
export function shotChecks(r: Recipe, orbit?: Orbit) {
  const tips = [
    ...problems(r).map((f) => f.body),
    ...reviewNotes(r, stillInFrame(r, orbit), orbit?.frame),
  ]
  const plan = currentPlan(r)
  if (plan) tips.push(...planNotes(r, plan, orbit?.guide.rig))
  const study = studyInShot(orbit ? r : studioFrame(r), orbit)
  if (study?.studyHidden)
    tips.push('「' + study.study?.name + '」' + study.studyHidden + '，自动动作描述已略过。')
  else if (study?.study?.id === 'EQ10')
    tips.push('3D 只示意衣架和裙子，另一只手与衣柜门的接触请按文字核对。')
  if ([1, 2, 4].includes(orbit?.frame ?? effectiveFrame(r))) {
    const note = drapeWarning(r, orbit?.guide.rig)
    if (note) tips.push(note)
  }
  if (fabricRule(r.parts).active) tips.push('3D 构图按原款剪裁展示。面料与内衬位置请核对提示词。')
  if (!orbit && r.custom.pose?.view !== 'back' && eyesOutOfView(r) && r.parts.frame !== 3)
    tips.push('当前视角看不到双眼，已省去正脸参考和眼神描述。可在 3D 中转动镜头查看。')
  if (orbit) {
    if (!orbit.head) tips.push('当前视角裁掉了头部。请确认这是需要的局部构图。')
    if (orbit.guide.rig.id?.startsWith('U') && !orbit.settings.view.upper)
      tips.push('这张动作卡只有上半身，下半身是预览补出的姿势。')
    if (r.custom.pose?.fixedAngle || r.custom.pose?.mirror)
      tips.push('此视角偏离原卡的固定拍法，镜面和接触位置需要复核。')
  }
  return [...new Set(tips)]
}
/** The text field is honored literally when manually edited. Other languages
 * retain their own parameter-based versions, just like the prompt inspector. */
export function direction(r: Recipe, lang: Language = 'zh', references = true, orbit?: Orbit) {
  const source = orbit ? orbitFrame(r, orbit) : studioFrame(r)
  const still = stillInFrame(r, orbit)
  const p = orbit ? orbitPrompt(source, r, orbit, lang, still) : prompt(source, lang, still),
    en = lang === 'en',
    tags = lang === 'sd'
  const edited = r.edit?.lang === lang
  const silhouette = source.accents?.light === 'XL047'
  if (silhouette && !edited) {
    const outline = tags
      ? 'dark silhouette, face in shadow, rim light only'
      : en
        ? 'Keep the silhouette dark, with an unlit face. Treat clothing as shape, not surface detail.'
        : '剪影内部保持深暗，脸部不补光，服装以外轮廓为主。'
    const subject = subjectFor(source, lang)
    const person = p.blocks.find((b) => b.name === '人物')
    if (person) person.text = subject + (tags ? ', ' : en ? '. ' : '。') + outline
    if (tags)
      p.positive = p.blocks
        .map((b) => b.text)
        .filter(Boolean)
        .join(', ')
  }
  const ratio = orbit?.ratio || ratios[r.ratio]
  const material = drapeNotes(source, en)
  const plain = (name: string) => p.blocks.find((x) => x.name === name)?.text ?? ''
  const details = activeAccents(source, source.parts.frame, still)
  const motion = plain('动作')
  const item = studyInShot(orbit ? r : source, orbit)
  const rear =
    (orbit ? !orbit.face : source.custom.pose?.view === 'back' || eyesOutOfView(source)) || silhouette
  const changed = fabricRule(source.parts).active
  const weave = changed
    ? en
      ? ' A FABRIC swatch, when present, indicates texture only. Use the new fabric and lining specified here.'
      : '如有 FABRIC 小样，只参考织物纹理，按文字指定的新面料和内衬制作。'
    : ''
  const hair = rear ? '' : en ? 'Use HAIR for the hairstyle, ' : 'HAIR 只参考发型，'
  const controls =
    references && !edited && !tags
      ? en
        ? `Create one finished image. The reference sheet is a selection of separate parts. ${rear ? 'Keep the selected camera direction, without turning the face toward the lens.' : 'Use FACE for facial features only.'} ${hair}OUTFIT for the cut and colours and POSE for position and contact only. Follow the text for fabric and framing.${weave} If supplied, the skeleton and depth map are alignment guides. Omit panels, labels, mannequins and reference graphics from the result.`
        : `只生成一张完整成片。选款板上的各图分工不同。${rear ? '保留原有观察方向，不要让人物转头看镜头。' : 'FACE 只参考脸型和五官。'}${hair}OUTFIT 参考剪裁和颜色，POSE 只参考肢体位置与支点。面料与取景以文字为准。${weave}如附骨架或深度图，只用来约束空间位置。画面中不要出现拼贴、标签、人台或控制图。`
      : ''
  const rich =
    edited || tags
      ? p.positive
      : p.blocks
          .map((b) =>
            b.name === '服饰' &&
            !silhouette &&
            !source.rich &&
            !source.closet &&
            !source.script?.edits.wardrobe
              ? [b.text, material.text].join(en ? ' ' : '')
              : b.text,
          )
          .filter(Boolean)
          .join('\n\n')
  const ambient = source.custom.scene?.ambient === source.parts.light
  const light =
    visible(source, 'light')?.name || (ambient ? plain('环境') : fields.light[source.parts.light].name)
  const positive = [controls, rich].filter(Boolean).join('\n\n')
  return {
    ratio,
    lang,
    positive,
    negative: p.negative,
    edited,
    controls,
    material,
    motion,
    details,
    ...(item?.study && !item.studyHidden ? { poseProp: item.study.name } : {}),
    blocks: p.blocks,
    look: {
      subject: subjectFor(r, lang),
      frame: orbit?.crop ?? fields.frame[source.parts.frame].name,
      angle: orbit?.lens ?? fields.angle[source.parts.angle].name,
      pose: poseName(r),
      outfit: option(source, 'outfit').name,
      face: rear ? undefined : option(source, 'face').name,
      hair: orbit && !orbit.head ? undefined : option(source, 'hair').name,
      character: plain('人物'),
      action: motion,
      wardrobe: plain('服饰'),
      fabric: material.text,
      setting: plain('环境'),
      camera: plain('镜头'),
      scene: option(source, 'scene').name,
      light,
    },
  }
}

/** Put clothes and contact cues early in CLIP's first window. Keep edits verbatim. */
export function localTags(p: ReturnType<typeof direction>) {
  if (p.lang !== 'sd' || p.edited) return p.positive
  const tags = (name: string) =>
    (p.blocks.find((b) => b.name === name)?.text ?? '').split(/,\s*/).filter(Boolean)
  const [subject, ...traits] = tags('人物')
  const cloth = tags('服饰').map((tag, i) =>
    i < 3 && !/[():]/.test(tag) ? '(' + tag + ':' + (i === 0 ? 1.25 : 1.13) + ')' : tag,
  )
  const lens = tags('镜头').filter((t) => !/aspect ratio|^solo$|^clean composition$/.test(t))
  const place = tags('环境'),
    pose = tags('动作')
  // Body contacts may use "thumb", "palm" or a prop without ever saying
  // "hand". Keep the main verb and both sides before the facial details.
  const contacts = pose.filter((t) =>
    /\b(hands?|palms?|fingers?|thumb|wrist|holding|pocket|hat|books?|page|curtains?|strap|heels? inside|rail|laces?|towel|cuffs?|microphone|sleeve|skirt|hair|turning|looking back)\b/i.test(
      t,
    ),
  )
  const cues = [...new Set([pose[0], ...contacts, pose[1]])].filter(Boolean).slice(0, 4)
  const view = lens.filter((t) =>
    /\b(rear|behind|side view|profile|full body|to just below|shoulders to|feet to)\b/i.test(t),
  )
  const camera = [...new Set([lens[0], ...view])].filter(Boolean)
  return [
    subject,
    ...cloth.slice(0, 3),
    ...cues,
    ...camera,
    ...cloth.slice(3),
    ...place.slice(0, 2),
    ...pose.filter((t) => !cues.includes(t)),
    ...traits,
    ...place.slice(2),
    ...lens.filter((t) => !camera.includes(t)),
    ...tags('补充'),
  ]
    .filter(Boolean)
    .join(', ')
}
