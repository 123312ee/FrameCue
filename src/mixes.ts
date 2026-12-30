import { isStudy, useCast, studyFrame, studyScene } from './phone.ts'
import editorials from '../art/editorials.json' with { type: 'json' }
import { fromPreset, change, type Recipe } from './engine.ts'
import {
  designFor,
  pieceFor,
  slotEdit,
  currentCloset,
  changeCloset,
  emptyCloset,
  type Closet,
  type ClosetSlot,
  type Piece,
} from './closet.ts'
import { isEveningId } from './closet-catalog.ts'
import { applyRigPreset, eveningPoses, rigPresets } from './rig-presets.ts'
import { catalog } from './library.ts'
import { placeEntries } from './places.ts'
import { selectEntry } from './packs.ts'
import { sections, resetPart, setDials, isArm, requireFreeAnkles, type RigPart } from './rig-edits.ts'
import { withEdits, baseline } from './rig-import.ts'
import { poseRig, type V, dot, add, sub, apply } from './pose3d-rig.ts'
import { chain, moveEnd, setPole } from './rig-solve.ts'

export const zones = { face: '人物', outfit: '穿搭', pose: '动作', scene: '场景' }
export type Zone = keyof typeof zones
export type Locks = Set<Zone>
export const regionNames = {
  face: '头部',
  body: '躯干',
  leftArm: '左臂',
  rightArm: '右臂',
  leftLeg: '左腿',
  rightLeg: '右腿',
} satisfies Record<RigPart, string>
export type Target = 'all' | RigPart | RigPart[]
export function targetLabel(t: Target) {
  return t === 'all' ? '全身' : (Array.isArray(t) ? t : [t]).map((k) => regionNames[k]).join('、')
}
export function restricted(r: Recipe) {
  return (
    !!r.custom.pose?.code.startsWith('FC2-E') ||
    Object.values(r.closet?.pieces ?? {}).some((p) => isEveningId(p?.id))
  )
}

// Pose offsets refer to different neutral stances. Transfer a limb in its
// shoulder/hip frame, then solve its elbow/knee around the new reach axis.
export function borrow(current: Recipe, source: Recipe, part: Target): Recipe {
  if (part === 'all') {
    requireFreeAnkles(current)
    return source
  }
  if (Array.isArray(part)) {
    if (!part.length) throw Error('请至少选择一个部位')
    // Set torso axes first, before solving the arms, regardless of click order.
    return sections.reduce((r, k) => (part.includes(k) ? borrow(r, source, k) : r), current)
  }
  if (current.rig?.[part]?.locked) throw Error('先解锁这条腿，再套用动作')
  if (part === 'face' || part === 'body') {
    const field = part === 'face' ? 'head' : 'torso'
    const next = structuredClone(current)
    next.parts[field] = source.parts[field]
    if (part === 'face' && next.custom.pose) next.custom.pose.headEdited = true
    return withEdits(next, setDials(resetPart(current.rig, part), part, source.rig?.[part] ?? {}))
  }
  const donor = poseRig(source)
  const [a, b, c] = chain(donor, part)
  const dials = { ...source.rig?.[part] }
  delete dials.locked
  const edit = setDials(resetPart(current.rig, part), part, { ...dials, dx: 0, dy: 0, dz: 0, twist: 0 })
  const r = withEdits(current, edit),
    target = poseRig(r)
  const origin = chain(target, part)[0]
  const at = (v: V) => {
    const d = sub(v, a)
    if (!isArm(part)) return add(origin, d)
    const [x, y, z] = donor.body
    return add(origin, apply(target.body, [dot(d, x), dot(d, y), dot(d, z)]))
  }
  const arm = moveEnd(edit, part, baseline(r, part), at(c))
  const reach = chain(poseRig(withEdits(r, arm)), part)
  return withEdits(r, setPole(arm, part, reach, at(b)))
}

