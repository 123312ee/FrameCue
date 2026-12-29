import { accentKinds, selected } from './accents.ts'
import { referenceCode, viewCount } from './shisei.ts'
import trialPoses from '../art/trial-poses.json' with { type: 'json' }
import manifest from '../art/studio.json' with { type: 'json' }
import { readManifest, selectEntry, selectLook, type Pack, type Entry } from './packs.ts'
import { diff, fromPreset, type Recipe, type Saved, matchingPose, option, prompt } from './engine.ts'
import { poses, fields } from './catalog.ts'
import { asset } from './assets.ts'

/** Local assets are resolved only from the package compiled with the application.
 * User packs cannot opt in to built-in behavior or supply arbitrary URLs. */
let core: Pack | undefined
export function catalog(addon?: Pack): Pack {
  if (!core) {
    core = readManifest(manifest)
    for (const [i, entry] of core.entries.entries()) {
      const record = manifest.entries[i]
      entry.builtin = /^B[FHMSW]\d+$/.test(entry.data.code)
      entry.source = entry.builtin ? 'base' : 'studio'
      if (entry.kind === 'pose' && /^I\d+$/.test(entry.data.code)) entry.indoor = true
      if (
        'credit' in record &&
        record.credit?.source.startsWith('https://commons.wikimedia.org/wiki/File:')
      )
        entry.credit = record.credit
      const file = 'assets/' + record.file
      // Lazy access avoids decoding all the JPEGs in the standalone file at startup.
      Object.defineProperty(entry.visual, 'url', { get: () => asset(file), enumerable: true })
    }
    // Keep the built-in book separate from editable local saves and imported text.
    const entries = core.entries
    const faces = entries.filter((e) => e.kind === 'face')
    const hair = entries.filter((e) => e.kind === 'hair')
    const cast = (r: Recipe, i: number) => {
      if (i < 6) return r
      // The original six presets stay intact. The remaining pages alternate
      // models, and a new block pairs the same face with different hair.
      const n = i - 6
      const round = Math.floor(n / faces.length)
      const a = selectEntry(r, faces[(n * 5 + round) % faces.length])
      const b = selectEntry(a, hair[(n * 7 + round * 3) % hair.length])
      b.parts.build = [3, 4, 1, 5, 3, 6, 2, 7, 4, 3, 0, 1][(n + round * 5) % 12]
      return b
    }
    core.recipeBook = core.looks.map((look, i) => ({
      title: (
        String(i + 1).padStart(3, '0') +
        ' · ' +
        look.outfit.data.name +
        ' × ' +
        look.pose.data.name
      ).slice(0, 50),
      recipe: cast(
        selectLook(
          fromPreset(
            look.outfit.builtin && look.pose.builtin && look.scene.builtin ? look.outfit.base : 0,
          ),
          look,
        ),
        i,
      ),
    }))
    // Pair each unedited, locally generated sample with the exact public look
    // and settings used to render it. Only attach a seed to an unchanged look.
    for (const [code, title, file, seed] of [
      ['T01', '石榴红 · 交叉步', 'trial-garnet.png', 271814],
      ['T09', '日落橙 · 转身', 'trial-sunset.png', 28471],
      ['W09', '松石双排扣西装 · 插袋', 'trial-teal.png', 18527],
    ] as const) {
      const item = core.recipeBook.find((x) => x.recipe.custom.outfit?.code === code)!
      const recipe = structuredClone(item.recipe)
      const shot = { pass: 'quick' as const, seed, pose: true, adapt: true }
      if (recipe.parts.build === 3) item.shot = { ...shot }
      recipe.parts.build = 3
      recipe.basedOn = bookNumber(item, core.recipeBook.indexOf(item))
      core.examples.push({
        title,
        recipe,
        shot,
        shotJoints: trialPoses[seed],
        photo: {
          get url() {
            return asset('assets/' + file)
          },
          cols: 1,
          rows: 1,
          index: 0,
          aspect: 3 / 4,
        },
      })
    }
    // Original outputs using public references. These are visual examples
    // without local seeds. One also demonstrates a specific 3D camera.
    for (const [n, title, file, lens] of [
      [425, '榛子格裙 · 公园晨光', 'guide-park.png', undefined],
      [430, '薄荷花瓣裙 · 街角花店', 'guide-430.png', undefined],
      [413, '金扇鱼尾裙 · 水晶舞厅', 'guide-413.png', { yaw: -38, pitch: 5 }],
    ] as const) {
      core.examples.push({
        title,
        recipe: { ...structuredClone(core.recipeBook[n - 1].recipe), basedOn: n },
        lens,
        publicInput: n,
        photo: {
          get url() {
            return asset('assets/' + file)
          },
          cols: 1,
          rows: 1,
          index: 0,
          aspect: 3 / 4,
        },
      })
    }
  }
  if (!addon) return core
  const indoor = new Map(core.entries.filter((c) => c.indoor).map((c) => [keyFor(c), c.data.zh]))
  for (const c of addon.entries) {
    c.source = 'import'
    if (indoor.get(keyFor(c)) === c.data.zh) c.indoor = true
  }
  const ids = new Set(addon.entries.map(keyFor))
  const keep = (item: Entry) => !ids.has(keyFor(item))
  return {
    title: addon.title,
    recipeBook: addon.recipeBook ?? core.recipeBook,
    entries: [...addon.entries, ...core.entries.filter(keep)],
    looks: [
      ...addon.looks,
      ...core.looks.filter((look) => keep(look.outfit) && keep(look.pose) && keep(look.scene as Entry)),
    ],
    // The optional book has its own numbering system.
    examples: [
      ...addon.examples,
      ...core.examples.map((ex) => {
        if (!addon.recipeBook) return ex
        const recipe = { ...ex.recipe }
        delete recipe.basedOn
        return { ...ex, recipe }
      }),
    ],
    defaultLocks: addon.defaultLocks,
    close: addon.close,
    addon,
  }
}

