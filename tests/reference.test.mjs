import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import manifest from '../art/studio.json' with { type: 'json' }
import ledger from '../licenses/Shisei.json' with { type: 'json' }
import atlas from '../art/angles.json' with { type: 'json' }
import { viewCount, views, linePoseId, referenceCode } from '../src/shisei.ts'
import {
  accentKinds,
  accents,
  readAccents,
  changeAccents,
  visible,
  activeAccents,
} from '../src/accents.ts'
import { createAccentPicker, searchAccents } from '../src/accent-picker.ts'
import { findAccents } from '../src/accent-search.ts'
import { gallery } from '../src/dialogs.ts'
import { catalog, findRecipes, matches } from '../src/library.ts'
import {
  change,
  fromPreset,
  readRecipe,
  readSaved,
  exportSaved,
  prompt,
  matchingPreset,
  problems,
  diff,
  reviewNotes,
} from '../src/engine.ts'
import { readManifest, selectEntry, selectLook } from '../src/packs.ts'
import { board } from '../src/board.ts'
import { compatible } from '../src/support.ts'
import { requestFor } from '../src/shoot.ts'
import { allowedCards, validRequest } from '../tools/render-server.mjs'
import { createTaste } from '../src/taste.ts'
const pack = catalog()
const known = allowedCards()
const get = (code) => pack.entries.find((e) => e.data.code === code)
const settings = { seed: 89, pose: false, adapt: false, pass: 'quick' }
const details = { accessory: 'XC445', prop: 'XT001', furniture: 'XF008', light: 'XL002' }
test('the 564 CC0 families resolve to 2,015 different, traceable cells on 132 WebP sheets', () => {
  assert.equal(ledger.license, 'CC0-1.0')
  assert.equal(ledger.source, 'https://github.com/wquguru/shisei')
  assert.match(ledger.revision, /^[a-f0-9]{40}$/)
  assert.deepEqual(Object.keys(atlas).sort(), Object.keys(ledger.groups).sort())
  assert.equal(Object.keys(atlas).length, 564)
  const assets = new URL('../assets/', import.meta.url)
  const files = new Set(readdirSync(assets).filter((f) => /^ref-\d+\.webp$/.test(f)))
  assert.equal(files.size, 132)
  const seen = new Set(),
    cells = new Set(),
    used = new Set()
  for (const [code, sources] of Object.entries(ledger.groups)) {
    const list = views(code)
    assert.ok(get(code) || accents.some((a) => a.code === code))
    assert.equal(list.length, viewCount(code))
    assert.deepEqual(
      list.map((x) => x.key),
      sources.map((x) => x[0]),
    )
    assert.ok(list.length >= 1 && list.length <= 5)
    for (const [i, { art, key, name }] of list.entries()) {
      const [angle, source, blob] = sources[i]
      assert.equal(angle, key)
      assert.ok(name)
      assert.match(blob, /^[a-f0-9]{40}$/)
      assert.match(source, /^images\/(?:[a-z]+\/)+w300\/\w+\.webp$/)
      assert.ok(!seen.has(source))
      seen.add(source)
      const cell = art.url + ':' + art.index
      assert.ok(!cells.has(cell), cell)
      cells.add(cell)
      assert.ok(art.index >= 0 && art.index < 16)
      assert.deepEqual([art.aspect, art.rows, art.cols], [0.75, 4, 4])
      const file = art.url.slice('./assets/'.length)
      assert.ok(files.has(file))
      used.add(file)
    }
    if (get(code)) {
      const item = get(code)
      assert.equal(referenceCode(item), code)
      assert.deepEqual(item.visual, list[0].art)
    }
  }
  assert.equal(cells.size, 2015)
  assert.equal(seen.size, 2015)
  assert.deepEqual(used, files)
  for (const file of files) {
    const bytes = readFileSync(new URL(file, assets))
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF')
    assert.equal(bytes.toString('ascii', 8, 16), 'WEBPVP8 ')
    assert.equal(bytes.readUInt32LE(4) + 8, bytes.length)
    assert.equal(bytes.readUInt16LE(26) & 16383, 1200)
    assert.equal(bytes.readUInt16LE(28) & 16383, 1600)
  }
  assert.equal(pack.entries.filter((x) => matches(x, '多视角')).length, 387)
  assert.equal(pack.entries.filter((x) => matches(x, '原创新作')).length, 48)
})
test('reference viewers accept only a trusted family, imported IDs alone cannot select art or a rig', () => {
  for (const name of ['__proto__', 'constructor', 'toString', '../WC003', 'https://example.org', '']) {
    assert.deepEqual(views(name), [])
    assert.equal(viewCount(name), 0)
  }
  const p = selectEntry(fromPreset(1), get('QP001'))
  assert.equal(linePoseId(p), 'P001')
  p.custom.pose.zh = '同号自建图卡'
  assert.equal(linePoseId(p), undefined)
  const item = { ...get('WC003'), source: 'import' }
  assert.equal(referenceCode(item), undefined)
  const look = manifest.looks.find((x) => x.outfit === 'WC003')
  assert.throws(() => readManifest({ ...manifest, looks: [{ ...look, angle: 9 }] }))
  assert.throws(() => readManifest({ ...manifest, looks: [{ ...look, accents: { prop: 'XL001' } }] }))
})
test('the 286 additional numbered looks use all the new cards and 60 include a coordinated set', () => {
  const rows = pack.looks.slice(174)
  const looks = pack.recipeBook.slice(174)
  const pairs = (xs) => xs.map((r) => r.pose.data.code + ' ' + r.scene.data.code)
  const old = new Set(pairs(pack.looks.slice(0, 174)))
  assert.equal(new Set(pairs(rows)).size, 286)
  assert.ok(!pairs(rows).some((x) => old.has(x)))
  for (const key of ['pose', 'outfit', 'scene']) {
    const set = new Set(rows.map((l) => l[key].data.code))
    const newIds = pack.entries.filter(
      (e) => e.kind === key && /^(?:Q[PU]|N|SE|WC)\d+$/.test(e.data.code),
    )
    assert.equal(newIds.length, { pose: 96, outfit: 286, scene: 64 }[key])
    for (const { data } of newIds) assert.ok(set.has(data.code), data.code)
  }
  assert.equal(looks.filter((x) => x.recipe.accents).length, 60)
  const seen = new Set()
  for (const [i, item] of looks.entries()) {
    const r = item.recipe
    assert.equal(r.parts.angle, rows[i].angle)
    if (!r.accents) continue
    assert.deepEqual(readRecipe(r), r)
    assert.deepEqual(reviewNotes(r), [])
    assert.deepEqual(problems(r), [])
    assert.deepEqual(activeAccents(r), r.accents)
    for (const key of Object.values(r.accents)) seen.add(key)
  }
  assert.equal(seen.size, 83)
  const look = pack.looks[424]
  assert.equal(look.outfit.data.code, 'N13')
  assert.equal(Object.keys(look.accents).length, 3)
  const locked = selectLook(fromPreset(3), look, new Set(['light']))
  assert.equal(locked.accents?.light, undefined)
  const pinned = selectLook(changeAccents(fromPreset(0), details), look)
  assert.deepEqual(pinned.accents, details)
})
test('optional items survive saves and search, keep hand poses, and respect visible framing', () => {
  assert.deepEqual(
    accentKinds.map((k) => accents.filter((a) => a.kind === k).length),
    [43, 32, 41, 50],
  )
  assert.equal(new Set(accents.map((a) => a.code)).size, 166)
  const current = change(fromPreset(1), { frame: 1 })
  current.edit = { positive: 'edited', negative: 'no', lang: 'en' }
  assert.ok(!changeAccents(current, details).edit)
  assert.ok(changeAccents(current, {}).edit)
  for (const a of accents) {
    assert.ok(a.cue && a.zh && a.en && a.tags && a.name)
    assert.ok(!/\p{Script=Han}/u.test(a.en + a.cue), a.code)
    assert.equal(searchAccents(a.kind, a.code.toLowerCase(), a.group)[0], a)
    const chosen = changeAccents(current, { [a.kind]: a.code })
    assert.deepEqual(chosen.parts, current.parts)
    assert.equal(matchingPreset(chosen), -1)
    for (const form of ['zh', 'en', 'sd']) {
      const words = prompt(chosen, form)
      const field = a.kind === 'accessory' ? '服饰' : '环境'
      const text = words.blocks.find((b) => b.name === field).text
      const token = { zh: a.zh, en: a.en, sd: a.cue }[form]
      assert.ok(
        text.includes(token) || (a.provides?.length && text.includes(form === 'zh' ? a.name : a.cue)),
        a.code + ' ' + form + ' ' + text,
      )
      assert.equal(words.blocks[2].text, prompt({ ...current, edit: undefined }, form).blocks[2].text)
      assert.ok(!words.positive.includes('undefined'))
    }
    const { data } = requestFor(chosen, settings)
    assert.deepEqual(data.accents, { [a.kind]: a.code })
    assert.ok(validRequest(data, known, {}))
    const cropped = change(chosen, { frame: 3 })
    assert.equal(!!visible(cropped, a.kind), !a.hideClose)
    assert.deepEqual(requestFor(cropped, settings).data.accents, activeAccents(cropped))
    if (a.hideClose) {
      assert.ok(!prompt(cropped).positive.includes(a.zh))
      assert.ok(!board(cropped, pack).includes(a.name))
      assert.deepEqual(change(cropped, { frame: 1 }).accents, chosen.accents)
    }
  }
  const r = changeAccents(current, details)
  const data = exportSaved([{ title: '测试', recipe: r }])
  const result = readSaved(JSON.parse(data))
  assert.deepEqual(result[0].recipe, r)
  assert.deepEqual(
    diff(current, r).filter((x) => x === '配饰与布景'),
    ['配饰与布景'],
  )
  assert.equal(findRecipes(result, 'XC445 吉他').length, 1)
  const page = board(r, pack)
  for (const k of accentKinds) assert.ok(page.includes(visible(r, k).name))
  assert.equal(changeAccents(r, {}).accents, undefined)
  assert.equal(current.accents, undefined)
})
test('selecting a support adds a valid seat while a deliberately replaced light wins', () => {
  const p = selectEntry(selectEntry(fromPreset(0), get('I21')), get('SC01'))
  assert.equal(compatible(p), false)
  const next = changeAccents(p, { furniture: 'XF008' })
  assert.ok(compatible(next))
  assert.ok(prompt(next).positive.includes('人物使用的支撑物为浅灰三人沙发'))
  const conflict = change(fromPreset(0), { scene: 2, light: 1 })
  assert.ok(
    problems(conflict).some(
      (x) => JSON.stringify(x).includes('雨夜光线') || JSON.stringify(x).includes('统一夜景光线'),
    ),
  )
  assert.ok(
    !problems(changeAccents(conflict, { light: 'XL011' })).some((x) =>
      JSON.stringify(x).includes('统一夜景光线'),
    ),
  )
})
test('artwork IDs are a closed list on import, round-trip and local camera requests', () => {
  const r = fromPreset(1)
  const { data } = requestFor(r, settings)
  for (const a of [
    [],
    0,
    'XC001',
    { __wrong: 'XC447' },
    { prop: null },
    { prop: 12 },
    { accessory: 'XT001' },
    { light: 'XL003', outfit: 'WC012' },
    { light: 'constructor' },
    { light: ['XL003'] },
    { prop: 'https://example.org/' },
    JSON.parse('{"__proto__":"XT001"}'),
  ]) {
    assert.throws(() => readAccents(a))
    assert.throws(() => readRecipe({ ...r, accents: a }))
    assert.ok(!validRequest({ ...data, accents: a }, known, {}))
  }
  assert.ok(!validRequest({ ...data, accents: {} }, known, {}))
  assert.equal(readAccents({}), undefined)
  assert.equal(readAccents(undefined), undefined)
})
test('like, less, pause, clear, denied storage and two tabs use a private, bounded voting history', async () => {
  const store = new Map()
  const area = () => ({
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v),
    removeItem: (k) => store.delete(k),
  })
  const t = createTaste(area),
    u = createTaste(area)
  const { recipe } = pack.recipeBook[424]
  const r = structuredClone(recipe)
  r.note = r.subject = 'private caption 私人输入'
  r.edit = { lang: 'zh', positive: 'sensitive', negative: 'personal' }
  store.set('framecue.favorites.1', 'pinned')
  assert.equal(t.rating(r), 0)
  await t.rate(r, 1)
  assert.equal(u.rating(r), 1)
  assert.doesNotMatch(store.get(t.key), /sensitive|personal|private|私人|XC\d|XL\d|N13|https?:/)
  await u.rate(r, -1)
  assert.equal(t.rating(r), -1)
  await t.toggle(false)
  await u.rate(r, 1)
  assert.equal(u.rating(r), -1)
  await t.clear()
  assert.equal(u.rating(r), 0)
  assert.equal(u.current().enabled, false)
  await t.toggle(true)
  assert.equal(store.has(t.key), false)
  for (const entry of pack.recipeBook.slice(0, 70)) await t.rate(entry.recipe, 1)
  assert.equal(u.current().preferences.length, 64)
  await t.clear()
  assert.equal(store.get('framecue.favorites.1'), 'pinned')
  const opaque = '{"version":800,"data":"unknown"}'
  store.set(t.key, opaque)
  await u.rate(r, 1)
  assert.equal(store.get(t.key), opaque)
  assert.equal(u.temporary, true)
  const denied = createTaste(() => {
    throw Error('no storage')
  })
  await denied.rate(r, -1)
  assert.equal(denied.rating(r), -1)
  assert.equal(denied.temporary, true)
})

