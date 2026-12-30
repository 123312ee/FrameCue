import { findPacks, packCard, ratingHint, shootLabel, splitTerms } from '../src/portrait-search.mjs'
import collections from '../src/portrait-collections.json' with { type: 'json' }
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fromPreset } from '../src/engine.ts'
import { readGesture } from '../src/rig-import.ts'
import { studioPose } from '../src/skeleton.ts'
import {
  portraitAnchor,
  portraitCamera,
  portraitGesture,
  portraitIndex,
  portraitSeries,
  searchPortraits,
} from '../src/portraits.ts'

test('pack filters require the same photograph and share camera and framing rules', () => {
  const a = {
    ...fixture('FC100'),
    privatePath: '/home/local/private',
    files: { original: 'unpublished.jpeg' },
  }
  const b = { ...fixture('FC101'), scene: '咖啡馆', view: '背后正后方', framing: '局部特写' }
  const cards = [a, b].map(packCard)
  assert.doesNotMatch(JSON.stringify(cards), /private|unpublished/)
  const one = { tag: 'portrait-pack-009', ids: ['FC100', 'FC101'], cards }
  for (const q of [
    '侧坐＋侧面＋全身',
    '泳装 ＦＣ１００',
    '背面、咖啡馆',
    '全身 咖啡馆',
    '特写＋泳装',
    '全身＋背面',
  ]) {
    const selected = findPacks([one], q).flatMap((g) => g.matches.map((i) => one.ids[i]))
    assert.deepEqual(
      selected,
      searchPortraits([a, b], q).map((r) => r.asset_id),
    )
  }
  assert.deepEqual(findPacks([one], '００９，咖啡馆')[0].matches, [1])
  assert.equal(findPacks([one], '008').length, 0)
  assert.equal(findPacks([one], '008 009').length, 0)
  assert.equal(findPacks([one], 'portrait-pack-009 泳装').length, 1)
})
test('field search ignores other labels and gives identical results for local and remote menus', () => {
  const a = {
    ...fixture('A1'),
    scene: '车窗前',
    clothing: '袖口有细褶的白衬衫',
    action: '侧身回望',
    details: ['袖口在画外', '整理头发'],
  }
  const b = { ...fixture('B2'), scene: '落地窗前', clothing: '黑西装', action: '整理袖口' }
  const group = { tag: 'portrait-pack-012', ids: ['A1', 'B2'], cards: [a, b].map(packCard) }
  for (const [q, ids] of [
    ['窗＋袖口', ['A1', 'B2']],
    ['动作＝整理袖口 ＋ 场景：窗', ['B2']],
    ['动作=整理＋穿搭=西装', ['B2']],
    ['动作=整理＋服装=衬衫', []],
    ['场景 = 车窗', ['A1']],
    ['动作=整理＋18+', []],
    ['动作=', []],
  ]) {
    assert.deepEqual(
      searchPortraits([a, b], q).map((v) => v.asset_id),
      ids,
    )
    assert.deepEqual(
      findPacks([group], q).flatMap((g) => g.matches.map((i) => group.ids[i])),
      ids,
    )
  }
})
// These are in-memory test fixtures. No external images or private albums are required.
function fixture(asset_id = 'T01', frame_index = 1, series_id = 'TEST-A') {
  const root = series_id + '/' + asset_id + '/'
  return {
    status: 'accepted',
    asset_id,
    frame_index,
    series_id,
    title: '侧坐扶帽',
    theme: 'B',
    theme_zh: '泳装与度假',
    clothing: '连体泳装',
    scene: '池边',
    action: '侧坐',
    details: ['扶帽'],
    tags: ['栏杆'],
    view: '侧面',
    framing: '全身',
    occlusion: '无遮挡',
    source: {
      author: 'Fixture',
      page: 'https://example.org/photo',
      license: 'TEST',
      license_url: 'https://example.org/license',
    },
    width: 960,
    height: 1280,
    files: {
      original: root + 'original.jpg',
      cutout: root + 'cutout.png',
      skeleton: root + 'skeleton.png',
      action: root + 'action_zh.txt',
      keypoints: root + 'keypoints.json',
    },
  }
}
test('age, filenames, source titles and tags cannot supply a missing adult rating', () => {
  const [set] = collections
  const reference = {
    ...fixture(set.ids[0]),
    series_id: set.series_id,
    tags: ['R18', '18+', '模特已成年', '19禁', '棚拍', '日本', '未见成人分级'],
  }
  const other = { ...reference, asset_id: 'FC1819' }
  const mismatch = { ...reference, series_id: 'other-series' }
  const wrongHash = { ...reference, sha256: 'a'.repeat(64) }
  const catalog = [
    {
      tag: 'portrait-pack-333',
      cards: [reference, other].map(packCard),
      ids: [reference.asset_id, other.asset_id],
    },
  ]
  assert.equal(shootLabel(reference), '台湾拍摄 · 未见成人分级')
  assert.equal(shootLabel(wrongHash), '')
  for (const phrase of [
    '18+',
    '１８＋',
    'r-18',
    'R18',
    '18禁',
    '19禁',
    '19+',
    'R18＋中国',
    '《R18》',
    '＜Ｒ１８＞',
    '〈18+〉',
    '中国R18',
    '日本19+',
  ]) {
    assert.deepEqual(searchPortraits([reference, other], phrase), [])
    assert.deepEqual(findPacks(catalog, phrase), [])
    assert.match(ratingHint(phrase), /分级证据/)
  }
  assert.deepEqual(splitTerms('19+＋韩国＋侧坐'), ['r19', '韩国', '侧坐'])
  assert.deepEqual(splitTerms('018＋训练'), ['018', '训练'])
  assert.deepEqual(splitTerms('＃１８＋短发'), ['#18', '短发'])
  assert.deepEqual(splitTerms('#19+短发＋R 18'), ['#19', '短发', 'r18'])
  assert.equal(ratingHint('#18 + 侧身'), '')
  assert.deepEqual(searchPortraits([reference, other], '日本'), [])
  for (const phrase of [
    '中国＋私房写真',
    '台湾棚拍＋未分级',
    '中国台湾＋扶帽',
    '〈中国〉',
    '未见成人分级',
    shootLabel(reference),
  ]) {
    assert.deepEqual(searchPortraits([reference, other, mismatch, wrongHash], phrase), [reference])
    assert.deepEqual(
      findPacks(catalog, phrase).map((x) => x.matches),
      [[0]],
    )
  }
  const ids = collections.flatMap((s) => s.ids)
  assert.equal(new Set(ids).size, ids.length)
  for (const series of collections) {
    assert.match(series.source, /^https:\/\//)
    if (series.rating) assert.match(series.rating.source, /^https:\/\//)
  }
})

test('camera and framing filters ignore labels derived from body parts and previous frames', () => {
  const rows = [
    {
      ...fixture('T01'),
      view: '近正面略低机位',
      framing: '全身竖构图',
      details: ['上身后倾', '手放在背后', '脸转向侧面'],
      tags: ['背面', '半身', '侧面'],
    },
    { ...fixture('T02'), view: '人物右前方，接近平视', framing: '头顶至小腿' },
    { ...fixture('T03'), view: '左侧后方，从上往下', framing: '头肩特写' },
    { ...fixture('T04'), view: '右侧平视', framing: '横幅胸部以上' },
    { ...fixture('T05'), view: '正后方略俯视', framing: '腰部以上' },
    { ...fixture('T06'), view: '', framing: '' },
  ]
  const hits = (q) => searchPortraits(rows, q).map((r) => r.asset_id)
  assert.deepEqual(hits('正面＋仰拍 全身'), ['T01'])
  assert.deepEqual(hits('斜前+平视+七分身'), ['T02'])
  assert.deepEqual(hits('斜后方＋俯拍 特写'), ['T03'])
  assert.deepEqual(hits('侧面＋近景'), ['T04'])
  assert.deepEqual(hits('背面'), ['T05'])
  assert.deepEqual(hits('半身'), ['T05'])
  assert.deepEqual(hits('手放在背后'), ['T01'])
  assert.deepEqual(hits('侧后方'), ['T03'])
  assert.deepEqual(portraitCamera({}), { angle: '', elevation: '', distance: '' })
})

test('photograph search intersects Chinese punctuation, action details and camera tags', () => {
  const all = [
    fixture(),
    { ...fixture('T02', 2), view: '正面' },
    { ...fixture('T03', 3), clothing: '长裙' },
  ]
  for (const q of ['泳装＋侧坐＋扶帽＋侧面', '池边 扶帽，侧面、栏杆', 'ｔ０１']) {
    const rows = searchPortraits(all, q)
    assert.equal(rows[0].asset_id, 'T01')
  }
  assert.equal(searchPortraits(all, '侧面 + 扶帽').length, 2)
  assert.equal(searchPortraits(all, '扶帽 全身 俯视').length, 0)
  assert.equal(searchPortraits(all, 't02').length, 1)
})
test('portrait deep links only accept an ID, with no file path or origin', () => {
  assert.equal(portraitAnchor('#portraits'), '')
  assert.equal(portraitAnchor('#portraits=T-004'), 'T-004')
  assert.equal(portraitAnchor('#portraits=' + encodeURIComponent('练习_02')), '练习_02')
  for (const hash of [
    '#portraits=',
    'URLs',
    '#portraits=%zz',
    '#portraits=..%2Fsecret',
    '#portraits=//host/image.jpg',
    '#portraits=blob:abc',
    '#portraits=a%5Cb',
  ])
    assert.equal(portraitAnchor(hash), undefined)
})
test('a series keeps distinct frames, exact series IDs and order without inventing frame numbers', () => {
  const all = [fixture('T02', 2), fixture('T01', 1), fixture('T011', 3, 'TEST-A1')]
  const ids = (rows) => rows.map((r) => r.asset_id)
  assert.deepEqual(ids(portraitSeries(all, 'TEST-A')), ['T01', 'T02'])
  assert.deepEqual(ids(all), ['T02', 'T01', 'T011'])
  all.push(fixture('T03', null))
  assert.deepEqual(ids(portraitSeries(all, 'TEST-A')), ['T02', 'T01', 'T03'])
})
test('only approved records with five same-asset paths are admitted, and bad lines are isolated', () => {
  const valid = fixture()
  const pending = { ...fixture('X1'), status: 'review' }
  const line = JSON.stringify(valid)
  const { rows, invalid } = portraitIndex(
    '\uFEFF' + line + '\r\n' + JSON.stringify(pending) + '\n!\n' + line,
  )
  assert.deepEqual(rows, [valid])
  assert.equal(invalid, 2)
  const folder = new Map(Object.values(valid.files).map((name) => [name, { size: 1 }]))
  assert.deepEqual(portraitIndex(line, folder).rows, [valid])
  folder.delete(valid.files.action)
  assert.deepEqual(portraitIndex(line, folder).rows, [])
  for (const path of [
    'TEST-A/T02/original.jpg',
    '//example.org/original.jpg',
    '../original.jpg',
    'TEST-A/T01/%2e%2e/original.jpg',
    'TEST-A/T01/original.svg',
  ]) {
    const bad = { ...valid, files: { ...valid.files, original: path } }
    assert.equal(portraitIndex(JSON.stringify(bad)).rows.length, 0)
  }
})
test('nullable keypoints are adapted only in the editor copy, which imports as a single OpenPose subject', () => {
  const recipe = fromPreset(0)
  const openpose = studioPose(recipe)
  const row = { ...fixture(), width: openpose.canvas_width, height: openpose.canvas_height }
  const input = { openpose, asset_id: row.asset_id }
  openpose.people[0].pose_keypoints_2d.splice(-3, 3, null, null, null)
  openpose.people[0].hand_right_keypoints_2d = Array(63).fill(null)
  const before = JSON.stringify(input)
  const adapted = portraitGesture(input, row)
  assert.deepEqual(adapted.people[0].pose_keypoints_2d.slice(-3), [0, 0, 0])
  assert.deepEqual(adapted.people[0].hand_right_keypoints_2d, Array(63).fill(0))
  assert.equal(readGesture(recipe, adapted).estimated, true)
  assert.equal(JSON.stringify(input), before)
  assert.equal(portraitGesture(adapted), adapted)
  assert.throws(() => portraitGesture(input, { ...row, asset_id: 'other' }))
  assert.throws(() => portraitGesture(input, { ...row, height: row.height + 1 }))
  const hashed = { ...row, sha256: 'a'.repeat(64) }
  assert.throws(() => portraitGesture(input, hashed))
  assert.throws(() => portraitGesture({ ...input, original_sha256: 'b'.repeat(64) }, hashed))
  assert.deepEqual(portraitGesture({ ...input, original_sha256: hashed.sha256 }, hashed), adapted)
  assert.throws(() => portraitGesture(adapted, row))
  for (const bad of [
    [],
    openpose.people.concat(openpose.people),
    [{ pose_keypoints_2d: [] }],
    [{ pose_keypoints_2d: Array(54).fill('1') }],
    [{ pose_keypoints_2d: Array(54).fill(Infinity) }],
  ]) {
    assert.throws(() => portraitGesture({ ...input, openpose: { ...openpose, people: bad } }, row))
  }
})