export function isSelected(r: Recipe, item: Entry) {
  if (item.builtin) {
    return item.kind === 'pose'
      ? matchingPose(r) === item.base
      : !r.custom[item.kind] && r.parts[item.kind] === item.base
  }
  const selected = r.custom[item.kind]
  return selected?.code === item.data.code && selected?.zh === item.data.zh
}
export function keyFor(x: Entry) {
  return x.kind + '-' + x.data.code
}
export function favoriteKey(x: Entry) {
  const prefix = (x.source ?? 'import') + '-' + keyFor(x)
  if (x.source === 'base' || x.source === 'studio') return prefix
  // A local, stable discriminator: don't store the text or temporary blob URL.
  let id = 5381
  for (const ch of [x.data.name, x.data.zh, x.data.en, x.group].join('\n'))
    id = (Math.imul(id, 33) ^ ch.codePointAt(0)!) >>> 0
  return prefix + '-' + id.toString(36)
}
export type Shelf = 'all' | 'import' | 'studio' | 'favorite' | 'views'

const normalize = (q: string) =>
  q
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[\s·_\-]/g, '')
const canonical = (q: string) => normalize(q).replace(/^(spaghettistrap|miniskirt|sidecutout)s$/, '$1')
const aliases = [
  ['吊带', '细带', '细肩带', 'spaghetti strap', '细吊带'],
  ['深V', '深开V', 'deep V', 'plunging V'],
  ['V领', '深V', '交叠V', 'V形领', 'Vneck'],
  ['蕾丝', '花边', 'lace'],
  ['丝袜', '连裤袜', '薄丝', 'tights', '袜装'],
  ['半身', '半身照', '腰部', '到髋'],
  ['私房', '室内人像', '居家', '家居', '床沿', '梳妆台', '纱帘', '沙发', '暖灯', '更衣镜'],
  ['短裙', '迷你裙', 'mini skirt', '短款半裙', '短款百褶裙'],
  ['短裤', 'shorts', '热裤'],
  ['肩带', '细带', '宽带', '吊带'],
  ['站姿', '站立', '站在'],
  ['蹲姿', '下蹲', '蹲下', '深蹲', 'squat'],
  ['跪姿', '跪地', '跪立', '弓步', 'kneeling'],
  ['卧姿', '侧卧', '俯卧', '仰卧', '仰面平躺', 'reclining'],
  ['比心', '指尖心', '爱心', '半颗心', 'heart'],
  ['影棚', '摄影棚', '无缝纸', 'studio'],
  ['旗袍', 'qipao', 'cheongsam'],
  ['多视角', '多角度'],
  ['晚礼服', '晚装', '礼裙', '晚宴', 'gown'],
  ['坐姿', '坐下', '坐在', '坐着', '半坐', '侧坐'],
  ['裙装', '连衣裙', '礼裙', '裙子', '半裙', '吊带裙', '短裙'],
  ['杯子', '咖啡杯', '白瓷杯', '茶杯', '捧杯', '递杯'],
  ['手机', '电话', 'smartphone'],
  ['紧身', '修身', '包身', '贴身', 'bodycon', 'fitted'],
  ['露背', '开背', '美背', '低背', '后背镂空', 'open back', 'backless'],
  ['透视', '透纱', '半透明', '轻透', '薄透', '透明外层', '薄纱', '网纱', 'sheer'],
  ['侧腰', '腰侧', '腰部镂空', 'side cutout'],
  ['露肩', '一字肩', '斜肩', 'off shoulder'],
  ['泳装', '泳衣', '泳裤', '比基尼', 'swimsuit', 'bikini'],
].map((row) => row.map(normalize))
// Keep Latin word boundaries: "in place" is not lace and "short sleeves" are not shorts.
const latin = (q: string) =>
  ' ' +
  q
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(
      /\b(spaghetti straps?|mini skirts?|deep v|plunging v|v neck|open back|body con|side cutouts?|off shoulder)\b/g,
      canonical,
    )
    .replace(/\b(spaghettistrap|miniskirt|sidecutout)s\b/g, '$1') +
  ' '
