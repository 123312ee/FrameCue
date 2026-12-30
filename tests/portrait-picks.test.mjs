import test from 'node:test'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import {
  chapter,
  openingId,
  portraitChoices,
  visibleChoices,
  groupChoices,
  portraitMarks,
  readPickView,
  choiceId,
} from '../src/portrait-picks.ts'
import {
  findPacks,
  pickReview,
  numberedId,
  shotNumber,
  pickEdit,
  matchesPhoto,
} from '../src/portrait-search.mjs'
import lineup from '../src/portrait-lineup.json' with { type: 'json' }
import shoots from '../src/portrait-collections.json' with { type: 'json' }
import albums from '../tools/portraits/packs.json' with { type: 'json' }
import pin from '../tools/portraits/selection.json' with { type: 'json' }
import covers from '../art/portrait-picks.json' with { type: 'json' }
import { downloadOnly } from '../tools/portraits/download.mjs'
import { verifiedRows } from '../tools/portraits/install.mjs'

import { withPortraitNotices } from '../tools/portraits/pick-notices.mjs'

test('a clean install includes attribution to each bundled photo without the original packs', async () => {
  const text = await readFile(new URL('../NOTICE.md', import.meta.url), 'utf8')
  assert.equal(withPortraitNotices(text, covers), text)
  assert.equal(covers.length, 58)
  for (const { id, page, license_url } of covers) {
    assert(text.includes('[' + id + '](<' + page + '>)'))
    assert(text.includes('(<' + license_url + '>)'))
  }
})

function cache() {
  let saved = ''
  return {
    getItem: () => saved,
    setItem: (_, raw) => {
      saved = raw
    },
  }
}
const selected = (query) =>
  findPacks(albums, query).flatMap(({ pack, matches }) => matches.map((i) => pack.ids[i]))
const album = portraitChoices()
const prefs = portraitMarks()
const visible = (mode, query = '', scope = 'focus') =>
  visibleChoices(album, prefs, mode, query, '', '', scope)

test('filters distinguish original dimensions, visual limitations and articulated chains', () => {
  for (const [term, count] of [
    ['长边≥2000', 11],
    ['长边不足2000', 8],
    ['无提示', 11],
    ['有提示', 8],
    ['可导入', 7],
    ['四肢齐全', 0],
  ]) {
    const ids = visible('picks', term, 'all').map((c) => c.id)
    assert.equal(ids.length, count, term)
    assert.deepEqual(new Set(ids), new Set(selected('旧版精选＋' + term)))
    assert.deepEqual(
      new Set(visible('picks', term).map((c) => c.id)),
      new Set(selected('精选＋' + term)),
    )
  }
  assert.equal(selected('长边≥2000').length, 710)
  assert.equal(selected('长边不足2000').length, 124)
  assert.equal(selected('优先复核').length, 22)
  assert.equal(visible('review', '优先复核').length, 22)
  assert.equal(selected('无提示＋待复核').length, 0)
  assert.equal(selected('无提示＋有提示').length, 0)
  assert.equal(selected('四肢齐全').length, 53)
  assert.deepEqual(selected('精选＋长边不足2000＋R18'), [])
})

test('the browser and CLI select the same verified public photographs and keep review separate', () => {
  const primary = visible('picks'),
    review = visible('review')
  const previous = visible('picks', '', 'all')
  assert.equal(primary.length, 4)
  assert.equal(previous.length, 19)
  assert.equal(review.length, 39)
  assert.equal(visible('picks', '居家与度假').length, 2)
  assert.equal(visible('review', '右肩缺失').length, 2)
  assert.deepEqual(new Set(primary.map((x) => x.id)), new Set(selected('精选')))
  assert.deepEqual(new Set(review.map((x) => x.id)), new Set(selected('待复核')))
  assert.deepEqual(selected('旧版精选'), Object.keys(pin.rows))
  assert.deepEqual(selected('精选＋待复核'), [])
  assert.deepEqual(selected('精选＋R18'), [])
  assert(visible('picks', 'R18').length === 0)
  assert(primary.every((p) => !pickReview(p.id)?.pending))
  assert(review.every((p) => pickReview(p.id)?.pending))
  assert.equal(visible('picks', '000', 'unknown')[0].id, 'FC3A0A611AC2977BF0')
  assert.equal(visible('picks', 'pose-not-in-asset').length, 0)
  assert.equal(visible('picks', 'FC3A0A611AC2977BF0').length, 0)
  assert.equal(visible('picks', 'FC3A0A611AC2977BF0', 'all').length, 1)
  assert.equal(groupChoices(primary, false).length, primary.length)
  const groups = groupChoices(previous, true)
  assert(groups.length < previous.length)
  assert.equal(new Set(groups.flat().map((x) => x.id)).size, previous.length)
  assert.equal(new Set(covers.map((c) => c.id)).size, covers.length)
  for (const tile of covers) {
    assert(tile.width > 0 && tile.height > 0)
    assert.equal(Buffer.from(tile.image, 'base64').toString('ascii', 8, 12), 'WEBP')
    assert(tile.author && tile.license && tile.license_url.startsWith('https://creativecommons.org/'))
    assert(albums.some((a) => a.ids.includes(tile.id)))
  }
})

