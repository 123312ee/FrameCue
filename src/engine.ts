import { stylePhrase, releaseStyle, readStyling, type Styling } from './styling.ts'
import { readAtmosphere, notesFor, cameraStyle, checkSetting, type Atmosphere } from './setting.ts'
import { applyCloset, readCloset, reconcileCloset, closetText, type Closet } from './closet.ts'
import {
  addDetail,
  applyParagraphs,
  readScript,
  readWorkshop,
  type Workshop,
  type Script,
} from './brief.ts'
import { readPortrait, portraitPart, type Portrait } from './portrait.ts'
import { readRigEdits, reconcileRig, fingerDials, setDials, type RigEdits } from './rig-edits.ts'
import { eveningPoses, photoMotion } from './rig-presets.ts'
import { studyProp } from './study-props.ts'
import { refitPlan } from './plan-card.ts'
import { editedMotion } from './rig-motion.ts'
import { readSavedView, type SavedView } from './saved-view.ts'
import { stillInFrame } from './pose3d-still-view.ts'
import { lineMotionId, frameAllowed } from './shisei.ts'
import { readAccents, sameAccents, accentText, accentKinds, selected, type Accents } from './accents.ts'
import {
  actionParts,
  fields,
  partNames,
  poses,
  presets,
  propArms,
  ratios,
  type Part,
  type Parts,
} from './catalog.ts'

import {
  imageText,
  pixels,
  serializeTask,
  unsafeText,
  type ImageModel,
  type Client,
} from './plan-options.ts'
import { contactVerb, keywords, poseTags, cameraTags } from './tags.ts'
import { placeLightTag } from './places.ts'
import { outfitText, cropRank, isDetail } from './wardrobe.ts'
import { studioJoints, effectiveFrame, buildPhrase, eyesOutOfView } from './drawing.ts'
import { warning, need, type Context } from './support.ts'
import manifest from '../art/studio.json' with { type: 'json' }
import cropTable from '../art/motion-crops.json' with { type: 'json' }
export const extensionKeys = ['face', 'hair', 'outfit', 'pose', 'scene'] as const
export type Extend = (typeof extensionKeys)[number]
const cropKeys = [
  'waistZh',
  'waistEn',
  'waistKeywords',
  'thighZh',
  'thighEn',
  'thighKeywords',
  'kneeZh',
  'kneeEn',
  'kneeKeywords',
  'gazeKeywords',
] as const
type MotionCrops = Partial<Record<(typeof cropKeys)[number], string>>
type CardContext = Context & MotionCrops
export type Custom = CardContext & {
  code: string
  name: string
  zh: string
  en?: string
  swatch?: string
  shape?: 'dress' | 'pants' | 'short' | 'coat'
  neck?: 'stand' | 'crew' | 'wrap' | 'halter' | 'wide'
  sleeve?: 'bare' | 'short' | 'long'
  lower?: string
  cutZh?: string
  cutEn?: string
  upperCutZh?: string
  upperCutEn?: string
  upperZh?: string
  upperEn?: string
  backZh?: string
  backEn?: string
  bodyZh?: string
  bodyEn?: string
  // Optional, independently editable fragments of an action card.
  bodyKeywords?: string
  gazeZh?: string
  gazeEn?: string
  poseMood?: number
  closeZh?: string
  closeEn?: string
  closeKeywords?: string
  mirror?: 'reflection' | 'edge' | 'outside'
  view?: 'front' | 'closed' | 'back' | 'turned' | 'occluded'
  shot?: number
  angle?: number
  shotZh?: string
  shotEn?: string
  fixedAngle?: boolean
  fixedShot?: boolean
  // Manual head edits keep the original body and supporting objects.
  headEdited?: boolean
  ambient?: number
  placeZh?: string
  placeEn?: string
  keywords?: string
  manualOnly?: boolean
}
export type Recipe = {
  parts: Parts
  styling?: Styling
  environment?: Atmosphere
  closet?: Closet
  rich?: boolean
  portrait?: Portrait
  script?: Script
  rig?: RigEdits
  ratio: number
  subject: string
  note: string
  custom: Partial<Record<Extend, Custom>>
  propName?: string
  accents?: Accents
  /** Optional source number from the lookbook. Never a generator parameter. */
  basedOn?: number
  builtInBook?: true
  edit?: { lang: Language; positive: string; negative: string; workshop?: Workshop }
}
export type Lock = Part | 'ratio'
export type Language = 'zh' | 'en' | 'sd'
export type TrialSettings = { pass: 'quick' | 'fine'; seed: number; pose: boolean; adapt: boolean }
export type PlanSettings = { client: Client; model: ImageModel; size: string; include: boolean }
export type Saved = {
  private?: true
  /** A pointer to our catalogue, never a picture, external URL or seed. */
  reference?: { code: string; pickedAt: number }
  title: string
  recipe: Recipe
  shot?: TrialSettings
  orbit?: SavedView
  language?: Language
  plan?: PlanSettings
  locks?: Lock[]
}
export const languageNames: Record<Language, string> = { zh: '中文', en: '英文', sd: 'SD 标签' }
/** Only store the hand edit visible in the selected language. Other tabs
 * regenerate from the same recipe and do not inherit a hidden manual edit. */
export function snapshot(
  recipe: Recipe,
  language: Language,
  title = titleFor(recipe),
  locks?: Iterable<Lock>,
): Saved {
  const copy = structuredClone(recipe)
  if (copy.edit && copy.edit.lang !== language) delete copy.edit
  return {
    title: title.trim().slice(0, 50),
    recipe: copy,
    language,
    ...(locks ? { locks: [...locks] } : {}),
  }
}
export function savedLanguage(saved: Saved, fallback: Language = 'zh'): Language {
  return saved.language ?? saved.recipe.edit?.lang ?? fallback
}

export type Fix = { title: string; body: string; changes: Partial<Parts> }
export const keys = Object.keys(fields) as Part[]
const is = (a: unknown): a is Record<string, unknown> =>
  typeof a === 'object' && a !== null && !Array.isArray(a)
