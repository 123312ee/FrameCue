import { stylePhrase } from './styling.ts'
import type { Recipe, Language } from './engine.ts'
import { sensitiveText } from './plan-options.ts'
const pair = (name: string, source: string) => ({
  name,
  values: source.split('|').map((s) => s.split('~')),
})
export const sceneControls = {
  time: pair(
    '拍摄时间',
    '清晨蓝调，日光刚越过地平线~cool dawn just as the sun rises|上午，光线清澈~clear mid-morning light|正午，影子短而集中~midday with compact shadows|午后，受光面柔和~soft afternoon light|落日，斜光擦过远景~low setting sunlight skimming the distance|暮色，天空仍有冷蓝余光~blue twilight before nightfall|入夜，远景零星灯光~nightfall with scattered distant lights|深夜，暗部保留层次~late at night with tonal detail in shadow',
  ),
  weather: pair(
    '天气与空气',
    '空气通透，晴朗无云~clear air and cloudless sky|薄云遮日~thin cloud cover|阴天，光影低对比~low-contrast overcast sky|微风轻轻带动发梢~a slight breeze lifts stray strands|雨丝细密，远处被水汽柔化~fine rain veils the distance|刚下过雨，地面有小片积水~small patches of water after rain|轻雾只笼罩远处~light haze in the distance only|零星飘雪，近处雪花稍微虚化~scattered snow with soft foreground flakes|暖湿空气在玻璃上留下水珠~beads of moisture on glass in humid air',
  ),
  source: pair(
    '主光方向',
    '柔光从画面左前方落下~soft key from camera left|柔光从画面右前方落下~soft key from camera right|侧后光勾出发丝边缘~a rear side light outlines individual strands|漫射顶光，阴影集中在接触处~diffuse top light and contact shadows|正面直闪，后方快速变暗~direct frontal flash with rapid falloff|环境散射光，大范围柔和过渡~broad ambient fill and soft transitions|窗格投影错开面部，落在背景~window-frame shadows falling behind the figure|霓虹双色侧光，肤色不过度染色~two-tone neon side light without overpowering skin color',
  ),
  fill: pair(
    '辅助光',
    '白墙反光填亮阴影~white wall bounce to fill shadows|白色反光板轻托暗部~soft white reflector fill|暗侧有负补光，轮廓逐渐收暗~negative fill deepens the unlit side|背后一盏小灯勾亮发梢~a small backlight on the hair|环境光比主光低约一档~ambient exposure a stop below the key|只用现场已有光源~available light only',
  ),
  lens: pair(
    '等效焦距',
    '20 mm 超广角，人物保持在光轴附近~20 mm ultra-wide view with the figure near the optical axis|26 mm 手机主摄视角~26 mm main phone camera view|35 mm 环境人像，保留空间关系~35 mm environmental portrait with spatial context|50 mm 标准镜头，比例自然~50 mm normal lens with natural proportions|70 mm 短焦人像镜头~70 mm short telephoto portrait lens|85 mm 中长焦，适度拉近背景~85 mm portrait view with moderate compression|105 mm 长焦，远景压缩~105 mm telephoto with compressed background|135 mm 长焦，远处景物层叠~135 mm telephoto with layered distant planes',
  ),
  lensFocus: pair(
    '景深和对焦',
    '主体清楚，背景轻微虚化~sharp subject and softly separated background|近处与远景均清楚，保留环境纹理~deep focus with the surrounding texture resolved|浅景深，对焦在最近的可见眼睛~shallow focus on the nearest visible eye|对焦于衣料，接缝细节清楚~focus on fabric and stitching|保留轻微运动拖影，主体轮廓清楚~slight motion trails around a sharp subject|前景失焦，远处灯点柔和~soft foreground and defocused distant lights',
  ),
  palette: pair(
    '调色与层次',
    '白平衡中性，真实肤色~neutral white balance and faithful skin tone|奶油暖调，暗部不泛灰~creamy warmth with solid shadows|高光微暖，暗部偏青~warm highlights with cooler cyan shadows|低饱和复古棕调~muted vintage browns|偏冷清透，保留肤色明度~clean cool grade with natural skin luminance|暗调高反差，亮部不过曝~contrasty low key with protected highlights|日系高调，色彩柔和~soft high-key Japanese editorial colors|自然灰阶，阴影细腻~natural grayscale with nuanced shadows',
  ),
}
export type AtmosKey = keyof typeof sceneControls
export const atmosphereKeys = Object.keys(sceneControls) as AtmosKey[]
export type Atmosphere = Partial<Record<AtmosKey, number>> & { location?: string; objects?: string }
export function readAtmosphere(v: unknown) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw Error('环境设置无效')
  const out: Atmosphere = {}
  for (const [key, val] of Object.entries(v)) {
    if (key === 'location' || key === 'objects') {
      if (typeof val !== 'string' || val.length > 300 || sensitiveText(val))
        throw Error('请检查环境描述。')
      if (val.trim()) out[key] = val.trim()
    } else {
      const k = key as AtmosKey
      if (
        !Object.hasOwn(sceneControls, k) ||
        !Number.isInteger(val) ||
        val < 0 ||
        val >= sceneControls[k].values.length
      )
        throw Error('未知的环境选项。')
      out[k] = val
    }
  }
  return Object.keys(out).length ? out : undefined
}
export function notesFor(r: Recipe, l: Language, ...keys: AtmosKey[]) {
  const a = r.environment
  return keys
    .map((k) => (a?.[k] != null ? sceneControls[k].values[a[k]!][l === 'zh' ? 0 : 1] : ''))
    .filter(Boolean)
    .join(l === 'zh' ? '，' : ', ')
}
export function cameraStyle(r: Recipe, style: string, l: Language) {
  const genre = stylePhrase(r, 'style', l)
  if (genre) return genre
  if (r.environment?.lens == null && !r.styling?.camera) return style
  if (r.parts.style === 0)
    return l === 'zh'
      ? '自然抓拍，保留真实肤质与发丝细节'
      : 'a candid photograph with natural skin and hair detail'
  if (r.parts.style === 1)
    return l === 'zh' ? '彩色胶片质感，暖色高光' : 'color film with warm highlights'
  return style
}

