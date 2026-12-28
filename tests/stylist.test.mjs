import test from 'node:test'
import assert from 'node:assert/strict'
import { changeAccents, selected } from '../src/accents.ts'
import { studioJoints } from '../src/drawing.ts'
import { actionParts } from '../src/catalog.ts'
import {
  change,
  extensionKeys,
  fromPreset,
  option,
  problems,
  prompt,
  readRecipe,
} from '../src/engine.ts'
import { catalog, favoriteKey } from '../src/library.ts'
import { selectEntry } from '../src/packs.ts'
import { compatible, place } from '../src/support.ts'
import { details } from '../src/wardrobe.ts'
import {
  preferenceHints,
  preferenceCount,
  rateLook,
  ratingOf,
  readPreferences,
  recommend,
} from '../src/stylist.ts'

const pack = catalog()
const card = (code) => {
  const item = pack.entries.find((x) => x.data.code === code)
  assert.ok(item, code)
  return item
}
const withCards = (...codes) => codes.reduce((r, k) => selectEntry(r, card(k)), fromPreset(0))
const sample = (...codes) => ({ ...pack, entries: codes.map(card), looks: [] })
const appearance = new Set(['face', 'hair', 'build'])
const only = (kind) => new Set(extensionKeys.filter((k) => k !== kind))

test('cold recommendations use real cards, stable seeds and unique prompts without changing the draft', () => {
  const r = withCards('A01', 'H03', 'T01')
  Object.assign(r, {
    note: '私有备注',
    subject: '自选主体',
    basedOn: 7,
    builtInBook: true,
    edit: { lang: 'zh', positive: '原始文字', negative: '手改负面' },
  })
  const original = structuredClone(r)
  const opt = { seed: 'album', locks: appearance }
  const result = recommend(r, pack, opt)
  assert.equal(result.personalized, false)
  assert.match(result.notice, /场景/)
  assert.equal(result.items.length, 3)
  assert.deepEqual(result, recommend(r, pack, opt))
  assert.notDeepEqual(result.items, recommend(r, pack, { ...opt, seed: 'next' }).items)
  assert.deepEqual(r, original)
  assert.equal(new Set(result.items.map((x) => x.key)).size, 3)
  assert.equal(new Set(result.items.map((x) => prompt(x.recipe).positive)).size, 3)
  for (const { recipe: n, key, title, reasons } of result.items) {
    assert.ok(title && reasons.length)
    assert.ok(reasons.every((s) => s.length < 30))
    assert.equal(n.subject, r.subject)
    assert.equal(n.note, r.note)
    assert.equal(n.edit, undefined)
    assert.equal(n.basedOn, undefined)
    assert.equal(n.builtInBook, undefined)
    assert.equal(n.ratio, r.ratio)
    assert.deepEqual(n.custom.face, r.custom.face)
    assert.deepEqual(n.custom.hair, r.custom.hair)
    assert.equal(n.parts.build, r.parts.build)
    assert.deepEqual(problems(n), [])
    assert.ok(compatible(n))
    assert.equal(n.parts.light, n.custom.scene?.ambient ?? n.parts.scene)
    assert.equal(ratingOf([{ key, value: 1 }], readRecipe(n)), 1)
    for (const [kind, c] of Object.entries(n.custom)) assert.equal(card(c.code).kind, kind)
  }
})

test('keep each axis independently, including fingers, head edits, props and styling', () => {
  const r = change(withCards('A05', 'H02', 'W09', 'R03', 'I14'), {
    head: 2,
    shoes: 4,
    frame: 1,
    fabric: 2,
  })
  r.propName = '小束花'
  assert.equal(r.custom.pose.headEdited, true)
  for (const k of extensionKeys) {
    const { items } = recommend(r, pack, { keep: only(k) })
    assert.ok(items.length, k)
    for (const { recipe: n } of items) {
      for (const retained of only(k)) {
        assert.deepEqual(n.custom[retained], r.custom[retained])
        if (retained !== 'pose') assert.equal(n.parts[retained], r.parts[retained])
      }
      if (k !== 'pose') {
        assert.equal(n.propName, r.propName)
        for (const part of actionParts) assert.equal(n.parts[part], r.parts[part])
      }
      if (k !== 'outfit') for (const d of details) assert.equal(n.parts[d], r.parts[d])
    }
  }
})

