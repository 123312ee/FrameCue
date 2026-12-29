import type { Design } from './closet-catalog.ts'
import type { Piece } from './closet.ts'

/** Plain, deterministic cues shared by the flat drawing and the legacy
 * recipe adapter. Hand-edited controls take priority over the catalog. */
export function cutNeck(p: Piece, d: Design): Piece['neck'] {
  if (p.neck) return p.neck
  const s = d.name + d.detail
  if (/斜肩|单肩/.test(s)) return 'one'
  if (/一字肩|露肩/.test(s)) return 'off'
  if (/挂脖|系颈/.test(s)) return 'halter'
  if (/深[Vv]|大[Vv]|低[Vv]/.test(s)) return 'deep'
  if (/[Vv]领|交叠领|交叉领/.test(s)) return 'v'
  if (/船领|船形领/.test(s)) return 'boat'
  if (/心形领|心领|桃心/.test(s)) return 'heart'
  if (/方领|方形领/.test(s)) return 'square'
  if (/高领|立领|烟管领/.test(s)) return 'high'
  if (/翻领|翻折领|驳领|尖领|小圆领片/.test(s)) return 'collar'
  if (/细肩带|吊带/.test(s)) return 'strap'
  if (/圆领/.test(s)) return 'round'
  const byForm: Record<string, Piece['neck']> = {
    bra: 'strap',
    bustier: 'heart',
    teddy: 'strap',
    halter: 'halter',
    wrap: 'v',
    slip: 'strap',
    vest: 'v',
    off: 'off',
    one: 'one',
    qipao: 'high',
    strap: 'strap',
    gown: 'strap',
    shirt: 'collar',
    polo: 'collar',
    romper: 'collar',
    denim: 'collar',
    blazer: 'collar',
    coat: 'collar',
    biker: 'collar',
    trench: 'collar',
  }
  return Object.hasOwn(byForm, d.form) ? byForm[d.form] : 'round'
}
export function narrowStraps(p: Piece, d: Design) {
  if (p.neck === 'strap') return true
  if (!['strap', 'gown', 'slip'].includes(d.form) || (p.sleeve && p.sleeve !== 'bare')) return false
  return ['v', 'deep', 'strap', 'square', 'heart', 'round', 'boat'].includes(cutNeck(p, d) ?? '')
}
export function cutSleeve(p: Piece, d: Design): NonNullable<Piece['sleeve']> {
  if (p.sleeve) return p.sleeve
  if (p.neck === 'strap' || p.neck === 'halter') return 'bare'
  const s = d.name + d.detail
  if (/无袖|背心|吊带/.test(s)) return 'bare'
  if (/泡泡?袖|蓬袖/.test(s)) return 'puff'
  if (/灯笼袖|气球袖/.test(s)) return 'lantern'
  if (/喇叭袖|阔袖|宽袖/.test(s)) return 'bell'
  if (/短袖|飞袖|盖袖/.test(s)) return 'short'
  if (/卷袖|卷起袖/.test(s)) return 'rolled'
  if (/五分袖|及肘|七分袖/.test(s)) return 'elbow'
  if (/长袖/.test(s)) return 'long'
  if (
    [
      'slip',
      'strap',
      'halter',
      'bandeau',
      'one',
      'gown',
      'off',
      'tank',
      'swim',
      'vest',
      'bra',
      'bustier',
      'teddy',
    ].includes(d.form)
  )
    return 'bare'
  if (d.form === 'puff') return 'puff'
  if (['tee', 'qipao', 'polo', 'romper'].includes(d.form)) return 'short'
  return d.form === 'bell' || d.form === 'kimono' ? 'bell' : 'long'
}
export function cutPattern(p: Piece, d: Design) {
  if (p.pattern) return p.pattern
  const s = d.name + d.detail
  if (/菱[纹格]/.test(s)) return 'net'
  if (/棋盘|方格|格纹|格子|格呢|千鸟/.test(s)) return 'check'
  if (/竖纹|竖条|纵条|纵向条|竖线/.test(s)) return 'stripe'
  if (/横纹|横条|间条/.test(s)) return 'line'
  if (/条纹|条子/.test(s)) return 'stripe'
  if (/波[点普]|圆点|点点|小点|珠点|斑点/.test(s)) return 'dot'
  if (/碎花|满印花|小花印|花卉印|花朵图案/.test(s)) return 'petal'
  if (/水波纹|波浪纹/.test(s)) return 'water'
  if (/星星|星点|散星/.test(s)) return 'stars'
  if (/人字纹/.test(s)) return 'twill'
  if (/绞花|麻花纹/.test(s)) return 'rope'
  if (/菱形绗线|菱形绗缝/.test(s)) return 'quilt'
  return undefined
}
export function cutLength(p: Piece, d: Design): Piece['length'] {
  if (p.length) return p.length
  const s = d.name + d.detail
  if (/曳地|拖地|及地|拖尾|落地|扫地/.test(s)) return 'floor'
  if (/及踝|至踝|脚踝|脚面|鞋面|长摆|长裙|长裤|九分裤/.test(s)) return 'ankle'
  if (/至小腿|小腿中|七分裤|至膝下|中长裙|过膝/.test(s)) return 'midi'
  if (/及膝|膝间|到膝/.test(s)) return 'knee'
  if (/膝上|短裙|短摆|迷你裙/.test(s)) return 'mini'
  if (/大腿中部|及大腿/.test(s)) return 'thigh'
  if ((d.slot === 'top' || d.slot === 'outer') && /过胯|盖胯|盖臀|及臀|盖住臀|盖过臀/.test(s))
    return 'hip'
  if ((d.slot === 'top' || d.slot === 'outer') && /短款|露腰|短上衣|短版|露脐|齐腰/.test(s))
    return 'crop'
  return undefined
}
export const heightByLength: Record<NonNullable<Piece['length']>, number> = {
  crop: 141,
  hip: 181,
  thigh: 225,
  mini: 243,
  knee: 268,
  midi: 314,
  ankle: 359,
  floor: 382,
}
