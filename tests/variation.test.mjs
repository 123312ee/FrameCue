import test from 'node:test'
import assert from 'node:assert/strict'
import { actionParts } from '../src/catalog.ts'
import { change, exportSaved, fromPreset, keys, problems, prompt, readSaved } from '../src/engine.ts'
import { batch, parseTags, randomFor, renderTags } from '../src/mix.ts'
import { catalog, favoriteKey, keyFor, matches } from '../src/library.ts'
import { readManifest, selectEntry, selectLook, shuffleWithCards } from '../src/packs.ts'
import { plate } from '../src/studio.ts'

const core = catalog()
const unlocked = new Set()
const card = (kind, code, zh, extra = {}) => ({
  kind,
  code,
  file: 'a.jpg',
  name: '夏日',
  base: 0,
  zh,
  ...extra,
})
const pack = (entries, looks = [], title = '旧图卡') =>
  readManifest({ format: 'framecue-pack/1', title, entries, looks })
const edited = () => ({
  ...fromPreset(0),
  edit: { lang: 'zh', positive: '手改稿里的一片蓝海', negative: '帆船' },
})
// The old schema allowed a text-only location and no styling or pose metadata.
function legacyPack() {
  return pack(
    [card('outfit', 'O1', '红色短外套'), card('pose', 'I01', '侧身抬头')],
    [{ outfit: 'O1', pose: 'I01', scene: { code: 'L1', base: 1, name: '院子', zh: '木门前的庭院' } }],
  )
}
const signature = (r) => prompt(r).positive.normalize('NFKC').replace(/\s+/g, '')

test('replaying a seed across page sizes yields every unique scene once, even on the last page', () => {
  const base = fromPreset(0)
  const entries = Array.from({ length: 13 }, (_, i) => card('scene', 'S' + i, '桥下的第' + i + '个拱门'))
  entries.push(
    card('scene', 'other', '桥下的第０ 个拱门'),
    card('scene', 'hidden', '仅手选', { manualOnly: true }),
  )
  const library = pack(entries)
  const original = structuredClone(library.entries)
  const get = (page, size, seed = '夜景-Ⅲ') => batch(base, library, unlocked, seed, 'scene', page, size)
  const all = get(0, 30)
  assert.equal(all.total, 13)
  assert.equal(new Set(all.list.map(signature)).size, 13)
  assert.ok(all.list.every((r) => r.custom.scene.code !== 'hidden'))
  assert.deepEqual(get(0, 30, ' 夜景-Ⅲ ').list, all.list)
  assert.notDeepEqual(get(0, 30, '清晨').list, all.list)
  const pages = [0, 1, 2].map((i) => get(i, 6))
  assert.deepEqual(
    pages.map((p) => p.list.length),
    [6, 6, 1],
  )
  assert.deepEqual(
    pages.flatMap((p) => p.list),
    all.list,
  )
  assert.deepEqual(get(-1, 6), pages[0])
  assert.deepEqual(get(100, 6), pages[2])
  assert.deepEqual(library.entries, original)
})

test('invalid paging inputs never return fractional page numbers or unbounded slices', () => {
  const library = pack(Array.from({ length: 14 }, (_, i) => card('scene', 'A' + i, '树屋' + i)))
  for (const [page, size] of [
    [NaN, 2],
    [1.5, 2],
    [0, 0],
    [4, -5],
    [Infinity, NaN],
  ]) {
    const b = batch(fromPreset(0), library, unlocked, 'night', 'scene', page, size)
    assert.ok(Number.isInteger(b.page) && b.page >= 0, 'page ' + page)
    assert.ok(b.list.length >= 1 && b.list.length <= 6, 'size ' + size)
  }
})

test('a locked field or an empty category gives a stable empty page', () => {
  const b = fromPreset(1)
  const old = legacyPack()
  for (const [mode, lock] of [
    ['outfit', 'outfit'],
    ['pose', 'left'],
    ['scene', 'face'],
  ]) {
    const x = batch(b, old, new Set([lock]), '1', mode, 22)
    assert.deepEqual([x.total, x.page, x.list], [0, 0, []])
  }
})

