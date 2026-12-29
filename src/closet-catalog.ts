import { additions } from './closet-collection.ts'
import { resolveColor } from './closet-materials.ts'

export const closetSlots = [
  'top',
  'bottom',
  'dress',
  'outer',
  'socks',
  'shoes',
  'accessory',
  'earrings',
  'bag',
  'hat',
  'belt',
] as const
export type ClosetSlot = (typeof closetSlots)[number]
export const slotNames: Record<ClosetSlot, string> = {
  top: '上衣',
  bottom: '下装',
  dress: '连身',
  outer: '外搭',
  socks: '袜装',
  shoes: '鞋履',
  accessory: '颈饰',
  earrings: '耳饰',
  bag: '包袋',
  hat: '头饰',
  belt: '腰饰',
}
export const accessorySlots: ClosetSlot[] = ['accessory', 'earrings', 'bag', 'hat', 'belt']
export const stackOrder: ClosetSlot[] = [
  'socks',
  'dress',
  'top',
  'bottom',
  'belt',
  'outer',
  'shoes',
  'accessory',
  'earrings',
  'bag',
  'hat',
]
export type Design = {
  id: string
  slot: ClosetSlot
  name: string
  en: string
  detail: string
  detailEn: string
  color: string
  fabric: string
  /** Drawing subtype for clothes, pose-renderer ID for shoes/hosiery. */
  form: string
  group: string
}
/** Each id is permanent once issued, including after later sorting/filtering.
 * The material, fit and color live outside the cut so they can be overridden. */
