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
  choiceId,
} from '../src/portrait-picks.ts'
import { findPacks, pickReview } from '../src/portrait-search.mjs'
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
const visible = (mode, query) => visibleChoices(album, prefs, mode, query)

test('filters distinguish original dimensions, visual limitations and articulated chains', () => {
  for (const [term, count] of [
    ['长边≥2000', 11],
    ['长边不足2000', 8],
    ['无提示', 11],
    ['有提示', 8],
    ['可导入', 7],
    ['四肢齐全', 0],
  ]) {
    const ids = visible('picks', term).map((c) => c.id)
    assert.equal(ids.length, count, term)
    assert.deepEqual(new Set(ids), new Set(selected('精选＋' + term)))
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
  assert.equal(primary.length, 19)
  assert.equal(review.length, 39)
  assert.equal(visible('picks', '居家与度假').length, 2)
  assert.equal(visible('review', '右肩缺失').length, 2)
  assert.deepEqual(new Set(primary.map((x) => x.id)), new Set(selected('精选')))
  assert.deepEqual(new Set(review.map((x) => x.id)), new Set(selected('待复核')))
  assert.deepEqual(selected('精选'), Object.keys(pin.rows))
  assert.deepEqual(selected('精选＋待复核'), [])
  assert.deepEqual(selected('精选＋R18'), [])
  assert(visible('picks', 'R18').length === 0)
  assert(primary.every((p) => !pickReview(p.id)?.pending))
  assert(review.every((p) => pickReview(p.id)?.pending))
  assert.equal(visible('picks', '000')[0].id, 'FC3A0A611AC2977BF0')
  assert.equal(visible('picks', 'pose-not-in-asset').length, 0)
  assert.equal(visible('picks', 'FC3A0A611AC2977BF0').length, 1)
  assert.equal(groupChoices(primary, false).length, primary.length)
  const groups = groupChoices(primary, true)
  assert(groups.length < primary.length)
  assert.equal(new Set(groups.flat().map((x) => x.id)).size, primary.length)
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
  const receipt = await downloadOnly('精选＋000', fileURLToPath(root), () => {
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
    const cards = visible('picks', area).map((x) => x.id)
    assert.equal(cards.length, n, area)
    assert.deepEqual(new Set(cards), new Set(selected('精选＋' + area)))
    assert.equal(visible('picks', area + '＋R18').length, 0)
  }
})
