import cues from '../art/phone-cues.json' with { type: 'json' }
import fashionPoses from '../art/evening-stances.json' with { type: 'json' }
import regularPoses from '../art/stances.json' with { type: 'json' }
// Original staging notes for FrameCue. Each row is an authored relationship
// between the feet, both anatomical arms, the spine and the line of sight.
// Targets are based on anatomical landmarks, not fixed pixel coordinates.
import type { Recipe, Custom, Language } from './engine.ts'
import { axes, apply } from './rig-vectors.ts'
import {
  sections,
  mirrorEdits,
  dials,
  readRigEdits,
  requireFreeAnkles,
  type Dials,
  type RigEdits,
} from './rig-edits.ts'
import { handPresets } from './rig-hand-presets.ts'
import { editedMotion } from './rig-motion.ts'
import { studyItem, studyProp } from './study-props.ts'
import type { Point } from './observations.ts'
import { studyInShot } from './pose3d-still-view.ts'
import { matchesTemplateTurn, usesTurnCamera } from './template-turn.ts'
export { handPresets, applyHandPreset, type HandPreset } from './rig-hand-presets.ts'

type Stance = { legs: number; core?: Dials; rightLeg?: Dials; leftLeg?: Dials; mode?: string }
// prettier-ignore
const stances={
 plain:{legs:0},
 together:{legs:0,leftLeg:{dx:-9,yaw:-4},rightLeg:{dx:1,yaw:4}},
 tap:{legs:0,leftLeg:{dx:6,dz:16,tilt:19,yaw:18},core:{shift:-3,sink:1}},
 lead:{legs:0,rightLeg:{dx:-9,dz:17,tilt:10,yaw:-13},core:{shift:4,sink:1}},
 drift:{legs:0,core:{sink:4,shift:-5,hipRoll:2},leftLeg:{dx:12,yaw:16}},
 quarter:{legs:0,core:{sink:2,pelvis:21,shift:2},rightLeg:{dz:11,dx:-4,yaw:23},leftLeg:{yaw:21,dz:-4}},
 cross:{legs:1},
 ankle:{legs:1,leftLeg:{dx:4,dz:-6,tilt:-14,yaw:-9},core:{sink:1}},
 point:{legs:1,leftLeg:{dx:-7,dz:6,tilt:14,yaw:9},core:{shift:-2,sink:1}},
 walk:{legs:2},
 step:{legs:2,rightLeg:{dz:-7,dx:2,tilt:5},leftLeg:{dz:8,tilt:-8},core:{shift:-2}},
 longStep:{legs:2,core:{sink:4,sway:6},rightLeg:{dz:7,dx:-6,yaw:-3},leftLeg:{dz:-4,tilt:7}},
 turn:{legs:2,rightLeg:{dx:14,dz:-4,yaw:36},leftLeg:{dx:-12,dz:7,yaw:19},core:{pelvis:32,sink:1}},
 crouch:{legs:3},
 spring:{legs:3,core:{sink:10,shift:-3},leftLeg:{dx:6,twist:12,yaw:23},rightLeg:{yaw:-15,twist:-7}},
 skater:{legs:3,core:{sink:6,shift:12},rightLeg:{dx:-21,tilt:21,dz:-10,yaw:-15},leftLeg:{dx:6,dz:15,yaw:18}},
 bend:{legs:3,core:{sink:8,shift:-11},leftLeg:{dx:16,dz:-14,yaw:19},rightLeg:{dx:-8,dz:16,yaw:-19}},
 lift:{legs:4},
 kick:{legs:4,leftLeg:{dx:-4,dy:17,dz:6,tilt:-8},core:{shift:-4}},
 curl:{legs:4,leftLeg:{dx:-13,dy:7,dz:-1,tilt:18,yaw:13},core:{shift:-2}},
 arabesque:{legs:4,leftLeg:{dx:3,dy:10,dz:-21,tilt:16,yaw:8},core:{sink:2,shift:-4,sway:6}},
 balance:{legs:4,leftLeg:{dx:3,dy:21,dz:32,twist:27,tilt:-16},core:{shift:-4}},
 sideLift:{legs:4,leftLeg:{dx:40,dy:9,dz:34,twist:35,yaw:29,tilt:-11},core:{shift:-4}},
 seated:{legs:5},
 apart:{legs:5,rightLeg:{dx:-10,dz:5,yaw:-14},leftLeg:{dx:11,dz:9,yaw:6}},
 extend:{legs:5,leftLeg:{dx:14,dz:25,tilt:-12,yaw:14},rightLeg:{dx:-5,dz:-11,tilt:13}},
 fold:{legs:5,leftLeg:{dx:-13,dz:7,tilt:23},rightLeg:{dx:-3,dz:-4}},
 perch:{legs:5,leftLeg:{dx:3,dz:-19,tilt:32},rightLeg:{dx:1,dz:-13,tilt:21}},
 angled:{legs:6},
 crossedSeat:{legs:7},
 run:{legs:8},
 dash:{legs:8,core:{sink:5,sway:8},rightLeg:{dx:-7,dz:-6,tilt:6},leftLeg:{dx:-6,dz:19,dy:10,tilt:-23}},
 kneeUp:{legs:8,core:{shift:-5,sway:3},rightLeg:{dz:25,tilt:-35,dy:-8},leftLeg:{dy:13,dz:16,tilt:-13}},
 wide:{legs:9},
 stride:{legs:9,core:{shift:5,sink:4,pelvis:13},rightLeg:{dx:-8,dz:8,yaw:-7},leftLeg:{dx:4,dz:-11,yaw:14}},
 stance:{legs:9,core:{shift:-9,sink:9},leftLeg:{dx:14,dz:-10,yaw:21},rightLeg:{dx:-5,yaw:-15}},
 lean:{legs:9,core:{sink:4,shift:10,hipRoll:-3},rightLeg:{dx:-8,tilt:12,yaw:-10}},
 supine:{legs:5,mode:'仰卧'},
 drawn:{legs:5,mode:'仰卧，曲起一膝',leftLeg:{dz:-29,dy:4,twist:12,tilt:15}},
 prone:{legs:5,mode:'俯卧，屈膝抬起小腿'},
 proneFold:{legs:5,mode:'俯卧，双脚靠近',rightLeg:{dx:6,dz:-10},leftLeg:{dx:-6,dy:-3,dz:8}},
 sidelong:{legs:5,mode:'侧卧'},
 sideBend:{legs:5,mode:'侧卧微屈膝',rightLeg:{dx:19,dz:11,twist:-8}},
 floor:{legs:5,mode:'盘腿席地坐'},
 mat:{legs:5,mode:'坐在地面，双脚伸向斜前方'},
 bentFloor:{legs:5,mode:'坐在地面，双膝屈起'},
 sideFloor:{legs:5,mode:'坐在地面，双腿折向一侧'},
 kneel:{legs:5,mode:'双膝跪地，重心坐向脚跟'},
 upright:{legs:5,mode:'双膝跪直'},
 lunge:{legs:5,mode:'单膝跪地，另一腿屈膝支撑'},
 squat:{legs:5,mode:'蹲下，双腿分开保持平衡'},
} satisfies Record<string,Stance>