test('locking a single limb keeps the whole custom gesture, other camera settings and matching supports', () => {
  const r = withCards('I21', 'R04')
  const locks = new Set(['left', 'frame', 'angle', 'ratio', 'style', 'mood', 'light'])
  const { items } = recommend(r, pack, { locks })
  assert.ok(items.length)
  for (const { recipe: n } of items) {
    for (const k of [...locks, ...actionParts]) assert.equal(n.parts[k], r.parts[k])
    assert.deepEqual(n.custom.pose, r.custom.pose)
    assert.ok(place(n).provides.includes('sofa'))
    assert.deepEqual(problems(n), [])
  }
})

test('incompatible support, framing, lighting, and fully locked drafts have actionable fallback notices', () => {
  const r = withCards('I21', 'BS0')
  const fixed = new Set(['pose', 'scene'])
  let a = recommend(r, pack, { keep: fixed })
  assert.equal(a.items.length, 0)
  assert.match(a.notice, /沙发/)
  a = recommend(change(r, { frame: 1 }), pack, { keep: new Set(['pose']), locks: new Set(['frame']) })
  assert.equal(a.items.length, 0)
  assert.match(a.notice, /景别/)
  a = recommend(change(r, { light: 2 }), pack, { keep: fixed, locks: new Set(['light']) })
  assert.equal(a.items.length, 0)
  assert.match(a.notice, /光线/)
  a = recommend(r, pack, { keep: new Set(extensionKeys) })
  assert.equal(a.items.length, 0)
  assert.match(a.notice, /保留/)
})

test('screen outfits against the setting and real hand requirements before ranking', () => {
  const p = sample(
    'W09',
    'W19',
    'T01',
    'L01',
    'T42',
    'BS0',
    'BS3',
    'R03',
    'SC08',
    'BM03',
    'I14',
    'M01',
    'BM07',
  )
  const swim = recommend(withCards('T42'), p, { keep: new Set(['outfit']), locks: appearance })
  assert.ok(swim.items.length)
  for (const { recipe: n } of swim.items) assert.match(option(n, 'scene').name, /海岸|泳池/)
  const court = recommend(withCards('BM03'), p, { keep: new Set(['pose']), locks: appearance })
  assert.ok(court.items.length)
  for (const { recipe: n } of court.items) {
    assert.equal(n.parts.prop, 3)
    assert.ok(place(n).provides.includes('court'))
    assert.equal(n.custom.outfit.code, 'W19')
    assert.equal(n.parts.frame, 1)
  }
  const pockets = recommend(withCards('M01'), p, { keep: new Set(['pose']), locks: appearance })
  assert.ok(pockets.items.length)
  for (const { recipe: n, reasons } of pockets.items) {
    assert.equal(n.custom.outfit.code, 'W09')
    assert.ok(reasons.some((x) => x.includes('插袋')))
  }
})

test('positive feedback promotes components, avoids the same combination and never blocks alternatives', () => {
  const r = fromPreset(0)
  const p = sample('A01', 'A02', 'A03', 'A04', 'A05', 'A06', 'A07', 'H01', 'H02', 'H03')
  const liked = withCards('A02', 'H03')
  const preferences = rateLook([], liked, 1)
  const { items, personalized } = recommend(r, p, { preferences })
  assert.equal(personalized, true)
  assert.equal(items.length, 3)
  assert.equal(items[0].recipe.custom.face.code, 'A02')
  assert.equal(ratingOf(preferences, items[0].recipe), 0)
  assert.match(items[0].reasons.join(''), /喜欢/)
  assert.ok(items.every((x) => ratingOf(preferences, x.recipe) === 0))
  const down = rateLook(preferences, items[0].recipe, -1)
  assert.ok(recommend(r, p, { preferences: down }).items.every((x) => x.key !== items[0].key))
  assert.deepEqual(preferenceCount(down), { likes: 1, dislikes: 1 })
  assert.deepEqual(rateLook(down, items[0].recipe, 0), preferences)
})