function line(slot: ClosetSlot, group: string, source: string): Design[] {
  return source
    .trim()
    .split('\n')
    .map((row) => {
      const [id, form, name, en, c, fabric, detail, detailEn] = row.split('|')
      const color = resolveColor(c)
      if (!color) throw Error('未知单品颜色 ' + c + ' / ' + id)
      return { id, slot, group, form, name, en, color, fabric, detail, detailEn }
    })
}
export const closetPieces: readonly Design[] = [
  ...line(
    'top',
    '背心与吊带',
    `
t01|tank|圆领背心|scoop tank|象牙白|cotton|宽肩带顺着肩线，领缘有一圈双针线|broad straps and twin stitching around the neck
t02|strap|细肩带吊带衫|spaghetti strap camisole|墨黑|satin|浅荡领堆出两道柔褶，肩带后端有小调节环|a shallow cowl with two soft folds, rear strap sliders
t03|strap|交叉细带上衣|cross-back camisole|酒红|charmeuse|两根窄带在肩胛之间交叉，内衬平服|slender straps crossing between the shoulder blades over a smooth lining
t04|halter|挂脖背心|halter top|雾蓝|jersey|窄带在颈后打结，前片放射收褶|a nape tie with gathers fanning across the front
t05|tank|运动工字背心|racerback vest|松绿|rib|肩带后收成工字，腋下嵌一道窄滚条|racerback straps and piped armholes
t06|strap|双带短上衣|double strap crop top|雪白|knit|每肩两根平行细带，衣摆收在高腰线|paired slender straps and a high-waist hem
t07|one|斜肩背心|asymmetric tank|钴蓝|stretch|单肩宽带接斜裁弧领，侧腰打褶|one broad strap, a slanted curved neckline and side gathers
t08|strap|蕾边吊带|picot camisole|藕粉|silk|花边沿V领绕到后片，细带平行下落|picot edging around a V-neck, thin parallel straps
t09|strap|方领系带上衣|bow strap top|蜂蜜黄|flaxblend|肩带系成平结，前片做两道公主线|flat shoulder bows and two princess seams
t10|bandeau|平口短上衣|strapless top|墨黑|scuba|无肩带平口有内置支撑，下缘微呈弧形|reinforced straight neckline with a curved hem
t11|tank|侧结背心|side-knot tank|杏橙|modal|右侧衣摆束成小结，另一侧垂落|one knotted hem corner with the other hanging loose
t12|halter|交叠挂脖衫|crossed halter|松绿|crepe|颈下两片交叠，腰带在背后收束|cross-over neckline and a sash tied at the back
t13|strap|抽褶吊带|smocked camisole|浅紫|poplin|窄肩带连到松紧褶片，腰际散开一圈小荷叶|thin straps, smocking and a small peplum
t14|tank|方领内搭|square-neck shell|雪白|rib|直肩带内侧有对比色包边，衣摆平齐|contrast binding along the wide straps and a level hem
t15|halter|系颈上衣|tie-neck blouse|酒红|georgette|颈侧长飘带自然下垂，轻纱下有同色底布|a long tie at the neck and a matching opaque foundation
t16|one|圆环单肩衫|ring-strap top|湖绿|stretch|金属小环连接左肩衣片，斜边平整|a small metal ring joining the left shoulder
t17|tank|不对称背心|asymmetric hem tank|藏蓝|twill|前片斜裁成尖角，腰侧保留一排包扣|a pointed bias hem and covered side buttons
t18|strap|打揽短吊带|shirred crop camisole|珊瑚橘|seersucker|上缘密排松紧抽褶，短摆压细线|elastic shirring along the upper edge and a narrow hem
t19|bandeau|弧领抹胸上衣|curved strapless bodice|梅紫|duchesse|弧形上缘嵌骨条，内层完整衬托|a curved boned upper edge and structured lining
t20|strap|层叠细带衫|layered camisole|象牙白|chiffon|窄带接双层斜摆，下层平整不透|fine straps and two diagonal hems over an opaque base
`,
  ),
  ...line(
    'top',
    '衬衫与罩衫',
    `
t21|shirt|卷袖衬衫|rolled-sleeve shirt|鼠尾草绿|linen|翻领沿肩线铺开，袖口挽至小臂|turn-down collar and cuffs rolled to the forearms
t22|shirt|尖领衬衫|point-collar shirt|雪白|poplin|单排贝壳扣，袖口压两道挺褶|pearly buttons and two crisp cuff pleats
t23|shirt|古巴领短衫|camp shirt|焦糖棕|flaxblend|开领下有方形贴袋，下摆开小衩|open collar, patch pocket and small side vents
t24|shirt|牛津领衬衣|button-down shirt|雾蓝|oxford|两枚小扣固定领尖，后片做箱褶|buttoned collar points and a back box pleat
t25|bow|领结衬衫|pussy-bow blouse|象牙白|silk|宽飘带打松结，灯笼袖收在细腕带|a loose bow and balloon sleeves gathered into narrow cuffs
t26|puff|泡泡袖小衫|puff-sleeve blouse|藕粉|cotton|方领两侧细抽褶，袖球压入窄袖箍|square-neck shirring and narrow sleeve bands
t27|shirt|西部尖角衬衣|western shirt|水洗蓝|denim|尖角过肩和弧形袋盖用双线勾边|double topstitching on pointed yokes and curved pocket flaps
t28|tunic|立领长衫|stand-collar tunic|雪白|ramie|半开门襟藏扣，后摆比前摆稍长|a half placket with hidden buttons and a dipped back
t29|wrap|交裹衬衫|wrap shirt|鸢尾紫|crepe|V领交叠，腰侧扁带打短结|an overlapping V-neck closed by flat side ties
t30|bell|荷叶领衫|ruffle-neck blouse|浅紫|chiffon|小荷叶围住领缘，喇叭袖口透光，衣身有衬|a ruffled collar, light bell cuffs and lined body
t31|shirt|短款结摆衬衣|tie-front blouse|蜂蜜黄|madras|翻领短袖，前摆两角系在腰上|short sleeves with front tails knotted at the waist
t32|shirt|半门襟衬衣|popover shirt|岩灰|chambray|窄尖领延续至低调半门襟，袖口两粒扣|a slim collar, short placket and two-button cuffs
t33|puff|花瓣袖上衣|petal-sleeve top|雪白|eyelet|两层袖片交叠成花瓣，后领开一枚水滴扣眼|overlapping petal sleeves and a small back keyhole
t34|tunic|中式短衫|Mandarin blouse|酒红|brocade|小立领接右斜襟，盘扣末端垂小穗|stand collar, diagonal frog fasteners and short tassels
t35|shirt|水手领衫|sailor blouse|藏蓝|cotton|宽领片沿后背垂落，边缘两道浅滚条|a broad back collar with two pale ribbons
t36|off|一字肩衬衣|off-shoulder blouse|珊瑚橘|voile|领口一圈低起伏荷叶，配稳定内衬|a low ruffle across the shoulders with a secure lining
t37|bow|丝巾领衬衣|scarf-neck blouse|松绿|satin|领片延伸成一宽一窄两条飘带|uneven scarf tails extending from the collar
t38|vest|无袖衬衣|sleeveless blouse|浅驼|twill|利落小尖领，双排细褶沿前襟向下|pointed collar with twin rows of pintucks
t39|tunic|褶裥罩衫|pleated tunic|雾蓝|muslin|弧形过肩下排细褶，袖口有抽绳|pleats beneath a curved yoke and a cuff drawstring
t40|shirt|斜门襟衬衫|offset-placket blouse|墨黑|silk|偏置单排扣从左领尖斜落至下摆|buttons running diagonally from the left collar
`,
  ),
  ...line(
    'top',
    '日常与运动',
    `
t41|tee|圆领短袖|crew-neck tee|雪白|jersey|领口细窄包边，肩线齐肩|a narrow collar band and set-in shoulders
t42|tee|落肩短袖|drop-shoulder tee|岩灰|cotton|宽袖落至肘上，领后有半月贴布|wide sleeves above the elbow and a half-moon neck facing
t43|polo|网球翻领衫|tennis polo|雪白|pique|藏蓝细条沿领缘和短袖口平行展开|slim navy tipping at the collar and cuffs
t44|polo|半拉链运动衫|zip polo|松绿|poly|拉链收进一枚小布挡，腋下拼网眼|a covered zipper end and mesh side panels
t45|long|海魂衫|Breton top|藏蓝|jersey|船形领，浅色横条从胸线延伸至长袖|boat neck and pale stripes extending onto the sleeves
t46|hood|抽绳连帽衫|drawstring hoodie|藕粉|terry|帽绳带小金属头，腹前袋口斜切|metal-tipped cords and angled pouch openings
t47|sweat|插肩卫衣|raglan sweatshirt|银灰|fleece|袖缝从领口斜接腋下，罗纹长袖口|sloping seams and elongated rib-knit cuffs
t48|tee|亨利领上衣|Henley top|象牙白|rib|圆领下三粒哑光小扣，包边细窄|three matte buttons below a narrowly bound collar
t49|tank|长款运动内搭|longline sports top|墨黑|stretch|宽肩带，弧形拼接线连接宽下围|broad straps and contoured seams meeting a wide underband
t50|long|拇指孔训练衫|thumb-loop training top|钴蓝|stretch|低立领，袖口延伸盖住手背|a low stand neck and extended cuffs with thumb loops
t51|tee|两色棒球衫|baseball tee|象牙白|cotton|深色插肩袖，弧形下摆略长|contrasting raglan sleeves and a rounded hem
t52|tee|方袋短袖|pocket tee|浅驼|linen|左胸方袋，袋口一条细绗线|a chest patch pocket edged in fine stitching
t53|sweat|半拉链绒衫|half-zip pullover|浅紫|fleece|宽立领内藏撞色拉链，袖口有细松紧|a contrast zip tucked into a high collar and elastic cuffs
t54|polo|橄榄球衫|rugby shirt|酒红|cotton|白色硬领，宽横条穿过插肩袖|a crisp white collar and broad sleeve bands
t55|long|开指骑行服|cycling jersey|湖绿|poly|反光条沿长袖向后转折，后腰有扁袋|reflective bands following long sleeves to a flat rear pocket
t56|wrap|芭蕾系带衫|ballet wrap top|藕粉|modal|前片贴合交叠，细带绕腰一圈|crossed panels with a slender waist tie
t57|hood|短款连帽衫|cropped hoodie|雾蓝|scuba|双层帽子，短下摆穿一条扁抽绳|a double hood and flat drawcord at the cropped hem
t58|tee|棒球排扣衫|buttoned baseball jersey|雪白|poly|弧形V领，门襟两侧嵌窄彩条|a curved V-neck with thin piping along the placket
t59|tank|瑜伽长背心|yoga tank|鸢尾紫|stretch|后背Y字带，侧缝滑向前片|a Y-back and forward-curving seams
t60|sweat|短立领球衣|funnel-neck warm-up|珊瑚橘|poly|撞色插肩拼片，侧边两道透气孔|contrast raglan panels and paired side vents
`,
  ),
  ...line(
    'top',
    '针织与层次',
    `
t61|long|高领打底衫|turtleneck|墨黑|rib|高领翻折一层，竖向凹棱延伸到下摆|a folded collar and vertical ribs continuing to the hem
t62|vest|V领针织背心|V-neck sweater vest|橄榄绿|cable|领口嵌两道细边，宽肩遮住袖窿|twin collar stripes and extended shoulders
t63|long|船领薄衫|boat-neck pullover|浅紫|cashmere|领边贴齐锁骨，七分袖收窄|a broad flat neckline and tapered three-quarter sleeves
t64|sweat|绞花毛衣|cabled sweater|象牙白|merino|中心一列粗绞花，袖身是平针|central rope-like cables against plain sleeves
t65|off|翻折露肩衫|fold-over off-shoulder knit|酒红|knit|横向双层翻边轻贴上臂|a double fold resting across the upper arms
t66|long|方领针织衫|square-neck sweater|焦糖棕|rib|方领四角有并针线，袖口较长|mitred neck corners and elongated cuffs
t67|polo|针织领短衫|knitted polo|浅驼|knit|小翻领下留无扣开口，罗纹腰头|an open collar without buttons and a ribbed waistband
t68|sweat|宽袖圆领衫|balloon-sleeve sweater|藕粉|mohair|落肩接蓬松宽袖，袖口收成密褶|dropped shoulders and gathered voluminous sleeves
t69|vest|双扣西装马甲|tailored waistcoat|炭灰|wool|深V门襟两粒扣，两侧开窄嵌袋|a deep two-button V and narrow welt pockets
t70|strap|钩花吊带衫|crochet camisole|象牙白|crochet|肩带由连缀花片组成，主体有同色衬布|floral straps with an opaque matching underlayer
t71|one|露单肩毛衫|one-shoulder sweater|梅紫|chenille|斜领延伸成一条长袖，另一肩收边|one long sleeve and a diagonally bound shoulder
t72|puff|灯笼袖毛衫|lantern-sleeve jumper|雾蓝|boucle|小圆领，短袖下缘缩入罗纹|a round neck and puff sleeves ending in narrow ribs
t73|wrap|侧扣针织衫|asymmetric cardigan top|湖绿|knit|两枚树脂扣将交叠衣片固定在侧腰|two resin buttons closing the overlap at the side waist
t74|tunic|钩边罩衫|crochet-edged tunic|浅驼|flaxblend|宽摆开小衩，袖边一圈钩针小扇形|a split wide hem and scalloped crocheted cuffs
t75|long|长袖蕾丝衫|lace blouse|雪白|lace|领沿花齿细密，长袖透光，衣身有实色衬里|scalloped collar, translucent sleeves and an opaque lined bodice
t76|sweat|半高领毛衣|minimal mock neck|岩灰|cashmere|半高领贴颈，袖窿缝线稍偏后|a mock collar and armhole seams shifted to the back
t77|bell|微喇袖短衫|flared cuff knit|墨黑|rib|长袖口向外散开，短摆略高于自然腰|gently flared cuffs and a short waist hem
t78|off|横领短上衣|Bardot top|雪白|satin|露肩横领打两道软褶，袖口在上臂收束|twin folds along a Bardot collar and snug sleeve ends
t79|vest|不对称马甲|asymmetric waistcoat|栗棕|suede|一侧驳领较宽，单粒扣偏离前中|one broad lapel and a single off-center button
t80|bell|灯芯纹上衣|fluted top|松绿|rib|袖口和下摆压出波浪状拷边|lettuce edging on the cuffs and hem
`,
  ),

  ...line(
    'bottom',
    '长裤与牛仔',
    `
b01|straight|高腰直筒牛仔裤|high-rise straight jeans|水洗蓝|denim|窄腰带穿过五个袢，裤口轻叠在鞋面|a narrow belt through five loops, hems breaking over the shoes
b02|straight|中腰牛仔裤|mid-rise jeans|藏蓝|selvedge|裤脚卷起一折，后袋压双线|single cuff turns and twin-stitched back pockets
b03|wide|双褶阔腿裤|double-pleat wide trousers|炭灰|wool|腰头两道深褶，裤腿顺直垂至鞋面|two deep waist pleats falling straight to the shoes
b04|flare|微喇长裤|bootcut trousers|墨黑|stretch|贴合上腿，膝下微微张开|a close upper leg opening gently below the knee
b05|flare|复古喇叭裤|bell-bottoms|栗棕|cord|高腰双扣，膝下裙摆状展开|double waist buttons and a broad flare below each knee
b06|straight|九分西裤|cropped tailored trousers|岩灰|gabardine|裤中线平直，裤口离脚踝一指|pressed center lines and hems above the ankle
b07|cargo|口袋工装裤|utility cargo pants|橄榄绿|ripstop|大腿外侧立体袋盖，裤口抽绳|bellowed side pockets and drawcord cuffs
b08|carrot|锥形烟管裤|tapered cigarette pants|藏蓝|twill|窄腰头，剪裁从膝盖向脚踝渐收|a narrow waistband tapering from knee to ankle
b09|straight|直筒通勤裤|straight slacks|炭灰|twill|斜插袋紧贴两侧，裤口压一圈明线|slanted pockets and topstitched hems
b10|wide|亚麻系带裤|drawstring palazzo pants|象牙白|linen|宽松裤腿，圆绳在前腰系松结|roomy legs with a loose cord knot at the waist
b11|slim|贴腿裤|skinny trousers|墨黑|nappa|腰侧隐形拉链，踝侧露短拉链头|a concealed side fastening and slim ankle zips
b12|carrot|束脚慢跑裤|joggers|银灰|terry|弧形口袋，脚踝处有宽罗口|curved pockets and wide rib cuffs
b13|slim|拼接运动裤|running leggings|梅紫|stretch|宽弹力腰头，弧形拼片绕过膝外侧|a broad elastic waist and arched knee inserts
b14|cargo|木工裤|carpenter pants|焦糖棕|canvas|右侧工具袢，双层弧形膝片|a utility loop and reinforced knee patches
b15|flare|侧衩喇叭裤|slit flare pants|雪白|stretch|膝下线条外展，脚背正中开小衩|a soft flare with small center-front hem splits
b16|wide|垂坠褶裤|plissé trousers|鸢尾紫|satin|细密风琴褶从弹力腰垂至鞋跟|slim accordion pleats cascading from the waist
b17|carrot|弧形茧裤|barrel-leg trousers|浅驼|twill|侧缝在膝部外弯，裤脚向内折|curved side seams and tapered cuffs
b18|straight|侧条运动裤|track pants|松绿|poly|两道白色条纹沿侧缝延至脚踝|twin white side stripes reaching the ankles
b19|slim|踩脚裤|stirrup leggings|墨黑|jersey|平滑高腰，细带从脚心下方绕过|smooth high waist and slim straps below the arches
b20|wide|七分裙裤|cropped culottes|酒红|crepe|宽裤管落在小腿，深褶遮住分片|wide calf-length legs with deep front pleats
`,
  ),
  ...line(
    'bottom',
    '短裤与裙裤',
    `
b21|shorts|反折牛仔短裤|cuffed denim shorts|水洗蓝|denim|口袋压铜铆钉，裤边外卷两指宽|copper rivets and broad rolled edges
b22|shorts|双褶西装短裤|pleated tailored shorts|浅驼|twill|两道短褶压出直线，斜口袋贴合胯侧|two pressed pleats and slanted hip pockets
b23|bermuda|百慕大短裤|Bermuda shorts|象牙白|linen|直筒裤腿刚好及膝，侧边开小衩|straight to the knees with small side vents
b24|shorts|弧边跑步短裤|dolphin shorts|钴蓝|poly|白边沿弧形裤口绕至两侧|white binding tracing curved leg openings
b25|shorts|腰封高腰短裤|paperbag shorts|焦糖棕|flaxblend|高腰抽褶，宽腰带收成蝴蝶结|a gathered waist with a broad sash bow
b26|bike|骑行短裤|cycling shorts|炭灰|stretch|贴合大腿至膝上，宽脚口无缝压边|close to the thigh with seamless above-knee hems
b27|shorts|侧袋工装短裤|cargo shorts|橄榄绿|ripstop|裤侧加方形袋盖和织带拉片|square side flaps with webbed pulls
b28|skort|百褶网球裙裤|pleated tennis skort|雪白|poly|短百褶裙下缝同色运动短裤，边缘藏蓝滚条|matching shorts under pleats with navy piping
b29|skort|不对称短裙裤|asymmetric skort|墨黑|wool|斜片遮住短裤前侧，腰头单扣|a diagonal front panel over tailored shorts
b30|shorts|扇贝边短裤|scalloped shorts|浅紫|eyelet|圆弧裤口锁花边，实色同色衬里|scalloped bound hems and a matching opaque lining
b31|shorts|皮革短裤|tailored leather shorts|栗棕|nappa|阔腰袢，裤脚略向外张开|broad belt loops and gently flared legs
b32|shorts|横带运动短裤|track shorts|珊瑚橘|jersey|侧边撞色贴条接入裤口，腰头有抽绳|contrasting bands and a drawstring waist
b33|shorts|蕾边家居短裤|lace-trim lounge shorts|藕粉|satin|两侧圆角开衩，裤口压一圈窄花边|curved side vents and fine lace edging
b34|bermuda|及膝斜褶裤|pleat-front walking shorts|藏蓝|gabardine|腰头偏扣，前片深斜褶延至膝上|offset waistband with deep diagonal pleats
b35|skort|裹片运动裙裤|wrap running skort|湖绿|stretch|短裙外片在左侧交叠，内层短裤贴合|a left wrap panel over close-fitting shorts
`,
  ),
  ...line(
    'bottom',
    '半裙与短裙',
    `
b36|pleat|高腰百褶半裙|pleated skirt|象牙白|twill|窄褶从腰间散至小腿，边缘包细线|knife pleats opening to mid-calf and a bound hem
b37|mini|侧扣短裙|button-front mini|酒红|wool|A字短摆在膝上，左侧斜排银扣|an A-line mini with silver buttons on the left
b38|pencil|高腰铅笔裙|pencil skirt|炭灰|gabardine|收胯直筒裙身，后中衩开至膝下|a straight tailored line with a back vent below the knee
b39|midi|斜裁缎面裙|bias-cut midi skirt|香槟金|satin|腰头平整，斜裁裙摆在小腿轻微起伏|a smooth waistband and a floating bias hem
b40|circle|复古伞裙|circle skirt|松绿|cotton|宽裙摆在及膝处荡开，侧边隐形袋|a full knee-length sweep with concealed side pockets
b41|pleatmini|格纹百褶短裙|plaid pleated mini|栗棕|plaid|腰下直落一段后释放宽褶，皮扣收腰|broad released pleats with a small leather buckle
b42|long|及踝长裙|ankle skirt|墨黑|chiffon|外层长裙在脚踝汇成波纹，内衬到小腿|a rippling ankle hem over a calf-length lining
b43|mini|包臀短裙|fitted mini skirt|墨黑|stretch|贴身直筒短裙，侧缝压双道线|a fitted straight mini with twin side seams
b44|midi|扣襟牛仔裙|button-front denim skirt|水洗蓝|denim|金属扣沿前中排至膝盖，磨白下摆过膝|front metal buttons and a faded below-knee hem
b45|pencil|侧衩中裙|slit midi skirt|梅紫|velvet|左侧单衩到膝间，直身裙侧有隐形拉链|a left knee-high opening and hidden side zip
b46|tier|分层长裙|tiered maxi skirt|象牙白|gauze|三层抽褶，最下层在脚踝处铺开|three gathered tiers ending around the ankle
b47|circle|泡泡半裙|bubble skirt|钴蓝|taffeta|膝上蓬圆裙摆向内翻折|rounded above-knee hem tucked under
b48|mini|双口袋灯芯短裙|pocket mini|焦糖棕|cord|两只方袋位于高腰头下，短摆圆角|two square pockets and a rounded short hem
b49|pleat|明制马面裙|horse-face skirt|朱红|brocade|正中长方裙门平整，两侧深褶，裙脚饰金线|a flat front panel, side pleats and gold embroidery
b50|long|鱼尾长裙|fishtail skirt|朱红|duchesse|膝下拼入六片三角摆，扫至脚面|six triangular godets flaring below the knee
b51|midi|绑带围裹裙|wrap skirt|湖绿|linen|交叠前片由腰侧扁带收紧，裙长至小腿|a mid-calf overlap fastened with flat side ties
b52|pleatmini|刀褶短裙|knife-pleat mini|藏蓝|twill|细百褶短摆压一圈撞色细条|narrow pressed pleats with a contrasting border
b53|mini|直摆皮裙|straight mini skirt|墨黑|nappa|高腰短直摆，前侧外露金属拉链|a high-rise mini with an exposed metal zip
b54|tier|荷叶短裙|ruffle mini skirt|藕粉|georgette|短裙外层叠两层荷叶边，里布平整|double flounces over an opaque short skirt
b55|circle|点纹伞裙|dotted circle skirt|浅紫|swiss|细点纱叠在不透色底裙上，圆摆至膝下|a below-knee dotted overskirt over an opaque slip
b56|long|细裥长裙|accordion maxi skirt|银灰|metallic|风琴细褶片垂至脚踝，窄腰头贴合|fine pleats to the ankles below a slender waistband
b57|mini|工装短裙|cargo mini skirt|岩灰|canvas|短裙两侧有风琴袋和细长织带|accordion pockets with fabric tabs
b58|midi|侧褶过膝裙|side-pleat midi|鼠尾草绿|crepe|褶线向左腰汇拢，弧形下摆过膝|pleats fanning from the left waist to a curved midi hem
b59|pencil|后排扣裙|back-button pencil skirt|雪白|wool|直筒裙膝下收窄，后片单排包扣|straight lines narrowing below the knee and rear covered buttons
b60|pleatmini|撞色褶裙|inverted-pleat mini|松绿|wool|短裙前片两道深倒褶内嵌浅色|light contrasting panels inside two deep box pleats
`,
  ),
  ...line(
    'dress',
    '吊带与露肩',
    `
d01|slip|细带缎裙|slip dress|墨黑|satin|V领细吊带，斜裁裙身顺着腰线落至膝上|fine straps framing a V-neck and bias hem above the knee
d02|slip|荡领吊带裙|cowl slip dress|香槟金|charmeuse|浅荡领叠三道褶，低背肩带交叉，裙长至小腿|a draped neckline, crossed back straps and a midi hem
d03|halter|系颈长裙|tie-neck maxi dress|酒红|crepe|挂脖系带，腰际斜褶从一侧散开至脚面|a halter tie and diagonal gathers falling to the floor
d04|one|斜肩短裙|one-shoulder mini dress|鸢尾紫|stretch|单肩宽带接入斜领，侧边抽褶贴合短裙|a wide asymmetric strap and gathered mini hem
d05|off|露肩长礼服|Bardot gown|松绿|duchesse|翻折一字肩，前片公主线，A字长摆|a folded off-shoulder neckline and princess seams into an A-line train
d06|bandeau|平口礼裙|strapless cocktail dress|墨黑|velvet|无肩带上缘内置支撑，直筒裙摆在膝间开小衩|an internally supported straight edge with a knee-length vent
d07|slip|花边吊带裙|lace-edged slip|象牙白|silk|细带接花边方领，短裙底边有同色叶纹|narrow straps, lace-edged square neck and a leaf-trimmed short hem
d08|halter|挂脖褶裙|halter sundress|湖绿|chiffon|颈后系紧，宽腰封下散出过膝褶裙，配同色内衬|a halter tie and wide sash above lined midi pleats
d09|slip|双带短裙|double-strap mini|钴蓝|taffeta|两组窄肩带连接心形领，短摆向外撑起|paired straps framing a sweetheart neckline and a flared mini
d10|off|一字肩短裙|off-shoulder mini|藕粉|rib|领边平直贴肩，短袖斜收，裙摆到膝上|straight shoulder band, angled short sleeves and above-knee hem
`,
  ),
  ...line(
    'dress',
    '日常与中式',
    `
d11|qipao|短袖旗袍|short-sleeve qipao|酒红|damask|立领接斜襟盘扣，肩部绣金叶，及膝直摆|a standing collar, diagonal frog fasteners and gold leaves on one shoulder
d12|shirt|腰带衬衫裙|belted shirt dress|雾蓝|poplin|小尖领单排扣，腰间活结，过膝弧摆|a pointed collar, waist knot and curved midi hem
d13|wrap|裹身连衣裙|wrap dress|朱红|silk|交叠深V领，腰侧宽带绕系，及膝裙摆随步展开|a deep crossed V, broad sash and knee-length overlap
d14|puff|方领花园裙|garden dress|雪白|eyelet|方领泡泡袖，抽褶腰身，过膝伞裙带不透内衬|square neck, puff sleeves and a lined flared skirt
d15|polo|翻领网球裙|polo dress|松绿|pique|白色翻领与短袖口呼应，膝上短褶裙|a white collar, matching cuffs and above-knee pleats
d16|tee|直身短袖裙|T-shirt dress|岩灰|jersey|罗纹圆领，落肩袖，及膝下摆留短侧衩|a ribbed crew neck and knee-length hem with side vents
d17|long|高领针织裙|turtleneck dress|焦糖棕|rib|高领长袖，连身纹路在腰间微收，下摆到小腿|continuous vertical ribs tapering at the waist over a midi hem
d18|qipao|斜襟新中式裙|Mandarin column dress|湖绿|jacquard|立领下仅一枚玉扣，七分袖，裙身顺直过膝|a jade collar clasp, bracelet sleeves and a straight midi skirt
d19|bell|交领长裙|cross-collar robe dress|浅紫|georgette|交领沿边收光，宽袖披垂，长裙带完整衬里|a bound crossover collar, broad sleeves and a lined long skirt
d20|puff|娃娃领蓬裙|Peter Pan collar dress|藏蓝|cotton|弧形白领和短泡袖，层叠膝上伞摆|a curved white collar, puff sleeves and tiered short hem
`,
  ),
  ...line(
    'dress',
    '礼服与连体',
    `
d21|mermaid|长袖鱼尾礼服|long-sleeve mermaid gown|墨黑|velvet|船领，贴身长袖，膝下鱼尾摆向后拖地|boat neck, fitted sleeves and a fishtail train
d22|gown|星点纱裙|star-dotted gown|藏蓝|tulle|细肩带和弧形领，金色小点散在有衬长摆上|a curved camisole neckline and golden specks on a lined train
d23|gown|珠绣晚礼服|beaded evening gown|银灰|bead|无袖V领，腰间放射珠纹向下散入直身长裙|sleeveless V-neck and rays of beads down a column skirt
d24|long|蕾丝晚装|lace evening dress|梅紫|lace|小立领，透光长袖，有衬裙身及踝，后腰系缎带|a stand neck, translucent sleeves and lined ankle hem with a back bow
d25|wrap|双排扣西装裙|blazer dress|雪白|gabardine|缎光驳领，两排对称扣，长袖和直线短摆|lustrous lapels, twin button rows, long sleeves and a short straight hem
d26|romper|翻领连体短裤|shirt romper|橄榄绿|twill|短袖贴袋，腰间窄带收紧，连身短裤翻边|short sleeves, patch pockets, a narrow belt and cuffed shorts
d27|jumpsuit|吊带连体长裤|strappy jumpsuit|酒红|crepe|细肩带接方领，腰间细褶，阔腿长裤垂至鞋面|fine straps, square neckline and wide legs falling to the shoes
d28|jumpsuit|工装连体裤|utility boiler suit|浅驼|canvas|长袖前拉链，腰间抽带，直筒长裤压双线|a front zip, belted waist and twin-stitched straight legs
d29|romper|露肩连体短装|Bardot playsuit|雾蓝|linen|露肩横领，宽松短袖，裤腿前中褶至大腿中段|a Bardot neckline, loose sleeves and pleated mid-thigh shorts
d30|swim|方领连体泳衣|square-neck swimsuit|墨黑|swim|宽肩带连接整片后背，侧腰白色滚条，全长内衬|wide straps, pale side piping and a full opaque lining
`,
  ),
  ...line(
    'outer',
    '针织与轻外搭',
    `
o01|cardi|短款开衫|cropped cardigan|珊瑚橘|rib|棕色圆扣，门襟下缘收在腰上|brown round buttons and ribbed welts at the waist
o02|cardi|绞花开衫|cable cardigan|象牙白|cable|两侧各一列绞花，圆领缀奶油扣|two cabled sides with cream buttons
o03|longcardi|过膝针织外套|duster cardigan|炭灰|cashmere|平直垂襟，左右贴袋开口朝上|long straight edges and deep patch pockets
o04|shrug|芭蕾短外衫|ballet shrug|浅紫|mohair|两片弧形短前襟由细带系在胸前|curved cropped panels tied with fine ribbons
o05|shirt|薄纱开襟衫|sheer overshirt|雪白|chiffon|长袖透光，门襟由两层薄纱交叠|translucent sleeves and layered plackets
o06|cardi|钩针小外套|crochet jacket|鼠尾草绿|crochet|镂空小方格，袖口收一圈花齿|open squares and scalloped cuffs
o07|vest|针织长马甲|sleeveless cardigan|焦糖棕|merino|无袖深V领，下摆开两道短衩|a deep V and paired hem vents
o08|cape|披肩斗篷|capelet|酒红|velvet|弧形披肩到肘，领口有古铜扣链|a curved elbow-length cape with bronze collar chain
o09|longcardi|长款罩衫|beach cover-up|象牙白|lace|小花沿开襟排列，宽袖，长摆至小腿|a floral open front, wide sleeves and a calf-length hem
o10|kimono|宽袖短披衫|kimono jacket|湖绿|silk|平直领边，袖身宽方，短摆披至腰间|straight collar bands and broad squared sleeves
o11|shrug|花边短披肩|lace bolero|藕粉|chantilly|肩头有细褶，薄袖收在肘上|fine shoulder tucks and sheer elbow sleeves
o12|wind|连帽防晒衫|sun hoodie|雾蓝|wind|薄帽檐和拇指孔长袖，门襟嵌细拉链|a short visor, thumb loops and a slender front zip
`,
  ),
  ...line(
    'outer',
    '夹克与西装',
    `
o13|denim|短牛仔夹克|cropped trucker jacket|水洗蓝|denim|尖领，金属扣，胸前对称尖袋盖|pointed collar, metal snaps and paired pointed pocket flaps
o14|blazer|单扣西装|single-button blazer|墨黑|wool|窄驳领，一粒包扣，腰部省道略收|narrow lapels and curved darts to one button
o15|blazer|双排扣西装|double-breasted blazer|藏蓝|gabardine|戗驳领，肩部有支撑，两排黄铜扣|structured peak lapels and twin rows of brass buttons
o16|biker|斜拉链机车夹克|biker jacket|墨黑|leather|翻折驳领压铆钉，腰侧有调节袢|riveted lapels, asymmetric zip and side tabs
o17|bomber|棒球夹克|varsity jacket|松绿|felt|象牙白拼袖，领口和下摆有双色罗纹|ivory sleeves and striped rib edging
o18|bomber|飞行员夹克|flight bomber|橄榄绿|nylon|短立领，左臂窄拉链袋，腰侧斜袋盖|low collar, left sleeve pocket and angled flaps
o19|denim|工装短外套|chore jacket|浅驼|canvas|圆角翻领，三只方形贴袋落位不对称|rounded collar and asymmetric patch pockets
o20|cardi|无领短西装|collarless jacket|藕粉|tweed|毛边沿门襟走一圈，胸前双口袋|fringed placket and twin upper pockets
o21|vest|西装背心|tailored gilet|岩灰|plaid|无袖带窄驳领，背部有一枚束带扣|sleeveless lapels and a back cinch buckle
o22|wind|抽绳冲锋衣|hooded shell|珊瑚橘|ripstop|压胶口袋拉链，帽绳穿过两个小锁扣|sealed pockets and cord locks at the hood
o23|biker|翻毛短夹克|shearling jacket|栗棕|suede|翻领和袖口露出蓬松浅色衬边|broad lapels and fluffy pale cuff lining
o24|shirt|格纹厚衬衫|plaid shacket|酒红|flannel|落肩翻领，大方口袋配一粒牛角扣|drop shoulders and large horn-button pockets
o25|blazer|长款休闲西装|relaxed blazer|雪白|flaxblend|宽驳领低扣位，衣长盖胯|low button stance and hip-covering relaxed length
o26|vest|短款羽绒背心|puffer vest|银灰|puffer|高立领，横向绗线在腋下变窄|padded stand collar and tapering quilt channels
`,
  ),
  ...line(
    'outer',
    '风衣与大衣',
    `
o27|trench|双排扣风衣|trench coat|浅驼|gabardine|大翻领和肩袢，腰带在一侧打结|broad lapels, epaulets and a belt tied on one side
o28|coat|长款系带大衣|wrap coat|栗棕|overcoat|落肩驳领，宽腰带收起过膝衣摆|broad belted fronts and a below-knee hem
o29|coat|直筒长大衣|column coat|炭灰|herringbone|长窄驳领，后腰一条扣袢，后摆开衩|slim lapels, a back belt tab and walking vent
o30|trench|短摆风衣|short trench|鼠尾草绿|twill|宽覆肩，袖口扣带，衣摆到髋上|storm flap and cuff tabs above a high hip hem
o31|duffle|牛角扣大衣|duffle coat|藏蓝|felt|连帽，前襟三对粗绳牛角扣，两侧方袋|a hood, three corded toggles and patch pockets
o32|puffer|面包羽绒服|quilted puffer|雪白|puffer|短款立领，粗分格绗缝，袖口收紧|stand collar, broad baffles and elasticated cuffs
o33|cape|长斗篷|full cape|墨黑|wool|领下金属暗钩，侧边留出手臂开口|a concealed neck hook and slits for both arms
o34|coat|立领中式大衣|Mandarin coat|梅紫|brocade|领下盘扣至腰，衣身直垂至小腿|frog closures below a standing collar and a straight midi hem
o35|duffle|长款派克外套|parka|松绿|wind|腰间抽绳，连帽，鱼尾后摆|a cinched waist, hood and fishtail back
o36|puffer|长款绗缝大衣|quilted overcoat|银灰|puffer|圆领，菱形绗线，膝侧开短衩|a crew neck, diamond stitching and knee vents
`,
  ),
  ...line(
    'socks',
    '连裤袜',
    `
s01|1|薄款连裤袜|fine tights|墨黑|stretch|薄款柔雾，腿侧有轻微深浅渐变|a fine matte gradient following the curves of the legs
s02|2|竖纹连裤袜|ribbed tights|象牙白|rib|竖向罗纹延伸至脚尖|slender wales down to the toe
s03|3|哑光连裤袜|opaque tights|炭灰|knit|不透色织面平滑|smooth opaque finish
s04|4|微光丝袜|satin-sheen stockings|浅驼|stretch|小腿外侧有窄而柔和的反光|thin gentle highlights on the outer calves
s05|5|点点丝袜|dotted tights|墨黑|mesh|小圆点棋盘状均匀错落|tiny evenly staggered woven dots
s06|6|花纹连裤袜|floral tights|炭灰|lace|花枝沿小腿外侧盘旋|floral vines following the outer calves
s07|7|绒面连裤袜|velvet tights|酒红|velvet|绒面顺光微亮，脚面平整|directional shine and a smooth instep
s12|1|后缝丝袜|seamed tights|墨黑|nylon|后侧细线从脚跟直至大腿|a fine rear line from heel to thigh
s13|6|菱纹长袜|diamond stockings|银灰|net|小菱格均匀贴合腿部|regular diamond lattice following the legs
s14|5|星点丝袜|star tights|藏蓝|swiss|星点疏落散在外侧|scattered stars toward the outer leg
s15|4|肤色薄袜|neutral sheer tights|杏橙|stretch|薄而均匀，脚趾处细密加固|a fine even knit and a reinforced toe
s16|2|暖绒厚袜|winter tights|栗棕|merino|平织袜身在脚踝轻轻堆叠|soft dense knit gathering near the ankle
`,
  ),
  ...line(
    'socks',
    '短袜与中筒',
    `
s08|8|蕾边短袜|ankle socks|象牙白|cotton|袜口一圈小花边|a narrow lace cuff
s09|9|罗纹中筒袜|ribbed crew socks|银灰|rib|罗口平滑贴在小腿中部|flat cuffs at mid-calf
s10|10|条纹运动袜|sports socks|雪白|cotton|两道藏蓝线围住袜口|twin navy cuff bands
s81|9|透窗中筒袜|window panel crew socks|浅紫|mesh|小腿外侧竖排三块透纱小方窗，袜口平织|three sheer square side panels below a close-knit cuff
s17|8|透明点袜|dotted ankle socks|墨黑|mesh|薄袜筒布满圆点，实色袜尖|dotted mesh and solid toe caps
s18|9|堆堆袜|slouch socks|浅驼|cable|小腿下方自然叠出横向褶|soft horizontal folds above the ankle
s19|10|船袜|no-show socks|银灰|cotton|袜口低于鞋沿|a low edge hidden by the shoes
s20|9|菱格中袜|argyle socks|藏蓝|intarsia|袜身交叠大菱格，平整脚面|large overlapping diamonds above a smooth instep
s21|9|系带袜|ribbon socks|藕粉|knit|缎带在脚踝绕一圈打结|a small satin bow tied around each ankle
s22|10|高筒球袜|knee sports socks|雪白|rib|宽条纹袜口位于膝下|broad striped cuffs under the knees
s23|8|荷叶边袜|ruffled socks|浅紫|stretch|袜口起一圈小波浪|wavy fluted cuffs
s24|9|登山厚袜|hiking socks|橄榄绿|wool|袜跟和前脚掌加深织色|reinforced darker heel and forefoot
`,
  ),
  ...line(
    'shoes',
    '平底与休闲',
    `
f01|1|低帮板鞋|low-top sneakers|象牙白|leather|浅灰橡胶底，细系带|pale rubber soles and fine laces
f02|2|一字带玛丽珍|Mary Janes|墨黑|patent|圆头，一条横扣带，低方跟|round toes and a single strap over block heels
f03|3|蝴蝶结平底鞋|ballet flats|香槟金|satin|浅圆口缀小蝴蝶结|shallow rounded vamps with tiny bows
f06|6|金扣乐福鞋|horsebit loafers|焦糖棕|leather|鞋面装金属衔扣，鞋跟叠层|metal bits and stacked heels
f10|10|高帮帆布鞋|high-top sneakers|藏蓝|canvas|白色系带，橡胶包头|white laces and rubber toe caps
f11|11|绗缝拖鞋|padded slippers|杏橙|puffer|交叉绗线和软厚底|diamond quilting and cushioned soles
f12|12|网面跑鞋|running shoes|雾蓝|poly|弧形拼色侧片，厚缓震底|curved panels and sculpted cushioning
f13|6|厚底便士鞋|penny loafers|酒红|nappa|横饰带中间开菱形孔，厚齿底|a diamond slot and lugged soles
f14|1|复古训练鞋|terrace trainers|松绿|suede|T形鞋头拼片，生胶底|T-toe overlays and gum soles
f15|3|方头芭蕾鞋|square-toe flats|朱红|nappa|浅口露脚背，鞋头方正|a low vamp and squared toes
f16|2|双扣带鞋|double-strap Mary Janes|雪白|patent|两道细带绕过脚背，金色扣件|two fine straps and gold fasteners
f17|1|一脚蹬|slip-on sneakers|岩灰|canvas|鞋舌两侧松紧三角片，平底|triangular elastic gussets and flat soles
f18|3|草编便鞋|espadrilles|浅驼|flaxblend|鞋底一圈草绳编边|rope braid circling a flat sole
f19|12|越野鞋|trail trainers|珊瑚橘|ripstop|加固鞋头和深齿大底|reinforced toe guards and deep tread
f20|10|高帮篮球鞋|basketball high-tops|雪白|leather|脚踝厚垫，侧面透气孔|padded collars and perforated side panels
`,
  ),
  ...line(
    'shoes',
    '高跟与凉鞋',
    `
f04|4|尖头细高跟|pointed pumps|墨黑|satin|尖头，浅口，细高跟|pointed toes, low vamp and slim stiletto heels
f05|5|方头猫跟鞋|kitten-heel slingbacks|酒红|leather|细后带贴着脚跟，鞋头方正|slim heel straps and square toes
f09|9|细带凉鞋|strappy sandals|香槟金|nappa|两道窄带交叠，低跟|crossed narrow straps on low heels
f21|4|脚踝带高跟|ankle-strap pumps|朱红|patent|圆扣细带环绕脚踝，细跟|slender buckle straps circling the ankles and slim heels
f22|5|后空穆勒鞋|heeled mules|象牙白|leather|封闭方头，后空，方块低跟|closed square toes and open backs with block heels
f23|9|罗马凉鞋|gladiator sandals|栗棕|leather|平底，三道细带向脚踝交叉|three crossing straps on flat soles
f24|4|金属扣高跟|buckle pumps|银灰|metallic|方钻小扣置于尖头鞋面正中|small square crystal buckles on pointed toes
f25|9|缠带凉鞋|lace-up sandals|梅紫|satin|窄丝带从脚背交叉系至踝上|narrow ribbons crisscrossed above the ankles
f26|5|珍珠低跟鞋|pearl slingbacks|雪白|silk|后带缀小颗珍珠，低猫跟|pearl-trimmed heel straps and kitten heels
f27|9|坡跟草编鞋|espadrille wedges|浅驼|straw|坡形编织鞋底，踝带打结|braided wedge soles and knotted ankle ties
f28|11|宽带拖凉鞋|pool slides|湖绿|rubber|宽弧面单带，模压厚底|one curved broad band and thick molded soles
f29|4|防水台高跟|platform heels|藏蓝|velvet|厚前台，圆头和宽方跟|a raised platform with rounded toes and block heels
f30|5|V口细跟鞋|V-cut heels|藕粉|suede|深V形鞋口，低直细跟|V-shaped vamps and low slim heels
`,
  ),
  ...line(
    'shoes',
    '短靴与长靴',
    `
f07|7|系带短靴|lace-up boots|墨黑|leather|金属鞋眼和齿纹厚底|metal eyelets and chunky tread
f08|8|及膝长靴|knee-high boots|栗棕|leather|靴筒挺直，方粗跟|structured shafts and block heels
f31|7|切尔西靴|Chelsea boots|焦糖棕|suede|两侧松紧拼片，后跟提袢|elastic side panels and rear pull tabs
f32|8|西部牛仔靴|western boots|焦糖棕|nappa|靴筒弧形绣线，斜跟尖头|curved stitching along the shafts, pointed toes and slanted heels
f33|8|过膝软靴|over-knee boots|墨黑|suede|柔软靴筒在膝弯处留短褶|soft shafts wrinkling behind the knees
f34|7|袜靴|sock boots|墨黑|rib|弹力靴筒贴合脚踝，细跟尖头|close elastic shafts with pointed toes and slim heels
f35|7|方头踝靴|ankle boots|象牙白|leather|方头，短拉链沿内侧缝|box toes and short inside zippers
f36|8|骑士靴|riding boots|墨黑|leather|及膝靴筒上缘配金属侧扣|metal side buckles above straight knee shafts
f37|7|登山靴|hiking boots|浅驼|suede|撞色鞋带穿金属钩，防滑底|contrasting laces threaded through hooks and ridged soles
f38|8|高筒雨靴|Wellington boots|橄榄绿|rubber|靴筒外侧有调节带，圆头低跟|adjustable calf straps and rounded low heels
`,
  ),
  ...line(
    'accessory',
    '项链',
    `
n01|chain|小圆牌项链|medallion necklace|银灰|silver|细链中央垂一枚圆形小牌|a fine chain with a small disc pendant
n02|chain|水滴吊坠|teardrop pendant|松绿|gem|水滴切面落在锁骨中央|a faceted drop resting between the collarbones
n03|beads|短珍珠项链|short pearl strand|象牙白|pearl|大小渐变的圆珠贴合颈根|graduated beads at the base of the neck
n04|choker|缎带颈圈|ribbon choker|墨黑|satin|窄带中间有一颗金属珠|a narrow ribbon with a metal bead
n05|chain|双层链|layered chains|香槟金|gold|两道细链间距两指，下层小星坠|two spaced chains with a tiny star below
n06|beads|彩珠短链|beaded collar|湖绿|glass|切面小珠中等距穿入金珠|small faceted beads with gold spacers
n07|choker|开口颈环|open torque|银灰|silver|圆弧两端保留短间隙|a small opening between rounded tips
`,
  ),
  ...line(
    'accessory',
    '围巾与领饰',
    `
n08|scarf|小方巾|neck scarf|酒红|silk|对角卷起，在颈侧系平结|a diagonal fold tied in a flat side knot
n09|scarf|长围巾|long scarf|浅驼|cashmere|绕颈一圈，两端垂细流苏|one loose loop with fringed ends
n10|bow|窄领带|slim tie|藏蓝|satin|小结垂直落在衣襟正中|a small knot centered over the placket
n11|bow|蝴蝶领结|bow tie|墨黑|velvet|双层蝴蝶结横向舒展|a compact double bow
n12|scarf|轻纱飘带|floating neck tie|浅紫|chiffon|长短不一的两片飘带随风扬起|two uneven tails lifted by a breeze
`,
  ),
  ...line(
    'earrings',
    '耳饰',
    `
e01|stud|珍珠耳钉|pearl studs|象牙白|pearl|圆珠紧贴耳垂|small round beads on the lobes
e02|hoop|细圆环耳饰|hoop earrings|香槟金|gold|细环垂至下颌上方|thin hoops reaching above the jaw
e03|drop|长链耳坠|threader earrings|银灰|silver|两截细链末端饰小方块|slender chains tipped with tiny cubes
e04|drop|水滴耳坠|drop earrings|湖绿|gem|水滴切面垂在金属小圈下|faceted drops below narrow metal loops
e05|hoop|开口耳环|open hoops|墨黑|acetate|半圆弧边缘有抛光圆角|a glossy rounded half-circle profile
e06|stud|花瓣耳夹|flower clips|浅紫|glass|五片釉彩花瓣围成一朵小花|five glazed petals around a small center
e07|drop|流苏耳饰|tassel earrings|朱红|silk|丝线从小金帽下垂至下颌|thread tassels hanging below gold caps
e08|stud|星形耳钉|star studs|银灰|silver|小颗五角星的边缘有斜切面|tiny stars with beveled edges
e09|hoop|扭绳耳圈|rope hoops|香槟金|gold|立体绳纹环绕整圈|raised cable texture around each ring
e10|drop|几何方片耳饰|square drops|栗棕|wood|细金属杆连接两片小方片|two small squares joined by a fine bar
`,
  ),
  ...line(
    'bag',
    '包袋',
    `
g01|tote|帆布托特|canvas tote|象牙白|canvas|两条长肩带延伸到包底，侧面有折缝|long handles stitched to the base with folded gussets
g02|cross|翻盖小包|flap bag|墨黑|leather|窄肩带斜跨，方形金属扣在包盖中央|a fine crossbody strap and centered square clasp
g03|baguette|腋下包|baguette bag|酒红|patent|短带下是扁长弧形包身|an elongated curved body below a short strap
g04|clutch|晚宴手包|envelope clutch|银灰|metallic|窄长信封翻盖，边缘嵌一圈细金属框|a narrow envelope flap with a metal frame
g05|bucket|抽绳水桶包|bucket bag|焦糖棕|suede|圆形底部，袋口皮绳收褶|a circular base and gathered drawstring rim
g06|baguette|半月包|crescent bag|雾蓝|nappa|外弧线有双针缝线，拉链藏在内弧|double stitching outside and a concealed zip along the inner arc
g07|tote|草编篮包|market basket|浅驼|rattan|上宽下窄，两只半圆提手|a flared rim and semicircular handles
g08|cross|链条肩包|chain shoulder bag|藕粉|nappa|菱格包面压软绗线，肩带为细金链|a softly quilted face on a narrow gold chain
g09|clutch|珠绣晚宴包|beaded clutch|香槟金|bead|弧形口金扣，包身密排珠绣|a curved kiss-lock frame and dense beading
g10|bucket|褶口小包|drawstring pouch|松绿|satin|提手拧成细绳，袋口形成花形|twisted handles and a gathered flower-like opening
g11|tote|双把公文包|structured satchel|栗棕|croc|硬挺矩形包身有短双把和细锁扣|a rigid rectangular body, short handles and a slim lock
g12|cross|斜挎邮差包|messenger bag|橄榄绿|canvas|宽织带和两只外置皮扣|broad webbing and twin leather fasteners
`,
  ),
  ...line(
    'hat',
    '头饰',
    `
h01|sun|宽檐草帽|wide-brim sunhat|浅驼|straw|宽帽檐略下弯，帽围一条深色缎带|a floppy brim and dark hatband
h02|cap|棒球帽|baseball cap|藏蓝|cotton|弧形帽檐压六道线，帽顶有包扣|a curved stitched visor and covered crown button
h03|beret|贝雷帽|beret|酒红|felt|柔软帽冠轻倾向一侧|a softly tilted crown
h04|bucket|渔夫帽|bucket hat|橄榄绿|twill|斜向帽檐压多道同心线|a sloping brim with concentric seams
h05|band|蝴蝶发带|bow headband|藕粉|satin|宽发带在耳侧折成双层结|a broad band folded into a double side bow
h06|bow|长尾发结|hair ribbon|墨黑|velvet|后脑处系长尾结，带尾悬在发侧|a back bow with long hanging tails
h07|beanie|翻边针织帽|knit beanie|象牙白|rib|两指宽翻边，帽顶放射并针|turned cuff and radial crown seams
h08|band|珍珠发箍|pearl headband|雪白|pearl|细箍上等距嵌珠|a slim band set with spaced pearls
h09|pin|叶形发簪|leaf hairpin|香槟金|gold|细柄一侧有叶片垂链|a leaf charm dangling from a slim stem
h10|sun|小礼帽|short-brim fedora|炭灰|felt|帽顶中央捏褶，前檐微压|a pinched crown and dipped front brim
`,
  ),
  ...line(
    'belt',
    '腰饰',
    `
l01|belt|窄皮带|slim belt|栗棕|leather|细长方形黄铜扣和单个皮带袢|a rectangular brass buckle and a single keeper
l02|belt|方扣腰带|square buckle belt|墨黑|nappa|宽带两侧压线，矩形银扣|a broad stitched strap with rectangular silver hardware
l03|sash|丝巾腰带|sash belt|酒红|silk|宽带在左侧系结，两端不等长|a side knot with uneven tails
l04|chain|双层腰链|chain belt|香槟金|gold|一长一短两道链从腰侧垂落|two chains draped at different heights
l05|belt|编织腰带|braided belt|浅驼|rattan|交错编条连接圆形扣环|interlaced strips meeting a circular buckle
l06|sash|刺绣腰封|embroidered obi|松绿|brocade|宽腰封压出折线，后腰叠结|a broad pleated sash with a layered back knot
l07|belt|圆铆钉皮带|studded belt|炭灰|leather|小圆铆钉沿带边排成双线|two rows of domed studs along the edges
l08|chain|银色流苏腰链|fringe belt|银灰|silver|短链穗沿胯侧排开|short tassels fanning out along one hip
`,
  ),
  ...additions.flatMap(([slot, group, source]) => line(slot, group, source)),
]
// The legacy bare-leg option is a valid setting but never a counted garment.
const legacyBareLegs = line(
  'socks',
  '不穿袜装',
  's11|11|不穿袜装|bare legs|银灰|cotton|腿部保留自然肤色|natural leg tone, no hosiery',
)
export const designsById = new Map([...closetPieces, ...legacyBareLegs].map((a) => [a.id, a]))