export function swapPiece(r: Recipe, slot: ClosetSlot, p?: Piece, layer = false): Recipe {
  let c = currentCloset(r)
  if (c.locks.includes(slot)) throw Error('这件单品已锁定，请先点锁图标')
  if (p && !layer) {
    if (slot === 'dress' && c.locks.some((k) => ['top', 'bottom'].includes(k) && c.pieces[k]))
      throw Error('上衣或下装已锁定，可开启叠穿')
    if ((slot === 'top' || slot === 'bottom') && c.pieces.dress) {
      if (c.locks.includes('dress')) throw Error('连身款已锁定，可开启叠穿')
      c = slotEdit(c, 'dress')
      if (slot === 'top' && !c.pieces.bottom) c = slotEdit(c, 'bottom', pieceFor('day13'))
      if (slot === 'bottom' && !c.pieces.top) c = slotEdit(c, 'top', pieceFor('day01'))
    }
  }
  return changeCloset(r, slotEdit(c, slot, p, layer))
}
export function respectPins(current: Recipe, next: Recipe) {
  const old = current.closet
  if (!old?.locks.length) return next
  let c = currentCloset(next)
  if (old.locks.includes('dress') && old.pieces.dress) {
    delete c.pieces.top
    delete c.pieces.bottom
  }
  if (old.locks.some((k) => ['top', 'bottom'].includes(k) && old.pieces[k]) && c.pieces.dress) {
    delete c.pieces.dress
    c.pieces.top = old.pieces.top ?? pieceFor('day01')
    c.pieces.bottom = old.pieces.bottom ?? pieceFor('day13')
  }
  for (const k of old.locks) c = slotEdit(c, k, old.pieces[k], true)
  c.locks = [...old.locks]
  return changeCloset(next, c)
}

export type Capsule = { name: string; closet: Closet; pose: string; place: string; night: boolean }
function set(name: string, pose: string, place: string, ids: number[], night = true): Capsule {
  let closet = emptyCloset()
  for (const n of ids) {
    const p = pieceFor((night ? 'eve' : 'day') + String(n).padStart(2, '0'))
    const slot = designFor(p).slot
    if (closet.pieces[slot]) throw Error('套装部位重复 ' + name)
    closet = slotEdit(closet, slot, p, true)
  }
  return { name, closet, pose, place, night }
}