// A forearm mark records horizontal reach away from the torso, height,
// front-back displacement, elbow swivel and three wrist adjustments.
// The same cue on the opposite arm is interpreted in its own local frame.
type ArmMark = [
  base: number,
  hand?: string,
  out?: number,
  up?: number,
  front?: number,
  swivel?: number,
  flex?: number,
  turn?: number,
  bank?: number,
]
// prettier-ignore
const marks={
 rest:[0], soft:[0,'N01',1,2,2], long:[0,'N02',2,1,-3], flare:[0,'L02',12,6,7,-11,6],
 trail:[0,'N03',6,7,-16,-6,-15], sweep:[0,'L08',16,9,16,9,-19,4], hip:[3], pocket:[2],
 belt:[3,'B09',2,-1,5], hem:[2,'B01',2,-4,7,8], seam:[2,'N05',4,-4,3], skirt:[2,'B07',9,-4,8,-5],
 tuck:[2,'B08',4,-1,5], back:[8], hidden:[8,'N10',7,1,-5], behind:[8,'N01',14,3,-2,9],
 ear:[1], temple:[1,'H09',2,1,3], comb:[1,'H01',2,4,4], brush:[1,'H02',3,3,1],
 hair:[1,'H03',2,8,-6,9,-8], strand:[1,'H04',5,-1,8], nape:[1,'H10',3,0,-11,10,-9],
 crown:[1,'N09',1,13,-3,20,4], pin:[1,'H05',4,6,-4], lobe:[1,'H06',4,2,2],
 cheek:[12], blush:[12,'H08',3,1,4], chin:[12,'C08',-3,-3,6,-7,9], jaw:[12,'H07',0,-4,5],
 lip:[12,'F09',-4,-1,7,2,-7], laugh:[12,'F10',-2,1,8,0,7], flower:[12,'F07',7,-4,6,12,9],
 point:[4,'P01',-7,-8,-3,4], highPoint:[4,'P09',4,10,-9,5,4],
 wave:[4,'W02'], salute:[4,'W08',-14,6,-4,21,5,-28,-27], open:[4,'W01',4,-3,-3],
 hello:[4,'W03',-5,1,-4,4,1,7,-12], flutter:[4,'W04',8,5,-5,9,-4,18,6],
 peace:[4,'D02',-12,-5,-8,11,5,7,5], miniV:[4,'F04',-15,-9,-5,8,6,2,-8],
 heart:[4,'F01',-9,-12,-3,9,8,-12], ok:[4,'F02',-13,-1,-8,0,3,4,-8],
 stop:[4,'W05',0,-8,10,-12,6], lens:[4,'F03',-14,5,-5,12,3,-4,-2],
 mask:[4,'W09',-23,0,-5,18,1,-6,-9], claw:[4,'F06',-8,-5,-7,15,19],
 call:[4,'D06',-13,-4,-14,4,0,-21], fist:[4,'S02',-4,-9,-8], bent:[4,'S03',-1,-16,4,-11,8,11,6],
 guard:[4,'S01',-14,-12,-2,4,13,11,4], fan:[4,'L02',10,1,-11,10,-23,27,-12],
 count:[4,'D03',-8,-8,-6,7], thumb:[4,'P04',-5,-11,7,-4,3,-19], ring:[4,'M01',-3,-1,-11,7,7,26],
 fold:[5], across:[5,'N09',2,3,3,9], elbow:[5,'N03',-6,-2,2,6],
 waist:[5,'N10',-11,-1,1,-6], line:[5,'L09',-1,12,8,5,11],
 hug:[13], collar:[13,'B03',-5,-5,6,5], scarf:[13,'B06',-8,-8,9,8], chest:[13,'N02',-8,-8,6,1],
 neck:[13,'N03',-3,4,4,-3], shoulder:[13,'N03',1,0,6,8], opposite:[13,'P09',4,-8,10,9,8],
 sky:[9], reach:[9,'L05',-8,-2,4,16,14], arch:[9,'L08',-20,-8,7,33,24,14,-26],
 over:[9,'W07',9,-4,0,7], diagonal:[9,'L02',17,-10,5,14,-12], top:[9,'P01',-9,0,-2],
 frame:[9,'L10',-25,-17,7,21,32,7,-31], high:[9,'S01',-1,-3,7,-15],
 side:[10], float:[10,'N05',-4,-8,4,5,14], near:[10,'P01',-5,4,8,0,0,3],
 plane:[10,'W05',-3,2,0,-3,-4], down:[10,'L07',-9,-22,6,-7,9,8,-11],
 wing:[10,'L03',-7,15,8,8,15], diagonalLow:[10,'L08',-16,-28,3,5,-6],
 invite:[10,'C10',-14,-12,29,-18,4,35,9], show:[10,'C01',-25,-10,26,-13,-8,69],
 push:[10,'S06',-26,-4,41,1,-8,53], waveLow:[10,'W10',-12,-11,19,8,9,13],
 knee:[11], thigh:[11,'N02',2,1,-11,-6,3], lap:[11,'N10',-3,3,-6], loose:[11,'N03',4,-2,1],
 midThigh:[11,'N02',2,6,-11,-6,3], upperLap:[11,'N10',-3,7,-6], nearKnee:[11,'N10',2,5,-6],
 grip:[6], cradle:[7], offer:[14],
 liftBag:[11,'G04'], pullBook:[10,'T09',-26,-4,41,1,-8,53],
 hanger:[10,'G10',-25,-10,26,-13,-8,69], lipstick:[12,'G02',-4,-1,7,2,-7],
 towelUp:[4,'B06',10,1,-11,10,-23,27,-12], towelDown:[4,'B06',-1,-16,4,-11,8,11,6],
} satisfies Record<string,ArmMark>

