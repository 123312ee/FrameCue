// The six digits after each name address eye, iris, brows, nose, lips
// and lip colour in the portrait editor. Shape comes from the row.
export const facesByContour = [
  '清茶杏眼 010002 晨雾长眸 105121 星河圆杏 201203 纸鸢凤眼 323011 暖棕垂眼 410450 柔光舒眉 515103 清透猫眼 622225 凝墨单眼皮 703140 竹影细眉 133412 霜杏明眸 025300 眉峰渐扬 502216 琥珀弯眉 254153',
  '樱粉猫眼 615223 茶色眼尾 030315 月白柳眉 523152 折桂细眸 313016 薄雾豆沙 255100 铺光圆杏 201303 灰绿微挑 642221 山岚内双 110402 蝶翼垂眼 434020 杏仁薄唇 051141 晴天弧眉 544105 沉静单睑 702016',
  '冬青长眼 141041 霜叶丹凤 303116 远岫长眉 732047 窄杏琥珀 054210 清泉眼角 522152 深茶内双 112420 雾感猫眼 625315 水光微垂 414451 眉尾斜飞 602014 直眉单睑 700100 淡杏高鼻 215231 乌金凤目 301237',
  '桃仁圆眼 204353 甜杏弯眉 024320 清柚垂眼 415103 茉莉薄唇 250141 雨滴杏仁 010250 软雾内双 135302 坦率直眉 520025 晴岚琥珀 651221 星点单睑 704110 水蜜月牙 454353 眼尾微平 220402 短眉明眸 505131',
  '南风眉峰 532114 琥珀眼梢 652202 凤目轻挑 310006 线条内双 103141 栗色杏仁 024217 墨绿猫眼 641231 远山单睑 713446 素颜弧眉 414000 青岚亮眸 502122 初雪长眼 135245 眼尾上弦 322107 雾粉圆杏 235350',
  '月桂直眉 100441 棕瞳单睑 721242 棱光杏仁 022110 海盐眉峰 512201 沉香凤眼 303416 雪松清眸 541004 秋日垂眼 454321 玉石内双 110130 洋红眼尾 625047 长眉红茶 733016 阳光圆杏 251353 凌云双眼 642220',
  '清梅尖颌 010020 柳叶眼尾 323417 温润雾眉 215150 暮色茶瞳 113206 猫眼玫瑰 632112 月光单睑 704040 青瓷杏眼 043221 枫糖弧眉 454330 平眉亮眼 500213 水墨凤眼 301140 金棕猫眼 652317 轻盈垂眼 415023',
  '薄荷杏仁 040115 淡茶眼睛 514021 日光圆眸 251350 长眉垂眼 433243 眼底微金 155432 深色弧眉 004300 半月凤眼 324051 水晶内双 110240 碧玉舒眉 545013 轻扬猫眼 632220 瞳色入秋 721407 浅杏清眸 235101',
] as const