test('hiding keeps files intact, preserves earlier likes, and never promotes a flagged photograph', () => {
  const store = cache()
  const keep = visible('picks')[0],
    check = visible('review')[0],
    other = album.find((c) => !c.credit)
  const snapshot = JSON.stringify(keep)
  let p = portraitMarks(store)
  assert(p.toggle(keep.id, 'heart') && p.toggle(keep.id, 'hide'))
  p = portraitMarks(store)
  assert.deepEqual(visibleChoices(album, p, 'hide'), [keep])
  assert(!visibleChoices(album, p, 'picks').includes(keep))
  assert(p.toggle(keep.id, 'hide'))
  assert.deepEqual(visibleChoices(album, p, 'heart'), [keep])
  assert(p.toggle(check.id, 'heart'))
  assert(visibleChoices(album, p, 'review').includes(check))
  assert(!visibleChoices(album, p, 'picks').includes(check))
  assert(p.toggle(other.id, 'heart'))
  assert(visibleChoices(album, p, 'picks').includes(other))
  assert.equal(JSON.stringify(keep), snapshot)
  assert(!p.toggle('../../file.jpg', 'heart'))
  assert(!store.getItem().includes('jpg'))
})

test('preference transfer is local and additive, malformed imports do not partially apply', () => {
  const a = portraitMarks(cache()),
    b = portraitMarks(cache())
  const [one, two, three] = visible('picks').map((c) => c.id)
  a.toggle(one, 'heart')
  a.toggle(two, 'heart')
  a.toggle(two, 'hide')
  b.toggle(one, 'hide')
  const raw = a.backup()
  assert(!/original|http|path|\.png/.test(raw))
  assert.deepEqual(b.merge(raw), { added: 1, stored: true })
  assert.equal(b.get(one), 'hide')
  assert.equal(b.get(two), 'hide')
  b.toggle(two, 'hide')
  assert.equal(b.get(two), 'heart')
  for (const invalid of [
    'null',
    '{',
    '{}',
    JSON.stringify({ format: 'framecue-picks/1', marks: { [three]: 'hide', 'x.jpg': 'heart' } }),
  ]) {
    assert.throws(() => b.merge(invalid), /JSON/)
    assert(!b.get(three))
  }
  const blocked = portraitMarks({
    getItem: () => '{',
    setItem: () => {
      throw Error('read only')
    },
  })
  assert.equal(blocked.toggle(one, 'hide'), false)
  assert.equal(blocked.get(one), 'hide')
  assert.equal(choiceId({ asset_id: one, sha256: '0'.repeat(64) }), '')
})

test('two open walls preserve each other’s changes, removals and newer marks on import', () => {
  const shared = cache()
  const a = portraitMarks(shared),
    b = portraitMarks(shared)
  const [one, two, three] = visible('picks').map((c) => c.id)
  a.toggle(one, 'heart')
  b.toggle(two, 'hide')
  assert.deepEqual(JSON.parse(shared.getItem()), { [one]: 'heart', [two]: 'hide' })
  assert.equal(a.refresh('other-key'), false)
  assert.equal(a.refresh('framecue.2.portraitPicks'), true)
  assert.equal(a.get(two), 'hide')
  a.toggle(one, 'hide')
  a.toggle(two, 'hide')
  const imported = JSON.stringify({
    format: 'framecue-picks/1',
    marks: { [one]: 'heart', [three]: 'hide' },
  })
  assert.deepEqual(b.merge(imported), { added: 1, stored: true })
  assert.deepEqual(JSON.parse(a.backup()).marks, { [one]: 'hiddenHeart', [three]: 'hide' })
  b.toggle(one, 'hide')
  assert.equal(portraitMarks(shared).get(one), 'heart')
  shared.setItem('', '')
  assert.equal(a.refresh(null), true)
  assert.deepEqual(JSON.parse(a.backup()).marks, {})
})