test('the selected light, the true support and missing shoes survive exported prompts', () => {
  assert.match(prompt(pack.recipeBook[424].recipe, 'en').positive, /supported by an iron park bench/i)
  assert.match(prompt(pack.recipeBook[377].recipe, 'en').positive, /supported by an elm bench/i)
  const bench = selectEntry(selectEntry(fromPreset(0), get('M21')), get('SC01'))
  assert.ok(!compatible(changeAccents(bench, { furniture: 'XF008' })))
  assert.ok(compatible(changeAccents(bench, { furniture: 'XF028' })))
  const indoor = selectEntry(change(fromPreset(0), { light: 0 }), get('BS1'), new Set(['light']))
  assert.equal(indoor.parts.light, 0)
  for (const i of [395, 397, 399, 402, 411, 455, 457]) {
    const r = pack.recipeBook[i - 1].recipe
    assert.doesNotMatch(prompt(r).positive, /鞋底下留/, String(i))
    assert.doesNotMatch(prompt(r, 'en').positive, /ground below the shoes/, String(i))
  }
})
test('a hairstyle change does not introduce a second hairstyle through the face label', () => {
  const old = ['元气短发', '温柔长卷', '清冷黑长直', '活力马尾', '松弛丸子头', '古典低髻']
  for (const [i, name] of old.entries()) {
    const face = get('BF' + i)
    assert.ok(matches(face, name))
    assert.doesNotMatch(face.data.name, /短发|长卷|黑长直|马尾|丸子头|低髻/)
  }
})
test('close framing omits hidden eyes without dropping visible hands or suppressing a lying face', () => {
  const overhead = (code) => change(selectEntry(fromPreset(0), get(code)), { frame: 3, angle: 3 })
  const standing = overhead('QU001')
  const warning = problems(standing).find((f) => f.title === '近景看不到双眼')
  assert.ok(warning)
  for (const r of [standing, change(standing, { head: 6 })]) {
    const data = requestFor(r, settings).data
    assert.equal(data.view, 'obscured')
    assert.ok(validRequest(data, known, {}))
    assert.ok(!validRequest({ ...data, parts: { ...data.parts, frame: 1 } }, known, {}))
    assert.ok(
      !validRequest(
        { ...data, parts: { ...data.parts, angle: 0 }, cards: { ...data.cards, pose: null } },
        known,
        {},
      ),
    )
    assert.doesNotMatch(prompt(r).positive, /清亮杏眼|目光|视线|看向|直视/)
    assert.match(prompt(r).positive, /双手在上胸前比心/)
    assert.doesNotMatch(prompt(r, 'en').positive, /looking|almond eyes|eye contact/i)
    assert.doesNotMatch(prompt(r, 'sd').positive, /looking|almond eyes|eye contact/i)
    assert.match(prompt(r, 'sd').positive, /heart at chest level/)
  }
  for (const r of [overhead('QP049'), change(standing, warning.changes)]) {
    assert.equal(requestFor(r, settings).data.view, 'front')
    assert.match(prompt(r).positive, /清亮杏眼/)
  }
})
test('close captions exist on all 96 articulated cards and do not reintroduce the lower body', () => {
  const enhanced = pack.entries.filter(
    (e) => e.kind === 'pose' && linePoseId(selectEntry(fromPreset(0), e)),
  )
  assert.equal(enhanced.length, 96)
  for (const key of ['closeZh', 'closeEn', 'closeKeywords']) {
    const captions = enhanced.map((e) => e.data[key])
    assert.ok(captions.every((t) => typeof t === 'string' && t.trim()))
    assert.equal(new Set(captions).size, 96)
  }
  for (const e of enhanced) assert.doesNotMatch(e.data.closeZh, /腿|膝|裤|鞋底|脚尖/, e.data.code)
})