test('favorite cards rank ahead of similar alternatives, recent suggestions do not repeat', () => {
  const p = sample('A01', 'A02', 'A03', 'A04', 'A05', 'A06', 'A07', 'A08')
  const favorites = new Set([favoriteKey(card('A06'))])
  const r = fromPreset(0)
  const first = recommend(r, p, { favorites })
  assert.equal(first.items[0].recipe.custom.face.code, 'A06')
  assert.match(first.items[0].reasons.join(''), /收藏/)
  const exclude = new Set(first.items.map((x) => x.key))
  const second = recommend(r, p, { favorites, exclude })
  assert.equal(second.items.length, 3)
  assert.ok(second.items.every((x) => !exclude.has(x.key)))
  assert.equal(recommend(r, p, { favorites: new Set() }).personalized, false)
})

test('ratings keep only bounded local tokens and discriminate imports with reused codes', () => {
  const r = withCards('A02')
  const p = readPreferences([{ value: 1, key: 'bad' }, null, {}, [], { value: 2, key: '0'.repeat(40) }])
  assert.deepEqual(p, [])
  let votes = p
  for (let i = 0; i < 90; i++) {
    r.custom.face.zh = '本地图卡内容' + i
    r.note = '私人备注'
    r.subject = '私人主体'
    votes = rateLook(votes, r, i % 2 ? 1 : -1)
  }
  assert.equal(votes.length, 64)
  assert.equal(ratingOf(votes, r), 1)
  assert.equal(ratingOf(votes, withCards('A02')), 0)
  assert.deepEqual(readPreferences(JSON.parse(JSON.stringify(votes))), votes)
  assert.doesNotMatch(JSON.stringify(votes), /本地|私人|A02/)
  const last = votes.at(-1)
  assert.deepEqual(readPreferences([last, { ...last, value: -1, note: '私人字段' }]), [
    { key: last.key, value: -1 },
  ])
  assert.equal(ratingOf(rateLook(votes, r, -1), r), -1)
})

test('new packs work without curated looks or opening a picture, manual-only entries stay manual', () => {
  const p = sample('H04', 'H05')
  p.entries = p.entries.map((x, i) => ({
    ...x,
    source: 'import',
    data: { ...x.data, manualOnly: i === 0 },
    get visual() {
      throw Error('read image')
    },
  }))
  const options = { favorites: new Set([favoriteKey(p.entries[0])]) }
  const result = recommend(fromPreset(0), p, options)
  assert.equal(result.items.length, 1)
  assert.equal(result.items[0].recipe.custom.hair.code, 'H05')
  const exclude = new Set([result.items[0].key])
  const next = recommend(fromPreset(0), p, { ...options, exclude })
  assert.equal(next.items.length, 0)
  assert.match(next.notice, /已看完/)
})

test('retained props and their hand positions survive an outfit change without showing an incompatible crop', () => {
  const r = withCards('A02', 'H02', 'M27', 'R04')
  r.propName = '白釉小杯'
  r.parts.frame = 2
  const { items } = recommend(r, pack, { locks: new Set(['prop', 'frame', 'angle', 'ratio']) })
  assert.ok(items.length)
  for (const { recipe: n } of items) {
    assert.equal(n.propName, r.propName)
    assert.deepEqual(n.custom.pose, r.custom.pose)
    for (const k of [...actionParts, 'frame', 'angle']) assert.equal(n.parts[k], r.parts[k])
    for (const support of ['seat', 'table']) assert.ok(place(n).provides.includes(support))
  }
  r.parts.shoes = 4
  const blocked = recommend(r, pack, { locks: new Set(['frame', 'shoes']) })
  assert.equal(blocked.items.length, 0)
  assert.match(blocked.notice, /全身/)
})