test('failed writes retain only pending edits when another window saves successfully', () => {
  const shared = cache()
  const [one, two, three] = visible('picks').map((c) => c.id)
  const a = portraitMarks(shared)
  a.toggle(one, 'hide')
  a.toggle(two, 'heart')
  let blocked = true
  const b = portraitMarks({
    getItem: shared.getItem,
    setItem(key, value) {
      if (blocked) throw Error('read only')
      shared.setItem(key, value)
    },
  })
  assert.equal(b.toggle(one, 'hide'), false)
  assert.equal(b.toggle(three, 'heart'), false)
  a.toggle(two, 'hide')
  assert.equal(b.refresh(), true)
  assert.deepEqual(JSON.parse(b.backup()).marks, { [two]: 'hiddenHeart', [three]: 'heart' })
  blocked = false
  assert.equal(b.toggle(three, 'hide'), true)
  assert.deepEqual(JSON.parse(shared.getItem()), { [two]: 'hiddenHeart', [three]: 'hiddenHeart' })
})

test('a curated row can be verified offline even when the rest of its source pack is absent', async () => {
  const root = new URL('../assets/portraits/', import.meta.url)
  const data = await readFile(new URL('index.jsonl', root))
  const row = verifiedRows(data).find((r) => pin.rows[r.asset_id])
  assert(row)
  assert.equal(
    createHash('sha256')
      .update(JSON.stringify(row) + '\n')
      .digest('hex'),
    pin.rows[row.asset_id],
  )
  assert.throws(() => verifiedRows(Buffer.from(JSON.stringify(row) + '\n')), /未登记/)
  const receipt = await downloadOnly('旧版精选＋000', fileURLToPath(root), () => {
    throw Error('network')
  })
  assert.equal(receipt.files, 0)
  assert.equal(receipt.unchanged, 1)
})

test('no automatic selection of a hidden or pending shot, including a user folder without a scene field', () => {
  const directory = covers.map(({ id }) => ({
    asset_id: id,
    sha256: id.slice(2).toLowerCase().padEnd(64, '0'),
  }))
  const p = portraitMarks(cache())
  const primary = visible('picks')
  for (const { id } of primary) {
    assert.equal(openingId(directory, p), id)
    p.toggle(id, 'hide')
  }
  assert.equal(openingId(directory, p), undefined)
  assert.equal(openingId(directory, p, true), undefined)
  assert.equal(chapter({ series_id: 'TW20240630PCE', action: '侧坐', scene: null }), '和室')
})

test('a checked local pose overrides a catalog limb flag even when the local count is zero', () => {
  const c = visible('picks').find((x) => x.limbs > 0)
  const row = {
    asset_id: c.id,
    series_id: c.card.series_id,
    sha256: c.id.slice(2).toLowerCase().padEnd(64, '0'),
    limbs: 0,
  }
  const selected = portraitChoices([row]).find((x) => x.id === c.id)
  assert.equal(selected.local, row)
  assert.equal(selected.limbs, 0)
  assert.equal(selected.guide, undefined)
  assert.deepEqual(visibleChoices([selected], prefs, 'picks', '可导入'), [])
})

test('the selection filters by documented shoot location independently of rating and free-text tags', () => {
  for (const [area, n] of [
    ['已核地点', 16],
    ['中国', 5],
    ['韩国', 9],
    ['日本', 2],
    ['越南', 0],
    ['香港', 3],
    ['台湾', 2],
    ['地点未核', 3],
  ]) {
    const cards = visible('picks', area, 'all').map((x) => x.id)
    assert.equal(cards.length, n, area)
    assert.deepEqual(new Set(cards), new Set(selected('旧版精选＋' + area)))
    assert.deepEqual(
      new Set(visible('picks', area).map((c) => c.id)),
      new Set(selected('精选＋' + area)),
    )
    assert.equal(visible('picks', area + '＋R18').length, 0)
  }
})