// Legacy search terms referred to the hairstyles drawn on the original face cards.
const originalFaceNames = ['元气短发', '温柔长卷', '清冷黑长直', '活力马尾', '松弛丸子头', '古典低髻']
const index = new WeakMap<Entry, { raw: string; words: string }>()
function searchable(item: Entry) {
  if (!index.has(item)) {
    const c = item.data
    const all = [
      c.code,
      item.kind === 'outfit' && item.source === 'studio' && /^[TN]\d{2}$/.test(c.code) ? '新款' : '',
      viewCount(referenceCode(item) ?? '') > 1 ? '多视角 多角度' : '',
      item.source === 'studio' && /^N\d{2}$/.test(c.code) ? '原创新作' : '',
      c.name,
      item.builtin && item.kind === 'face' ? originalFaceNames[item.base] : '',
      { outfit: '穿搭服装', pose: '拍照动作', scene: '场景', hair: '发型', face: '外形脸型' }[item.kind],
      c.zh,
      c.en ?? '',
      c.keywords ?? '',
      item.kind === 'outfit' ? '' : item.group,
      ((item.kind === 'pose' && /^I\d+$/.test(c.code)) ||
        (item.kind === 'outfit' && /^[LV]\d+$/.test(c.code))) &&
      item.source === 'studio'
        ? '室内人像 私房'
        : '',
      item.context?.join(' ') ?? '',
      c.shot !== undefined ? ['半身', '全身', '膝下', '近景', '大腿中段'][c.shot] : '',
    ].join(' ')
    index.set(item, { raw: normalize(all), words: latin(all) })
  }
  return index.get(item)!
}
export function matches(item: Entry, query: string) {
  const combined = query
    .normalize('NFKC')
    .replace(
      /spaghetti\s+straps?|mini\s+skirts?|深\s+v|v\s+neck|deep\s+v|plunging\s+v|open\s+back|body\s+con|side\s+cutouts?|off\s+shoulder/gi,
      canonical,
    )
  const q = combined
    .trim()
    .split(/[\s,，+]+/)
    .filter(Boolean)
    .map(canonical)
  if (!q.length) return true
  const { raw, words } = searchable(item)
  const includes = (term: string) =>
    /^[a-z]+$/.test(term)
      ? words.includes(' ' + term + ' ') || normalize(item.data.code).startsWith(term)
      : raw.includes(term)
  return q.every((word) => {
    if (includes(word) || normalize(item.group) === word) return true
    const row = aliases.find((v) => v.includes(word))
    if (!row) return false
    if (row[0] === normalize('私房') && word !== row[0] && word !== row[1] && word !== row[2])
      return false
    return row.some(includes)
  })
}