test('ground work requires a level surface and exercise outfits take priority over long trains', () => {
  const p = sample('WC216', 'WC225', 'WC228', 'WC237', 'QP049', 'QP069', 'SE013', 'SE014', 'BS2')
  const r = withCards('QP049', 'SE014')
  const floor = recommend(r, p, { keep: new Set(['pose']), locks: appearance })
  assert.equal(floor.items.length, 3)
  for (const { recipe: n, reasons } of floor.items) {
    assert.ok(place(n).provides.includes('floor'))
    assert.ok(['WC225', 'WC228', 'WC237'].includes(n.custom.outfit.code))
    assert.ok(reasons.some((t) => t.includes('地面') || t.includes('场地')))
    assert.deepEqual(problems(n), [])
  }
  const stretch = recommend(withCards('QP069'), p, { keep: new Set(['pose']), locks: appearance })
  assert.equal(stretch.items.length, 3)
  for (const { recipe: n } of stretch.items) {
    assert.notEqual(n.custom.outfit?.code, 'WC216')
    assert.ok(!place(n).provides.includes('rain'))
  }
})

test('keeping the dance studio uses context metadata and a local light phrase from the actual scene', () => {
  const p = sample('WC216', 'WC225', 'WC228', 'WC237', 'QP065', 'QU022', 'SE014')
  const { items } = recommend(withCards('SE014'), p, { keep: new Set(['scene']), locks: appearance })
  assert.equal(items.length, 3)
  assert.equal(items[0].recipe.custom.pose.code, 'QP065')
  assert.ok(['WC225', 'WC228', 'WC237'].includes(items[0].recipe.custom.outfit.code))
  const light = items.flatMap((x) => x.reasons).find((s) => s.includes('阳光') || s.includes('现场光'))
  assert.ok(light)
})

test('when only appearance changes the suggestion name identifies the face or hairstyle', () => {
  for (const kind of ['face', 'hair']) {
    const r = fromPreset(1)
    const { items } = recommend(r, pack, { keep: only(kind) })
    assert.equal(items.length, 3)
    for (const { title, recipe } of items) {
      assert.equal(title, option(recipe, kind).name)
      assert.equal(recipe.parts.build, r.parts.build)
    }
  }
})

test('added furniture completes precise support requirements without modifying scene cards', () => {
  const p = sample('W09', 'W19', 'T01', 'SE052', 'SE064', 'I25')
  const opt = { keep: new Set(['scene', 'pose']), locks: appearance }
  const incomplete = changeAccents(withCards('I25', 'SE064'), { furniture: 'XF021' })
  const withStool = changeAccents(withCards('I25', 'SE052'), { furniture: 'XF021' })
  assert.equal(recommend(incomplete, p, opt).items.length, 0)
  assert.equal(recommend(withCards('I25', 'SE052'), p, opt).items.length, 0)
  const origin = structuredClone(withStool)
  const { items } = recommend(withStool, p, opt)
  assert.ok(items.length)
  for (const { recipe: n, reasons } of items) {
    assert.deepEqual(n.custom.scene, origin.custom.scene)
    assert.deepEqual(n.accents, origin.accents)
    assert.ok(compatible(n))
    assert.match(reasons.join(''), /白框梳妆台/)
    assert.match(prompt(n).blocks[3].text, /白框梳妆台/)
    assert.deepEqual(problems(n), [])
  }
  assert.deepEqual(withStool, origin)
  assert.ok(!card('SE052').data.provides.includes('vanity'))
})

test('locked hand prop, angle and custom light survive a scene swap supported by a sofa', () => {
  const r = changeAccents(withCards('W09', 'I20', 'R04'), {
    furniture: 'XF008',
    light: 'XL038',
    prop: 'XT011',
  })
  Object.assign(r.parts, { angle: 1, light: 3 })
  const opt = { keep: only('scene'), locks: new Set(['angle', 'frame', 'light', 'prop']) }
  const p = sample('SE052', 'SE064', 'SE014')
  const { items } = recommend(r, p, opt)
  assert.equal(items.length, 3)
  for (const { recipe: n, reasons } of items) {
    assert.deepEqual(n.accents, r.accents)
    assert.deepEqual(n.custom.pose, r.custom.pose)
    for (const k of opt.locks) assert.equal(n.parts[k], r.parts[k])
    assert.ok(compatible(n))
    assert.deepEqual(problems(n), [])
    const light = selected(n, 'light')
    assert.ok(reasons.some((x) => x.includes(light.name)))
    assert.ok(reasons.some((x) => x.includes('三人沙发')))
    assert.doesNotMatch(reasons.join(''), /现场光|午后直射|阳光/)
    for (const lang of ['zh', 'en', 'sd']) {
      const env = prompt(n, lang).blocks[3].text
      assert.ok(env.includes(lang === 'sd' ? light.cue : light[lang]), env)
    }
  }
})