type Facing = [yaw: number, tilt: number, roll: number]
type Look = [...Facing, gazeX?: number, gazeY?: number]
type PoseRow = [
  name: string,
  stance: keyof typeof stances,
  right: keyof typeof marks,
  left: keyof typeof marks,
  body: Facing,
  face: Look,
  prop?: number,
]
export type RigPreset = {
  id: string
  group: string
  name: string
  parts: {
    head: number
    torso: number
    legs: number
    left: number
    right: number
    prop: number
    angle?: number
  }
  pose: Custom
  rig: RigEdits
}
const handById = new Map(handPresets.map((h) => [h.id, h.dials]))
function adjust(mark: ArmMark, sign: number, body: Facing): Dials {
  const [, hand, out = 0, up = 0, front = 0, swivel = 0, tilt = 0, turn = 0, bank = 0] = mark
  const [dx, dy, dz] = apply(axes(...body), [sign * out, up, front])
  if (hand && !handById.has(hand)) throw Error('未找到手势 ' + hand)
  return {
    dx,
    dy,
    dz,
    twist: sign * swivel,
    tilt,
    yaw: sign * turn,
    roll: sign * bank,
    ...handById.get(hand || ''),
  }
}
const mirrorShots = new Set(['EN01', 'EO04', 'EP02', 'EP06', 'EQ06', 'E208', 'E412'])
function series(key: string, group: string, rows: PoseRow[]): RigPreset[] {
  return rows.map(([name, base, right, left, angles, look, prop = 0], i) => {
    const posture: Stance = stances[base]
    const { legs, rightLeg, leftLeg } = posture
    const [yaw, tilt, roll] = angles
    const [turn, pitch, bank, gazeX = 0, gazeY = 0] = look
    const body = { ...posture.core, yaw, tilt, roll }
    const face = { yaw: turn, tilt: pitch, roll: bank, gazeX, gazeY }
    const rig = readRigEdits({
      version: 1,
      body,
      face,
      ...(rightLeg && { rightLeg }),
      ...(leftLeg && { leftLeg }),
      rightArm: adjust(marks[right], -1, angles),
      leftArm: adjust(marks[left], 1, angles),
    })!
    const seated = [5, 6, 7].includes(legs) && !posture.mode
    const zh = posture.mode || (seated ? '坐在座面上' : '站立')
    const id = key + String(i + 1).padStart(2, '0')
    const pose: Custom = { code: 'FC2-' + id, name, zh, bodyZh: zh }
    if (seated) {
      pose.requires = [legs === 7 && !key.startsWith('E') ? 'bench' : 'seat']
      pose.supportZh = '能坐稳的座位'
    }
    if (mirrorShots.has(id)) {
      pose.requires = ['mirror']
      pose.supportZh = '一面可自拍的镜子'
    }
    if (prop === 2) {
      pose.requires = [...(pose.requires || []), 'outside']
      pose.supportZh = '可以撑开伞的户外空间'
    }
    // Legacy part selectors describe image sides. The rig is anatomical.
    const parts = {
      head: 0,
      torso: 0,
      legs,
      left: marks[right][0],
      right: marks[left][0],
      prop,
      ...(/仰卧/.test(zh) ? { angle: 3 } : /俯卧|侧卧/.test(zh) ? { angle: 1 } : {}),
    }
    return { group, id, name, pose, parts, rig }
  })
}
export const rigPresets = (regularPoses as [string, string, PoseRow[]][]).flatMap(
  ([code, label, entries]) => series(code, label, entries),
)