// Only a whole number is a lookbook query. Codes such as T01 and
// free-text searches such as "斜阳 3:4" still belong to the card index.
export function lookNumber(text: string) {
  const m = text
    .normalize('NFKC')
    .trim()
    .match(/^(?:(?:第|#|编号|搭配(?:册)?|no\.?)\s*)?(\d{1,6})\s*(?:组|号|套)?$/i)
  return m ? Number(m[1]) : undefined
}
export function bookNumber(entry: Saved, index: number) {
  const n = Number(entry.title.match(/^(\d{1,3})\s*[·.、-]/)?.[1])
  return n > 0 && n <= 500 ? n : index + 1
}
// Imported books can reference the bundled wardrobe too. A matching ID
// on its own does not turn an unrelated imported design into a release look.
const recentOutfits = new Map(
  manifest.entries
    .filter((e) => e.kind === 'outfit' && /^(WC\d{3}|N\d{2})$/.test(e.code))
    .map((e) => [e.code, e.zh]),
)
export function recentLook(entry: Saved) {
  const outfit = entry.recipe.custom.outfit
  return !!outfit && recentOutfits.get(outfit.code) === outfit.zh
}
// A book number is provenance. An edited look must not appear to be a
// preset someone else can recover by just typing the same number.
export function changesFromBook(r: Recipe, pack?: Pack) {
  if (!r.basedOn) return
  const entries = r.builtInBook ? catalog().recipeBook : pack?.recipeBook
  const original = entries?.find((entry, i) => bookNumber(entry, i) === r.basedOn)
  return original ? diff({ ...original.recipe, rich: r.rich }, r) : undefined
}

export function findBook(items: Saved[], query: string) {
  const n = lookNumber(query)
  return n === undefined
    ? findRecipes(items, query)
    : items.map((entry, i) => ({ entry, i })).filter(({ entry, i }) => bookNumber(entry, i) === n)
}
// An imported book owns its index. A built-in sample with the same
// number in a different book must not be offered as a paired result.
export function bookExample(pack: Pack | undefined, entry: Saved, i: number) {
  if (!pack) return
  const n = bookNumber(entry, i)
  const examples = pack.addon?.recipeBook
    ? pack.addon.examples
    : pack.examples.slice(pack.addon?.examples.length ?? 0)
  return examples.find((e) => e.recipe.basedOn === n)
}
const recipeIndex = new WeakMap<Saved, string>()
export function findRecipes(items: Saved[], query: string) {
  const norm = (str: string) =>
    str
      .normalize('NFKC')
      .toLowerCase()
      .replace(/深\s+v/g, '深v')
  const words = norm(query).trim().split(/\s+/).filter(Boolean)
  return items
    .map((entry, i) => ({ entry, i }))
    .filter(({ entry }) => {
      if (!words.length) return true
      if (entry.recipe.basedOn && lookNumber(query) === entry.recipe.basedOn) return true
      if (!recipeIndex.has(entry)) {
        const { title, recipe: r } = entry
        recipeIndex.set(
          entry,
          norm(
            [
              title,
              r.basedOn ? `#${r.basedOn} #${String(r.basedOn).padStart(3, '0')} 第${r.basedOn}组` : '',
              entry.language === 'en' ? '英文 English' : entry.language === 'sd' ? 'SD 标签' : '中文',
              entry.plan ? '千问 ' + entry.plan.model : '',
              entry.orbit ? '机位 3d 视角 camera ' + Math.round(entry.orbit.view.yaw) + '°' : '',
              r.subject,
              r.note,
              ...accentKinds.flatMap((k) => {
                const a = selected(r, k)
                return a ? [a.name, a.zh, a.en, a.code, a.tags] : []
              }),
              r.edit?.positive,
              r.edit?.negative,
              prompt(r).positive,
              ...(
                [
                  'build',
                  'mood',
                  'fabric',
                  'panel',
                  'cover',
                  'shoes',
                  'hosiery',
                  'style',
                  'angle',
                  'frame',
                  'prop',
                ] as const
              ).flatMap((k) => [fields[k][r.parts[k]].name, fields[k][r.parts[k]].en]),
              r.parts.hosiery > 0 && r.parts.hosiery < 8 ? '丝袜 连裤袜' : '',
              r.custom.pose?.name || poses[matchingPose(r)]?.name,
              ...(['face', 'hair', 'outfit', 'scene'] as const).flatMap((k) => [
                option(r, k).name,
                option(r, k).zh,
              ]),
              ...Object.values(r.custom).flatMap((x) => [x?.code, x?.name, x?.zh, x?.en]),
            ].join(' '),
          ),
        )
      }
      const text = recipeIndex.get(entry)!
      return words.every((word) => text.includes(word))
    })
}