test('set props cannot substitute or duplicate a held item, especially with locked hands', () => {
  const cases = [
    ['M41', 'BS2', { prop: 'XT025' }, /静物/],
    ['M48', 'BS3', { prop: 'XT032' }, /静物/],
    ['M45', 'SC09', { accessory: 'XC445' }, /包袋/],
    ['I28', 'R05', { accessory: 'XC410' }, /帽饰/],
    ['QP049', 'SE064', { accessory: 'XC452' }, /背包/],
  ]
  for (const [pose, scene, extra, pattern] of cases) {
    const r = changeAccents(withCards(pose, scene), extra)
    const result = recommend(r, pack, { locks: new Set(['prop']) })
    assert.equal(result.items.length, 0, pose)
    assert.match(result.notice, pattern)
  }
  const r = changeAccents(withCards('W09', 'BS2', 'M41'), { prop: 'XT025' })
  const { items } = recommend(r, sample('M41', 'M43', 'M04'), { keep: only('pose') })
  assert.equal(items.length, 1)
  assert.equal(items[0].recipe.custom.pose.code, 'M04')
  assert.equal(items[0].recipe.parts.prop, 0)
  assert.equal(items[0].recipe.accents.prop, 'XT025')
})

test('a locked close-up never uses hidden furniture, an unlocked one can widen to include it', () => {
  const r = changeAccents(change(withCards('SE064', 'I21'), { frame: 3 }), { furniture: 'XF008' })
  const keep = only('outfit')
  const blocked = recommend(r, pack, { keep, locks: new Set(['frame']) })
  assert.equal(blocked.items.length, 0)
  assert.match(blocked.notice, /近景.*沙发/)
  const { items } = recommend(r, pack, { keep })
  assert.equal(items.length, 3)
  for (const { recipe: n } of items) {
    assert.equal(n.parts.frame, 0)
    assert.deepEqual(n.accents, r.accents)
    assert.deepEqual(problems(n), [])
    assert.ok(compatible(n))
  }
  assert.equal(r.parts.frame, 3)
})

test('camera choice preserves a visible face where the 3D rig can resolve a deep bend', () => {
  const r = withCards('WC237', 'SE014', 'QP017')
  const p = sample('QP068')
  const keep = only('pose')
  const { items } = recommend(r, p, { keep })
  assert.ok(items.length)
  const n = items[0].recipe
  assert.equal(n.custom.pose.code, 'QP068')
  assert.equal(studioJoints(n)[0].v, 1)
  for (const angle of [0, 1, 2]) {
    const result = recommend(change(r, { angle }), p, { keep, locks: new Set(['angle']) })
    if (studioJoints(change(n, { angle }))[0].v === 0) {
      assert.equal(result.items.length, 0)
      assert.match(result.notice, /机位/)
    } else {
      assert.ok(result.items.length)
      assert.equal(result.items[0].recipe.parts.angle, angle)
    }
  }
})

test('explicit light wins over a locked base palette even on a built-in scene', () => {
  const r = changeAccents(change(withCards('W09', 'M04', 'BS0'), { light: 2 }), { light: 'XL007' })
  const result = recommend(r, sample('W19', 'W09', 'T01'), {
    keep: only('outfit'),
    locks: new Set(['light']),
  })
  assert.ok(result.items.length)
  for (const { recipe: n, reasons } of result.items) {
    assert.equal(n.parts.light, 2)
    assert.deepEqual(problems(n), [])
    assert.match(reasons.join(''), /黄金时刻/)
    assert.doesNotMatch(reasons.join(''), /现场光|蓝调夜灯/)
    assert.ok(prompt(n).blocks[3].text.includes(selected(n, 'light').zh))
  }
})

