// Original staging notes for FrameCue. Each row is an authored relationship
// between the feet, both anatomical arms, the spine and the line of sight.
// Targets are based on anatomical landmarks, not fixed pixel coordinates.
import type { Recipe, Custom } from './engine.ts'
import { axes, apply } from './rig-vectors.ts'
import { readRigEdits, type Dials, type RigEdits } from './rig-edits.ts'
import { handPresets } from './rig-hand-presets.ts'
import { editedMotion } from './rig-motion.ts'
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
 grip:[6], cradle:[7], offer:[14],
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
  parts: { head: number; torso: number; legs: number; left: number; right: number; prop: number }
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
      pose.requires = [legs === 7 ? 'bench' : 'seat']
      pose.supportZh = '能坐稳的座位'
    }
    if (prop === 2) {
      pose.requires = [...(pose.requires || []), 'outside']
      pose.supportZh = '可以撑开伞的户外空间'
    }
    // Legacy part selectors describe image sides. The rig is anatomical.
    const parts = { head: 0, torso: 0, legs, left: marks[right][0], right: marks[left][0], prop }
    return { group, id, name, pose, parts, rig }
  })
}
// prettier-ignore
export const rigPresets:RigPreset[]=[

 ...series('AA','站姿肖像',[
  ['安静候场','together','soft','long',[4,0,1],[-5,2,-2]],
  ['插袋看街角','drift','pocket','soft',[18,4,-4],[14,-3,2,8]],
  ['收肩侧望','plain','behind','belt',[-23,7,4],[-16,6,3,-7]],
  ['低头理衣角','tap','hem','long',[9,8,2],[12,14,-6,4,-13]],
  ['轻扶腰线','quarter','hip','rest',[31,-3,2],[-28,1,1]],
  ['两手藏身后','ankle','back','hidden',[0,8,-4],[1,-9,11]],
  ['微倚回看','lean','long','pocket',[-28,-8,7],[33,6,-8,-6]],
  ['放松拇指搭袋','wide','tuck','tuck',[0,2,-3],[9,-3,1]],
  ['抬眼迎光','lead','seam','behind',[12,-4,-4],[5,-13,-2,-4,8]],
  ['抱肩避风','cross','hug','chest',[-14,4,4],[21,1,3]],
 ]),
 ...series('AB','拨发与耳侧',[
  ['耳后挽一缕','quarter','brush','soft',[22,1,-2],[-17,2,-8,5]],
  ['侧身拢长发','point','hair','nape',[-26,-3,4],[26,6,4]],
  ['低眉别发卡','plain','pin','strand',[7,8,-6],[-9,13,-6,-5,-7]],
  ['抬手拨刘海','drift','comb','pocket',[16,2,-2],[-3,-5,8,4]],
  ['耳边听风','ankle','hidden','ear',[-17,-5,6],[27,-1,7]],
  ['双手收发尾','wide','nape','nape',[0,-6,0],[-12,-4,3]],
  ['触碰耳饰','together','hem','lobe',[18,3,-5],[11,9,6,1,-6]],
  ['偏头拈发梢','lead','hip','strand',[-21,4,6],[26,-2,8]],
  ['整理发顶','tap','crown','belt',[0,6,-5],[3,4,-9,3,-8]],
  ['轻扶太阳穴','plain','temple','elbow',[-9,-3,-3],[14,7,-6,6]],
 ]),
 ...series('AC','交叠与环抱',[
  ['平视收臂','plain','fold','fold',[2,1,0],[3,-1,1]],
  ['抬肘交叉','wide','across','elbow',[14,-3,0],[-17,-2,4]],
  ['抱肩侧倾','lean','hug','across',[-25,6,5],[22,4,-9]],
  ['扶肩看远处','quarter','shoulder','soft',[27,-5,3],[12,-7,-4,9,6]],
  ['细理领边','cross','collar','waist',[-18,8,-2],[8,12,1,4,-8]],
  ['双手拢围巾','together','scarf','collar',[6,5,0],[-9,-3,5]],
  ['拢袖垂眼','lead','elbow','chest',[12,6,-4],[-16,14,1,-7,-6]],
  ['轻搭对侧颈肩','point','neck','back',[22,-3,-5],[13,-8,5]],
  ['回望抱臂','turn','fold','fold',[47,0,-4],[-39,3,3,-5]],
  ['指尖划过肩头','tap','opposite','pocket',[-14,1,6],[15,3,1]],
 ]),
 ...series('AD','镜头招呼',[
  ['路旁挥手','walk','wave','trail',[11,4,2],[-9,-3,-4]],
  ['歪头问好','ankle','back','hello',[1,6,-6],[0,-6,13]],
  ['双手打招呼','together','hello','open',[1,8,0],[-3,-7,-4]],
  ['远处招手','wide','hip','flutter',[-13,0,5],[21,-6,-4,7,2]],
  ['指向镜头旁','tap','thumb','tuck',[16,4,-3],[-20,-1,-4]],
  ['抬手示停','step','stop','seam',[-11,2,5],[15,-5,2]],
  ['数到三','plain','count','belt',[9,-3,-2],[-9,1,-4]],
  ['伸手邀请','cross','invite','soft',[12,3,-7],[-8,-5,6]],
  ['半步挥别','turn','trail','wave',[42,3,1],[-48,3,4,3]],
  ['两指问候','drift','salute','hip',[0,-5,-6],[-6,1,7]],
 ]),
 ...series('AE','面部互动',[
  ['单手比心','tap','heart','soft',[9,3,-1],[-12,-3,9]],
  ['双手比心','together','heart','heart',[1,6,0],[-1,-5,-7]],
  ['脸旁剪刀手','point','hip','peace',[-15,4,4],[18,-3,4]],
  ['两边小猫爪','ankle','claw','claw',[3,9,-3],[-3,-4,8]],
  ['指尖圆框','drift','ok','hidden',[12,4,-3],[-15,-4,4]],
  ['顺势托腮','quarter','elbow','chin',[22,8,5],[-19,-8,8]],
  ['指尖轻嘘','plain','lip','waist',[5,8,0],[-4,-6,-5]],
  ['双手开花','together','flower','flower',[-2,7,1],[3,-8,6]],
  ['掩口一笑','cross','laugh','hem',[19,7,-3],[-28,-3,-7]],
  ['两侧窄 V','wide','miniV','miniV',[0,9,0],[1,-7,10]],
 ]),
 ...series('AF','寻光与构图',[
  ['额前挡光','tap','salute','long',[0,-4,6],[13,-13,-5,8,7]],
  ['掌缘投影','quarter','hip','mask',[28,-6,0],[-24,-6,6]],
  ['抬手取景','wide','lens','lens',[0,4,-2],[1,-4,-6]],
  ['一侧指框','lead','lens','hem',[-14,5,-2],[21,-5,6,-5]],
  ['手心接光','drift','show','chest',[-11,1,-6],[-27,19,1,-9,-4]],
  ['侧身探望','stride','neck','frame',[29,11,5],[8,-14,-4,9]],
  ['仰望树梢','ankle','behind','highPoint',[-17,-6,3],[16,-16,3,6,6]],
  ['掌间透光','plain','mask','across',[11,-8,2],[-3,-13,-5]],
  ['朝阳伸手','cross','over','soft',[13,-9,-3],[-14,-12,3,-6,7]],
  ['眼前半遮','lean','temple','lens',[-24,4,7],[21,-4,-5]],
 ]),
 ...series('AG','行走与转身',[
  ['长街迎面走来','walk','trail','sweep',[7,6,1],[-6,-3,-2]],
  ['漫步侧看','step','ear','soft',[-19,2,-2],[-16,1,4,-7]],
  ['越过路沿','longStep','soft','flare',[13,9,-5],[-8,13,-2,2,-10]],
  ['刚刚回头','turn','hidden','brush',[45,0,5],[-43,-3,-5]],
  ['停步等人','walk','pocket','behind',[29,-4,3],[15,-4,-1,8]],
  ['朝镜头招呼','step','trail','hello',[8,8,5],[-11,-6,1]],
  ['走过风口','longStep','collar','hem',[17,10,-6],[-8,-3,3,-5]],
  ['回身伸臂','turn','invite','trail',[39,5,-3],[-45,-1,6,-4]],
  ['迎风拢发','walk','hair','nape',[-9,-4,6],[13,-9,-8]],
  ['低头看脚下','step','seam','tuck',[12,6,2],[-21,17,-3,-5,-8]],
 ]),
 ...series('AH','台步与服装',[
  ['单手提裙','point','skirt','hip',[15,2,3],[-17,0,-5]],
  ['裙摆两侧展开','together','skirt','skirt',[0,6,-2],[2,12,6,3,-6]],
  ['台步定点','cross','hip','belt',[-21,-4,2],[21,3,-2]],
  ['轻点前脚','ankle','waist','flare',[23,3,-4],[-19,-1,7]],
  ['顺腰线下滑','lean','seam','belt',[-17,1,8],[5,8,-9]],
  ['立领整理','quarter','collar','collar',[35,-1,-2],[-17,11,5,0,-5]],
  ['换步回身提摆','turn','skirt','trail',[43,8,0],[-48,-3,-3]],
  ['长步亮相','longStep','hip','trail',[17,-6,-2],[-21,2,3]],
  ['插袋舒肩','stride','pocket','pocket',[0,-6,5],[12,2,-6,6]],
  ['脚尖抵地转肩','tap','shoulder','skirt',[27,-3,4],[-35,0,5]],
 ]),
 ...series('AI','运动与热身',[
  ['屈膝预备','crouch','bent','bent',[0,19,0],[0,-14,1]],
  ['侧向压腿','bend','hip','diagonal',[7,13,-15],[-5,-7,7]],
  ['后撤下压','spring','push','push',[3,17,1],[-5,-13,1]],
  ['抬膝触肘','kneeUp','guard','hip',[-13,8,-9],[14,6,5,2,-4]],
  ['起跑冲刺','dash','bent','trail',[16,21,2],[-17,-18,-2]],
  ['轻松慢跑','run','fist','soft',[-11,9,3],[15,-10,-3]],
  ['双拳防守','stance','guard','fist',[-18,14,-6],[20,-14,3]],
  ['跨步侧推','skater','down','push',[22,13,8],[7,-5,-8,4]],
  ['交叉拉伸','wide','line','hug',[-16,1,2],[24,-2,-1]],
  ['双臂向上伸展','together','reach','reach',[0,-5,1],[-5,-13,5,0,6]],
 ]),
 ...series('AJ','平衡与轻跃',[
  ['抬脚挥手','lift','wave','hip',[0,8,-7],[2,-7,12]],
  ['后踢定格','kick','over','flutter',[8,11,-4],[-7,-13,6]],
  ['两臂平衡','balance','plane','plane',[1,5,-5],[1,-7,8]],
  ['单腿侧展','sideLift','wing','down',[0,0,-8],[-17,-7,8]],
  ['俯身展臂','arabesque','float','plane',[2,29,0],[-3,-18,3]],
  ['抬膝轻跳','kneeUp','high','flare',[-11,6,-6],[10,-4,-1]],
  ['提踵比心','curl','heart','miniV',[12,8,4],[-13,-7,-8]],
  ['单腿抬手指天','balance','hip','top',[13,0,-4],[1,-12,3,5,9]],
  ['弯膝回看','lift','trail','brush',[29,11,-6],[-33,-8,6]],
  ['后跟卷起','curl','hidden','behind',[0,10,-4],[6,-7,12]],
 ]),

 ...series('AK','舞蹈与弧线',[
  ['头顶弧线','ankle','arch','arch',[1,0,-2],[7,-13,8]],
  ['侧伸天鹅臂','point','wing','arch',[16,3,-8],[-28,-2,4,-7]],
  ['斜向燕展','stance','down','diagonal',[7,5,-13],[-27,3,4]],
  ['柔指下落','tap','float','line',[-14,6,7],[-12,11,-4,-3,-5]],
  ['脚尖开扇','cross','fan','fan',[0,-8,2],[6,4,-7]],
  ['曲臂回旋','turn','frame','diagonalLow',[44,-1,-7],[-40,-2,6]],
  ['单臂托月','sideLift','frame','side',[-9,-3,-6],[4,0,7]],
  ['环抱后展','quarter','chest','wing',[36,-10,0],[14,-5,5,7]],
  ['双臂抚风','wide','waveLow','float',[2,5,8],[-24,4,-6,-7]],
  ['提膝绽放','balance','diagonal','over',[6,-3,-2],[-13,-14,7,0,6]],
 ]),
 ...series('AL','伸展与呼吸',[
  ['抱肩呼吸','together','hug','shoulder',[0,9,0],[1,11,4,0,-4]],
  ['肩背打开','wide','trail','trail',[0,-14,1],[1,-6,2,0,6]],
  ['双手托空','plain','show','show',[3,-3,-2],[-4,7,5,0,-8]],
  ['伸腰侧弯','stride','diagonal','hip',[0,3,17],[-5,-6,-11]],
  ['双臂平举','together','push','push',[0,4,0],[1,-5,1]],
  ['躯干扭转','wide','hip','back',[39,1,0],[27,-4,-2,7]],
  ['交臂俯身','crouch','elbow','across',[0,32,2],[-8,10,-4,0,-8]],
  ['双手低垂','spring','soft','long',[0,34,-1],[7,-11,7]],
  ['两臂侧平举','wide','side','side',[0,0,1],[35,-1,1,7]],
  ['指尖归心','together','chest','scarf',[1,1,1],[-3,9,-1,0,-8]],
 ]),
 ...series('AM','坐姿肖像',[
  ['并膝正坐','seated','knee','knee',[0,1,0],[0,0,-3]],
  ['膝前轻搭','seated','lap','thigh',[4,5,-1],[-3,-6,6]],
  ['座边放松','perch','rest','rest',[0,-6,0],[14,-5,3,5]],
  ['一手撑座一手拨发','seated','rest','ear',[6,1,-3],[-4,0,8]],
  ['前倾托腮','seated','cheek','knee',[0,12,-4],[6,-8,-6]],
  ['两手抱臂坐稳','apart','fold','fold',[0,3,-2],[12,-6,2]],
  ['扶膝抬眼','apart','knee','knee',[1,12,0],[1,-21,0,0,6]],
  ['肩头回看','seated','shoulder','rest',[17,2,4],[-25,1,-4]],
  ['脚踝轻叠','fold','thigh','hem',[2,2,0],[11,2,5]],
  ['低头握领','perch','collar','lap',[-6,7,3],[7,12,-6,-4,-8]],
 ]),
 ...series('AN','侧坐与翘腿',[
  ['侧坐扶椅','angled','rest','thigh',[16,0,-2],[-18,3,5]],
  ['侧坐轻拢发尾','angled','comb','lap',[15,4,4],[-2,-3,6,4]],
  ['交腿靠后','crossedSeat','rest','back',[0,-7,-1],[-8,3,4]],
  ['翘腿轻搭膝盖','crossedSeat','knee','brush',[-8,3,0],[9,-3,-4]],
  ['交腿收肩','crossedSeat','across','elbow',[12,5,-2],[-10,-6,7]],
  ['侧身伸长一腿','extend','thigh','rest',[8,-5,4],[-15,3,7]],
  ['斜坐仰望','angled','rest','nape',[21,-5,3],[13,-8,-2,4,5]],
  ['脚尖前探','extend','hip','thigh',[4,9,3],[-4,11,-3,4,-9]],
  ['交腿靠近镜头','crossedSeat','chin','thigh',[-4,11,-3],[6,-7,-5]],
  ['膝上交手','angled','waist','thigh',[20,4,-3],[-22,-5,-4]],
 ]),
 ...series('AO','席地与休憩',[
  ['盘腿扶膝','floor','knee','knee',[0,3,1],[1,-6,2]],
  ['盘腿背手撑地','floor','back','back',[0,-8,0],[-9,-8,3]],
  ['盘腿托脸','floor','chin','thigh',[-3,12,-3],[4,-10,-6]],
  ['伸腿看向侧面','mat','rest','back',[14,-6,-1],[14,1,-4,9]],
  ['伸腿向前探手','mat','thigh','knee',[12,18,4],[3,5,-2,1,-6]],
  ['双膝屈起抱腿','bentFloor','fold','fold',[0,7,0],[-10,5,6]],
  ['屈膝一手拨发','bentFloor','knee','comb',[7,0,3],[-4,-3,7]],
  ['双腿并侧撑坐','sideFloor','rest','thigh',[17,0,-5],[-16,1,6]],
  ['席地双臂延展','floor','wing','float',[4,3,-5],[-14,-8,9]],
  ['抬手向远处示意','mat','rest','wave',[11,-3,-3],[17,-3,3,8]],
 ]),
 ...series('AP','跪姿与低机位',[
  ['跪坐整理衣摆','kneel','thigh','thigh',[0,5,0],[7,8,-3,0,-8]],
  ['跪坐拢发','kneel','hair','ear',[11,4,-2],[-8,-4,5]],
  ['跪坐回头','kneel','back','shoulder',[31,3,4],[-34,-3,-4]],
  ['直跪举手','upright','wave','hip',[8,3,-2],[-11,-4,9]],
  ['直跪展臂','upright','plane','wing',[-12,-6,1],[-23,-4,-2,-7]],
  ['单膝点地','lunge','knee','hip',[7,6,-4],[-9,-5,-2]],
  ['跪地侧伸','lunge','thigh','reach',[-3,4,-9],[14,-14,5,7,8]],
  ['蹲下看镜头','squat','chin','knee',[0,10,-4],[2,-16,1,0,6]],
  ['蹲姿打招呼','squat','thigh','peace',[7,13,3],[-9,-16,5]],
  ['蹲姿双手抱肩','squat','shoulder','hug',[-6,8,2],[10,0,-6]],
 ]),
 ...series('AQ','咖啡与阅读',[
  ['街边端杯','quarter','grip','pocket',[21,2,2],[-13,6,-4,2,-4],1],
  ['双手捧杯暖手','together','grip','cradle',[0,4,0],[3,12,-4,0,-11],1],
  ['落座轻抿前','seated','knee','grip',[-6,5,-1],[9,8,3,3,-9],1],
  ['递出一杯','step','offer','behind',[-6,7,-2],[8,-7,3],1],
  ['抱书等候','ankle','grip','cradle',[11,3,-4],[-6,-5,9],5],
  ['坐在椅边读书','seated','cradle','cradle',[3,9,0],[1,13,1,0,-10],5],
  ['席地翻书','floor','grip','cradle',[0,14,0],[0,12,3,0,-12],5],
  ['合上书回看','turn','grip','trail',[38,4,0],[-43,-5,-3],5],
  ['握杯轻笑','cross','laugh','grip',[-14,3,5],[16,-2,3],1],
  ['取书递给朋友','plain','behind','offer',[12,6,0],[-11,-6,-3],5],
 ]),
 ...series('AR','手机与相机',[
  ['低头看手机','plain','grip','pocket',[8,5,-4],[-6,15,4,2,-15],6],
  ['举手机比 V','tap','offer','peace',[4,0,4],[-4,1,-3,-5],6],
  ['侧坐回复消息','angled','grip','cradle',[19,9,0],[1,13,2,1,-12],6],
  ['行走中接消息','walk','trail','grip',[7,5,2],[5,12,0,5,-13],6],
  ['展示屏幕','wide','hip','offer',[11,1,-2],[-14,-1,4],6],
  ['双手端相机','stride','grip','cradle',[-13,3,-3],[15,-3,2],8],
  ['相机在手招呼','lift','grip','hello',[4,6,-1],[-2,-5,8],8],
  ['蹲下取景','squat','grip','cradle',[1,13,0],[-2,-10,1],8],
  ['相机前调整发丝','step','brush','grip',[10,0,5],[-9,-5,-7],8],
  ['坐下查看相机','crossedSeat','cradle','grip',[-9,4,-2],[8,16,2,0,-11],8],
 ]),
 ...series('AS','旅行与街拍',[
  ['拉箱迈步','walk','grip','trail',[4,4,2],[-6,-2,3],14],
  ['行李旁等车','drift','hip','grip',[-17,-3,2],[-19,4,-1,-7],14],
  ['展开地图','wide','cradle','grip',[3,4,-1],[1,15,3,0,-12],12],
  ['坐着确认路线','apart','grip','cradle',[-5,10,1],[7,11,0,4,-12],12],
  ['雨伞下回望','turn','grip','hidden',[29,1,0],[-36,1,-5],2],
  ['撑伞招手','step','wave','grip',[0,1,2],[1,-4,5],2],
  ['撑伞伸手','ankle','grip','show',[8,4,0],[17,9,5,8,-5],2],
  ['拎袋看橱窗','quarter','behind','grip',[32,1,0],[16,1,-4,7],11],
  ['提包跨步','longStep','grip','sweep',[14,5,-3],[-18,-4,6],7],
  ['提灯仰望','plain','soft','grip',[12,-3,4],[13,-13,-2,8,8],15],
 ]),
 ...series('AT','花束与活动',[
  ['双手抱花','cross','grip','cradle',[4,3,-2],[-7,7,6,0,-7],4],
  ['鲜花递向镜头','step','offer','soft',[8,5,-3],[-9,-3,1],4],
  ['单手捧花别发','point','lobe','grip',[-17,4,4],[21,-4,8],4],
  ['扇面迎风','quarter','grip','waist',[21,-4,4],[-17,4,-4],13],
  ['掌心托苹果','tap','cradle','hip',[-7,1,-3],[-13,9,3,-7,-8],16],
  ['运动后饮水','crouch','hip','grip',[8,9,2],[-6,-7,4],9],
  ['球拍准备姿势','spring','grip','cradle',[11,14,0],[-12,-14,-3],3],
  ['球场边挥手','stance','grip','over',[6,3,-6],[-10,-4,5],3],
  ['双手捧篮球','wide','cradle','grip',[1,4,-1],[4,-4,1],10],
  ['屈膝将球传出','bend','offer','cradle',[-13,11,2],[18,-12,-2],10],
 ]),
]

export function applyRigPreset(recipe: Recipe, preset: RigPreset, caption = true): Recipe {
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