test('the full edit has 8 openers, 13 alternate gestures, 8 retired and 3 unlocated frames', () => {
  const allowed = new Set(shoots.flatMap((s) => s.ids))
  const groups = ['focus', 'reserve', 'archive', 'unknown']
  const entries = groups.flatMap((s) => lineup[s].map(([id]) => id))
  assert.equal(entries.length, new Set(entries).size)
  assert.deepEqual(
    groups.map((s) => lineup[s].length),
    [8, 13, 8, 3],
  )
  assert.deepEqual(
    groups.map((s) => visible('picks', '', s).length),
    [4, 9, 3, 3],
  )
  assert(lineup.local.every((id) => allowed.has(id)))
  assert(entries.every((id) => shotNumber(id) && !pickReview(id)?.pending))
  assert(entries.every((id) => allowed.has(id) === (pickEdit(id).scope !== 'unknown')))
  const rows = entries.map((id) => ({
    asset_id: id,
    sha256: id.slice(2).toLowerCase().padEnd(64, '0'),
    series_id:
      shoots.find((s) => s.ids.includes(id))?.series_id ??
      album.find((c) => c.id === id)?.card.series_id,
    action: '',
    title: '',
  }))
  const local = portraitChoices(rows)
  const user = portraitMarks(cache())
  const primary = () => visibleChoices(local, user, 'picks').map((c) => shotNumber(c.id))
  assert.deepEqual(primary(), [841, 368, 836, 29, 410, 848, 133, 854])
  assert.equal(openingId(rows.toReversed(), user, true), numberedId('#841'))
  const retired = numberedId('#129')
  assert(!primary().includes(129))
  const one = rows.filter((r) => r.asset_id === retired)
  assert.equal(openingId(one, user, true), undefined)
  user.toggle(retired, 'heart')
  assert.equal(openingId(one, user, true), retired)
  assert(primary().includes(129))
  user.toggle(retired, 'hide')
  assert(!primary().includes(129))
  assert.deepEqual(visibleChoices(local, user, 'picks', '', '', '', [retired]), [])
  user.toggle(retired, 'hide')
  user.toggle(retired, 'heart')
  assert(!primary().includes(129))
  assert.equal(visibleChoices(local, user, 'picks', '手机＋自拍')[0].id, numberedId('#848'))
  assert.deepEqual(visibleChoices(local, user, 'picks', 'R18'), [])
})

test('review numbers are exact, independent of pack codes and never select a mismatched digest', () => {
  const publicIds = albums.flatMap((p) => p.ids)
  for (const [i, id] of [...publicIds, ...lineup.local].entries()) {
    assert.equal(shotNumber(id), i + 1)
    assert.equal(numberedId('#' + (i + 1)), id)
  }
  assert.deepEqual(selected('＃０２９＋短发＋韩国'), [numberedId('#29')])
  assert.deepEqual(selected('＃０２９＋台湾'), [])
  assert.deepEqual(selected('＃０２９＋#2'), [])
  assert.deepEqual(selected('029'), albums[29].ids)
  assert.deepEqual(selected('#841'), [])
  assert.equal(numberedId('#841'), 'FC192C180D381BEACF')
  assert.deepEqual(selected('#000'), [])
  assert(!matchesPhoto({ sha256: 'a'.repeat(64) }, ['#841'], '', numberedId('#841')))
  assert.equal(visible('picks', '#368')[0].id, 'FC1AA07EA8867A30F1')
})

test('view lists remain temporary and a legacy bulk-hide list can be withdrawn explicitly', () => {
  const ids = [numberedId('#133'), numberedId('#29'), numberedId('#133')]
  const view = readPickView(JSON.stringify({ format: 'framecue-view/1', ids }))
  const m = portraitMarks(cache())
  const start = m.backup()
  assert.deepEqual(view, ids.slice(0, 2))
  assert.deepEqual(
    visibleChoices(album, m, 'picks', '', '', '', view).map((c) => c.id),
    view,
  )
  assert.equal(start, m.backup())
  for (const bad of [[], [...ids, '/local/private.jpg'], [ids[0], 1], [null], null, {}])
    assert.throws(() => readPickView(JSON.stringify({ format: 'framecue-view/1', ids: bad })), /JSON/)
  for (const keep of [
    [841, 29, 368, 836, 835, 133, 129, 131],
    [29, 97, 122, 129, 131, 133, 368, 828, 835, 836, 839, 841, 848],
  ]) {
    const legacy = portraitMarks(cache())
    for (const key of ['focus', 'reserve', 'archive', 'unknown'])
      for (const [id] of lineup[key]) if (!keep.includes(shotNumber(id))) legacy.toggle(id, 'hide')
    assert.deepEqual(readPickView(legacy.backup()).map(shotNumber), keep)
    assert.deepEqual(legacy.oldFilter().map(shotNumber), keep)
    assert.deepEqual(legacy.restoreFilter().view.map(shotNumber), keep)
    assert.equal(legacy.backup(), start)
    legacy.toggle(ids[0], 'hide')
    assert.equal(legacy.restoreFilter(), undefined)
    assert.equal(readPickView(legacy.backup()), undefined)
    assert.equal(legacy.get(ids[0]), 'hide')
  }
})