test('retaining a cafe allows locked side sunlight, but not day and night conflicts', () => {
  const anchor = { keep: new Set(['scene']), locks: new Set(['light']) }
  for (const code of ['BS1', 'SE008']) {
    const r = change(withCards(code), { light: 0 })
    for (const opt of [anchor, { locks: new Set(['scene', 'light']) }]) {
      const { items } = recommend(r, pack, opt)
      assert.equal(items.length, 3, code)
      for (const { recipe: n } of items) {
        assert.deepEqual(n.custom.scene, r.custom.scene)
        assert.equal(n.parts.scene, r.parts.scene)
        assert.equal(n.parts.light, 0)
        assert.match(prompt(n).blocks[3].text, /左上方的日光/)
        assert.deepEqual(problems(n), [])
      }
    }
  }
  for (const [code, light] of [
    ['BS2', 0],
    ['SE018', 0],
    ['BS0', 2],
    ['SE017', 2],
  ]) {
    const r = change(withCards(code), { light })
    const { items, notice } = recommend(r, pack, anchor)
    assert.equal(items.length, 0, code)
    assert.match(notice, /时段不符.*解锁光线/)
  }
})

test('reflected light and window effects need a plausible physical source, even with favorites', () => {
  const p = sample(
    'SE014',
    'SE033',
    'SC33',
    'SC08',
    'SC34',
    'SE042',
    'SE045',
    'SE055',
    'SE018',
    'SE017',
    'SE048',
    'SC12',
    'R07',
    'SC25',
  )
  const keep = only('scene')
  const favorites = new Set([favoriteKey(card('SE014')), favoriteKey(card('SE048'))])
  for (const [light, sceneIds] of [
    ['XL021', ['SE033', 'SC33']],
    ['XL022', ['SC08', 'SC34', 'SE042']],
    ['XL013', ['SC25', 'SE055', 'SE014']],
    ['XL016', ['SE055', 'R07']],
    ['XL032', ['SE018', 'SC12']],
  ]) {
    const r = changeAccents(withCards('W09', 'SE064', 'QP017'), { light })
    const { items } = recommend(r, p, { keep, count: 12, favorites })
    assert.deepEqual(new Set(items.map((x) => x.recipe.custom.scene.code)), new Set(sceneIds), light)
    for (const { recipe: n } of items) {
      assert.equal(n.accents.light, light)
      assert.ok(prompt(n).blocks[3].text.includes(selected(n, 'light').zh))
    }
  }
})

test('explicit scenes are preserved and unavailable light sources have an actionable notice', () => {
  const r = changeAccents(withCards('W09', 'SE014', 'QP017'), { light: 'XL021' })
  const p = sample('SE064', 'R04', 'SE014', 'T01', 'N03', 'N13')
  const none = recommend(r, p, { keep: only('scene') })
  assert.deepEqual(none.items, [])
  assert.match(none.notice, /雪地回光.*更换布光/)
  for (const opt of [
    { keep: only('outfit'), locks: new Set(['light']) },
    { locks: new Set(['scene', 'light']) },
  ]) {
    const { items } = recommend(r, p, opt)
    assert.equal(items.length, 3)
    for (const { recipe: n } of items) {
      assert.deepEqual(n.custom.scene, r.custom.scene)
      assert.equal(n.parts.light, r.parts.light)
      assert.deepEqual(n.accents, r.accents)
    }
  }
})

test('snow bounce stays on snow when a retained stretch gives training rooms a score bonus', () => {
  const r = pack.recipeBook[308].recipe
  for (const seed of ['pic518', 'pic525']) {
    const { items } = recommend(r, pack, { seed, keep: new Set(['pose']), locks: appearance })
    assert.equal(items.length, 3)
    for (const { recipe: n } of items) {
      assert.equal(n.accents.light, 'XL021')
      assert.match(n.custom.scene.placeZh, /雪/)
      assert.equal(n.custom.pose.code, 'QP066')
    }
  }
})

