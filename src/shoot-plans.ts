import type { Recipe } from './engine.ts'
import { readRecipe } from './engine.ts'
import { catalog } from './library.ts'
import { placeEntries } from './places.ts'
import { selectEntry } from './packs.ts'
import { changeCloset, slotEdit } from './closet.ts'
import { designsById } from './closet-catalog.ts'
import { templateById, templateShot, type Portion } from './templates.ts'
import { plans, planById, planRig, currentPlan, type Plan } from './plan-card.ts'
import { type Shot, savedCamera } from './stage.ts'
import { type Locks } from './mixes.ts'
import { camera, projectMesh } from './pose3d-render.ts'
import { poseScene } from './pose3d-scene.ts'
import { clamp } from './rig-vectors.ts'
import { ratios } from './catalog.ts'
import { sections, dials, fingerDials, type Dial } from './rig-edits.ts'
import { frameSize } from './saved-view.ts'

const sceneFor = (p: Plan) =>
  [...catalog().entries, ...placeEntries].find((e) => e.kind === 'scene' && e.data.code === p.scene)!
const clothes = (p: Plan) => p.clothing.map((id) => designsById.get(id)!)
const synonyms = [
  '读书 看书 阅读 捏页 书本',
  '穿高跟鞋 扣鞋带 穿鞋子',
  '背影 拉帘 开窗 帘子',
  '上台阶 游泳池 上楼梯',
  '下台阶 楼梯 下楼梯',
  '绑鞋带 系带 鞋子 脚凳',
  '海边 沙滩 行走 散步',
  '防晒衣 穿外套 披衫',
  '毛巾 擦头发 湿头发',
  '撩发 头发 耳后',
  '转圈 转身 裙子',
  '回眸 开车门 车旁',
  '拉丁 跳舞 裙子',
  '袖扣 袖子 整理衣袖',
  '戴帽子 草帽 回眸',
  '正装 过街 西服 拎包',
  '晚礼服 唱歌 话筒',
]
const phrase = (p: Plan) => [
  p.name,
  p.theme,
  p.focus,
  p.equipment,
  p.zh,
  p.en,
  synonyms[p.id - 1],
  p.code,
  String(p.id).padStart(2, '0'),
  ...p.cameras.flatMap((c) => [c.zh, c.en]),
  sceneFor(p).data.name,
  ...clothes(p).flatMap((x) => [x.name, x.group, x.detail, x.en]),
]
export function matchPlans(text: string) {
  const words = text
    .normalize('NFKC')
    .toLowerCase()
    .split(/[\s,+、]+/)
    .filter(Boolean)
  return plans.filter((p) => {
    const raw = phrase(p).join(' ').normalize('NFKC').toLowerCase()
    return words.every((w) => raw.includes(w))
  })
}
export function planTitle(p: Plan) {
  return {
    scene: sceneFor(p).data.name,
    outfit: clothes(p)
      .map((c) => c.name)
      .join('、'),
  }
}
// Frame from the projected knees, shoulders and actor silhouette. The scene
// geometry (curtains, railings) must not change the subject's size.
export function planView(recipe: Recipe, p: Plan, lens: 0 | 1) {
  const c = p.cameras[lens],
    v = camera(c.yaw, c.pitch)
  if (c.crop === 'none') return savedCamera(recipe, v)
  const [a, b] = ratios[recipe.ratio].split(':').map(Number)
  const { w, h } = frameSize(a, b)
  const { mesh, rig } = poseScene(recipe, true)
  const { project, screen } = projectMesh(mesh, rig, v, w, h)
  let top = h,
    bottom = 0,
    left = w,
    right = 0
  for (let i = 1; i < mesh.bodyEnd * 3; i += 3) {
    top = Math.min(top, screen[i])
    bottom = Math.max(bottom, screen[i])
    left = Math.min(left, screen[i - 1])
    right = Math.max(right, screen[i - 1])
  }
  const shoulder = c.crop === 'shoes'
  if (shoulder) top = Math.min(...rig.arms.map((a) => project(a.shoulder)[1])) - 0.035 * h
  else bottom = Math.max(...rig.legs.map((l) => project(l.knee)[1])) + 0.065 * h
  const margin = 0.065
  v.zoom = clamp(((1 - margin) * h) / (bottom - top), 1, shoulder ? 1.28 : 2.3)
  v.panY = clamp(
    (shoulder ? 1 - margin : margin) - 0.5 - v.zoom * ((shoulder ? bottom : top) / h - 0.5),
    -0.45,
    0.45,
  )
  if (shoulder) {
    v.zoom = Math.min(v.zoom, (0.968 * w) / (right - left))
    v.panY = clamp(-0.575 - v.zoom * (project(rig.head)[1] / h - 0.5), -0.45, 0.45)
  }
  return savedCamera(recipe, v)
}
const fingers: ReadonlySet<Dial> = new Set<Dial>(['shape', ...fingerDials])
// Fitting to the garment and hand silhouette moves the actor even when no body joint
// moved. Recover the prior projected root and scale in standard camera
// coordinates so save/replay, exports and ControlNet use the very same crop.
export function preservePlanView(previous: Shot, r: Recipe) {
  const orbit = previous.orbit,
    old = previous.recipe
  if (
    !orbit ||
    old.ratio !== r.ratio ||
    !currentPlan(old) ||
    old.custom.pose?.code !== r.custom.pose?.code ||
    old.parts.build !== r.parts.build ||
    old.rig?.mirror !== r.rig?.mirror ||
    !currentPlan(r)
  )
    return orbit
  let gesture = false
  for (const part of sections)
    for (const key of dials[part]) {
      if (old.rig?.[part]?.[key] === r.rig?.[part]?.[key]) continue
      if (!fingers.has(key)) return orbit
      gesture = true
    }
  if (!gesture && JSON.stringify(old.closet?.pieces) === JSON.stringify(r.closet?.pieces)) return orbit
  const { view, width: w, height: h } = orbit
  const fit = (recipe: Recipe) => {
    const { mesh, rig } = poseScene(recipe)
    const s = projectMesh(mesh, rig, view, w, h)
    const [x, y] = s.project(rig.root)
    return { scale: s.scale, x: x / w - 0.5, y: y / h - 0.5 }
  }
  const a = fit(old),
    b = fit(r)
  if (a.scale === b.scale && a.x === b.x && a.y === b.y) return orbit
  const k = a.scale / b.scale
  const zoom = view.zoom * k,
    panX = a.x - (b.x - view.panX) * k,
    panY = a.y - (b.y - view.panY) * k
  if (!(zoom >= 0.55 && zoom <= 3 && Math.abs(panX) <= 0.45 && Math.abs(panY) <= 0.45)) return orbit
  return { ...orbit, view: { ...view, zoom, panX, panY } }
}
export function planShot(
  id: number,
  lens: 0 | 1 = 0,
  previous?: Shot,
  locks: Locks = new Set(),
  part: Portion = 'all',
): Shot {
  const p = planById(id),
    seed = templateById(p.source)!
  const template = { ...seed, clothing: clothes(p), scene: sceneFor(p), variation: 1, ratio: 0 }
  const work = templateShot(template, previous, locks, part)
  let r = work.recipe
  if (
    p.id === 13 &&
    (part === 'all' || part === 'outfit') &&
    !locks.has('outfit') &&
    !r.closet?.locks.includes('bottom') &&
    r.closet?.pieces.bottom?.id === 'b221'
  ) {
    r = changeCloset(r, slotEdit(r.closet, 'bottom', { ...r.closet.pieces.bottom, length: 'midi' }))
  }
  if (part === 'all' && !locks.has('face') && p.hair) {
    r = selectEntry(r, catalog().entries.find((e) => e.kind === 'hair' && e.data.code === p.hair)!)
  }
  if ((part === 'all' || part === 'scene') && !locks.has('scene')) {
    delete r.accents
    delete r.environment
    if (p.id === 3 && r.custom.scene) {
      r.custom.scene = {
        ...r.custom.scene,
        en: r.custom.scene.en?.replace(/a sheer curtain/i, 'a pair of sheer curtains'),
      }
    }
  }
  if ((part !== 'all' && part !== 'pose') || locks.has('pose')) {
    const recipe = readRecipe(r)
    const compensate =
      previous && (part === 'outfit' || (part === 'all' && locks.has('face') && !locks.has('outfit')))
    return { recipe, orbit: compensate ? preservePlanView(previous, recipe) : work.orbit }
  }
  const seated = p.parts.legs === 5 || p.parts.legs === 6
  const stance = seated ? '坐在座面上' : '站立'
  r.custom.pose = { code: p.code, name: p.name, zh: stance, bodyZh: stance }
  if (seated) r.custom.pose.requires = ['seat']
  r.parts = { ...r.parts, ...p.parts }
  r.rig = structuredClone(planRig(p, r.parts.build))
  delete r.propName
  const recipe = readRecipe(r)
  return { recipe, orbit: planView(recipe, p, lens) }
}
