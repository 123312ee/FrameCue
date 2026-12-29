import type { Language } from './engine.ts'
import { traits, type Portrait } from './portrait.ts'

export type CharacterSet = {
  id: string
  kind: 'build' | 'mood'
  name: string
  group: string
  zh: string
  en: string
  keywords: string
  base: number
  portrait: Portrait
}
type Phrase = [zh: string, en: string]
type BodyRow = [
  name: string,
  base: number,
  height: number,
  shoulder: number,
  waist: number,
  legs: number,
  upper: Phrase,
  back: Phrase,
  hips: Phrase,
  limbs: Phrase,
]
// Smile curvature, lid opening, inner brow rise, outer brow slope,
// lip separation, optional single-sided accent, horizontal lip width.
type FacePose = [number, number, number, number, number, number?, number?]
type MoodRow = [name: string, base: number, zh: string, en: string, keywords: string, pose: FacePose]
const poses = new Map<string, FacePose>()
const bodyRows = new Map<string, BodyRow>()
export const characterSets: CharacterSet[] = []
const number = (i: number) => String(i).padStart(3, '0')

export function expressionPose(id?: string) {
  return id ? poses.get(id) : undefined
}

// Select the visible clauses of a body study from the actual camera crop.
// The shoulder line remains useful in a tight portrait, the abdomen and
// lower body do not. Character identity and head pose stay independent.
export function characterText(card: CharacterSet, lang: Language, frame = 1, rear = false) {
  const zh = lang === 'zh'
  if (card.kind === 'mood') return rear ? '' : zh ? card.zh : lang === 'sd' ? card.keywords : card.en
  const body = bodyRows.get(card.id)
  if (!body) return zh ? card.zh : card.en
  const [, , height, shoulder, , , upper, back, hips, limbs] = body
  const full = frame === 1
  const k = zh ? 0 : 1
  const label = (trait: 'height' | 'shoulder', i: number) =>
    traits[trait][zh ? 'words' : 'translations'][i]
  const word =
    rear && shoulder === 4
      ? zh
        ? '肩颈过渡自然'
        : 'a smooth nape-to-shoulder line'
      : label('shoulder', shoulder)
  return [
    full && label('height', height),
    word,
    frame !== 3 && (rear ? back : upper)[k],
    [1, 2, 4].includes(frame) && hips[k],
    full && limbs[k],
  ]
    .filter(Boolean)
    .join(zh ? '，' : ', ')
}

function builds(group: string, rows: BodyRow[]) {
  for (const row of rows) {
    const [name, base, height, shoulder, waist, legs] = row
    const id = 'FCB' + number(bodyRows.size + 1)
    bodyRows.set(id, row)
    const card: CharacterSet = {
      id,
      kind: 'build',
      name,
      group,
      base,
      portrait: { height, shoulder, waist, legs },
      zh: '',
      en: '',
      keywords: '',
    }
    card.zh = characterText(card, 'zh')
    card.en = characterText(card, 'en')
    card.keywords = characterText(card, 'sd')
    characterSets.push(card)
  }
}
function moods(group: string, rows: MoodRow[]) {
  for (const [name, base, zh, en, keywords, pose] of rows) {
    const id = 'FCM' + number(poses.size + 1)
    poses.set(id, pose)
    characterSets.push({ id, kind: 'mood', name, group, base, portrait: {}, zh, en, keywords })
  }
}

