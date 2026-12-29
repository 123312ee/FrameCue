import type { SectionId } from './brief.ts'
const compact = (s: string) =>
  s
    .normalize('NFKC')
    .toLocaleLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, '')
const noChange =
  /^(?:无|无问题|无明显问题|无明显差异|无差异|未发现问题|一致|相符|无需调整|无需修改|没有问题|没有差异|无建议|略|none|ok|no(?:change|issues?|difference|suggestions?)|unchanged|n\/?a)$/i
function similarities(input: string) {
  const parts = new Set<string>()
  for (let i = 0; i < input.length - 2; i++) parts.add(input.slice(i, i + 3))
  return parts
}
// A small VLM may return a caption instead of a critique. Exact and
// near-verbatim echoes aren't actionable feedback. Keep the text untouched.
export function critique(candidate: string, original: string) {
  const message = candidate.trim()
  const clean = compact(
    message.replace(/^(?:建议|检查结果|结论|问题|判断|差异|修改|review|suggestion)\s*[:：]\s*/i, ''),
  )
  const source = compact(original)
  if (!clean || noChange.test(clean) || source.includes(clean)) return ''
  const grams = similarities(clean),
    base = similarities(source)
  let matches = 0
  for (const g of grams) if (base.has(g)) matches++
  if (matches > 0 && matches / grams.size > 0.83) return ''
  if (
    !/建议|应当|不符|冲突|未|缺少|不一致|请|增加|核对|改为|保持|可将|应为|应补|不清|调整|切换|对比|超出|裁掉|矛盾|差异|不合理|模糊|遗漏|偏离|多余|重复|需要|错误|混淆|明确|可改|而非|替换|不同|不够|不足|避免|修正|(?:mistak|should|instead|suggest|recommend|adjust|avoid|missing|wrong|mismatch|differ|change|clarif|correct|conflict|consider|replace|specify|inconsistent|add\b|remove|unclear|revise)/i.test(
      message,
    )
  )
    return ''
  return message
}
export function imageCaution(id: SectionId, description: string) {
  if (!description.trim()) return ''
  if (id === 'pose') return '请按画面左右核对手脚，遮挡处可能有误。'
  if (id === 'person') return '图中人物只作外观参考，年龄等信息请以你的设定为准。'
  if (id === 'scene') return '地点名称可能是推测，请核对可见的背景、栏杆和支点。'
  if (id === 'wardrobe') return '颜色和衣料容易受光线影响，品牌和材料仅凭画面难以确认。'
  return '光线方向可作参考，机型、焦距和拍摄时间无法仅凭画面确认。'
}

