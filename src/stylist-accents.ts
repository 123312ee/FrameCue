import { extraSupports, selected, type Accent } from './accents.ts'
import type { Recipe } from './engine.ts'
import type { location, movement } from './stylist-fit.ts'

type Location = ReturnType<typeof location>
type Move = ReturnType<typeof movement>

// A set object never fulfils a hand grip. For example, the racket on its
// stand cannot be the single racket described by a player's serving gesture.
const handObjects = new Map<string, number>([
  ['XT013', 2],
  ['XT025', 2],
  ['XT032', 3],
  ['XT026', 4],
  ['XT027', 8],
  ['XT028', 8],
  ['XT014', 13],
  ['XT015', 13],
  ['XT016', 15],
  ['XT022', 15],
])

export function layers(r: Recipe) {
  const accessory = selected(r, 'accessory')
  const prop = selected(r, 'prop')
  const furniture = selected(r, 'furniture')
  const light = selected(r, 'light')
  const hidden = [accessory, prop, furniture].find((x) => x?.hideClose)
  // Evaluate a possible wider composition even when the draft is a close-up.
  // A locked close-up is checked before pairing and will never use this set.
  const support = furniture ? extraSupports({ ...r, parts: { ...r.parts, frame: 1 } }) : []
  const held = prop && handObjects.get(prop.code)
  const bag = accessory && /包袋|绣袋/.test(accessory.group)
  const hat = accessory && /帽|斗笠|编笠|凤冠|旗头/.test(accessory.name)
  const blocked = (m: Move) => {
    if (held && held === m.prop) return '手持道具与静物重复，请换一项'
    if (bag && m.prop === 7) return '手提包与所选包袋重复，请换一项'
    if (hat && /发顶|梳开|梳齿|别住一缕发|别发夹/.test(m.data.zh + m.data.name))
      return '帽饰挡住梳发动作，请换一项'
    if (accessory?.tags.includes('backpack') && /仰卧|平躺/.test(m.data.zh))
      return '仰卧时请换下背包或调整动作'
    return ''
  }
  return { support, furniture, light, prop, hidden, blocked }
}

type Layers = ReturnType<typeof layers>
const daytime = /晴日|白昼|白天|正午|上午|清晨|晨光|晨间|晴窗|晴雪|阳光/
const nighttime = /夜|霓虹|傍晚/
const sun = new Set([
  'XL002',
  'XL003',
  'XL004',
  'XL005',
  'XL007',
  'XL011',
  'XL013',
  'XL014',
  'XL015',
  'XL019',
  'XL020',
  'XL021',
  'XL023',
  'XL053',
])
const afterDark = new Set(['XL009', 'XL010', 'XL027', 'XL028', 'XL029', 'XL032', 'XL034'])

// Search labels can mention optional night and daytime variants of the same
// room. Only the visible scene name and the retained place wording set a time.
const setting = (s: Location) => s.data.name + ' ' + (s.data.placeZh || s.data.zh)

// A held scene can be re-lit. Its palette is a default, not the only possible
// light. The six stock scenes still obey the editor's day/night warnings.
export function paletteFits(s: Location, light: number) {
  if (s.light === light) return true
  if (s.item) return false
  if (!s.data.code) return (s.base === 2) === (light === 2)
  if (light === 2) return !daytime.test(setting(s))
  if ([0, 3, 4].includes(light)) return !nighttime.test(setting(s))
  return true
}