test('local alternatives preserve the original, other card selections and protected values', () => {
  const b = selectLook(fromPreset(1), legacyPack().looks[0])
  b.note = '树枝投影'
  b.subject = '一位成年旅行者'
  const before = structuredClone(b)
  for (const mode of ['scene', 'outfit', 'pose']) {
    const locks = new Set(['face', 'hair', 'ratio', 'mood', 'light'])
    const results = batch(b, core, locks, 'still', mode)
    assert.ok(results.list.length > 1, mode)
    for (const x of results.list) {
      assert.deepEqual(problems(x), [])
      assert.equal(x.subject, b.subject)
      assert.equal(x.note, b.note)
      assert.equal(x.ratio, b.ratio)
      if (mode !== 'pose') assert.deepEqual(x.custom.pose, b.custom.pose)
      for (const k of keys) {
        if (k === mode || (mode === 'pose' && [...actionParts, 'frame', 'angle'].includes(k))) continue
        assert.equal(x.parts[k], b.parts[k], mode + ' changed ' + k)
        assert.deepEqual(x.custom[k], b.custom[k], mode + ' lost ' + k)
      }
    }
    assert.deepEqual([...locks], ['face', 'hair', 'ratio', 'mood', 'light'])
  }
  assert.deepEqual(b, before)
})

test('pose-only batches skip incompatible close-ups instead of removing the chosen shoes and tights', () => {
  const outfit = core.entries.find(
    (c) => c.kind === 'outfit' && c.source === 'studio' && c.data.shape === 'dress',
  )
  const b = selectEntry(
    change(fromPreset(1), { frame: 1, shoes: 4, hosiery: 3, fabric: 2, cover: 1 }),
    outfit,
  )
  const library = pack([
    card('pose', 'tight', '近景回望', { base: 6, fixedShot: true, shot: 3, posture: { frame: 3 } }),
    card('pose', 'reading', '捧书垂眸', { base: 16, shot: 1, posture: { frame: 1 } }),
    card('pose', 'standing', '扶腰站立', { base: 7, shot: 1, posture: { frame: 1 } }),
  ])
  assert.deepEqual(problems(b), [])
  const alternatives = (locks) => batch(b, library, locks, 'walk', 'pose').list
  const options = alternatives(unlocked)
  assert.deepEqual(options.map((r) => r.custom.pose.code).sort(), ['reading', 'standing'])
  assert.deepEqual(options, alternatives(new Set(['hosiery', 'shoes', 'outfit'])))
  for (const r of options) {
    assert.deepEqual(r.custom.outfit, b.custom.outfit)
    for (const k of ['outfit', 'fabric', 'cover', 'panel', 'hosiery', 'shoes', 'frame']) {
      assert.equal(r.parts[k], b.parts[k], k)
    }
    assert.deepEqual(problems(r), [])
  }
})

test('locking one part of a custom pose preserves its text and geometry as a unit during shuffles', () => {
  const b = selectEntry(
    fromPreset(0),
    core.entries.find((c) => c.data.code === 'I21'),
  )
  const before = structuredClone(b)
  for (const field of ['left', 'head', 'prop']) {
    const r = shuffleWithCards(b, core, new Set([field]), randomFor('retained'))
    assert.deepEqual(r.custom.pose, b.custom.pose)
    for (const k of actionParts) assert.equal(r.parts[k], b.parts[k])
    assert.deepEqual(problems(r), [])
  }
  assert.deepEqual(b, before)
})

test('personal looks accept text-only scenes and cannot be mistaken for built-in indoor looks', () => {
  const merged = catalog(legacyPack())
  const home = batch(fromPreset(0), merged, unlocked, '73', 'indoor')
  const mine = batch(fromPreset(0), merged, unlocked, '73', 'personal')
  assert.equal(mine.total, 1)
  assert.equal(mine.list[0].custom.scene.zh, '木门前的庭院')
  assert.equal(mine.list[0].custom.pose.zh, '侧身抬头')
  assert.ok(home.total > 0)
  for (const n of home.list) {
    assert.notEqual(n.custom.pose?.zh, '侧身抬头')
    assert.notEqual(n.custom.scene?.code, 'L1')
  }
  assert.equal(batch(fromPreset(0), core, unlocked, '74', 'personal').total, 0)
  assert.ok(!merged.looks.some((look) => look.pose.source === 'studio' && look.pose.data.code === 'I01'))
  assert.ok(core.entries.some((c) => c.data.code === 'I01' && c.source === 'studio'))
})