test('set detail IDs, names and everyday words can be found from the main gallery', () => {
  const s = { pack, recipe: fromPreset(0), favorites: new Set() }
  for (const card of accents) {
    assert.deepEqual(findAccents(card.code.toLowerCase()), [card])
    assert.equal(findAccents(card.name)[0], card)
    assert.ok(findAccents(card.en).includes(card))
  }
  for (const prefix of ['XC', 'XT', 'XF', 'XL']) {
    assert.deepEqual(
      findAccents(prefix),
      accents.filter((item) => item.code.startsWith(prefix)),
    )
  }
  for (const query of [
    'ＸＬ０５２',
    '#xl-052',
    '雾后轮廓光',
    'XC406',
    'XT001',
    'XF013',
    '帽子',
    '吉他',
    '桌子',
    '逆光',
  ]) {
    const items = findAccents(query)
    assert.ok(items.length, query)
    const html = gallery(s, 'all', query)
    assert.ok(html.includes('配饰与布景 · ' + items.length + ' 项'), query)
    assert.equal(html.match(/class="gallery-box accent-card"/g)?.length, items.length)
    assert.doesNotMatch(html, /没有找到匹配的图卡/)
    assert.ok(items.every((item) => html.includes('data-do="accent/gallery/' + item.code + '"')))
  }
  assert.equal(findAccents('原木 民谣')[0].code, 'XT001')
  const look = gallery(s, 'all', '425')
  assert.match(look, /在搭配册中按编号查找/)
  for (const code of Object.values(pack.recipeBook[424].recipe.accents)) {
    assert.ok(look.includes('data-do="accent/gallery/' + code + '"'))
  }
})