// Private fashion studies use the same anatomical marks and range limits as the regular shelf.
export const eveningPoses = (fashionPoses as [string, string, PoseRow[]][]).flatMap(
  ([code, label, entries]) => series(code, label, entries),
)

export function matchesRig(r: Recipe, p: RigPreset) {
  return (
    r.custom.pose?.code === p.pose.code &&
    !r.rig?.mirror &&
    r.parts.head === p.parts.head &&
    r.parts.torso === p.parts.torso &&
    sections.every((part) => dials[part].every((d) => r.rig?.[part]?.[d] === p.rig[part]?.[d]))
  )
}
export function applyRigPreset(recipe: Recipe, preset: RigPreset, caption = true): Recipe {
  requireFreeAnkles(recipe)
  const out: Recipe = {
    ...recipe,
    parts: { ...recipe.parts, ...preset.parts },
    custom: { ...recipe.custom, pose: { ...preset.pose } },
    rig: structuredClone(preset.rig),
  }
  delete out.edit
  delete out.propName
  if (caption) {
    // Portable files include a plain description for older FrameCue readers.
    // Live prompts always use the new joints instead of this fallback.
    const full = { ...out, parts: { ...out.parts, frame: 1, angle: 0 } }
    const zh = editedMotion(full, 'zh'),
      en = editedMotion(full, 'en')
    out.custom.pose = { ...preset.pose, zh, bodyZh: preset.pose.bodyZh, en, bodyEn: en }
  }
  return out
}