test('manual-only cards stay out of random looks even when a legacy look omits the flag', () => {
  const entries = [
    card('outfit', 'suit', '酒红套装'),
    card('pose', 'move', '面朝窗外'),
    card('scene', 'place', '图书馆'),
  ]
  const look = { outfit: 'suit', pose: 'move', scene: 'place' }
  for (const item of entries) {
    const library = pack(
      entries.map((c) => ({ ...c, manualOnly: c === item })),
      [look],
    )
    const b = fromPreset(0)
    assert.equal(batch(b, library, unlocked, '1', 'all').total, 0, item.kind)
    assert.notEqual(shuffleWithCards(b, library, unlocked, () => 0.3).custom[item.kind]?.code, item.code)
    assert.equal(selectLook(b, library.looks[0]).custom[item.kind].code, item.code)
  }
})

test('search handles multiword aliases alongside metadata, context and exact keywords', () => {
  const p = pack([
    card('outfit', 'A-07', '蓝色吊带短裙', { keywords: '清晨', contexts: ['花市'], group: '城市' }),
  ])
  const [c] = p.entries
  for (const q of ['Ａ＿０７', '清晨，花市+城市', 'mini skirt', 'spaghetti strap', 'mini_skirt', '  ']) {
    assert.equal(matches(c, q), true, q)
  }
  assert.equal(matches(c, '清晨 + 雪山'), false)
  assert.equal(matches(c, '花市 + 电话'), false)
  assert.deepEqual(
    core.entries.filter((x) => matches(x, 'sc01') && x.kind === 'scene').map((x) => x.data.name),
    ['旧书店长廊'],
  )
})

test('imported same-code scenes override only their own kind and do not inherit a public credit', () => {
  const source = core.entries.find((c) => c.data.code === 'SC01')
  const custom = card('scene', 'SC01', '江边长椅', {
    builtin: true,
    credit: { author: 'X', source: 'X' },
  })
  const merged = catalog(pack([custom]))
  const matching = merged.entries.filter((c) => keyFor(c) === keyFor(source))
  assert.equal(matching.length, 1)
  const [item] = matching
  assert.equal(item.source, 'import')
  assert.ok(!item.builtin && !item.credit)
  assert.notEqual(favoriteKey(source), favoriteKey(item))
  const shared = catalog(pack([card('pose', 'SC01', '双手举高')])).entries.filter(
    (c) => c.data.code === 'SC01',
  )
  assert.equal(new Set(shared.map(keyFor)).size, 2)
  assert.ok(core.entries.includes(source))
  assert.equal(source.source, 'studio')
  assert.match(source.credit.source, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/)
})

function alternateScene(zh, file, title) {
  const merged = catalog(pack([card('scene', 'same', zh, { file })], [], title))
  return { merged, entry: merged.entries.find((c) => c.source === 'import') }
}

test('favorites persist on reload without leaking to an unrelated same-name, same-code card', () => {
  const first = alternateScene('青绿的海岸', 'coast.jpg', '海岸')
  const reload = alternateScene('青绿的海岸', 'coast.jpg', '海岸')
  const second = alternateScene('暮色街道', 'city.jpg', '城市')
  assert.equal(favoriteKey(first.entry), favoriteKey(reload.entry))
  assert.notEqual(favoriteKey(first.entry), favoriteKey(second.entry))
  assert.equal(matches(first.entry, '海岸'), true)
  assert.equal(matches(second.entry, '海岸'), false)
})

test('reopening a saved scene after changing packs must not borrow a different preview', () => {
  const first = alternateScene('青绿的海岸', 'coast.jpg', '海岸')
  const second = alternateScene('暮色街道', 'city.jpg', '城市')
  const saved = selectEntry(fromPreset(0), first.entry)
  const render = (p) => plate(saved, 'diagram', 0, false, p).markup
  assert.ok(render(first.merged).includes('coast.jpg'))
  assert.ok(!render(second.merged).includes('city.jpg'))
  assert.match(prompt(saved).positive, /青绿的海岸/)
})

test('changing only a scene via a constrained look invalidates the edit without altering its saved copy', () => {
  const b = edited()
  const look = legacyPack().looks[0]
  const locks = new Set(['left', 'outfit'])
  const n = selectLook(b, look, locks)
  assert.equal(n.custom.scene.code, 'L1')
  assert.equal(n.edit, undefined)
  assert.match(prompt(n).positive, /木门前的庭院/)
  assert.equal(prompt(b).positive, b.edit.positive)
  assert.deepEqual(selectEntry(b, look.outfit, locks), b)
})

test('a ratio-only shuffle must not leave a stale manual prompt', () => {
  const b = edited()
  const n = shuffleWithCards(b, core, new Set(keys), () => 0.9)
  assert.notEqual(n.ratio, b.ratio)
  assert.equal(n.edit, undefined)
  assert.deepEqual(n.parts, b.parts)
  assert.equal(b.ratio, 0)
})