test('shared words do not displace a page of regular cards or mix in non-favorites', () => {
  const s = { pack, recipe: fromPreset(0), favorites: new Set() }
  const regular = pack.entries.filter((item) => matches(item, '白'))
  const extras = findAccents('白')
  const page = gallery(s, 'all', '白')
  assert.ok(page.includes(regular.length + ' 张图卡'))
  assert.ok(page.includes('配饰与布景 ' + extras.length))
  assert.match(page, /data-do="accent\/gallery\/find"/)
  assert.doesNotMatch(page, /class="gallery-box accent-card"/)
  assert.equal(page.match(/class="gallery-box /g).length, 60)
  assert.ok(page.includes('1 / ' + Math.ceil(regular.length / 60)))
  assert.doesNotMatch(gallery(s, 'all', 'XL052', '', 'favorite'), /class="gallery-box accent-card"/)
  assert.doesNotMatch(gallery(s, 'all', ''), /class="gallery-box accent-card"|accent\/gallery\/find/)
  assert.doesNotMatch(gallery(s, 'all', 'deep V'), /accent\/gallery\/find/)
})

test('gallery selections stay in the set picker draft until applied, preserving other details', async () => {
  const recipe = changeAccents(fromPreset(1), { prop: 'XT001', light: 'XL002' })
  let html, applied, returned
  const input = { value: '425' }
  const picker = createAccentPicker({
    studio: { recipe, lang: 'zh' },
    modal: {
      addEventListener() {},
      querySelector: (selector) => (selector === '#search-pack' ? input : null),
    },
    show: (text) => (html = text),
    use: (r) => (applied = r),
    leave: (from) => (returned = from),
  })
  await picker.act('gallery', 'XL052')
  assert.match(html, /value="XL052" id="find-set"/)
  assert.match(html, /已选 2 项/)
  assert.equal(recipe.accents.light, 'XL002')
  await picker.act('back')
  assert.equal(returned, 'gallery')
  assert.equal(applied, undefined)
  input.value = '雾后轮廓光'
  await picker.act('gallery', 'XL052')
  assert.match(html, /value="雾后轮廓光" id="find-set"/)
  await picker.act('apply')
  assert.deepEqual(applied.accents, { prop: 'XT001', light: 'XL052' })
  assert.equal(recipe.accents.light, 'XL002')
  input.value = '白'
  await picker.act('gallery', 'find')
  for (const kind of accentKinds) {
    await picker.act('tab', kind)
    assert.match(html, /value="白" id="find-set"/)
    assert.equal(html.match(/class="set-card"/g)?.length ?? 0, searchAccents(kind, '白', '').length)
  }
  await picker.act('reset')
  assert.match(html, /value="" id="find-set"/)
})