// Hair descriptions are independent of colour. The two-digit suffix is
// the tint, fringe and optionally the cut family in the editor.
export const hairFamilies: [string, number, string][] = [
  [
    '短发',
    0,
    `
精灵短发|耳朵上沿露出，后颈轻薄|pixie cut above the ear, tapered nape|06
耳侧碎剪|短发鬓角剪碎，耳尖外露|short scissor-cut wisps over exposed ear tips|35
水母短发|圆弧短发下留两缕细长发脚|rounded jellyfish crop with two slim long ends|12
偏分短发|单侧发量偏厚，另一侧掖耳|asymmetric pixie with one ear tucked|43
软毛小卷|精灵短发带松软细卷，耳周收短|softly curled pixie with tight sides|80
短狼尾|发顶轻盈立起，细发尾贴颈|short wolf cut, airy crown and long nape|14
短羽毛剪|发片逐层剪薄，两侧向耳后翻|short feathered cut flicked behind ears|51
微翘鬓角|短发上层顺直，耳下发梢略翘|smooth short hair, flicked ends below ears|22
鬓边露耳|短发顺头型后梳，耳廓清楚|slicked back crop with ears exposed|06
绒面短卷|耳上短发烫小弧线，顶区自然蓬松|velvety short curls with soft crown volume|60
齐耳公主切|两侧发片齐耳修短，后发露出颈线|short princess cut with blunt ear-level sidelocks|94
短发湿梳|耳上短发梳成湿润分束|wet combed crop with defined strands|15`,
  ],
  [
    '波波头',
    0,
    `
齐颌内扣|波波头发尾向内轻贴下颌|chin-length bob curved under the jaw|30
法式波波|短发带松弛弯度，发尾略散|airy French bob with loose ends|21
蘑菇短波波|短发圆润蓬松，发尾均匀包住两颊|round mushroom bob curving around the cheeks|04
厚线条短切|下巴以下两厘米处将短发修齐|solid blunt bob ending just below the chin|12
不对称波波|横切短发的右侧比左侧略长|asymmetric bob slightly longer on the right|83
梨花短发|发尾向里卷出柔和的梨形轮廓|short pear bob with curled-in ends|60
复古水波短发|齐耳发束用手推成连续水波纹|finger-wave bob at ear level|73
飞翘短波|短发发梢外翘成弧线|short flipped bob with ends curving up|51
短发蛋卷|从太阳穴开始的细密蛋卷烫|crimped bob with narrow waves from temples|32
内层挑染|一刀切短发，耳后的内层浅一个色阶|blunt bob with a lighter underlayer|85
双侧耳挂|齐颌直短发向两侧耳后轻拢|jaw-length straight bob tucked behind both ears|46
锁骨上短卷|短发在颈部形成一圈松卷|cropped curls resting above the collarbone|110`,
  ],
  [
    '锁骨发',
    1,
    `
中长鱼尾|锁骨发发尾向外分出轻薄的鱼尾弧|collarbone hair with thin fishtail flicks|21
齐肩直切|中长直发发尾平齐落在肩头|shoulder-length blunt straight lob|05
牛奶卷|锁骨发，弯度圆润的松卷朝内|soft rolling curls tucked in at collarbone|60
沿颈层次|肩发从颧骨到肩头逐层延长|graduated layers from cheekbones to shoulders|31
低层次中发|锁骨发保持厚度，末端只做两层|long bob with two deep low layers|13
单侧耳挂卷|一边耳后固定，另一边垂着松卷|asymmetric shoulder waves tucked on one side|73
肩头蝴蝶剪|两层锁骨发在两侧向外展开|shoulder butterfly cut fanning out in two layers|41
锁骨发小波纹|发束沿耳廓以下排成规律小波纹|tiny regular waves below the ears on a lob|80
薄尾肩发|肩下短层次，尾端一缕一缕分开|thin separated ends just past the shoulders|52
复古翻边|锁骨发尾整齐外翻，两边弧度一致|collarbone flip with symmetrical upturned ends|33
微卷斜搭|中发斜靠在一边肩膀上，颈侧露出|wavy lob swept over one shoulder exposing the neck|15
流苏中发|齐肩发末端分出笔直的细发束|shoulder cut with straight tassel-like ends|104`,
  ],
  [
    '长直发',
    2,
    `
丝缎直发|长直发落至胸前，发片平整有光泽|glossy straight hair falling to chest level|05
轻薄长层次|两侧贴脸剪出长层次，背后直发柔顺|long straight hair with fine face-framing layers|21
及腰直发|长直发一直垂到腰间，末端保持自然发尖|waist-length straight hair tapering naturally|10
经典公主切|齐颌的两束修齐侧发衔接长直发|long straight princess cut with blunt chin sidelocks|02
高层次长发|耳下开始有明显纵向层次的长直发|long straight hair with visible layers below ears|81
羽毛长直|发片轻薄向外展开，底层直发过肩胛|feathered long layers over straight hair past the shoulder blades|41
悬垂直切|一整片长直发在背部中段修齐|blunt long hair cut straight across mid-back|16
弧形长直|背后柔顺长直发剪成浅 U 形|smooth long hair with a shallow U-shaped hem|30
锐角长发|长直发后侧收成窄 V 形|long hair tapering into a narrow V at the back|95
轻风长发|长直发自然散开，细发丝绕过耳侧|loose straight lengths with wisps curving past ears|63
半湿长直|湿润发束贴近肩头，头顶轻梳后拢|damp straight ends on the shoulders, crown brushed back|06
贴鬓长直|窄发片顺着脸颊，肩后保留厚直发|thin sidelocks over thick straight lengths behind shoulders|112`,
  ],
  [
    '长卷发',
    1,
    `
海浪大卷|耳下大波浪交替转向，弧度松散|large loose waves alternating below ears|31
慵懒法卷|长卷发从太阳穴起伏，发尾自然散开|undone French waves from the temples to loose ends|20
木马卷|长发沿纵向扭出均匀螺旋|long evenly spaced carousel spirals|73
港风大波|发根蓬起，浓密长卷集中在一侧|voluminous long waves sweeping over one shoulder|43
丝带烫|长卷发像宽丝带一样交替向内弯|broad ribbon curls rolling inwards|60
长发羊毛卷|细密蓬松的小卷延伸至肩下|dense fluffy wool curls below shoulders|52
长发蛋卷|长发在耳下形成连续浅波纹|long hair with crimped waves below ears|90
水光湿卷|湿发般分束的长卷间有细小亮边|defined damp long curls with slim highlights|15
大号云朵卷|肩头以下的蓬松卷呈云朵状团簇|large cloud-like curls clustered below shoulders|61
胸前纵卷|胸前两缕发束各自形成完整的长螺旋|two defined corkscrew locks in front|113
背后平波|背后长发波形扁平，前侧留直发束|flat waves across the back with straight front pieces|05
蜜糖卷尾|长发上半段柔顺，发尾松卷成圈|smooth lengths with loose ringlets near the ends|82`,
  ],
  [
    '披发造型',
    1,
    `
侧编披发|太阳穴一侧有窄贴头辫，余发披肩|side cornrow with the rest of the hair loose|21
小花边辫|两边细三股辫绕至脑后，长卷披肩|two narrow plaits behind the crown over loose waves|30
缎带半披|半束长发用宽缎带系在后脑|half-up long curls with a wide satin ribbon|62
半披公主头|耳上发束在后枕骨相交，其余头发披落|two sections cross behind the head above loose hair|15
半扎蝴蝶结|两股头发在脑后挽成小蝴蝶结，发尾散开|hair bow at the back, loose flowing ends|40
珍珠侧夹|一排小珍珠发夹固定耳前弯发|row of small pearl clips holding side waves|33
花环披发|细小白色花朵沿耳上发线点缀披发|loose waves with tiny white blossoms along crown|81
双细侧辫|两边耳前各留细辫，长发自然垂下|a tiny braid in front of each ear over loose lengths|50
小半丸子|发顶少量头发挽成小髻，长卷披肩|small half-up knot above loose shoulder waves|76
金属边夹|两支银色一字夹交叉压住鬓角|crossed silver pins holding hair at one temple|13
耳上扭结|鬓角向内拧转固定于两耳上方|front twists pinned above the ears over long waves|25
长卷发箍|窄黑发箍后是自然蓬松的长卷发|thin black headband with voluminous long waves|102`,
  ],
  [
    '马尾',
    3,
    `
利落高马尾|马尾扎在后脑上方，长直发自然垂落|sleek high ponytail with straight ends|06
运动马尾|高马尾发根束紧，尾端成蓬松弧线|tight athletic ponytail with a springy arc|31
卷尾高马尾|高马尾发尾卷成松弛大圈|high ponytail ending in loose curls|20
缎带马尾|细长白缎带和高马尾一起垂落|high ponytail with long white ribbon tails|42
发束绕结|高马尾的发绳用一缕头发缠住|high ponytail with a hair-wrapped base|15
单侧马尾|马尾从一侧耳后自然垂到胸前|side ponytail falling in front over one shoulder|73
短马尾|脑后小马尾刚刚超过发际线|short high ponytail barely past the hairline|80
抓夹马尾|发根用小抓夹顶起，发束向上蓬松|ponytail propped up by a small claw clip|60
风吹马尾|高马尾轻向一侧散开，鬓边散发|airy high ponytail fanning out to one side|51
复古翻尾|顶部发丝蓬起，高马尾末端整齐翻卷|bouffant ponytail with curled tip|33
分节马尾|长马尾从头到尾以细发圈分成三段|long ponytail tied in three segments|96
双层马尾|两层马尾上下错开，发量在头顶聚拢|two staggered ponytail layers creating crown volume|12`,
  ],
  [
    '低束发',
    3,
    `
贴颈低马尾|低马尾紧贴后颈，耳侧光滑|sleek low ponytail at the nape|05
松弛低马尾|松散低马尾垂过肩线，几缕头发滑落|low ponytail past shoulders with loose strands|31
低束小卷|低马尾只在尾端烫出几圈小卷|low ponytail with fine curls at the ends|70
低束缎带|黑色细缎带在低马尾根部打结|thin black satin ribbon at a low ponytail base|21
低侧马尾|低马尾向一侧倾斜，直发落在肩前|low side ponytail over the front of a shoulder|43
扭束低马尾|耳侧发片各自旋转半圈后汇入低马尾|temple twists feeding into a low ponytail|85
丝巾低马尾|一条印花窄丝巾缠绕低马尾|printed scarf tied around a low ponytail|66
编绳低马尾|低马尾发束用细绳交叉缠绕三圈|three crisscross wraps around a low ponytail|90
低束鱼尾|低马尾末端剪成薄片向两侧翘起|low ponytail with feathered flip ends|52
低分节泡泡|低马尾分出两段圆润气泡|two soft bubbles on a low ponytail|34
金属低束|低马尾以拉丝银色发扣固定|low ponytail with a brushed silver cuff|16
耳后低马尾|耳后一侧梳低马尾，前发自然垂下|low ponytail behind one ear with loose front locks|111`,
  ],
  [
    '丸子头',
    4,
    `
芭蕾丸子头|头顶偏后的圆髻梳理整齐|smooth ballet bun high on the crown|06
轻松高丸子|高丸子头外缘散落细碎发丝|messy high bun with wispy edges|30
花苞丸子|发束绕成层层相叠的花苞髻|layered flower bud topknot|21
卷发丸子|蓬松小卷堆在头顶，留几缕细弯发|curly topknot with tiny curved wisps|63
发簪丸子|一支细银簪横穿高髻|high knot with a slim silver hairpin|15
半扇丸子|高髻松开一半，发尾扇形展开|fanned topknot with ends partly released|81
丝绒丸子|酒红丝绒发圈包住发髻底部|topknot wrapped in burgundy velvet|42
缠辫高髻|三股辫围着头顶盘出圆髻|round high bun made from a single braid|35
小巧高髻|发顶紧绷，顶端只盘一枚小发结|compact topknot on a smooth crown|54
不对称发髻|高髻偏向一侧，发尾露出短短一截|asymmetrical high bun with short ends exposed|73
珍珠高髻|几颗珍珠发针点缀在高丸子头外圈|pearl pins along the rim of a topknot|90
双小丸子|头顶两侧各有一个小圆髻|two small round buns high on the crown|112`,
  ],
  [
    '盘发',
    5,
    `
极简低髻|头发梳到后颈，低髻平整小巧|neat small chignon at the nape|05
扭转低髻|发束向内旋转后收进低髻|inward twisted low bun|31
法式盘发|发片垂直卷拢，发梢收进发卷内部|vertical French twist with ends tucked in|46
复古侧髻|侧髻压低至耳垂后方，侧面弧度饱满|vintage side bun just behind one earlobe|73
缎带低髻|低发髻外面系着细长缎带|low chignon wrapped with a long ribbon|20
珍珠低髻|鬓角梳顺，珍珠发饰点在低髻边缘|smooth sides and a pearl ornament on a low bun|15
法式抓夹|半透明抓夹固定低盘发，发尾朝上|translucent claw clip with ends pointing up|62
编发低髻|两侧细辫在后颈互相盘绕|two slim plaits coiled together at the nape|80
玫瑰发髻|宽发片从中心向外盘成花瓣状|wide petal-shaped loops around a low knot|71
中式发簪|乌木簪固定低髻，发卷在耳后收住|dark wooden hair stick through a low coiled knot|06
轻盈云髻|脑后盘出宽松发卷，鬓角有细卷|airy loose updo with curled wisps at temples|51
折叠低髻|头发对折成长形发髻，以金属夹别住|elongated folded chignon held by a metal clip|93`,
  ],
  [
    '编发',
    3,
    `
单侧麻花辫|一条低侧麻花辫松松落在锁骨前|loose low side braid over a collarbone|31
经典三股辫|单条麻花辫从后脑垂下，编至发梢|single three-strand plait down the back to the tips|05
鱼骨辫|低侧麻花辫由细密交错的鱼骨编法组成|low fishtail braid over one shoulder|60
法式编辫|从发顶续入两侧头发编成一条长辫|French braid woven from the crown|16
反编荷兰辫|发顶隆起一条立体反编辫|raised Dutch braid along the crown|45
缎带编辫|将米色缎带编入一侧麻花辫中|cream ribbon woven through a side plait|80
宽松拉花辫|将单条麻花辫的外缘向两侧拉松|a pulled-apart braid with wide loose edges|21
金属发扣辫|低麻花辫收尾处压上一枚金属发扣|low braid secured with a metallic cuff|76
绳索辫|两股头发拧成紧实的长绳辫|long two-strand rope twist|53
环形冠辫|粗麻花辫绕头顶盘成完整的发冠|single thick crown braid wrapped around head|92/5
珍珠发辫|低麻花辫的发节之间点入几颗珍珠|small pearl pins between links of a low plait|30
花朵侧编|耳下麻花辫松垂一侧，发节插入小雏菊|side plait decorated with tiny daisies|111`,
  ],
  [
    '双束造型',
    3,
    `
低双马尾|两侧低马尾自然贴在肩前|low twin tails lying over both shoulders|32
低双股辫|两条低麻花辫对称垂落，发尾松开|two low plaits with loose ends|21
波浪双尾|低双马尾的卷度从耳下开始|low twin tails curling below the ears|60
低双丸子|颈后左右各盘一枚小圆髻|a pair of small buns at the nape|05/5
丝带双束|细丝带分别缠住两束低马尾|slim ribbons around twin low ponytails|84
双反编辫|发顶分成两束，两条立体荷兰辫分别向下|two raised Dutch braids running down from the crown|16
运动双辫|两股贴头辫从额角延伸到颈后|two athletic tight plaits from temples to nape|95
半扎双束|头顶两侧各扎一小束，长发披在肩后|two small half-up ponytails over loose long hair|20/1
双绳索辫|两侧头发分别扭成交叉的绳辫|two rope braids falling on either side|71
低双泡泡辫|两束低马尾各用三枚细发圈分节|low twin bubble braids separated with thin ties|42
双侧短辫|耳后两条短麻花辫刚刚及肩|two short plaits ending at shoulder level|50
双色双辫|两条麻花辫内各编入一条浅色发片|a pale streak woven into each of two braids|113`,
  ],
]