test('a soft sofa cannot replace an exposed bench edge, but a second real bench works', () => {
  const r = withCards('W09', 'SE064', 'M21')
  const p = sample('R04', 'R10', 'SE001', 'SE002', 'SE003', 'SE024', 'SC09', 'SE025')
  const opt = { keep: only('scene'), count: 12 }
  for (const furniture of ['XF008', 'XF013']) {
    const { items } = recommend(changeAccents(r, { furniture }), p, opt)
    const sceneIds = items.map((x) => x.recipe.custom.scene.code)
    if (furniture === 'XF008') assert.deepEqual(sceneIds.sort(), ['SC09', 'SE003', 'SE024'])
    else assert.equal(sceneIds.length, 8)
  }
  const couch = changeAccents(withCards('W09', 'SE001', 'QP017'), { furniture: 'XF008' })
  const poses = sample('M21', 'M23', 'I20', 'I21', 'BM14')
  const { items } = recommend(couch, poses, { keep: only('pose') })
  assert.deepEqual(items.map((x) => x.recipe.custom.pose.code).sort(), ['I20', 'I21'])
})

test('swim cover-ups can use a curtained room, ordinary swimwear still needs water', () => {
  const p = sample('SE067', 'R07', 'SE001', 'SC01', 'BS0')
  const opt = { keep: only('scene') }
  const r = withCards('T47', 'R01', 'M09')
  const { items } = recommend(r, p, opt)
  assert.equal(items.length, 3)
  assert.ok(items.every((x) => place(x.recipe).provides.includes('curtain')))
  assert.ok(items.every((x) => x.reasons.some((reason) => reason.includes('罩衫'))))
  assert.equal(recommend(withCards('T42', 'R01', 'M09'), p, opt).items.length, 0)
})

test('studio furniture forms an indoor set without opening up unrelated outdoor choices', () => {
  const p = sample('SE064', 'SE041')
  const r = changeAccents(withCards('L01', 'I20', 'R04'), { furniture: 'XF008' })
  const { items } = recommend(r, p, { keep: only('scene') })
  assert.equal(items.length, 1)
  assert.equal(items[0].recipe.custom.scene.code, 'SE064')
  assert.ok(compatible(items[0].recipe))
  assert.equal(recommend(changeAccents(r, {}), p, { keep: only('scene') }).items.length, 0)
})

test('a real neckline matches across clothing collections without assuming every wrap base overlaps', () => {
  const p = sample('T01', 'W13', 'W03', 'V06', 'N16', 'WC214')
  const r = withCards('W09', 'SE064', 'QP017')
  const favorites = new Set([favoriteKey(card('T01'))])
  assert.notEqual(card('W13').group, card('T01').group)
  assert.equal(card('V06').data.neck, card('T01').data.neck)
  const { items } = recommend(r, p, { keep: only('outfit'), count: 6, favorites })
  assert.equal(items[0].recipe.custom.outfit.code, 'T01')
  const reason = (code) => items.find((x) => x.recipe.custom.outfit.code === code).reasons.join('')
  assert.match(reason('W13'), /收藏.*石榴斜褶包身裙.*交叠领/)
  assert.doesNotMatch(reason('V06'), /交叠领/)
  assert.ok(items.every((x) => !problems(x.recipe).length && compatible(x.recipe)))
})

test('same seed and candidates promote or reduce a cross-group hand gesture according to feedback', () => {
  // The favorite pose cannot use a stool-free set. Its chin-resting hand
  // gesture can still transfer to a supported squat in a different group.
  const p = sample('BM15', 'QP060', 'QP021', 'QU011', 'QU021', 'M04')
  const r = withCards('W09', 'SE064', 'QP017')
  const seated = selectEntry(r, card('BM15'))
  assert.notEqual(card('BM15').group, card('QP060').group)
  const result = (v) =>
    recommend(r, p, { keep: only('pose'), count: 5, seed: 6, preferences: rateLook([], seated, v) })
  const yes = result(1),
    no = result(-1),
    neutral = result(0)
  const index = (out) => out.items.findIndex((x) => x.recipe.custom.pose?.code === 'QP060')
  assert.deepEqual(no, result(-1))
  assert.ok(index(yes) >= 0 && index(yes) < index(neutral))
  assert.ok(index(neutral) < index(no))
  assert.match(yes.items[index(yes)].reasons.join(''), /喜欢.*侧坐托腮.*托腮/)
  assert.doesNotMatch(no.items[index(no)].reasons.join(''), /喜欢|收藏/)
  for (const out of [yes, no, neutral]) {
    assert.equal(out.items.length, 5)
    assert.ok(out.items.every((x) => compatible(x.recipe) && !problems(x.recipe).length))
  }
})