// Garment contact is part of a pose only while that garment is visible.
// Keep the gesture when a locked outfit or an individual swap removes it.
function contactCue(id: string, r: Recipe, full: boolean): string[] {
  const items = r.closet?.pieces
  const shoes = items?.shoes?.id
  const neck = items?.accessory?.id
  const layer = items?.outer ?? items?.dress ?? items?.top
  const necklace = neck && ['eve85', 'eve299', 'eve253', 'eve297', 'eve154'].includes(neck)
  if (full) {
    if ((id === 'EP04' || id === 'ET08') && (shoes === 'eve319' || shoes === 'eve329'))
      return [
        '拇指和食指正要扣上踝带外侧的金属扣',
        'Pinch the little ankle buckle between thumb and forefinger',
        'fastening ankle strap',
      ]
    if (id === 'ET07' && shoes === 'eve345')
      return [
        '双手拉平靴筒上端的窄带，在小腿外侧扣好方扣',
        'Smooth the strap at the top of the boot and fasten its square buckle on the outside of the calf',
        'fastening tall boot buckle',
      ]
    if (id === 'ET07' && shoes === 'eve244')
      return [
        '指尖将靴筒外侧的两根系绳拉齐',
        'Draw the two laces on the outer side of the boot level with each other',
        'adjusting boot laces',
      ]
    if ((id === 'EM10' || id === 'E502') && shoes === 'eve353')
      return [
        '一手捏住鞋带环，另一手拉紧活结',
        'Pinch one lace loop and pull the bow snug with the opposite hand',
        'tying sneaker laces',
      ]
    if (id === 'ER09' && items?.socks && !items.bottom?.length?.match(/ankle|floor/))
      return [
        '用指尖把袜口一圈轻轻抚平，织纹在手指下面轻微拉伸',
        'Smooth the stocking welt with the fingertips, with a slight tension in the weave',
        'smoothing stocking welt',
      ]
  }
  if ((id === 'EO03' || id === 'ER11') && necklace)
    return neck === 'eve299' || neck === 'eve85' || neck === 'eve253'
      ? ['双手在颈后扣合珍珠项链', 'Fasten a pearl strand at the nape', 'fastening pearl necklace']
      : ['双手在颈后对准项链扣', 'Line up the necklace clasp at the nape', 'fastening necklace']
  if (id === 'ET05' && necklace)
    return [
      '指尖轻捏颈链两端，链条在锁骨处弯成浅弧',
      'Pinch both ends of the necklace so that the chain arcs over the collarbone',
      'holding necklace',
    ]
  if (id === 'ET01' && necklace)
    return [
      '指尖碰到项链下沿',
      'Let the fingertips brush the lower edge of the necklace',
      'touching necklace',
    ]
  if ((id === 'EP05' || id === 'E205') && items?.earrings)
    return [
      '在耳垂下轻轻扶正耳饰，露出边缘的细小亮点',
      'Steady the earring under the lobe with a glint at its edge',
      'adjusting earring',
    ]
  if (id === 'EP03' && items?.outer?.id === 'eve291')
    return ['两手轻收睡袍的腰带', 'Tighten the sash of the robe gently', 'tying robe sash']
  if (items?.outer) {
    if (id === 'ET04')
      return [
        '双手提住外套前襟两边，让布料从肩头自然下垂',
        'Hold the front edges of the outer layer and let its fabric drape from the shoulders',
        'holding lapels',
      ]
    if (id === 'E208' || id === 'E212')
      return [
        '指尖拢起肩前一小片布料，褶子从指尖向下散开',
        'Gather the outer layer beside the shoulder, folds fanning down below the fingers',
        'gathering fabric at shoulder',
      ]
  }
  if (
    id === 'E209' &&
    layer &&
    ['eve16', 'eve51', 'eve110', 'eve180', 'eve215', 'eve220', 'eve315', 'eve339'].includes(layer.id) &&
    !layer.neck
  )
    return [
      '双手理顺挂在颈后的系带',
      'Straighten the halter straps behind the neck',
      'adjusting nape tie',
    ]
  if (
    (id === 'EQ08' || id === 'E210') &&
    layer &&
    (layer.sleeve
      ? ['long', 'bell', 'lantern'].includes(layer.sleeve)
      : /^(?:eve)(?:55|61|22[4678]|261|29[012]|30[456]|31[46]|325|33[015]|344|354|358)$/.test(layer.id))
  )
    return [
      '拇指和食指轻捏袖口，抚顺腕部一圈褶皱',
      'Pinch the cuff and smooth the folds around the wrist',
      'adjusting cuff',
    ]
  if (id === 'E411' && !r.environment?.location && r.custom.scene?.code === 'SC17')
    return ['斜靠一根朱红色廊柱', 'Lean lightly against a vermilion corridor column', 'vermilion column']
  return []
}