// prettier-ignore
builds('自然比例',[
 ['均衡舒展',0,3,0,4,3,['肩线与腰宽协调，腰部轻收','balanced shoulders above a softly defined waist'],['肩胛轮廓平缓，后腰微收','soft shoulder blades and a gently tapered lower back'],['腰胯连接流畅','a smooth waist-to-hip transition'],['膝下逐渐收窄，小腿轮廓柔和','a soft calf curve tapering below the knees']],
 ['轻巧直线',0,2,1,2,4,['胸廓窄，腰侧线条平直，体态轻巧','a light narrow rib cage with a straight line down the waist'],['上背窄而平顺，背阔肌轮廓柔和','a narrow upper back with soft lateral contours'],['髋部偏窄，胯侧平整','slim hips with a flat lateral contour'],['大腿至脚踝自然渐细','legs tapering evenly to the ankles']],
 ['柔弧腰胯',3,3,4,0,0,['胸腰线条自然过渡，腰侧收出浅弧','a natural bust line curving into a gently defined waist'],['肩胛平缓，后腰有浅浅的内弧','smooth shoulder blades and a gentle lumbar curve'],['臀部圆润，腰胯比例协调','rounded hips in balance with the waist'],['大腿修长，小腿纤细','long thighs and slim calves']],
 ['匀称长腿',0,4,0,4,1,['上臂匀称，肩宽与腰围比例协调','proportionate upper arms and balanced shoulders and waist'],['肩胛左右平顺，背部自然收向腰侧','a balanced upper back tapering gently to the waist'],['两侧髋线清楚','clearly defined hip lines'],['双腿比例偏长，膝与踝骨轮廓清楚','long legs with defined knees and ankles']],
 ['柔肩高腰',0,2,2,3,3,['腰线略高，腹部平整紧致，手臂线条柔和','a slightly high waist, toned abdomen and soft arm contours'],['背部舒展，后腰线偏高','an open back contour and a slightly high waist'],['腰胯间留有平缓的弧线','a gradual curve over the hips'],['小腿肚柔和隆起，踝部轻巧','gently rounded calves and fine ankles']],
])
// prettier-ignore
builds('轻盈线条',[
 ['纤细窄肩',1,2,1,2,1,['胸廓小巧，腰部线条平直，手臂纤细','a compact rib cage, straight waist and fine arms'],['窄背直腰，肩胛的起伏细微','a slim back, straight waist and subtle shoulder blades'],['胯侧线条细长','a narrow hip line'],['双腿显长，膝踝骨点细致','long legs with delicate knees and ankles']],
 ['修长清简',1,5,0,2,4,['胸腔轮廓窄长，腰侧接近平直','a slender elongated rib cage with a straight waist'],['背部线条修长，两侧平行收至腰间','an elongated back with straight sides into the waist'],['双髋窄直','narrow straight hips'],['大腿与小腿线条细长','long fine thigh and calf lines']],
 ['短躯长腿',1,3,4,3,1,['手臂轻盈，腰线位置偏高，腹部紧实','delicate arms and a short torso with a high toned waist'],['上背紧凑，后腰线位置偏高','a compact upper back with a high waistline'],['髋线偏高，胯部轮廓利落','high-set hips with clean contours'],['双腿比例修长，膝踝过渡清晰','long lower-body proportions with defined knees and ankles']],
 ['长颈柔腰',1,4,2,0,3,['上身线条柔和，胸腰弧度细腻，腰围清晰','a slender upper body with a subtle bust-to-waist curve'],['背肌线条平缓，腰背结合处有浅弧','smooth back muscles with a gently curved waist'],['骨盆两侧曲线舒展','a gentle arc over the pelvis'],['双腿纤长，小腿肚的起伏柔和','slender legs with softly rounded calves']],
 ['窄肩轻肌',1,4,1,3,2,['纤细的上臂带浅肌肉线，腰线偏高且腹部收紧','slender arms with faint muscle definition above a high toned waist'],['肩胛轻微突出，腰背紧实而修长','subtly defined shoulder blades over a long toned back'],['臀部轮廓紧致','firm hip contours'],['腿部肌肉自然起伏，膝盖线条干净','subtle leg muscle definition and clean knee contours']],
])
// prettier-ignore
builds('圆润曲线',[
 ['小巧沙漏',5,0,1,1,0,['上身小巧而丰满，腰线纤细','a petite frame with a full bust and slender waist'],['窄背向腰部明显内收','a compact back tapering distinctly at the waist'],['腰臀对比清楚，臀线饱满圆润','full rounded hips with a defined waist-to-hip curve'],['双腿纤细，踝部小巧','slim legs and fine ankles']],
 ['微弧肩线',5,1,2,1,3,['上身丰满，腰围细，前臂线条柔和','a full bust, slim waist and soft forearm lines'],['圆滑的肩胛过渡到纤细后腰','soft shoulder blades flowing into a slim waist'],['胯部呈平缓圆弧','gently curved hips'],['大腿匀称，小腿线条流畅柔和','proportional thighs and smooth calf curves']],
 ['窄腰长腿',3,4,0,1,1,['上围饱满，胸腰线条形成明显内弧','a full bust tapering to a distinctly narrow waist'],['背部由肩胛下沿渐收至细腰','the back narrows visibly from shoulder blades to waist'],['腰线下方髋骨轮廓清晰','defined hips below the waistline'],['双腿修长，膝骨与踝骨分明','long legs with well-defined knees and ankles']],
 ['柔和梨形',3,2,1,0,0,['上身纤巧，胸腰曲线自然，腰侧轮廓清晰','a delicate upper frame and a natural curve into a defined waist'],['肩背窄，背部自然收束到腰侧','a narrow back tapering gently at the waist'],['臀部圆润，胯宽略大于肩宽','rounded hips slightly wider than the shoulders'],['大腿到踝部逐渐收细','slim legs tapering evenly to the ankles']],
 ['流线侧影',3,3,4,1,0,['胸部饱满，腰线修长内收，手臂自然匀称','a full bust, long slender waist and softly proportioned arms'],['肩胛舒展，腰背内收的弧线清晰','a relaxed upper back with a distinct curve into the waist'],['胯部向两侧圆润展开，臀线饱满','a full rounded sweep from waist to hips'],['双腿纤细，膝盖附近弧线柔和','slim legs with soft contours around the knees']],
])
// prettier-ignore
builds('高挑轮廓',[
 ['长颈高挑',4,6,2,1,1,['丰满的上身与细长腰线衔接，手臂比例修长','a full bust over an elongated slim waist and long arms'],['脊背修长，腰背起伏细腻','an elongated back with a gently curved waist'],['髋骨线条平缓','smooth hip contours'],['腿长突出，膝踝轮廓清楚','very long legs with defined knees and ankles']],
 ['高肩曲线',4,7,3,1,0,['手臂修长，上身丰满，腰部纤细','long arms, full bust and a slender waist'],['肩胛间距宽，腰背明显内收','a broad upper back tapering to a slim waist'],['臀部饱满圆润，腰胯对比鲜明','rounded full hips with a defined waist-to-hip curve'],['双腿纤长，脚踝利落','long slim legs and clean ankle contours']],
 ['直线衣架',1,7,0,2,1,['胸廓窄长，手臂修长，腰侧线条笔直','a long narrow rib cage, elongated arms and straight waist'],['背部轮廓平直，腰部收束轻微','a straight back outline with minimal taper at the waist'],['髋线安定，骨盆比例适中','a level, proportionate hip line'],['腿长显著，膝踝轮廓分明','very long legs with defined knees and ankles']],
 ['高腰匀称',4,5,4,3,0,['上身有自然的体积，腰线高而紧实','natural upper-body volume with a high waist and toned abdomen'],['上背线条简洁，收向较高的腰线','clean upper-back lines tapering into a high waistline'],['臀线圆润，髋部形态匀称','rounded, proportionate hips'],['双腿纤细，腿部线条流畅','slim legs with continuous flowing lines']],
 ['长臂宽肩',0,6,3,4,4,['上臂修长，肩腰比例协调，腰侧平顺','long arms with balanced shoulder and waist proportions'],['肩胛间距稍宽，后腰平顺收束','broad-set shoulder blades and a gradual waist taper'],['髋部偏窄，上下轮廓形成浅倒梯形','narrow hips creating a subtle inverted trapezoid'],['大腿长，膝盖下方自然收细','long thighs tapering below the knees']],
])
// prettier-ignore
builds('运动体态',[
 ['游泳肩背',2,6,3,3,4,['肩臂肌肉分明，腰线略高，腹部平整紧实','defined shoulders and arms above a high waist and toned abdomen'],['背阔肌外缘清晰，腰背紧实','clearly outlined lateral back muscles tapering to a toned waist'],['髋部偏窄，胯线紧凑','narrow compact hips'],['双腿修长，小腿轮廓清楚','long legs and defined calves']],
 ['短跑力量',2,3,0,3,2,['上臂紧实，肋缘下方收向偏高的腰线，腹肌线条自然','firm upper arms, high waist and natural abdominal definition'],['肩背肌肉分明，背部紧致，腰线稍高','defined upper-back muscles and a high toned waist'],['臀部肌肉紧实饱满','firm rounded gluteal contours'],['大腿有力量，小腿肌肉自然收束','powerful thighs and naturally tapered calf muscles']],
 ['轻量健身',2,2,4,4,2,['手臂有细微肌肉线，肩腰比例协调','lightly toned arms with balanced shoulders and waist'],['肩胛下缘清晰，腰背线条匀称','defined lower shoulder blades and a balanced back'],['臀部紧致，髋部比例自然','firm and proportionate hips'],['大腿肌肉线条轻微可见，膝踝利落','subtle thigh definition and clean knees and ankles']],
 ['力量沙漏',7,5,3,1,2,['肩臂结实，上围丰满，腰线纤细有力','strong arms, full bust and a slim athletic waist'],['背部有力量，两侧收向紧致的细腰','strong upper-back contours tapering into a slim firm waist'],['臀线饱满，髋部紧实','full hips with firm contours'],['大腿紧实，肌肉线条延伸到小腿','toned thighs and defined calf muscles']],
 ['柔韧曲线',7,4,4,1,0,['手臂紧实，上身丰满，腰部纤细','toned arms and a full bust over a slender waist'],['肩背紧实，腰线清晰内收','a toned upper back with a clear taper at the waist'],['臀部线条饱满，腰胯衔接圆润','a smooth waist-to-hip curve and rounded hips'],['大腿匀称，小腿细长','proportional thighs and slender calves']],
])
// prettier-ignore
builds('舞者线条',[
 ['芭蕾长线',6,5,2,3,1,['手臂轻盈修长，腰线略高，腹部紧实','long fine arms and a high waist with a toned abdomen'],['肩胛线条柔和，腰背修长，腰线偏高','soft shoulder-blade contours above an elongated back and high waist'],['髋部线条收束而流畅','smooth tapered hip contours'],['双腿修长，膝踝骨点细致','long legs with finely defined knees and ankles']],
 ['舒展直肩',6,4,0,0,1,['手臂修长，胸腰曲线自然，腰线清楚','long arms with a natural bust-to-waist curve and defined waistline'],['上背线条纤长，腰部轻收','a long slender upper back tapering gently at the waist'],['髋线左右平衡','balanced hip contours'],['双腿细长，膝踝轮廓轻巧','slender legs with delicate knees and ankles']],
 ['紧凑轻盈',6,1,1,3,4,['上身短而轻巧，腰线高，腹部收紧','a compact light upper body with a high waist and toned abdomen'],['窄背紧致，后腰线较高','a compact narrow back with a high waistline'],['骨盆纤巧，髋部偏窄','a delicate pelvis with narrow hips'],['腿部线条舒展，脚踝纤细','elongated leg lines and slim ankles']],
 ['现代舞力量',6,3,3,4,2,['手臂线条清晰，肩腰宽度协调，躯干紧致','defined arms and a compact torso with balanced shoulder-to-waist proportions'],['肩胛轮廓清楚，背部肌肉匀称','distinct shoulder blades and balanced back muscles'],['髋部稳健，臀部肌肉紧实','firm hip and gluteal contours'],['大腿肌肉轮廓分明，小腿收束利落','defined thighs and tapered calves']],
 ['柔韧长颈',6,3,2,0,0,['上臂纤细，胸腰过渡自然，腰侧线条细腻','slender upper arms and a natural curve into a defined waist'],['肩背起伏轻柔，后腰自然内收','soft upper-back contours flowing into a gently tapered waist'],['腰胯弧线柔和，臀部圆润','a soft waist-to-hip curve and rounded hips'],['双腿纤细，脚踝轻盈','slim legs with fine ankles']],
])
// prettier-ignore
moods('柔和微笑',[
 ['浅笑迎人',0,'眉间舒展，眼尾轻弯，双唇轻合着扬起两边嘴角','relaxed brows, softly curved eye corners and a closed smile lifted at both corners','gentle closed smile, soft eyes, relaxed brows',[.66,1.06,.04,0,0]],
 ['含蓄抿笑',0,'眉尾放松，下眼睑轻抬，双唇稍抿而唇角扬起','soft brow tails, lifted lower lids and a small smile held behind pressed lips','restrained smile, pressed lips, lifted lower lids',[.45,.97,.025,-.07,0,0,.92]],
 ['笑意初生',0,'眉梢略扬，眼睑微松，唇角刚刚开始上翘','a slight brow lift and relaxed lids with the first upward curl of the lips','hint of a smile, lightly raised brows',[.29,1.1,.1,.09,0]],
 ['眉眼含笑',0,'眉弓舒展，眼角随脸颊抬起，唇线只留浅浅弧度','easy brow arches, cheeks lifting the lower lids and a faint smile along the lip line','smiling eyes, lifted cheeks, subtle smile',[.43,.86,.11,-.06,0]],
 ['柔声致意',0,'眉头微抬，眼睛柔和张开，微笑时双唇留一线缝隙','gently raised inner brows, soft open eyes and a smile with barely parted lips','tender greeting smile, slightly parted lips',[.71,1.08,.17,-.09,.17]],
 ['腼腆笑意',0,'眉心轻收，脸颊微微鼓起，小幅度抬起一边嘴角','brows drawing in slightly, cheeks rounding and one corner of a shy smile lifting','shy asymmetric smile, rounded cheeks',[.48,.99,-.08,.12,0,.13,.92]],
 ['如释重负',0,'眉间松开，上眼睑舒缓，唇角向两侧舒展并轻轻张开','brow tension released, soft upper lids and a relieved smile with parted lips','relieved smile, softened brows, relaxed eyelids',[.64,.9,.07,-.15,.23,0,1.04]],
 ['安慰浅笑',0,'内眉稍抬，眼尾放松，嘴角平缓上扬，脸颊保持柔软','inner brows gently raised, relaxed eye corners and a comforting smile with soft cheeks','reassuring smile, raised inner brows, soft cheeks',[.54,1.02,.28,-.31,0]],
 ['克制欣喜',0,'眉梢提起，眼睛略微睁大，嘴唇抿紧仍能看见两侧笑弧','lifted brow tails, a slight widening of the eyes and two smile creases beside pressed lips','suppressed delight, smiling lip corners, bright eyes',[.82,1.16,.15,.09,0,0,.95]],
 ['从容微笑',0,'眉形平稳，眼尾舒缓伸展，唇角均匀抬起，面颊轻提','steady brows and relaxed eye corners with an even smile and gently lifted cheeks','composed smile, lifted cheeks, relaxed eyes',[.79,1.01,-.01,-.02,0,0,1.05]],
])
// prettier-ignore
moods('明朗笑容',[
 ['露齿轻笑',2,'眉头放松，眼角开始弯起，唇缝里露出少量上齿','easy brows and gently curved eye corners with a sliver of upper teeth in a light smile','light toothy smile, curved eye corners',[.86,.99,.04,0,.35]],
 ['开怀大笑',2,'眉弓抬高，眼尾笑弯，双颊明显提起，张口露出上齿','brows arched high, eye corners crinkling and cheeks rising into an open laugh showing upper teeth','open laughter, raised cheeks, smiling eyes',[1.41,.79,.31,-.15,1.14]],
 ['爽朗一笑',2,'眉峰舒展开来，眼睛清亮，嘴角向外拉开，整齐露出上齿','relaxed brow peaks and bright open eyes above a broad grin showing the upper teeth','wide bright grin, visible upper teeth',[1.16,1.08,.08,.02,.67,0,1.09]],
 ['笑出眼纹',2,'下眼睑随颧肌抬起，眼尾起细纹，嘴角向上牵出明显笑弧','cheek muscles lifting the lower lids into fine smile lines above a deeply curved grin','crinkled eye corners, raised cheeks, deep smile',[1.34,.74,.09,-.1,.59]],
 ['忍不住笑',2,'眉尾微垂，鼻翼轻动，嘴角不对称拉开，露出一点上齿','brow tails softening and nostrils lifting as an uneven grin escapes, upper teeth just visible','escaping grin, uneven smile, soft brow tails',[.97,.91,.13,-.24,.51,.15]],
 ['惊喜绽笑',2,'眉毛明显上扬，双眼张大，嘴角外展并张开成笑','raised eyebrows and widened eyes above a delighted open smile','delighted surprise, raised brows, open smile',[1.08,1.23,.43,.04,.88]],
 ['轻快笑声',2,'眉头轻提，眼角弯起，脸颊有弹力地抬高，开口短促一笑','inner brows lift, eye corners crease and rounded cheeks rise in a quick chuckle','chuckling, rounded cheeks, laughing eyes',[1.17,.85,.18,-.17,.82,0,.97]],
 ['释然笑开',2,'眉心平复，上眼睑放松，唇角大幅舒展，下颌自然松开','brow and upper lids softening as a broad relieved smile releases the lower jaw','easy open smile, loose jaw, relaxed forehead',[1.03,.88,.04,-.09,.75,0,1.04]],
 ['笑声渐歇',2,'眼尾仍有细小笑纹，脸颊略鼓，张开的嘴唇逐渐靠近','fine smile lines lingering near the eyes, cheeks still full and lips coming together after laughter','lingering grin, faint eye creases, small lip gap',[1.07,.8,.025,-.13,.34]],
 ['兴奋欢笑',2,'眉梢向上扬起，双眼带笑，颧肌上提，张开嘴露出上排牙齿','high brow tails and smiling eyes above strongly lifted cheeks and an exuberant toothy laugh','exuberant laugh, elevated brow tails, lifted cheeks',[1.35,.96,.2,.19,1.02,0,1.05]],
])
// prettier-ignore
moods('俏皮互动',[
 ['单侧挑眉',0,'一侧眉峰扬起，同侧眼角微收，唇角轻轻斜翘','one brow raised and the same eye corner narrowing above a crooked smile','raised eyebrow, playful crooked smile',[.46,1.02,.11,.08,0,.27]],
 ['忍笑鼓颊',0,'眼尾向上收拢，双颊微鼓，嘴唇用力抿住笑意','eye corners narrowing, cheeks slightly puffed and lips pressed against a laugh','puffed cheeks, suppressed grin, narrowed eye corners',[.58,.83,.04,.02,0,0,.86]],
 ['狡黠一笑',0,'内眉轻压，眉尾上挑，眼角微眯，嘴角带着明显的偏斜笑弧','inner brows lowered, tails lifted and lids narrowed over a sly asymmetric smile','sly smile, tilted brows, narrowed eyes',[.69,.84,-.19,.35,0,-.22]],
 ['俏皮嘟嘴',1,'眉峰提起，眼睛圆睁，嘴唇轻轻前挺成小圆弧','arched brows and round eyes above a small playful purse of the lips','playful pout, rounded lips, wide eyes',[-.15,1.2,.19,.04,.11,0,.75]],
 ['假装严肃',3,'眉心轻靠，眼睑微紧，嘴唇抿成直线，一边嘴角仍微扬','brows pinched together and lids gently tensed, a straight mouth with one corner betraying a smile','mock seriousness, pressed lips, crooked mouth',[.08,.96,-.29,.4,0,.16]],
 ['淘气露齿',2,'一边眉梢抬高，双眼带笑，嘴角偏向一侧露出上齿','one lifted brow tail, smiling eyes and a lopsided grin showing upper teeth','mischievous grin, one raised brow, upper teeth',[.89,.9,.12,.07,.46,-.23]],
 ['轻轻撇嘴',1,'一侧眉尾抬起，眼神灵动，下唇朝一侧轻偏','one brow tail raised above lively eyes and a lower lip pulled slightly to one side','playful lip twist, raised brow, animated eyes',[-.16,1.08,.06,.07,0,-.21,.92]],
 ['惊喜小口',1,'眉弓抬高，眼睛睁圆，嘴唇缩成小小的惊叹口形','high brow arches and round eyes with lips gathered into a small surprised oval','tiny surprised oval mouth, bright wide eyes',[.08,1.24,.36,-.02,.44,0,.7]],
 ['悄悄发笑',0,'眉间轻松，眼尾微弯，单侧脸颊提起，嘴唇刚刚张开','relaxed brows and curved eye corners, one cheek lifted above a barely parted smile','quiet chuckle, asymmetric cheeks, parted smile',[.81,.94,.06,-.08,.16,.17,.97]],
 ['半信半疑',3,'一边眉头抬高，另一边略收，双眼保持警觉，唇角轻偏','one brow arched while the other draws inward, alert eyes above a tilted mouth','skeptical eyebrow lift, alert eyes, uneven mouth',[-.12,1.06,.02,.19,.06,.26]],
])
// prettier-ignore
moods('平和放松',[
 ['自然静息',1,'眉头平展，眼睑自然张开，双唇轻合，下颌没有紧张感','level brows, naturally open lids, lightly closed lips and a loose jaw','neutral resting face, relaxed jaw, soft brows',[.04,1.04,0,0,0]],
 ['慢慢呼气',1,'眉间松弛，眼轮匝肌放松，嘴唇微张，颊部自然下落','brows and eye muscles relaxing, lips gently parted as the cheeks settle on an exhale','gentle exhale, parted lips, relaxed cheeks',[.01,.95,.04,-.13,.21]],
 ['恬静温和',1,'内眉舒展，眼睑柔和，嘴唇轻合，唇角有很浅的起伏','soft inner brows and relaxed lids with lips settled in the faintest curve','serene expression, soft eyes, relaxed lips',[.18,.98,.1,-.11,0]],
 ['午后慵懒',1,'眉尾放松，上眼睑略沉，脸颊松弛，双唇自然分开一点','easy brow tails, heavy upper lids, soft cheeks and slightly parted lips','languid expression, heavy lids, soft cheeks',[.07,.79,-.04,-.17,.16,0,1.01]],
 ['清醒安定',1,'眉线平缓，双眼清楚张开，嘴唇不施力地贴合','smooth brows and clear open eyes with the lips touching without tension','calm alertness, clear eyes, lightly closed lips',[.02,1.15,.09,-.01,0]],
 ['平静倾听',1,'内眉轻提，眼睑自然展开，两侧唇角放松，面颊静止','slightly lifted inner brows and soft attentive lids, mouth corners at rest and still cheeks','attentive calm, softly raised brows, resting mouth',[.08,1.11,.2,-.19,0]],
 ['舒展眉心',1,'眉头间距舒展，眼尾缓和，唇线平稳，下唇放松','space between the brows, soft eye corners and a level mouth with a relaxed lower lip','unfurrowed brow, level lips, relaxed eyes',[0,.99,.02,-.08,.07]],
 ['安然小憩',1,'眉尾轻落，眼睑微垂而仍保持张开，嘴唇合拢，咬肌放松','brow tails settling, softly hooded eyes still open and a relaxed jaw behind closed lips','restful face, softly hooded eyes, relaxed jaw',[.13,.77,.04,-.21,0]],
 ['温柔包容',0,'内眉上提形成浅弧，眼尾舒展，唇角轻抬，面颊柔和','inner brows lifted into a small arc, easy eye corners and a tender curve at the mouth','gentle warmth, inner brow lift, faint smile',[.33,1.05,.23,-.22,0]],
 ['刚刚放松',1,'眼睑的紧张感渐退，眉心微松，下颌下沉，唇缝稍开','lids releasing tension, brows softening and jaw easing until the lips part slightly','relaxing face, eased brows, slight lip parting',[-.04,.94,-.08,.09,.25]],
])
// prettier-ignore
moods('安静思绪',[
 ['若有所思',1,'眉心轻微聚拢，眼睑稍收，唇线平稳，嘴角放松','inner brows drawing together, lids narrowing a little and lips settling into a level line','thoughtful expression, slightly furrowed brow, level lips',[0,.95,-.14,.21,0]],
 ['回忆浮现',0,'眉头轻轻抬起，上眼睑稍松，嘴角浮出一丝笑意','inner brows lifting softly, upper lids relaxing and a trace of a smile returning','reminiscent smile, soft lids, lifted inner brows',[.29,.92,.17,-.16,.08]],
 ['斟酌措辞',3,'一侧眉头微压，眼神凝定，嘴唇稍抿后在中央分开','one inner brow drawn down over intent eyes, lips gathering and parting slightly at the center','considering words, intent eyes, lightly pursed lips',[-.02,.97,-.17,.27,.14,.09,.87]],
 ['轻轻出神',1,'眉峰放平，眼轮匝肌松开，双唇留一条很细的缝','level brow peaks, relaxed eye muscles and a thin line between the lips','daydreaming expression, soft eyes, slight lip gap',[.02,.88,.01,-.14,.13]],
 ['片刻迟疑',1,'内眉略高，眼睛稍稍睁大，唇角向内收拢，下唇放松','inner brows lifting and eyes widening a touch as the mouth corners draw inward','fleeting hesitation, wider eyes, tentative mouth',[-.06,1.12,.19,-.25,.11,0,.92]],
 ['默默认同',0,'眉头松开，眼尾轻柔收起，嘴角抿出短短的弧度','brows easing apart, eyes softening at the corners and lips curving in quiet agreement','quiet approval, soft eye corners, restrained smile',[.38,.92,.02,-.04,0,0,.97]],
 ['沉思抿唇',3,'眉心向内压低，眼睑略紧，双唇相压，颊部保持平静','inner brows pressing down, lids tensing and lips held together against still cheeks','pensive expression, knitted brows, pressed lips',[-.05,.9,-.26,.29,0,0,.96]],
 ['欲言又止',1,'眉头轻抬，眼周微紧，唇缝张开后停住，下颌略松','inner brows raised, a little tension around the eyes and parted lips paused before speech','hesitant speech, tense eye corners, parted lips',[-.09,.95,.24,-.19,.29]],
 ['似懂非懂',3,'眉峰一高一低，眼睛微微睁大，唇角只在一侧轻收','uneven brow arches and slightly widened eyes with a small pull at one mouth corner','puzzled look, uneven brows, tentative lips',[-.14,1.1,.08,.05,.05,-.16]],
 ['想通一刻',0,'眉间舒张，双眼突然明亮，嘴角从平直转为向上','brow tension releasing, eyes brightening and the mouth curving into a small smile of realization','sudden recognition, bright eyes, small smile',[.44,1.17,.23,.01,.15]],
])
// prettier-ignore
moods('专注坚定',[
 ['全神贯注',3,'眉头轻压，眼睑收紧，双唇平稳轻合，下颌线清楚','inner brows lowered, lids intent and lips closed evenly above a steady jaw','focused eyes, lowered inner brows, steady jaw',[0,.96,-.32,.4,0]],
 ['临场决心',3,'眉间聚拢，眼睛有力张开，嘴唇抿紧，咬肌稍绷起','knitted brows, alert open eyes and firmly pressed lips with tension in the jaw','determined expression, tense brow, firm lips',[-.11,1.09,-.35,.42,0,0,.98]],
 ['细致观察',3,'眉头靠近，眼尾轻收，嘴角放松，双唇稍有缝隙','brows edging inward and eye corners narrowing while the relaxed lips part slightly','careful scrutiny, narrowed lids, soft mouth',[0,.81,-.21,.29,.11]],
 ['屏息等待',3,'眉梢定住，上眼睑抬起，唇线收直，脸颊微绷','steady brows and lifted upper lids above a straight mouth and taut cheeks','held breath, alert eyes, still lips',[-.05,1.17,-.04,.08,0]],
 ['凝神推敲',3,'两侧眉头不对称地靠拢，眼睑紧凑，下唇略向内收','inner brows knitting unevenly over narrowed eyes as the lower lip tucks in','analytical focus, uneven brow furrow, tucked lip',[-.07,.88,-.26,.35,0,-.1,.91]],
 ['认真倾听',3,'眉峰稍抬，眼睛安静张开，唇缘轻贴，下颌保持稳定','slightly lifted brow peaks and still open eyes, lips touching above a steady jaw','attentive listening, slightly arched brows, still jaw',[.04,1.12,.06,.17,0]],
 ['笃定微笑',0,'眉心稳定，眼尾微收，下颌放松，双唇抿出自信的浅弧','steady brows, gently narrowed eye corners and a confident closed smile over a relaxed jaw','quiet confidence, small smile, steady eyes',[.48,.93,-.13,.18,0]],
 ['蓄力一刻',3,'眉头下压，眼周紧绷，鼻翼略张，嘴唇微开','inner brows drawn down, focused lids tensed and lips parting slightly beneath flared nostrils','braced expression, tense eyes, parted lips',[-.08,.93,-.37,.45,.21]],
 ['坚定回应',3,'眉线略向内倾，眼睛清晰张开，嘴角轻收，唇缝短暂打开','brows sloping inward above clear eyes as the lips part for a firm reply','resolute reply, clear eyes, firm mouth',[.03,1.05,-.22,.32,.27]],
 ['紧盯细节',3,'眉间短促地收紧，两侧眼睑收窄，抿住嘴唇但脸颊放松','a small furrow between the brows, lids narrowed and lips pressed over relaxed cheeks','intense scrutiny, narrowed eyes, pinched brow',[-.08,.76,-.3,.36,0]],
])
// prettier-ignore
moods('冷调克制',[
 ['清冷平静',4,'眉线平稳，眼睑稍收，嘴唇合拢，唇角略低','steady brow line, slightly narrowed lids and closed lips with gently lowered corners','cool composure, narrowed lids, low lip corners',[-.21,.92,-.08,.08,0]],
 ['疏离淡然',4,'眉尾自然平落，上眼睑略沉，嘴角放平，下颌放松','softly descending brow tails and heavy upper lids above a level mouth and relaxed jaw','detached expression, heavy lids, level mouth',[-.05,.81,.02,-.18,0]],
 ['冷静审视',4,'一边眉尾略扬，眼角收紧，双唇轻抿，面颊不露笑意','one brow tail lifted, eye corners narrowing and lips pressed above still cheeks','appraising expression, one raised brow, pressed lips',[-.13,.84,-.11,.23,0,.17]],
 ['克制不悦',4,'眉头轻拢，眼睑压低，嘴角下沉，咬肌稍有起伏','brows gathering above lowered lids, lip corners dipping as the jaw firms','restrained displeasure, lowered lids, tense jaw',[-.39,.87,-.24,.28,0]],
 ['庄重自持',4,'眉峰端平，眼睛稳定张开，双唇轻合成直线，两颊收稳','balanced brows and steady open eyes, lips closed in a straight line with still cheeks','solemn expression, steady open eyes, straight lips',[-.04,1.04,-.05,.07,0,0,1.03]],
 ['淡淡反问',4,'一边眉弓上提，另一边眼睑略收，嘴角稍偏，唇缝微开','one brow arch lifting above a questioning mouth, the opposite eyelid tightening slightly','cool questioning look, asymmetric brows, slight lip gap',[-.11,.93,.01,.13,.12,-.24]],
 ['冷峻锋利',4,'眉头压低，眉峰向外挑起，眼尾收窄，唇角向下绷住','inner brows low and tails sharply lifted, eyes narrowing over a tense downturned mouth','stern expression, angular brows, downturned lips',[-.32,.78,-.36,.51,0]],
 ['漠然放空',4,'眉头不施力，眼皮略重，脸颊松弛，双唇无意识地微分','unfurrowed brows, heavy eyelids and slack cheeks above lips parted almost imperceptibly','aloof calm, heavy eyelids, relaxed mouth',[-.14,.76,-.03,-.11,.13]],
 ['隐约冷笑',4,'眉尾挑高，眼角收紧，仅有一侧唇角扬起，另一侧平直','high brow tails, tight eye corners and a restrained half-smile lifting only one corner','dry half-smile, sharp brows, narrowed eyes',[.21,.87,-.18,.32,0,.2]],
 ['沉着警觉',4,'眉间稍紧，眼睛清醒张开，嘴角平直，面部肌肉保持克制','a slight brow furrow, alert open eyes and a controlled, level mouth','controlled alertness, alert eyes, slight furrow',[-.09,1.09,-.17,.25,0]],
])
// prettier-ignore
moods('好奇惊喜',[
 ['好奇发问',1,'眉峰微扬，眼睛张大，嘴角放松，两唇留有轻微开口','brow peaks lifting, eyes opening wide and relaxed lips parting in curiosity','curious expression, lifted brows, parted lips',[.11,1.18,.25,.08,.2]],
 ['意外发现',1,'眉弓突然抬起，眼睑舒展，双唇张成小小椭圆','brows arching suddenly, lids widening and lips opening into a small oval','surprised discovery, wide eyes, oval lips',[0,1.23,.49,.09,.52,0,.83]],
 ['恍然大悟',2,'内眉明显提起，眼神明亮，嘴角外扬，双唇打开准备回应','inner brows raised, eyes brightening and lips opening into a smile of recognition','realization, bright eyes, open smile',[.64,1.16,.31,-.19,.51]],
 ['兴致盎然',0,'眉峰轻快挑起，眼睛有神，面颊上提，双唇带笑微分','arched brows and lively eyes, cheeks lifting into a lightly parted smile','eager expression, bright eyes, parted smile',[.71,1.17,.16,.12,.24]],
 ['难以置信',1,'内眉抬高并靠近，眼睛明显睁大，下颌松开，唇角稍低','inner brows drawing up together, eyes widening and jaw dropping beneath lowered lip corners','disbelief, raised inner brows, dropped jaw',[-.18,1.24,.44,-.28,.48]],
 ['小小疑惑',3,'眉心靠拢，一侧眉峰扬起，眼睛仍张开，双唇轻轻收窄','a furrow between uneven brow peaks, open eyes and lips softly drawn together','mild puzzlement, uneven brows, gathered lips',[-.08,1.11,-.1,.25,0,.18,.89]],
 ['屏息惊叹',1,'眉弓高扬，双眼睁大，颊肌放松，嘴唇圆张','high brow arches, wide eyes and relaxed cheeks with a rounded open mouth','awed expression, rounded mouth, high brows',[.01,1.27,.44,.04,.69,0,.81]],
 ['期待答案',0,'眉头略升，眼睛自然睁大，嘴角轻翘，唇线轻轻抿住','brows rising slightly and eyes opening wider over a small expectant closed smile','anticipation, wide bright eyes, pursed smile',[.35,1.15,.24,-.08,0,0,.95]],
 ['突然听见',1,'一侧眉梢迅速抬起，上眼睑提起，嘴唇微开，面颊定住','one eyebrow lifting quickly, upper lids raised and cheeks still above slightly parted lips','alert surprise, one raised brow, parted lips',[.01,1.2,.2,.06,.19,-.2]],
 ['好像认出',0,'眉头由紧到松，眼角微收，嘴角轻抬，露出试探的笑意','brows easing apart, eye corners narrowing and lips lifting into a tentative smile of recognition','tentative recognition, soft smile, narrowing eyes',[.41,.92,.07,.04,.1,.09]],
])
// prettier-ignore
moods('细腻情绪',[
 ['轻微担心',1,'内眉上提并向中间靠近，眼周稍紧，唇角向下弯','inner brows lifting together, a little tension around the eyes and downturned lip corners','mild worry, raised inner brows, downturned lips',[-.27,1.05,.23,-.33,0]],
 ['浅浅失落',1,'眉峰放低，眼睑沉静，嘴角自然下沉，下颌放松','brow peaks lowering, eyelids settling and mouth corners dropping over a relaxed jaw','quiet disappointment, lowered lids, downturned mouth',[-.35,.88,.02,-.21,0]],
 ['欲哭未哭',1,'眉头抬高，眼睑微紧，眼缘发亮，下唇略绷，嘴角向下','raised inner brows, taut lids with glistening edges and a tense lower lip curving downward','on the verge of tears, lifted inner brows, tense lower lip',[-.47,.95,.38,-.47,.09]],
 ['默默挂念',1,'眉心微拢，眼尾柔和，嘴唇轻贴，外侧唇角稍低','a slight inner brow pinch, gentle eye corners and closed lips with subtly lowered edges','quiet concern, gentle eyes, soft frown',[-.19,.98,.11,-.24,0]],
 ['不舍微笑',0,'内眉向上弯起，眼尾略收，嘴角勉强上扬，下唇保持微紧','inner brows arching up, eye corners tightening above a wistful smile held in the lower lip','wistful smile, raised inner brows, tense lips',[.34,.91,.34,-.39,0,0,.96]],
 ['轻声叹息',1,'眉间渐松，上眼睑稍垂，嘴唇狭窄地张开，下颌放松','brow tension easing, upper lids softening and jaw relaxing through a narrow opening of the lips','soft sigh, drooping lids, parted lips',[-.16,.83,.13,-.23,.34,0,.91]],
 ['勉强镇定',3,'眉头靠拢，眼睛强作平稳地张开，唇线抿紧，脸颊略绷','inner brows drawn in, eyes held steadily open and lips pressed against taut cheeks','strained composure, steady eyes, tight lips',[-.2,1.1,-.09,.16,0,0,.94]],
 ['微微委屈',1,'内眉抬起，眼尾稍垂，下唇向前鼓起，两侧唇角下压','raised inner brows, softened outer lids and a protruding lower lip with downturned corners','hurt expression, raised inner brows, lower-lip pout',[-.43,.96,.28,-.36,0,0,.84]],
 ['不安犹豫',1,'眉间轻拧，眼睛稍微张大，唇线错开一点，嘴角略偏','brows knitting, eyes widening slightly and lips parting unevenly at one corner','uncertain expression, arched inner brows, uneven lips',[-.17,1.15,.09,-.19,.15,-.13]],
 ['感动含笑',0,'内眉柔和上提，眼缘微亮，脸颊轻抬，唇角带着笑意微微分开','softly lifted inner brows, moist eye rims and raised cheeks above a small parted smile','touched smile, moist eyes, soft brow lift',[.49,.94,.29,-.31,.16]],
])
// prettier-ignore
moods('戏剧张力',[
 ['惊愕停顿',1,'眉毛高高抬起，眼睛明显睁大，下颌下落，嘴唇自然张开','brows lifted high, eyes wide and lower jaw dropping into a startled open mouth','startled expression, wide eyes, dropped jaw',[-.11,1.27,.52,.03,.79]],
 ['警惕戒备',3,'眉心下压，双眼有力睁开，唇角向内收，咬肌略紧','inner brows lowering over wide watchful eyes, lip corners drawn in and jaw muscles tense','guarded expression, tense jaw, watchful eyes',[-.14,1.16,-.32,.48,0,0,.92]],
 ['据理力争',3,'眉头下压，眉尾外挑，眼周紧张，嘴唇张开准备强调字音','knitted inner brows, high tails and intense eyes above lips opening on an emphatic syllable','emphatic speech, furrowed brows, intense eyes',[-.12,.98,-.37,.49,.43]],
 ['隐忍怒意',4,'两眉用力靠近，眼睑紧缩，嘴角下压，唇线牢牢合住','brows pulling firmly together, narrowed eyes and downturned lips held tightly shut','contained anger, knitted brows, clenched lips',[-.42,.82,-.4,.54,0,0,1.02]],
 ['愤懑反驳',4,'眉心绷紧，一侧眉峰稍高，眼睛收窄，唇缝偏向一侧打开','a tense brow with one higher peak, narrowed eyes and lips parting unevenly for a retort','frustrated retort, uneven brows, tense mouth',[-.3,.89,-.31,.42,.31,.16]],
 ['无声抗议',4,'眉尾下落，眼睛睁开，双颊略绷，下唇抿紧向外推','brow tails dropping above open eyes, cheeks tensing and the pressed lower lip pushing out','silent protest, tensed cheeks, pushed lower lip',[-.32,1.09,.08,-.27,0,0,.86]],
 ['努力忍泪',1,'内眉高提，眼角收紧，唇线颤动般不对称，两侧嘴角向下','inner brows lifted high, eye corners tightening and downturned lips held just off center','holding back tears, strained eyes, uneven frown',[-.51,.87,.39,-.48,.07,.11,.93]],
 ['轻唤一声',1,'眉头舒展，眼睛清醒张开，脸颊放松，唇口收圆发音','unfurrowed brows, alert open eyes and relaxed cheeks above a rounded speaking mouth','soft call, rounded speaking lips, open eyes',[.06,1.1,.09,-.02,.48,0,.86]],
 ['开怀欢呼',2,'眉峰扬起，眼睛弯出笑意，面颊提起，嘴角向外大幅展开','raised brow peaks and smiling eyes with high cheeks above a wide open cheer','joyful cheering, wide open grin, raised cheeks',[1.19,1.01,.34,.08,1.21,0,1.08]],
 ['胜利笑容',2,'眉线向外轻挑，眼神坚定，嘴角张开扬起，露出上齿','brows lifting outward above determined eyes and a triumphant smile showing upper teeth','triumphant grin, determined eyes, high brow tails',[1.08,.94,-.12,.27,.67,0,1.04]],
])
