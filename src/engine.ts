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

import { keywords, poseTags, cameraTags } from './tags.ts'
export const extensionKeys = ['face', 'hair', 'outfit', 'pose', 'scene'] as const
export type Extend = (typeof extensionKeys)[number]
export type Custom = {
  code: string
  name: string
  zh: string
  en?: string
  swatch?: string
  shape?: 'dress' | 'pants' | 'short' | 'coat'
  neck?: 'stand' | 'crew' | 'wrap' | 'halter' | 'wide'
  sleeve?: 'bare' | 'short' | 'long'
}
export type Recipe = {
  parts: Parts
  ratio: number
  subject: string
  note: string
  custom: Partial<Record<Extend, Custom>>
}
export type Lock = Part | 'ratio'
export type Language = 'zh' | 'en' | 'sd'
export type Saved = { title: string; recipe: Recipe }
export type Fix = { title: string; body: string; changes: Partial<Parts> }
export const keys = Object.keys(fields) as Part[]
const is = (a: unknown): a is Record<string, unknown> =>
  typeof a === 'object' && a !== null && !Array.isArray(a)
const bounded = (n: unknown, max: number): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < max
export const clean = (v: unknown, n = 100) => (typeof v === 'string' ? v.trim().slice(0, n) : '')
export const defaultSubject = '一位 22 岁的亚洲成年女性'
export const defaultEn = 'one 22-year-old adult Asian woman'
export function fromPreset(i: number): Recipe {
  const p = presets[i]
  return {
    parts: {
      face: i,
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
  if (clean(obj.en)) c.en = clean(obj.en, 900)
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
  return c
}
export function readRecipe(obj: unknown): Recipe {
  if (!is(obj) || !is(obj.parts) || !bounded(obj.ratio, ratios.length)) throw Error('方案格式无效')
  const r = fromPreset(0)
  for (const part of keys) {
    const n = obj.parts[part]
    if (!bounded(n, fields[part].length)) throw Error('选项无效 · ' + partNames[part])
    r.parts[part] = n
  }
  r.ratio = obj.ratio
  r.subject = clean(obj.subject, 90)
  r.note = clean(obj.note, 600)
  if (is(obj.custom))
    for (const k of extensionKeys) if (obj.custom[k] != null) r.custom[k] = readCustom(obj.custom[k])
  return r
}
export function readSaved(obj: unknown): Saved[] {
  if (
    !is(obj) ||
    obj.format !== 'framecue/1' ||
    !Array.isArray(obj.items) ||
    obj.items.length < 1 ||
    obj.items.length > 100
  )
    throw Error('请选用 FrameCue 导出的方案 JSON（最多 100 套）')
  return obj.items.map((s) => {
    if (!is(s) || !clean(s.title)) throw Error('方案缺少名字')
    return { title: clean(s.title, 50), recipe: readRecipe(s.recipe) }
  })
}
export function exportSaved(items: Saved[]) {
  return JSON.stringify({ format: 'framecue/1', items }, null, 2)
}
export function matchingPreset(r: Recipe) {
  if (Object.keys(r.custom).length || r.subject) return -1
  return presets.findIndex((_, i) => {
    const p = fromPreset(i).parts
    return keys.every((k) => r.parts[k] === p[k])
  })
}
export function matchingPose(r: Recipe) {
  return r.custom.pose ? -1 : poses.findIndex((p) => actionParts.every((k) => r.parts[k] === p.parts[k]))
}
export function option(r: Recipe, k: Part) {
  return r.custom[k as Extend] || fields[k][r.parts[k]]
}
export function titleFor(r: Recipe) {
  const i = matchingPreset(r)
  return i < 0 ? [option(r, 'scene').name, option(r, 'outfit').name].join(' · ') : presets[i].name
}
export function change(r: Recipe, values: Partial<Parts>, locks: Set<Lock> = new Set()) {
  const n = structuredClone(r)
  for (const k of keys) {
    if (locks.has(k) || values[k] === undefined) continue
    n.parts[k] = values[k]!
    delete n.custom[k as Extend]
    if ((actionParts as readonly string[]).includes(k)) delete n.custom.pose
  }
  return n
}
export function applyPose(r: Recipe, i: number, locks = new Set<Lock>()) {
  const p = poses[i]
  const c = change(r, p.parts, locks)
  if (!locks.has('frame') && [2, 3, 4, 8, 9].includes(p.parts.legs)) c.parts.frame = 1
  return c
}
export function useProp(r: Recipe, i: number, locks = new Set<Lock>()) {
  const grip = (v: number) => [6, 7, 14].includes(v)
  const [a, b] = propArms[i]
  return change(
    r,
    {
      prop: i,
      left: i || grip(r.parts.left) ? a : r.parts.left,
      right: i || grip(r.parts.right) ? b : r.parts.right,
    },
    locks,
  )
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
        ([2, 3, 6, 7].includes(p.prop) && !arms.includes(6)) ||
        ([2, 6, 7].includes(p.prop) && arms.every((x) => [6, 7, 14].includes(x))))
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
  if ([2, 3, 4, 8, 9].includes(p.legs) && p.frame !== 1)
    add('动作超出取景范围', '想看清脚步和重心，可改成全身取景。', { frame: 1 })
  else if (p.frame === 3 && (p.prop || arms.some((v) => [2, 3, 5, 11, 14].includes(v))))
    add('手部可能出画', '拉远到半身能更清楚地看到手势和道具。', { frame: 0 })
  if (p.scene === 2 && p.light !== 2 && !r.custom.scene)
    add('统一夜景光线', '当前场景是雨夜，建议用蓝调夜灯保留街面的反光。', { light: 2 })
  else if (!r.custom.scene && p.light === 2 && p.scene !== 2)
    add('核对光源', '所选场景是日间，建议采用场景自带的照明。', { light: p.scene })
  if (p.frame !== 1 && arms.includes(10) && [0, 1, 3].includes(r.ratio))
    add('画幅可能切到手', '展臂需要横向空间，改成全身景别可以保留更多手部细节。', { frame: 1 })
  return out
}
export function fixSome(r: Recipe, locks: Set<Lock>, one?: Fix): Recipe {
  let n = r
  for (let j = 0; j < 8; j++) {
    const suggestion =
      one || problems(n).find((f) => Object.keys(f.changes).every((k) => !locks.has(k as Part)))
    if (!suggestion || Object.keys(suggestion.changes).some((k) => locks.has(k as Part))) break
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
    hair: rng() > 0.3 ? i : pick(6),
    outfit: pick(6),
    build: pick(4),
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
  if (locks.has('scene') && !locks.has('light')) values.light = r.parts.scene
  if (r.custom.pose && actionParts.some((k) => locks.has(k)))
    for (const k of actionParts) values[k] = r.parts[k]
  const n = change(r, values, locks)
  if (r.custom.pose && actionParts.some((k) => locks.has(k))) n.custom.pose = { ...r.custom.pose }
  if (!locks.has('ratio')) n.ratio = pick(ratios.length)
  return fixSome(n, locks)
}
export function diff(a: Recipe, b: Recipe) {
  const out = keys
    .filter((k) => a.parts[k] !== b.parts[k] || option(a, k).zh !== option(b, k).zh)
    .map((k) => partNames[k])
  if (a.custom.pose?.zh !== b.custom.pose?.zh) out.push('动作图卡')
  if (a.ratio !== b.ratio) out.push('画幅')
  if (a.subject !== b.subject) out.push('主体')
  if (a.note !== b.note) out.push('补充描述')
  return out
}

export type Prompt = {
  blocks: { name: string; text: string }[]
  positive: string
  negative: string
  extraLanguage: boolean
}
function cut(v: string) {
  return v.trim().replace(/[\s。，,.！!]+$/, '')
}
export function prompt(r: Recipe, lang: Language = 'zh'): Prompt {
  const p = r.parts,
    zh = lang === 'zh',
    tags = lang === 'sd'
  const txt = (k: Part) => {
    const a = option(r, k)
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
  const subject = r.subject.trim() || (zh ? defaultSubject : defaultEn)
  const person = section('人物', subject, txt('face'), txt('hair'), txt('mood'), txt('build'))
  const wardrobe = section('服饰', txt('outfit'))
  const movement = [txt('head'), txt('torso')]
  const arm = (side: 'left' | 'right') => {
    const h = p[side],
      dir = side === 'left' ? '画面左侧' : '画面右侧',
      prefix = zh ? dir : `on the ${side} of the image, `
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
            ][p.prop]
          : 'palm supporting the lower edge')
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
    else if (p.left === p.right) movement.push((zh ? '两侧均为' : 'on both sides, ') + txt('left'))
    else movement.push(arm('left'), arm('right'))
    if (p.prop) movement.push(txt('prop'))
    if (p.frame === 1 || p.frame === 2) movement.push(txt('legs'))
    else if ([5, 6, 7].includes(p.legs))
      movement.push(zh ? '身体稳稳坐在椅面上' : 'sitting with weight supported by a seat')
  } else {
    if ([1, 4, 12, 13].includes(p.left)) movement.push(arm('left'))
    if ([1, 4, 12, 13].includes(p.right)) movement.push(arm('right'))
  }
  const custom = r.custom.pose
  const action = section(
    '动作',
    ...(custom ? [!zh && custom.en ? custom.en : custom.zh] : tags ? [poseTags(p)] : movement),
  )
  const scene = section('环境', txt('scene'), txt('light'))
  const ratio = ratios[r.ratio]
  const camera = tags
    ? section('镜头', cameraTags(p, r.ratio))
    : section(
        '镜头',
        txt('style'),
        txt('angle'),
        txt('frame'),
        zh ? ratio + ' 画幅' : ratio + ' aspect ratio',
        zh
          ? '单幅画面，背景简洁，无文字或界面元素'
          : 'single composition, uncluttered background, no text or UI',
      )
  const blocks = [person, wardrobe, action, scene, camera]
  if (r.note.trim()) blocks.push(section('补充', r.note.trim()))
  const negative = (
    zh
      ? [
          '多余人物',
          '肢体重复',
          '手指粘连',
          '手腕错位',
          ...(p.prop ? ['道具悬浮', '手指穿过物体'] : []),
          ...(p.frame === 1 ? ['脚部出画', '裁断鞋底'] : []),
          ...(p.style === 4 ? ['油亮塑料质感'] : ['过度磨皮', '蜡像皮肤', '锐化光晕']),
          '水印',
          '乱码文字',
          '应用界面',
          '拼图边框',
        ]
      : [
          'extra people',
          'duplicate limbs',
          'fused fingers',
          'dislocated wrists',
          ...(p.prop ? ['floating props', 'fingers clipping through objects'] : []),
          ...(p.frame === 1 ? ['cropped feet', 'cut off shoes'] : []),
          ...(p.style === 4
            ? ['glossy plastic texture']
            : ['over-smoothed skin', 'waxy skin', 'sharpening halos']),
          'watermark',
          'gibberish text',
          'mobile UI',
          'collage',
        ]
  ).join(zh ? '、' : ', ')
  const extraLanguage =
    !zh &&
    ([r.note, r.subject].some((v) => /[\u4e00-\u9fff]/.test(v)) ||
      Object.values(r.custom).some((a) => !a.en))
  const positive = blocks.map((b) => b.text).join(tags ? ', ' : zh ? '' : ' ')
  return { blocks, positive, negative, extraLanguage }
}
export function textExport(r: Recipe, lang: Language) {
  const { positive, negative } = prompt(r, lang)
  return positive + '\n\n' + (lang === 'zh' ? '负面提示词' : 'Negative prompt') + '\n' + negative + '\n'
}