/** The prone reading study has one supporting hand and one page hand.
 * Cropping, a reversed camera and a reflected body are independent. Only
 * reuse these contacts if undoing a mirror recovers the original gesture. */
export function readingMotion(
  r: Recipe,
  lang: Language,
  points?: Point[],
  hidden = false,
  occluded: readonly boolean[] = [],
) {
  const item = studyProp(r)
  if (item?.prop !== 5 || hidden) return
  const pose = eveningPoses.find((p) => p.id === item.id)
  // 12 is the cheek/chin support selector. The other prone book study
  // uses both hands on the pages, so its authored pose stays independent.
  if (!pose?.pose.bodyZh?.startsWith('俯卧') || ![pose.parts.left, pose.parts.right].includes(12)) return
  const flip = !!r.rig?.mirror
  const original = flip ? { ...r, rig: mirrorEdits(r.rig) } : r
  if (
    !matchesRig(original, pose) ||
    (['left', 'right', 'legs'] as const).some((k) => r.parts[k] !== pose.parts[k])
  )
    return
  const zh = lang === 'zh'
  const right = (pose.parts.left === 12) !== flip
  const chin = right ? 4 : 7
  const page = right ? 7 : 4
  const support = zh ? (right ? '右' : '左') : right ? 'right' : 'left'
  const turning = zh ? (right ? '左' : '右') : right ? 'left' : 'right'
  const visible = (i: number) => !points || !!points[i].v
  const full = points ? visible(10) && visible(13) : r.parts.frame === 1
  const eyes = visible(14) || visible(15)
  const elbows = visible(3) && visible(6)
  // These masks are already in anatomical order after reflection. A wrist
  // outside the frame has no visible contact to qualify.
  const blockedRight = visible(4) && occluded[0]
  const blockedLeft = visible(7) && occluded[1]
  const covered =
    blockedRight && blockedLeft
      ? zh
        ? '双掌受遮挡'
        : 'both palms occluded'
      : blockedRight || blockedLeft
        ? zh
          ? '人物' + (blockedRight ? '右' : '左') + '掌受遮挡'
          : (blockedRight ? 'right' : 'left') + ' palm occluded'
        : ''
  const units = [
    zh ? '俯卧' : visible(chin) ? 'prone with chin resting on ' + support + ' palm' : 'prone',
    zh && visible(chin) && '人物' + support + '掌托住下巴',
    visible(page) &&
      (zh
        ? '人物' + turning + '手指腹轻贴书页，准备翻页'
        : turning +
          (lang === 'sd'
            ? ' fingertips on open book ready to turn page'
            : ' fingertips touching the open book, ready to turn the page')),
    covered,
    eyes && (zh ? '眼睛低垂，视线落在书上' : 'eyes lowered toward book'),
    elbows && (zh ? '双肘支撑' : 'weight on both elbows'),
    visible(page) && (zh ? '书本摊开，书脊压出浅痕' : 'book lying flat'),
    full && (zh ? '双膝向后屈起，双脚放松交叠' : 'bent knees with raised crossed feet'),
  ]
  return units.filter(Boolean).join(zh ? '，' : ', ')
}