// A few light descriptions explicitly name a physical source. Ranking alone
// cannot keep snow off the floor of a dance studio. Test proposed locations
// only; an existing location retained by the photographer has no item.
export function lightFits(light: Accent | undefined, s: Location) {
  if (!light || !s.item) return true
  if (sun.has(light.code) && nighttime.test(setting(s))) return false
  if (afterDark.has(light.code) && daytime.test(setting(s))) return false
  const outside = s.tags.has('outside')
  const hasWindow =
    s.tags.has('window') || s.tags.has('curtain') || /窗|玻璃顶|window|skylight/i.test(s.text)
  switch (light.code) {
    case 'XL003':
    case 'XL004':
      return !/暮色|落日|夕阳/.test(setting(s))
    case 'XL020':
      return (outside || hasWindow) && /林|树|枝|叶|花园|竹|松|温室|tree|foliage|woodland/i.test(s.text)
    case 'XL021': // Sun reflecting off snow
      return s.snow
    case 'XL022': // A distant glimpse of the sea in a coastal town cannot cast ripples on clothing.
      return /泳池|泳馆|池畔|海[岸边滩]|沙[滩岸]|水面|水巷|水道|荷池|碧潭|瀑布|湖[心岸畔面水]|河[面岸埠]|[滨沿]江|溪流|潟湖|pool|beach|river|lake|lagoon|canal|pond|stream|waterfront/i.test(
        setting(s),
      )
    case 'XL013': // Diffuse window light falls into a room, not onto a street
    case 'XL014':
    case 'XL015':
    case 'XL017':
    case 'XL034':
      return !outside && hasWindow
    case 'XL016':
      return !outside && (s.tags.has('curtain') || /纱帘|curtain/i.test(s.text))
    case 'XL018':
      return !outside && (s.tags.has('door') || /门口|门框|doorway/i.test(s.text))
    case 'XL025':
      return !outside
    case 'XL027':
      return outside
    case 'XL029':
      return (
        outside && (s.tags.has('road') || s.tags.has('lamp') || /街|巷|路灯|车站|street/.test(s.text))
      )
    case 'XL032':
      return (
        outside &&
        (s.tags.has('road') || /车道|车站|路口|街巷|隧道|停车场|road|street|parking/i.test(s.text))
      )
    default:
      return true
  }
}

// Lighting is an explicit layer, not an instruction to reapply the old
// scene's color. Prefer locations where the chosen source makes sense.
function lightScore(light: Accent, s: Location) {
  const { tags, text } = s
  if (light.group === '天光时刻') return tags.has('outside') ? 3 : 0
  if (light.code === 'XL017' && /天窗|玻璃顶|skylight/i.test(text)) return 6
  if (/窗|纱/.test(light.name)) return tags.has('window') || tags.has('curtain') ? 4 : 0
  if (light.name.includes('门口')) return tags.has('door') ? 4 : 0
  if (light.code === 'XL022')
    return /泳池|潟湖|碧潭|河面|荷池|水巷|沙滩|湖岸|湖心|pool|lagoon/i.test(text) ? 4 : 0
  if (light.name.includes('树冠')) return /林|树|花园/.test(text) ? 4 : 0
  if (/台灯/.test(light.name)) return tags.has('lamp') ? 4 : 0
  if (/霓虹|街灯|车灯/.test(light.name)) return /路口|街|霓虹|车站/.test(text) ? 4 : 0
  if (/舞台|舞池/.test(light.name)) return /舞厅|舞台|酒吧/.test(text) ? 4 : 0
  if (light.group === '人像布光' || light.group === '色片与投影') return s.studio ? 2 : 0
  return s.light === light.ambient ? 1.5 : 0
}

export function setLocation(s: Location, set: Layers): Location {
  const { support, furniture, light, prop } = set
  if (!furniture && !light && !prop) return s
  let score = s.score + (light ? lightScore(light, s) : 0)
  if (furniture && !s.studio) {
    const outside = s.tags.has('outside')
    if (furniture.group === '户外家具') score += outside ? 2 : -1
    else if (outside) score -= 2
    if (furniture.group === '东方家具' && s.classic) score += 2
    if (furniture.group === '沙发与卧具' && s.home) score += 2
  }
  if (prop?.code === 'XT032' && s.tags.has('court')) score += 4
  if (prop?.code === 'XT034' && s.water) score += 4
  if (prop?.group === '东方器物' && s.classic) score += 2
  const data = support.length ? { ...s.data, provides: [...new Set([...s.tags, ...support])] } : s.data
  const home = s.home || (s.studio && support.some((tag) => ['sofa', 'bed', 'vanity'].includes(tag)))
  const bench = s.bench || support.includes('bench')
  return { ...s, data, home, bench, score, light: light?.ambient ?? s.light }
}

export function supportName(m: Move, set: Layers) {
  return m.data.requires?.some((tag) => set.support.includes(tag)) ? set.furniture?.name : undefined
}