test('a manual prompt does not make the current recipe a new scene candidate', () => {
  const base = fromPreset(0)
  const b = edited()
  const options = (r) => batch(r, core, unlocked, '271828', 'scene')
  const generated = options(b)
  assert.deepEqual(generated, options(base))
  assert.ok(generated.list.every((x) => !x.edit))
})

test('negative-only variants round trip independently, without touching the automatic translation', () => {
  const b = fromPreset(0)
  const items = ['birds, water', 'birds, (ship:1.3)'].map((negative, i) => ({
    title: 'Version ' + i,
    recipe: { ...b, edit: { lang: 'en', positive: 'blue horizon', negative } },
  }))
  const loaded = readSaved(JSON.parse(exportSaved(items)))
  assert.deepEqual(
    loaded.map((s) => prompt(s.recipe, 'en').negative),
    ['birds, water', 'birds, (ship:1.3)'],
  )
  assert.equal(prompt(loaded[0].recipe, 'zh').positive, prompt(b, 'zh').positive)
  assert.deepEqual(change(loaded[0].recipe, { face: 5 }, new Set(['face'])).edit, items[0].recipe.edit)
  assert.equal(change(loaded[0].recipe, { face: 5 }).edit, undefined)
})

test('tag editing preserves escaped commas, nested weights and distinct left/right terms', () => {
  const text = 'blue_sky, BLUE  sky, (coat, [blue, red]:1.3), red\\, gold, left hand, right hand'
  const tokens = parseTags(text)
  assert.equal(tokens.length, 6)
  assert.deepEqual(
    tokens.map((t) => t.duplicate),
    [false, true, false, false, false, false],
  )
  assert.equal(renderTags(tokens), text)
  tokens[0].weight = 1.1
  tokens[1].active = false
  assert.equal(
    renderTags(tokens),
    '(blue_sky:1.1), (coat, [blue, red]:1.3), red\\, gold, left hand, right hand',
  )
  tokens[0].weight = 1
  assert.equal(renderTags(tokens).split(',')[0], 'blue_sky')
  assert.deepEqual(parseTags(' , ,  '), [])
})

test('seeded card shuffles preserve protected hands and props without introducing avoidable conflicts', () => {
  for (const [i, locked] of [
    [0, 'left'],
    [4, 'left'],
    [5, 'prop'],
    [12, 'prop'],
  ]) {
    const b = fromPreset(i % 6)
    const n = shuffleWithCards(b, core, new Set([locked]), randomFor('spread-' + i))
    assert.equal(n.parts[locked], b.parts[locked])
    assert.deepEqual(problems(n), [], locked + ' / spread-' + i)
  }
})

test('an impossible shuffle stops retrying and returns an independent copy of the edited recipe', () => {
  const b = edited()
  // The preset's left hand needs a pocket. The only available look has a
  // pocketless dress, and applying its replacement pose would break the lock.
  const library = pack(
    [
      card('outfit', 'skirt', '蓝色长裙', { shape: 'dress' }),
      card('pose', 'turn', '转向右侧'),
      card('scene', 'snow', '雪白地面'),
    ],
    [{ outfit: 'skirt', pose: 'turn', scene: 'snow' }],
  )
  const lock = new Set(['left'])
  assert.ok(problems(selectLook(b, library.looks[0], lock)).length)
  let draws = 0
  const result = shuffleWithCards(b, library, lock, () => {
    if (++draws > 1000) assert.fail('unbounded random retries')
    return 0
  })
  assert.deepEqual(result, b)
  assert.notEqual(result, b)
  assert.notEqual(result.edit, b.edit)
})

test('fashion search honors English word boundaries and Chinese cut aliases', () => {
  const sample = (en) => pack([card('outfit', 'Z01', '衣物', { en })]).entries[0]
  for (const [en, query] of [
    ['holds the cuff in place', '蕾丝'],
    ['a red necklace', 'lace'],
    ['short sleeves', '短裤'],
    ['short sleeves', 'shorts'],
    ['white shorts', 'shirt'],
  ])
    assert.equal(matches(sample(en), query), false, en)
  for (const [en, query] of [
    ['black fitted top', '紧身'],
    ['pieces of lace', '蕾丝'],
    ['shorts', '短裤'],
    ['a dress with an open-back', '露背'],
    ['side cutout', '侧腰'],
    ['spaghetti straps', '吊带'],
  ])
    assert.equal(matches(sample(en), query), true, en)
})