// Keep human-authored contact and gaze cues only for the unchanged shot.
// Modified joints, mirrored figures and tight crops use their live geometry.
export function photoMotion(r: Recipe, lang: Language, context: 'source' | 'studio' = 'source') {
  const id = r.custom.pose?.code.slice(4) as keyof typeof cues
  if (!Object.hasOwn(cues, id) || r.parts.frame === 3 || r.propName) return
  const pose = eveningPoses.find((p) => p.id === id)!
  // These original captions describe a back view obtained with a specific
  // lens. Pose-only borrowing and wardrobe variants use the unturned rig.
  // Their text must follow that projection, even with an untouched preset.
  const raw = matchesRig(r, pose)
  if (raw && context === 'studio' && usesTurnCamera(id)) return
  if (
    (!raw && !matchesTemplateTurn(r, pose)) ||
    r.custom.pose?.name !== pose.name ||
    (['left', 'right', 'legs'] as const).some((k) => r.parts[k] !== pose.parts[k])
  )
    return
  const item = studyItem(id)
  if (item) {
    const shot = studyInShot(r)
    if (shot?.studyHidden || shot?.study?.name !== item.name) return
  } else if (r.parts.prop !== pose.parts.prop) return
  const full = r.parts.frame === 1,
    mirrored = mirrorShots.has(id)
  if (mirrored && (!r.custom.scene?.provides?.includes('mirror') || r.environment?.location)) return
  const [zh, lower, en, legs, sd] = cues[id]
  const detail = contactCue(id, r, full)
  if (mirrored) {
    const reflection = [
      '画面只取镜内的一道人影和一部手机，镜框留一条窄边，指尖不遮镜头',
      'Show a single reflection with one phone, a sliver of the frame and a clear lens',
      'single reflection',
    ]
    for (let i = 0; i < 3; i++)
      detail[i] = [detail[i], reflection[i]].filter(Boolean).join(['。', '. ', ', '][i])
  }
  const text =
    lang === 'zh'
      ? [zh, full && lower, detail[0]].filter(Boolean).join('。')
      : lang === 'en'
        ? [en, full && legs, detail[1]].filter(Boolean).join('. ')
        : [
            (item && readingMotion(r, lang)) || (full ? sd : sd.split(', ').slice(0, 2).join(', ')),
            detail[2],
          ]
            .filter(Boolean)
            .join(', ')
  return { text, mirrored }
}