test('summaries use only current outfit and motion metadata, honor cancellations and have no storage side effects', () => {
  const p = sample('T01', 'W13', 'V06', 'BM15', 'M11', 'QU001', 'A02', 'H03', 'SE064')
  const r = withCards('A02', 'H03', 'T01', 'BM15')
  r.subject = '私有主体'
  r.note = '私有备注'
  r.propName = '私有道具'
  const prefs = rateLook([], r, 1),
    snapshot = JSON.stringify(prefs)
  const favorites = new Set(['T01', 'BM15', 'M11', 'QU001', 'W13'].map((x) => favoriteKey(card(x))))
  assert.ok(preferenceHints(p, prefs).some((x) => x.includes('交叠领')))
  assert.match(preferenceHints(p, rateLook([], r, -1)).join(''), /少推荐.*托腮/)
  assert.deepEqual(preferenceHints(p, rateLook(prefs, selectEntry(r, card('A03')), -1)), [])
  const hints = preferenceHints(p, prefs, favorites)
  assert.ok(hints.length >= 2 && hints.length <= 3)
  assert.ok(hints.every((x) => x.length <= 16))
  assert.doesNotMatch(hints.join(''), /私有|主体|备注|脸|肤色|亚洲|体型|年龄/)
  assert.deepEqual(preferenceHints(sample('A02', 'H03', 'SE064'), prefs, favorites), [])
  assert.deepEqual(
    preferenceHints({
      get entries() {
        throw Error('cold summaries inspected cards')
      },
    }),
    [],
  )
  assert.equal(JSON.stringify(prefs), snapshot)
  assert.deepEqual(
    recommend(r, p, { seed: 84 }),
    recommend(r, p, { seed: 84, favorites: new Set(), preferences: [] }),
  )
})

test('different cuts precede the second color when possible without banning limited or retained choices', () => {
  const p = sample('WC225', 'WC226', 'WC228', 'WC229', 'WC237', 'W09', 'T01')
  const r = withCards('SE014', 'QP065')
  const favorites = new Set([favoriteKey(card('WC225'))])
  for (const seed of [0, 3, 9, 13, 18, 22, 37, 51, 74]) {
    const { items } = recommend(r, p, { keep: only('outfit'), favorites, seed })
    assert.equal(items.length, 3)
    const codes = items.map((x) => x.recipe.custom.outfit.code)
    assert.equal(codes[0], 'WC225')
    assert.ok(!codes.includes('WC226'))
    assert.ok(!codes.includes('WC228') || !codes.includes('WC229'))
  }
  const small = recommend(r, sample('WC225', 'WC226'), { keep: only('outfit'), favorites })
  assert.deepEqual(
    small.items.map((x) => x.recipe.custom.outfit.code),
    ['WC225', 'WC226'],
  )
  const locked = recommend(selectEntry(r, card('WC226')), pack, {
    locks: new Set(['outfit']),
    favorites,
  })
  assert.equal(locked.items.length, 3)
  assert.ok(locked.items.every((x) => x.recipe.custom.outfit.code === 'WC226'))
})

test('named cut, sleeve, garment palette and stance matches provide specific evidence', () => {
  for (const [source, target, label] of [
    ['N01', 'W34', '鱼尾剪裁'],
    ['WC228', 'V11', '长袖'],
    ['WC228', 'WC131', '黑色系'],
    ['M11', 'QP024', '交叉步'],
  ]) {
    const r = withCards('W09', 'SE064', 'QP017')
    const p = sample(source, target)
    const { items } = recommend(r, p, {
      keep: only(card(target).kind),
      favorites: new Set([favoriteKey(card(source))]),
    })
    const match = items.find((x) => x.recipe.custom[card(target).kind]?.code === target)
    assert.ok(match, target)
    assert.ok(
      match.reasons.some((x) => x.includes('收藏') && x.includes(label)),
      match.reasons.join(' '),
    )
  }
  // Arms opened into a V are not evidence of a two-finger victory sign.
  const hints = preferenceHints(pack, [], new Set([favoriteKey(card('QP030'))]))
  assert.doesNotMatch(hints.join(''), /比耶/)
})
