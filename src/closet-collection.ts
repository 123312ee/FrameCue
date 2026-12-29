import type { ClosetSlot } from './closet-catalog.ts'

// Extra individual designs. No random names, Cartesian products or URL data.
export const additions: [ClosetSlot, string, string][] = [
  [
    'socks',
    '舞台与造型',
    `
s25|6|藤蔓长袜|vine stockings|鸢尾紫|guipure|镂花从外踝盘至膝弯|openwork tendrils winding up from the outer ankle
s26|1|交叉带长筒袜|cross-tie stockings|墨黑|nylon|后膝有缎带穿孔交叉|ribbon lacing behind each knee
s27|7|双色拼片裤袜|paneled tights|酒红|velvet|两侧钝角拼片形成纵长对比|angular side panels framing each leg
s28|2|芭蕾足底袜|convertible dance tights|藕粉|stretch|足弓下方有椭圆收边开口|bound oval openings beneath the arches
s29|5|渐密珠点袜|gradient pearl tights|银灰|bead|小珠从踝部向上渐疏|pearls clustered at the ankle and thinning upward
s30|1|细格舞蹈袜|stage mesh tights|焦糖棕|net|膝弯处菱网缩紧，脚底加垫|compressed knee mesh and padded soles
s31|4|弧线拼色丝袜|arched panel sheers|湖绿|nylon|斜弧从脚踝外侧环绕小腿|diagonal arcs sweeping around the calf
s32|6|蝴蝶结提花袜|bow motif tights|象牙白|jacquard|后侧间隔织出小结轮廓|small bows spaced down the back
s33|3|后蝴蝶结长袜|back-bow overknees|墨黑|merino|袜口后方有扁平丝绒结|a flat velvet bow at each rear cuff
s34|5|泼墨点长袜|splatter tights|雪白|mesh|大小不等的墨点从外侧溅开|irregular splashes radiating from the outer seam
s35|6|半幅花片长袜|inset lace tights|梅紫|chantilly|内侧平织，外侧整片花网|flat knit inside and floral net down the outside
s36|4|薄纱堆褶袜|gathered veil stockings|浅紫|tulle|膝下缝有层层软纱褶|soft tulle rows below the knees
s37|7|亮线舞台袜|lamé performance tights|香槟金|metallic|金线从后跟拉出放射细光|radiating metallic lines from the heel
s38|2|棋盘提花袜|chessboard tights|炭灰|intarsia|大小一致的方格包围膝盖|uniform checkerboard panels around the knees
`,
  ],
  [
    'socks',
    '薄透与花纹',
    `
s39|1|开趾薄款裤袜|open-toe pantyhose|浅驼|stretch|脚趾外露，脚背有极窄平边|open toes with fine instep binding
s40|4|高光缎纹丝袜|satin stripe sheers|香槟金|nylon|两条柔亮缎纹顺小腿拉长|two satin stripes extending down the calf
s41|6|玫瑰刺绣袜|rose embroidery stockings|墨黑|lace|一朵红花位于脚踝外侧|a single red rose at the outer ankle
s42|1|冰雾长袜|frosted stockings|雾蓝|mesh|袜筒边缘用渐淡粉雾色|a misty gradient at the edges
s43|5|菱点交错袜|lozenge dot sheers|炭灰|swiss|四个密点围住一枚空心菱形|four dense dots framing each drawn diamond
s44|1|吊带纹裤袜|garter-pattern tights|墨黑|stretch|大腿上方织出同材质平行带纹|knitted parallel bands at the upper thigh
s45|6|叶脉花边长袜|leaf lace stockings|松绿|lace|袜口花边的叶脉向下延伸|leaf veins trailing from a scalloped cuff
s46|4|无缝细纱裤袜|seamless pantyhose|杏橙|nylon|连续织面从腰头平滑过渡到袜尖|a seamless knit from waistband to toe
s47|5|细心形纹丝袜|heart motif tights|酒红|mesh|微小心形沿后侧细线排开|tiny hearts tracing a fine back line
s48|6|复古花窗袜|window tracery stockings|象牙白|guipure|透孔组成对称的拱窗图案|balanced arches in openwork lace
s49|1|透纱拼接七分袜|capri sheers|墨黑|nylon|裤腿停在小腿中段，末端宽网边|mid-calf length with broad net cuffs
s50|4|绢面长筒袜|silky thigh-highs|栗棕|silk|宽罗口不卷边，纤维沿腿呈珠光|wide stay-put bands and pearly fibers
s51|2|交错斜纹裤袜|chevron tights|鸢尾紫|rib|窄斜纹轮换方向，踝部收成尖角|alternating ribs meeting in points at the ankles
s52|5|雨点渐变袜|raindrop tights|雾蓝|swiss|长水滴状细点朝脚尖下落|elongated drops tapering toward the toes
`,
  ],
  [
    'socks',
    '通勤与保暖',
    `
s53|9|卷口短中袜|rolled-edge socks|浅驼|cashmere|袜筒自然卷成两道软边|two natural cuff rolls
s54|9|北欧雪花袜|snowflake socks|朱红|intarsia|袜口织双雪花与锯齿带|two snowflake rows and a zigzag border
s55|2|细麻花裤袜|mini cable tights|象牙白|cable|细绳纹从鞋面沿腿延续|fine cables from instep to thigh
s56|7|加厚抓绒袜|fleece-lined tights|栗棕|fleece|外层紧密，翻口露出绒边|a tight face with plush turned edges
s57|9|撞色袜跟中袜|contrast heel socks|钴蓝|cotton|脚跟和袜尖用醒目的橘色|orange reinforcement at heel and toe
s58|9|细竖线正装袜|pinstripe dress socks|藏蓝|merino|窄条纹垂直平行，袜边无痕|hairline stripes and a flat cuff
s59|8|罗口芭蕾短袜|ballet slipper socks|藕粉|knit|浅口交叉弹力带固定脚背|crossed elastic straps over the instep
s60|3|细腰头棉裤袜|cotton jersey tights|雪白|jersey|窄松紧腰头与平整脚背相连|a slim elastic waist and smooth instep
s61|9|粗针绞花中袜|cable boot socks|银灰|wool|粗针辫纹露出靴筒边|bold braids above the boot shafts
s62|3|高密无脚裤袜|footless opaque tights|炭灰|stretch|踝部以平布收紧，保留裸露脚面|flat ankle binding with uncovered feet
s63|8|丝绒结踝袜|velvet bow socks|墨黑|knit|脚踝外侧各有一条小丝绒带|tiny velvet ties at the outer ankles
s64|8|双层褶边短袜|double frill socks|象牙白|cotton|两圈不同宽度的褶边错开|two offset rows of different-width ruffles
s65|9|双色拼接袜|color-block crews|湖绿|knit|前后两半用不同色块，边线垂直|front and back blocks with vertical joins
s66|9|云朵家居袜|fuzzy bed socks|浅紫|chenille|蓬松袜筒，下方有防滑硅胶点|a fluffy shaft with dotted grip soles
`,
  ],
  [
    'socks',
    '训练与机能',
    `
s67|10|环足跑步袜|arch-band socks|珊瑚橘|poly|足弓一圈压缩织纹，袜面拼网|an arch band and ventilated instep
s68|10|分趾训练袜|five-toe trainers|松绿|cotton|独立趾套采用渐变色线|separate toe pockets in graded yarn
s69|9|足球长筒袜|football socks|钴蓝|poly|膝下双折口，胫骨前片加厚|fold-over cuffs and padded shins
s70|8|网球毛巾袜|terry court socks|雪白|terry|后跟拉耳高出鞋口|raised rear pull tabs
s71|9|滑雪护胫袜|ski socks|藏蓝|merino|小腿前方有矩形缓冲区|rectangular shin padding
s72|8|瑜伽防滑袜|grip socks|浅紫|stretch|五趾露尖，足底压印细波纹|open toes and wave-patterned grips
s73|10|单车反光袜|reflective cycling socks|银灰|nylon|小腿后方有一条竖向反光带|a reflective strip on the back of each calf
s74|9|压缩小腿套|calf compression sleeves|墨黑|stretch|从膝下到踝上的分段压力织面|graduated support between knee and ankle
s75|9|滑板筒袜|skate crews|蜂蜜黄|rib|袜沿下有两枚对称闪电提花|twin lightning motifs below the ribbed cuff
s76|8|隐形浅口袜|liner socks|杏橙|cotton|脚背大弧口，后跟内置防滑带|a deep instep opening and heel grip
s77|9|护踝中筒袜|ankle support socks|松绿|poly|脚踝周围有交叉弹力织带|crossed compression bands around the ankle
s78|10|网孔竞速袜|racing socks|湖绿|mesh|脚背网孔沿筋腱纵向排开|longitudinal vent rows along the instep
s79|9|棒球踩脚袜|stirrup baseball socks|朱红|knit|脚底留窄带，足弓两侧透出内袜|a stirrup revealing inner socks at the arch
s80|8|短筒缓震袜|padded ankle socks|雾蓝|terry|鞋舌接触处加宽罗口，足跟软垫|a cushioned heel and extra padding at the tongue
`,
  ],
  [
    'shoes',
    '复古与通勤',
    `
f39|6|流苏乐福鞋|tassel loafers|栗棕|nappa|鞋面细绳系两枚短流苏|leather cords ending in paired tassels
f40|6|折舌便鞋|kiltie loafers|墨黑|leather|锯齿形长舌盖过横带|a fringed tongue over the strap
f41|6|缝边莫卡辛|moccasins|焦糖棕|suede|粗蜡线手缝环绕柔软鞋头|waxed hand stitching around a soft toe
f42|6|雕花牛津鞋|brogue Oxfords|酒红|leather|封闭鞋襟，翼形鞋头布满齿孔|closed lacing above perforated wingtips
f43|6|双色牛津鞋|spectator shoes|象牙白|leather|深色翼尖与后跟呼应|dark wingtip panels matched by heel counters
f44|6|开襟德比鞋|Derby shoes|炭灰|patent|开放鞋耳和短圆鞋带|open lacing with round short laces
f45|6|双扣孟克鞋|double monk shoes|栗棕|croc|斜向宽带用两只矩形扣固定|a broad diagonal strap held by twin buckles
f46|2|丁字带鞋|T-bar pumps|墨黑|nappa|一条纵带连起鞋头与踝扣|a vertical bar joining vamp and ankle strap
f47|2|镂花圆头鞋|cutout Mary Janes|焦糖棕|leather|圆头花孔与波浪鞋口|pierced round toes and scalloped toplines
f48|3|布面圆口鞋|round cloth flats|梅紫|velvet|细滚边沿圆口延伸，轻薄软底|fine binding following the scoop and a soft sole
f49|3|绣花千层底|embroidered cloth shoes|朱红|brocade|鞋头并蒂花枝，鞋底露出白色针线|paired flower embroidery and exposed sole stitching
f50|6|漆皮厚底德比|platform Derbies|墨黑|patent|中底夹一道白环，扁宽鞋带|a pale midsole band and flat broad laces
f51|6|真皮船鞋|deck shoes|藏蓝|leather|鞋帮穿整圈皮绳，白色防滑底|wraparound leather lacing over grippy white soles
f52|6|驾驶便鞋|driving shoes|鼠尾草绿|suede|颗粒橡胶底翻至后跟|rubber pebbles wrapping up the heel
f53|3|软皮乐舞鞋|jazz slippers|浅驼|nappa|短系带，弯折足弓用弹性拼片|short laces and a flexible arch inset
f54|3|镶宝石平跟鞋|jeweled flats|松绿|satin|鞋头椭圆宝石由黄铜细托包围|oval toe stones in slender brass bezels
`,
  ],
  [
    'shoes',
    '芭蕾与轻便',
    `
f55|3|交带芭蕾鞋|wrap ballet shoes|藕粉|satin|缎带在脚踝之上交叉两圈|ribbons wrapped twice above the ankle
f56|3|分趾平底鞋|tabi flats|墨黑|nappa|鞋头拇趾独立分缝|a distinct split separating the big toe
f57|3|网面平底鞋|mesh ballet flats|雪白|mesh|薄网鞋面叠同色包头|airy mesh above solid matching caps
f58|3|织带方口鞋|ribbon-bound flats|香槟金|cotton|深方口用深色织带勾勒|contrasting woven tape around a square opening
f59|3|鱼嘴平底鞋|peep-toe flats|朱红|patent|前端椭圆小开口，低平跟|a small oval toe opening with low heels
f60|3|针织袜口鞋|knitted flats|雾蓝|knit|弹力包边贴住脚背，圆后跟|elastic piping hugging the instep and rounded heels
f61|2|珍珠扣玛丽珍|pearl Mary Janes|梅紫|velvet|珍珠纽扣固定绒面横带|a pearl button on the velvet strap
f62|2|三带圆头鞋|triple-strap shoes|雪白|leather|三条平行细带由小孔眼调节|three adjustable fine straps
f63|2|宽带方跟鞋|wide-strap block heels|酒红|patent|宽带中间挖一条窄长孔|a fine elongated cutout in a broad strap
f64|3|平底穆勒|flat mules|杏橙|suede|包头尖削，后跟完全敞开|pointed covered toes and an open back
f65|3|蝴蝶结后空鞋|bow slingback flats|浅紫|satin|细后带上方软结歪向外侧|an angled bow above the heel straps
f66|3|缎带草编鞋|lace espadrilles|雪白|lace|花网鞋面压细缎带，麻绳低底|lace vamps tied with ribbons over rope soles
f67|3|对比包头鞋|cap-toe ballet flats|浅驼|nappa|对比黑色包头，鞋跟镶金边|black toe caps with gilt heel edges
f68|3|绗格平跟鞋|quilted flats|焦糖棕|nappa|软质鞋面满铺小菱格|a padded vamp with diamond stitching
f69|3|竹扣尖头鞋|bamboo buckle flats|湖绿|silk|鞋口横卧一段小竹节|a short bamboo clasp across each vamp
f70|3|细链芭蕾鞋|chain ballet flats|墨黑|suede|细银链代替传统鞋带|fine silver chains in place of laces
`,
  ],
  [
    'shoes',
    '宴会与舞台',
    `
f71|4|水晶跟鞋|crystal heels|银灰|satin|切面透明鞋跟托起尖头|faceted clear heels under pointed pumps
f72|4|花瓣高跟鞋|petal pumps|朱红|silk|鞋口两片弧形花瓣斜向交叠|overlapping curved petals along the topline
f73|4|蕾丝尖头鞋|lace pumps|象牙白|chantilly|花边鞋身衔接同色包头和后帮|lace sides between solid toe and heel caps
f74|4|侧空细跟鞋|d’Orsay pumps|酒红|suede|两侧低切露出弓线，鞋头收尖|deep cutaway sides exposing the arch
f75|4|蝴蝶后饰鞋|butterfly pumps|浅紫|satin|两片薄纱蝶翼立在后帮|translucent butterfly wings at the heel counter
f76|4|宝石扣方跟鞋|gem buckle heels|松绿|velvet|矩形宝石扣，内收方块跟|a rectangular gemstone buckle and tapered block heel
f77|4|雕塑跟凉靴|sculptural peep-toes|墨黑|leather|鞋跟由两枚相对弧片组成|heels formed by opposing curved plates
f78|4|亮片舞鞋|sequin dance pumps|香槟金|sequin|短交叉带锁住脚背，喇叭跟|short crossed straps and flared dance heels
f79|4|包扣公主鞋|buttoned court shoes|藕粉|brocade|侧边一排小包扣，弯跟底端外展|small covered buttons and curved flared heels
f80|4|双面缎跟鞋|contrast-sole pumps|藏蓝|charmeuse|内底浅色，鞋跟同布斜向包覆|pale insoles and bias-wrapped heels
f81|4|流苏踝带鞋|tassel ankle heels|梅紫|suede|踝带细流苏向后垂，尖鞋口|fine tassels hanging from the ankle strap
f82|4|金属尖头鞋|metal cap stilettos|雪白|nappa|金属薄片沿尖头包覆一圈|a polished toe guard around a pointed tip
f83|4|长带系踝跟鞋|corsage slingbacks|珊瑚橘|silk|长带在踝侧卷成玫瑰结|long ankle ribbons twisted into rosettes
f84|4|珍珠钉高跟|pearl stud heels|墨黑|velvet|珍珠钉沿鞋跟排成一条直线|pearl studs lining each heel stem
f85|5|圆头复古跟鞋|vintage court heels|焦糖棕|leather|圆形鞋头向内收，鞋跟呈酒杯形|round toes and hourglass heels
f86|5|扇面低跟鞋|fan pleat pumps|香槟金|satin|细褶从低鞋口扇形展开|fine fan pleats radiating from the vamp
`,
  ],
  [
    'shoes',
    '夏日凉鞋',
    `
f87|9|单带方头凉鞋|single-band sandals|雪白|leather|方头鞋床前方一条窄直带|a single thin band across a square footbed
f88|9|双扣凉拖|two-buckle sandals|栗棕|leather|宽带上两枚独立方扣，软木鞋床|two broad buckle straps and cork footbeds
f89|9|编绳平底凉鞋|rope sandals|浅驼|hemp|三股粗绳绕过足侧系于后跟|three cords curving around the heel
f90|9|细跟夹趾凉鞋|heeled thong sandals|墨黑|patent|脚面Y形细带，鞋跟略向后斜|Y-shaped thin straps with pitched heels
f91|9|金属圈凉鞋|ring sandals|香槟金|nappa|环形扣连接脚背三条带|a gold ring gathering three straps
f92|9|渔夫编织鞋|fisherman sandals|焦糖棕|leather|纵横皮条包住鞋头，后跟留空|woven leather over the toe with open heels
f93|9|缎结坡跟凉鞋|bow wedges|雾蓝|satin|脚前有一枚大缎结，软木高底|an oversized front bow above cork wedges
f94|9|木底搭扣鞋|clog sandals|酒红|leather|弯曲木底，鞋帮沿边钉铜钉|rocker wood soles fixed with brass studs
f95|9|弹力带机能凉鞋|sport sandals|橄榄绿|nylon|三段粘扣带，后跟软垫加高|three utility straps with padded heel guards
f96|9|水晶带晚宴鞋|rhinestone sandals|银灰|gem|水晶细带从脚尖绕至踝骨|crystal strings winding up to the ankle bone
f97|9|珍珠夹脚鞋|pearl toe-loop sandals|象牙白|pearl|单颗珍珠落在拇趾环中央|a pearl set into each toe loop
f98|9|交编凉鞋|woven resort sandals|松绿|rattan|两道宽编带交叉在脚背|two woven bands crossing the instep
f99|9|薄底人字拖|flip-flops|湖绿|rubber|半透明宽Y带，平整双色薄底|broad translucent thongs on thin two-tone soles
f100|11|绒面家居拖鞋|fur-lined slides|藕粉|sherpa|圆头包裹脚趾，短绒翻边柔软|plush turned edges over rounded closed toes
f101|11|扭结凉拖|knot slides|鸢尾紫|nappa|软带扭结落在脚背一侧|a soft leather twist toward one side
f102|11|方口木屐|square wood clogs|墨黑|wood|两道凸起横齿支撑平底，布带夹趾|two raised wooden ridges beneath fabric straps
`,
  ],
  [
    'shoes',
    '球鞋与跑鞋',
    `
f103|1|网球板鞋|court shoes|雪白|leather|鞋后窄色块和侧面两排小气孔|a contrast heel tab and twin vent rows
f104|1|帆布网球鞋|canvas plimsolls|象牙白|canvas|无衬浅口，橡胶底上缘有细红线|shallow unlined uppers with thin red foxing
f105|1|轮廓拼接板鞋|panel skate shoes|墨黑|suede|鞋舌加厚，波浪侧片用双线固定|a thick tongue and wave panels with twin seams
f106|1|魔术贴板鞋|strap sneakers|雾蓝|leather|三条并列粘扣带代替系带|three parallel hook-and-loop straps
f107|1|宽底老爹鞋|chunky trainers|银灰|mesh|多层流线覆片延伸到外翻厚底|layered sweeping panels above flared chunky soles
f108|1|平底德训鞋|indoor training shoes|杏橙|suede|鞋头覆T形短绒片，细扁鞋舌|a T-shaped suede toe and a flat slim tongue
f109|1|麻底帆布鞋|hemp-soled sneakers|浅驼|canvas|帆布鞋帮与绳编中底以密线钉合|visible stitching along a woven rope midsole
f110|10|后拉链高帮鞋|zip high-tops|炭灰|leather|脚后拉链通至鞋口，两侧小孔|a rear opening zip with vented sides
f111|10|厚底高帮鞋|platform high-tops|浅紫|canvas|底部两层撞色胶边，圆形包头|two contrast sole bands below a rounded toe
f112|10|绑带搏击鞋|boxing boots|朱红|mesh|高鞋筒紧密系带，鞋底极薄|tightly laced high shafts and paper-thin soles
f113|10|护踝滑板鞋|padded skate high-tops|藏蓝|suede|半高帮外翻护踝，宽鞋带|a turned ankle guard and extra-wide lacing
f114|12|马拉松竞速鞋|racing flats|蜂蜜黄|poly|薄网后跟和前翘弧形鞋底|vented heels and an upturned forefoot
f115|12|弹力袜套鞋|sock trainers|墨黑|knit|一体式针织鞋身接块状缓震底|one-piece knitted uppers over segmented cushioning
f116|12|水陆两用鞋|water trainers|湖绿|stretch|快速收绳鞋带和排水孔鞋底|quick locks and drainage holes underfoot
f117|12|轻量复古跑鞋|vintage runners|鼠尾草绿|nylon|覆皮侧边与楔形中底呈斜角|angled overlays meeting a wedge midsole
f118|12|山地越野鞋|ridge runners|橙|ripstop|鞋边防撞橡胶延伸至足弓，V形底纹|a rubber toe bumper extending to the arch above V-shaped tread
`,
  ],
  [
    'shoes',
    '靴筒与扣带',
    `
f119|7|马丁短靴|combat boots|酒红|leather|高圆鞋头，深色细鞋带绕八孔|domed toes with eight-eyelet lacing
f120|7|机车搭扣靴|moto ankle boots|墨黑|croc|三枚金属扣斜压短靴筒|three metal buckles across the shaft
f121|7|复古系扣短靴|Victorian boots|象牙白|leather|靴侧密排包扣，后跟弯曲|tiny side buttons and curved heels
f122|7|短筒雨靴|rubber ankle boots|朱红|rubber|低筒彩色胶面，后帮织带提耳|a low rubber shaft with woven tabs
f123|7|绒口雪地靴|snow booties|焦糖棕|suede|宽翻毛边围住踝部，鞋底粗厚|a broad shearling cuff and thick molded sole
f124|7|楔跟短靴|wedge booties|松绿|nappa|侧面长三角松紧片与隐藏坡跟|long triangular gores and hidden wedges
f125|7|袜套跟靴|stretch heel boots|梅紫|velvet|小腿下段贴合，方跟与鞋面同色|a close ankle shaft and matching block heels
f126|7|头层皮沙漠靴|desert boots|浅驼|suede|双孔短带与柔软生胶鞋底|two-eye lacing over flexible crepe soles
f127|7|漆皮舞台短靴|platform booties|银灰|patent|前台加高，后拉链头有圆环|a thick platform with ring-pull rear zipper
f128|7|西部短靴|cowboy ankle boots|栗棕|leather|V形筒口，三排西部花线|a V-notch opening with triple western stitching
f129|8|长筒系带靴|lace-up knee boots|墨黑|leather|整排细带沿胫骨向上交错|continuous lacing along the shin
f130|8|过膝皮靴|leather thigh boots|墨黑|nappa|靴口前高后低，大腿中段有窄排扣|a shaped thigh opening with short tabs
f131|8|宽筒褶靴|slouch boots|浅驼|suede|靴筒松弛，横褶堆在脚踝上方|relaxed shafts pooling over the ankle
f132|8|马术束带靴|equestrian harness boots|栗棕|leather|脚踝环带接金属圆环与侧扣|ankle harnesses with metal rings and side buckles
f133|8|羊毛翻边长靴|folded cuff boots|象牙白|sherpa|膝下宽翻边，内侧软绒外露|a deep folded cuff with visible fleece
f134|8|异形跟长靴|sculptural tall boots|银灰|patent|尖头，楔形镂空鞋跟|pointed toes over cutout wedge heels
`,
  ],
  [
    'shoes',
    '礼仪与特色',
    `
f135|3|中式云头履|cloud-toe slippers|梅紫|brocade|微翘鞋头绣云纹，浅色包口|slightly raised embroidered toes with pale piping
f136|3|交领系带布鞋|tie cloth flats|墨黑|cotton|宽布带交叉固定，白底外沿密针|crossed fabric ties above hand-stitched white soles
f137|3|盘扣绣鞋|frog-button flats|酒红|silk|斜向盘扣压在缠枝花绣上|diagonal frog knots over scrolling embroidery
f138|3|中式浅口履|low brocade slippers|香槟金|jacquard|脚尖圆润，鞋帮夹一圈丝绳|rounded toes and a silk cord around the topline
f139|5|绣花猫跟鞋|embroidered kitten heels|朱红|silk|鞋侧并排绣三片竹叶，低跟细长|three bamboo leaves embroidered over slim low heels
f140|6|双色探戈鞋|tango Oxfords|雪白|leather|黑白双色鞋襟，软底可弯折|black-and-white facing over flexible dance soles
f141|9|拉丁舞鞋|Latin dance sandals|杏橙|satin|五道窄带包住脚尖，斜带锁踝|five toe straps and crossed ankle ties
f142|3|硬头足尖鞋|pointe shoes|藕粉|satin|硬盒鞋头，宽缎带平贴脚踝|reinforced toe boxes and flat satin ribbons
f143|6|踢踏舞鞋|tap shoes|墨黑|patent|鞋底前后钉金属片，小方跟|metal plates under toes and block heels
f144|7|花滑冰鞋|figure skates|雪白|leather|硬挺踝筒固定在细长银刃上|stiff shafts on slim steel blades
f145|8|绣边长筒布靴|embroidered tall boots|藏蓝|velvet|靴口沿金绣边，软靴筒前低后高|gold embroidery along high-backed soft shafts
f146|7|山地绑带靴|alpine boots|橄榄绿|leather|双色绳穿D形环，踝后加厚 |two-tone cords through D-rings and padded ankle backs
f147|12|单车锁鞋|cycling cleats|钴蓝|poly|低风阻硬壳，侧旋钮调节钢丝|streamlined rigid shells and dial lacing
f148|1|排球鞋|volleyball shoes|珊瑚橘|mesh|内侧加高防滑片和网面鞋舌|raised inner grip panels and mesh tongues
f149|10|四轮旱冰鞋|quad skates|浅紫|leather|高帮系带靴底装四轮和前刹块|four wheels and a front toe stop beneath high shafts
f150|12|钉鞋|track spikes|蜂蜜黄|poly|窄薄鞋头下有一排短钉|short spikes below a tapered forefoot
`,
  ],
  [
    'outer',
    '西装与制服',
    `
o37|blazer|宽肩箱型西装|boxy power blazer|炭灰|wool|肩头延至上臂，竖直侧缝不收腰|extended shoulders above clean vertical side seams
o38|blazer|燕尾外套|tailcoat|墨黑|duchesse|短前摆与后方分叉长尾形成落差|a cropped front above long split tails
o39|blazer|青果领外套|shawl-collar tuxedo|雪白|gabardine|圆弧驳领从颈后一路翻转到单扣|rounded lapels rolling into one waist button
o40|blazer|双襟短西装|double-breasted crop blazer|酒红|tweed|衣长到腰头，两排三粒哑金扣|waist length with six muted gold buttons
o41|blazer|无袖长西装|sleeveless blazer|焦糖棕|linen|肩头硬挺，侧面高开衩到腰下|structured shoulders and deep vents below the waist
o42|blazer|骑装束腰西装|riding jacket|松绿|velvet|立体腰省和后摆双衩便于活动|shaped waist darts above twin rear vents
o43|blazer|滚边学院外套|piped blazer|藏蓝|flannel|撞色细边沿驳领和贴袋绕行|pale piping around lapels and patch pockets
o44|blazer|不对称领西装|offset lapel blazer|墨黑|twill|一侧保留戗驳领，另一侧平滑无领|one peaked lapel facing an unbroken front
o45|blazer|领口拼纱外套|inset-lapel blazer|浅紫|crepe|驳领外侧拼窄幅欧根纱饰边|slender organza borders along the lapels
o46|blazer|腰链西装|chain-front blazer|象牙白|wool|两片前襟由一段可见短金链相连|a short gold chain bridging the jacket fronts
o47|blazer|青灰旅装|travel blazer|岩灰|flaxblend|三只风琴贴袋与肘部弧形补片|three bellows pockets and curved elbow patches
o48|blazer|高开领礼宾外套|ceremonial jacket|朱红|twill|两列纽扣之间横列细金编绳|gold braid bridging twin button rows
o49|blazer|铜扣航海外套|naval reefer|藏蓝|overcoat|铜色双排扣，袖口两道平行金边|brass buttons with twin gilt cuff bands
o50|cardi|暗扣短礼服外套|evening spencer|梅紫|brocade|圆弧高腰短摆，暗扣藏在领边下|curved high hem with a hidden neck closure
o51|vest|斜门襟长马甲|asymmetric long vest|鼠尾草绿|twill|右片斜裁盖到左胯，腰侧单扣|a diagonal closure reaching across the hip
o52|vest|束腰背心外套|belted suit vest|浅驼|wool|宽驳领在胸下交叠，窄带系于后腰|deep crossing lapels and a narrow rear waist strap
o53|blazer|衬衫式西装|shirt jacket blazer|雾蓝|oxford|无垫肩小翻领，卷袖露出条纹薄衬|soft shoulders and turned striped cuffs
o54|blazer|撞色礼服夹克|contrast dinner jacket|炭灰|velvet|黑缎翻领与同色包扣相呼应|black satin lapels and matching covered buttons
o55|blazer|燕领短外套|swallow-lapel jacket|湖绿|jacquard|尖驳头上翘，腰际有三角小侧片|upswept peaks and triangular waist inserts
`,
  ],
  [
    'outer',
    '牛仔与皮衣',
    `
o56|denim|宽版水洗夹克|relaxed washed jacket|雾蓝|denim|宽落肩、双向腰袢，背部有倒V车线|wide shoulders, hem tabs and inverted back seams
o57|denim|拼色牛仔外套|patchwork trucker|水洗蓝|denim|不同明度的布片以斜线拼接|panels in different washes joined on diagonals
o58|denim|截短毛边夹克|raw-edge jacket|墨黑|denim|截短衣摆留一圈毛边，前襟铆扣|frayed cropped hem with rivet closures
o59|denim|翻毛领牛仔夹克|sherpa-collar trucker|藏蓝|denim|翻领包覆浅色绒毛，袖口折起|a pale fleece collar and turned cuffs
o60|denim|棒球领牛仔服|baseball-collar denim jacket|藏蓝|selvedge|罗纹领，弧形袖山，撞色双线|a rib neck, rounded sleeves and contrast stitching
o61|denim|拼接工装夹克|paneled work jacket|浅驼|canvas|灯芯绒翻领与前袋口配色一致|a cord collar matching the pocket lips
o62|denim|短袖牛仔衫外套|short-sleeve trucker|水洗蓝|denim|宽短袖，腰线收进抽绳式下摆|box sleeves above a corded waist
o63|vest|水洗背心外套|sleeveless trucker|雾蓝|denim|袖窿保留毛边，肩上各一枚金属环|raw armholes and metal shoulder loops
o64|biker|老式飞行皮衣|vintage aviator|栗棕|leather|前中拉链，半圆翻领，斜向大袋|a curved fold-down collar over slanted patch pockets
o65|biker|细立领赛车服|café racer jacket|墨黑|nappa|窄立领有按扣，前胸两道横拉链|a snap collar and paired chest zippers
o66|biker|拼接赛车夹克|motorsport jacket|朱红|leather|弯袖上有两道浅色弧形拼条|twin pale arcs along curved sleeves
o67|biker|铆钉摇滚夹克|studded leather jacket|炭灰|leather|肩线镶两排扁铆钉，腰带外露|double stud rows at the shoulders with an exposed belt
o68|biker|短款拉链皮衣|cropped moto jacket|象牙白|nappa|短摆齐腰，拉链沿身体斜穿|a waist-skimming hem crossed by a diagonal zip
o69|bomber|拼袖皮夹克|contrast-sleeve leather bomber|酒红|suede|袖片为光滑皮革，衣身短绒吸光|smooth leather sleeves against a napped body
o70|denim|西部流苏夹克|fringe western jacket|焦糖棕|suede|背部V形过肩垂一排细长流苏|a fringe curtain along a V-shaped back yoke
o71|shirt|口袋皮衬衣|leather overshirt|墨黑|nappa|圆弧下摆、方袋和四粒银按扣|rounded hems, block pockets and four silver snaps
o72|coat|长款漆皮外套|patent duster|酒红|patent|小翻领，纵向亮边延到小腿中段|a compact collar over long reflective front edges
o73|vest|机车皮马甲|biker vest|栗棕|leather|宽肩无袖，前腰有横向搭扣带|wide sleeveless shoulders and a belt across the front
o74|biker|羊羔绒机车外套|shearling moto coat|浅驼|sherpa|绒面朝外，深色皮条勾勒所有接缝|pile facing outward with dark seam binding
`,
  ],
  [
    'outer',
    '针织与居家',
    `
o75|cardi|短袖针织开衫|short-sleeve cardigan|湖绿|knit|小圆领，五枚珍珠扣，短袖窄边|round neck, five pearl buttons and narrow sleeve cuffs
o76|cardi|撞色V领开衫|varsity sweater|象牙白|merino|V领和口袋外沿织深色双边|twin dark bands around the V and pockets
o77|cardi|拉链高领开衫|zip turtleneck cardigan|炭灰|rib|双向拉链在折叠高领处收口|a two-way zip under a folded high collar
o78|cardi|系扣披领毛衣|shawl knit jacket|浅驼|cable|厚披领线条圆润，大木扣收腰|rounded shawl collar and oversized wooden buttons
o79|cardi|复古花朵开衫|flower knit cardigan|藕粉|mohair|零散立体钩花高于绒面半指|small raised crochet flowers above the fuzzy knit
o80|cardi|条纹落肩开衫|striped loose cardigan|藏蓝|jersey|宽浅色条纹穿过袖身，肩部落线|wide horizontal bands across dropped shoulders
o81|cardi|蝴蝶结短开衫|bow-front cardigan|浅紫|knit|门襟用三对细带系成小结|three narrow ribbon bows replacing buttons
o82|cardi|圆领圈绒外套|loop-yarn jacket|雪白|boucle|无领四袋，袖缘织出一圈深色绳纹|four pockets with dark woven cuff edges
o83|longcardi|瀑布领开衫|waterfall cardigan|银灰|modal|两片斜裁前襟垂成尖角|bias fronts draping into long pointed ends
o84|longcardi|开衩长毛衣|side-slit cardigan|橄榄绿|wool|两道侧衩从下摆延至胯上|paired side vents reaching the high hip
o85|longcardi|腰绳家居外套|lounge wrapper|藕粉|terry|软布带绕腰打结，宽松弧形袋口|soft waist ties above rounded pocket openings
o86|kimono|滚边缎面睡袍|piped robe|酒红|satin|浅绳滚边沿披领延续到宽袖口|pale piping framing the shawl collar and broad cuffs
o87|kimono|薄纱居家罩衣|sheer lounge jacket|浅紫|chiffon|薄袖边缘小花刺绣，衣内搭实衬|floral embroidery at sheer cuffs over a lined base
o88|kimono|花边晨袍|scalloped dressing gown|象牙白|lace|长袍前缘呈扇贝形，宽缎带收腰|scalloped fronts with a broad satin sash
o89|longcardi|浴巾领棉袍|terry bathrobe|雪白|terry|双层厚领，两个大贴袋位置偏低|a doubled collar and low patch pockets
o90|shrug|长绒短披|fluffy bolero|鸢尾紫|mohair|下摆弧形收至肋侧，长袖蓬松|a curved underbust hem with fluffy sleeves
o91|shrug|绕颈披衫|tie-neck shoulder wrap|蜂蜜黄|cashmere|窄带绕颈一周后垂到肩前|a neck wrap with ends at the shoulders
o92|shrug|独立长袖披|detached-sleeve shrug|墨黑|stretch|两只贴身长袖在后背由短横片相连|fitted sleeves joined by a narrow back yoke
o93|cardi|鱼骨纹开衫|chevron cardigan|栗棕|herringbone|左右两片逆向织纹在门襟交会|mirrored diagonal ribs meeting at the placket
`,
  ],
  [
    'outer',
    '风雨与户外',
    `
o94|wind|硬壳登山外套|alpine hardshell|蜂蜜黄|wind|防水斜链贴着高领，帽檐有硬衬|an angled sealed zip and a stiffened visor
o95|wind|拼色防风衣|color-block windbreaker|钴蓝|nylon|浅色V形过肩，两侧拼深色布条|a light chevron yoke above dark side bands
o96|wind|半拉链套头外套|hooded anorak|松绿|ripstop|横向大袋占据前身中央，帽口束绳|a broad horizontal pouch and a corded hood
o97|wind|反光骑行外套|cycling shell|银灰|poly|后摆加长，侧背有成对反光箭纹|dropped rear hem with reflective chevrons
o98|wind|轻便雨衣|packable raincoat|湖绿|wind|弧形连帽，腋下成排小通气孔|a rounded hood and tiny underarm vents
o99|wind|透光雨披|translucent rain cape|雾蓝|nylon|半透明外层下保留完整穿搭，肩线压胶|sealed shoulder seams over a fully clothed silhouette
o100|duffle|多袋野战外套|field jacket|橄榄绿|twill|四只风琴袋和立领宽搭扣|four bellows pockets with a broad collar tab
o101|vest|户外多袋马甲|trail vest|浅驼|canvas|上方窄拉链袋，下方双层翻盖袋|slim upper zips and double-flap lower pockets
o102|vest|反光跑步马甲|running vest|珊瑚橘|mesh|网眼侧片，胸前两道反光细线|mesh side panels beneath reflective bands
o103|wind|防晒披帽外套|hooded UV cover|雪白|poly|宽帽檐和可拆侧帘，手背加长袖片|a broad visor, side flaps and extended hand covers
o104|bomber|机能多拉链夹克|tech jacket|炭灰|cordura|外露拉链沿袖身斜穿，附短快挂带|diagonal sleeve zips with short clipping tabs
o105|duffle|冲浪更衣袍|surf changing robe|钴蓝|terry|膝下宽袍，帽沿一圈撞色包边|a roomy below-knee robe and contrast-bound hood
o106|puffer|无帽轻羽绒|light down liner|鼠尾草绿|puffer|窄横绗线均匀排到圆领|fine horizontal baffles under a round neck
o107|puffer|登山羽绒服|expedition parka|朱红|nylon|高位拉链口袋，颈后宽厚连帽|high pocket zips and a deeply insulated hood
o108|puffer|菱格棉袄|diamond quilt jacket|橄榄绿|puffer|菱形绗缝，圆下摆开衩压深色布条|diamond quilting and curved bound vents
o109|puffer|茧形羽绒外套|cocoon puffer|浅紫|puffer|袖身与肩部连成圆弧，衣摆抽紧|round dropped sleeves and a cinched cocoon hem
o110|vest|连帽抓绒背心|hooded fleece gilet|银灰|fleece|前中双色拉链，帽口细绳|two-tone front zipper and hood cord
o111|bomber|羊毛抓绒夹克|mountain fleece|焦糖棕|sherpa|立领贴颈，胸前撞色尼龙拼袋|a tall collar and contrast nylon chest patch
o112|wind|雪地滑雪服|ski jacket|雾蓝|wind|袖口票卡袋，腰部有防雪弹力束带|a cuff pass pocket and elastic snow skirt
`,
  ],
  [
    'outer',
    '风衣与长外套',
    `
o113|trench|无袖风衣|sleeveless trench|浅驼|gabardine|翻领下有独立肩盖，腰带从侧袢穿过|a storm shield and long belt through side loops
o114|trench|藏扣防雨外套|fly-front mac|岩灰|cotton|直筒长摆，单排纽扣藏在窄前襟内|a narrow concealed placket over straight long panels
o115|trench|插肩宽风衣|raglan trench|雾蓝|twill|从领后延伸的袖缝，宽松双排扣|raglan seams and roomy double-breasted fronts
o116|trench|不对称风衣|asymmetric trench|松绿|gabardine|单侧宽覆片压过另一侧翻领|one large shoulder flap crossing a lapel
o117|trench|斗篷领风衣|cape-collar trench|蜂蜜黄|wind|披领遮住上臂，手腕用窄袢束住|a wide cape collar and small wrist tabs
o118|trench|褶裥风衣|pleated back trench|藕粉|poplin|背后宽箱褶从过肩散到膝下|back box pleats expanding below the knee
o119|trench|绢面防尘衣|silk duster|湖绿|pongee|门襟只留一粒暗扣，长摆轻薄|one hidden fastening and light flowing panels
o120|coat|马球大衣|polo coat|浅驼|overcoat|宽戗驳领和后腰半截双扣带|broad peak lapels and a two-button half belt
o121|coat|切斯特大衣|Chesterfield coat|藏蓝|wool|小块绒面拼领，前襟窄而直|a velvet top collar above slim straight fronts
o122|coat|长款茧形大衣|cocoon wool coat|鸢尾紫|felt|肩线圆润，前摆在膝下向内收拢|rounded shoulders and a tapered below-knee hem
o123|coat|后摆开褶大衣|swing coat|朱红|tweed|无腰省，后中开褶形成大弧摆|a released center-back pleat and a deep curved hem
o124|coat|格纹羊毛外套|checked overcoat|栗棕|plaid|大格在袋盖处斜向旋转|bias-cut flap pockets breaking a large plaid
o125|coat|皮毛长大衣|teddy coat|象牙白|sherpa|宽大翻领连着低位两粒扣|oversized lapels flowing to two low buttons
o126|coat|军装大衣|officer coat|橄榄绿|wool|笔直肩绊，双排金属扣延到腰下|rigid shoulder tabs and brass buttons below the waist
o127|coat|单边围巾领大衣|scarf coat|银灰|cashmere|加长一侧领片绕肩垂到后摆|one long collar panel wrapped back over a shoulder
o128|coat|金属线长外套|lamé long coat|香槟金|metallic|箱型肩头，宽袖，后片一条长通缝|box shoulders and an uninterrupted center seam
o129|longcardi|立领盘扣长外衣|frog-clasp duster|酒红|damask|三枚盘扣分布在领口和前腰|three frog knots between the throat and waist
o130|duffle|连帽绳扣短大衣|rope-toggle coat|墨黑|wool|对比色麻绳固定两枚长木扣|contrast cords looping around long wooden toggles
o131|cape|双排扣雨斗篷|buttoned rain cape|浅驼|twill|宽摆盖过手肘，前身双排圆扣|a flared elbow cape with two rows of round buttons
`,
  ],
  [
    'outer',
    '中式与仪典',
    `
o132|kimono|对襟褙子|parallel-front beizi|湖绿|brocade|直领沿两襟落下，腋下长开衩|parallel collar bands and long underarm slits
o133|kimono|半臂短襦|half-sleeve ru jacket|朱红|silk|袖缘宽边折至肘上，腋下系带|broad sleeve bands above the elbows with side ties
o134|kimono|立领短袄|short ao jacket|松绿|damask|高立领配斜襟盘扣，袖口有浅色镶边|high collar and side knots with pale cuff edging
o135|kimono|大袖外衫|wide-sleeve overrobe|雾蓝|georgette|宽袖低垂，领带细长，内搭有衬|low cascading sleeves and long ties over a lined layer
o136|kimono|绣边比甲|embroidered bijia|梅紫|jacquard|无袖对襟，腰下两侧长开衩|sleeveless straight fronts with long side slits
o137|kimono|方补长褂|panel-embroidered robe|墨黑|brocade|前后各有一块方形鸟纹绣片|square bird embroidery at front and back
o138|kimono|盘扣唐装|brocade Tang jacket|酒红|brocade|五对一字扣竖排，袖口有回纹滚边|five straight closures above meander-trimmed cuffs
o139|kimono|窄袖长外衫|narrow-sleeve overrobe|象牙白|ramie|直领窄带系胸前，侧摆长及脚踝|narrow front ties and long ankle panels
o140|kimono|短羽织|short haori|藏蓝|silk|开襟两侧以细绳相接，方袖边缘直垂|square sleeves and short braided front ties
o141|kimono|印染浴衣外衫|printed festival jacket|钴蓝|batik|窄翻边，弧状留白波纹绕过后摆|a pale wave motif across the back hem
o142|cape|凤纹云肩|cloud shoulder cape|朱红|brocade|四片如意形肩瓣下垂细金穗|four cloud-shaped panels with fine gold fringe
o143|cape|短款珠纱斗篷|pearl veil cape|象牙白|tulle|密集小珠沿肩线向外渐疏，内穿完整礼服|pearl clusters over the shoulders of a lined gown
o144|cape|斗篷式西装|cape blazer|墨黑|wool|前片保留驳领，袖缝下方留出整道开口|tailored lapels with open sleeve seams
o145|cape|仪典绒披风|ceremonial velvet mantle|酒红|velvet|金线缘口环绕长摆，领前一对圆扣|gold borders around a long train with twin clasps
o146|shrug|亮片短披肩|sequin capelet|银灰|sequin|弧形肩线镶细珠，底摆露出短流苏|beaded shoulder arcs ending in short tassels
o147|shrug|垂链肩衣|draped chain bolero|香槟金|metallic|细金链从肩扣跨过上臂，内搭不透|chain swags over the upper arms and an opaque base
o148|shrug|立体花瓣肩饰|petal bolero|藕粉|organza|两层硬纱从肩部向外翻成大花瓣|two organza tiers curling into broad shoulder petals
o149|cape|流苏三角披巾|fringe shawl|焦糖棕|cashmere|背部为三角长尖，边缘接盘结流苏|a triangular back with knotted fringe
o150|shrug|高领蕾丝肩衫|lace yoke jacket|雪白|lace|立领和袖口锁边，短款透光肩片搭有衬衣身|bound collar and cuffs over a lined bodice
`,
  ],
  [
    'dress',
    '细带与交叠',
    `
d31|slip|链条肩带裙|chain-strap slip|松绿|satin|窄金属链衔接浅弧领，直身至小腿|gold shoulder chains on a curved midi slip
d32|slip|结带吊带裙|shoulder-tie dress|藕粉|chiffon|两边肩头各系垂结，压褶长裙有实衬|bow straps above a lined pleated skirt
d33|slip|不对称吊带裙|asymmetric slip|朱红|charmeuse|一侧双肩带，斜裁裙摆由膝上延至踝部|double straps on one side and a slanting ankle hem
d34|slip|方领双层缎裙|square-neck slip|湖绿|duchesse|方领缎边反折，两道平直裙边错开|folded square neckline and staggered twin hems
d35|slip|吊带蛋糕裙|tiered camisole dress|浅紫|tulle|三层细网裙片分别止于腰下、膝间和脚踝，底裙有衬|three net tiers over a lined full skirt
d36|slip|蝴蝶背结长裙|back-bow evening dress|墨黑|silk|细带后方结成扁蝴蝶，长裙侧衩到膝|a flat bow between the back straps and a knee vent
d37|slip|缎边蕾丝裙|satin-bound lace slip|象牙白|chantilly|窄缎带沿V形领缘转折，蕾丝裙身有不透衬裙|a satin V edge and opaque lining under lace
d38|slip|亮丝吊带短裙|lamé slip mini|银灰|metallic|细带接方形领口，短裙两侧以窄绳抽褶|square neckline with side ties gathering the mini hem
d39|slip|窄带鱼骨裙|boned slip dress|酒红|velvet|细带下有稳固内衬，纵向结构线延至腰下|reinforced lining and long vertical contour seams
d40|slip|斜纹拼色裙|diagonal panel slip|雾蓝|silk|对比色丝片沿腰部斜切至下摆|a contrasting silk inset sweeps diagonally to the hem
d41|wrap|交叉肩背裙|cross-strap column|焦糖棕|jersey|宽肩带绕背交错，前片形成交领，裙摆过膝|crossed back straps above a wrapped midi column
d42|wrap|结腰裹身裙|knot wrap midi|松绿|crepe|深V交领在腰间打结，前片覆盖至膝下|a waist knot closing the deep V above the knee overlap
d43|wrap|双面叠襟裙|reversible wrap dress|橄榄绿|linen|交叠前襟反出浅色里层，宽腰带穿环|a pale turned facing with a looped wide sash
d44|wrap|开衩短袖裹裙|cap-sleeve wrap|酒红|modal|短袖，腰侧抽褶，花瓣裙边在膝前交错|cap sleeves and petal edges crossing at the knees
d45|wrap|钻扣交叠裙|crystal clasp wrap|藏蓝|velvet|侧腰一枚方钻固定交叠深领，裙身及踝|a crystal buckle joining a deep crossover ankle gown
d46|wrap|翻领裹式长裙|lapel wrap gown|象牙白|satin|尖驳领翻至腰上纽扣，长裙前摆交叠|a sharp rolling lapel ending in a single satin-covered button
d47|wrap|扭结短连衣裙|twist-front mini|珊瑚橘|stretch|前襟在高腰处拧结，膝上短裙细密抽褶|a high twist gathering fabric into a ruched mini
`,
  ],
  [
    'dress',
    '露肩与挂脖',
    `
d48|one|单袖晚裙|single-sleeve gown|墨黑|velvet|一条长袖延至腕骨，斜向肩线接直身长摆|one fitted sleeve framing a diagonal ankle-length column
d49|one|荷叶单肩裙|flounced one-shoulder dress|藕粉|organza|跨肩大荷叶卷至另一侧腰，内裙平整有衬|a shoulder flounce sweeping over a lined skirt
d50|one|环扣斜肩裙|ring-shoulder dress|湖绿|jersey|肩上圆扣连接宽带，不对称裙摆及膝|a round buckle joining a broad strap over an uneven knee hem
d51|one|雕塑斜肩礼服|folded one-shoulder gown|钴蓝|taffeta|单肩硬褶向上折成弧片，长裙中心一道箱褶|a sculpted fold above a full skirt with a box pleat
d52|one|单肩垂巾礼裙|shoulder-scarf dress|朱红|georgette|肩后延出不对称轻纱飘片，内层礼服不透|one floating panel over an opaque fitted gown
d53|off|荷叶露肩短裙|frilled Bardot dress|雪白|cotton|宽荷叶遮住上臂，短伞摆有两层细褶|broad upper-arm flounce with twin gathered skirt tiers
d54|off|落肩缎面礼裙|draped shoulder gown|酒红|satin|两道斜褶平行绕过袖缘，长摆拖至脚面|two angled folds over the sleeves and a floor-length train
d55|off|露肩直筒裙|off-shoulder sheath|墨黑|crepe|低位折边衔接肘袖，裙摆在小腿后侧开衩|a folded edge, elbow sleeves and a short back vent
d56|off|抽褶灯笼裙|gathered puff dress|蜂蜜黄|seersucker|一字松紧领连灯笼短袖，腰部密集打揽|elastic neckline and puff sleeves above a smocked waist
d57|off|宽边一字肩礼服|wide Bardot gown|象牙白|duchesse|翻领弧面在背后盘成大结，长摆外扩|a broad shoulder fold tied into a back bow over a full skirt
d58|halter|挂脖露背长裙|open-back halter gown|墨黑|silk|细带系颈，背后开口止于腰上，裙身内衬完整|nape ties and a back opening above a fully lined skirt
d59|halter|褶扇细带裙|fan-pleat halter|香槟金|chiffon|窄带领下一排直褶，外纱轻透，底裙及膝|straight pleats in gauze over a lined knee skirt
d60|halter|圈领挂脖裙|collared halter mini|银灰|sequin|围颈金属弧圈接倒三角细褶，短款包身|a crescent collar above tapered pleats and a close mini
d61|halter|编绳海岛裙|rope halter maxi|橄榄绿|linen|编绳沿弧形袖窿通到颈后，裙边有细穗|braided rope armholes and a fringed long hem
d62|halter|绕颈水滴裙|keyhole halter|梅紫|crepe|领下小水滴开口，宽腰封锁住细褶|a small throat keyhole above a gathered sash
d63|halter|颈侧花结裙|flower-neck sundress|雾蓝|silk|侧颈系带收成花苞，过膝裙身斜裁|a floral side tie and a bias-cut midi skirt
d64|halter|挂脖鱼尾礼裙|halter fishtail dress|松绿|velvet|肩颈光洁无图案，小腿处拼开鱼尾摆|clean halter panels and inset flounces below the calf
`,
  ],
  [
    'dress',
    '包身与抹胸',
    `
d65|bandeau|直领胸衣裙|structured bandeau dress|酒红|satin|平口无肩带，内置支撑，裙身收腰及膝|supported straight neckline and a shaped knee hem
d66|bandeau|心形领短礼服|sweetheart cocktail mini|藕粉|duchesse|弧形心领有内衬，宽腰接蓬圆短摆|a lined sweetheart bodice over a rounded mini skirt
d67|bandeau|褶叠抹胸礼裙|folded bustier gown|朱红|taffeta|领边硬褶在一侧竖起，结构衬里固定，长摆铺地|a raised asymmetric fold over a lined floor-length gown
d68|bandeau|拼色平口裙|banded column dress|墨黑|crepe|白色折边横过平口，背有固定拉链，裙长过膝|a white top band and concealed back zip above a midi hem
d69|bandeau|珠绣抹胸长裙|pearl corset gown|象牙白|bead|内置立体支撑，领缘珠绣向长摆递减|a supported neckline with pearls fading toward the hem
d70|bandeau|扭结抹胸短裙|twist bandeau mini|鸢尾紫|stretch|弧形正中扭结，竖向内衬骨条维持直线|a central twist with concealed vertical boning
d71|bandeau|羽饰抹胸礼服|feather-trim gown|雪白|silk|平口缀细羽，稳固里片连接直身长裙|feather trim above an anchored column skirt
d72|long|高领包身短裙|mock-neck bodycon mini|墨黑|stretch|长袖止于掌根，窄立领，短摆贴合大腿|long wrist sleeves and a mock neck above a fitted mini
d73|long|侧褶针织裙|ruched knit dress|梅紫|rib|左腰抽绳拉高一边，长袖紧束|a left drawcord lifting the hem under snug sleeves
d74|long|拼网长袖裙|mesh-sleeve fitted dress|炭灰|mesh|网纱长袖透光，前后主片均为完整实色，裙摆及膝|mesh sleeves framing an opaque knee-length sheath
d75|tank|方领修身裙|square-neck bodycon|杏橙|jersey|宽带直上方领两角，公主线过腰到膝下|broad shoulder bands and princess seams through the midi hem
d76|tank|赛车背包臀裙|racerback bodycon dress|钴蓝|rib|背部内收工字形，细竖纹延至小腿|an inset racerback and narrow ribbed midi length
d77|tee|短袖侧扣裙|side-button fitted dress|焦糖棕|knit|侧缝排列同色扣，膝上两枚松开形成短衩|a side button row released above the knee
d78|off|肩线交叠长裙|foldover knit maxi|橄榄绿|modal|双层斜折领露肩，贴腰裙胯下略散|a crossed shoulder fold and slight flare below the hip
d79|slip|金属丝包身裙|metallic stretch slip|银灰|metallic|窄肩带固定前后方领，细密横褶贴住裙身|slender straps with horizontal gathers across the short skirt
d80|tank|拼线直身裙|contoured jersey dress|酒红|scuba|圆领无袖，两侧弧形拼线向腰际收窄|paired arched seams narrowing toward the waist
d81|long|鱼骨车线裙|corset-seam dress|浅驼|crepe|前身三组弧线压双针，手腕有隐形拉链|three paired contour seams and concealed wrist zippers
`,
  ],
  [
    'dress',
    '宴会与长礼服',
    `
d82|mermaid|斜褶鱼尾裙|pleated mermaid evening dress|松绿|satin|褶线斜过前身，鱼尾从膝外侧向后铺开|a diagonal front fold over a wide fishtail
d83|mermaid|珍珠背扣礼服|pearl-button gown|象牙白|duchesse|后背一排小珠扣，低位鱼尾连短拖尾|a pearl back placket and a low trumpet train
d84|mermaid|花边鱼尾礼服|lace mermaid gown|酒红|lace|有衬花边覆盖直身，膝下拼薄纱鱼尾|lined lace panels into a floating net flare
d85|mermaid|缎面曳地礼服|chapel train dress|香槟金|satin|中背交叉肩带，长摆后方拖出半圆|crossed straps and a sweeping rounded train
d86|mermaid|喇叭袖鱼尾裙|bell-sleeve trumpet gown|墨黑|velvet|喇叭长袖与膝下外展摆相互呼应|fluted sleeves echoing a flared skirt below the knee
d87|gown|珠光公主裙|pearl ball gown|藕粉|taffeta|方领短袖，腰下八片宽裙呈圆顶形|square neckline and eight flared skirt panels
d88|gown|立体花枝礼裙|appliqué ball gown|雪白|organza|立体花沿一侧从肩头绕至腰下，内衬不透|flower appliqués trail from shoulder to hip over a lined skirt
d89|gown|满星纱礼服|constellation gown|藏蓝|tulle|双层有衬网纱间散布银线星座图案|silver constellations between lined layers of tulle
d90|gown|前短后长纱裙|high-low tulle gown|浅紫|tulle|前摆过膝，后纱拖地，内裙完整遮盖|a knee front with a trailing rear over a full lining
d91|gown|袖斗篷长裙|cape-sleeve gown|湖绿|georgette|肩头接连片长纱，落在直身有衬裙后|sweeping shoulder panels behind a lined column dress
d92|gown|蝴蝶结后摆礼服|rear-bow ball gown|朱红|duchesse|背后硬挺大结延伸为两片宽拖尾|a structured rear bow splitting into twin trains
d93|gown|银线百褶礼裙|metallic pleated gown|银灰|metallic|肩头单带，腰下细褶反射银光|one narrow shoulder band above luminous knife pleats
d94|gown|V领塔裙|V-neck flounce gown|梅紫|taffeta|深V领与实衬内片并置，裙摆叠三层弧边|a deep V over an inset lining with arched triple tiers
d95|gown|月牙领长礼服|crescent-neck gown|雾蓝|silk|圆弧宽领向左右肩尖上扬，腰下圆摆|a crescent rising toward both shoulders over a circular hem
d96|gown|珠帘吊带长裙|fringed evening slip|香槟金|bead|银珠垂链绕肩头，直身及踝|short bead fringes around straps above an ankle column
d97|gown|水波纹舞裙|moiré ball dress|鸢尾紫|moire|裙门大箱褶在侧光下显出水波纹|broad box pleats catching the fabric's ripples
d98|gown|袖口镶钻礼服|cuff-jewel gown|墨黑|crepe|长袖口嵌方钻，正肩直线通到地面|crystal cuffs and a straight floor-length outline
`,
  ],
  [
    'dress',
    '茶歇与花园',
    `
d99|puff|小方领泡袖裙|puff-sleeve tea dress|雪白|cotton|泡袖束在肘上，胸前一列细褶过腰线|puffed elbow sleeves and pintucks crossing the waist
d100|puff|抽绳领碎花裙|floral drawstring dress|藕粉|voile|浅方领细抽绳，腰后打结，配棉衬|a gathered neckline and rear bow over a cotton lining
d101|puff|点纹气球裙|dotted balloon dress|蜂蜜黄|swiss|蓬圆袖与灯笼短摆同样内收，衣身有衬|gathered sleeves and a lined bubble hem
d102|puff|格纹郊游裙|picnic dress|湖绿|madras|方领围一圈素边，小格在腰封处斜转|a plain square collar and bias waistband checks
d103|puff|缎带束腰裙|garden ribbon dress|浅紫|ramie|窄缎带穿过腰间绣孔，长裙弧度自然|ribbons through waist eyelets on a flowing full skirt
d104|puff|灯笼长袖裙|lantern-sleeve maxi|象牙白|muslin|长袖末端收褶，裙摆有三道平行横褶|gathered wrists and three parallel hem tucks
d105|tee|娃娃领茶裙|collared tea dress|雾蓝|poplin|小圆领薄滚边，扣子沿前中排到腰头|a piped round collar with buttons to the waist
d106|wrap|花瓣叠摆茶裙|petal wrap dress|珊瑚橘|crepe|斜襟延伸成两片圆头裙瓣，膝部交叠|a wrap front flowing into rounded overlapping panels
d107|tank|宽肩带伞裙|strap sundress|橄榄绿|linen|梯形领口和宽带，腰下整圈抽褶|a trapezoid neckline above a fully gathered skirt
d108|slip|肩结海边裙|tie-strap resort dress|钴蓝|cotton|肩结垂两段色织飘带，底摆绣海浪线|woven ribbons at the shoulders and wave stitching at the hem
d109|puff|复古围裙式裙|apron-front dress|焦糖棕|twill|弧形胸兜，背带交叉，连身内裙有短袖|a curved bib and crossing straps over an integrated short-sleeve layer
d110|puff|雏菊蓬袖短裙|daisy puff mini|鼠尾草绿|eyelet|雏菊镂绣沿袖边展开，短裙内衬同色|daisy eyelets at the cuffs over a lined short skirt
d111|tee|波点收腰茶裙|polka-dot tea dress|墨黑|silk|白色圆点在腰侧折成圆褶，短袖窄口|white dots curving through side tucks and narrow cuffs
d112|bell|喇叭袖碎花裙|bell-sleeve floral midi|梅紫|chiffon|宽袖裁成两层花边，主裙有不透衬里|double flared floral cuffs above an opaque midi slip
d113|slip|扇形绣边长裙|scalloped beach dress|雪白|eyelet|细肩带，裙底连片刺绣扇边，里层不透|slim straps above a fully lined scalloped embroidered hem
d114|off|花园露肩长裙|garden Bardot maxi|杏橙|gauze|肩线一字褶，裙摆滚三层波浪|a gathered shoulder band with three wavy tiers
d115|slip|双层绑带裙|double pinafore|浅驼|cotton|前后裙片由侧腰两组结带连接，底下有衬裙|paired side ties holding overlapping panels above a slip
`,
  ],
  [
    'dress',
    '衬衫与通勤',
    `
d116|shirt|双袋通勤裙|twin-pocket shirt dress|水洗蓝|chambray|肩部双褶，腰上两个翻盖袋，裙摆到膝|shoulder pleats and paired flap pockets over a knee-length skirt
d117|shirt|隐门襟直身裙|hidden-placket shift|墨黑|poplin|隐形排扣，窄直衣身下端圆角|a concealed placket and rounded corners
d118|shirt|条纹长衬衫裙|striped shirtdress|雾蓝|oxford|细条在胸袋处横转，袖口白色反折|crosswise stripes on a patch pocket and turned white cuffs
d119|shirt|牛仔连衣裙|buttoned denim dress|藏蓝|denim|铜色按扣从立领一直排到膝盖|brass snaps down to a knee hem
d120|shirt|灯芯围腰裙|chore dress|焦糖棕|cord|腰封穿过宽布袢，前裙有两个方袋|a sash through broad loops above two square pockets
d121|shirt|翻领百褶裙|pleated shirtwaist|雪白|cotton|翻领短袖，下接反向折叠的褶裙|short sleeves above inverted box pleats
d122|shirt|蝴蝶袖衬衫裙|flutter sleeve shirtdress|鸢尾紫|crepe|两层短袖像翅片向外张，细带束腰|double wing-like sleeves and a slender waist tie
d123|wrap|西装翻领裙|coat dress|炭灰|wool|戗驳领下压单排四扣，直身裙摆侧开衩|four buttons below peak lapels and a side vent
d124|wrap|无袖西装裙|tailored vest dress|浅驼|gabardine|宽肩无袖，偏襟单排扣，膝下开一处短缝|broad shoulders with off-center buttons and a front vent
d125|tank|公主线通勤裙|princess sheath|藏蓝|crepe|方领无袖，纵向省道平滑过腰，后开短衩|square neck above shaping seams and a back vent
d126|tee|对色直身裙|contrast shift dress|雪白|twill|领缘与袖口一圈深边，双袋斜置|dark piping at neck and cuffs above diagonal pockets
d127|shirt|狩猎衬衫裙|safari shirtdress|橄榄绿|canvas|四只对称翻盖袋，扁带穿过黄铜方扣|four symmetrical flap pockets and a brass belt
d128|shirt|斜扣衬衫裙|diagonal-button dress|湖绿|silk|小立领，纽扣由肩头斜落到侧腰|small buttons running from the collar toward one hip
d129|long|双色拼接通勤裙|two-tone office sheath|栗棕|knit|浅色上片与深色下摆由斜向弧线衔接|a sweeping curved seam joins light and dark panels
d130|tee|公文口袋短裙|pocket shift mini|朱红|tweed|圆领短袖，胯边四枚金扣压住袋盖|round neck above flap pockets secured by gold buttons
d131|bell|七分喇叭袖裙|bracelet sleeve shift|墨黑|crepe|七分袖末端有喇叭剪裁，A字摆至膝|flared bracelet sleeves and an A-line knee hem
d132|long|围巾领铅笔裙|scarf-neck sheath|梅紫|silk|颈部飘带穿环固定，直筒裙长过膝|a sliding scarf clasp and a narrow midi skirt
`,
  ],
  [
    'dress',
    '新中式与袍裙',
    `
d133|qipao|玉扣丝绸旗袍|jade-button qipao|松绿|silk|立领一颗玉扣，右肩斜襟压细绳边|a jade collar button above a piped diagonal opening
d134|qipao|丝绒长旗袍|velvet qipao|酒红|velvet|七分袖，膝下双侧衩，后颈有绣叶|three-quarter sleeves and low side slits with nape embroidery
d135|qipao|水滴领短旗袍|keyhole qipao|墨黑|damask|小立领下留水滴扣眼，及膝直摆收腰|a tiny keyhole below the standing collar and shaped knee hem
d136|qipao|花窗袖旗袍|lace-sleeve qipao|象牙白|lace|袖片保留花窗网眼，衣身和裙摆完整衬里|openwork floral sleeves around a lined column
d137|qipao|盘扣连身长裙|frog-closure maxi|雾蓝|ramie|细小盘扣沿右襟整齐下排，后摆有箱褶|small knots down one side and a rear box pleat
d138|qipao|倒大袖旗袍|wide-sleeve qipao|浅紫|brocade|宽袖口藏一道浅边，直裙略过小腿|wide sleeve openings with pale binding and a calf hem
d139|qipao|滚金边晚旗袍|gilt-edge qipao|藏蓝|satin|金线沿高领、袖口和侧襟勾勒轮廓|gilt piping at high neck, cuffs and placket
d140|qipao|曲襟小礼裙|curved placket dress|朱红|jacquard|圆弧襟上缀五颗盘花扣，下摆微散|five floral knots along a curved line and a soft flare
d141|qipao|无袖立领长裙|sleeveless mandarin gown|银灰|moire|高立领接无袖直身，云纹随着视角改变|a high sleeveless column with shifting watermarks
d142|wrap|交领茶服裙|cross-collar tea gown|浅驼|linen|右衽交领，宽袖止于小臂，系带在身侧|crossed right-closing fronts and elbow-length sleeves
d143|bell|曲裾长袍|spiral wrap robe|酒红|brocade|深色拓边沿曲形衣襟盘绕至长摆|contrasting border spiraling down the robe
d144|bell|圆领袍裙|round-collar robe dress|松绿|silk|贴颈圆领，长袖微宽，窄带束出高腰|round collar with broad sleeves and a raised narrow belt
d145|wrap|襦裙式连衣装|empire wrap gown|蜂蜜黄|georgette|交领上片接高腰有衬百褶长摆，双飘带|crossed bodice above a lined high pleated skirt with ties
d146|qipao|对襟马面裙装|panel-front robe|湖绿|jacquard|对襟短立领，腰下平裙门两边折出深褶|short upright collar and flat center panel framed by deep pleats
d147|long|白玉兰绣裙|magnolia sheath|雪白|silk|左肩绣花枝斜落到腰，裙摆垂至脚踝|magnolia embroidery sweeping from shoulder to hip
d148|qipao|短袖泡袖旗袍|puff-sleeve qipao|藕粉|cotton|小泡袖压窄滚边，细花盘扣沿肩线排开|puff sleeves and fine knotted clasps along the shoulder
d149|qipao|旗袍式短西裙|mandarin suit dress|炭灰|wool|立领下交叠驳头，金属扣落在侧腰|overlapping lapels and a metallic side clasp
`,
  ],
  [
    'dress',
    '针织与生活',
    `
d150|long|半门襟毛衣裙|half-zip sweater dress|岩灰|merino|高领拉链至胸口，长袖下接罗口|a short neck zip above ribbed wrist cuffs
d151|long|宽松绞花毛衣裙|cable sweater dress|象牙白|cable|整片立体绞花覆盖直筒至膝摆|a column of heavy cables ending at the knees
d152|long|黑白条纹长裙|striped knit maxi|墨黑|knit|横纹在腰下渐宽，袖口留窄白边|widening stripes below the waist with pale cuff edges
d153|long|露背交叉针织裙|cross-back knit midi|梅紫|rib|后肩两条横片交叉，侧腰收紧，裙长至小腿|a crossed upper back above a ribbed calf-length skirt
d154|tank|背心长裙|tank maxi|橄榄绿|modal|肩带宽直，腰部无接缝，裙侧有长衩|broad straps and an uninterrupted waist with a side slit
d155|long|连帽卫衣裙|hoodie dress|银灰|terry|帽绳垂落，腹部有大兜袋，短裙圆角|hood cords and a large pouch above a rounded short hem
d156|long|拉链运动裙|zip training dress|藏蓝|poly|长袖外侧嵌白线，前襟半拉链|white sleeve piping and a half-zip front
d157|polo|拼色马球裙|color-block polo dress|珊瑚橘|pique|领片、袖口、裙边三处呼应撞色|matching contrast collar, cuffs and skirt bands
d158|tee|抽绳T恤裙|drawcord tee dress|湖绿|jersey|两侧绳带调节膝上裙摆的高度|twin cords gathering the skirt above the knees
d159|tank|运动裙裤连体裙|tennis skort dress|雪白|stretch|工字背细滚边，短百褶下有固定短裤|a piped racerback and built-in shorts beneath the pleats
d160|tank|后腰结带家居裙|lounge tank dress|浅紫|cotton|腰间同布长带在后方松松打结|a loose self-tie at the rear waist
d161|slip|交带家居长裙|night slip maxi|雾蓝|modal|肩后宽带交叉，轻柔下摆至脚踝，衣身有衬|crossed broad straps and a lined ankle hem
d162|slip|贴花短睡裙|appliqué nightdress|藕粉|satin|米白花片沿领缘平铺，短裙带实衬|ivory petals along the neckline above an opaque slip
d163|off|针织折边长裙|folded shoulder midi|栗棕|cashmere|宽一字折边，上臂以下为窄袖，侧边开衩|a wide Bardot fold, narrow sleeves and a walking slit
d164|tee|垂领居家裙|drape-neck lounge dress|杏橙|bamboo|软垂领搭宽短袖，裙摆在小腿起伏|a soft cowl, wide short sleeves and a floating midi hem
d165|long|双层假两件裙|layered knit dress|焦糖棕|jersey|短上衣式前片盖过同体下裙，后腰无缝|a cropped overlay and seamless back waist
d166|tee|宽领短袖海岸裙|coastal shirt dress|钴蓝|linen|船领白色宽边，两道裙侧绳结|a white-trimmed boat neck with knotted side ties
`,
  ],
  [
    'dress',
    '连体与工装',
    `
d167|jumpsuit|西装领连体裤|tuxedo jumpsuit|墨黑|crepe|戗驳领，前腰单扣，裤中线笔直|peaked lapels and pressed straight legs
d168|jumpsuit|斜肩连体长裤|one-shoulder jumpsuit|松绿|satin|单肩连着披片，阔腿裤开到脚面|a single draped shoulder over floor-length wide legs
d169|jumpsuit|挂脖阔腿连体裤|halter palazzo jumpsuit|藏蓝|georgette|颈后系带，腰下成片细褶，长裤有衬|a nape knot above lined pleated palazzo legs
d170|jumpsuit|吊带背带裤|bib overalls|水洗蓝|denim|黄铜扣宽背带，胸兜下接长裤，内搭短袖|brass bib buckles and full legs over a short-sleeve tee
d171|jumpsuit|背心连体裤|tank jumpsuit|橄榄绿|linen|宽带方领，后腰抽紧，裤管卷至脚踝|a square tank neckline and rolled ankle cuffs
d172|jumpsuit|收口工装连体裤|flight suit|深灰|ripstop|多层斜袋和双向拉链，裤口用窄袢扣合|angled pockets, two-way zip and adjustable ankle tabs
d173|jumpsuit|皮质连体工装|leather boiler suit|栗棕|nappa|肩部覆片接锋利翻领，腰部扎带|shoulder yokes meeting pointed lapels and a waist tie
d174|jumpsuit|腰封连身裤|obi jumpsuit|梅紫|silk|宽腰封后侧交叠，长裤沿中线放褶|a crossed rear sash and pleats down the legs
d175|jumpsuit|九分连身裤|cropped jumpsuit|酒红|twill|无袖V领，裤腿在踝上留一段宽翻边|sleeveless V with broad turned ankle cuffs
d176|romper|打结连体短裤|knot-front romper|珊瑚橘|cotton|前腰双结，宽裤腿向外展开|twin waist knots over flared shorts
d177|romper|牛仔背带短裤|short overalls|雾蓝|denim|圆扣背带，短裤翻折边，内搭平口有衬上衣|buttoned straps and rolled shorts over a lined top
d178|romper|西装式短裤装|blazer romper|雪白|wool|双排扣前摆遮住裤头，长袖叠细纽扣|double rows overlapping the shorts waist and cuff buttons
d179|romper|细带蕾边连体装|lace-trim playsuit|藕粉|charmeuse|细肩带、花边领、圆弧短裤口，内层不透|thin straps and scalloped lined shorts
d180|romper|抽绳无袖连体装|drawstring romper|湖绿|poly|立领短拉链，侧腰绳开两只银色气眼|a zip collar and twin silver cord eyelets
d181|romper|挂脖短裤套装|halter playsuit|朱红|crepe|绕颈宽片，弧形高腰接短裤腿|broad neck wrap and arched high seam over short legs
d182|romper|袖花连体短裙裤|petal-sleeve playsuit|象牙白|chiffon|花瓣袖和轻纱外片覆盖内衬短裤|petal sleeves and chiffon panels above lined shorts
d183|jumpsuit|芭蕾连身练功服|dance unitard|墨黑|stretch|方领，后背两道窄带，长裤贴合，面料不透|square neck and double back bands above opaque fitted legs
`,
  ],
  [
    'dress',
    '泳池与海岸',
    `
d184|swim|交叉背带泳衣|cross-back maillot|朱红|swim|两条宽带在肩胛交错，腰侧双线，整件有衬|broad crossed straps and twin side piping
d185|swim|复古挂脖泳装|retro halter swimsuit|藏蓝|swim|白色沿边绕颈，前腰细密横褶，底部平角|white neck trim above a gathered square-cut base
d186|swim|单肩连体泳衣|one-shoulder maillot|湖绿|swim|一侧肩带缀一枚圆环，内层双重包覆|a ring on one strap with double lining
d187|swim|连袖防晒泳装|long-sleeve surf suit|钴蓝|swim|长袖拼色，前中拉链和宽平角裤腿|color-block sleeves with a zip front and boy legs
d188|swim|荷叶泳裙|ruffle swim dress|珊瑚橘|swim|腰下外接短荷叶裙，内层连体平角泳裤|a short ruffle skirt over fitted boy shorts
d189|swim|竖条泳衣|striped one-piece|墨黑|swim|细竖条在腰线呈弧形内收，宽肩带|vertical stripes bending inward at the waist
d190|swim|立领竞速泳衣|racing swimsuit|松绿|swim|短立领，背后拉链，裤腿及膝|a raised collar, rear zip and knee-length legs
d191|swim|平口连身泳装|bandeau maillot|梅紫|swim|上缘内置固定带，侧缝收褶，完整后片|a secured upper band, gathered side seams and full back panel
d192|swim|网袖泳衣|mesh-sleeve swimsuit|雪白|swim|仅袖片用细网眼，衣身双层不透|mesh confined to sleeves above a lined one-piece
d193|swim|腰带泳装|belted maillot|酒红|swim|浅方领，腰部装饰带连一枚浅金方扣|a square neck and small gilt belt buckle
d194|swim|弧线拼接泳衣|contour swimsuit|银灰|swim|深色侧片沿身体曲线向腰间靠拢|dark side panels narrowing toward the waist
d195|swim|背心式泳衣|tank maillot|橄榄绿|swim|圆领宽肩，后背工字，裤口双线压边|a scoop neck and racerback with double-bound legs
d196|swim|小翻领泳装|polo swimsuit|雾蓝|swim|白色翻领与袖口，半开拉链，连身短裤|a white collar, short zip and integrated shorts
d197|swim|后系结泳装|back-tie suit|藕粉|swim|双肩细带固定在背后装饰结两侧，内衬不透|paired shoulder bands meeting a decorative rear tie
d198|swim|交裹泳衣|wrap maillot|焦糖棕|swim|V形交片固定缝合，侧腰有圆结|a stitched V-shaped wrap and a small side knot
d199|swim|护肩冲浪泳装|cap-sleeve surf suit|蜂蜜黄|swim|肩袖连成一片，腰侧两道深色波浪纹|cap sleeves and dark waves along the hip
d200|swim|长腿潜水衣|full wetsuit|墨黑|stretch|高领长袖，前后完整覆盖，及踝裤腿拼亮线|full sleeves and ankle-length legs with bright seam tape
`,
  ],
  [
    'bottom',
    '牛仔与水洗',
    `
b61|straight|原色直筒裤|raw straight jeans|藏蓝|selvedge|未经水洗的裤身，折边后透出赤耳|rigid unwashed legs with exposed selvedge cuffs
b62|carrot|高腰锥形牛仔裤|high taper jeans|水洗蓝|denim|高腰提臀后片有V形育克，脚踝收窄|a V-shaped yoke and closely tapered cuffs
b63|wide|宽口牛仔长裤|wide-cuff jeans|雾蓝|denim|大翻边露出反面浅色横纹|deep cuffs exposing the pale cross grain
b64|flare|开叉牛仔裤|split-front jeans|钴蓝|denim|脚背上方一道中缝衩，门襟明线|front ankle vents with visible fly stitching
b65|slim|拉链紧身牛仔裤|zip skinny jeans|墨黑|denim|膝部立体横褶，踝内细拉链|articulated knee tucks with inside ankle zips
b66|wide|前中线牛仔裤|seamed wide jeans|藏蓝|denim|一条直线明缝从腰面延伸至地面|front center seams running to the floor
b67|straight|拼片牛仔裤|pieced jeans|水洗蓝|denim|浅色弧片插入外侧裤缝，边缘保留毛须|pale side inserts edged in fringe
b68|carrot|扭缝牛仔裤|twist-seam jeans|岩灰|denim|裤缝从胯侧扭转到脚背中央|spiral seams turning toward the instep
b69|flare|鱼尾牛仔裤|godet jeans|钴蓝|denim|小腿两侧缝入三角异色布片|contrast triangular insets below the knees
b70|wide|背带阔腿牛仔裤|suspender jeans|墨黑|denim|两条可拆背带扣在五金腰袢上|detachable straps on metal waist loops
b71|straight|猫须水洗裤|whisker-wash jeans|雾蓝|denim|前胯有短浅折白，裤边自然磨旧|light hip whiskers with softened worn hems
b72|cargo|多袋牛仔长裤|carpenter jeans|藏蓝|denim|大腿外侧斜插工具袋，膝部双层|angled tool pockets and double-layer knees
b73|slim|七分牛仔裤|capri jeans|雪白|denim|窄腿停在小腿中部，侧开小三角|mid-calf length with small triangular side notches
b74|straight|反色拼腰牛仔裤|contrast-waist jeans|水洗蓝|chambray|反折腰头露出条纹织带和铜扣|a turned waistband revealing striped webbing
b75|carrot|纸袋腰牛仔裤|paperbag denim trousers|银灰|denim|抽紧高腰，前腹成细碎纵褶|a cinched high waist with vertical gathers
b76|wide|侧扣休闲牛仔裤|side-snap jeans|象牙白|twill|一排金属按扣自膝外侧向下|a snap row along the lower outside leg
b77|flare|滚边花刺绣牛仔裤|embroidered bell jeans|藏蓝|denim|喇叭裤脚有对称的浅色花枝|mirrored flowers above the flared cuffs
b78|straight|低腰牛仔裤|low-slung jeans|炭灰|denim|腰线坐在胯上，外露偏置纽扣|a low hip band with an offset button
b79|wide|双层腰头阔腿裤|double-waist jeans|钴蓝|denim|两道错位腰头各留独立铜扣|two stepped waistbands with separate studs
`,
  ],
  [
    'bottom',
    '西裤与职业',
    `
b80|straight|高腰压线西裤|pressed high trousers|藏蓝|wool|细长腰袢，裤前烫线止于鞋面|long loops above pressed lines breaking at the shoes
b81|wide|垂褶套装裤|draped suit trousers|浅驼|crepe|腰下双褶向外散，面料顺势下坠|two outward pleats released into full lengths
b82|carrot|法式烟管裤|French cigarette pants|墨黑|gabardine|侧拉链隐入腰缝，裤脚至踝上|a hidden waist zip and tapered ankle cut
b83|flare|开口燕尾西裤|vented tailored flares|酒红|wool|后侧小衩分成两片轻扫鞋跟|split rear hems brushing the heels
b84|straight|人字纹套裤|herringbone slacks|银灰|herringbone|腰头两侧有可调短袢，裤线平直|side adjusters and pressed straight legs
b85|carrot|马术式西裤|tailored jodhpurs|焦糖棕|twill|胯部留量，膝下收紧，内膝椭圆补片|room at the hip above tapered legs and knee patches
b86|wide|双排扣水手裤|sailor trousers|藏蓝|twill|高腰前片排列两列金色钮扣|two vertical button rows framing a sailor bib
b87|straight|天鹅绒迎宾裤|velvet side stripe trousers|墨黑|wool|外侧裤缝嵌一条窄绒带|a narrow velvet ribbon at each side seam
b88|slim|细格通勤裤|micro-check trousers|岩灰|houndstooth|窄腿，前片从腰头压一条长褶|a narrow leg with one long pressed tuck
b89|wide|落地礼服裤|evening palazzo pants|象牙白|satin|前后裤裆处的深褶让裤脚呈裙摆|deep center folds create a skirt-like sweep
b90|carrot|斜折腰通勤裤|folded-waist trousers|松绿|crepe|斜折腰头挂一枚扁金钩|a flat gilt hook securing an angled fold
b91|straight|罗缎镶边西裤|grosgrain trousers|炭灰|gabardine|沿侧缝压罗缎边，后袋有双嵌线|grosgrain sides and double welt back pockets
b92|wide|不对称前片裤|panel-front culottes|栗棕|wool|前腿一侧另覆斜片到膝下|a diagonal apron panel below one knee
b93|flare|高腰喇叭西裤|high-waist kick flares|梅紫|crepe|前中压折，踝上略短的外张裤脚|pressed fronts with a cropped outward kick
b94|straight|无腰头直筒裤|faced-waist trousers|藕粉|wool|腰口干净无外露接缝，侧缝暗扣|a smooth top edge with concealed side snaps
b95|carrot|金扣踝口裤|button ankle trousers|雾蓝|twill|小腿下段贴合，踝边有三粒细扣|a tapered ankle with three small buttons
b96|wide|抽带百褶长裤|drawstring pleat pants|灰|jacquard|浅暗纹纵褶，带尾垂一枚金属坠|textured vertical pleats and metal cord ends
b97|straight|翻折西裤|turn-up suit trousers|银灰|flannel|翻边平整厚实，后腰开小V缺口|substantial cuffs and a small back waist notch
b98|slim|礼仪九分裤|ceremonial ankle pants|朱红|twill|裤口开弧形侧衩，口袋压一道金线|curved ankle slits with gold pocket edging
`,
  ],
  [
    'bottom',
    '户外与运动',
    `
b99|cargo|伞兵裤|parachute pants|岩灰|nylon|大腿宽松鼓起，两道束绳收紧脚口|balloon legs cinched with double cords
b100|cargo|拆卸两穿裤|convertible hiking trousers|橄榄绿|ripstop|膝上有一圈可拆卸拉链，圆弧膝片|zip-off seams above articulated knees
b101|carrot|反光夜跑裤|night running pants|墨黑|poly|小腿后方两道反光折线，拉链口|reflective chevrons and zipped cuffs
b102|straight|排扣运动长裤|tearaway track pants|藏蓝|nylon|白色按扣沿两条侧边带排开|white snaps along full-length side bands
b103|slim|高腰瑜伽裤|yoga leggings|鸢尾紫|stretch|宽V形腰头，裤腿无外侧缝|wide dipped waistband and seamless outer legs
b104|flare|微喇瑜伽裤|yoga flares|炭灰|jersey|膝上贴合，裤管下方微微展开|a close fit above the knee releasing into a flare
b105|carrot|芭蕾热身裤|dance warm-up pants|银灰|nylon|高腰可翻折，踝口细松紧|a deep roll-down waist and elastic cuffs
b106|straight|棒球训练裤|baseball pants|象牙白|poly|腰袢加宽，双层膝盖，裤缝嵌深线|broad loops, reinforced knees and dark piping
b107|cargo|滑雪背带裤|ski bib pants|钴蓝|wind|腰侧厚拉链，裤脚雪套盖住靴口|side zips with snow gaiters covering boot tops
b108|wide|滑板宽裤|skate trousers|焦糖棕|canvas|宽腿盖过鞋带，侧边挂短织带|wide legs over the laces with a short webbing tab
b109|slim|攀岩长裤|climbing leggings|松绿|stretch|加耐磨弧形膝贴，腰侧有小拉链袋|abrasion-resistant knee shields and a waist pocket
b110|carrot|跑酷束腿裤|parkour pants|浅驼|cordura|低裆多褶，窄长松紧裤脚|a dropped crotch and tall elastic ankle bands
b111|wide|球场热身裤|court warm-up trousers|雪白|poly|阔腿裤摆有隐藏按扣和小透气眼|concealed snaps and eyelets near wide hems
b112|slim|膝侧网格裤|mesh-inset leggings|酒红|stretch|小腿外侧局部拼网眼，主体不透|mesh lower-leg insets on an opaque base
b113|carrot|运动裤裙叠层裤|layered training pants|梅紫|jersey|腰侧半片短围摆连着长裤，踝部收口|a short side wrap attached to cuffed trousers
b114|straight|撞色尼龙长裤|color-block nylon pants|湖绿|nylon|侧边深色斜片从大腿延伸到膝下|slanted dark panels from thigh to calf
b115|cargo|双膝工装裤|double-knee utility pants|栗棕|canvas|方形护膝片由六枚铆钉固定|square knee pads held by six rivets
b116|slim|滑冰训练裤|skating tights|墨黑|stretch|裤脚向外翻覆靴面，内侧小钩固定|boot-cover hems secured with small hooks
b117|straight|高尔夫长裤|golf trousers|浅紫|twill|浅弧后袋和窄嵌线，裤腿利落|curved rear pockets and a clean narrow leg
`,
  ],
  [
    'bottom',
    '皮革与休闲',
    `
b118|straight|皮革直筒裤|straight leather pants|栗棕|leather|膝上有一条横向拼皮线，裤腰双袢|a horizontal thigh seam and twin loops
b119|wide|软皮阔腿裤|soft leather palazzos|墨黑|nappa|高位反向褶将垂坠皮面向外分开|high inverted folds releasing into soft legs
b120|flare|复古麂皮裤|suede flares|焦糖棕|suede|膝下外侧嵌同色流苏条|matching fringe along the calf seams
b121|carrot|腰绳皮裤|drawstring leather joggers|酒红|nappa|松紧腰穿皮绳，裤腿窄束|leather waist cords and gathered ankles
b122|slim|机车拼皮裤|motocross trousers|炭灰|leather|膝盖带横绗缝，两侧交错拉链|quilted knees with offset side zippers
b123|wide|天鹅绒阔腿裤|velour palazzos|松绿|velvet|高腰窄边与垂地宽腿形成反差|a narrow high band over floor-skimming wide legs
b124|flare|高腰灯芯绒长裤|corduroy kick pants|梅紫|cord|前方两个弧面贴袋，裤脚略外张|arched patch pockets above a subtle kick
b125|straight|条纹睡裤|pinstripe pajama pants|雾蓝|cotton|松紧腰，裤口白色宽边细滚条|elastic waist with piped white cuffs
b126|wide|居家缎面长裤|satin lounge pants|藕粉|satin|松软低腰带，脚口开衩包细边|a soft low band and piped split hems
b127|carrot|哈伦裤|harem pants|鸢尾紫|georgette|低垂褶量集中在胯下，裤腿有衬，脚口束紧|dropped folds above lined gathered legs
b128|wide|民族印花宽裤|printed lounge pants|湖绿|batik|边缘白色花纹带随脚步摆动|white border motifs swinging with each step
b129|carrot|灯笼裤|lantern pants|朱红|silk|膝下体积饱满，窄踝带收褶|full lower legs gathered into slim ankle bands
b130|straight|针织开口裤|rib-knit split pants|象牙白|rib|纵向针路延至外侧短衩|ribs continuing into low outside slits
b131|wide|绕带沙滩裤|wrap beach trousers|雪白|voile|双片包裹，侧带系结，内层棉裤不透|overlapping tied panels over opaque cotton shorts
b132|carrot|细带萝卜裤|tie-cuff pants|鼠尾草绿|linen|同布细带在踝上系成短结|fabric ties knotted above each ankle
b133|slim|格纹七分裤|gingham capris|墨黑|madras|黑白小格沿小腿外侧开一道短衩|gingham with small calf vents
b134|wide|菱格针织裤|argyle knit trousers|焦糖棕|intarsia|菱格从腰下渐宽，下摆反色收边|growing diamonds with contrasting hems
b135|straight|竹节抽褶长裤|slub trousers|蜂蜜黄|ramie|腰间细抽褶散向平整的裤管|small waist gathers opening into smooth legs
b136|cargo|解构绑带裤|strap utility pants|墨黑|nylon|两条扁带从腰袢垂至腿侧搭扣|flat webbing straps dropping from hip loops to side clasps
`,
  ],
  [
    'bottom',
    '短裤与热裤',
    `
b137|shorts|毛边牛仔热裤|raw denim hot shorts|水洗蓝|denim|高腰短裤口有细碎毛边，裤身完整覆盖|frayed high-rise shorts with full seat coverage
b138|shorts|高腰水手短裤|sailor shorts|藏蓝|cotton|前腰两排金属扣，裤脚宽翻边|brass button rows with broad cuff turns
b139|shorts|白线皮短裤|contrast-seam shorts|墨黑|leather|亮色双线环绕弧袋，短裤腰头带细袢|bright stitching around curved pockets
b140|shorts|镂边居家短裤|eyelet lounge shorts|雪白|eyelet|打孔花边只在裤脚，主体配完整内衬|an eyelet hem beneath fully lined panels
b141|shorts|绸面花苞短裤|bubble shorts|藕粉|satin|裤口内翻收褶，侧面轮廓饱满|turned-under gathered hems with a rounded profile
b142|shorts|拳击短裤|boxer trunks|朱红|charmeuse|宽弹力腰带和两侧白色光面条|a broad band and bright satin side stripes
b143|shorts|排球短裤|volleyball shorts|松绿|stretch|宽腰带平整，裤口压一圈双线|flat compression waist with twin-bound edges
b144|bike|拼带五分裤|panel bike shorts|炭灰|poly|外侧宽拼条与腿口撞色小环相连|broad side bands meeting narrow cuff rings
b145|shorts|中式系带短裤|wrap-tie shorts|酒红|jacquard|斜搭腰片留一枚双鱼盘扣|a diagonal waist flap and fish-shaped knot
b146|bermuda|剪裁西装五分裤|tailored knee shorts|岩灰|wool|深褶向后压，裤口露一圈细滚边|rear-facing pleats and narrow edge piping
b147|shorts|棉布家居短裤|cotton lounge shorts|浅紫|gauze|圆弧裤脚，腰绳头各有一枚木珠|arched hems and wooden cord beads
b148|shorts|贴袋背带短裤|brace shorts|浅驼|canvas|可拆宽背带，前片有两个深矩形袋|detachable braces above deep square pockets
b149|shorts|斜侧扣牛仔短裤|crossover jean shorts|银灰|denim|斜扣门襟，轻微水洗衣缝|an overlapping fly with worn seam edges
b150|shorts|褶边轻纱短裤|chiffon overlay shorts|雾蓝|chiffon|轻纱裤口两道褶边，内穿同色完整短裤|two sheer frills over opaque fitted shorts
b151|shorts|露袢皮热裤|belt-loop hot shorts|栗棕|nappa|宽铜环腰带，平直短摆，后片稳固完整|a brass-ring belt above fully covering shorts
b152|shorts|运动侧绳短裤|side-tie training shorts|珊瑚橘|poly|裤口两侧用细绳调节弧度|hem ties gathering into small side arcs
b153|bermuda|格纹宽筒短裤|check culotte shorts|橄榄绿|plaid|宽阔裤筒至膝，腰间反褶错开格纹|knee-length legs with checks shifted at inverted pleats
b154|shorts|卷边亚麻短裤|rolled linen shorts|象牙白|linen|窄翻口用小扣固定，腰有细麻绳|narrow buttoned turnups and a linen cord
b155|shorts|亮片派对短裤|sequin shorts|香槟金|sequin|镶片沿裤缝方向密排，腰边留素面|sequins aligned with seams below a plain waistband
`,
  ],
  [
    'bottom',
    '迷你与裙裤',
    `
b156|mini|蝴蝶结短裙|bow-front mini|藕粉|duchesse|宽缎带结在前腰，短伞摆向两侧撑开|a broad front bow over a short flared hem
b157|mini|翻盖袋皮裙|flap-pocket mini|酒红|leather|两个对称袋盖压金属铆钉|paired flaps secured with small rivets
b158|mini|不对称牛仔短裙|slant denim mini|水洗蓝|denim|裙摆一侧短一侧长，双腰扣偏置|a diagonal raw hem and offset waist studs
b159|mini|高腰A字短裙|high A-line mini|浅驼|twill|两条斜向省道压出梯形线条|angled darts shaping the trapeze
b160|mini|圆弧侧衩短裙|curved slit mini|墨黑|stretch|贴身直摆，外侧有一处短圆弧切口|a small curved side notch breaking a straight mini hem
b161|mini|绗缝短裙|quilted mini skirt|橄榄绿|puffer|薄夹层绗成菱形，侧边按扣闭合|a thin diamond quilt with side fastenings
b162|mini|花边衬底短裙|lace-layer mini|雪白|lace|实色短裙外叠一圈花边，内裙遮盖稳定|a lace scallop over a short opaque foundation
b163|mini|花瓣叠摆短裙|overlapping petal mini|珊瑚橘|satin|两片弧形裙瓣在前中错开|two arched front panels with a staggered overlap
b164|mini|后拉链包身裙|zip-back bodycon skirt|梅紫|scuba|后中粗拉链带圆形拉头，腰头宽平|a ring pull centered above a fitted hem
b165|mini|羽边派对裙|feather-edge mini|象牙白|crepe|裙摆一圈短羽轻微向外散开|a fringe of soft plumes along the hem
b166|mini|链条腰短裙|chain-waist mini skirt|银灰|metallic|双层细链从腰侧扣眼斜垂|draped chains suspended from side eyelets
b167|mini|灯笼迷你裙|pouf mini skirt|浅紫|taffeta|短摆底边内卷，鼓起一圈圆弧|a tucked hem forming a compact puff
b168|mini|斜拉链机车裙|asymmetric zip skirt|墨黑|patent|亮面皮片被斜金属链分割|a polished zip crossing the short skirt on a slant
b169|skort|风琴褶裙裤|accordion skort|雾蓝|poly|前后均有外层细褶，里面是平整短裤|accordion overlay around smooth fitted shorts
b170|skort|系腰围裹裙裤|tie-wrap skort|焦糖棕|linen|带结固定矩形前片，裤腿后方清晰|tied square front panel exposing the shorts at the back
b171|skort|拉链口袋裙裤|golf skort|鼠尾草绿|stretch|弧形裙片下有暗袋短裤，腰侧拉链|a curved overskirt above pocketed shorts
b172|skort|舞蹈半裙裤|ballet skort|藕粉|georgette|半透明短罩裙在一侧系结，不透底裤固定缝合|a side-tied veil attached to opaque dance shorts
b173|skort|皮饰双扣裙裤|tabbed skort|藏蓝|wool|前覆片用两条皮袢固定在胯侧|two leather tabs securing an overlapping flap
b174|skort|解构运动裙裤|layered court skort|墨黑|nylon|后侧成扇形短褶，前侧斜片，内衬运动短裤|fan pleats behind a diagonal panel over shorts
`,
  ],
  [
    'bottom',
    '百褶与学院',
    `
b175|pleatmini|格子刀褶短裙|knife pleat tartan|酒红|plaid|同向窄褶在腰下固定五厘米后散开|slender pleats stitched down below the waistband
b176|pleatmini|宽箱褶短裙|box-pleat mini|藏蓝|twill|四道方褶转折清晰，腰头有双袢|four broad square folds below paired belt loops
b177|pleatmini|皮扣围裹褶裙|buckled kilt mini|松绿|plaid|平整前片覆盖侧褶，胯边有银扣皮带|a plain apron above side pleats with leather tabs
b178|pleatmini|罗纹针织褶裙|knitted pleat mini|象牙白|rib|编织粗细变化撑出自然褶槽|knit density changes opening into soft ribs
b179|pleatmini|镶边网球短裙|tipped tennis skirt|雪白|pique|裙边两道平行色带，前片中线平整|two thin stripes below a smooth center panel
b180|pleatmini|侧链低腰褶裙|chain kilt|墨黑|wool|宽腰轭坐在胯上，短链跨过右侧深褶|a low yoke with a short chain across right pleats
b181|pleatmini|撞色三角褶裙|godet mini skirt|朱红|cotton|每道褶内有浅色三角拼片|pale godets peeking between box folds
b182|pleatmini|绒面压褶裙|velour pleat mini|鸢尾紫|velvet|斜光落在细密折边，侧面一粒包扣|fine pressed folds ending at one side button
b183|pleatmini|灯芯双褶短裙|cord twin-pleat skirt|焦糖棕|cord|前中两道暗褶，袢带穿过扁铜扣|hidden center pleats and a slim brass closure
b184|pleat|排扣百褶裙|buttoned pleat midi|浅驼|wool|前中一列哑扣，左右侧褶垂到小腿|matte buttons between calf-length pleats
b185|pleat|纱层细褶裙|voile pleated midi|浅紫|voile|卷边细褶叠在同色过膝衬裙上|a rolled sheer hem over a matching calf lining
b186|pleat|双色折扇裙|two-tone fan skirt|湖绿|silk|内折面与外折面深浅交替，裙摆到踝|alternating light and dark facets down to the ankles
b187|pleat|金属褶片裙|foil-pleated midi|银灰|metallic|竖向褶峰亮白，腰口包素色软布|reflective pleat ridges and a plain woven waistband
b188|pleat|斜向百褶裙|diagonal pleated skirt|雾蓝|chiffon|褶槽从侧腰斜落到对侧膝下，配内衬|lined folds crossing diagonally toward the opposite knee
b189|pleat|起伏褶腰裙|sunburst midi|蜂蜜黄|satin|细窄腰褶向下展开成宽扇面|tiny waist pleats widening into sunburst folds
b190|pleat|风琴褶拼裙|half pleated skirt|炭灰|crepe|一半平整直身，一半细褶垂落|a smooth panel paired with accordion pleats
b191|pleat|外翻腰褶裙|turned-yoke midi|栗棕|twill|翻腰头露小条纹内层，裙脚压深边|a turned striped yoke and a deep pressed hem
b192|pleat|织带格褶裙|web-belt plaid skirt|橄榄绿|plaid|一条织带从侧腰穿过方扣，长褶略散|a square webbing fastener above long open pleats
b193|pleat|黑白拼褶裙|monochrome insert skirt|墨黑|twill|前后主片为黑色，两侧白褶至膝|white side folds between dark knee panels
`,
  ],
  [
    'bottom',
    '铅笔与中长裙',
    `
b194|pencil|高腰排扣铅笔裙|sailor pencil skirt|藏蓝|wool|前腰两列哑金扣，后中开低衩|twin gilt button rows and a low rear vent
b195|pencil|裹片开衩半裙|overlap slit skirt|酒红|crepe|腰侧弧形叠片沿大腿落到膝间|a curved overlap sweeping down to one knee
b196|pencil|条纹直身裙|vertical stripe skirt|炭灰|twill|细竖纹在侧腰省道汇拢|hairline stripes converging at the hip darts
b197|pencil|皮革铅笔裙|leather pencil skirt|栗棕|leather|三片皮料纵向拼接，膝下后摆有拉链|three lengthwise leather panels with a zip vent
b198|pencil|高腰及膝蕾裙|lace pencil skirt|墨黑|guipure|花网罩在不透色裙体外，边缘呈扇形|a scalloped lace shell on an opaque knee base
b199|pencil|侧抽绳修身裙|side-ruched midi|梅紫|stretch|一侧微细抽绳改变裙摆高低|one fine drawcord lifting a fitted side
b200|pencil|斜纹通勤裙|checked sheath skirt|银灰|houndstooth|腰头拼出斜格，后腰两枚窄袢|bias checks at the waist with two narrow back loops
b201|pencil|针织开衩直裙|rib column skirt|杏橙|rib|竖棱随胯部舒展，下摆正中短衩|ribs spreading over the hip above a center slit
b202|pencil|腰封半裙|obi pencil skirt|松绿|satin|宽腰封打结后，带尾沿一侧落下|one long tail from a knotted waist panel
b203|pencil|烫线西装半裙|tailored vent skirt|岩灰|gabardine|前中细压线通向倒褶式开衩|a pressed front seam releasing into an inverted vent
b204|midi|口袋开襟半裙|patch-pocket midi|焦糖棕|suede|前中拉链靠两边圆形口袋衬托|a central zipper between rounded patch pockets
b205|midi|斜角裙门半裙|angled apron midi|象牙白|linen|前片折角盖过内层，小腿处收成尖角|a folded apron panel tapering at the calf
b206|midi|腰际帷幔裙|swag midi|香槟金|charmeuse|胯侧汇集三道宽幅弧褶|three draped arcs gathering at one hip
b207|midi|后开褶牛仔裙|kick-pleat denim skirt|雾蓝|denim|前面平直，后中拼深色倒褶|a plain front and a dark inverted back fold
b208|midi|旅行棉麻裙|travel button skirt|橄榄绿|flaxblend|横向腰带带圆扣，两边有深插袋|a round-buckle belt above deep side pockets
b209|midi|花边缎面半裙|lace-inset midi skirt|藕粉|satin|裙脚嵌窄条蕾丝，拼接处锁线|a narrow lace inset stitched near the hem
b210|midi|渔网罩层裙|net overlay skirt|湖绿|net|大菱格网纱落到小腿，下有及膝底裙|a calf-length open net over a solid knee slip
b211|midi|横向绗线裙|channel quilt midi|栗棕|puffer|水平细绗线止于两侧开口|fine horizontal padding channels ending in side vents
b212|midi|复古牛角扣裙|toggle midi skirt|朱红|felt|侧开襟以三个绳结牛角扣固定|a side fastening with three horn toggles
`,
  ],
  [
    'bottom',
    '伞裙与层叠',
    `
b213|circle|五十年代伞裙|rockabilly circle skirt|朱红|cotton|高腰带扣，薄衬裙撑出圆弧膝摆|a high belted waist above a petticoat-supported sweep
b214|circle|灯芯A摆裙|corduroy A-line|栗棕|cord|八片斜裁交替改变绒纹方向|eight bias gores alternating the rib direction
b215|circle|绣花蓬摆裙|floral bell skirt|蜂蜜黄|jacquard|整圈大花围住弧形裙底|large flower heads circling a curved hem
b216|circle|芭蕾蓬纱裙|ballet tutu skirt|象牙白|tulle|多层硬纱横向撑开，内配实衬舞裙|stiff tulle layers above an opaque dance skirt
b217|circle|鱼鳞亮片伞裙|paillette circle skirt|银灰|sequin|圆亮片由内向外层叠，膝摆卷细边|overlapping discs with a rolled knee edge
b218|circle|缎面箱褶伞裙|box pleated circle|钴蓝|duchesse|腰头四组深褶，裙片挺阔|four deep waist pleats supporting a wide arc
b219|circle|复古花苞中裙|tulip skirt|浅紫|taffeta|上部褶量饱满，裙脚在膝上内收|hip pleats tucked inward above the knees
b220|circle|偏襟圆摆裙|asymmetric circle skirt|墨黑|crepe|裙脚一边及膝一边至小腿|one side at the knee and one at mid-calf
b221|circle|田园印花伞裙|folk-print skirt|松绿|batik|扇形拼片沿摆缘接出连续印纹|fan-shaped panels with continuous printed edges
b222|circle|薄纱双层裙|organza shell skirt|雾蓝|organza|透纱外层有细窄包边，实衬略短|a narrow translucent border around an opaque slip
b223|tier|三阶蛋糕裙|three-step skirt|藕粉|georgette|三道抽褶接缝逐级放量，内附衬里|three expanding tiers with a plain lining
b224|tier|高低层叠裙|cascading tier skirt|酒红|satin|不对称斜褶从前膝垂到后脚踝|slanted ruffles cascading to the back ankle
b225|tier|棉绣拼接裙|embroidered peasant skirt|雪白|eyelet|每一级接缝都嵌刺绣花带，里布不透|embroidered insertion at each seam over a full slip
b226|tier|波西米亚长裙|bohemian patchwork skirt|焦糖棕|gauze|三组异色横拼布与小穗裙边|three mismatched bands and tassel edging
b227|tier|荷叶包身裙|flounced pencil skirt|梅紫|jersey|裙身贴合，膝下仅一层外扩荷叶|a fitted hip opening into a single knee flounce
b228|tier|垂穗纱裙|fringe tier skirt|香槟金|bead|短珠穗叠落在平整衬裙外|overlapping bead fringe over a smooth lined base
b229|tier|褶纱短摆裙|tulle ruffle mini|浅紫|tulle|四层细纱短摆蓬起，实衬完整|four short tulle ruffles over an opaque lining
b230|tier|布条流苏裙|tape fringe skirt|炭灰|suede|等宽条片从过膝内裙下垂|narrow strips falling from a knee foundation
b231|tier|叶片纱摆裙|petal tier skirt|鼠尾草绿|chiffon|层层叶瓣边顺时针错开，里衬平整|leaf-shaped tiers staggered over a flat slip
`,
  ],
  [
    'bottom',
    '长裙与礼服',
    `
b232|long|直筒绒面长裙|velvet column skirt|酒红|velvet|纵向长缝在后腰集成细褶，扫踝下摆|rear waist tucks releasing to ankle length
b233|long|缎面斜裁长裙|bias satin maxi|香槟金|charmeuse|一侧接缝绕至后摆，裙脚微波动|a curving seam and a floating floor hem
b234|long|长款鱼尾半裙|mermaid maxi skirt|墨黑|duchesse|膝部以下拼入大弧片，后摆拖地|large circular insets sweeping into a short train
b235|long|缕空纱罩半裙|lace overdress skirt|象牙白|chantilly|轻薄花边沿及踝外罩纵排，底裙过膝|vertical lace panels around an opaque midi slip
b236|long|金线马面裙|gold brocade mamian skirt|藏蓝|brocade|平直裙门绣出折枝，侧褶对称|embroidered central apron with balanced side pleats
b237|long|百迭长裙|fine-fold traditional skirt|湖绿|silk|腰间细褶呈扇形展开，边缘有双滚条|fine waist pleating with twin edge bands
b238|long|绕腰裹裙|sarong skirt|珊瑚橘|batik|腰侧结带压住重叠印染长片|a side knot securing patterned wrap panels
b239|long|行走开衩长裙|side-slit maxi skirt|松绿|crepe|侧衩止于膝上，后摆自然垂至脚面|a knee vent and full draped rear hem
b240|long|抽绳工装长裙|utility drawstring maxi|橄榄绿|ripstop|两道绳贯穿侧袋下缘，局部堆出褶皱|side cords gathering the skirt below cargo pockets
b241|long|修身牛仔长裙|tapered denim maxi|水洗蓝|denim|中心车线直落到膝部，再打开长衩|central stitching opening into a long walking vent
b242|long|斜层拼纱乐裙|layered concert skirt|鸢尾紫|chiffon|斜线轻纱外层压尖角，实衬及踝|an angled veil over a solid ankle skirt
b243|long|大摆宫廷裙|court train skirt|朱红|taffeta|硬衬撑起钟形长摆，后拖尾压金线|a bell silhouette with gilt-edged train
b244|long|裙腰褶片礼裙|peplum gala skirt|银灰|satin|腹前垂两层短褶，主裙为直身长摆|two short waist flounces above a long column
b245|long|流苏刺绣围裙|fringe wrap maxi|梅紫|jacquard|叠片下沿密绣几何边，外侧垂穗|embroidered geometric bands with fringe on one side
b246|long|包裹式沙滩长裙|resort wrap maxi|雪白|linen|高腰双带绕系，侧片大范围重叠|double waist ties above generously overlapped panels
b247|long|丝绸灯笼裙|lantern maxi skirt|钴蓝|silk|多片竖缝撑出灯笼轮廓，脚踝收窄|full-length panels tapering at ankle level
b248|long|闪点绒裙|starlight velvet maxi|炭灰|velvet|腰上散点稀疏，越近裙脚越密集|sparkles concentrating near the lower edge
b249|long|丝带绕身裙|ribbon wrap column|藕粉|satin|腰间垂落两条丝带与脚踝平齐|a pair of waist ribbons ending at the ankle
b250|long|风琴褶曳地裙|floor accordion skirt|雾蓝|georgette|窄褶在腰头压紧，放至地面散开，内层不透|fine gathers opening into a lined floor sweep
`,
  ],
  [
    'top',
    '细带与设计感',
    `
t81|strap|链条吊带衫|chain-strap camisole|墨黑|velvet|金属细链穿过两枚小环，浅V领有衬|fine chains through two rings framing a lined V
t82|strap|排扣短吊带|button-through cami|象牙白|cotton|肩带平直，前中五枚小贝壳扣|straight straps above five shell buttons
t83|strap|木耳边细带衫|lettuce-edge camisole|浅紫|rib|锁边起伏绕过浅弧领和腰上短摆|waved edging around the neckline and cropped hem
t84|strap|水滴领细带衫|keyhole camisole|松绿|crepe|小水滴扣眼悬在肩带之间|a teardrop opening between the straps
t85|strap|珍珠吊带衫|pearl strap top|藕粉|satin|细小珠串嵌入肩带外侧，短摆有衬|tiny pearl rows along the straps of a lined crop top
t86|strap|三带平领衫|triple-strap cami|钴蓝|stretch|每侧三条细带平行上行，横领整齐|three parallel straps on each side of a straight neck
t87|strap|扭结前襟吊带|twist camisole|珊瑚橘|modal|细带上衣在腰前绕成一处紧结|a single twist gathering the front waist
t88|strap|活褶吊带衫|swing camisole|雾蓝|silk|领下深倒褶放开形成宽摆|one deep inverted pleat expanding into a loose hem
t89|strap|肩花细带衫|rosette camisole|朱红|charmeuse|一侧肩带别大朵立体绢花|a large silk rosette pinned to one strap
t90|strap|缎条拼纱衫|organza band camisole|银灰|organza|实衬主体前横排三道缎带，薄纱露边|three satin bands above the edge of a lined veil
t91|strap|百褶细肩带衫|accordion cami|香槟金|metallic|肩带下的竖褶在腰间散成扇形|vertical pleats opening into a waist fan
t92|strap|不对称垂袖吊带|draped-sleeve camisole|鸢尾紫|chiffon|一边附半透明垂袖，双层前身稳固|one floating sleeve over a doubled front panel
t93|strap|方形兜领衫|square-cowl top|浅驼|satin|领口横褶由方形肩带扣固定|flat collar folds held by square strap buckles
t94|strap|布褶高腰衫|plissé tank top|梅紫|georgette|上缘细带，双层前片压手风琴褶|knife pleats across a double-layer front
t95|strap|罗马披挂衫|draped Grecian camisole|雪白|silk|金属肩扣下散开斜向衣褶|diagonal draping below small metal clasps
t96|strap|灯笼底吊带|bubble-hem camisole|蜂蜜黄|taffeta|肩带极细，短下摆反折收成气球状|fine straps over a rounded tucked-under hem
t97|strap|编织带吊带|braided strap cami|焦糖棕|linen|扁辫肩带衔接梯形领口|flat braids connecting a trapezoid neckline
t98|strap|蕾丝背结衫|lace back camisole|象牙白|lace|背部缎带穿蕾丝孔交叉，前片衬实|back lacing above an opaque lined front
t99|strap|珠帘细带衫|beaded fringe cami|墨黑|bead|短摆垂一列长短参差的细珠穗|alternating bead lengths along a cropped hem
t100|strap|泳池吊带上衣|resort cami top|湖绿|swim|双层稳定内衬，左右各一条白色包边|two white side borders and secure double lining
`,
  ],
  [
    'top',
    '无袖与背心',
    `
t101|tank|宽肩短背心|broad-shoulder crop|雪白|scuba|方正肩头外扩，短直摆位于腰上|projecting shoulders above a straight cropped edge
t102|tank|高圆领背心|high-neck tank|墨黑|cotton|贴颈小圆领，袖窿边有双线|small close neck and twin-stitched armholes
t103|tank|短立领背心|standing collar shell|酒红|silk|领座前方开一指细缝，后领藏扣|a narrow collar split with concealed back closure
t104|tank|挖肩背心|cutaway shoulder tank|湖绿|stretch|向内延伸的袖窿贴着肩胛两侧|inset armholes curving toward the shoulder blades
t105|tank|罩纱无袖衫|veiled sleeveless top|藕粉|tulle|内搭完整背心，外叠短款薄纱层|a cropped tulle shell over an opaque tank
t106|tank|网孔运动背心|mesh jersey tank|钴蓝|mesh|双层网眼配实色底衫，宽条领边|double mesh, solid inner tank and broad binding
t107|tank|宽下摆背心|trapeze vest|雾蓝|linen|前后中缝小褶向外撑成梯形|center pleats opening into a trapezoid
t108|tank|圈领背心|loop-neck tank|银灰|jersey|宽圆领边向外卷成细绳状|a rolled cord-like neckline
t109|tank|波浪领背心|scalloped tank|浅紫|eyelet|圆形花边沿领与袖窿，主体有衬|a lined body edged with scalloped eyelets
t110|tank|偏肩带内搭|offset strap tank|鸢尾紫|rib|一侧宽带接圆领，另一侧分岔双带|one broad strap opposite a split ribbon
t111|tank|针褶束摆背心|pintucked sleeveless shell|象牙白|poplin|数道纵褶止于腰线，摆边向外翻|vertical pintucks released into a turned peplum
t112|tank|暗扣V领背心|snap-front tank|松绿|cotton|V领下暗扣排直，衣摆两侧斜切|hidden snaps and bias-cut corners below the V
t113|tank|透纱拼肩背心|sheer yoke shell|炭灰|georgette|只在肩线处有轻纱，主片不透|gauze confined to the shoulder yoke
t114|tank|圆弧露背上衣|scooped back top|朱红|jersey|前领贴颈，背部落成宽U形|a close front collar over a scooped U-back
t115|tank|撞色嵌边背心|piped jersey shell|岩灰|stretch|撞色窄条沿腋下转向前侧|thin piping sweeping toward the front at each side
t116|tank|双层工字背心|layered racerback|墨黑|poly|内外两层工字带错位叠合|offset inner and outer racerback straps
t117|tank|侧褶方口上衣|shirred square shell|杏橙|crepe|侧腰抽出三道横向褶线|three gathers emerging from one side seam
t118|tank|无袖帽衫|sleeveless hood top|橄榄绿|terry|小连帽下接交叉抽绳口袋|a compact hood with a laced pocket
t119|tank|立体绳纹背心|rope-rib tank|栗棕|cable|两道粗编绳纹形成竖向轮廓|two broad vertical braids framing the torso
t120|tank|反光跑步背心|reflective running shell|蜂蜜黄|poly|前后交错细反光条，摆边圆角|angled reflective strips and rounded hems
`,
  ],
  [
    'top',
    '抹胸与单肩',
    `
t121|bandeau|缎面抹胸衫|satin bandeau bodice|墨黑|duchesse|有支撑的直领口向外折出宽边|a rigid folded band above a structured lining
t122|bandeau|花边平口衫|scalloped bustier|象牙白|lace|平口花齿直排，侧面暗扣固定里片|scalloped lace over an anchored side closure
t123|bandeau|交叠心领上衣|overlap sweetheart bodice|酒红|velvet|心领内衬两侧交叠，后背隐形扣|crossed lined panels and a concealed back closure
t124|bandeau|宽腰封短上衣|corselet top|银灰|brocade|上缘弧形，前片骨线向下收成尖腰|boned curves tapering into a pointed waist
t125|bandeau|双层波浪抹胸|ruffle bandeau|珊瑚橘|organza|双层荷叶沿平口外翻，内片稳固不透|a double flounce over a lined straight foundation
t126|bandeau|绗缝抹胸上衣|quilted corset top|藕粉|satin|小菱形绗线衬出挺实短上衣|diamond quilting on a supported short bodice
t127|bandeau|抽褶平口上衣|smocked tube top|雪白|cotton|上下缘双层松紧，腰头露细褶|double elastic bands above tight waist shirring
t128|bandeau|折扇上衣|fan-pleat bustier|梅紫|taffeta|竖起的扇褶从一侧横跨领边，配内撑|an asymmetric pleated fan over an anchored top
t129|bandeau|缀珠抹胸衫|pearl bandeau|雾蓝|bead|胸衣式内衬，珍珠沿上缘渐次缩小|structured lining with graduated pearl edging
t130|bandeau|解构西装短上衣|lapel bustier|炭灰|wool|西装驳头斜向交叉固定，无肩带内撑|crossed lapels over a reinforced strapless base
t131|one|斜肩蝴蝶结上衣|bow shoulder blouse|藕粉|satin|单肩由宽缎带折成侧结|a wide ribbon bow on the raised shoulder
t132|one|单肩伞摆上衣|one-shoulder peplum|朱红|twill|斜向直领下收腰，短摆有立体折片|diagonal neckline above a folded peplum
t133|one|斜肩镶钻上衣|crystal shoulder top|墨黑|velvet|一列水晶沿单肩斜边排列|tiny crystals following a diagonal shoulder line
t134|one|斜肩垂巾上衣|scarf shoulder blouse|松绿|silk|一侧肩头接长飘片，垂至背后腰间|a floating tab extending from shoulder to rear waist
t135|one|单肩褶袖上衣|pleated sleeve top|鸢尾紫|chiffon|一侧压褶长袖，另一肩裸露，主体有衬|a single pleated sleeve attached to lined panels
t136|one|宽带斜裁短衫|bias one-strap blouse|钴蓝|crepe|宽带斜接前片，两道平行侧褶|a crossed broad strap ending in parallel gathers
t137|one|斜肩编花衫|openwork one-shoulder knit|象牙白|crochet|肩带由四片花饰相接，透孔后有衬|four connected floral motifs over an opaque base
t138|one|单肩鳞片上衣|paillette shoulder top|香槟金|sequin|亮片方向沿斜肩向腰边倾斜|sequins falling diagonally toward the waist
t139|one|斜肩罗纹短衫|asymmetric rib top|栗棕|rib|一侧袖长过肘，另一肩有窄包边|one elbow-length sleeve opposite slim binding
t140|one|单肩侧结背心|one shoulder knot tank|湖绿|stretch|宽带从肩上延长至侧腰结|a single strap flowing into a side knot
`,
  ],
  [
    'top',
    '颈带与横领',
    `
t141|halter|方领绕颈上衣|square halter top|墨黑|crepe|两根颈带从方领外角向后系结|ties extending from the corners of a square neck
t142|halter|珠链绕颈衫|chain halter top|银灰|metallic|颈链穿过细褶高领，背后扣合|a chain through a gathered throat channel
t143|halter|垂领挂脖衫|draped halter|香槟金|satin|颈下堆叠三层柔缓的横褶|three curved folds below the nape ties
t144|halter|水滴挂脖衫|teardrop halter top|朱红|jersey|细领带下开小水滴形扣眼|a small teardrop below a slender neck band
t145|halter|高领露肩衫|mock-neck halter|松绿|knit|针织立领，露肩袖窿弯至腋下|ribbed mock neck and deeply arched shoulders
t146|halter|背带扣挂脖衫|buckle halter|浅驼|denim|颈后牛仔扁带用金属扣调节|an adjustable buckle on the denim neck strap
t147|halter|蝴蝶背系衫|back-tie halter|浅紫|silk|颈后结扣与背后平结上下呼应|double ties at the nape and mid-back
t148|halter|短款钩花挂脖|crochet halter cami|象牙白|crochet|镂花三角图案贴在实色里片上|triangular openwork on a solid lined panel
t149|halter|V领系颈上衣|plunge halter top|酒红|duchesse|深V交片内有固定实衬，宽带在颈后扣合|a lined deep crossover secured at the nape
t150|halter|碎花领结衫|floral halter blouse|雾蓝|georgette|浅色花簇聚在颈侧，衣身有衬|pale blossoms at the neck over a lined body
t151|off|一字领泡袖上衣|Bardot puff top|雪白|poplin|松紧领口接两段蓬袖，肩线有小褶|an elastic shoulder line gathered into puff sleeves
t152|off|折领露肩针织衫|folded Bardot knit|炭灰|rib|领边宽折，袖口略向外翻|a broad collar fold and turned cuffs
t153|off|系带一字肩衫|lace-up Bardot blouse|珊瑚橘|cotton|胸前小孔交叉穿绳，露肩短袖|a short laced placket between dropped sleeves
t154|off|露肩喇叭袖衫|bell Bardot blouse|梅紫|silk|袖口从手肘开始外散，宽领贴平|sleeves widening from the elbows below a flat band
t155|off|波点横领短衫|dot Bardot crop|墨黑|swiss|波点纱小袖搭实衬短前片|dotted gauze sleeves on a lined crop bodice
t156|off|双层横领衫|double-flounce Bardot|藕粉|organza|两层肩褶高低错开，内有实底|staggered shoulder ruffles above an opaque base
t157|off|绒面露肩衫|velour off-shoulder top|藏蓝|velvet|肩部斜折片在一侧由珠扣固定|a pearl fastening at the end of a shoulder fold
t158|off|露肩衬衫短装|open-shoulder shirt|雾蓝|oxford|翻领落至肩头，袖口留一粒贝壳扣|a dropped shirt collar and a shell button at each cuff
t159|off|针织半露肩衫|slouch shoulder knit|焦糖棕|mohair|柔软斜垂领偏向左肩，长袖松垮|a loose neck falling toward one shoulder
t160|off|细褶横领衫|pleated shoulder top|湖绿|chiffon|细褶薄肩片绕过上臂，主衣片有衬|a finely pleated shoulder band and a lined body
`,
  ],
  [
    'top',
    '衬衫剪裁',
    `
t161|shirt|尖领法式衬衣|French cuff shirt|雪白|poplin|长领尖、反折双层袖口和一对袖扣|long collar points and double cuffs with links
t162|shirt|圆角领衬衫|club-collar shirt|雾蓝|oxford|圆角小领，两道浅褶在后腰会合|rounded collar points above short back darts
t163|shirt|细竖条长衬衣|banker shirt|钴蓝|cotton|白领白袖拼在深浅竖条衣身上|white collar and cuffs on a striped body
t164|shirt|领针衬衫|pin-collar shirt|浅紫|poplin|小金属针横过领尖，门襟压一道细褶|a metal pin joining the collar over a tucked placket
t165|shirt|礼服褶衬衫|tuxedo bib shirt|象牙白|cotton|双排针褶围住黑色小扣，折角翼领|pleated bib and black studs below a wing collar
t166|shirt|无领扣襟衫|band-collar shirt|墨黑|silk|窄立领不开翻领，首扣为扁金扣|a slender band collar with one flat gold button
t167|shirt|宽尖领复古衫|disco collar shirt|酒红|satin|夸张长领尖延至锁骨，袖口收紧|extended collar tips above narrow cuffs
t168|shirt|明线工装衬衫|utility shirt|橄榄绿|twill|肩章、双袋盖和粗明线清楚可见|epaulets and twin flaps with bold topstitching
t169|shirt|落肩格子衬衫|overshirt checks|栗棕|plaid|格纹在后肩横向拼接，长袖自然堆叠|a cross-cut check yoke and loose long sleeves
t170|shirt|短袖度假衫|resort camp shirt|湖绿|batik|小开领与大叶印纹，衣摆外放|open collar and a broad leaf print over a loose hem
t171|shirt|遮襟丝衬衣|covered-placket silk shirt|鼠尾草绿|charmeuse|薄亮前片只露一颗珍珠领扣|a glossy face with one visible collar pearl
t172|shirt|棱角肩衬衣|architectural shirt|炭灰|taffeta|肩头由盒褶撑起，利落长尖领|folded shoulder boxes and long pointed collar
t173|shirt|袖带衬衫|tab sleeve shirt|浅驼|linen|折到肘部的袖子用窄带和扣子固定|button tabs holding rolled elbow sleeves
t174|shirt|横向分割衬衫|empire shirt|藕粉|voile|高位过肩下抽细褶，双层布不透|gathers below a high seam over doubled voile
t175|shirt|短款暗门襟衫|cropped concealed shirt|雪白|twill|无明扣，短前摆恰好落到高腰线|a hidden button band and high-waist edge
t176|shirt|胸兜绣花衬衫|embroidered pocket shirt|水洗蓝|chambray|一枝红色小花从胸袋边向上延伸|a red blossom rising from the pocket corner
t177|shirt|条带落肩衬衫|strap-back shirt|岩灰|cotton|后一字过肩上垂两条可调细带|two narrow tabs hanging from a straight yoke
t178|shirt|丝绒领衬衫|velvet collar blouse|墨黑|crepe|宽绒面翻领与细褶袖口形成软硬对比|a wide plush collar above fine cuff pleats
t179|shirt|水兵领短衫|navy sailor shirt|雪白|cotton|后领为方形深色翻片，前方有小结|a dark square back flap with a front knot
t180|shirt|不齐摆衬衣|high-low shirt|蜂蜜黄|poplin|前摆到腰、后摆盖胯，侧缝圆弧|a waist front and long back joined by curved sides
`,
  ],
  [
    'top',
    '轻纱与灯笼袖',
    `
t181|puff|灯笼袖衬衫|bishop sleeve blouse|雪白|voile|长袖在腕口细密收束，前身双层|generous sleeves gathered closely above lined cuffs
t182|puff|羊腿袖衫|leg-of-mutton blouse|酒红|taffeta|肩上鼓起的袖球在肘下收窄|a high sleeve cap tapering below the elbow
t183|puff|公主方领短衫|square princess blouse|藕粉|duchesse|心形内片隐在方领下，短袖圆鼓|a fitted inset inside a square neckline and round sleeves
t184|puff|叶形披袖衫|overleaf blouse|松绿|organza|袖片叠成尖叶，实色内搭保持平整|pointed double sleeves over a solid underlayer
t185|puff|领边抽褶衫|gathered neck top|象牙白|muslin|细绳绕领一圈，落肩接短泡袖|a neck drawstring above low puff sleeves
t186|puff|单排珍珠泡袖衫|pearl-button puff blouse|墨黑|satin|珍珠小扣沿短袖外侧单列排列|pearl studs in a row along the outer sleeves
t187|bell|荷叶袖上衣|waterfall cuff blouse|浅紫|georgette|袖下斜垂一层荷叶，主衣片有衬|an angled sleeve frill above an opaque shell
t188|bell|碎褶宽袖衫|pleat-cuff top|雾蓝|chiffon|细密风琴褶从袖肘处散开，里层平整|accordion cuffs opening below the elbow on a lined body
t189|bell|镂花波浪袖衫|cutwork bell sleeve top|雪白|guipure|扇贝边缘开孔仅在袖端，内身有衬|pierced scalloped cuffs over lined panels
t190|bell|层袖薄衫|layered bell blouse|鸢尾紫|tulle|三层薄纱袖口错落，配实色背心衬里|three misty cuff tiers over a matching shell
t191|bow|飘带蝴蝶衫|long-bow chiffon blouse|湖绿|chiffon|宽结在颈侧展开，带尾延至腰部，衣身有衬|long tails from a neck bow above an opaque camisole lining
t192|bow|丝带小立领|ribbon collar blouse|梅紫|silk|立领外绕一条细长缎带，后颈结扣|a slender satin ribbon tied behind the standing collar
t193|bow|蝴蝶结短罩衫|bow yoke blouse|藕粉|lace|薄纱过肩接一枚小结，前后主体有衬|a small bow on a sheer yoke above a lined body
t194|tee|花边透袖T恤|lace cap tee|墨黑|jersey|主身平纹，短袖由扇形花边拼成|a smooth opaque shell with scalloped cap sleeves
t195|tee|蝙蝠袖上衣|dolman top|浅驼|modal|腋下宽松衣片与短袖连为一体|deep cut-on sleeves flowing into the side seams
t196|wrap|侧腰扣纱衣|side-clasp chiffon wrap|银灰|chiffon|交领低处以银钩搭合，前后内衬齐腰|a silver hook holding the lined crossover
t197|wrap|交叠双层衫|double-layer wrap blouse|珊瑚橘|georgette|同色双层交叠从肩头斜向腰际|tonal doubled panels sweeping from shoulder to waist
t198|bell|水波边蕾丝衫|wave lace blouse|象牙白|chantilly|弧领和袖口都有睫毛边，身片配实衬|eyelash edges framing a fully lined body
t199|tunic|宽摆透纱罩衫|gathered tunic blouse|浅紫|voile|圆领下铺细褶，侧边薄纱搭有衬短衣|small neck tucks over a lined short top
t200|puff|复古庭园衫|cottage milkmaid blouse|杏橙|cotton|方形细绳领口，短泡袖有宽收褶袖箍|a drawstring square neck and gathered sleeve bands
`,
  ],
  [
    'top',
    '轻运动与健身',
    `
t201|long|半拉链瑜伽衫|zip yoga top|湖绿|stretch|拉链止于锁骨下方，袖口有弹力拼片|a short zip below the collarbone and stretch cuffs
t202|tank|撞色运动背心|contrast training tank|墨黑|poly|两侧浅色拼条延至宽下沿|pale side stripes ending at a broad lower band
t203|tank|后链训练上衣|back zip training top|梅紫|stretch|宽肩带与后中拉链相接，后颈有护片|broad bands meeting a guarded center-back zip
t204|tank|交织带运动上衣|woven-back sports top|珊瑚橘|stretch|背部四条弹力带交错，主体紧实双层|four crossed elastic bands and a secure doubled body
t205|tee|撞色短跑上衣|sprint tee|蜂蜜黄|poly|插肩袖拼深色布，后领有反光点|dark raglan sleeves and a reflective nape mark
t206|tee|立体拼网球衣|inset court jersey|钴蓝|poly|袖侧三角网纱透气，主片平整不透|vented sleeve triangles and opaque jersey panels
t207|polo|无袖球场衫|sleeveless golf polo|雪白|pique|立起翻领，两颗隐藏按扣，袖窿收边|an upright collar with two concealed snaps
t208|polo|宽横纹训练衫|rugby stripe polo|酒红|cotton|粗横纹过肩，领口有短斜襟|broad shoulder stripes and a slanted neck placket
t209|polo|拉链球场短衫|zip tennis crop|松绿|stretch|窄翻领接白色拉链，短摆压一道细线|a white front zip and fine stitched cropped hem
t210|hood|短袖连帽衫|cutoff hoodie|岩灰|terry|宽短袖齐肘，帽口无抽绳|wide elbow sleeves beneath a cord-free hood
t211|hood|贴身跑步帽衫|fitted run hoodie|浅紫|jersey|轻薄帽衫沿腋下嵌反光带|a light hood with reflective underarm strips
t212|long|护腕冲浪上衣|rash guard|雾蓝|swim|高弹立领，腕口宽双层，一侧有小拉片|stretch collar and doubled wrist guards
t213|long|骑行打底衫|cycling base layer|藏蓝|poly|后摆微长，腋下拼条随肩关节弯曲|a long rear tail and articulated underarm strips
t214|tank|侧绳攀岩背心|climbing tank|橄榄绿|stretch|两侧短调节绳控制衣长，后领交叉|side cinch cords and a crossed back neckline
t215|sweat|学院棒球卫衣|varsity crewneck|象牙白|terry|肩袖深色插片，领口和袖边有三道细线|contrasting shoulders and triple-striped ribbing
t216|tee|户外速干短衫|trail tee|焦糖棕|poly|斜胸口袋内置短拉链，袖口窄贴|a small diagonal zipped pocket above snug sleeves
t217|long|钓鱼防晒长衫|fishing sun top|银灰|wind|拇指开口，后背弧形通风片|thumb slits and a curved ventilated rear yoke
t218|tee|短袖足球衫|football jersey|朱红|poly|窄V领，宽竖色块在肩头衔接|a small V neckline above broad vertical blocks
t219|tank|篮球背心|basketball singlet|橙|mesh|宽松双层网眼，领和肩带嵌撞色牙条|lined mesh with contrasting collar and arm piping
t220|long|紧身芭蕾上衣|dance rehearsal top|藕粉|stretch|高弧前领和后背横带相连，长袖贴合|a high scoop meeting rear bands and fitted sleeves
`,
  ],
  [
    'top',
    '日常T恤',
    `
t221|tee|V领基础T恤|V-neck tee|雪白|jersey|窄V领下压双层拼片，短袖平齐|a double-bound V above even short sleeves
t222|tee|方口打底短袖|square tee|墨黑|rib|方形领缘两角压短斜线|mitred corners at the square opening
t223|tee|小圆领短T|baby tee|藕粉|cotton|肩点偏高，袖口紧贴上臂，短摆及腰|a high sleeve cap and snug cuffs above a waist hem
t224|tee|圆弧摆短袖|scoop hem tee|鼠尾草绿|modal|前后摆呈不同深度弧线，侧边上提|curved hems of uneven depth and raised sides
t225|tee|七分插肩T恤|raglan baseball top|雾蓝|cotton|撞色插肩袖止于小臂中段|contrast raglan sleeves ending at the forearm
t226|tee|条纹领短袖|ringer tee|象牙白|jersey|深色罗纹包圆领和袖口|dark rib bands around the neck and cuffs
t227|tee|斜领短袖衫|diagonal neck tee|梅紫|stretch|一侧低开领口，侧缝向上斜收|an off-center opening above a rising side seam
t228|tee|宽船领条纹衫|sailor stripe tee|藏蓝|cotton|浅色横条，肩头各压两枚小扣|pale bands and two buttons on each shoulder
t229|tee|拼贴袋T恤|contrast pocket tee|银灰|flaxblend|左胸贴一只斜裁格纹方袋|a bias plaid pocket on the left chest
t230|tee|叠层短袖衫|double hem tee|炭灰|jersey|浅色内层在袖边和下摆各露一指|a narrow light layer at the sleeves and hem
t231|tee|扭结腰T恤|twist hem tee|酒红|modal|腰前衣片拧成扭结，短袖向内收|a twisted front hem with tapered short sleeves
t232|tee|后背结带T恤|tie-back tee|湖绿|stretch|长布带在背部腰线相系，主片平整|a waist tie at the back of a smooth shell
t233|tee|窄包边半袖衫|bound half-sleeve tee|浅驼|linen|宽袖至肘，袖口与领口同色细滚边|wide elbow sleeves with matching narrow binding
t234|tee|宽袖短款T恤|box-crop tee|蜂蜜黄|cotton|方正衣身和宽袖口连成平直短线|a boxy cropped body and wide sleeve openings
t235|tee|竹节纹长T恤|longline slub tee|橄榄绿|flaxblend|衣摆盖胯，后领内有撞色压条|low hip length with contrast nape binding
t236|long|撞色长袖T恤|sleeve-block tee|朱红|cotton|两段袖片在手肘拼色，袖缘窄罗纹|contrasting elbow sections and thin wrist ribs
t237|long|叠领打底衫|double-collar base tee|墨黑|modal|小圆领外叠一层异色低领|a contrasting lower neck over a slim crew collar
t238|long|修身半开襟衫|fitted Henley long sleeve|栗棕|rib|浅开襟有五颗小圆扣，腕口窄边|a short five-button front and slim wrist edges
t239|long|侧叠片长袖T恤|split panel tee|鸢尾紫|jersey|衣摆两侧覆一层斜角片，后摆略长|angled side overlays and a dipped rear
t240|tee|开肩扣短袖|button-shoulder tee|钴蓝|cotton|左肩缝三枚按扣，领口分段衔接|three snaps breaking the neckline at one shoulder
`,
  ],
  [
    'top',
    '毛衣与套衫',
    `
t241|sweat|宽高领毛衣|funnel knit|浅驼|cashmere|高领宽松立起，袖口向外翻一圈|a loose standing neck and rolled cuffs
t242|sweat|学院V领毛衣|cricket sweater|象牙白|cable|V领双条撞色，前身成列绞花|striped V trim above cable columns
t243|sweat|菱格套头衫|argyle pullover|栗棕|intarsia|大菱格在前身相交，后片素色|interlocking front diamonds against a plain back
t244|sweat|圆肩提花毛衣|yoke sweater|藏蓝|merino|环状雪花提花从领口向外扩展|a radial snowflake band around the yoke
t245|sweat|灯笼袖宽毛衣|oversized lantern knit|藕粉|chenille|袖子在腕上鼓起，短腰头收紧|full wrist gathers and a snug short waistband
t246|sweat|粗针短毛衣|chunky cropped sweater|酒红|wool|大针眼与宽领边上下连接，衣长齐腰|large loops below a bulky collar and cropped hem
t247|sweat|半拉链针织套衫|zip mock knit|橄榄绿|rib|高领短拉链，肩头两块平织片|a short collar zip between flat shoulder panels
t248|sweat|落肩开衩套衫|split side pullover|雾蓝|mohair|前短后长，长袖口在手背堆起|a stepped hem and sleeves pooling at the hands
t249|sweat|细金线长衫|metal thread jumper|梅紫|knit|衣身横向穿细金线，袖口留宽罗纹|slender gold lines between broad knit cuffs
t250|sweat|织带领口卫衣|lace-up sweatshirt|银灰|terry|宽扁绳穿四枚领圈金属孔|flat cords threaded through four eyelets
t251|sweat|复古三角领卫衣|gusset sweatshirt|岩灰|cotton|领下有倒三角吸汗片，侧缝罗纹拼接|a small V gusset with rib-knit side panels
t252|hood|短襟半拉链帽衫|zip hood pullover|钴蓝|fleece|半拉链藏在前袋上端，宽帽绳垂下|a short zip above a patch pocket with broad drawstrings
t253|hood|高领叠帽衫|cowl hoodie|炭灰|terry|帽口前方堆成厚围领，无明绳|a high draped hood opening without visible cords
t254|long|套指宽袖毛衫|thumb cuff sweater|松绿|merino|手背长罗口留拇指孔，肩线低垂|thumb slots in extended wrist ribs below dropped shoulders
t255|long|方形后领毛衣|square-back knit|墨黑|knit|圆前领搭低方形后领，后肩有固定横带|crew front above a square back with a shoulder tie
t256|long|卷边针织衫|rolled knit pullover|雪白|cashmere|袖口和衣摆卷成细小软边|rolled edges at the wrist and waist
t257|long|细褶针织开领衫|rib polo jumper|浅紫|rib|无扣翻领小V口，长袖细褶竖直|open polo collar and continuous fine ribs
t258|long|麻花袖毛衣|braided sleeve knit|杏橙|wool|纯色身片搭两列粗编袖纹|a plain body contrasting with twin sleeve cables
t259|bell|波浪摆毛衣|flute hem knit|鸢尾紫|chenille|袖口和下摆外张，细绒短而均匀|fluted cuffs and hem with a short fine pile
t260|wrap|交领羊绒毛衣|cashmere crossover|焦糖棕|cashmere|前领两片交叉，宽罗纹腰际平合|crossed neck panels above a broad ribbed waist
`,
  ],
  [
    'top',
    '马甲与造型上衣',
    `
t261|vest|单排扣西装马甲|buttoned suit vest|炭灰|wool|五枚纽扣接尖角下摆，后腰调节带|five buttons above pointed hems and a back tab
t262|vest|双排扣针织马甲|double-breasted vest|雪白|knit|两列贝壳扣交错压在针织门襟|two pearl rows across a knit closure
t263|vest|高领毛背心|roll-neck vest|岩灰|rib|高领双折，宽肩开袖，侧面短衩|folded roll neck with open armholes and small vents
t264|vest|绗格薄背心|quilted liner vest|橄榄绿|puffer|低圆领配暗扣，衣摆小圆弧|snap closure below a low neck and rounded hem
t265|vest|不对称短马甲|angled cropped vest|墨黑|crepe|前片偏移到右腰，单粒金扣锁住斜摆|an angled front closing at the right waist
t266|vest|立领牛仔马甲|Mandarin denim vest|藏蓝|denim|短立领延至铜扣列，胸前弧形分割线|a brass placket below a small stand and curved seams
t267|vest|绒面系带马甲|suede lace-up vest|焦糖棕|suede|两侧孔眼穿绳，内搭薄衬布|side lacing over a plain inner shell
t268|vest|荷叶摆马甲|flounce vest|雾蓝|twill|公主线在腰下释放为一圈短裙瓣|princess seams opening into a short frilled peplum
t269|vest|亮面晚宴马甲|evening waistcoat|梅紫|satin|前片缎光，后片哑光，凹形领|a glossy front and matte back with a curved neckline
t270|vest|双层叠领上衣|layered lapel vest|象牙白|linen|两圈错位驳领，薄带在身侧打结|offset lapel layers and a side tie
t271|wrap|束带腰封上衣|sash blouse|朱红|silk|宽腰片随交领环绕两圈，由黄铜扣留下垂尾|a broad doubled sash with a brass slide
t272|wrap|方扣V领衫|buckle wrap top|墨黑|jersey|方形银扣固定前胸交叉片，斜边缝牢|a square silver buckle on a secured crossover
t273|wrap|前叠荷叶衫|ruffled crossover|藕粉|georgette|交领边缘连续小荷叶，双层衣片|a lined crossover edged with a narrow ruffle
t274|wrap|蝴蝶结交襟衫|bow wrap top|酒红|crepe|一侧腰头用宽带结，袖口微张|a broad hip bow and gently flared sleeves
t275|wrap|短袖裹领上衣|cap sleeve wrap|浅紫|cotton|短袖包肩，领片压平接入侧缝|a flat collar tucked into a cap-sleeved bodice
t276|bow|颈圈垂带衫|sash neck shell|银灰|charmeuse|颈圈中间穿过一条宽短飘带|a short draped sash threaded through the neckband
t277|tunic|几何裁片上衣|architectural tunic|钴蓝|scuba|左右肩片向外展开成三角，侧边有短拉链|triangular shoulder panels and a side zipper
t278|tunic|袢扣方领长衫|square neck tunic|浅驼|flaxblend|方领角有两处扁袢，单色直身过胯|flat collar tabs on a straight hip-length shell
t279|puff|束腰厚袖短上衣|boned puff sleeve top|蜂蜜黄|taffeta|方领下多条骨线收腰，肘上宽袖固定|square collar, reinforced waist and full elbow sleeves
t280|tank|短款金属环衫|hoop vest|湖绿|metallic|两枚圆环连接宽带，左侧折出斜褶|two metal rings above an angled side pleat
`,
  ],
  [
    'top',
    '港台与新中式',
    `
t281|tunic|水滴盘扣衫|teardrop clasp top|酒红|jacquard|立领下一粒水滴形盘扣，袖口窄镶边|a drop-shaped collar knot and narrow cuff bands
t282|tunic|琵琶襟中衣|pipa placket top|雾蓝|brocade|弧形襟绕过右胸，小铜扣沿边分布|small bronze closures along a curved side placket
t283|tunic|对襟短褂|front-knot jacket top|松绿|damask|正中三对横盘扣，袖缘饰回纹|three horizontal frog pairs with patterned cuffs
t284|tunic|小立领绣衫|embroidered stand blouse|象牙白|ramie|兰花绣在肩侧，平袖宽口|an orchid embroidered above straight wide sleeves
t285|wrap|斜裁交领襦衫|crossover ru blouse|朱红|silk|交领配宽滚边，衣带绕向后腰|broad bound edges and long rear ties
t286|bell|大袖短襦|draped sleeve ru|浅紫|georgette|宽袖低于肘部，交领衣身双层不透|sweeping sleeves over a lined wrap body
t287|tunic|一字扣小袄|short padded ao|梅紫|brocade|六对窄盘扣，衣摆圆角，袖线微收|six narrow closures on a jacket with rounded corners
t288|tee|立领花边短袖|Mandarin lace tee|雪白|lace|小立领扣合，袖边露花齿，主体全衬|a clasped stand collar and lace cuffs on a lined shell
t289|tunic|偏襟系带长衫|side-tie tunic|焦糖棕|linen|低立领一侧系短带，衣摆高开侧衩|a low stand with side ties and deep hem vents
t290|wrap|汉式高腰短衫|empire wrap jacket|湖绿|silk|交领线条绕到肋侧，窄短前摆|a short crossover tapering toward the ribcage
t291|bell|韩式结带短衣|tie-front jeogori|藕粉|satin|白领片端接长衣带，圆弧袖口柔软|a white collar strip with long ties and curved cuffs
t292|tunic|斜襟蝙蝠衫|raglan knot blouse|墨黑|charmeuse|右侧盘扣沿弧线转向腋下，宽松蝙蝠袖|rounded knots leading into generous dolman sleeves
t293|vest|对襟无袖短甲|cropped knot vest|香槟金|brocade|密织小花，中央三对绳结，内搭棉衫|tiny woven blooms and cord closures over a cotton blouse
t294|tunic|汉式圆领衫|round-neck shan|藏蓝|jacquard|圆领接肩部暗扣，袖缘宽边拼色|a concealed shoulder closure and broad sleeve borders
t295|tank|中式挂扣无袖衫|frog clasp tank|银灰|silk|肩部双绳盘结代替缝线，微收腰|paired cord knots at the shoulder and shaped waist
t296|tunic|布袢亚麻上衣|ramie button tunic|橄榄绿|ramie|方形布扣穿细袢，袖口卷两折|flat cloth buttons and twice-turned cuffs
t297|wrap|和式短上衣|short wrap kosode|钴蓝|batik|斜领宽边，方袖上印不规则留白纹|broad collar edging and resist motifs on square sleeves
t298|tee|短袖衫式旗袍上装|short qipao blouse|鸢尾紫|velvet|袖侧三角开口，立领边镶深紫细线|triangular sleeve notches with violet collar piping
t299|bell|缎边绣袖衫|satin edge bell blouse|珊瑚橘|guipure|喇叭袖口镶缎条，镂绣衣片后有实衬|satin-bound bell cuffs and a lined embroidered body
t300|shirt|宽领复古西式衫|retro pointed shirt|杏橙|silk|长尖领配高收腰，袖克夫有三枚小扣|a long point collar, shaped waist and three-button cuffs
`,
  ],
  [
    'accessory',
    '锁骨链',
    `
n13|chain|横排小钻链|pavé bar necklace|银灰|silver|一线碎晶排成微弯横条贴在锁骨下|a curved pavé bar just below the collarbones
n14|chain|月牙吊坠|crescent necklace|香槟金|gold|弯月下角带一颗可摆动的小珠|a loose bead suspended from a crescent tip
n15|chain|小方糖项坠|sugar cube pendant|藕粉|glass|雾面小方块沿对角线穿过链身|a frosted cube threaded corner to corner
n16|chain|珐琅蝴蝶项链|enamel butterfly necklace|孔雀蓝|brass|嵌彩翅片成对展开，触角用细丝弯成|inlaid wings with fine curved wire antennae
n17|chain|小锁短链|padlock necklace|墨黑|silver|短椭圆链节穿过挂锁形吊坠|a miniature lock on short oval links
n18|chain|星座点链|constellation necklace|浅紫|gem|五枚小晶石以高低错落的短杆相连|five crystals linked by staggered short bars
n19|chain|细蛇骨链|snake chain|银灰|silver|扁平光洁的链节贴着颈窝弯曲|smooth flat links curving along the hollow of the neck
n20|chain|圆环扣链|interlocking ring necklace|香槟金|gold|一大一小两个圆环在胸前交扣|two rings of unequal size interlocked at center
n21|chain|透明滴胶花坠|pressed flower pendant|杏橙|glass|圆片内封一朵小干花，细金边反光|a tiny dried blossom inside a clear gilt-rimmed disc
n22|chain|小贝壳项坠|scallop pendant|象牙白|pearl|扇面细棱上有淡淡虹彩|a ridged fan with subtle iridescence
n23|chain|方印细链|signet pendant|松绿|gem|方形印章坠由四爪镶座固定|a square seal in a four-prong mount
n24|chain|波纹短项链|wave necklace|湖绿|glass|金属短杆起伏成波峰，低处点彩珠|a wavy bar with colored beads in its troughs
`,
  ],
  [
    'accessory',
    '长链与串珠',
    `
n25|chain|纵向滑扣链|sliding lariat|香槟金|gold|小滑扣下方垂两截不同长度的细链|two fine tails of different lengths below a sliding clasp
n26|beads|巴洛克绕颈链|baroque wrap necklace|雪白|pearl|不规则珍珠绕颈两圈，侧边露出搭扣|a double loop of irregular pearls with a visible side clasp
n27|chain|复古相盒链|locket necklace|琥珀|brass|椭圆翻盖坠边缘压出凹点花纹|a hinged oval locket with a stippled border
n28|beads|长木珠链|wooden mala necklace|栗棕|wood|扁圆木珠排成一圈，尾部收在结须上|flattened spherical beads meeting a knotted tassel
n29|chain|回形针链|paperclip necklace|银灰|silver|狭长方环首尾相扣，中央搭一枚横栓|elongated box links meeting a toggle bar
n30|beads|彩石分段长链|segmented stone necklace|钴蓝|gem|不规则切石与短链交替分段|irregular cut stones alternating with lengths of chain
n31|chain|钟摆长坠|pendulum necklace|炭灰|silver|下端锥形长坠从小圆环内穿过|a slender cone passing through a small ring
n32|beads|琥珀串颈链|amber collar necklace|琥珀|gem|抛光扁珠由中向两侧渐次缩小|polished lentil beads tapering from the center
n33|chain|留白叶脉吊坠|openwork leaf pendant|香槟金|brass|一大一小两片金属镂空叶错开层叠|two openwork leaves overlapping at an angle
n34|beads|米粒点珠项链|rice bead necklace|象牙白|pearl|长椭圆珠间隔穿在细线上|tiny elongated beads spaced on a fine strand
n35|beads|海玻璃串|sea glass strand|湖绿|glass|边缘磨圆的半透玻璃片叠在一起|a stack of softly rounded translucent glass chips
n36|chain|绳结坠链|knot pendant|焦糖棕|leather|双股细绳在胸前穿结，末端包金属套|paired cords knotted at center with metal end caps
`,
  ],
  [
    'accessory',
    '颈圈与领花',
    `
n37|choker|双圈细颈绳|double cord choker|栗棕|suede|窄绳绕两圈在锁骨侧系活结|a slim double wrap with a slipknot to one side
n38|choker|扇贝边颈带|scallop collar ribbon|墨黑|chantilly|双排扇形齿边框住半透明小花纹|twin scalloped edges framing translucent floral motifs
n39|choker|玫瑰立体颈饰|rose collar|酒红|taffeta|一朵卷瓣绢花固定在颈侧细带上|a rolled-petal flower on the side of a thin ribbon
n40|choker|铰接片颈环|hinged plate collar|银灰|silver|多片弧形薄片在侧边用小销相连|curved plates joined at the sides with pins
n41|choker|米珠网颈圈|seed bead collar|藕粉|bead|米珠编成细密菱网，底边悬小滴珠|a fine diamond lattice ending in drops
n42|choker|盘扣颈带|frog clasp choker|朱红|brocade|小盘扣连接两段绣边窄带|a knotted closure joining two narrow embroidered bands
n43|bow|胸前大领花|oversized jabot|象牙白|organza|颈下三层宽褶依次缩短，边缘卷曲|three graduated ruffles with rolled edges below the collar
n44|bow|牛仔绳结领带|bolo tie|松绿|gem|椭圆石扣锁住两股编绳，末端带银套|an oval stone slide on a pair of silver-tipped cords
n45|bow|花瓣假领|petal collar|雪白|eyelet|两片圆领尖有镂花边，在喉下扣合|rounded eyelet edges meeting at the throat
n46|bow|领针双链|double collar pins|香槟金|gold|两枚小叶针分置领尖，短弧链互连|leaf pins at the collar points joined by short arcs
n47|bow|复古领巾结|ascot cravat|藏蓝|jacquard|宽领巾在领口折出蓬松单结|a broad scarf puffed into a single collar knot
n48|bow|尖尾细蝶结|pointed ribbon tie|莓粉|velvet|扁平蝶结下垂两道斜裁尖尾|a flat bow with narrow bias-cut pointed tails
`,
  ],
  [
    'accessory',
    '围巾与披肩',
    `
n49|scarf|丝绒披肩|velvet shoulder stole|梅紫|velvet|长方形披肩顺手臂上缘下垂，衬里露一线|a rectangular stole with a glint of lining over the upper arms
n50|scarf|格纹流苏围巾|plaid fringed scarf|橄榄绿|plaid|宽方格在折叠后斜向交叉，末端抽须|large checks folded on the bias above a frayed end
n51|scarf|绣花三角巾|embroidered kerchief|象牙白|linen|尖角落在锁骨下，边沿绣一圈小枝叶|a forward point edged with embroidered sprigs
n52|scarf|毛圈围脖|looped cowl|浅驼|boucle|两层粗线圈松松堆叠在领上|two thick loops resting loosely at the collar
n53|scarf|细条长丝巾|skinny silk scarf|珊瑚橘|silk|两指宽长条从颈后绕过，尖角垂在胸前|a two-finger-wide strip with long pointed tails in front
n54|scarf|丝穗披巾|fringed evening wrap|银灰|metallic|肩头薄层微闪，下缘密排长丝穗|a fine shimmer over the shoulders ending in long silky fringe
n55|scarf|方扣领巾|ring-fastened scarf|雾蓝|satin|折成窄带后穿入方扣，两端扇开|a narrow fold threaded through a square slide into fanned ends
n56|scarf|钩针网披巾|crocheted shawl|浅紫|crochet|开放网眼铺过双肩，底边编成小扇形|an airy net over the shoulders with a shell stitch edge
n57|scarf|保暖围领|insulated neck warmer|炭灰|puffer|短筒轻绗棉围领从前方用按扣合拢|a short quilted tube with front snaps
n58|scarf|边框大方巾|border print square|水洗蓝|batik|大方巾斜折披肩，印花边框沿肩线展开|a bias-folded square with a printed border along the shoulders
n59|scarf|百褶短围巾|pleated neck scarf|蜂蜜黄|georgette|压褶从小结下方展开成细扇|narrow pleats opening like a fan below a small knot
n60|scarf|麻花穿环围巾|keyhole cable scarf|岩灰|cable|一端插入另一端的织孔，短尾贴合衣领|one short end threaded through a knitted slit
`,
  ],
  [
    'earrings',
    '耳钉与耳夹',
    `
e11|stud|矿石耳钉|rough stone studs|鸢尾紫|gem|保留不规则石英晶簇的尖端|raw quartz clusters with pointed tips
e12|stud|双面珠耳钉|double pearl studs|雪白|pearl|小珠在耳前，大珠在耳垂下露出半圈|a small front bead and a larger bead visible below the lobe
e13|stud|圆片耳夹|disc clip-ons|香槟金|gold|中部微微隆起，磨砂边围着亮面|a satin rim around a shallow polished dome
e14|stud|贴耳弯月|crescent studs|银灰|silver|弯月顺贴耳垂，尖端点一颗细钻|a slim curved moon with a single crystal tip
e15|stud|爱心耳钉|heart studs|朱红|glass|饱满小心形带浅色玻璃高光|a plump heart with a milky glint
e16|stud|极简横杆耳钉|bar studs|墨黑|silver|短直杆两端切平，横向排列|short horizontal rods with flat ends
e17|stud|蝴蝶耳夹|butterfly clips|雾蓝|gem|两片水滴石组成一对蝶翅|a pair of teardrop stones forming butterfly wings
e18|stud|编结耳钉|knot studs|香槟金|brass|三股细丝穿插成小绳结|three fine wires interlaced into a knot
e19|stud|陀螺耳钉|cone studs|炭灰|silver|宽底锥体尖端向外，边缘有倒角|a low outward point above a beveled base
e20|stud|扇面夹饰|fan clips|松绿|acetate|半圆扇面沿底部向上压出放射折痕|radial ridges rising from the base of a half disc
e21|stud|复古方镶耳钉|cushion studs|孔雀蓝|gem|圆角方石外环绕一圈小切面晶体|a cushion-cut stone with a halo of small crystals
e22|stud|小雏菊耳钉|daisy studs|雪白|glass|白色窄瓣簇拥一颗金属小花蕊|narrow white petals around a metal dot
e23|stud|对称三角耳钉|triangle studs|银灰|silver|空心三角一角向下，棱面交替反光|hollow triangles pointing down with alternating facets
e24|stud|沿耳爬藤夹|vine ear climbers|橄榄绿|gem|三片渐小的尖叶沿耳廓斜向上排|three tapered leaves ascending the ear
e25|stud|米珠耳排|pearl ear jackets|象牙白|pearl|弧形后托将五颗米珠托在耳垂下|a curved back holding five seed pearls below the lobe
e26|stud|漩涡耳夹|spiral clips|琥珀|brass|宽扁细条由中心向外卷两圈|a flat strip wound twice from the center
`,
  ],
  [
    'earrings',
    '耳环与耳骨夹',
    `
e27|hoop|小贴耳圈|huggie hoops|银灰|silver|短粗圆圈紧贴耳垂下缘|thick miniature rings hugging the lobe
e28|hoop|椭圆耳环|oval hoops|墨黑|acetate|纵向椭圆下半部逐渐变宽|vertical ovals widening toward the base
e29|hoop|方圈耳环|square hoops|香槟金|gold|细圆杆折出圆角方框|thin round wire bent into softened square corners
e30|hoop|弯管耳环|tubular hoops|银灰|silver|光洁空心弯管两端骤然收细|hollow curved tubes narrowing abruptly at both ends
e31|hoop|木圈耳饰|wood hoops|栗棕|wood|内缘打薄，木纹沿环面延伸|a thin inner lip with grain across the ring
e32|hoop|双环交叉耳圈|crossing hoops|香槟金|gold|两道细环在耳垂下方相交|two slender loops crossing below each lobe
e33|hoop|彩珠弧耳饰|beaded arc hoops|浅紫|glass|小圆珠从耳前顺着弧线渐变|graduated round beads following a front arc
e34|hoop|编竹耳环|woven hoops|浅驼|rattan|细藤编成宽环，错编纹理留小孔|a wide interlaced circle with tiny open gaps
e35|hoop|刻纹扁环|etched disc hoops|焦糖棕|brass|扁宽圆环外侧有密集放射刻纹|flat rings with a fine sunburst engraving
e36|hoop|镶石耳骨夹|crystal ear cuffs|雪白|gem|紧贴耳轮的小开口环正面嵌三颗晶石|a close ear cuff set with three tiny stones
e37|hoop|层叠耳骨夹|stacked ear cuffs|墨黑|silver|三道光滑窄圈在耳侧平行错开|three parallel bands offset along the ear
e38|hoop|椭圆双扣耳环|link hoops|琥珀|acetate|两只椭圆粗环一纵一横咬合|one thick oval link locked across another
e39|hoop|珍珠串圈|pearl hoops|象牙白|pearl|大小相同的圆珠绕满细环|uniform beads threaded around the entire hoop
e40|hoop|月轮异形耳圈|crescent hoops|梅紫|glass|外圆内弧偏心，厚处透出深色|an offset inner arc creating a darker crescent
e41|hoop|麻花扁耳扣|twisted huggies|香槟金|gold|短带翻转半圈后扣回耳后|a strip with a half twist closing behind the lobe
e42|hoop|花边圆环|scalloped hoops|酒红|bead|三珠一组的小弧沿环外缘环绕|tiny three-bead scallops on the outer rim
`,
  ],
  [
    'earrings',
    '耳坠与流苏',
    `
e43|drop|珍珠细杆耳坠|pearl bar drops|象牙白|pearl|一颗大珠悬在细直金属杆下端|a large pearl below a straight metal pin
e44|drop|水晶吊灯耳饰|chandelier earrings|雪白|gem|三道切面珠链从梯形框架垂落|three crystal strands below a trapezoid frame
e45|drop|不对称星月坠|moon and star drops|银灰|silver|一侧短星，另一侧细链尽头悬月牙|a short star opposite a crescent on a long chain
e46|drop|细叶耳坠|leaf drops|松绿|gem|窄长叶片中线镶一条细金属脉|a slim metal vein down the center of a long leaf
e47|drop|线盘垂坠耳饰|thread spool earrings|钴蓝|silk|彩线紧绕圆筒，在细钩下方横置|a thread-wrapped cylinder hung sideways below a hook
e48|drop|金属纸片坠|folded sheet drops|香槟金|brass|薄金属片沿斜线折出明暗两面|a diagonal crease separating light and dark planes
e49|drop|倒三角耳坠|kite earrings|雾蓝|glass|细丝吊着尖端朝下的风筝形玻璃片|kite-shaped glass on a single wire
e50|drop|小铃耳饰|bell drops|琥珀|brass|钟形小罩底部有一道开缝|a domed bell with an open slit at the base
e51|drop|绢纱花耳坠|silk blossom earrings|藕粉|organza|层叠薄纱花瓣垂在耳后，花心点珠|fine petals with a tiny beaded center below the ear
e52|drop|羽片耳饰|feather drops|墨黑|satin|细窄羽形片被小圈夹住，尾尖微弯|a narrow feather-shaped strip with a curved tip
e53|drop|三节竹坠|bamboo link earrings|焦糖棕|wood|三节短管以细圈相连，节点可弯折|three short jointed tubes joined by wire rings
e54|drop|几何拼片耳坠|abstract plate drops|珊瑚橘|acetate|半圆和长条错位相接，保留一道细缝|a semicircle and offset bar divided by a thin gap
e55|drop|扇形流苏耳坠|fan tassel drops|孔雀蓝|silk|细丝在半圆框下方散开成弧形|threads spreading in an arc below a half hoop
e56|drop|细链耳骨夹|linked cuff earrings|银灰|silver|一根松弛细链连接耳垂小钉和耳骨环|a fine chain draped between a stud and upper cuff
e57|drop|错位双珠耳坠|offset bead drops|莓粉|glass|两根不同长度的细杆各垂一颗透珠|translucent beads on two staggered pins
e58|drop|鱼尾线坠|fishtail threaders|湖绿|gem|两片窄水滴在下端朝外分开|two slender drops flaring outward at the tips
e59|drop|小镜片耳饰|mirrored discs|银灰|metallic|三枚薄圆片悬在同一串开口环上|three mirrored discs suspended from linked jump rings
e60|drop|方框镂空长坠|open frame drops|栗棕|wood|窄长空框底边镶一条抛光金属片|a slim hollow frame with a polished lower bar
`,
  ],
  [
    'hat',
    '檐帽与礼帽',
    `
h11|sun|平檐船帽|straw boater|浅驼|straw|平顶硬檐，帽墙围深蓝织带|a flat crown and firm brim circled with navy ribbon
h12|sun|卷边牛仔帽|western hat|栗棕|suede|两侧帽檐上卷，帽带穿一枚银扣|upturned sides and a silver hatband buckle
h13|sun|钟形软呢帽|cloche hat|松绿|felt|贴头钟形帽身，左侧短檐压一道折|a fitted bell crown with a folded side brim
h14|sun|圆顶硬礼帽|bowler hat|墨黑|felt|硬挺圆顶和窄卷边檐外缝缎边|a firm dome and satin-bound rolled brim
h15|sun|丝巾系带帽|scarf tie hat|象牙白|rattan|印花带从帽孔穿出，在颈后打长结|a printed tie threaded through eyelets into a back bow
h16|sun|透边度假帽|organza border sunhat|藕粉|organza|宽透光帽檐外缘嵌一圈窄滚边|a translucent flared brim with a narrow bound rim
h17|sun|折檐礼帽|tilted picture hat|藏蓝|felt|一侧大檐折起，在帽墙别一枚花饰|a broad brim turned up beside a corsage
h18|sun|小圆顶草帽|rounded straw hat|蜂蜜黄|straw|细编圆顶，短帽檐边缘留一圈毛边|a close woven dome and frayed short brim
h19|sun|轻钩波浪帽|wavy crochet hat|湖绿|crochet|网眼帽冠向外延伸出波浪形帽檐|open stitches flaring into a rippled brim
h20|sun|网纱头饰帽|veiled fascinator|酒红|net|斜戴小圆帽，短网纱从帽前垂向额角|a tilted disc trailing short netting over one temple
h21|sun|拼带遮阳帽|banded beach hat|杏橙|straw|宽檐由几道深浅交替的编带盘成|a broad spiral of alternating woven bands
h22|sun|折边巴拿马帽|panama hat|象牙白|straw|帽顶向内捏槽，前檐向下弯曲|a center dent above a gently curved front brim
`,
  ],
  [
    'hat',
    '鸭舌帽与渔夫帽',
    `
h23|cap|空顶运动帽|sport visor|雪白|poly|上方敞开，月牙形长檐接弹力后带|an open crown and crescent visor with elastic back strap
h24|cap|网背卡车帽|trucker cap|朱红|mesh|挺括前片与网眼后半片由弧线连接|a structured front panel curving into a mesh back
h25|cap|八片报童帽|newsboy cap|岩灰|herringbone|八片弧裁帽身在顶扣收拢，短檐微翘|eight panels at a top button above a short curved peak
h26|cap|平顶军便帽|cadet cap|橄榄绿|twill|筒形帽墙侧置两只气眼，帽顶平直|a flat cylindrical crown with two side vents
h27|cap|五片露营帽|five-panel camp cap|焦糖棕|ripstop|额前横向宽片，侧片上压一排线|a broad horizontal front with stitched side panels
h28|cap|软梁鸭舌帽|soft peak cap|水洗蓝|denim|帽前轻塌，旧洗弧檐边有细磨痕|a slouchy crown and lightly worn curved bill
h29|cap|短檐骑行帽|cycling cap|钴蓝|cotton|短圆檐翻向上方，中心嵌一条织带|a flipped short visor under a central stripe
h30|cap|绅士前倾帽|flat driving cap|栗棕|tweed|后部贴头，帽冠向前覆住短檐|a fitted back sweeping forward over a narrow bill
h31|cap|双拼长檐帽|two-tone long visor cap|藕粉|cord|帽檐与帽身绒条方向垂直，带撞色包边|a contrast binding and cross-grain corduroy bill
h32|bucket|防雨盆帽|rain bucket hat|蜂蜜黄|nylon|漆光帽身与下垂帽檐接缝热封|a glossy crown and downturned brim with sealed seams
h33|bucket|宽檐徒步帽|hiking bucket hat|浅驼|ripstop|侧檐可用按扣折起，颌下有调节绳|snap-up side brims and a tension cord under the chin
h34|bucket|拼布渔夫帽|patchwork bucket hat|水洗蓝|chambray|深浅拼片沿帽檐错位，保留外露针迹|tonal panels with offset seams and exposed stitching
h35|bucket|羊羔绒盆帽|sherpa bucket hat|象牙白|sherpa|柔软卷毛覆盖整个短檐，帽墙略圆|a rounded crown and short brim covered in curled fleece
h36|bucket|窄檐灯芯绒帽|corduroy bucket hat|酒红|cord|小帽檐斜裁，竖绒条在接缝处转向|a short bias-cut brim turning the direction of the ribs
h37|bucket|束绳防风帽|cinch sun bucket|雾蓝|wind|帽墙中部有横向抽褶，后侧露出绳扣|a gathered mid-crown with a back cord lock
h38|bucket|撞色双面渔帽|reversible bucket|孔雀蓝|canvas|折起前檐露出对比色内里|a folded front revealing the contrasting reverse
`,
  ],
  [
    'hat',
    '无檐帽与针织帽',
    `
h39|beret|刺绣软贝雷|embroidered beret|浅紫|wool|帽缘偏向一侧，针脚在侧边绣出小花|a tilted band with an embroidered side blossom
h40|beret|皮边贝雷帽|bound leather beret|墨黑|leather|圆弧皮片收进窄包边，后方垂短绳|curved panels tucked into a slim band with short back ties
h41|beret|平顶盒帽|pillbox hat|雪白|boucle|矮圆筒斜扣头顶，下缘缝一条细绳|a low tilted cylinder with fine cord edging
h42|beret|画家帽|artist tam|梅紫|felt|宽软圆帽冠在顶端留一根小帽梗|a generous round crown with a tiny central stem
h43|beret|褶裥包头帽|pleated turban|松绿|velvet|帽前两道宽褶扭转交叉在眉心上方|broad folds twisting above the brows
h44|beret|针织蓬贝雷|crochet tam|珊瑚橘|crochet|镂织圆盘从中心放射展开，底边密针收口|an openwork rosette over a tight stitched band
h45|beanie|水手短帽|watch cap|藏蓝|merino|双翻边刚好停在耳朵上方|a doubled cuff sitting just above the ears
h46|beanie|毛球护耳帽|pom earflap hat|银灰|cable|护耳三角下垂两根绳辫，顶端缝绒球|a crown pom and braided cords below ear flaps
h47|beanie|垂坠软帽|slouch beanie|炭灰|cashmere|多余帽身在脑后松垂成两折|excess crown length folded softly at the back
h48|beanie|滑雪提花帽|fair isle beanie|朱红|intarsia|折边上方围一圈雪花形提花图案|a band of knitted snowflakes above the cuff
h49|beanie|猫耳针织帽|pointed ear knit cap|藕粉|mohair|方形帽顶两角微翘，帽檐细罗纹|upturned corners on a square crown with a ribbed band
h50|beanie|户外抓绒软帽|fleece skullcap|橄榄绿|fleece|窄贴头型，扁平接缝沿头顶纵向延伸|a snug dome with flat seams running front to back
`,
  ],
  [
    'hat',
    '发带与丝巾',
    `
h51|band|绞结发箍|knotted headband|钴蓝|satin|宽缎带在头顶交叉出扁平结|wide ribbon crossing in a low central knot
h52|band|细双线发箍|double wire headband|香槟金|gold|两道细弧只在耳后相连|twin arcs joined only behind the ears
h53|band|绒面宽发箍|padded headband|酒红|velvet|圆弧加厚衬垫在两端逐渐变薄|a softly padded arch tapering at the tips
h54|band|运动吸汗带|sport headband|岩灰|terry|宽毛圈带横贴额头，侧面有窄包边|a wide looped strip across the forehead with fine binding
h55|band|绣花三角头巾|embroidered head kerchief|象牙白|eyelet|三角尖端披在后发上，耳后系带|an embroidered point over the hair with ties behind the ears
h56|band|印花包头巾|printed head scarf|藏蓝|batik|大方巾收住发尾，在颈下松系|a printed square enclosing the hair and tied below the chin
h57|band|细钻额链|crystal forehead chain|银灰|gem|发际线前有细链，中央点水滴小晶石|a fine chain across the hairline with a central teardrop
h58|band|发辫发箍|braid headband|栗棕|nappa|三股柔软窄带编成圆辫覆盖发顶|three soft strips plaited over the crown
h59|bow|大号发圈|scrunchie|杏橙|taffeta|宽布包弹力圈在束发处形成放射褶|a gathered fabric ring flaring around the ponytail
h60|bow|短尾纱结|sheer bow clip|浅紫|organza|两层透纱短尾在后脑侧边展开|double translucent loops with short tails behind one ear
h61|bow|细绳缠辫|wrapped ponytail tie|墨黑|suede|一根细绳交叉缠绕发束上段|a narrow cord crisscrossing the upper ponytail
h62|bow|丝巾马尾结|scarf ponytail bow|珊瑚橘|silk|小丝巾包住发根，两端斜向下垂|a folded scarf with two angled tails at the ponytail base
`,
  ],
  [
    'hat',
    '发簪与发夹',
    `
h63|pin|弯月抓夹|crescent claw clip|琥珀|acetate|弧形长齿交错扣住后发|curved interlocking teeth holding up the hair
h64|pin|横条金属夹|barrette|银灰|silver|磨砂长矩形夹水平固定半扎发|a brushed rectangular bar holding a half-up style
h65|pin|流苏步摇|tassel hairpin|香槟金|gold|细簪顶端的三股小链错落垂到耳旁|three tiny chains falling from the pin toward one ear
h66|pin|双排珍珠夹|pearl snap clip|象牙白|pearl|两行圆珠沿三角发夹边缘排列|two pearl rows framing a triangular snap
h67|pin|花瓣盘发梳|floral hair comb|藕粉|glass|密齿小梳的顶端堆叠透色花瓣|translucent petals above close-set comb teeth
h68|pin|斜插木簪|carved hair stick|栗棕|wood|木簪斜穿发髻，末端雕一枚花苞|a diagonal bun stick with a carved bud tip
h69|pin|交叉细夹|crossed bobby pins|墨黑|silver|两支平直细夹在太阳穴旁交叉|two straight pins crossed at one temple
h70|pin|彩蝶发爪|butterfly hair claw|湖绿|acetate|半透明双翅沿发髻两侧展开|translucent wings spanning the sides of a bun
h71|pin|簪花头饰|flower tuck|朱红|silk|一朵绢花连着两片细叶别在耳后|a silk flower with two narrow leaves behind the ear
h72|pin|珐琅发梳|enamel hair slide|松绿|brass|扇形梳背有镶色几何格纹|a fan-shaped comb back with colored inlaid geometry
`,
  ],
  [
    'bag',
    '手提与通勤包',
    `
g13|tote|托盘方底包|square base tote|雾蓝|nappa|底部四角由翻折皮片支起，细提手柔软|folded corner panels under narrow soft handles
g14|tote|抽褶购物袋|ruched shopper|梅紫|nylon|宽提手与袋身一体裁成，袋侧可收紧|cutout handles and adjustable side gathers
g15|tote|梯形通勤包|trapeze work bag|浅驼|leather|硬直顶口配窄双把，两侧耳片向外展开|a straight top with double handles and flared side wings
g16|tote|医生口金包|doctor frame bag|焦糖棕|croc|拱形上盖绕金属口框开合，底部有小脚钉|an arched metal opening over a studded base
g17|tote|编带书袋|woven book tote|橄榄绿|jacquard|厚织带绕过包身两面，在上缘合成提手|sturdy woven straps crossing the face into handles
g18|tote|百褶手提包|pleated carryall|酒红|taffeta|竖褶从宽袋底收进两只细圆环|vertical pleats gathered into twin round handles
g19|tote|结绳网兜|knotted net shopper|象牙白|net|大菱形绳网下有可拆卸布内袋|a removable liner inside wide knotted diamonds
g20|tote|透明果冻包|jelly handbag|湖绿|acetate|透色硬壳内有浅色小袋，提手圆润|a pale pouch visible inside a tinted rigid shell
g21|tote|月牙竹柄包|bamboo handle tote|墨黑|leather|两只节状弯竹把手固定在金属座上|jointed curved bamboo handles in metal mounts
g22|tote|旅行圆筒提包|weekend duffel|藏蓝|canvas|长筒两端缝圆片，贯穿提带在顶部接扣|round end panels and long straps meeting at a top snap
g23|tote|手提小箱包|mini trunk|栗棕|leather|四角包金属护片，窄盖用双锁合起|metal corners and twin locks on a shallow lid
g24|tote|长毛绒方包|plush tote|雪白|sherpa|厚绒覆盖短提手，平整袋面藏暗扣|fuzzy stub handles over a concealed snap
g25|tote|野餐盖篮|lidded picnic basket|蜂蜜黄|rattan|拱把跨过两扇翻盖，前侧皮搭扣|a tall arch over twin lids and a leather tab
g26|tote|半圆手挽包|semicircle handbag|珊瑚橘|suede|平直上沿切出椭圆提孔，底部弧形包边|an oval handle cut into the top above a curved bound base
`,
  ],
  [
    'bag',
    '斜挎与旅行包',
    `
g27|cross|相机小包|camera case bag|栗棕|leather|厚矩形带双向拉链，边缘压立体圆绳|double zips on a boxy shape with rounded piping
g28|cross|马鞍斜挎包|saddle bag|焦糖棕|suede|半圆翻盖下垂窄皮舌，中部扣黄铜钉|a rounded flap with a narrow tab on a brass stud
g29|cross|手机挂包|phone sling|莓粉|nappa|竖版小袋仅比手机略宽，背面有两道卡槽|a vertical phone pocket with twin back card slots
g30|cross|扁平旅行包|travel organizer|炭灰|nylon|扁方形外层叠三道拉链，织带可调节|three stacked front zips on a flat square body
g31|cross|圆饼斜挎包|drum crossbody|杏橙|rattan|圆盘编面围窄皮边，拉链沿外弧线延伸|a woven disc with leather rim and curved zipper
g32|cross|拼色邮筒包|postbox bag|朱红|leather|拱顶下有矩形投口式搭盖与金属旋扣|a domed top over a narrow flap with turn lock
g33|cross|胸前小挎包|chest sling|橄榄绿|ripstop|短肩带将斜拉链小包固定在胸前|a diagonal zip pouch riding high on a short sling
g34|cross|多袋工装挎包|utility crossbody|岩灰|cordura|主袋外挂小方袋，侧面缝织带挂环|an exterior box pocket and a side webbing loop
g35|cross|链带小钱包|wallet on chain|银灰|metallic|折叠薄钱包两侧穿细链，翻盖呈短尖角|a slim folded wallet with chain loops and pointed flap
g36|cross|风琴翻盖包|accordion flap bag|松绿|leather|侧面三道折格在包盖下合拢|three bellows compartments tucked under the flap
g37|cross|抽绳相机袋|cinch lens pouch|藏蓝|nylon|圆柱小袋上缘收口，配两色攀绳带|a cinch-top cylinder suspended from climbing cord
g38|cross|透明珠串方包|clear bead crossbody|雾蓝|glass|串珠拼成有空隙的方袋，斜带由同色珠串接|a boxy lattice bag with a matching beaded strap
g39|cross|细流苏斜挎包|long fringe sling|浅驼|suede|前袋下接齐长细条流苏，行走时向侧面摆动|long narrow fringe extending below the front pouch
g40|cross|细长法棍挎包|horizontal sling purse|藕粉|patent|横向长包配细长斜带，两端圆头铆钉收边|an elongated bag with a fine sling and domed side studs
`,
  ],
  [
    'bag',
    '肩背包与束口袋',
    `
g41|baguette|圆环肩包|ring shoulder bag|墨黑|patent|带根两侧有大圆环，包身短而扁|oversized rings connecting a short flat bag to its strap
g42|baguette|云朵褶肩包|cloud shoulder pouch|象牙白|nappa|软皮在顶部收成密褶，肩带打结|a gathered soft opening and knotted handle
g43|baguette|编革腋下包|woven leather baguette|焦糖棕|leather|宽条交错编出蓬松小格，手柄窄圆|wide interwoven strips under a round handle
g44|baguette|机车拉链包|moto shoulder bag|银灰|metallic|斜向前袋拉链垂两根皮条，边角带铆钉|a diagonal zip with double tabs and corner studs
g45|baguette|马蹄弧肩包|horseshoe bag|栗棕|suede|两侧向上延伸成一体肩带，中间内弧下垂|integrated strap extensions over a deep curved center
g46|baguette|褶皱绒肩包|corded velvet pouch|梅紫|velvet|短肩带下有抽绳皱褶，侧面垂细绳|a ruched body below a short strap with side cords
g47|baguette|信封肩包|foldover shoulder bag|松绿|croc|长翻盖对折覆盖包面，金属条压住底边|a folded flap with a metal bar at its edge
g48|baguette|拉菲草腋下包|raffia shoulder bag|浅驼|straw|紧编椭圆包身搭配深色细皮肩带|a densely woven oval on a dark slim strap
g49|bucket|编绒水桶包|crochet bucket bag|湖绿|crochet|桶身拼成几何网眼，绳口饰绒球|a geometric mesh cylinder with pompom ties
g50|bucket|圆底小花篮|basket purse|杏橙|rattan|窄圆底向上扩口，一只硬提手跨在上方|a flared basket beneath a rigid arched handle
g51|bucket|缎绳福袋|satin knot pouch|朱红|brocade|圆鼓袋口抽绳两端饰短穗，底部绣花|short tassels at the gathered top and a floral base
g52|bucket|拼袋束口包|pocket bucket bag|水洗蓝|denim|两个贴袋绕过侧面，深色绳从铜眼穿出|wraparound patch pockets and a dark cord in brass eyelets
g53|bucket|束带皮桶包|belted bucket bag|酒红|leather|皮带穿过侧袢收紧桶身，提手可拆卸|a removable handle and belt passing through side keepers
g54|bucket|抽绳羽绒袋|padded drawstring bag|雾蓝|puffer|大块绗缝沿圆底上升，细绳扣在一侧|broad padded channels rising from a round base
`,
  ],
  [
    'bag',
    '晚宴包与手拿包',
    `
g55|clutch|贝壳口金包|shell clutch|象牙白|pearl|扇形硬壳沿凸棱点缀细珠，顶部小球开合|a ridged fan with pearl accents and a ball clasp
g56|clutch|水晶盒手包|crystal box clutch|银灰|gem|矩形硬壳四周嵌碎晶，抬起顶扣开盖|a rectangular crystal border around a lift clasp
g57|clutch|珍珠串手挽袋|pearl wristlet|雪白|bead|短珠串绕过手腕，扁袋低垂|a flat pouch hanging from a short beaded wrist loop
g58|clutch|折纸晚宴包|origami clutch|香槟金|metallic|三角折面在正中咬合，侧边嵌细链|interlocking triangular folds and a fine side chain
g59|clutch|缎面云褶包|satin knot clutch|藕粉|satin|软缎从两端向中间收束成扭结|draped ends drawn into a central twist
g60|clutch|手腕皮带包|strap clutch|墨黑|nappa|手掌从宽皮带下穿过，袋口拉链隐在侧面|a wide hand strap and concealed side zipper
g61|clutch|细网晚装包|mesh evening purse|琥珀|brass|金属小环垂成柔软弧形，顶部有短把|fine metal rings draped beneath a stub handle
g62|clutch|书封手包|book clutch|藏蓝|velvet|硬书脊状侧边，封面压金线框|a rigid spine with a fine gilded border on the face
g63|clutch|窄筒手拿包|tube clutch|孔雀蓝|patent|窄长筒的两端镶抛光圆盖|a slim cylinder capped by polished ends
g64|clutch|绒花手包|rosette evening bag|酒红|taffeta|大花瓣绕成螺旋覆盖圆形包面|spiraling petals covering a round pouch
g65|clutch|中式刺绣荷包|embroidered evening pouch|松绿|silk|双面缎绣沿弧边压绳，一角垂流苏|corded curved edges and a tassel beside silk embroidery
g66|clutch|牛皮信封袋|document clutch|焦糖棕|leather|大号平口袋正面设绕绳扣，边缘外露缉线|a broad envelope with string fastener and exposed stitching
g67|clutch|透明圆球包|orb minaudière|浅紫|acetate|透明球壳沿中央金色环开合|a translucent sphere split by a gilt ring
g68|clutch|羽饰小手包|plume clutch|杏橙|organza|细软羽形飘饰覆盖下半部，上缘缀细钻|soft wispy trim below a crystal-edged top
`,
  ],
  [
    'belt',
    '腰带与腰包',
    `
l09|belt|双环织带|double ring web belt|橄榄绿|canvas|平织带穿过两只圆环折回，带尾直垂|flat webbing turned through two rings with a hanging tail
l10|belt|西部花扣皮带|western buckle belt|焦糖棕|leather|椭圆金属扣浮雕植物纹，尾端镶护角|an embossed oval buckle and metal tip
l11|belt|穿孔宽皮带|eyelet belt|墨黑|nappa|两排大气眼沿宽带等距排列|two aligned rows of oversized grommets
l12|belt|玳瑁弯扣带|tortoiseshell buckle belt|琥珀|acetate|琥珀纹半圆大扣接宽幅弹力带|a mottled semicircle clasp on wide elastic
l13|belt|滚轮扣牛皮带|roller buckle belt|栗棕|leather|滚筒方扣压住厚带，切边打磨圆润|thick rounded edges under a square roller
l14|belt|蝴蝶搭扣细带|bow clasp belt|藕粉|patent|小巧金属蝴蝶结锁住镜面细带|a tiny metal bow clasp on a glossy strip
l15|belt|多圈缠腰带|wraparound strap belt|炭灰|suede|窄绒带绕腰两周，末端穿进细长扣|a twice-wrapped strap through an elongated buckle
l16|belt|快拆工装带|utility web belt|岩灰|cordura|插扣两侧缝短挂环，带尾用松紧圈固定|short gear loops and an elastic keeper beside a side-release buckle
l17|belt|扣袋腰带|belt purse|酒红|croc|窄带一侧穿入包盖带按扣的小扁袋|a flat snap pouch threaded onto one side
l18|belt|骑行腰包|cycling waist pack|钴蓝|nylon|弧形拉链袋贴着腰侧，弹力带后扣|a curved zipped side pouch with a back fastener
l19|belt|螺旋绳腰带|twist cord belt|象牙白|cotton|圆绳在侧腰盘结，两头包金属套|twisted rope knotted at the side with capped tips
l20|belt|丝绒钻扣带|crystal buckle belt|梅紫|velvet|一圈小方晶围住椭圆扣，绒带纤细|square crystals bordering an oval on a slim ribbon
`,
  ],
  [
    'belt',
    '腰封与系带',
    `
l21|sash|前系宽腰封|wrap obi belt|墨黑|leather|宽腹片向两侧变窄，在正前方打结|a broad front tapering into narrow center ties
l22|sash|褶裥礼服腰封|pleated cummerbund|酒红|satin|四道水平宽褶顺着腰线叠起|four broad horizontal pleats at the waist
l23|sash|交叉系绳腰封|lace-up waist cincher|栗棕|suede|两列小孔穿入交叉绳，弧形边沿收腰|crossed cords threaded through two rows on curved panels
l24|sash|下摆荷叶腰封|peplum sash|象牙白|taffeta|宽带下缘接斜裁荷叶，后方暗扣闭合|a bias-cut flounce below a band with a hidden back snap
l25|sash|飘带花腰封|rosette sash|朱红|organza|侧腰立体花结下垂两条透光飘带|a side flower with two floating transparent tails
l26|sash|盘扣缎腰带|frog clasp sash|藏蓝|silk|缎带中央横扣一对细盘结|a paired knot fastening across the center
l27|sash|编花长腰绳|macramé wrap belt|浅驼|hemp|扁结连成宽条，尾端散开长须|flat knots forming a wide band with loose fringed ends
l28|sash|绗线弧形腰封|stitched contoured sash|水洗蓝|denim|上下边缘微弯，中间有放射状明线|slight curves above and below radial topstitching
l29|sash|宽幅蝴蝶结带|statement bow sash|藕粉|duchesse|后腰硬挺大蝴蝶结，两片尾端呈燕尾|a crisp back bow with swallowtail ends
l30|sash|民族织纹腰封|woven motif sash|珊瑚橘|jacquard|两道几何锯齿夹窄横纹，边缘压线|two geometric zigzags framing a narrow stitched stripe
`,
  ],
  [
    'belt',
    '腰链与腰饰',
    `
l31|chain|圆片腰链|coin belt|香槟金|brass|相互覆盖的小圆片垂到一侧胯骨|overlapping discs draped toward one hip
l32|chain|珠串细腰链|pearl strand belt|象牙白|pearl|三道小珠由侧边花扣聚拢|three strands gathered at a floral side clasp
l33|chain|晶石垂坠腰链|gem drop belt|湖绿|gem|中央椭圆石下悬一颗小水滴|a teardrop pendant beneath an oval center stone
l34|chain|粗链节腰带|chunky curb belt|银灰|silver|扁粗链节贴腰，侧边露出一小段延长链|broad curb links with a short side extension
l35|chain|细蛇骨腰链|snake chain belt|香槟金|gold|光滑细链环腰一周，收在小滑扣处|a smooth narrow loop with a tiny sliding lock
l36|chain|串珠网腰饰|beaded mesh belt|墨黑|bead|菱形小珠网从细带向下垂三行|three rows of beaded diamonds hanging from a narrow band
l37|chain|双扣吊链|clip-on hip chain|银灰|silver|短链两端用小钩扣在同侧两个裤袢上|a short link between two belt loops on one side
l38|chain|贝片腰链|shell belt|雪白|pearl|扁圆贝片相隔穿在两股绳之间|flat shell discs spaced between paired cords
l39|chain|花叶腰饰|vine belt|橄榄绿|gold|一串金属镂空叶片从腰侧向正中逐渐变大|openwork leaves widening toward the center
l40|chain|木环腰带|wood ring belt|焦糖棕|wood|宽圆木环用短皮条连接成松弧|wide rings joined by short leather tabs in a low curve
`,
  ],
]
