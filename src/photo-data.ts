// Fixed IDs make the cards addressable across releases. The final three
// numbers are the position and softness of the key, or framing coordinates.
export const plates: { kind: 'light' | 'camera' | 'style'; group: string; rows: string }[] = []
plates.push({
  kind: 'light',
  group: '窗边自然光',
  rows: `
001|北窗慢调|1|window|window 15 37 84|north window light, soft falloff|宽大的北窗从左侧送入漫射光，近窗侧肤色透亮，远侧脸颊自然过渡到浅灰|a broad north window at left gives luminous skin near the pane and a gradual falloff to pale gray on the far cheek
002|一线侧窗|1|steel|pane 92 47 21|narrow window key, dark wall|从右边半开的窄窗引入细长光束，鼻梁和锁骨受光，墙面暗两档|a narrow open window on the right lights the nose bridge and collarbone against a wall two stops darker
003|纱帘包裹|1|ivory|window 27 15 96|sheer curtain diffusion|白纱帘从左前方扩散日光，双眼有宽窗形高光，阴影保留皮肤纹理|white sheers diffuse daylight from front left with broad window catchlights and visible texture in shadow
004|格窗地影|0|parchment|grid 11 23 37|window grid shadows|左上日光透过格窗，窗格影子落在地面和背墙，眼周接到干净散光|sun through a lattice at upper left projects a grid on floor and wall with clean ambient fill around the eyes
005|百叶光带|3|cane|blinds 84 20 16|venetian blind light bands|右上斜阳穿过百叶窗，在肩部与墙上投出等距明暗条纹，眼睛停在亮带内|hard sun from upper right cuts evenly spaced blind shadows across shoulders and wall with the eyes inside one bright band
006|天井直落|4|mist|butterfly 48 4 76|courtyard skylight, overhead fill|狭长天井把阴天光引到正上方，头发和肩线略亮，浅色地面回填下颌|an open courtyard channels overcast light straight down onto hair and shoulders with pale ground bounce under the jaw
007|窗外树影|5|fern|leaf 22 13 62|filtered foliage, window highlights|窗外枝叶滤去左侧大部分直光，细碎叶影停在衣袖与背景，面部亮度均匀|foliage outside the left window leaves broken shade across sleeves and background while keeping facial exposure even
008|背窗反射板|1|pearl|bounce 79 28 78|backlit window, white reflector|靠右后窗形成柔白轮廓，用镜头下方白板托亮眼窝，窗框仍有轮廓|a rear-right window traces a pale rim while a white card below the lens lifts the eyes and retains window detail
009|傍晚窗台反光|5|horizon|window 87 69 44|evening sill bounce|低位暖光先落在右边窗台，再向上柔和地照亮下颌，额头留下冷色天光|low warm sun bounces upward from the right sill to the jaw beneath cool skylight on the forehead
010|雨窗银边|4|cool|rain 19 35 89|rain-streaked window, silver rim|雨天大窗在左后方勾出银灰发边，水珠高光柔散，近侧用室内墙面补光|a rainy window at back left rims hair in silver with soft droplet highlights and indoor wall fill
`,
})
plates.push({
  kind: 'light',
  group: '晴日与薄云',
  rows: `
011|晨光过肩|0|dawn|sun 8 45 34|early shoulder rim|太阳刚从左后方越过肩线，边缘泛暖，正面仍由清冷天光照亮|early sun skims the left shoulder from behind with a warm rim over a cool sky-lit face
012|午间檐下|3|sand|shade 88 9 22|open shade, midday sun|站在屋檐阴影与正午强光的交界，身上接到天光，远处日照区明亮而有细节|open shade beneath an eave meets midday sun with skylight on the subject and retained detail in the bright distance
013|云隙追光|4|ocean|beam 26 4 38|sunbreak, cloud shadow|薄云左上方的缺口投下一束光，主体比周围地面亮一档，云影过渡自然|a break in cloud at upper left lights the subject a stop above the ground with a gradual cloud-shadow edge
014|正午顶光|3|cobalt|hard 47 3 9|noon light, tight shadows|正午太阳垂直照亮头顶与肩部，足下阴影短而实，用白色铺地反射到眉骨|vertical noon sun lights crown and shoulders with compact foot shadows and white paving fill below the brow
015|逆向透云|4|pearl|halo 59 13 91|clouded backlight|背后高处的薄云遮住太阳，头发周围只有宽而淡的乳白光晕，正面接到环境反射|thin cloud hides the high rear sun leaving a broad milky halo around hair with soft reflected front light
016|海风冷暖|0|island|bounce 12 19 55|seaside sun, aqua fill|左侧暖阳照亮受光面，背阴面由浅海水色托亮，肤色仍保持自然|warm direct sun from left meets shallow turquoise bounce in shadow while skin stays neutral
017|骤雨初晴|0|water|rain 79 15 37|post-rain glints|雨后斜阳从右后方扫过湿地，水珠形成细小亮点，面部靠开阔天空补光|rear-right sun catches droplets on wet paving after rain with open sky fill on the face
018|薄雾散射|4|mist|glow 33 24 95|mist diffusion|雾气把晨光扩成左上大片亮区，近处衣料边缘清楚，远景逐层降低反差|mist spreads the morning key into a broad upper-left glow with crisp near fabric and layered low-contrast distance
019|山脊高光|3|ice|rim 94 22 17|high-altitude rim light|山地日光从右后斜切，外套边缘明亮，背阴侧用蓝天轻填，远山曝光略低|high-altitude sun cuts a sharp rim from back right with blue sky fill and slightly darker ridges
020|云层大柔箱|4|silver|soft 50 15 100|flat cloudbox lighting|厚云形成覆盖整片天空的柔光源，面部几乎无硬影，衣服折痕靠细微明暗区分|thick cloud becomes a full-sky softbox with barely visible face shadows and gentle tonal separation in folds
`,
})
plates.push({
  kind: 'light',
  group: '日落与蓝调',
  rows: `
021|逆光发丝|5|sunset|rim 14 45 40|golden hair rim|落日在人物左后方，碎发带细金边，前方浅灰反光板提亮眼睛，远处压暗|setting sun behind the left shoulder outlines stray hair in gold with a pale gray eye fill
022|暮光半面|5|maple|split 96 48 26|horizontal sunset split|低位落日从正右侧照来，面部沿鼻梁分成暖亮与冷暗两半，保留暗侧眼神|low right sunset divides the face along the nose into warm light and cool shade with a readable far eye
023|长影斜穿|3|ochre|slash 7 35 12|long diagonal shadows|左侧低阳穿过建筑缺口，斜影越过地面与衣角，轮廓投影方向保持一致|low sun through a gap at left draws long diagonal ground shadows continuing over the hem
024|暮色路灯|2|harbor|lamp 82 20 56|blue hour, sodium lamp|蓝调时刻以天空为冷色底光，右上方初亮路灯加一层琥珀色轮廓，灯芯不过曝|cool blue-hour sky fill with an amber streetlamp rim from upper right and detail in the lamp core
025|晚霞漫反射|5|dawn|bounce 65 65 81|pink sky bounce|落日已经降到地平线下，正面接到粉色天空漫光，地面反射轻轻提亮下巴|the sun below the horizon leaves pink sky fill across the face with faint ground bounce under the chin
026|剪影留边|5|rust|halo 48 43 31|sunset silhouette|太阳藏在头部后方，身体形成清楚剪影，只给手指和发尾留一线暖边|the sun hidden behind the head produces a defined silhouette with thin warm edges on fingers and hair
027|海面光路|5|horizon|sun 75 56 45|water path, rim light|太阳贴近右侧水线，水上亮带延伸到近处，衣摆和下颌接到不均匀反光|sun near the right waterline makes a bright path toward the lens and rippled bounce under jaw and hem
028|城楼余辉|2|twilight|city 21 53 60|twilight city fill|左侧玻璃楼反射最后一缕夕光，正面偏暖，身后楼灯在紫蓝暗部中亮起|the final reflection from left-hand glass warms the face against building lights in violet twilight
029|山谷日出雾|5|honey|beam 82 24 61|golden rays through mist|右后晨光在谷雾中形成几道宽光束，肩线穿过较亮一束，脸部由雾气漫反射|rear-right dawn forms broad shafts in valley mist with one crossing the shoulder and diffused facial fill
030|薄暮冷发光|2|navy|halo 26 6 72|blue dusk rim, warm fill|冷色暮空从左上方打亮发顶，镜头下方一盏小暖灯补到嘴角，背景保持深蓝|cool dusk light rims the crown from upper left while a low warm practical lifts the lips against deep blue
`,
})
plates.push({
  kind: 'light',
  group: '人像布光',
  rows: `
031|伦勃朗三角|1|amber|triangle 14 17 31|Rembrandt triangle, dark fill|主灯位于左前上方约四十五度，鼻影与颊影相接，在右眼下留一小块三角亮区|a raised key forty-five degrees left joins nose and cheek shadows around a small triangle below the right eye
032|蝴蝶鼻影|1|soft|butterfly 49 7 54|butterfly portrait lighting|主灯沿镜头轴线上移，在鼻下留一小块对称蝶形影，眼睛里只有上方一处高光|an elevated on-axis key creates a symmetrical butterfly shadow below the nose and a high catchlight
033|环形短鼻影|1|cream|soft 29 22 49|loop portrait lighting|柔光灯略高于眼睛，位于镜头左侧三十度，鼻影斜向右下且与颊影分开|a soft key just above eye level thirty degrees left produces a short loop shadow clear of the cheek
034|分割侧光|3|noir|split 3 43 11|split portrait, negative fill|单灯在面部左侧九十度，明暗分界穿过鼻梁中心，右边黑旗收掉墙面反光|a single light ninety degrees left splits the face at the nose with black flags suppressing right wall bounce
035|窄面塑形|1|clay|triangle 87 26 46|short lighting, cheek contour|让主光照向转离镜头的窄侧脸颊，靠镜头一侧逐渐变暗，颧骨保持明晰|short lighting on the cheek turned away from camera lets the broad near cheek fall into smooth shade
036|宽面柔光|1|pearl|soft 19 46 87|broad portrait light|近镜头一侧脸颊朝向大柔光箱，远侧轻微收暗，眼下阴影由白板托起|the near cheek faces a broad softbox with white card fill below the eyes and gentle far-side falloff
037|贝壳双柔光|1|ivory|bounce 46 6 93|clamshell beauty light|正上方大柔光箱搭配下方白反光板，瞳孔保留上下两点反光，鼻影轻而短|an overhead softbox and lower white reflector leave twin catchlights and a short soft nose shadow
038|单灯雕刻|3|carbon|spot 82 9 18|hard key, sculpted cheeks|右上方小型硬灯照亮眉弓和颧骨，左边用黑板吸光，唇部明暗分界利落|a small hard upper-right key models brow and cheekbones with negative fill preserving sharp lip shadows
039|近灯快速衰减|1|cane|soft 74 39 67|close key, rapid falloff|大灯贴近右前脸部，眼睛与面颊受光柔和，离开灯面的肩膀与背景快速变暗|a close large key at front right softly lights eyes and cheeks before falling quickly across shoulder and background
040|双侧窄轮廓|2|steel|rim 93 33 32|twin strip rims|两支窄条灯各在后侧四十五度，沿手臂和发际线勾边，正面只保留弱柔光|twin strip lights at rear diagonals trace arms and hairline over faint frontal diffusion
`,
})
plates.push({
  kind: 'light',
  group: '影棚控光',
  rows: `
041|无影白棚|4|chalk|soft 39 12 99|high key, white sweep|两只大型柔光箱从前方交叉照亮，白背景独立提亮半档，脚下保留轻薄接触影|two large crossed front softboxes and a white background half a stop brighter preserve a faint foot shadow
042|黑棚切边|2|carbon|rim 5 31 13|black studio, strip light|左后窄灯只落在外轮廓，镜头右侧黑旗切掉杂光，暗衣与黑背景之间留一线灰|a rear-left strip isolates the outline while right flags preserve a thin gray separation from the black backdrop
043|圆斑追灯|3|gold|spot 78 2 25|circular spotlight, falloff|高位聚光灯在背景画出边缘可见的圆斑，人物站在光斑前沿，面部另有柔和补光|a raised spotlight defines a circle behind the subject at the front edge of the pool with separate facial fill
044|斜缝硬光|3|carmine|slash 13 6 7|slit gobo, sharp beam|左上方灯口夹两块遮扉，让一条斜亮带跨过眼睛与肩线，其余区域压暗两档|barn doors form a diagonal slit from upper left across eyes and shoulders with surrounding tones two stops lower
045|美人碟直射|3|silver|butterfly 56 12 29|beauty dish, focused glare|裸美人碟在镜头上方略偏右，面部亮区集中，颧骨高光干净，唇边保留小阴影|a bare beauty dish above and right of the lens concentrates cheek highlights and leaves a small lip shadow
046|环灯平面|1|pastel|ring 49 38 66|ring light, circular catchlights|环形灯与镜头同轴，在双眼形成完整细环，面部阴影均匀退到下颌线外|an on-axis ring light gives fine circular catchlights and soft shadows beyond the jawline
047|左右交叉柔箱|1|mint|split 77 36 83|crossed softboxes, fabric detail|右前方长柔箱照亮全身，左后方柔箱低一档，交叉光让衣料褶皱更清楚|a tall front-right softbox crosses a weaker rear-left source to reveal garment folds from head to toe
048|背景渐变灯|1|lilac|glow 88 74 81|gradient background lighting|正面大灯保持肤色均匀，另用低位右灯照背景，形成从右下到左上的浅紫渐变|even frontal skin light with a low right background lamp producing a diagonal lilac gradient
049|蜂巢束光|3|plum|beam 24 12 15|gridded key, controlled spill|蜂巢灯从左上方只照到脸和领口，肩外背景迅速收暗，头发边缘留薄反光|a gridded upper-left key isolates face and collar with fast falloff behind shoulders and a thin hair reflection
050|透射伞大面光|4|mist|soft 12 63 90|shoot-through umbrella|柔光伞在左前方与眼睛同高，光线向周围铺开，背景只比人物暗半档|a shoot-through umbrella at eye level to front left spills softly onto a background half a stop below the subject
`,
})
plates.push({
  kind: 'light',
  group: '生活实景灯',
  rows: `
051|床边阅读灯|2|honey|lamp 84 59 47|bedside reading lamp|右侧低位布罩灯照到脸颊与手背，光线止于床头附近，房间远端沉入暖褐色|a low shaded lamp at right warms cheek and hands before fading at the headboard into deep brown
052|烛火跳动|2|amber|candle 22 78 24|candlelight, amber chin fill|左下方单支蜡烛轻微照亮下颌与指尖，眼中反射一点暖火，背景保持深暗|one candle low left warms chin and fingertips with a pinprick reflection in the eyes against darkness
053|梳妆镜灯列|1|soft|ring 67 26 72|vanity bulbs, soft eye fill|梳妆镜两侧乳白灯泡均匀补亮眼窝，瞳孔里有一列小亮点，肩后保留暖暗部|frosted vanity bulbs fill the eyes from both sides with tiny aligned reflections and warm shade behind shoulders
054|餐桌下照灯|2|rust|spot 44 3 39|dining pendant, warm tabletop|一盏吊灯从餐桌上方落下窄光池，桌面反射照亮下半张脸，身后轮廓较暗|a pendant pools light over the dining table with tabletop bounce beneath the face and a dark outline behind
055|冰箱门冷白|2|ice|pane 6 53 48|refrigerator spill, cool white|左侧柜门内的冷白灯照出面部侧线，厨房其余光源很弱，近处金属边缘反射清楚|cold light from an open refrigerator at left defines the profile and catches near metal against a dim kitchen
056|客厅屏幕光|2|indigo|low 55 69 80|TV glow, low blue key|偏下方大屏幕打出柔蓝面光，鼻下阴影很淡，身后小台灯提供一点暖色分离|a low screen spreads blue light over the face with soft nose shadows and a warm lamp separating the background
057|走廊灯缝|2|cane|slash 95 47 7|door crack, warm spill|半掩门外透入的暖光切过右侧脸颊和手指，房间其余位置保持深褐层次|warm light through a door crack crosses the right cheek and fingers against layered brown shade
058|顶棚反弹|4|ivory|bounce 56 4 98|ceiling bounce, even falloff|光源先打白色天花板再漫反射下来，桌面与面部亮度接近，墙上无硬投影|bounced light from a white ceiling balances tabletop and face without hard wall shadows
059|壁炉余火|2|maple|low 17 83 67|fireplace glow, low side light|壁炉余火在左侧低处照亮衣物褶皱，靠火一侧泛暖，靠窗一侧带细冷边|low embers at left paint warm garment folds with a cool narrow edge toward the window
060|衣柜感应灯|1|parchment|tube 89 23 59|closet strip, overhead accent|右上方衣柜内嵌灯带斜照织物，衣架与衣领之间有柔和遮光，远墙稍暗|an upper-right closet strip rakes fabric with soft occlusion between hangers and collars against a dim wall
`,
})
plates.push({
  kind: 'light',
  group: '夜街与霓虹',
  rows: `
061|双招牌夹光|2|neon|neon 14 31 37|pink cyan neon split|左边品红招牌和右边青蓝灯箱夹出双侧边光，额头与鼻梁保留中性肤色|magenta signs at left and cyan panels at right edge both sides while forehead and nose remain neutral
062|路口信号灯|2|ruby|night 85 27 26|traffic signal, red spill|路口红灯从右上方轻染发梢，前方商铺白光照亮面部，背景车灯化成小点|a red signal tints hair from upper right with frontal shop light and pinpoint headlights in the distance
063|便利店门光|2|harbor|window 21 39 79|convenience store doorway|明亮商店入口向左前方投出大片冷白光，眼中有矩形反射，门外街面自然压暗|a broad cool storefront key from front left leaves rectangular catchlights against the darker street
064|隧道钠灯|2|gold|lamp 51 5 32|sodium tunnel lamps|隧道上方暖黄灯沿道路重复排列，最近一盏照亮头顶，肩背落入连续明暗带|repeating amber tunnel lamps put the nearest pool on the crown and bands of shade across the shoulders
065|雨地招牌倒影|2|club|rain 64 87 51|rain reflections, colored underlight|湿路反射从下方给衣摆补上蓝紫色，远处路灯以白光柔和照亮轮廓|wet asphalt reflects violet underlight onto the hem beneath a pale distant streetlamp rim
066|车灯擦边|2|steel|flash 4 64 17|passing headlights, edge light|左侧经过的车灯横扫手臂外侧，身后短暂留下一束白光，面部仍由环境光照亮|passing headlights from lower left graze the arm with a white streak behind the ambient-lit face
067|地铁站冷排灯|2|cool|tube 61 4 79|platform strip lights|站台顶部长条灯均匀照亮发顶与两肩，皮肤偏中性，远端有细长冷色反光|overhead platform strips spread even light over hair and shoulders with neutral skin and cool distant reflections
068|门廊红纸灯|2|lava|lamp 18 27 57|red lantern, porch shadow|左边纸灯笼透出柔和橙红色，照亮近处耳侧和肩头，门廊深处只保留轮廓|a paper lantern at left warms the ear and shoulder in orange-red above a silhouetted porch recess
069|灯箱贴脸光|2|cyan|pane 88 40 71|illuminated poster side light|右侧高亮广告灯箱提供宽大青色反射，靠镜头一侧用微弱白光校正肤色|a tall poster panel at right gives broad cyan reflections balanced by faint white fill on the near cheek
070|高架夜色|2|navy|city 9 63 43|overpass blue shadows|桥下环境光偏深蓝，侧面桥洞引入冷白窄光，远处橙色车灯保持小而分散|deep blue overpass shade meets a narrow side opening of white light and scattered orange headlights
`,
})
plates.push({
  kind: 'light',
  group: '闪光与抓拍',
  rows: `
071|口袋机直闪|3|silver|flash 49 35 13|compact direct flash|小型机顶闪光灯沿镜头正面照亮五官，鼻侧与下巴有很短的硬影，背景自然暗下|a compact on-camera flash creates short hard shadows beside the nose and chin against a naturally darker background
072|日间压光|3|ocean|hard 34 22 27|daylight fill flash|晴天把背景曝光压低一档，用略高于镜头的闪光补亮眼神，保留太阳原有投影|hold sunny surroundings one stop low and lift the eyes with near-axis flash while retaining the sun shadow
073|侧墙跳闪|1|cream|bounce 94 30 87|side wall bounce flash|闪光灯朝右边白墙反射回来，面部形成大面积柔光，衣服与墙面之间有浅淡阴影|flash bounced off a white wall at right gives broad facial light and a faint shadow behind clothing
074|慢门后帘|2|neon|flash 83 17 31|rear curtain flash, motion trails|夜景用慢门保留背景移动灯轨，曝光结束时正面闪光凝住清晰动作边缘|a slow night exposure retains trails behind motion while a rear-curtain flash freezes its final edge
075|跳灯配暖顶光|1|honey|bounce 33 3 74|warm gel, ceiling bounce|闪光加淡橙滤片打向天花板，与室内暖灯保持接近色温，眼窝仅略暗|light amber gel on a ceiling bounce matches warm practicals with a slight shadow in the eye sockets
076|离机低功率|1|window|soft 24 29 73|subtle off-camera flash|离机灯从左前方低功率补光，比环境主光低一档半，瞳孔出现细小反射|low-power off-camera fill at front left stays one and a half stops below ambient with a small catchlight
077|雨滴冻结|2|cool|rain 92 45 19|back flash, frozen droplets|闪光灯藏在右后，短促逆光冻结雨滴，前面用街灯保持肤色和衣料层次|a brief rear-right flash freezes raindrops while street light preserves skin and textile detail in front
078|夜店拖影|2|club|neon 51 44 23|dragged shutter, direct flash|正面闪光定格面部，曝光余时稍微转动镜头，紫蓝灯光在背景形成短弧|frontal flash holds the face sharp as gentle camera rotation draws short arcs of blue and violet behind
079|焦点硬闪|3|carmine|spot 72 14 11|snooted flash, dark edges|右上离机闪配束光筒，只点亮眼睛与衣领区域，外围阴影平稳过渡到暗红|a snooted upper-right flash isolates eyes and collar with outer shadows fading into dark red
080|逆日补眼光|0|horizon|rim 77 14 42|sun rim, on-axis fill|太阳在右肩后提供真实轮廓，用镜头正面弱闪抬高眼周亮度，避免双重投影|sun behind the right shoulder supplies the rim with a faint on-axis flash to lift eyes without a second shadow
`,
})
plates.push({
  kind: 'light',
  group: '质地表现',
  rows: `
081|缎面长高光|1|plum|tube 14 45 66|satin strip reflection|左侧长条柔光灯与面料近乎平行，在丝缎起伏处形成宽窄变化的连续亮带|a long soft strip nearly parallel to satin at left draws a continuous highlight tapering over each fold
082|粗呢掠光|3|sepia|hard 98 37 23|raking textile light|右边小灯贴近织物表面斜照，细小纤维投出极短阴影，正面补光弱一档|a small grazing light at right reveals tiny fiber shadows in wool with frontal fill one stop lower
083|皮革柔反射|1|cane|pane 23 61 72|leather, broad reflection|左侧矩形反光板在皮革弧面形成一条宽反射，深色部分保留皮纹与缝线|a large rectangular card at left makes one broad reflection over curved leather while retaining grain and seams
084|刺绣侧逆光|5|gold|rim 79 35 38|embroidery back rake|暖色窄灯从右后贴近绣线斜照，金属丝在转折处发亮，底布色泽稳定|a warm narrow back rake from right picks out bends in metallic embroidery while the base fabric stays true
085|薄纱透射|1|pearl|halo 32 22 83|gauze transmission|柔光源置于左后方，光线穿过薄纱外层，重叠褶边逐层变深，前侧白板提亮|a diffused rear-left source passes through gauze with layered hems growing darker above faint frontal bounce
086|绒面方向光|1|ruby|soft 85 7 58|velvet nap, directional key|高位侧灯顺着绒毛方向照亮面料，反向折面保持深色，用小面积边光勾出外轮廓|a high side key follows velvet nap into dark reverse folds with a small edge light defining the outline
087|金属双边线|3|slate|split 8 54 19|metal edge cards|两侧白条反光板在金属扣件上形成两道细白边，中间竖黑卡压住大块炫光|white strips on both sides trace paired lines on metal fasteners with a black card controlling central glare
088|湿面星点|0|water|glow 25 11 29|specular water beads|左上小光源让水珠亮成细碎白点，周围漫射光维持衣料真实颜色，暗部层次分明|a small upper-left source turns beads of water into pinpoints over diffuse fill preserving garment color
089|白衣保纹|4|chalk|soft 71 14 92|white fabric, highlight detail|右上方大柔光源擦过白色面料，压低高光半档，接缝与压褶用细灰阴影区分|a large soft source from upper right keeps white cloth half a stop under clipping with pale seam shadows
090|深衣分层|2|steel|rim 17 17 52|dark cloth separation|左后灯沿深色衣物外缘勾线，正面大灯低亮度铺开，使黑色缝片之间仍有差别|a left rear rim separates dark clothing while a low-level broad key resolves subtle changes between black panels
`,
})
plates.push({
  kind: 'light',
  group: '舞台与创意',
  rows: `
091|琥珀舞台柱|3|amber|stage 28 1 32|amber stage shaft|左上方一束琥珀舞台光穿过少量薄雾，脚下有椭圆光池，周围保留低亮度|an amber beam through slight haze from upper left forms an oval pool on the stage in a low surround
092|投影棋格|3|comic|grid 77 11 26|checkerboard projection|几何投影落在肩部与背景上，硬边格纹按身体起伏变形，脸部另有中性补光|a hard checker projection bends over shoulders and backdrop while neutral fill keeps the face clear
093|水波投影|1|island|caustic 33 77 62|pool caustics, reflected patterns|水面折射从左下向上投出弯曲亮纹，图案随墙面与布料边缘折转，面部主光柔和|refracted water from lower left casts curved caustics across walls and fabric beneath a soft facial key
094|彩棱色散|0|pastel|rainbow 11 27 38|prism spectrum, daylight|左侧阳光经过玻璃棱镜，在脸侧和手背形成连续彩带，其他区域保持中性白平衡|sun through a prism at left draws a continuous spectrum along cheek and hand over neutral daylight
095|深蓝剪影台|2|indigo|stage 64 7 21|blue stage silhouette|深蓝地幕单独打亮，人物前方不设主灯，仅用两侧冷光勾出肩线和手臂轮廓|a separately lit blue backdrop silhouettes the subject with only cool side rims along shoulders and arms
096|日食圆环|2|lava|halo 49 42 49|eclipse halo, red rim|圆形灯盘藏在头部后面，只在发丝外显露一圈红金色光晕，正面压暗两档|a disc behind the head reveals a fine red-gold eclipse at the hairline with the face two stops lower
097|泡泡糖双色|1|berry|neon 82 36 84|pink key, cyan fill|右前方大粉灯作柔和主光，左边淡青灯只落在阴影面，鼻梁留一条中性反光|a large pink front-right key meets pale cyan shadow fill with one neutral glint along the nose
098|森林光柱|5|wood|beam 7 8 42|woodland light shafts|斜阳从树冠左上开口进入，空气中有极薄水汽，亮束落在身后并擦过发尾|slanting sun through an upper-left canopy gap reveals faint mist behind the subject and catches hair tips
099|银幕扫光|2|polar|slash 77 53 12|projector slit, dark cinema|侧后投影光在暗处形成横向窄带，画面边缘只有弱蓝反射，眼睛保留一点白光|a rear-side projector casts a narrow horizontal beam through darkness with blue edge spill and tiny white catchlights
100|长曝光光绘|2|cyan|painting 7 63 35|light painting, frozen subject|短闪先固定主体，青色灯棒在身后沿弧线扫过，连续光轨与清晰人物边缘分开|a brief flash fixes the subject before a cyan wand sweeps a continuous arc behind the defined outline
`,
})
plates.push({
  kind: 'camera',
  group: '手机视角',
  rows: `
001|后置一倍|0|window|street 53 138 0|26mm phone, eye level|手机后置一倍主摄等效二十六毫米，镜头与视线齐平，站在自然交谈距离对焦近眼|a 26 mm equivalent phone main camera at eye level and conversation distance focused on the nearer eye
002|同行侧拍|0|fern|follow 32 111 -3|28mm walking candid|等效二十八毫米，同行者在侧前方半步平视跟拍，前进方向预留空间，背景轻微拖动|a 28 mm companion view half a step ahead at eye level with walking room and slight background drift
003|街边远拍|0|cane|tele 64 154 0|77mm phone telephoto|手机三倍长焦约七十七毫米，从街道另一侧平视取景，让路人视线之外的远景柔和压近|a 77 mm phone telephoto from across the street at eye level gently compresses the receding background
004|坐席对面|0|parchment|interior 46 196 0|35mm seated eye level|等效三十五毫米，机位降到对坐视线高度，桌沿只占底部一小条，焦点留在眼睛|a 35 mm view at seated eye height across a table with a sliver of the near edge and focus on eyes
005|抬手自拍距离|1|soft|portrait 57 262 -4|24mm raised phone|手机略高于眼睛，等效二十四毫米，取景距离约一臂，脸靠近画面中心以控制边缘变形|a raised 24 mm phone view from arm’s length with the face near center to limit edge distortion
006|靠墙低拍|2|sand|low 38 102 0|24mm waist-level phone|手机位于腰部，等效二十四毫米，沿墙面轻微仰拍，建筑边线向上收拢，人物远离画面边缘|a waist-level 24 mm phone angled slightly up along a wall with converging edges kept away from the subject
007|路边超广角|2|ocean|wide 48 72 2|15mm ultra-wide, low viewpoint|等效十五毫米超广角从较低位置拍摄，人物落在光轴附近，路面占前景三分之一|a low 15 mm phone ultra-wide keeps the figure near the optical axis and the street across the lower third
008|回看抓拍|1|maple|candid 63 169 6|32mm candid, passing angle|举机略高于肩线，等效三十二毫米，从斜后方捕捉瞬间，边缘保留轻微倾斜和路面|a raised 32 mm camera just behind the action catches a candid moment at a gentle tilt with pavement at the edge
009|人像模式虚化|0|mauve|bokeh 42 233 0|52mm phone portrait, subtle bokeh|等效五十二毫米，平视开启适度人像景深，眼睛与发丝边缘清楚，虚化从肩后逐渐展开|a level 52 mm phone portrait with moderate depth separation preserving hair edges and gradual blur behind shoulders
010|台阶上方随拍|1|water|stairs 36 118 -2|26mm phone, high step|在高一级台阶上用等效二十六毫米手机俯拍，保留脚下台面和层次清楚的水平线|a 26 mm phone from one step above includes the landing and a clean succession of horizontal stair edges
`,
})
plates.push({
  kind: 'camera',
  group: '经典人像',
  rows: `
011|标准视角|0|ivory|portrait 51 178 0|50mm natural portrait|五十毫米标准镜头与眼睛齐平，略退后保持面部自然比例，焦平面穿过双眼|a level 50 mm normal lens stepped back for natural proportions and a focal plane through both eyes
012|八五定焦|0|pearl|bokeh 61 218 0|85mm portrait, f/2|八十五毫米定焦在视线高度取景，光圈约 f/2，近眼最锐利，背景光点柔和铺开|an eye-level 85 mm prime at f/2 with crisp near eye and soft discs spreading through the background
013|长焦侧貌|0|clay|profile 28 208 0|105mm profile view|一百零五毫米镜头从正侧方平视，沿脸部朝向留出三分之一空位，对焦睫毛边缘|a 105 mm lens at eye height in profile with space ahead of the face and focus along the lashes
014|肩后回望角|0|cane|foreground 62 184 -1|70mm over shoulder|七十毫米镜头位于肩后视线高度，让近肩边缘轻微失焦，眼睛从肩线上方脱离背景|a 70 mm over-shoulder view at eye level softens the near shoulder while isolating the eyes above it
015|短焦环境肖像|0|fern|travel 35 126 0|35mm environmental portrait|三十五毫米镜头保持平视，在人物身侧留出能辨认环境的空间，背景纹理略软|a level 35 mm environmental portrait leaves recognizable space beside the subject with slightly softer texture beyond
016|长焦前景遮挡|0|mist|through 54 201 0|135mm layered foreground|一百三十五毫米长焦隔着近处叶片拍摄，虚化只停留在两角，眼睛和发际线清晰|an eye-level 135 mm view through near foliage with blur confined to the corners and sharp eyes and hairline
017|柔和鼻线|1|cream|portrait 57 243 1|90mm, slight downward portrait|九十毫米镜头比眼睛高半掌，轻微俯角减弱下颌透视，鼻尖与近眼处于清晰范围|a 90 mm lens half a hand above eye height keeps nose tip and nearer eye sharp at a gentle downward angle
018|双眼锐面|0|silver|studio 50 276 0|100mm, f/5.6, frontal|百毫米镜头正面平视，光圈约 f/5.6，左右眼睛同样清楚，耳廓稍软|a frontal 100 mm portrait at f/5.6 holds both eyes equally sharp while the ears soften slightly
019|低位气场|2|steel|low 48 147 0|65mm, low portrait|六十五毫米镜头位于胸口以下，从稍远处轻微仰拍，保持下颌线清晰且面部不过度缩短|a 65 mm portrait from below chest level tilted gently upward at a distance preserves jawline and natural face length
020|亲近纪实|0|horizon|candid 44 189 2|40mm conversational view|四十毫米镜头平视靠近，人物稍偏轴线，焦点留在眼睛，边缘保留自然生活细节|a close eye-level 40 mm view slightly off axis with focus on the eyes and everyday detail at the edges
`,
})
plates.push({
  kind: 'camera',
  group: '建筑与空间',
  rows: `
021|中轴透视|0|steel|center 50 91 0|35mm axial symmetry|三十五毫米镜头沿走廊中轴平视，消失点在画面正中，两边间距对称，竖线端正|a level 35 mm camera on the corridor axis with a centered vanishing point and symmetrical upright walls
022|两点透视|0|cool|city 34 103 0|28mm two-point perspective|二十八毫米镜头平视斜对建筑转角，两组水平线向左右收拢，人物错开墙角竖线|a level 28 mm view across a building corner with two receding planes and the figure clear of the vertical seam
023|拱门套景|0|parchment|arch 54 74 0|45mm arch framing|四十五毫米镜头平视穿过近处拱门，拱顶与两边柱脚保留完整，人物处于下一层空间|a level 45 mm view through an intact arch framing the figure one spatial layer beyond the columns
024|楼梯转角|1|window|stairs 69 95 5|30mm stairwell angle|三十毫米镜头从楼梯转角微俯拍，扶手斜穿下角，连续台阶沿画面另一边延伸|a 30 mm camera angled down from a stair landing with a railing crossing one corner and steps receding along the other
025|玻璃立面低视点|2|ice|city 45 76 0|21mm low architectural view|二十一毫米广角从低处向玻璃楼上方拍，垂直线逐渐汇聚，主体紧靠画面中央|a low 21 mm view up a glazed façade with converging verticals and a figure near the optical center
026|水平移轴|0|ivory|lines 67 84 0|24mm shift lens, straight lines|二十四毫米移轴镜头保持机身水平，上移取景覆盖高墙，建筑垂线互相平行|a level 24 mm shift lens raised to include tall walls while preserving parallel architectural verticals
027|窄门窥景|0|noir|frame 57 127 0|58mm doorway framing|五十八毫米镜头在门外平视，虚化门边遮住左侧一小段，焦点落在门内人物|a level 58 mm doorway frame with a soft jamb obscuring one left edge and focus inside the room
028|柱间节奏|0|sand|column 31 97 0|90mm column compression|九十毫米镜头沿立柱一侧平视远拍，柱距因拍摄距离显得紧密，人物置于柱间空隙|a distant level 90 mm view down a colonnade compresses spacing around the figure in a clear bay
029|中庭向下|3|mist|aerial 68 91 -7|24mm overhead atrium|二十四毫米镜头垂直朝下，从中庭上方取景，地板几何线围住人物，四边保留位置关系|a 24 mm vertical view from above an atrium uses floor geometry to locate the subject within all four edges
030|阳台远眺|1|horizon|roof 39 115 0|50mm balcony overlook|五十毫米镜头从阳台内侧略向下看，栏杆只在下缘出现，人物和远处楼群分层清楚|a slightly raised 50 mm balcony view with the rail confined to the lower edge and distinct layers of figure and skyline
`,
})
plates.push({
  kind: 'camera',
  group: '景别与景深',
  rows: `
031|背景柔化一档|0|soft|bokeh 45 143 0|65mm, moderate bokeh|六十五毫米镜头平视，光圈约 f/3.5，面部和双肩同样清楚，背景保留大致轮廓|a level 65 mm lens at f/3.5 holds face and shoulders sharp against readable background shapes
032|极浅焦平面|0|plum|bokeh 59 284 0|85mm, f/1.4, near eye|八十五毫米镜头平视，f/1.4 光圈只让近眼与睫毛处于最锐位置，耳侧自然失焦|an eye-level 85 mm lens at f/1.4 isolates the near iris and lashes with soft ears
033|从近到远|0|fern|field 66 71 0|28mm deep focus, f/11|二十八毫米广角平视，收至 f/11，前景植物、人物与远处道路都保留轮廓细节|a level 28 mm wide lens at f/11 resolves near plants, the figure and the receding path
034|虚枝压角|1|leaf|flower 36 181 -2|105mm floral foreground|一百零五毫米镜头从花枝上方微俯拍，最近的花瓣化为色块压住下角，焦点停在脸部|a 105 mm view slightly above flowers turns near petals into soft lower-corner color over a sharp face
035|中景焦点|0|honey|through 53 94 0|50mm layered focus|五十毫米平视取景，以中间人物为焦平面，前方物件和远处环境都有轻微虚化|a level 50 mm lens holds the middle figure sharp between lightly blurred foreground objects and a softer background
036|暗夜光斑|0|navy|night 35 211 1|135mm, night bokeh|一百三十五毫米镜头平视远拍，亮灯与人物保持足够距离，让点光源化成独立圆斑|a distant eye-level 135 mm portrait separates the subject from lamps far enough to form distinct bokeh discs
037|低位贴地清晰|2|wood|floor 49 83 0|24mm low deep focus|二十四毫米镜头靠近地面，保持足够景深，近处路纹从下缘延伸到清楚的鞋底|a 24 mm low camera uses deep focus so paving detail runs from the near edge to crisp soles
038|局部移轴|1|lilac|tilt 45 112 0|45mm tilt lens, narrow focus band|四十五毫米移轴镜头从较高位置斜俯拍，窄焦带穿过动作中心，画面上下渐渐虚化|a raised 45 mm tilt lens puts a narrow band of focus through the action with progressive blur above and below
039|衣料平行焦面|0|clay|textile 53 231 0|90mm texture portrait, f/8|九十毫米镜头与主要衣料面保持平行，收至 f/8，对焦领口走线和靠近面部的纹理|a level 90 mm lens parallel to the main textile plane at f/8 resolves collar stitching and texture near the face
040|聚焦反射|0|water|mirror 57 158 0|70mm reflected subject|七十毫米镜头隔着玻璃平视，对焦在人物倒影的虚像距离，玻璃表面水痕略虚|a level 70 mm lens focuses at the virtual distance of a reflection so marks on the glass remain slightly soft
`,
})
plates.push({
  kind: 'camera',
  group: '动作捕捉',
  rows: `
041|平行追拍|0|ocean|speed 33 103 -2|50mm panning, 1/40s|五十毫米镜头在视线高度跟随横向移动，用约 1/40 秒让人物清楚、背景平行拖动|a level 50 mm pan at 1/40 s tracks lateral action with a sharp subject against horizontal background streaks
042|瞬间定格|0|cobalt|field 49 87 0|85mm sports, 1/1600s|八十五毫米平视追焦，用 1/1600 秒冻结发尾与衣摆，在运动前方保留余量|an eye-level 85 mm tracking shot at 1/1600 s freezes flying hair and fabric with space ahead
043|冲刺低机位|2|sand|road 61 115 -6|28mm low action|二十八毫米镜头从膝部高度斜向前拍，路面向后快速延伸，焦点跟随躯干|a knee-height 28 mm view angles into motion as road texture falls away behind a tracked torso
044|楼上追随|1|steel|follow 29 87 8|70mm descending action|七十毫米镜头从较高平台斜俯拍，沿运动方向偏转镜头，让动作与地面线条平行|a raised 70 mm camera pans down from a platform so the movement aligns with ground markings
045|脚步慢门|2|noir|motion 46 125 0|40mm slow shutter, low angle|四十毫米镜头放低，1/15 秒慢门保留移动脚尖的短拖影，支撑腿和地面保持稳定|a low 40 mm view at 1/15 s trails a moving toe while the planted leg and ground stay stable
046|跳起留空|2|ice|sky 48 73 0|35mm leap, headroom|三十五毫米镜头从腰下轻仰拍，快门约 1/1000 秒，头顶和脚下都预留腾空距离|a 35 mm lens just below the waist at 1/1000 s leaves air above the head and below the feet
047|跟跑背影|0|fern|rear 61 93 -3|35mm rear tracking|三十五毫米镜头在人物身后保持平视并同步移动，肩背清楚，近处树影向后掠过|a level 35 mm rear tracking view matches the runner with sharp shoulders and passing tree shadows
048|过街瞬间|1|horizon|traffic 38 98 -4|55mm diagonal crosswalk|五十五毫米镜头从人行道一角轻俯拍，以 1/320 秒抓住迈步中段，车流略微带动感|a slightly raised 55 mm view from the curb catches a stride at 1/320 s with a hint of passing traffic
049|上空旋转|3|rose|aerial 75 68 13|35mm overhead spin|三十五毫米镜头正上方垂直俯拍，围绕旋转中心取景，衣摆末端保留弧形运动痕迹|a vertical 35 mm overhead view frames the spin center with curved traces at the moving hem
050|肩扛临场|0|cinema|motion 44 173 4|32mm handheld action|三十二毫米手持机位接近眼睛高度，跟随动作轻微起伏，五官保持清楚，边缘有少量方向性模糊|a handheld 32 mm camera near eye height follows the action with clear features and slight directional blur at the edges
`,
})
plates.push({
  kind: 'camera',
  group: '构图留白',
  rows: `
051|左三分留白|0|mint|scenic 33 105 0|45mm rule of thirds|四十五毫米镜头平视，人物重心落在左三分线，右侧留出能看见远景的完整空间|a level 45 mm view places visual weight on the left third with a clear expanse of distant scenery to the right
052|极简负空间|0|ivory|minimal 74 87 0|60mm negative space|六十毫米镜头平视，把人物安排在右下区域，浅色背景大面积连续，边缘干净|a level 60 mm view places the figure low right against an uninterrupted pale field with clean edges
053|下三分地平线|2|ocean|sky 42 64 0|24mm low horizon|二十四毫米镜头低位平举，地平线放在下三分处，上方大面积天空表现开阔尺度|a low 24 mm view sets the horizon on the lower third so the sky dominates the scale
054|高地平线|1|sand|field 53 69 0|32mm high horizon|三十二毫米镜头微俯拍把地平线放到上三分，脚下地面纹理成为主要引导线|a raised 32 mm view pushes the horizon to the upper third with ground texture guiding attention
055|街角对角线|0|steel|diagonal 34 120 -9|35mm diagonal street|三十五毫米镜头平视轻转约九度，让街沿从一角穿向另一角，头部避开相交线|a level 35 mm viewpoint rolled nine degrees lets the curb run corner to corner clear of the head
056|中央正面对称|0|pearl|center 50 188 0|80mm frontal symmetry|八十毫米镜头对准面部中轴，双侧背景重量相当，眼睛放在画面上半部|a level frontal 80 mm lens centers the facial axis with balanced side space and eyes in the upper half
057|框边压缩|0|plum|frame 67 193 0|100mm edge framing|百毫米镜头从正面偏左平视，远侧肩缘接近画框，另一边留少量能辨认的环境|a 100 mm view just left of frontal at eye level lets one shoulder approach the frame opposite a small slice of setting
058|视线引导|0|mist|road 25 145 0|65mm look room|六十五毫米镜头平视侧取，人物靠左，视线方向与道路消失点对齐，远处空间逐层展开|an eye-level 65 mm side view places the figure left so the gaze meets the vanishing point of a receding road
059|倒影二分|1|water|reflection 54 80 0|40mm reflection composition|四十毫米镜头略高向下，水边横线放在中部附近，给人物与倒影留出相近面积|a raised 40 mm camera puts the shoreline near the center with similar space for the figure and reflection
060|动势斜轴|2|comic|diagonal 62 137 12|28mm Dutch angle|二十八毫米低机位侧仰拍，画面顺动作方向旋转十二度，中心线仍穿过人物躯干|a low oblique 28 mm view rolls twelve degrees with the motion while the optical axis stays near the torso
`,
})
plates.push({
  kind: 'camera',
  group: '旅行取景',
  rows: `
061|海岸水平|0|island|coast 64 85 0|35mm coast, level horizon|三十五毫米镜头平视海面，水平线保持端正并避开颈部，人物右侧与海岸形成呼应|a level 35 mm coastal view keeps a straight horizon clear of the neck and balances the right-hand figure against the shore
062|远山层叠|0|mist|scenic 34 78 0|180mm mountain layers|一百八十毫米长焦从远处平视，山脊因远距离取景层层压近，主体与第一道山脊分离|a distant level 180 mm shot compresses successive ridges with visible separation behind the subject
063|林道低拍|2|wood|trees 47 94 0|20mm forest canopy|二十毫米广角从林道低处仰拍，让高树向上收拢，人物位于畸变最小的中间区域|a low 20 mm view up a woodland path converges the canopy above a centered undistorted figure
064|花田同行|0|leaf|flower 62 123 3|50mm along flower rows|五十毫米镜头与人物视线齐平，沿花垄平行拍摄，前景花朵只在底部轻微失焦|an eye-level 50 mm view parallel to flower rows softens only the nearest blooms along the lower frame
065|开阔航拍|3|ocean|drone 73 58 -12|22mm overhead drone|二十二毫米等效航拍镜头垂直俯视，以道路和地面色块标示尺度，人物完整留在三分线附近|a vertical 22 mm equivalent aerial view uses paths and color fields for scale around a full figure near a third
066|小巷纵深|0|clay|street 45 117 0|30mm alley depth|三十毫米镜头在巷道中间平视，前景门框向后连续缩小，人物置于第一与第二道门之间|a level 30 mm alley view frames a figure between the first two of a row of receding doors
067|车窗旅途|0|harbor|frame 61 174 -1|42mm window framing|四十二毫米镜头从车厢内平视窗边，车窗只遮住上缘，窗外风景有横向移动痕迹|a seated eye-level 42 mm train view with the window along the top edge and gentle lateral drift in the passing landscape
068|行李箱视角|2|amber|floor 63 111 4|28mm luggage height|二十八毫米镜头降低到箱包提手高度，近处轮廓留在角落，远处通道向人物方向延伸|a 28 mm view from luggage-handle height keeps a near silhouette in the corner beside an aisle leading to the subject
069|古街门楼|1|rust|arch 49 86 0|38mm archway view|三十八毫米镜头从石阶上略俯拍拱门，屋檐与地面齐全，人物站在门洞较亮一侧|a raised 38 mm view from stone steps includes the arch roofline and paving with the figure in the brighter opening
070|高原广景|0|ice|wide 32 62 0|24mm alpine vista|二十四毫米广角保持平视，近处石头提供尺度参照，人物与山口错开，远峰细节清楚|a level 24 mm mountain view uses a near rock for scale and keeps the subject clear of a sharply defined pass
`,
})
plates.push({
  kind: 'camera',
  group: '服装与饰物',
  rows: `
071|型录正视|0|ivory|studio 50 81 0|70mm catalog, level lens|七十毫米镜头正面平视，机身端正，取景略留上下余量，肩线和衣摆都在清晰范围内|a square-on level 70 mm catalog view leaves extra margin above and below with shoulder line and hem both sharp
072|鞋履展示|2|carmine|shoes 54 115 -2|50mm shoe-height angle|五十毫米镜头贴近鞋面高度侧向取景，焦点对准鞋头和落脚处，裤脚沿竖线向上延伸|a 50 mm side view at shoe height focuses on toe and floor contact with trouser lines extending upward
073|提包近侧角|1|cane|bag 57 153 0|65mm handbag detail|六十五毫米镜头从略高处朝提包一侧取景，包带连接处和手指在同一清晰层，背景柔化|a raised 65 mm angle toward the bag holds strap attachment and fingers on one sharp plane against a soft background
074|项链近拍|1|pearl|necklace 49 256 0|100mm necklace detail|百毫米镜头略向下取景，对焦在项链与锁骨交界，保持吊坠轮廓完整，侧边浅虚化|a slightly downward 100 mm shot focuses where the chain meets the collarbone, keeping the pendant whole with soft edges
075|耳饰轮廓|0|gold|earring 44 295 0|105mm jewelry profile|一百零五毫米镜头在耳饰高度平视侧拍，耳垂与金属边缘同样清晰，背景只剩色块|a 105 mm side view at earring height keeps lobe and metal edge sharp against broad background color
076|衣背剪裁|0|slate|rear 52 144 0|75mm back tailoring|七十五毫米镜头平视后背，机身与背部主裁片平行，肩缝至腰线均匀清楚|a level 75 mm back view parallel to the main panel keeps shoulder seams through waistline equally sharp
077|面料垂坠|2|plum|lines 41 88 0|55mm fabric drape|五十五毫米镜头从略低于腰的位置平缓上仰，强调衣物垂直走线与自然下坠的褶边|a 55 mm lens below waist height tilted gently upward traces vertical seams into naturally falling folds
078|双手工艺|1|soft|hands 57 220 -3|85mm hand detail|八十五毫米镜头从手部斜上方拍摄，手指、袖口和接触的物件同时清楚，脸部退到次要位置|an 85 mm lens above the hands resolves fingers, cuffs and the object in contact while the face recedes
079|穿搭全身镜|0|mint|mirror 47 99 0|38mm outfit mirror|三十八毫米镜头平视大镜面，镜框竖线端正，反射中的衣着比例自然，镜缘不切断手脚|a level 38 mm full mirror view preserves upright edges, natural proportions and uninterrupted hand and foot outlines
080|配饰俯视|3|clay|accessories 48 88 7|50mm overhead accessories|五十毫米镜头垂直朝下，对齐桌面，手边配饰与衣袖保持同一焦平面，物件之间留隙|a 50 mm overhead view parallel to the table keeps accessories and sleeves on one sharp plane with spacing between items
`,
})
plates.push({
  kind: 'camera',
  group: '光学特效',
  rows: `
081|镜边折射|0|pastel|prism 55 177 0|58mm prism edge|五十八毫米镜头平视，在前组边缘放一块小棱镜，局部折射只停在右下角，主体清晰|a level 58 mm lens with a small edge prism confines refraction to the lower right beside a clear subject
082|长焦旋涡|0|fern|swirl 48 184 0|85mm swirling bokeh|八十五毫米大光圈镜头平视，焦点放在中央近眼，四周散景沿圆周略微旋转|an eye-level fast 85 mm lens keeps the near eye central with a gentle swirl in peripheral blur
083|星芒小光圈|0|navy|stars 66 98 0|28mm, f/16, starbursts|二十八毫米镜头平视架稳，收至 f/16，把远处小灯压成细短星芒，人物边缘保持稳定|a steady level 28 mm shot at f/16 turns distant points into short starbursts behind a steady outline
084|前景分焦|0|cinema|foreground 69 148 0|40mm split diopter|四十毫米镜头平视，半片近摄镜让左边近处物件与右边远处人物同时锐利，中间过渡藏在暗部|a level 40 mm split diopter holds a near object left and a distant figure right with the focus seam hidden in shadow
085|圆形鱼眼|2|comic|fisheye 50 109 -3|12mm fisheye center|十二毫米鱼眼从较低处上仰，保持面部靠近光轴，周围地平线和墙边出现对称弧度|a low 12 mm fisheye preserves the central face while horizon and wall edges bow symmetrically
086|低角水面倒影|2|water|lake 64 92 0|45mm waterline view|四十五毫米镜头靠近水线平缓仰拍，焦点落在倒影与实景相接处，近水纹略微失焦|a low 45 mm camera by the waterline focuses near the reflection seam with gentle blur on near ripples
087|变焦拉线|0|club|zoom 50 162 0|35-70mm zoom burst|镜头水平对准中心人物，在慢门中从三十五变焦到七十毫米，背景产生放射形短线|a level slow exposure zooms from 35 to 70 mm on a centered subject with short radial background streaks
088|玻璃雨滴焦点|0|cool|drops 36 194 0|90mm through wet glass|九十毫米镜头平视湿玻璃，焦点对准近处几滴水珠，玻璃后的人物轮廓柔和可辨|a level 90 mm lens focuses on near droplets on glass with a recognizable soft silhouette behind
089|逆光雾镜|1|dawn|bokeh 61 151 1|75mm diffusion filter|七十五毫米镜头略高俯拍，弱扩散滤镜只让逆光边缘轻微溢出，眼睛依然清楚|a raised 75 mm view through weak diffusion blooms only backlit edges while retaining sharp eyes
090|柔焦边场|0|lilac|tilt 51 214 0|55mm selective edge focus|五十五毫米平视镜头让中心五官锐利，边缘纹理渐渐拉长变软，保留自然脸型|a level 55 mm lens preserves central features and natural face shape while peripheral textures stretch gently out of focus
`,
})
plates.push({
  kind: 'camera',
  group: '叙事机位',
  rows: `
091|隔桌观察|0|amber|interior 36 199 -1|55mm across the table|五十五毫米镜头位于对坐视线高度，桌边物件在一侧形成小遮挡，视线接近镜头|a 55 mm table-side camera at seated eye height peers past a small near obstruction toward a near-lens gaze
092|楼下仰望|2|steel|roof 62 92 0|85mm upward observer|八十五毫米镜头从楼下较远位置抬头取景，建筑边缘提供高度参照，人物轮廓与栏杆分开|an 85 mm lens looks up from a distance below with building edges for scale and a silhouette separate from the rail
093|窗外远观|0|harbor|window 58 131 0|120mm through a window|一百二十毫米镜头在窗外平视远拍，窗框落在两角，玻璃微弱反射保留室内层次|a distant level 120 mm view through a window keeps the frame at the corners and faint reflections over interior depth
094|悬空正俯|3|pearl|aerial 70 77 0|35mm vertical top view|三十五毫米镜头正上方垂直俯拍，人物长轴沿构图对角线展开，落地接触与阴影清楚|a vertical 35 mm view from directly overhead aligns the figure along a diagonal with clear contact shadows
095|隐约人群|0|noir|foreground 51 124 1|100mm crowd layers|一百毫米长焦平视穿过近处左右两团失焦轮廓，在中央缝隙找到清晰主体|a level 100 mm view between two soft near silhouettes finds the sharp subject in a central gap
096|门边临别|1|dawn|frame 31 139 -2|45mm threshold angle|四十五毫米镜头在门口略高向内看，让一侧门边遮住前景，远处空间压低清晰度|a slightly raised 45 mm threshold view looks past one near jamb into a gradually softer interior
097|转角相遇|0|horizon|street 72 127 2|32mm corner encounter|三十二毫米镜头平视沿墙转角取景，人物在右侧刚进入画面，左边街道保持连贯|a level 32 mm corner view catches the figure entering from right beside an uninterrupted stretch of street
098|座位旁侧|1|parchment|interior 64 183 0|60mm adjacent seat|六十毫米镜头从邻座上方轻俯拍，肩部形成前后层次，靠近手边的物件落在清晰区|a 60 mm view slightly above the next seat layers the shoulders with objects near the hands inside focus
099|长路独行|0|wood|road 48 59 0|135mm distant figure|一百三十五毫米镜头远距离平视，人物只占画面一小部分，延伸的路面上下留足余量|a distant level 135 mm view holds a small figure between long stretches of clear road above and below
100|舞台第一排|2|ruby|low 54 158 -3|75mm front row|七十五毫米镜头从观众席第一排向上轻仰，舞台边缘位于画面底部，焦点追随表演者面部|a 75 mm lens tilts gently upward from the front row above a low stage edge and tracks the performer’s face
`,
})
plates.push({
  kind: 'style',
  group: '随拍与相册',
  rows: `
001|朋友视角|0|window|candid 56 151 18|candid smartphone snapshot, real skin|朋友抓拍的生活照片，保留自然肤质、细碎发丝与衣物压痕，锐度适中，暗部有轻微手机噪点|a candid phone snapshot with natural pores, stray hairs and fabric creases, moderate sharpening and slight phone noise in shadow
002|清淡日记|0|ivory|natural 45 139 15|airy daily diary, creamy whites|日常相册里的清淡色彩，白色略偏奶油，肤色温和，杂物保留生活痕迹，反差不高|an everyday album with creamy whites, gentle skin color, ordinary background clutter and restrained contrast
003|旅行打卡|0|island|travel 66 102 23|travel snapshot, clean blues|旅行随拍保留清澈蓝绿与轻微暖色皮肤，景物材质可辨，高光明快，画面略有手持感|a travel snapshot with clear blues and greens, warm skin, legible surroundings and the casual feel of a handheld camera
004|夜宵直出|0|harbor|night 36 162 51|low-light phone photo, mixed color|夜间手机直出保留混合色温与少量彩色噪点，灯下亮部平稳过渡，背景黑位不抬高|a low-light phone image with mixed color temperatures and slight chroma noise, smooth lamp rolloff and natural deep blacks
005|早期数码|0|mint|flash 51 185 64|early digital compact, crisp contrast|早期便携数码相机的清脆边缘，红绿略鲜艳，白色接近纯白，暗处出现细小颗粒|an early digital compact look with crisp edges, lively reds and greens, near-white highlights and grain in dark areas
006|柔焦自拍|0|soft|glow 53 222 11|gentle selfie, delicate skin texture|轻柔自拍效果，面部有自然细纹和淡淡红润，亮部边缘柔和，睫毛依然清晰|a gentle selfie finish with fine skin texture, soft blush, slightly diffused highlights and defined eyelashes
007|刚下班的街道|0|steel|street 32 123 37|after-work snapshot, muted urban color|街头快照压低艳色，保留城市冷灰与衣物真实色差，细节有少许未刻意摆拍的松动感|an after-work street snapshot with muted city grays, authentic fabric color and unposed movement in small details
008|回忆相册|0|cream|vintage 60 166 49|faded family album, warm paper|家庭相册般温和褪色，深色偏棕，白色带旧纸色，颗粒细密而均匀|a gently faded family album with brown blacks, paper-tinted whites and even fine grain
009|自然窗边记录|0|pearl|window 43 175 19|window snapshot, neutral whites|居家记录照保留纱帘纤维、发丝与皮肤微小纹理，白平衡中性，室内暗部干净|an indoor snapshot preserving curtain fibers, flyaway hair and pores with neutral white balance and clean shadows
010|连拍选帧|0|fern|motion 39 123 28|burst capture, spontaneous motion|像从连拍里选出的一帧，神态自然，动作末端略带运动痕迹，主色不过分鲜艳|a frame chosen from a burst with a spontaneous expression, slight motion at the extremities and modest saturation
`,
})
plates.push({
  kind: 'style',
  group: '彩色负片',
  rows: `
011|暖肤负片|1|cream|film 44 173 52|warm color negative, fine grain|人像彩色负片的柔暖肤色，阴影略淡，红色克制，肤质和织物由细颗粒连接|portrait color negative with soft warm skin, lifted shadows, restrained reds and fine grain across skin and fabric
012|海蓝反转片|1|ocean|coast 63 118 27|slide film, saturated blues|低感光度反转片，蓝色浓郁而层次分明，白色高光洁净，暗部扎实，颗粒很细|low-speed slide film with rich distinct blues, clean white highlights, solid blacks and very fine grain
013|黄绿街拍卷|1|wood|street 40 148 59|yellow-green negative, street grain|便携胶片街拍带淡淡黄绿偏色，阴影略粗糙，受光皮肤仍保有暖色|a street negative with a slight yellow-green cast, coarse shadows and warm skin in the highlights
014|高感夜卷|1|cinema|night 68 179 94|high-speed film, red halation|高感光胶卷保留可见颗粒，霓虹和路灯边缘出现红色光晕，暗部有细微绿色|high-speed grain with red halation around neon and lamps over a faint green cast in shadow
015|清透日系卷|1|mint|natural 36 142 39|airy negative, pale greens|清透的低反差彩色负片，绿色偏薄荷，肤色轻粉，亮部接近淡奶白|an airy low-contrast negative with mint greens, pink skin and creamy near-white highlights
016|沙金旅行卷|1|sand|travel 58 108 57|travel negative, ochre midtones|暖沙色中间调配饱满蓝天，远处保留一点褪色，反差集中在地表和衣料纹理|a travel negative with sandy midtones and full blue skies, slight distance fade and contrast in ground and garment textures
017|过期紫偏|1|lilac|analog 65 160 78|expired film, lavender shift|轻微过期胶片的紫色偏移，暗部不均匀褪色，曝光高处留少量粉白溢光|an expired negative with a lavender shift, uneven shadow fading and pink-white bloom at high exposure
018|暗房冲印|1|cane|paper 43 189 45|darkroom color print, dense tones|暗房彩色放大相纸呈现偏厚的中间调，边缘暗角极轻，纸面有细微哑光纹理|a darkroom color enlargement with dense midtones, subtle corner falloff and a matte paper surface
019|半格小颗粒|1|dawn|vintage 53 130 88|half-frame film, visible grain|半格相机的放大颗粒清晰可见，红色略偏橙，边缘轻软，画面中心保留足够细节|an enlarged half-frame negative with visible grain, orange-leaning reds and gentle edges around a detailed center
020|钨丝灯电影卷|1|navy|film 45 172 73|tungsten negative, cool shadows|钨丝灯平衡胶片保留青蓝阴影与自然暖色皮肤，灯点有薄薄暖晕，颗粒均匀|tungsten-balanced negative with cyan-blue shadows, natural warm skin, thin amber halation and uniform grain
`,
})
plates.push({
  kind: 'style',
  group: '电影调色',
  rows: `
021|青橙写实|2|cinema|cinema 58 151 32|cinematic teal shadows, warm skin|阴影带少量青色，人物肤色和木材保留暖橙，饱和度收敛，亮部过渡柔顺|a restrained cinematic grade with teal shadows, warm orange skin and timber, and a smooth highlight rolloff
022|冷静悬疑|2|steel|night 35 156 36|cool thriller, deep steel tones|钢蓝灰色占据暗部，面部亮度比周围略高，黑位深而有层次，空间边缘保持克制|a cool thriller palette with steel-blue shadows, a slightly lifted face and deep structured blacks at the edges
023|小城午后|2|honey|street 62 129 43|warm slice-of-life cinema|日常剧情片的暖黄中间调，旧墙和衣料有细微色差，远景柔软，保留生活细节|a slice-of-life film still with warm yellow midtones, subtle differences in wall and fabric color and gentle distant detail
024|冷雨公路|2|harbor|rain 43 142 55|rainy road film, cyan reflections|公路电影的低饱和冷青调，路面反射呈细长亮纹，衣物与皮肤在湿润环境中仍有色差|a road film with muted cyan color and long wet reflections while skin and clothing retain distinct tones
025|紫夜迷离|2|twilight|neon 65 192 43|violet nocturne, luminous edges|蓝紫暗部里保留细小洋红亮点，亮部边缘少量晕开，面部反差比背景温和|a violet nocturne with small magenta accents, slight bloom around bright edges and gentler facial contrast
026|复古宽银幕|2|rust|anamorphic 31 127 64|vintage widescreen, amber flare|老式宽银幕电影的偏暖印片色，横向光晕克制，暗部带红棕，边缘锐度柔和|a vintage widescreen print with restrained horizontal flare, red-brown shadows and softly resolved outer edges
027|公路尘色|2|ochre|scenic 58 106 48|dusty road movie, faded ochre|低饱和沙土色贯穿画面，远景空气偏暖，局部红棕色提供视觉落点，衣物纹理清晰|a road movie in faded ochre with warm atmospheric distance, sparse russet accents and clear textile texture
028|冷白科幻|2|ice|interior 51 162 12|clean science fiction, icy steel|冷白高光配干净蓝灰阶，金属表面反射清楚，皮肤保持中性，避免色彩噪点|a clean science fiction finish with icy whites, blue-gray steps, crisp metal reflections and neutral skin
029|舞台绯红|2|ruby|cinema 45 178 29|deep crimson cinema|深红与黑褐色分隔前后景，皮肤颜色偏暖但仍自然，面料高光不溢出红色通道|a cinematic crimson and umber separation with naturally warm skin and textile highlights held below red clipping
030|清晨独白|2|mist|film 37 145 47|quiet daylight cinema, misty gray|低对比度的浅灰晨色，背景颜色比人物淡一层，脸部阴影有呼吸般的自然过渡|a quiet daylight still in misty gray with a paler background and gradual transitions through facial shadows
`,
})
plates.push({
  kind: 'style',
  group: '时装与画报',
  rows: `
031|干净电商型录|3|ivory|studio 50 106 8|commercial catalog, true color|色彩校准的服饰型录，面料色相准确，车缝与边线清楚，肤质真实，背景干净均匀|a color-calibrated clothing catalog with faithful fabric hues, crisp seams and edges, natural skin and an even background
032|高光封面|3|pearl|high 55 194 12|glossy beauty editorial|亮面画报质感，眼妆、唇纹与发丝边缘清楚，肤色明快，局部光泽细腻且受控|a glossy beauty editorial with precise eyes, lip texture and hair edges above luminous skin and controlled specular detail
033|结构西装|3|slate|lines 46 134 16|tailoring editorial, graphic seams|以剪裁为主的时装大片，深浅灰面料、肩线与省道各有层次，边缘锐利，颜色节制|a tailoring editorial distinguishing gray panels, shoulder structure and darts with crisp edges and restrained color
034|街头潮流|3|pop|street 66 118 36|streetwear editorial, vivid accents|街头造型画报以大片中性色托住高饱和色块，布面标记、拉链和织带具有真实质感|a streetwear editorial balancing neutral fields with vivid accents and tactile fabric markings, zips and webbing
035|轻奢珠宝|3|gold|portrait 40 228 11|jewelry campaign, controlled sparkle|珠宝广告强调金属的清楚边缘和少量镜面亮点，皮肤保持温润，背景以深金棕衬托|a jewelry campaign with defined metal edges, sparse mirror glints and soft skin against rich golden brown
036|针织秋装|3|cane|natural 57 142 45|knitwear editorial, autumn browns|秋装画册使用栗棕和奶油色，羊毛纤维、织孔和罗纹边细节分明，表面保留绒感|an autumn knitwear book in chestnut and cream with individual wool fibers, stitch holes and tactile ribbed hems
037|古典丝绒|3|plum|studio 38 169 28|velvet campaign, rich dark color|古典晚装画报保留深色丝绒的绒向差异，局部金属细节明亮，人物边缘从深背景分离|an eveningwear editorial with directional velvet nap, bright metal accents and a silhouette separated from dark surroundings
038|运动画刊|3|cobalt|motion 59 108 32|sports campaign, crisp action|运动刊物的清脆反差与强烈色块，衣物受力褶皱和运动痕迹清楚，保留皮肤自然光泽|a sports campaign with crisp contrast, strong color panels, strain folds and traces of movement over natural skin sheen
039|轻婚纱样册|3|cream|glow 47 138 21|bridal editorial, delicate layers|浅色礼服样册把暖白与纯白区分开，薄纱叠层、刺绣细线和皮肤细节同时保留|a bridal editorial separating ivory from pure white while preserving tulle layers, fine embroidery and skin detail
040|极简配饰|3|lith|minimal 63 193 13|minimal accessory editorial|极简配饰广告压低背景色彩，突出手部、金属扣件与皮革边油，反射边界干净|a minimal accessory editorial with muted surroundings, clean reflections and attention to hands, clasps and leather edges
`,
})
plates.push({
  kind: 'style',
  group: '黑白与银盐',
  rows: `
041|银盐纪实|5|silver|street 42 124 64|silver gelatin documentary|中等反差银盐纪实照，皮肤和织物以细微灰阶分开，暗部留自然颗粒，亮部干净|a medium-contrast silver gelatin documentary with subtle gray separation, natural grain in shadow and clean highlights
042|硬调街头|5|carbon|city 64 129 78|hard monochrome street|街头黑白的深黑与亮白相互切割，建筑轮廓锐利，人物五官以少量中灰塑形|a hard monochrome street image with bold black and white architecture and sparse midgray modeling on the face
043|柔灰人像|5|chalk|portrait 49 189 41|pale grayscale portrait|高明度灰阶保留面部细纹和眼睫毛，阴影很淡，浅色衣料依靠灰度差形成层次|a pale grayscale portrait preserving fine facial lines and lashes with delicate shadows separating light fabrics
044|老相纸暖调|5|archive|vintage 53 159 71|warm toned archival print|温暖的黑白老相纸，纸基带少量象牙色，暗处偏褐，纹理似经时间轻微磨损|a warm archival monochrome print with an ivory paper base, brown blacks and slightly worn surface texture
045|冷银高反差|5|polar|studio 41 177 27|cold silver monochrome|冷银色影调中高光坚实，暗灰逐步收进深黑，细小金属反射与肤质有明确区分|a cold silver finish with firm highlights, deepening charcoal values and precise separation of metal reflections from skin
046|高感推片|5|noir|night 36 154 100|pushed monochrome, coarse grain|夜间高感黑白推片，暗部颗粒粗且可见，灯芯周围有微亮扩散，人物外轮廓清晰|pushed night monochrome with coarse shadow grain, slight bloom around light sources and a defined silhouette
047|暗房局部加深|5|lith|interior 61 152 49|darkroom burning and dodging|传统暗房局部加深边角，眼睛与手部轻微提亮，衣料明暗保持自然连续|darkroom burning deepens corners while light dodging lifts eyes and hands without breaking fabric tones
048|红滤镜风景|5|carbon|scenic 32 103 46|black and white red filter|黑白红滤镜效果压深蓝天，让云层和肤色明亮，树叶呈深灰，远景反差清楚|a monochrome red-filter response darkens blue sky and foliage while lifting clouds and skin against a defined distance
049|铂金印相|5|archive|natural 57 176 33|platinum print, matte surface|铂金印相呈现细长灰阶与吸光纸面，深黑略暖，明暗交界没有突然跳变|a matte platinum print with extended gray values, slightly warm blacks and gradual tonal boundaries
050|黑白剧照|5|noir|cinema 38 186 38|film noir still, deep blacks|经典黑白剧照以大片黑位压住背景，面部亮区集中，衣物边线形成清楚的几何层次|a film noir still with broad dark fields, concentrated facial highlights and geometric layers of clothing edges
`,
})
plates.push({
  kind: 'style',
  group: '数字影像',
  rows: `
051|原片质感|0|mist|natural 53 162 9|neutral RAW conversion|接近相机原片的中性转换，保留细小色差和纹理，锐化半径很小，反差自然|a neutral raw conversion with subtle color variation, small-radius sharpening and natural contrast
052|高像素商拍|3|pearl|studio 47 136 6|high-resolution campaign|高像素商业摄影保留发丝交叠、织纹和接缝，边缘有清晰微反差，皮肤过渡柔顺|a high-resolution commercial capture resolving overlapping hair, weave and seams with fine edge contrast and smooth skin tones
053|阴影青灰|2|steel|street 61 148 25|matte urban teal|数字城市调色轻抬青灰黑位，控制黄色饱和度，保留路面与深色衣物的差异|a digital city grade lifts matte teal blacks and controls yellow saturation while separating asphalt from dark cloth
054|平衡高动态|0|ocean|scenic 38 105 11|natural high dynamic range|轻度高动态合成保留天空亮部和暗处衣料，边缘没有明显光晕，色彩接近日常视觉|restrained high dynamic range retains sky highlights and dark fabric with clean edges and natural color
055|粉青双调|3|pastel|graphic 56 175 21|pastel duotone fashion|数字时装双调以浅青色阴影搭配暖粉中间调，白色干净，衣着轮廓保持利落|a digital fashion duotone pairs mint shadows with warm pink midtones, clean whites and crisp garment outlines
056|冷夜高感|0|navy|night 43 135 85|high ISO urban snapshot|数码高感夜景有细小亮度噪点，暗部仍呈蓝黑，人物眼睛和街灯边界清楚|a high-ISO digital night capture with fine luminance noise and defined eyes and lamps over blue-black shadows
057|模拟红外|2|mauve|trees 64 109 42|false-color infrared|伪彩红外呈现淡粉与珍珠白叶片，天空深青，皮肤色调维持自然暖灰，边缘稍柔|false-color infrared with pink and pearl foliage, deep cyan sky and softly resolved warm-gray skin
058|千禧闪拍|0|lilac|flash 35 206 56|Y2K compact flash|千禧年数码卡片机的直闪质感，亮面饰物有明显白点，背景略暗，轻微紫边停在高反差处|an early-2000s compact flash look with white accessory glints, dim surroundings and faint violet fringes at high contrast
059|街机像素|4|club|pixel 45 163 12|pixel illustration, limited palette|像素插画采用受限色板和清晰阶梯边缘，五官以小块色阶概括，阴影用稀疏抖动表现|pixel illustration using a limited palette, stepped edges, block facial tones and sparse shadow dithering
060|低多边形|4|cobalt|facets 58 157 14|low-poly illustration|低多边形插画将人物与环境拆为相接的三角色面，轮廓完整，色彩按受光方向分级|a low-poly illustration of joined triangular planes with intact contours and colors stepped by lighting direction
`,
})
plates.push({
  kind: 'style',
  group: '绘画与纸张',
  rows: `
061|透明水彩|4|pastel|wash 44 142 55|transparent watercolor, soft blooms|透明水彩把浅色平涂与湿画法叠加，纸白保留高光，颜料在衣料边缘自然积聚|transparent watercolor layers pale washes over wet blooms, reserves paper white and pools pigment along garment edges
062|水粉时装稿|4|clay|brush 63 150 41|gouache fashion illustration|哑光水粉以厚薄不一的色块塑造衣物，笔触方向跟随褶皱，五官用细笔收束|matte gouache models clothing in opaque planes with brushwork following folds and fine strokes defining features
063|彩铅肖像|4|soft|etch 51 204 63|colored pencil portrait|细密彩铅排线沿脸部结构与发丝走向叠色，纸面颗粒可见，边缘保留轻微铅迹|layered colored pencil hatching follows facial planes and hair with visible paper tooth and light graphite contours
064|炭笔速写|4|lith|etch 40 162 91|charcoal figure drawing|炭笔速写用粗细变化的线条抓住动势，大面积暗部擦开，局部用橡皮提亮|charcoal gesture drawing with varied line weight, broad rubbed shadows and highlights lifted with an eraser
065|粉彩柔边|4|lilac|pastel 58 176 80|soft pastel on textured paper|干粉彩在有齿纹的纸面层叠，脸颊与衣物边缘柔和交融，高光以少量亮色短笔点出|dry pastel on toothed paper blends cheek and garment edges with a few pale marks for highlights
066|钢笔淡彩|4|ink|ink 37 129 52|pen and wash sketch|细钢笔轮廓有自然断续，淡彩只覆盖受光与阴影的大关系，环境细节用少量线条概括|broken pen contours under limited washes define light and shade with economical marks for setting details
067|古典油画|4|amber|portrait 52 173 38|classical oil portrait, glazing|古典油画逐层罩染肤色，深背景透出暖棕底层，布面纹理与少量厚涂高光清楚|classical oil glazing builds skin over a warm brown ground with visible canvas and restrained impasto highlights
068|厚涂刀画|4|pop|brush 61 135 63|palette knife, thick paint|油彩刀刮出有方向的宽色带，衣物和背景呈厚重肌理，脸部只保留必要转折|broad directional palette-knife strokes build heavy texture in clothing and background with simplified facial planes
069|拼纸海报|4|paper|cut 42 122 56|cut paper collage|手工拼纸以整块撕纸分隔头发、皮肤与衣服，剪边下方有极浅投影，纸纤维清楚|cut paper collage separates hair, skin and cloth with torn shapes, faint edge shadows and visible paper fibers
070|蓝晒印相|4|indigo|print 56 157 52|cyanotype, paper blue|蓝晒效果只用普鲁士蓝与纸白表达层次，发丝末端细亮，画面边缘保留手刷痕迹|a cyanotype in Prussian blue and paper white resolves fine bright hair tips with brushed borders
`,
})
plates.push({
  kind: 'style',
  group: '东方画意',
  rows: `
071|工笔设色|4|paper|ink 50 169 25|fine-line mineral pigment painting|工笔线描保持轮廓均匀，薄层矿物色在衣纹与发丝间分染，背景留出素纸|precise fine-line contours with thin mineral-pigment washes separating cloth and hair against reserved paper
072|水墨留白|4|ink|ink 65 118 46|ink wash, reserved paper|水墨画用浓淡墨阶区分前后，衣摆处有飞白，人物一侧留出大幅空白|ink wash builds depth from changing values with dry-brush gaps at the hem and generous blank paper to one side
073|青绿山水|4|fern|scenic 30 94 39|blue-green landscape painting|青绿山水色调层叠石青与石绿，远山淡化，人物轮廓以清楚细线从环境中分出|layered azurite and malachite landscape tones recede into pale distant hills behind a finely drawn figure
074|绢本淡描|4|ivory|paper 46 157 49|silk painting, pale wash|淡彩绢本呈现细密经纬，肤色薄染，衣物边缘线条纤细，留白带天然丝绢底色|pale washes over visible silk weave with thin skin tones, delicate garment lines and unpainted warm silk
075|古籍木刻|4|carmine|print 57 140 83|woodblock print, key lines|传统木刻以黑色主版线和少量朱红套色表现衣褶与面部，纸张留有轻微压痕|woodblock key lines and restrained cinnabar overprint articulate folds and features over lightly impressed paper
076|春日淡彩|4|mauve|flower 39 136 47|spring watercolor, petal pink|春日淡彩以微粉花色与浅灰绿分出距离，湿润边缘向纸面洇开，五官保持清秀细线|spring watercolor separates petal pink from pale gray-green with damp edges bleeding into paper around precise facial lines
077|青花瓷绘|4|cobalt|ink 52 151 23|blue and white porcelain painting|青花瓷绘以青蓝线条和分水浓淡表达布料与发丝，白色留地带一层柔润釉光|cobalt lines and graded blue washes model cloth and hair on white porcelain with a soft glaze
078|铜版年画|4|maple|print 48 142 67|festive print, vermilion and gold|节庆套色版画使用朱红、暖黄和少量青绿，色版边缘略有错位，人物结构保持清晰|a festive vermilion, gold and green print with slightly offset plates around clearly defined figures
079|竹帘墨影|4|wood|trees 62 164 54|bamboo ink illustration|墨色轻重随竹叶走向变化，人物以较实的轮廓立在淡墨环境前，纸纹从浅色处透出|ink density follows bamboo leaves with firm figure contours before a pale setting and paper grain through thin areas
080|屏风金箔|4|gold|lacquer 38 137 43|gold leaf panel painting|金箔屏风画以不规则金色薄片铺底，衣物采用哑光平涂，发丝以细暗线刻画|a painted folding screen layers uneven gold leaf behind matte garments and fine dark hair strokes
`,
})
plates.push({
  kind: 'style',
  group: '图形叙事',
  rows: `
081|平涂分镜|4|comic|comic 42 152 52|cel shading, clean contours|清晰分层的平涂分镜，面部与衣物只用两到三档明暗，轮廓线稳，背景略简化|a cel-shaded frame with two or three tone levels across face and clothing, steady outlines and simplified surroundings
082|复古网点|4|pop|comic 61 193 98|comic halftone, bold inks|复古印刷漫画采用粗黑轮廓、规则网点与少量高饱和原色，亮面区域保持平整|a retro printed comic with bold black contours, regular halftone dots, saturated primary accents and flat highlights
083|单色线稿|4|carbon|sketch 47 171 35|monochrome contour drawing|黑白线稿通过线条粗细交代前后，服装接缝与发丝分别用直线和细曲线表现，阴影极少|monochrome line art uses weight for depth, straight seams, fine curved hair strokes and sparse shade
084|软色漫画|4|pastel|comic 38 184 28|pastel comic illustration|细棕色轮廓配柔粉色块，阴影边缘圆润，眼神与衣物褶皱由少量清楚的线条表现|fine brown outlines with soft pastel planes, rounded shadows and economical marks defining eyes and garment folds
085|海报双色印刷|4|carmine|poster 69 137 58|two-ink screen print|双色丝网印刷以深墨与朱红建立大块明暗，套色边缘轻微错开，浅色为纸面本色|a two-ink screen print in deep black and vermilion with slight registration offsets and exposed paper highlights
086|几何扁平|4|mint|graphic 49 126 6|flat vector illustration|扁平矢量风格用少量圆弧和折线概括人物，环境拆成重叠色面，阴影边界整洁|flat vector shapes simplify the figure into curves and angles above overlapping planes with crisp shadow boundaries
087|流线装饰画|4|gold|lacquer 54 175 31|ornamental flowing curves|装饰画以连贯曲线描出发丝和衣摆，叶形纹样环绕边缘，金色细线点亮局部|ornamental curves follow hair and hems with leaf motifs at the margins and delicate gold accents
088|粗版速印|4|rust|print 45 112 94|rough block print, ink texture|粗版速印保留油墨不均和纸面颗粒，人体用大块明暗概括，背景细节留少量缺口|rough block printing preserves uneven ink and paper grain with broad figure values and deliberate gaps in background detail
089|蜡笔拼色|4|berry|brush 57 148 88|wax crayon, layered color|多层蜡笔色块露出底层纸纹，边缘有细碎蜡屑状纹理，姿态轮廓简洁可读|layered wax crayon reveals the paper ground with textured flecks along edges and a clear readable pose
090|杂志剪贴|4|rose|collage 32 150 57|editorial collage, printed grain|杂志剪贴将细致人像与印刷色纸并置，裁边清楚，层间有轻微纸张翘起的投影|an editorial collage joins detailed portraiture to printed color fields with sharp cutouts and shadows from lifted paper
`,
})
plates.push({
  kind: 'style',
  group: '实验与氛围',
  rows: `
091|双重曝光|1|fern|double 52 173 61|double exposure, forest silhouette|胶片双重曝光把树梢叠入头发和衣物暗部，面部亮区仍能辨认，保留单一主体轮廓|a film double exposure lays treetops into dark hair and clothing while preserving one readable face and outline
092|银粉留色|2|steel|street 36 133 54|bleach bypass, desaturation|仿留银工艺降低整体饱和度，暗部沉实，高光带金属般清晰反差，肤色只留少量暖意|a bleach-bypass finish with reduced saturation, dense blacks, metallic highlight contrast and faint warmth in skin
093|梦境柔晕|2|pastel|glow 56 191 33|dream diffusion, pearly glow|梦境效果把浅粉与珍珠白晕光限制在高亮区域，眼睛、衣缝和发际线仍然清楚|dreamlike pink and pearl diffusion restricted to highlights while eyes, seams and hairline stay defined
094|青紫未来城|2|neon|cyber 60 128 31|cyber city, luminous cyan|未来城市影像用青色发光面和紫黑深影建立空间，金属与织物对光的响应分别清楚|a futuristic city grade builds depth from cyan panels and violet-black shade with distinct metal and fabric response
095|烟雾黑金|2|gold|night 31 171 65|black gold cinema, smoky air|黑金电影质感以暗色为主，金色亮点克制分散，薄烟让远处反差稍淡，近处轮廓清楚|a black-and-gold still with sparse highlights and thin haze softening distant contrast around defined near edges
096|手涂旧照|1|sepia|vintage 45 187 77|hand-colored vintage print|暖灰旧照片表面叠加局部手工淡彩，脸颊和衣物保留轻微笔触，暗部颗粒可见|a warm gray vintage print with selective hand tinting, faint brushwork over cheeks and clothing and grain in shadow
097|水下蓝绿|2|cyan|water 66 145 36|underwater palette, blue attenuation|水下摄影式蓝绿色衰减，远处红色逐渐消失，近处衣物仍保留暖色差异，细节柔和|underwater blue-green attenuation removes distant reds while keeping subtle warm garment differences and soft detail nearby
098|炫光舞台片|3|club|motion 48 139 43|concert editorial, colored flare|演出画报把蓝紫炫光留在画面边缘，动作轮廓利落，亮片与哑光衣料对比明显|a concert editorial with blue-violet flare at the margins, crisp movement and distinct contrast between sequins and matte cloth
099|静谧暖灰|2|archive|interior 62 165 48|muted warm gray cinema|安静的暖灰电影画面保留极少色彩，明暗沿空间缓缓变化，人物皮肤比环境稍亮|a restrained warm-gray still with minimal color, gradual shifts through space and skin slightly brighter than the room
100|夜色即影即有|1|indigo|analog 40 167 83|instant film, cool violet shadows|夜间即显相纸呈现蓝紫阴影和奶油色亮部，中心锐度略高，边缘有轻微显影不均|an instant night print with violet-blue shadows, creamy highlights, a sharper center and faint uneven development at the edges
`,
})