// Compare an independent caption with a few concrete constraints. A missing
// word only means the caption failed to confirm it. It is never proof that
// the corresponding object is absent from the image.
type Cue = [name: string, pattern: RegExp]
const signals: Record<SectionId, Cue[]> = {
  person: [
    ['短发', /短发|波波头|齐耳|齐颏|\b(?:bob|short hair)\b/i],
    ['长发', /长发|长直|长卷|及腰发|\blong hair\b/i],
    ['马尾', /马尾|ponytail/i],
    ['盘发', /盘发|发髻|丸子头|\bhair bun\b/i],
    ['刘海', /刘海|\bbangs\b/i],
    ['眼镜', /眼镜|墨镜|glasses/i],
  ],
  wardrobe: [
    ['衬衫', /衬衫|衬衣|衬衣领|\b(?:shirt|blouse)\b/i],
    ['牛仔裤', /牛仔(?:长|短)?裤|牛仔\S{0,4}裤|jeans/i],
    ['短裙', /短裙|迷你裙|mini skirt/i],
    ['连身裙', /连衣裙|连身裙|吊带裙|长裙|\b(?:gown|dress)\b/i],
    ['外套', /夹克|外套|风衣|大衣|\b(?:jacket|coat)\b/i],
    ['针织', /针织|毛衣|毛线|开衫|knit|sweater|cardigan/i],
    ['鞋', /鞋|靴|\b(?:sneakers|heels|boots|shoes)\b/i],
    ['耳饰', /耳(?:环|饰|坠|钉)|earrings?/i],
  ],
  pose: [
    ['杯子', /杯|马克杯|\b(?:mug|cup|teacup|coffee)\b/i],
    ['雨伞', /伞|umbrella/i],
    ['手机', /手机|电话|\b(?:smartphone|phone|mobile)\b/i],
    ['花束', /花束|捧花|束花|握花|bouquet|flowers/i],
    ['书', /书本|翻书|捧书|一本书|\bbook\b/i],
    ['手袋', /手提包|手袋|挎包|购物袋|\b(?:purse|bag|handbag)\b/i],
    ['球拍', /球拍|racket/i],
    ['坐姿', /坐|椅面|座面|seated|sitting/i],
    ['行走', /迈步|行走|散步|迈出|走路|walking|mid-stride/i],
    ['双手', /双手|两手|两只手|both hands|two hands/i],
  ],
  scene: [
    ['海景', /海边|海滩|海岸|海面|海水|海洋|大海|沙滩|海滨|ocean|beach|seaside|\bsea\b/i],
    ['咖啡馆布景', /咖啡|吧台|餐厅|餐馆|cafe|café|coffee|counter/i],
    ['窗边', /窗|window/i],
    ['夜景', /夜晚|夜景|夜间|夜幕|深夜|夜色|night/i],
    ['雨景', /雨|湿漉|rain/i],
    ['室外绿植', /树木|树林|绿植|草坪|绿树|公园|树叶|\b(?:park|trees|foliage)\b/i],
  ],
  camera: [
    ['完整全身', /全身|从头到脚|full.body|full.length|head to toe/i],
    ['半身', /半身|头顶拍到髋|腰部以上|腰以上|waist.up|medium shot/i],
    ['背面机位', /背影视角|从背后|背对|rear view|back view/i],
    ['近景', /近景|脸部特写|close.up/i],
  ],
}
export function crossCheck(k: SectionId, want: string, seen: string) {
  const positive = (s: string) =>
    s.replace(
      /(?:没有|不要|不带|未见|看不到|未拿|并未|缺少|空无|不含|不需要|去掉|未持|无(?!袖|肩|领|缝|带|边|框|痕)|\b(?:no|without|missing)\s)[^，。；、,\n.]{0,26}/gi,
      ' ',
    )
  const required = positive(want),
    observable = positive(seen)
  const missing = signals[k]
    .filter(([, test]) => test.test(required) && !test.test(observable))
    .map((x) => x[0])
  if (!missing.length) return ''
  const tip =
    k === 'pose' && missing.includes('杯子')
      ? '放大核对杯柄和托杯的手。若确实漏画，试「跟随当前构图」与较低重绘强度。'
      : {
          person: '核对发型轮廓和实际可见的配饰。',
          wardrobe: '对照原图检查颜色、衣物轮廓和是否被遮挡。',
          pose: '核对可见手脚、接触点及道具。',
          scene: '核对背景和主要光源。',
          camera: '检查画面四边和关键部位有没有被裁掉。',
        }[k]
  return (
    '本次读图未确认' +
    missing
      .slice(0, 3)
      .map((n) => '「' + n + '」')
      .join('、') +
    '。' +
    tip
  )
}
export function blindFocus(text: string) {
  const parts = [
    '分别写出人物外观、看得见的衣物及颜色、手中物品和支点、背景、最低入镜部位。看不清的内容注明看不清。',
  ]
  if (/杯|瓶|手机|手|道具|握|花束|伞|hold|hand|mug/i.test(text))
    parts.push('特别检查左右手接触的物体，只描述实际看得见的物品。如果空手，说明手上没有物品。')
  if (/颜色|衣|穿|鞋|服饰|cloth|color/i.test(text)) parts.push('分别标出上衣和下装的具体颜色及种类。')
  if (/取景|构图|范围|全身|半身|crop|frame/i.test(text)) parts.push('注明画面是否包含鞋和脚。')
  return parts.join('')
}
