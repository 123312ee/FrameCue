import { accents, accentNames, type Accent, type AccentKind } from './accents.ts'

const lower = (s: string) => s.normalize('NFKC').trim().toLowerCase()
const aliases: Record<AccentKind, [RegExp, string][]> = {
  accessory: [
    [/帽|笠/, '帽子 帽饰'],
    [/包|袋|托特/, '包包 包袋'],
    [/双肩包|书包/, '背包'],
    [/冠|钗|步摇|旗头|抹额|鬓花/, '发饰 头饰'],
  ],
  prop: [
    [/单反|拍立得/, '相机'],
    [/麦$/, '麦克风 话筒'],
    [/单车/, '自行车'],
    [/伞/, '雨伞'],
    [/扇/, '扇子'],
  ],
  furniture: [
    [/椅/, '椅子'],
    [/凳/, '凳子'],
    [/桌/, '桌子'],
  ],
  light: [[/./, '光线 灯光']],
}

const index = accents.map((card) => {
  const { kind, name, group, code, tags, zh, en, cue } = card
  const terms = aliases[kind].filter(([pattern]) => pattern.test(name)).map(([, value]) => value)
  // A combined group such as “沙发与卧具” is searchable as a whole, but
  // looking for a sofa should not match every bed in the same group.
  const category = group.includes('与') ? '' : group
  const text = lower([name, code, accentNames[kind], category, tags, zh, en, cue, ...terms].join(' '))
  return {
    card,
    title: lower(name),
    code: lower(code),
    text,
    english: ' ' + text.replace(/[^a-z0-9]+/g, ' ') + ' ',
  }
})

// The gallery and the picker share one index. An exact label takes priority over
// the same phrase appearing incidentally in someone else's description.
export function findAccents(text: string): Accent[] {
  const query = lower(text).replace(/^#?\s*(x[cftl])[\s_-]*(\d{3})$/, '$1$2')
  const words = query.split(/[\s,，+]+/).filter(Boolean)
  if (!words.length || /^[a-z]$/.test(query)) return []
  if (/^x[cftl]\d{0,3}$/.test(query))
    return index.filter((item) => item.code.startsWith(query)).map((item) => item.card)
  const direct: Accent[] = [],
    titled: Accent[] = [],
    rest: Accent[] = []
  for (const item of index) {
    if (item.title === query || item.card.group === query) direct.push(item.card)
    else if (words.every((w) => item.title.includes(w))) titled.push(item.card)
    else if (
      words.every((w) =>
        /^[a-z]+$/.test(w)
          ? item.english.includes(' ' + w + (w.length === 1 ? ' ' : ''))
          : item.text.includes(w),
      )
    )
      rest.push(item.card)
  }
  return [...direct, ...titled, ...rest]
}

export function searchAccents(kind: AccentKind, text: string, group: string) {
  const pool = lower(text) ? findAccents(text) : accents
  return pool.filter((x) => x.kind === kind && (!group || x.group === group))
}