// Each outfit has independent garments, a compatible setting, and a full rig.
export const eveningLooks = [
  set('夜兰薄纱', 'EV01', 'R01', [1, 21, 63, 75, 83, 93, 97]),
  set('波尔多之夜', 'EW01', 'R10', [2, 22, 56, 65, 76, 86, 94]),
  set('白茶晨光', 'EX01', 'SE004', [3, 23, 64, 77, 85, 95]),
  set('孔雀石', 'EV04', 'R06', [4, 24, 62, 66, 82, 91]),
  set('金色时刻', 'EW03', 'R04', [5, 25, 66, 79, 87, 96, 98]),
  set('芍药花结', 'EX06', 'R03', [6, 26, 57, 74, 85]),
  set('松石绒影', 'EV05', 'R08', [7, 27, 70, 82, 89]),
  set('雾银交颈', 'EV08', 'R07', [8, 28, 58, 69, 79, 84]),
  set('红梨锦缎', 'EW09', 'SE002', [9, 29, 65, 76, 83, 100]),
  set('珍珠晨衣', 'EW02', 'R05', [10, 30, 64, 77, 85]),
  set('漆光午夜', 'EV06', 'SE065', [11, 31, 61, 68, 78, 90]),
  set('水晶紫藤', 'EX02', 'R12', [12, 32, 60, 71, 79, 92]),
  set('天鹅绒侧影', 'EW05', 'R11', [13, 33, 75, 91, 98]),
  set('星尘流光', 'EV07', 'R07', [14, 34, 79, 84, 96]),
  set('暗红微光', 'EV03', 'R10', [15, 35, 61, 81, 87]),
  set('丝带落日', 'EX07', 'R01', [16, 36, 82, 86, 98]),
  set('蔷薇耳语', 'EW07', 'R04', [17, 37, 77, 84, 99]),
  set('烟紫摇滚', 'EV09', 'R02', [18, 38, 67, 75, 83]),
  set('祖母绿', 'EW04', 'R06', [19, 39, 70, 80, 91]),
  set('银影红裙', 'EV10', 'R08', [20, 40, 72, 79, 84]),
  set('蕾丝花窗', 'EW06', 'R10', [41, 55, 63, 75, 90, 93]),
  set('赤霞颈线', 'EV02', 'SE002', [42, 65, 76, 86, 94]),
  set('白瓷珠帘', 'EX03', 'R03', [43, 64, 77, 88, 95]),
  set('星网剪影', 'EX05', 'SE065', [44, 70, 78, 97]),
  set('深绿低背', 'EX04', 'R09', [45, 72, 82, 89]),
  set('银镜月弧', 'EW10', 'R05', [46, 69, 79, 84]),
  set('紫藤初醒', 'EX08', 'SE004', [47, 60, 71, 92]),
  set('蜜桃香气', 'EX09', 'SE005', [48, 74, 85]),
  set('暮色红绸', 'EW08', 'R12', [49, 65, 76, 83, 97]),
  set('黑绒爵士', 'EW09', 'R10', [50, 67, 75, 85, 98]),
  set('深海珠光', 'EX10', 'R01', [51, 72, 82, 89]),
  set('斜阳香槟', 'EV05', 'R11', [52, 66, 82, 87]),
  set('白纱花瓣', 'EV07', 'R01', [53, 64, 77, 88]),
  set('午夜兰花', 'EW01', 'SE002', [54, 73, 80, 85]),
  set('金雀花簇', 'EY01', 'R01', [101, 113, 142, 154, 160]),
  set('浅湾蝶影', 'EY02', 'R05', [102, 114, 148, 155, 157]),
  set('雨后松林', 'EY03', 'SE004', [103, 115, 146, 153]),
  set('琥珀双环', 'EY04', 'SE005', [104, 116, 142, 154]),
  set('紫藤花窗', 'EY05', 'R01', [105, 117, 141, 155, 157]),
  set('巧克力绸结', 'EY06', 'R05', [106, 118, 145, 154]),
  set('浅蓝晨雾', 'EZ01', 'R01', [107, 119, 147, 155]),
  set('莓果软糖', 'EZ02', 'SE004', [108, 120, 156, 158]),
  set('天鹅绒午梦', 'EZ03', 'R12', [125, 145, 153]),
  set('银杏初秋', 'EZ04', 'R01', [126, 142, 154, 160]),
  set('翠鸟展翼', 'EZ05', 'R05', [127, 143, 159]),
  set('雾色霜花', 'EZ06', 'SE004', [128, 141, 155, 157]),
  set('烛光露珠', 'EU01', 'R07', [109, 121, 149, 155, 160]),
  set('蜜糖烤梨', 'EU02', 'R12', [110, 122, 150, 154]),
  set('白蕾丝蓝调', 'EU03', 'R08', [111, 123, 142, 150, 153, 157]),
  set('桃紫剪影', 'EU04', 'R04', [112, 124, 149, 156]),
  set('银绸映月', 'EU05', 'R01', [129, 148, 155, 160]),
  set('樱果露台', 'EU06', 'R10', [130, 144, 149, 153, 159]),
  set('熔金晚宴', 'EV04', 'R02', [132, 146, 150, 155, 160]),
  set('紫葡萄气泡', 'EW07', 'R11', [133, 145, 152, 154, 159]),
  ...editorials.map((e) => set(e.name, e.pose, e.place, e.items)),
]
export const dayLooks = [
  set('海风汽水', 'AB01', 'BS0', [1, 13, 37, 45, 50, 56, 60], false),
  set('沙丘漂流', 'AA02', 'BS0', [2, 14, 42, 55, 57, 65, 66], false),
  set('影厅散场', 'AA03', 'R08', [3, 15, 43, 51, 58, 61, 69], false),
  set('露台早茶', 'AA04', 'SE007', [4, 16, 39, 49, 53, 59, 65], false),
  set('午后远足', 'AA05', 'BS2', [5, 17, 47, 54, 62, 67], false),
  set('草木挥拍', 'AA06', 'BS3', [6, 18, 45, 50, 67], false),
  set('花市剪影', 'AA07', 'BS4', [7, 19, 46, 52, 61, 64], false),
  set('潮汐信笺', 'AA08', 'R07', [8, 20, 55, 56, 68], false),
  set('丝缎秋信', 'AA09', 'R06', [9, 21, 44, 48, 53, 63], false),
  set('拱廊假日', 'AA10', 'R08', [10, 22, 40, 51, 59, 69], false),
  set('街头咖啡', 'AB02', 'SE008', [11, 23, 41, 45, 54, 62], false),
  set('青花回廊', 'AB03', 'BS5', [12, 24, 55, 64, 70], false),
  set('窗边清晨', 'AB04', 'R01', [25, 52, 59, 61], false),
  set('柚子冰茶', 'AB05', 'SE007', [26, 38, 46, 50, 60], false),
  set('晴窗书页', 'AB06', 'SE001', [27, 53, 56, 63], false),
  set('花园午后', 'AB07', 'BS4', [28, 55, 57, 66], false),
  set('盛夏影院', 'AB08', 'SE002', [29, 39, 51, 59, 64], false),
  set('竹影长廊', 'AB09', 'BS5', [30, 52, 65, 68], false),
  set('果岭白线', 'AB10', 'BS3', [31, 45, 54, 67], false),
  set('木作展室', 'AA03', 'R05', [32, 42, 55, 58, 60], false),
  set('夜幕港湾', 'AA05', 'R07', [33, 51, 56, 61], false),
  set('老城脚步', 'AA01', 'R08', [34, 43, 53, 62, 63], false),
  set('银河晚宴', 'AB02', 'SE065', [35, 55, 59, 65], false),
  set('暮紫倒影', 'AB06', 'R02', [36, 51, 64, 68], false),
  set('青柚汽水', 'AA01', 'BS3', [71, 79, 101, 105, 109], false),
  set('安静书房', 'AB05', 'R01', [72, 80, 96, 102, 108], false),
  set('帆影天光', 'AB03', 'BS0', [73, 81, 101, 106, 107], false),
  set('山茶红叶', 'AA09', 'BS4', [74, 82, 103, 110], false),
  set('向阳奔跑', 'AA06', 'BS3', [75, 83, 45, 50, 107], false),
  set('暮色列车', 'AB01', 'R08', [76, 84, 95, 103, 106], false),
  set('街角买花', 'AA03', 'BS4', [77, 85, 104, 105, 109], false),
  set('堤岸看海', 'AB02', 'BS0', [78, 86, 98, 101, 107], false),
  set('黄昏麦田', 'AB10', 'BS4', [87, 96, 102, 108], false),
  set('青草小径', 'AA10', 'BS3', [91, 101, 105, 109], false),
  set('银竹回廊', 'AB06', 'BS5', [90, 104, 110], false),
  set('石滩日记', 'AB08', 'BS0', [93, 100, 101, 107], false),
]
export function wearing(r: Recipe, look: Capsule) {
  const current = r.closet?.pieces,
    items = look.closet.pieces
  return (
    !!current &&
    Object.keys(current).length === Object.keys(items).length &&
    (Object.keys(items) as ClosetSlot[]).every((k) => items[k]?.id === current[k]?.id)
  )
}
export function applyCapsule(r: Recipe, look: Capsule, locks: Locks = new Set(), dressOnly = false) {
  let out = structuredClone(r)
  if (!locks.has('outfit')) out = respectPins(r, changeCloset(out, look.closet))
  if (!dressOnly) {
    const pose = (look.night ? eveningPoses : rigPresets).find((p) => p.id === look.pose)!
    const scene = (look.place.startsWith('PL') ? placeEntries : catalog().entries).find(
      (e) => e.kind === 'scene' && e.data.code === look.place,
    )
    if (!locks.has('pose')) out = applyRigPreset(change(out, { frame: 1 }), pose)
    if (!locks.has('scene') && scene) out = selectEntry(out, scene)
    if (isStudy(look.pose) && !locks.has('pose') && !locks.has('scene')) {
      if (!locks.has('face')) out = useCast(out, look.pose)
      out = change(out, {
        style: 0,
        frame: out.parts.shoes || out.parts.hosiery ? 1 : studyFrame(look.pose),
        angle: pose.parts.angle ?? 0,
      })
      out.environment = { lens: 1, lensFocus: 0, palette: 0, fill: 4 }
      out = studyScene(out, look.pose)
    }
  }
  return out
}
export function firstLook(night: boolean) {
  if (!night) return fromPreset(0)
  const r = change(fromPreset(1), { frame: 1, angle: 0, build: 4, mood: 1, style: 3 })
  return applyCapsule(r, eveningLooks[0])
}