const bounded = (n: unknown, max: number): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < max
export const clean = (v: unknown, n = 100) => (typeof v === 'string' ? v.trim().slice(0, n) : '')
export const defaultSubject = '一位 22 岁的亚洲成年女性'
export const defaultEn = 'one 22-year-old adult Asian woman'
export function subjectFor(r: Recipe, lang: Language) {
  const raw = r.subject.trim()
  if (!raw) return lang === 'zh' ? defaultSubject : defaultEn
  const known = raw.match(/^一位\s*(2[0-5])\s*岁的亚洲成年女性$/)
  return lang !== 'zh' && known ? 'one ' + known[1] + '-year-old adult Asian woman' : raw
}
export function fromPreset(i: number): Recipe {
  const p = presets[i]
  return {
    parts: {
      face: i,
      hosiery: 0,
      shoes: 0,
      fabric: 0,
      cover: 0,
      panel: 0,
      hair: i,
      build: 0,
      mood: p.mood,
      outfit: i,
      scene: i,
      light: i,
      style: 0,
      frame: p.frame,
      angle: 0,
      ...poses[p.pose].parts,
    },
    ratio: 0,
    subject: '',
    note: '',
    custom: {},
  }
}
/** Only copy supported primitives. An imported recipe may never add CSS, HTML or a URL. */
export function readCustom(obj: unknown): Custom {
  if (
    !is(obj) ||
    typeof obj.code !== 'string' ||
    !/^[A-Za-z0-9_-]{1,42}$/.test(obj.code) ||
    !clean(obj.name) ||
    !clean(obj.zh)
  )
    throw Error('图卡信息不完整')
  const c: Custom = { code: obj.code, name: clean(obj.name, 36), zh: clean(obj.zh, 600) }
  // Full rig descriptions include both feet after the hands. Preserve the last
  // joint when restoring a saved pose, without expanding unrelated card fields.
  const descriptionLimit = obj.code.startsWith('FC2-') || obj.code === 'RIG-EDIT' ? 2048 : 900
  if (clean(obj.en)) c.en = clean(obj.en, descriptionLimit)
  if (clean(obj.supportZh)) c.supportZh = clean(obj.supportZh, 90)
  for (const key of ['requires', 'provides'] as const) {
    const tags = obj[key]
    if (Array.isArray(tags))
      c[key] = [
        ...new Set(
          tags
            .slice(0, 32)
            .filter((v): v is string => typeof v === 'string' && /^[a-z][a-z0-9_-]{0,30}$/.test(v)),
        ),
      ]
  }
  if (typeof obj.swatch === 'string' && /^#[0-9a-f]{6}$/i.test(obj.swatch)) c.swatch = obj.swatch
  if (obj.shape === 'dress' || obj.shape === 'pants' || obj.shape === 'short' || obj.shape === 'coat')
    c.shape = obj.shape
  if (
    obj.neck === 'stand' ||
    obj.neck === 'crew' ||
    obj.neck === 'wrap' ||
    obj.neck === 'halter' ||
    obj.neck === 'wide'
  )
    c.neck = obj.neck
  if (obj.sleeve === 'long' || obj.sleeve === 'short' || obj.sleeve === 'bare') c.sleeve = obj.sleeve
  if (typeof obj.lower === 'string' && /^#[0-9a-f]{6}$/i.test(obj.lower)) c.lower = obj.lower
  for (const k of [
    'cutZh',
    'cutEn',
    'upperCutZh',
    'upperCutEn',
    'upperZh',
    'upperEn',
    'backZh',
    'backEn',
    'bodyZh',
    'bodyEn',
    'shotZh',
    'shotEn',
    'placeZh',
    'placeEn',
    'keywords',
    'bodyKeywords',
    'gazeZh',
    'gazeEn',
    'closeZh',
    'closeEn',
    'closeKeywords',
    ...cropKeys,
  ] as const)
    if (clean(obj[k])) {
      const limit = k === 'bodyEn' ? descriptionLimit : k.endsWith('En') ? 900 : 600
      c[k] = clean(obj[k], limit)
    }
  if (bounded(obj.shot, fields.frame.length)) c.shot = obj.shot
  if (bounded(obj.poseMood, fields.mood.length)) c.poseMood = obj.poseMood
  if (obj.mirror === 'reflection' || obj.mirror === 'edge' || obj.mirror === 'outside')
    c.mirror = obj.mirror
  if (bounded(obj.angle, fields.angle.length)) c.angle = obj.angle
  if (bounded(obj.ambient, fields.light.length)) c.ambient = obj.ambient
  if (
    obj.view === 'front' ||
    obj.view === 'closed' ||
    obj.view === 'back' ||
    obj.view === 'turned' ||
    obj.view === 'occluded'
  )
    c.view = obj.view
  for (const k of ['fixedAngle', 'fixedShot', 'headEdited', 'manualOnly'] as const)
    if (obj[k] === true) c[k] = true
  return c
}
export function readRecipe(obj: unknown): Recipe {
  if (!is(obj) || !is(obj.parts) || !bounded(obj.ratio, ratios.length)) throw Error('方案格式无效')
  const r = fromPreset(0)
  for (const part of keys) {
    const n = obj.parts[part]
    if (isDetail(part) && n === undefined) continue
    if (!bounded(n, fields[part].length)) throw Error('选项无效 · ' + partNames[part])
    r.parts[part] = n
  }
  r.ratio = obj.ratio
  if (typeof obj.rich === 'boolean') r.rich = obj.rich
  if (obj.environment != null) r.environment = readAtmosphere(obj.environment)
  if (obj.styling != null) r.styling = readStyling(obj.styling)
  if (obj.script != null) r.script = readScript(obj.script)
  if (obj.portrait != null) r.portrait = readPortrait(obj.portrait)
  if (obj.rig != null) r.rig = readRigEdits(obj.rig)
  if (bounded(obj.basedOn, 501) && obj.basedOn > 0) {
    r.basedOn = obj.basedOn
    if (obj.builtInBook === true) r.builtInBook = true
  }
  r.subject = clean(obj.subject, 90)
  r.note = clean(obj.note, 600)
  const accents = readAccents(obj.accents)
  if (accents) r.accents = accents
  if (r.parts.prop && clean(obj.propName)) r.propName = clean(obj.propName, 90)
  if (obj.edit != null) {
    const e = obj.edit
    if (
      !is(e) ||
      (e.lang !== 'zh' && e.lang !== 'en' && e.lang !== 'sd') ||
      !clean(e.positive) ||
      typeof e.positive !== 'string' ||
      e.positive.length > 8000 ||
      typeof e.negative !== 'string' ||
      e.negative.length > 3000
    )
      throw Error('手改稿格式无效')
    r.edit = { lang: e.lang, positive: e.positive, negative: e.negative }
    if (e.workshop != null) r.edit.workshop = readWorkshop(e.workshop)
  }
  if (is(obj.custom))
    for (const k of extensionKeys) if (obj.custom[k] != null) r.custom[k] = readCustom(obj.custom[k])
  if (obj.closet != null) return applyCloset(r, readCloset(obj.closet))
  return r
}
export const maxSaved = 500
export const maxBackupMiB = 32
export function readSaved(obj: unknown): Saved[] {
  if (
    !is(obj) ||
    obj.format !== 'framecue/1' ||
    !Array.isArray(obj.items) ||
    obj.items.length < 1 ||
    obj.items.length > maxSaved
  )
    throw Error(`请选用 FrameCue 导出的方案 JSON（最多 ${maxSaved} 套）`)
  return obj.items.map((s) => {
    if (!is(s) || !clean(s.title)) throw Error('方案缺少名字')
    const item: Saved = { title: clean(s.title, 50), recipe: readRecipe(s.recipe) }
    if (s.private === true) item.private = true
    if (!item.private && is(s.reference)) {
      const { code, pickedAt } = s.reference
      if (
        typeof code === 'string' &&
        /^(?:preset|example)-\d{1,4}$/.test(code) &&
        typeof pickedAt === 'number' &&
        Number.isSafeInteger(pickedAt) &&
        pickedAt > 0 &&
        pickedAt <= 8640000000000000
      )
        item.reference = { code, pickedAt }
    }
    if (s.locks != null) {
      if (
        !Array.isArray(s.locks) ||
        s.locks.length > keys.length + 1 ||
        !s.locks.every((k) => typeof k === 'string' && (k === 'ratio' || Object.hasOwn(fields, k)))
      )
        throw Error('方案含有未知的锁定项')
      item.locks = [...new Set(s.locks)]
    }
    if (s.language != null) {
      if (
        typeof s.language !== 'string' ||
        !['zh', 'en', 'sd'].includes(s.language) ||
        (item.recipe.edit && item.recipe.edit.lang !== s.language)
      )
        throw Error('保存语言与手改稿不匹配')
      item.language = s.language as Language
    }
    if (s.orbit != null) {
      if (s.shot != null || s.plan != null) throw Error('机位方案不能同时包含试拍或千问设置。')
      item.orbit = readSavedView(s.orbit, item.recipe.ratio)
    }
    if (s.plan != null) {
      const plan = s.plan
      const edit = item.recipe.edit
      if (
        !is(plan) ||
        Object.keys(plan).sort().join(',') !== 'client,include,model,size' ||
        !edit ||
        (plan.client !== 'codex' && plan.client !== 'qwen') ||
        typeof plan.model !== 'string' ||
        typeof plan.size !== 'string' ||
        typeof plan.include !== 'boolean' ||
        ![pixels(item.recipe.ratio, false), pixels(item.recipe.ratio, true)].includes(plan.size) ||
        unsafeText(item) ||
        s.shot != null
      ) {
        throw Error('千问方案的文字、客户端或画幅无效')
      }
      const model = plan.model as ImageModel
      serializeTask({
        model,
        size: plan.size,
        prompt: imageText(edit.positive, plan.include ? edit.negative : '', edit.lang),
      })
      item.plan = { client: plan.client, model, size: plan.size, include: plan.include }
    }
    if (s.shot != null) {
      const shot = s.shot
      if (
        !is(shot) ||
        (shot.pass !== 'quick' && shot.pass !== 'fine') ||
        !bounded(shot.seed, 2 ** 31) ||
        typeof shot.pose !== 'boolean' ||
        typeof shot.adapt !== 'boolean'
      )
        throw Error('试拍参数无效')
      item.shot = { pass: shot.pass, seed: shot.seed, pose: shot.pose, adapt: shot.adapt }
    }
    return item
  })
}
export function exportSaved(items: Saved[]) {
  return JSON.stringify({ format: 'framecue/1', items }, null, 2)
}
export function matchingPreset(r: Recipe) {
  if (
    Object.keys(r.custom).length ||
    r.subject ||
    r.propName ||
    r.accents ||
    r.rig ||
    r.portrait ||
    r.environment
  )
    return -1
  return presets.findIndex((_, i) => {
    const p = fromPreset(i).parts
    return keys.every((k) => r.parts[k] === p[k])
  })
}
export function matchingPose(r: Recipe) {
  return r.custom.pose || r.rig
    ? -1
    : poses.findIndex((p) => actionParts.every((k) => r.parts[k] === p.parts[k]))
}
export function option(r: Recipe, k: Part) {
  return r.custom[k as Extend] || fields[k][r.parts[k]]
}
export function titleFor(r: Recipe) {
  const i = matchingPreset(r)
  const label = i < 0 ? [option(r, 'scene').name, option(r, 'outfit').name].join(' · ') : presets[i].name
  return r.basedOn
    ? `${r.builtInBook ? '内置 ' : ''}#${String(r.basedOn).padStart(3, '0')} · ${label}`
    : label
}
export function change(r: Recipe, values: Partial<Parts>, locks: Set<Lock> = new Set()) {
  const n = structuredClone(r)
  for (const k of keys) {
    if (locks.has(k) || values[k] === undefined) continue
    if (k === 'build' && n.styling?.build && n.portrait) {
      for (const prop of ['shoulder', 'waist', 'legs', 'height'] as const) delete n.portrait[prop]
      if (!Object.keys(n.portrait).length) delete n.portrait
    }
    if (k === 'build' || k === 'mood' || k === 'style' || k === 'light' || k === 'angle')
      releaseStyle(n, k === 'angle' ? 'camera' : k)
    if (n.portrait && (k === 'hair' || k === 'face')) {
      // Replacing a card resets only the traits it owns. Skin, makeup and
      // proportions belong to the character and survive a change of card.
      const owned =
        k === 'hair'
          ? (['tint', 'bangs'] as const)
          : (['shape', 'eye', 'brow', 'iris', 'nose', 'lips', 'lip'] as const)
      for (const attr of owned) if (attr !== 'lip' || !n.styling?.makeup) delete n.portrait[attr]
      if (!Object.keys(n.portrait).length) delete n.portrait
    }
    n.parts[k] = values[k]!
    delete n.custom[k as Extend]
    if (k === 'prop') delete n.propName
    if (k === 'scene' && n.environment?.location) delete n.environment.location
    if (k === 'light' && n.environment?.source != null) delete n.environment.source
    if (n.environment && !Object.keys(n.environment).length) delete n.environment
    if (k === 'head' && n.custom.pose?.bodyZh) n.custom.pose.headEdited = true
    else if ((actionParts as readonly string[]).includes(k)) delete n.custom.pose
  }
  if (r.rig)
    reconcileRig(
      r,
      n,
      actionParts.filter((k) => values[k] !== undefined && !locks.has(k)),
    )
  refitPlan(r, n)
  if (r.edit && diff(r, n).length) delete n.edit
  return reconcileCloset(r, n)
}
export function applyPose(r: Recipe, i: number, locks = new Set<Lock>()) {
  const p = poses[i]
  const c = change(r, p.parts, locks)
  if (!actionParts.some((k) => locks.has(k))) delete c.rig
  if (!locks.has('frame')) {
    if ([2, 3, 4, 8, 9].includes(c.parts.legs) || [10].includes(c.parts.left) || c.parts.right === 10)
      c.parts.frame = 1
    else if ((c.parts.legs === 7 || [c.parts.left, c.parts.right].includes(11)) && c.parts.frame !== 1)
      c.parts.frame = 2
    else if (
      c.parts.frame === 3 &&
      (c.parts.prop || [c.parts.left, c.parts.right].some((h) => [2, 3, 5, 9, 14].includes(h)))
    )
      c.parts.frame = 0
  }
  if (c.parts.frame !== r.parts.frame) delete c.edit
  return c
}
export function useProp(r: Recipe, i: number, locks = new Set<Lock>()) {
  // Re-selecting a study's registered item keeps its original contact and finger controls.
  const study = studyProp(r)
  if (i && study?.prop === i) return r
  const grip = (v: number) => [6, 7, 14].includes(v)
  const [a, b] = propArms[i]
  const next = change(
    r,
    {
      prop: i,
      left: i || grip(r.parts.left) ? a : r.parts.left,
      right: i || grip(r.parts.right) ? b : r.parts.right,
    },
    locks,
  )
  // A different prop can require a new reach. Carry user-edited fingers
  // through the switch, but leave the stock grip behind with the old item.
  if (study && r.rig) {
    const stock = eveningPoses.find((p) => p.id === study.id)!.rig
    const controls = ['shape', ...fingerDials] as const
    for (const arm of ['rightArm', 'leftArm'] as const) {
      if (next.rig?.[arm]) continue
      const source = r.rig[arm]
      const original = stock[r.rig.mirror ? (arm === 'leftArm' ? 'rightArm' : 'leftArm') : arm]
      if (!source || controls.every((key) => source[key] === original?.[key])) continue
      const hand = Object.fromEntries(controls.map((key) => [key, source[key]]))
      next.rig = setDials(next.rig, arm, hand)
    }
  }
  if (!locks.has('frame') && !locks.has('prop')) {
    if (i === 14) next.parts.frame = 1
    else if ([7, 11, 15].includes(i) && cropRank[next.parts.frame] < 3) next.parts.frame = 2
    else if (i && next.parts.frame === 3) next.parts.frame = 0
  }
  if (next.parts.frame !== r.parts.frame) delete next.edit
  return next
}
export function problems(r: Recipe): Fix[] {
  const p = r.parts,
    out: Fix[] = []
  const add = (title: string, body: string, changes: Partial<Parts>) =>
    out.push({ title, body, changes })
  const arms = [p.left, p.right],
    seat = [5, 6, 7].includes(p.legs)
  const holds = arms.some((v) => [6, 7, 14].includes(v))
  if (!r.custom.pose) {
    if (!p.prop && holds)
      add('手里缺少道具', '握持、轻托或递出动作需要物品。可改为双手捧杯。', {
        prop: 1,
        left: 6,
        right: 7,
      })
    if (
      p.prop &&
      (!holds ||
        ([2, 3, 6, 7, 8, 9, 11, 12, 13, 14, 15].includes(p.prop) && !arms.includes(6)) ||
        ([2, 6, 7, 9, 11, 13, 14, 15, 16].includes(p.prop) &&
          arms.every((x) => [6, 7, 14].includes(x))) ||
        ([8, 10, 12].includes(p.prop) && !arms.every((x) => [6, 7].includes(x))) ||
        (p.prop === 1 && p.left === 6 && p.right === 6) ||
        (p.prop === 12 && !(p.left === 6 && p.right === 6)) ||
        (p.prop === 8 && !(arms.includes(6) && arms.includes(7))) ||
        (p.prop === 10 && !arms.every((x) => x === 7)))
    ) {
      const [left, right] = propArms[p.prop]
      add('调整握持方式', '让手指与' + fields.prop[p.prop].name + '的受力位置对齐。', { left, right })
    }
    if (arms.includes(11) && !seat)
      add('手和膝盖距离太远', '搭膝更适合坐姿，改成并膝坐，给身体留一个支点。', { legs: 5 })
    if (
      arms.includes(2) &&
      ((!r.custom.outfit && [3, 5].includes(p.outfit)) || r.custom.outfit?.shape === 'dress')
    ) {
      add('检查口袋位置', '裙装没有明确的口袋，改用扶腰可以保证手部位置清楚。', {
        left: p.left === 2 ? 3 : p.left,
        right: p.right === 2 ? 3 : p.right,
      })
    }
    if (p.head === 5 && ![1, 3, 5].includes(p.torso))
      add('给回眸留出角度', '转动上身，让视线从肩侧自然回到镜头。', { torso: 5 })
  }
  const motion = r.custom.pose
  const needShoes = p.shoes || [8, 9, 10].includes(p.hosiery)
  const requiresFull = motion ? motion.shot === 1 : [2, 3, 4, 8, 9].includes(p.legs) || p.prop === 14
  const needKnee = !motion && (arms.includes(11) || p.legs === 7 || [7, 11, 15].includes(p.prop))
  if (motion && lineMotionId(motion)) {
    const changes: Partial<Parts> = {}
    if (!frameAllowed(motion, p.frame)) changes.frame = motion.shot
    const crop = effectiveFrame(r)
    if (crop !== 1 && p.shoes) changes.shoes = 0
    if (crop !== 1 && p.hosiery && (crop !== 2 || p.hosiery >= 8)) changes.hosiery = 0
    if (Object.keys(changes).length) {
      if (changes.frame !== undefined)
        add('这张手势卡最多支持半身', '下半身没有参考。改用半身或近景，去掉画外鞋袜。', changes)
      else add('鞋袜不在取景内', '保留当前取景，移除画面外的鞋袜细节。', changes)
    }
  } else if (motion?.fixedShot && motion.shot !== undefined) {
    const changes: Partial<Parts> = {}
    if (p.frame !== motion.shot) changes.frame = motion.shot
    if (motion.shot !== 1 && p.shoes) changes.shoes = 0
    if (motion.shot !== 1 && p.hosiery && (motion.shot !== 2 || p.hosiery >= 8)) changes.hosiery = 0
    if (Object.keys(changes).length)
      add('保留动作的固定景别', '按图卡取景，保留支撑和遮挡关系，移除画面外的鞋袜要求。', changes)
  } else if (p.frame !== 1 && needShoes)
    add('鞋袜不在取景内', '全身取景才能拍到鞋面、袜口和脚下接触点。', { frame: 1 })
  else if (p.frame !== 1 && requiresFull)
    add('动作超出取景范围', '改成全身，保留动作的支点和脚下空间。', { frame: 1 })
  else if (motion && motion.shot !== undefined && cropRank[p.frame] < cropRank[motion.shot])
    add('动作图卡需要更宽的取景', '按这张图卡的建议景别，保留动作和支点。', { frame: motion.shot })
  else if (cropRank[p.frame] < 3 && (needKnee || (p.hosiery && p.hosiery !== 11)))
    add('膝部可能出画', '拉远到膝下，保留搭膝动作、腿部或垂在身侧的道具。', { frame: 2 })
  else if (
    !motion &&
    p.frame === 3 &&
    (p.prop || arms.some((v) => [2, 3, 5, 9, 10, 11, 14].includes(v)))
  )
    add('手部可能出画', '拉远到半身，给手势和道具留出空间。', { frame: arms.includes(10) ? 1 : 0 })
  else if (!motion && p.frame !== 1 && arms.includes(10) && [0, 1, 3].includes(r.ratio))
    add('画幅可能切到手', '改为全身景别，给向两侧展开的手留出横向空间。', { frame: 1 })
  else if (!motion && p.frame !== 1 && p.frame !== 3) {
    const joints = studioJoints(r)
    const clipped = [4, 7].some((i) => {
      const pt = joints[i]
      return pt.x < 0 || pt.x > 1 || pt.y < 0 || pt.y > 1
    })
    if (clipped)
      add('构图里有手腕出画', '拉远一档，让动作和导出的骨架都能保留两侧手腕。', {
        frame: cropRank[p.frame] < 3 ? 2 : 1,
      })
  }
  if (motion?.fixedAngle && motion.angle !== undefined && motion.angle !== p.angle)
    add('机位与动作不一致', '按图卡建议的机位保留视线和支撑关系。', { angle: motion.angle })
  else if (motion?.view === 'front' && p.frame === 3 && eyesOutOfView(r)) {
    const angle = [0, 1, 2, 3].find(
      (i) => i !== p.angle && !eyesOutOfView({ ...r, parts: { ...p, angle: i } }),
    )
    if (angle !== undefined)
      add(
        '近景看不到双眼',
        '当前角度遮住了脸。若想拍到眼神，可以改用' + fields.angle[angle].name + '。',
        { angle },
      )
  } else if (p.angle === 3 && !seat && p.frame === 1 && motion?.angle !== 3)
    add('俯拍可能遮挡下肢', '垂直机位下站立的人物会遮住腿部，改用微俯拍。', { angle: 1 })
  if (p.hosiery >= 8 && p.hosiery <= 10 && p.shoes === 8)
    add('长靴遮住袜口', '换成低口鞋，保留袜口细节。', { shoes: 6 })
  if (p.prop === 14 && seat && !motion)
    add('拉杆箱需要站姿支点', '站在箱子一侧，让手掌和拉杆高度相符。', {
      legs: 0,
      ...(p.left === 11 ? { left: 0 } : {}),
      ...(p.right === 11 ? { right: 0 } : {}),
    })
  if (
    !selected(r, 'light') &&
    !r.styling?.light &&
    r.environment?.source == null &&
    p.scene === 2 &&
    p.light !== 2 &&
    !r.custom.scene
  )
    add('统一夜景光线', '当前场景是雨夜，建议用蓝调夜灯保留街面的反光。', { light: 2 })
  else if (
    !selected(r, 'light') &&
    !r.styling?.light &&
    r.environment?.source == null &&
    !r.custom.scene &&
    p.light === 2 &&
    p.scene !== 2
  )
    add('核对光源', '所选场景是日间，建议采用场景自带的照明。', { light: p.scene })

  return out
}

/** Informational only. Never rewrite a free-text instruction from a pattern match. */
export function reviewNotes(r: Recipe, still = stillInFrame(r), frame = effectiveFrame(r)) {
  const notes: string[] = []
  notes.push(...checkSetting(r, option(r, 'scene').zh))
  const support = warning(r)
  if (support) notes.push(support)
  const p = r.parts,
    t = r.note.trim()
  if (p.frame !== 1 && /鞋|脚尖|脚踝|足尖|脚底|全身|head to toe|full[ -]body|shoes?\b/i.test(t))
    notes.push('补充描述提到脚部或全身，当前取景拍不到。')
  if (p.frame === 3 && /腰|腿|膝|半身|杯子|裙摆|knees?|waist|skirt/i.test(t))
    notes.push('近景只拍到上胸，请核对补充描述中的细节。')
  if (
    (r.custom.pose?.view === 'back' || (p.left === 8 && p.right === 8)) &&
    /手持|捧杯|托住|正对镜头|举起|握住|递给/.test(t)
  )
    notes.push('补充描述可能与背影或背手动作冲突，原文已保留。')
  if ((p.cover === 3 || p.cover === 2) && /完全不透|整件不透|全身不透/.test(t))
    notes.push('补充描述和所选透光程度不同，请核对衣料。')
  if (r.custom.pose?.view === 'back' && r.custom.pose.headEdited)
    notes.push('背影动作保留肩背朝向，换视线时建议从斜后方取景。')
  if (
    p.hosiery &&
    p.hosiery !== 11 &&
    (r.custom.outfit?.shape === 'pants' || (!r.custom.outfit && [0, 2, 4].includes(p.outfit)))
  )
    notes.push('长裤可能盖住袜装，想看清纹理可选短裤或短裙。')
  if (
    (p.panel === 3 && r.custom.pose?.view !== 'back' && p.torso !== 5) ||
    (p.frame === 3 && [2, 4].includes(p.panel))
  )
    notes.push('选中的透光位置可能被角度或景别挡住。')
  if (
    t &&
    /(平视|俯拍|仰拍)/.test(t) &&
    !['平视', '俯拍', '仰拍', '俯拍'][p.angle].split('|').some((term) => t.includes(term))
  )
    notes.push('补充描述里的机位与画面设置可能不同。')
  const stillCard = selected(r, 'prop')
  if (stillCard && !still)
    notes.push(`「${stillCard.name}」在取景外，自动提示词和选款板已略过。拉远镜头或调整角度可重新纳入。`)
  if (r.accents && frame === 3 && accentKinds.some((k) => k !== 'prop' && selected(r, k)?.hideClose))
    notes.push('近景已略过画外的配饰或布景。切回较宽景别可以恢复。')
  if (r.edit) notes.push('手改稿按原文保存。检查针对参数组合，未改写你的文字。')
  return notes
}
export function fixSome(r: Recipe, locks: Set<Lock>, one?: Fix): Recipe {
  let n = r
  for (let j = 0; j < 8; j++) {
    const allowed = (f: Fix) =>
      Object.keys(f.changes).every(
        (k) => !locks.has(k as Part) || n.parts[k as Part] === f.changes[k as Part],
      )
    const suggestion = one || problems(n).find(allowed)
    if (!suggestion || !allowed(suggestion)) break
    n = change(n, suggestion.changes, locks)
    if (one) break
  }
  return n
}
export function shuffle(r: Recipe, locks: Set<Lock>, rng = Math.random): Recipe {
  const pick = (len: number) => Math.floor(rng() * len),
    i = pick(6),
    scene = pick(6),
    p = poses[pick(poses.length)]
  const values: Parts = {
    face: i,
    hosiery: 0,
    shoes: 0,
    fabric: 0,
    cover: 0,
    panel: 0,
    hair: rng() > 0.3 ? i : pick(6),
    outfit: pick(6),
    build: pick(fields.build.length),
    mood: pick(5),
    scene,
    light: scene,
    style: rng() > 0.5 ? 0 : pick(6),
    frame: rng() > 0.55 ? 1 : 0,
    angle: pick(3),
    ...p.parts,
  }
  // Coherent defaults for motion and weather, before explicit locks win.
  if (p.parts.prop === 3 || p.parts.legs === 8) {
    values.outfit = 3
    values.scene = values.light = 3
  } else if (p.parts.prop === 2) {
    values.scene = values.light = 2
    values.outfit = 2
  } else if (p.parts.prop === 1 || p.parts.prop === 5) {
    values.scene = values.light = rng() > 0.25 ? 1 : 4
  }
  if (locks.has('scene') && !locks.has('light')) values.light = r.custom.scene?.ambient ?? r.parts.scene
  if ((r.custom.pose || r.rig) && actionParts.some((k) => locks.has(k)))
    for (const k of actionParts) values[k] = r.parts[k]
  const n = change(r, values, locks)
  if (r.custom.pose && actionParts.some((k) => locks.has(k))) n.custom.pose = { ...r.custom.pose }
  if (r.rig && actionParts.some((k) => locks.has(k))) n.rig = structuredClone(r.rig)
  if (!locks.has('ratio')) n.ratio = pick(ratios.length)
  if (r.ratio !== n.ratio) delete n.edit
  return fixSome(n, locks)
}
// Cards with the same Chinese caption can still change a translated
// instruction, garment panel or action. Compare fields, not insertion order.
function changedCard(a?: Custom, b?: Custom) {
  if (!a || !b) return a !== b
  const names = new Set([...Object.keys(a), ...Object.keys(b)] as (keyof Custom)[])
  for (const key of names)
    if (a[key] !== b[key] && JSON.stringify(a[key]) !== JSON.stringify(b[key])) return true
  return false
}
export function diff(a: Recipe, b: Recipe) {
  const out = keys
    .filter(
      (k) => a.parts[k] !== b.parts[k] || changedCard(a.custom[k as Extend], b.custom[k as Extend]),
    )
    .map((k) => partNames[k])
  if (changedCard(a.custom.pose, b.custom.pose)) out.push('动作图卡')
  if (a.propName !== b.propName) out.push('道具名称')
  if (
    a.edit?.positive !== b.edit?.positive ||
    a.edit?.negative !== b.edit?.negative ||
    a.edit?.lang !== b.edit?.lang ||
    JSON.stringify(a.edit?.workshop) !== JSON.stringify(b.edit?.workshop)
  )
    out.push('手改稿')
  if (a.ratio !== b.ratio) out.push('画幅')
  if (a.subject !== b.subject) out.push('主体')
  if (a.note !== b.note) out.push('补充描述')
  if (JSON.stringify(a.styling) !== JSON.stringify(b.styling)) out.push('人物与摄影预设')
  if (JSON.stringify(a.environment) !== JSON.stringify(b.environment)) out.push('环境参数')
  if (JSON.stringify(a.closet) !== JSON.stringify(b.closet)) out.push('单品搭配')
  if (JSON.stringify(a.rig) !== JSON.stringify(b.rig)) out.push('关节')
  if (JSON.stringify(a.portrait) !== JSON.stringify(b.portrait)) out.push('人物细节')
  if (JSON.stringify(a.script) !== JSON.stringify(b.script)) out.push('分段稿')
  if (a.rich !== b.rich) out.push('详细程度')
  if (!sameAccents(a, b)) out.push('配饰与布景')
  return out
}

function clearScreenSides(s: string) {
  if (!/画面[左右](?:前臂|[手脚臂肘腿膝肩])/.test(s)) return s
  const prose = s.replace(/画面([左右])(?=前臂|[手脚臂肘腿膝肩])/g, '画面$1侧的')
  if (/(?:人物|模特|她的?)[左右]/.test(s)) return prose
  // Do not reinterpret an explicitly anatomical side or a body landmark.
  return prose
    .replace(/空出的([左右])臂/g, '画面$1侧空出的手臂')
    .replace(/([，。])([左右])(前臂|手|臂|肘|腕|脚|膝)(?!侧)/g, '$1画面$2侧的$3')
    .replace(/(画面[左右]侧的)臂(?!部)/g, '$1手臂')
}

export type Prompt = {
  /** Capture the selected clauses separately from optional technical detail. */
  core?: { action: string; scene: string; wardrobe: string }
  blocks: { name: string; text: string }[]
  positive: string
  negative: string
  extraLanguage: boolean
}
function cut(v: string) {
  return v.trim().replace(/[\s。，,.！!]+$/, '')
}

/** Camera position may change without changing who is visible in the mirror. */
const mirrorFraming = {
  reflection: {
    zh: '镜中只留一道倒影，真人、摄影者和手机都在取景外',
    en: 'Frame a single reflection. Keep the direct view of the subject, the photographer and the phone out of the shot',
    sd: 'mirror-only portrait, single reflection',
  },
  edge: {
    zh: '直拍本人，画面边缘只带一小段镜框，镜中没有第二道人影',
    en: 'Photograph the subject directly, with just a sliver of the mirror frame and no reflected figure',
    sd: 'direct portrait, edge of mirror frame',
  },
  outside: {
    zh: '直接拍摄本人，镜面留在取景外',
    en: 'Photograph the subject directly and keep the mirror out of frame',
    sd: 'direct portrait, mirror outside frame',
  },
}

export function mirrorCue(r: Recipe, lang: Language) {
  const kind = r.custom.pose?.mirror
  return kind ? mirrorFraming[kind][lang] : ''
}

function sentences(zh: boolean, ...parts: string[]) {
  return parts
    .map(cut)
    .filter(Boolean)
    .map((s) => (zh ? s : s[0].toUpperCase() + s.slice(1)))
    .join(zh ? '。' : '. ')
}

// Only the bundled wording is eligible for built-in crops. A saved or imported
// pose with the same ID can describe an entirely different arrangement.
const originalPoses = new Map<string, Record<string, unknown>>(
  manifest.entries.filter((e) => e.kind === 'pose').map((e) => [e.code, e]),
)
type CropRow = MotionCrops & { lastFrame?: number; gazeZh?: string; gazeEn?: string }
const authoredCrops: Record<string, CropRow> = cropTable
const motionIdentity = [
  'name',
  'zh',
  'en',
  'bodyZh',
  'bodyEn',
  'keywords',
  'bodyKeywords',
  'gazeZh',
  'gazeEn',
  'view',
  'mirror',
  'shot',
] as const
function cropFor(c: Custom): CropRow | undefined {
  // Pack authors can supply their own fragments. Never mix vocabularies.
  if (cropKeys.some((k) => c[k])) return c
  const source = originalPoses.get(c.code)
  return source && motionIdentity.every((k) => source[k] === c[k]) ? authoredCrops[c.code] : undefined
}

// Retain an explicit head edit as a rotation when the projection hides
// both eyes. Asking for eye contact would turn the face back to the camera.
function headRotation(index: number, zh: boolean) {
  return (
    zh
      ? [
          '头部保持自然朝向',
          '头略偏向一肩',
          '头转向画面右侧',
          '下巴微收',
          '下巴微抬',
          '头部转向肩后',
          '头转向画面左侧',
        ]
      : [
          'natural head position',
          'head tilted to one shoulder',
          'head turned toward frame right',
          'chin lowered',
          'chin raised',
          'head turned over one shoulder',
          'head turned toward frame left',
        ]
  )[index]
}

/** Each fragment describes the visible gesture, without head direction. A
 * wider view may reuse a tighter fragment, never the other way around. */
function croppedAction(c: Custom, p: Parts, lang: Language, head: string, hideGaze = false) {
  if (p.frame === 1 || p.frame === 3) return
  const row = cropFor(c)
  if (!row || cropRank[p.frame] > cropRank[row.lastFrame ?? 2]) return
  const suffix = lang === 'zh' ? 'Zh' : lang === 'en' ? 'En' : 'Keywords'
  const gesture =
    (p.frame === 2 && row[`knee${suffix}`]) ||
    (p.frame !== 0 && row[`thigh${suffix}`]) ||
    row[`waist${suffix}`]
  if (!gesture) return
  if (c.view === 'back') return [gesture]
  if (hideGaze) return [gesture, c.headEdited ? headRotation(p.head, lang === 'zh') : '']
  if (c.headEdited) return [gesture, head]
  if (lang === 'sd') {
    const gaze = row.gazeKeywords || ''
    if (c.view === 'closed' && !/\beyes closed\b/i.test(gaze)) return [gesture, gaze, 'eyes closed']
    return [gesture, gaze || (c.view === 'occluded' ? '' : head)]
  }
  const zh = lang === 'zh'
  const body = zh ? c.bodyZh : c.bodyEn
  const full = zh ? c.zh : c.en
  const moodChanged = c.poseMood !== undefined && c.poseMood !== p.mood
  // A card's original last sentence can contain a smile. Keep it until the
  // expression is changed, then use the card's neutral gaze when available.
  const neutral = zh ? c.gazeZh : c.gazeEn
  const ending =
    (!moodChanged || !neutral) && body && full?.startsWith(body) ? full.slice(body.length).trim() : ''
  const override = zh ? row.gazeZh : row.gazeEn
  const fallback =
    c.view === 'closed' ? (zh ? '双眼轻闭' : 'eyes gently closed') : c.view === 'occluded' ? '' : head
  const eyes = override || ending || neutral || fallback
  return [sentences(zh, gesture, eyes)]
}

export function prompt(r: Recipe, lang: Language = 'zh', still?: boolean): Prompt {
  // A wider crop cannot uncover a figure behind furniture. Describe only the
  // visible part while leaving the requested parameters and any locks intact.
  const motion = r.custom.pose
  const frame = effectiveFrame(r)
  if (frame !== r.parts.frame) r = { ...r, parts: { ...r.parts, frame } }
  const p = r.parts,
    zh = lang === 'zh',
    tags = lang === 'sd'
  if (r.edit?.lang === lang)
    return {
      positive: r.edit.positive,
      negative: r.edit.negative,
      blocks: [{ name: '手改稿', text: r.edit.positive }],
      extraLanguage: false,
    }
  const custom = motion,
    back = custom?.view === 'back'
  const txt = (k: Part) => {
    if (k === 'prop' && r.propName) return r.propName
    const a = option(r, k)
    if (tags && r.custom[k as Extend]?.keywords) return r.custom[k as Extend]!.keywords!
    if (tags && !r.custom[k as Extend]) return keywords[k][p[k]]
    return cut(!zh && a.en ? a.en : a.zh)
  }
  const section = (name: string, ...pieces: string[]) => {
    let text = pieces
      .filter(Boolean)
      .map(cut)
      .join(zh ? '，' : ', ')
    if (lang === 'en' && text) text = text[0].toUpperCase() + text.slice(1)
    return { name, text: text + (tags || !text ? '' : zh ? '。' : '.') }
  }
  const subject = subjectFor(r, lang)
  const hiddenEyes = eyesOutOfView(r)
  const hiddenMood =
    hiddenEyes ||
    back ||
    (!custom?.headEdited && (custom?.view === 'closed' || custom?.view === 'occluded'))
  const mood = hiddenMood ? '' : stylePhrase(r, 'mood', lang) || txt('mood')
  let facial = back || hiddenEyes ? '' : txt('face')
  if (!custom?.headEdited && custom?.view === 'closed') {
    // Keep face shape and brows while the authored gesture closes the eyes.
    facial = facial
      .replace(/，(?:瞳色温暖|眼神柔和)$/, '')
      .replace(/(?:黑亮|清亮)杏眼/g, '杏眼')
      .replace(/ and (?:warm brown|gentle) eyes$/i, '')
      .replace(/\b(?:bright|clear) (almond )?eyes\b/gi, (_, shape) => (shape || '') + 'eyes')
  }
  if (mood.includes('眼尾微弯')) facial = facial.replace('，眼尾微弯，', '，')
  const body = buildPhrase(p.build, p.frame, back, lang)
  const customBody = stylePhrase(r, 'build', lang, p.frame, back)
  const identity = portraitPart(r, lang, !hiddenEyes && !back, !hiddenMood)
  const person = section(
    '人物',
    subject,
    identity.featureOverride ? '' : facial,
    identity.features,
    identity.withoutColor(txt('hair')),
    identity.hair,
    mood,
    customBody || (identity.bodyOverride ? '' : body),
    customBody ? '' : identity.proportion,
  )
  const wardrobe = section(
    '服饰',
    closetText(r, lang) ?? outfitText(r, lang, txt('outfit')),
    accentText(r, 'accessory', lang),
  )
  const movement = [hiddenEyes ? headRotation(p.head, zh) : txt('head'), txt('torso')]
  const kneeInFrame = p.frame === 1 || p.frame === 2
  const arm = (side: 'left' | 'right') => {
    const h = p[side],
      dir = side === 'left' ? '画面左侧' : '画面右侧',
      prefix = zh ? dir : `on the ${side} of the image, `
    if (h === 6 && r.propName)
      return zh
        ? dir + '的手握住' + r.propName
        : 'the hand on the ' + side + ' of the image gripping ' + r.propName
    const contact = contactVerb(h, r.propName ? 0 : p.prop, zh)
    if (contact) return (zh ? dir + '的手' : 'the hand on the ' + side + ' of the image ') + contact
    if (kneeInFrame && p.legs === 7 && !p.prop && p.left === 11 && p.right === 0) {
      if (side === 'left')
        return (
          prefix +
          (zh
            ? '的手掌轻搭上方的膝盖，指尖自然垂下'
            : 'the palm rests on the upper knee, fingers relaxed')
        )
      return (
        prefix +
        (zh
          ? '的手掌轻撑在身旁的长椅座面上'
          : 'the other palm supports the body on the bench beside the hip')
      )
    }
    if (h === 11 && !kneeInFrame)
      return prefix + (zh ? '前臂向前自然放低' : 'forearm relaxed forward and down')
    if (h === 6 && p.prop) {
      const desc = [
        '',
        '手指绕住杯把，拇指轻搭把手上缘',
        '手在肩旁握住伞柄',
        '手握球拍手柄',
        '手握花束扎口',
        '手指扣住书脊',
        '手握手机侧边，指尖避开屏幕',
        '手握短提带，手臂垂在身侧',
        '手掌握住相机侧边，食指轻搭快门',
        '手指环住水瓶中段，拇指贴在另一侧',
        '手掌扶住球面，手指自然分开',
        '手指勾住同一只纸袋的两根提绳',
        '手指捏住纸边',
        '拇指和食指捏住扇钉上方的扇柄',
        '手从上方握住拉杆横把，行李箱位于同侧',
        '手指勾住提绳顶端，灯笼离开衣料',
        '手掌托住苹果，指尖沿侧面弯曲',
      ][p.prop]
      const en = [
        '',
        'hand holding the mug handle, thumb on top',
        'hand gripping the shaft beside the shoulder',
        'hand on the racket grip',
        'hand around the wrapped stems',
        'hand around the book spine',
        'hand around the phone edge, fingers off the screen',
        'arm hanging, gripping the bag handle',
        'hand around the camera grip, index finger on the shutter',
        'fingers wrapped around the middle of the bottle',
        'fingers spread on the ball',
        'fingers hooked through both handles of one bag',
        'fingers holding the outer edge of the paper',
        'thumb and index finger pinching the fan above the pivot',
        'hand on the horizontal handle of the suitcase on the same side',
        'fingers hooked through the loop, lantern clear of clothing',
        'hand cupping the apple gently',
      ][p.prop]
      return prefix + (zh ? desc : en)
    }
    if (h === 7 && p.prop)
      return (
        prefix +
        (zh
          ? [
              '',
              '掌心托住杯底',
              '手掌托住伞柄下端',
              '手扶球拍喉部',
              '掌心托住花束下端',
              '掌心托住书的下缘',
              '手掌托在手机底部',
              '手掌托住包底',
              '掌心托住镜头底部',
              '掌心托住瓶底',
              '手掌从下方承托球面',
              '掌心贴住纸袋底部',
              '手指托住地图下缘',
              '手指托住扇钉',
              '手放在箱体上沿',
              '扶住提绳',
              '掌心向上托住苹果，手指微弯',
            ][p.prop]
          : 'palm supporting the lower edge')
      )
    if (h === 14 && p.prop === 1)
      return (
        prefix +
        (zh
          ? '小臂向朋友伸出一小段，食指穿过杯把，杯子低于下巴'
          : 'forearm extended partway toward the viewer, forefinger through the mug handle')
      )
    return prefix + txt(side)
  }
  if (p.frame !== 3) {
    if (p.left === p.right && p.left === 5)
      movement.push(
        zh
          ? '两条前臂在腰腹前交叠，一只手搭在对侧上臂，另一只手从肘下露出'
          : 'forearms crossed at the waist, one hand on the opposite upper arm, the other visible below the elbow',
      )
    else if (p.left === p.right && p.left === 6 && p.prop === 3)
      movement.push(
        zh
          ? '双手上下错开握住球拍柄，拍头偏向身侧'
          : 'both hands staggered on the grip, racket head to one side',
      )
    else if (p.left === p.right && p.prop === 10)
      movement.push(
        zh
          ? '两手从左右下方托住同一颗球，手指顺着球面分开'
          : 'hands cupping the lower sides of the same ball, fingers spread',
      )
    else if (p.left === p.right && p.prop === 12)
      movement.push(
        zh
          ? '双手分别捏住地图左右外缘，拇指在手指的另一侧'
          : 'each hand pinching a different outer edge of the map',
      )
    else if (p.left === p.right && p.prop === 5)
      movement.push(
        zh
          ? '两手分别托住同一本打开的书的下角，拇指压住页边'
          : 'hands supporting the lower corners of one open book, thumbs holding down the pages',
      )
    else if (p.left === p.right && p.left === 8)
      movement.push(
        zh
          ? '两手松松相搭在后腰，正面只见上臂后收，手掌藏在身后'
          : 'hands resting together behind the waist, palms hidden by the torso',
      )
    else if (p.left === p.right && p.left === 11)
      movement.push(
        kneeInFrame
          ? zh
            ? '双手分别放在同侧膝上，手腕连着前臂'
            : 'each palm resting on the corresponding knee'
          : zh
            ? '两侧前臂向身前自然放低'
            : 'both forearms relaxed forward and down',
      )
    else if (p.left === p.right && p.left === 0)
      movement.push(zh ? '双臂自然垂下，指尖放松' : 'both arms hanging loosely')
    else if (p.left === p.right && p.left === 9)
      movement.push(zh ? '双臂举过头顶，肘部微屈' : 'both arms reaching overhead, elbows slightly bent')
    else if (p.left === p.right && p.left === 10)
      movement.push(
        zh ? '双臂向两侧伸展，手掌略向下' : 'both arms extended to the sides, palms slightly down',
      )
    else if (p.left === p.right) movement.push((zh ? '左右两侧对称，' : 'on both sides, ') + txt('left'))
    else movement.push(arm('left'), arm('right'))
    const namedGrip = r.propName && p.left !== p.right && (p.left === 6 || p.right === 6)
    if (p.prop && !namedGrip) movement.push(txt('prop'))
    if (p.frame === 1) movement.push(txt('legs'))
    else if (p.frame === 2 && [5, 6, 7].includes(p.legs))
      movement.push(
        zh
          ? ['坐在椅面上，双膝并拢', '侧坐在椅边，两膝并向同一侧', '坐在长椅上，人物左膝叠在右膝上'][
              p.legs - 5
            ]
          : [
              'seated with knees together',
              'on a seat, knees angled to one side',
              'seated with her left knee crossed over her right',
            ][p.legs - 5],
      )
    else if ([5, 6, 7].includes(p.legs))
      movement.push(zh ? '身体稳稳坐在椅面上' : 'sitting with weight supported by a seat')
  } else {
    if ([1, 4, 12, 13].includes(p.left)) movement.push(arm('left'))
    if ([1, 4, 12, 13].includes(p.right)) movement.push(arm('right'))
  }
  let actionWords = tags ? [poseTags(p, r.propName, hiddenEyes)] : movement
  if (custom) {
    const cropped = croppedAction(custom, p, lang, txt('head'), hiddenEyes)
    const detail = p.frame === 3 && custom.shot !== 3 && !back
    const closed = custom.view === 'closed' && !custom.headEdited
    const gaze = zh ? custom.gazeZh : custom.gazeEn
    const gesture = zh ? custom.bodyZh : custom.bodyEn || custom.bodyZh
    if (cropped) {
      actionWords = cropped
    } else if (detail) {
      // Only gestures still visible above the chest belong in a close crop.
      const hand = tags ? custom.closeKeywords : zh ? custom.closeZh : custom.closeEn
      const eyes = closed
        ? tags
          ? 'eyes closed'
          : gaze || (zh ? '双眼轻闭' : 'eyes gently closed')
        : !custom.headEdited && !tags && gaze
          ? gaze
          : txt('head')
      actionWords = hiddenEyes
        ? [hand || (zh ? '保留肩颈姿态' : 'natural shoulder line')]
        : !custom.headEdited && gaze && !tags
          ? [sentences(zh, hand || txt('torso'), eyes)]
          : [hand || txt('torso'), eyes]
    } else if (hiddenEyes && !back) {
      actionWords = [
        tags ? custom.bodyKeywords || poseTags(p, r.propName, true) : gesture || txt('torso'),
        custom.headEdited ? headRotation(p.head, zh) : '',
      ]
    } else if (tags && custom.headEdited) {
      // Never substitute long-form body prose for a short tag list.
      actionWords = custom.bodyKeywords ? [custom.bodyKeywords, txt('head')] : [poseTags(p, r.propName)]
    } else if (tags && custom.keywords) {
      actionWords = [custom.keywords]
      if (
        p.head === 3 &&
        !closed &&
        !hiddenEyes &&
        !back &&
        /低头|垂眸|低眸|低下头|视线.{0,6}向下/.test(custom.gazeZh ?? custom.zh) &&
        !/looking down|downcast|lower(?:ed|ing) (?:the )?(?:gaze|eyes)|eyes lowered|eyes closed/i.test(
          custom.keywords,
        )
      )
        actionWords.push(txt('head'))
    } else if (custom.headEdited && gesture) {
      actionWords = [gesture, txt('head')]
    } else if (gesture && gaze && custom.poseMood !== undefined && custom.poseMood !== p.mood) {
      actionWords = [sentences(zh, gesture, gaze)]
    } else {
      actionWords = [!zh && custom.en ? custom.en : custom.zh]
    }
  }
  // Some action cards use viewer-relative shorthand and then shorten
  // 'the other arm' to a bare side. Resolve the convention without swapping
  // sides, altering anatomical cues or rewriting a manual prompt.
  if (zh && custom && p.frame === 1) actionWords = actionWords.map(clearScreenSides)
  const photo = r.rig && photoMotion(r, lang, 'studio')
  if (r.rig) actionWords = [photo?.text || editedMotion(r, lang)]
  const action = section('动作', ...actionWords)
  const env = r.custom.scene
  const lighting =
    stylePhrase(r, 'light', lang) || notesFor(r, lang, 'source') || accentText(r, 'light', lang)
  const natural =
    !lighting &&
    !r.environment?.location &&
    r.environment?.time == null &&
    env?.ambient !== undefined &&
    env.ambient === p.light
  const place =
    env && !natural && env.placeZh ? (!zh && env.placeEn ? env.placeEn : env.placeZh) : txt('scene')
  const cast = natural
    ? ''
    : hiddenMood && p.light === 1
      ? zh
        ? '左侧窗光柔和，远处自然压暗'
        : 'soft window light from the left, gently shaded background'
      : txt('light')
  const set = r.accents?.furniture ? accentText(r, 'furniture', lang, need(r)?.requires) : ''
  const scene = section(
    '环境',
    r.environment?.location || place,
    notesFor(r, lang, 'time', 'weather'),
    r.environment?.objects || '',
    set,
    accentText(r, 'prop', lang, undefined, still ?? stillInFrame(r)),
    lighting || cast,
    notesFor(r, lang, 'fill'),
  )
  if (tags && natural) {
    // Older saved paragraph edits match the scene before its light tag was added.
    const script = r.script
    const manual =
      script?.lang === 'sd' && script.edits.scene != null && script.source.scene === scene.text
    const tag = placeLightTag(env)
    if (tag && !manual) scene.text += ', ' + tag
  }
  const shoot =
    !r.styling?.camera &&
    custom?.shot === p.frame &&
    (custom.angle === undefined || custom.angle === p.angle)
      ? zh
        ? custom.shotZh
        : custom.shotEn
      : ''
  const framing =
    hiddenEyes && p.frame === 3
      ? zh
        ? '近景保留头部轮廓和肩线'
        : 'close-up of the head contour and shoulders'
      : back && p.frame === 3
        ? zh
          ? '取背面近景，焦点留在发梢和肩线'
          : 'a tight rear view focusing on hair and shoulders'
        : p.frame === 1 && (!p.shoes || custom?.requires?.includes('floor'))
          ? zh
            ? '从头到脚完整入镜，四周为手脚和动作留出余量'
            : 'full figure in frame with room around the hands and feet'
          : txt('frame')
  const margins =
    (!custom && p.frame !== 3) || (p.frame === 1 && p.prop === 2 && !r.propName)
      ? p.prop === 2
        ? zh
          ? p.frame === 1
            ? '保留完整伞顶，伞沿外留出空间'
            : '伞沿外留出空间'
          : 'space around the full canopy'
        : [p.left, p.right].includes(9)
          ? zh
            ? '上边缘高于举起的指尖'
            : 'room above the raised fingertips'
          : [7, 11, 14, 15].includes(p.prop)
            ? zh
              ? '道具下方保留余量'
              : 'leave room below the object'
            : ''
      : ''
  const ratio = ratios[r.ratio]
  const mirror = mirrorCue(r, lang)
  // Some full-length cards have only the first mirror tag in their
  // action. Complete that pair together instead of dropping the count.
  const reflection =
    tags && custom?.mirror === 'reflection' && action.text.includes('mirror-only portrait')
  const savedAction =
    r.script?.lang === 'sd' && r.script.edits.pose != null && r.script.source.pose === action.text
  if (reflection && !savedAction && !action.text.includes('single reflection'))
    action.text = action.text.replace('mirror-only portrait', mirror)
  const composition = zh
    ? ratio + ' 画幅，单幅画面，背景简洁，无文字或界面元素'
    : ratio + ' aspect ratio, single composition, uncluttered background, no text or UI'
  const conceal =
    hiddenEyes && p.frame !== 3 && !back
      ? zh
        ? '保持原有头部朝向，脸部自然被遮挡'
        : 'keep the original head direction, face naturally obscured'
      : ''
  const phone = photo && p.style === 0 && !r.styling?.style
  const style = phone
    ? (photo.mirrored
        ? zh
          ? '手机对镜自拍'
          : 'mirror selfie'
        : zh
          ? '手机自然抓拍'
          : 'candid phone photograph') +
      (zh
        ? '，保留肤质和细碎发丝，暗处有轻微感光噪点，环境反光自然'
        : ', natural skin and flyaway hairs, faint shadow noise and ambient reflections')
    : cameraStyle(r, txt('style'), lang)
  const viewpoint = stylePhrase(r, 'camera', lang)
  const generalShot = [style, viewpoint || txt('angle'), framing, margins, conceal]
    .filter(Boolean)
    .join(zh ? '，' : ', ')
  const camera = tags
    ? section(
        '镜头',
        cameraTags(
          p,
          r.ratio,
          hiddenEyes || back,
          phone ? style : stylePhrase(r, 'style', lang),
          viewpoint,
        ),
        reflection ? '' : mirror,
      )
    : shoot
      ? section('镜头', sentences(zh, style, shoot, conceal, composition))
      : mirror
        ? section('镜头', sentences(zh, generalShot, mirror, composition))
        : section('镜头', generalShot, composition)
  const lenses = notesFor(r, lang, 'lens', 'lensFocus', 'palette')
  if (lenses) camera.text += (zh ? '' : tags ? ', ' : ' ') + lenses + (zh ? '。' : tags ? '' : '.')
  const blocks = [person, wardrobe, action, scene, camera]
  const core =
    r.rich && !tags ? { action: action.text, scene: scene.text, wardrobe: wardrobe.text } : undefined
  addDetail(blocks, r, lang, hiddenEyes || !!back)
  applyParagraphs(blocks, r, lang)
  if (r.note.trim()) blocks.push({ name: '补充', text: r.note.trim() })
  const negative = (
    zh
      ? [
          '多余人物',
          '肢体重复',
          ...(p.frame !== 3 && !(p.left === 8 && p.right === 8) ? ['手指粘连', '手腕错位'] : []),
          ...(p.prop && p.frame !== 3 ? ['道具悬浮', '手指穿过物体'] : []),
          ...(p.frame === 1 && p.angle !== 3 ? ['脚部出画', '裁断鞋底'] : []),
          ...(p.fabric || p.cover || p.panel ? ['内衬错位', '裁片缺失', '衣料穿模'] : []),
          ...(p.style === 4 ? ['油亮塑料质感'] : ['过度磨皮', '蜡像皮肤', '锐化光晕']),
          '水印',
          '乱码文字',
          '应用界面',
          '拼图边框',
        ]
      : [
          'extra people',
          'duplicate limbs',
          ...(p.frame !== 3 && !(p.left === 8 && p.right === 8)
            ? ['fused fingers', 'dislocated wrists']
            : []),
          ...(p.prop && p.frame !== 3 ? ['floating props', 'fingers clipping through objects'] : []),
          ...(p.frame === 1 && p.angle !== 3 ? ['cropped feet', 'cut off shoes'] : []),
          ...(p.fabric || p.cover || p.panel
            ? ['displaced lining', 'missing coverage panels', 'clipping fabric']
            : []),
          ...(p.style === 4
            ? ['glossy plastic texture']
            : ['over-smoothed skin', 'waxy skin', 'sharpening halos']),
          'watermark',
          'gibberish text',
          'mobile UI',
          'collage',
        ]
  ).join(zh ? '、' : ', ')
  const extraLanguage = !zh && blocks.some((a) => /\p{Script=Han}/u.test(a.text))
  const positive = blocks.map((b) => b.text).join(tags ? ', ' : zh ? '' : ' ')
  return { blocks, positive, negative, extraLanguage, ...(core ? { core } : {}) }
}
export function textExport(r: Recipe, lang: Language) {
  const { positive, negative } = prompt(r, lang)
  return positive + '\n\n' + (lang === 'zh' ? '负面提示词' : 'Negative prompt') + '\n' + negative + '\n'
}
