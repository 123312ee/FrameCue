import { test } from 'node:test'
import assert from 'node:assert/strict'
import albums from '../tools/portraits/packs.json' with { type: 'json' }
import { portraitChoices, portraitMarks, visibleChoices } from '../src/portrait-picks.ts'
import { findPacks, numberedId, shotNumber } from '../src/portrait-search.mjs'
import { searchPortraits } from '../src/portraits.ts'

const search = (query) =>
  findPacks(albums, query).flatMap(({ pack, matches }) => matches.map((i) => pack.ids[i]))
const count = (q) => search(q).length
const includes = (q, n) => search(q).includes(numberedId('#' + n))

test('full-body recommendations distinguish completeness, resolution and wrist review', () => {
  const eligible = albums.flatMap((p) =>
    p.ids.filter((_, i) => {
      const c = p.cards[i]
      return p.limbs[i] === 15 && Math.max(c.width, c.height) >= 2000 && p.guides[i] === 'pose'
    }),
  )
  assert.equal(count(''), 834)
  assert.equal(count('四肢齐全'), 53)
  assert.equal(eligible.length, 43)
  assert.deepEqual(search('可调全身'), eligible)
  for (const n of [23, 472, 615, 669]) assert.ok(includes('可调全身', n))
  assert.equal(count('可调全身＋腕点复核'), 0)
  assert.equal(count('可调全身＋长边不足2000'), 0)
  assert.equal(count('可调全身＋仅二维'), 0)
  assert.deepEqual(search('可调全身＋正面＋#615').map(shotNumber), [615])
})

test('expression and hand contacts follow action wording across the catalogue and picks', () => {
  assert.ok(includes('手和道具＋动作=奖牌', 23))
  assert.ok(includes('033＋手和道具＋可调全身', 472))
  assert.ok(includes('手和道具＋精选', 368))
  assert.ok(!includes('手和道具', 29))
  assert.ok(!includes('手和道具', 615))
  assert.ok(!includes('手和道具', 218))
  assert.ok(includes('看神态＋精选', 29))
  assert.ok(!includes('看神态', 822))
  assert.ok(includes('看神态＋可调全身', 615))
  const choices = portraitChoices()
  assert.equal(choices.filter((choice) => choice.local).length, 0)
  for (const purpose of ['看神态', '可调全身', '手和道具']) {
    const picks = visibleChoices(choices, portraitMarks(), 'picks', purpose)
    assert.deepEqual(new Set(picks.map((p) => p.id)), new Set(search('精选＋' + purpose)))
  }
})

test('local purpose filters ignore background names, hidden gestures and unknown chain quality', () => {
  const row = {
    asset_id: 'local',
    series_id: 'local',
    title: '花束与麦克风',
    scene: '身后摆着一排花束',
    clothing: '手提包印花上衣',
    view: '斜前方',
    framing: '全身',
    action: '双手下垂',
    details: ['双手被挡住，无法确认手里是否握着花束', '双眼看不清'],
    tags: ['微笑', '手持奖杯'],
    source: { author: '手持麦克风' },
    width: 1400,
    height: 2300,
    limbs: 15,
  }
  const matches = (q, edits = {}) => searchPortraits([{ ...row, ...edits }], q).length
  assert.equal(matches('手和道具'), 0)
  assert.equal(matches('看神态'), 0)
  assert.equal(matches('可调全身'), 0)
  assert.equal(matches('可调全身', { guide: 'pose' }), 1)
  assert.equal(matches('可调全身', { guide: 'wrist' }), 0)
  assert.equal(matches('可调全身', { guide: 'pose', height: undefined }), 0)
  assert.equal(matches('可调全身', { guide: 'pose', limbs: 7 }), 0)
  const movement = { action: '左手握住花束扎口，右手拨发', details: ['眼睛低垂，嘴角微扬'] }
  assert.equal(matches('手和道具＋看神态＋动作=握住＋全身', movement), 1)
  assert.equal(matches('手和道具＋动作=麦克风', movement), 0)
})