/** Warn before applying an unlikely combination, without discarding intentional
 * flash, gels, staged lighting or a photographer's own description. */
export function checkSetting(r: Recipe, where: string) {
  const warnings: string[] = []
  if (!r.environment && !r.styling?.light && !r.styling?.camera) return warnings
  const location = r.environment?.location || where
  const exterior =
    /海滨步道|海边步道|海滩|沙滩|海岸|户外|大草原|山顶|沙漠|雪原|稻田|山路|山坡|旷野|礁石|公园草地|seaside promenade|beach|open field/i.test(
      location,
    ) && !/露台|房间|室内|窗|阳台|玻璃|酒店|咖啡|木屋/.test(location)
  const light = stylePhrase(r, 'light', 'zh') || notesFor(r, 'zh', 'source')
  const time = notesFor(r, 'zh', 'time')
  const weather = notesFor(r, 'zh', 'weather')
  const camera = stylePhrase(r, 'camera', 'zh')
  if (exterior && /窗光|窗侧|窗外|天窗|百叶窗|落地窗|北窗|南窗|近窗|白窗|纱帘|透过窗|窗框/.test(light))
    warnings.push('场景在开阔的户外，灯光却来自窗边。可改用自然侧光，或在地点里注明窗户的位置。')
  if (
    (/夜晚|深夜|夜间|入夜|夜幕|午夜|夜景/.test(time || location) &&
      /日出|直射阳光|太阳|日光|午后|正午|落日|夕阳|朝阳/.test(light)) ||
    (/上午|午后|正午/.test(time) && /深夜|午夜|夜空|星空|月光|夜灯/.test(light))
  )
    warnings.push('拍摄时间和主光指向不同的时段，请检查时间或灯光。')
  if (
    /晴朗无云/.test(weather) &&
    /雨幕|雨天|阴云|大雪|飘雪|雨夜|细雨|下雨|阴天/.test(location + ' ' + light)
  )
    warnings.push('天气选了晴空，地点或光源又描述了阴雨或下雪。')
  if (r.parts.frame === 1 && /特写|仅保留头肩|只拍脸部/.test(camera))
    warnings.push('当前是全身构图，机位描述包含特写，请检查景别。')
  return warnings
}
