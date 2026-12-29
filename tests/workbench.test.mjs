import assert from 'node:assert/strict'
import test from 'node:test'
import {
  fromPreset,
  change,
  readRecipe,
  readSaved,
  exportSaved,
  prompt,
  diff,
  snapshot,
  applyPose,
} from '../src/engine.ts'
import { poses } from '../src/catalog.ts'
import { withCast, castEntries, castSvg } from '../src/cast.ts'
import { catalog } from '../src/library.ts'
import { withPlaces } from '../src/places.ts'
import { selectEntry } from '../src/packs.ts'
import { interpretIdea, fourIdeas, matchParagraphs } from '../src/compose.ts'
import {
  targetDraft,
  applyDraft,
  formatDraft,
  reviewDraft,
  lockedSections,
  targetIds,
} from '../src/targets.ts'
import { clipTokens } from '../src/clip.ts'
import { readPortrait } from '../src/portrait.ts'
import { readAtmosphere } from '../src/setting.ts'
import { sectionIds, readScript } from '../src/brief.ts'
import { currentCloset, lockSlot, changeCloset } from '../src/closet.ts'
import { writerInput, parseReply } from '../tools/writer.mjs'
const idea = '海边散步，白色针织衫、浅蓝牛仔裤，手机全身照'
const pack = withCast(withPlaces(catalog()))
test('every drawn cast card has its own preview and decodes into editable bilingual values', () => {
  const seen = new Set()
  assert.equal(castEntries.filter((c) => c.kind === 'face').length, 96)
  assert.equal(castEntries.filter((c) => c.kind === 'hair').length, 144)
  assert.equal(withCast(pack), pack)
  assert.equal(withPlaces(pack), pack)
  for (const entry of castEntries) {
    const svg = castSvg(entry.data.code)
    assert.ok(!seen.has(svg), entry.data.name)
    assert.doesNotMatch(svg, /undefined|NaN|<script|foreignObject/)
    seen.add(svg)
    const recipe = selectEntry(fromPreset(1), entry)
    assert.deepEqual(readPortrait(recipe.portrait), entry.portrait)
    assert.deepEqual(readRecipe(recipe).portrait, recipe.portrait)
    for (const lang of ['zh', 'en', 'sd']) {
      const line = prompt(recipe, lang).blocks[0].text
      assert.ok(line.length > 30)
      assert.doesNotMatch(line, /undefined|NaN/)
      if (lang !== 'zh') assert.doesNotMatch(line, /\p{Script=Han}/u)
    }
  }
})
test('replacing a face keeps hair and build, replacing a hair card keeps a custom face', () => {
  const first = selectEntry(fromPreset(0), castEntries[0])
  const next = selectEntry(first, castEntries.at(-2))
  next.portrait.waist = 1
  const a = change(next, { face: 2 })
  assert.equal(a.portrait.waist, 1)
  assert.equal(a.portrait.tint, next.portrait.tint)
  assert.equal(a.portrait.eye, undefined)
  const b = change(next, { hair: 3 })
  assert.equal(b.portrait.eye, first.portrait.eye)
  assert.equal(b.portrait.tint, undefined)
})
test('plain Chinese trial changes cut, colour, action and setting without losing active locks', () => {
  const start = fromPreset(1)
  const { recipe: r } = interpretIdea(start, idea, new Set(['face', 'hair', 'build']), pack)
  assert.equal(r.parts.scene, 0)
  assert.equal(r.parts.legs, 2)
  assert.equal(r.parts.frame, 1)
  assert.equal(r.parts.hair, start.parts.hair)
  assert.equal(r.parts.face, start.parts.face)
  const text = prompt(r, 'zh').positive
  assert.match(text, /白.{0,5}针织/)
  assert.match(text, /蓝.{0,12}牛仔/)
  assert.match(text, /前脚跟|迈步|行走/)
  assert.ok(r.closet)
  const lock = changeCloset(r, lockSlot(currentCloset(r), 'top'))
  const mod = interpretIdea(lock, '咖啡厅，黑吊带，短裤，画面左手抬起', new Set(['scene', 'left']), pack)
  assert.deepEqual(mod.recipe.closet.pieces.top, lock.closet.pieces.top)
  assert.equal(mod.recipe.parts.scene, 0)
  assert.equal(mod.recipe.parts.left, lock.parts.left)
  assert.ok(mod.skipped.length > 0)
  assert.equal(interpretIdea(r, '右手扶膝', new Set(), pack).recipe.parts.right, 11)
  assert.deepEqual(diff(r, readRecipe(r)), [])
})
test('an opt-in paragraph match does not mistake a garment colour for a location or replace unrelated arms', () => {
  const base = fromPreset(2)
  const fields = targetDraft(base, 'natural').fields
  const match = matchParagraphs(
    base,
    fields,
    { ...fields, wardrobe: '海边色系，白色针织衫，浅蓝牛仔裤，背后双手交叠。' },
    new Set(),
    pack,
  )
  assert.equal(match.recipe.parts.scene, base.parts.scene)
  assert.equal(match.recipe.parts.right, base.parts.right)
  assert.match(prompt(match.recipe, 'zh').positive, /牛仔/)
  const exact = matchParagraphs(base, fields, fields, new Set(), pack)
  assert.deepEqual(exact.changed, [])
  const pose = matchParagraphs(base, fields, { ...fields, pose: '在公园里散步。' }, new Set(), pack)
  assert.equal(pose.recipe.parts.scene, base.parts.scene)
  assert.equal(pose.recipe.parts.legs, 2)
})
test('changing only environment or only outfit retains gesture geometry in every proposal', () => {
  const base = interpretIdea(fromPreset(1), idea, new Set(), pack).recipe
  const locks = new Set(['face', 'build', 'hair'])
  let x = 7
  const rng = () => (x = (x * 16807) % 2147483647) / 2147483647
  for (const kind of ['place', 'move', 'wear', 'personal', 'free']) {
    const proposals = fourIdeas(base, kind, locks, pack, new Set(), rng)
    assert.equal(proposals.length, 4)
    for (const r of proposals) {
      assert.deepEqual(readRecipe(r).parts, r.parts)
      for (const key of locks) assert.equal(r.parts[key], base.parts[key])
      if (kind === 'place' || kind === 'move') assert.deepEqual(r.closet, base.closet)
      if (kind === 'wear' || kind === 'place') assert.equal(r.parts.legs, base.parts.legs)
      if (kind === 'wear' || kind === 'move') assert.equal(r.parts.scene, base.parts.scene)
    }
  }
})
test('rich prompts add concrete details, preserve close crops and survive all motion families', () => {
  for (let i = 0; i < 6; i++) {
    const base = fromPreset(i),
      p = { ...base, rich: true }
    for (const lang of ['zh', 'en']) {
      assert.ok(prompt(p, lang).positive.length > prompt(base, lang).positive.length)
      for (let index = 0; index < poses.length; index++) {
        const out = prompt(applyPose(p, index), lang).positive
        assert.doesNotMatch(out, /undefined|NaN|\[object Object\]/)
      }
    }
  }
})
test('prompt templates preserve user notes and manual sections when unrelated controls change', () => {
  const r = { ...fromPreset(1), note: 'test string 81', rich: true }
  for (const id of targetIds) {
    const d = targetDraft(r, id)
    assert.equal(Object.keys(d.fields).length, 5)
    const out = formatDraft(r, id, d)
    assert.match(out.positive, /test string 81/)
    if (['gpt', 'qwen', 'mj', 'zimage', 'flux'].includes(id)) assert.equal(out.negative, '')
    if (id === 'mj') assert.match(out.positive, /--ar [0-9]+:[0-9]+$/)
    const committed = applyDraft(r, id, d, ['person'])
    const decoded = readRecipe(committed)
    if (id !== 'natural' && id !== 'english')
      assert.equal(prompt(decoded, out.lang).positive, out.positive)
  }
  const draft = targetDraft(r, 'natural')
  draft.fields.person = '这是自定义人物段。'
  draft.fields.wardrobe = '手写的衣服。'
  const saved = applyDraft(r, 'natural', draft, ['person'])
  const after = change(saved, { outfit: 4 })
  assert.match(prompt(after, 'zh').positive, /自定义人物段/)
  assert.doesNotMatch(prompt(after, 'zh').positive, /手写的衣服/)
  assert.match(prompt(readRecipe(saved), 'zh').positive, /手写的衣服/)
  assert.match(prompt(JSON.parse(JSON.stringify(saved)), 'zh').positive, /自定义人物段/)
  const archive = exportSaved([snapshot(saved, 'zh', '工作台测试', new Set(['hair']))])
  const [entry] = readSaved(JSON.parse(archive))
  assert.deepEqual(entry.recipe.script, saved.script)
  assert.deepEqual(lockedSections(new Set(['face', 'light', 'left', 'style'])), [
    'person',
    'pose',
    'scene',
    'camera',
  ])
  assert.throws(() => applyDraft(r, 'custom', draft, [], ''))
  assert.throws(() => readScript({ lang: 'zh', source: {}, edits: {}, pins: ['no'] }))
  assert.throws(() => readPortrait({ bogus: 0 }))
  assert.throws(() => readAtmosphere({ weather: -1 }))
})
test('review detects contradictions before copying and reports unknown placeholders', () => {
  const r = fromPreset(0)
  const draft = targetDraft(r, 'natural')
  draft.fields.pose = '全身，脸部特写，行走，双腿交叠，正午的天空。'
  draft.fields.scene = '深夜。'
  const issues = reviewDraft(r, 'custom', draft, '{全文} {错误}')
  assert.ok(issues.some((s) => s.includes('全身')))
  assert.ok(issues.some((s) => s.includes('走动')))
  assert.ok(issues.some((s) => s.includes('深夜')))
  assert.ok(issues.some((s) => s.includes('占位')))
})
test('the local CLIP budget agrees with reference CLIP tokenization and prioritises all five sections', () => {
  for (const [text, expected] of [
    ['one 22-year-old adult Asian woman', 10],
    ['a quick fox jumps over the lazy dog', 8],
    ['半身，白色衬衫', 21],
    ['Café, 35mm, full shot, sharp focus', 11],
    ['Soft blush, direct eye contact', 6],
    ['full body, walking by the sea', 7],
    ['raw photo, gentle light, silly smile', 8],
    ['blue-green sky, 50 mm lens, clear hands, bright smile', 15],
  ])
    assert.equal(clipTokens(text), expected, text)
  const base = interpretIdea(fromPreset(1), idea, new Set()).recipe
  const draft = targetDraft(base, 'sd15', false)
  for (const k of sectionIds) assert.ok(draft.fields[k])
  const compact = formatDraft(base, 'sd15', draft)
  assert.ok(clipTokens(compact.positive) <= 75)
  for (const re of [/knit/, /jeans/, /full body/, /walking/, /seaside/])
    assert.match(compact.positive, re)
})
test('user input and local model JSON have strict bounds, typed keys, no arbitrary paths or actions', () => {
  const ask = { action: 'detail', lang: 'zh', keys: ['person', 'scene'], base: '一张手机照片。' }
  assert.equal(writerInput(ask).base, ask.base)
  assert.throws(() => writerInput({ ...ask, keys: ['person', 'person'] }))
  assert.throws(() => writerInput({ ...ask, keys: ['__proto__'] }))
  assert.throws(() => writerInput({ ...ask, action: 'caption', pixels: 'file:///example.jpg' }))
  assert.throws(() => writerInput({ ...ask, request: 'X'.repeat(1700) }))
  assert.deepEqual(
    parseReply('<think>思考</think>{"person":"浅棕短发","scene":"海边","unused":2}', ask.keys),
    { person: '浅棕短发', scene: '海边' },
  )
  assert.throws(() => parseReply('{"scene":"公园"}', ask.keys))
  assert.throws(() => parseReply('{"scene":3,"person":12}', ask.keys))
})

test('a critique skips exact captions, repeated statements and empty verdicts', async () => {
  const { critique, imageCaution } = await import('../src/writer-check.ts')
  const previous = '穿着米白上衣和蓝色直筒牛仔裤。画面左侧为木栏杆，右手扶着窗沿。'
  assert.equal(critique('米白上衣、蓝色直筒牛仔裤', previous), '')
  assert.equal(critique('建议：无明显问题。', previous), '')
  assert.equal(critique('画面左侧为木栏杆。', previous), '')
  assert.equal(critique('一位女孩站在走廊。', previous), '')
  assert.equal(
    critique('右手位置不符，建议说明手掌放在窗台上。', previous),
    '右手位置不符，建议说明手掌放在窗台上。',
  )
  assert.match(imageCaution('scene', '码头'), /推测/)
})

test('a fully specified look replaces the old cover layer and single-slot editing keeps it', () => {
  const base = fromPreset(0)
  const coat = currentCloset(base).pieces.outer
  assert.ok(coat)
  const fresh = interpretIdea(base, idea, new Set(), pack)
  assert.equal(fresh.recipe.closet.pieces.outer, undefined)
  assert.match(fresh.hits.join(' '), /移除原外搭/)
  for (const instruction of ['只换白衬衫', '保留外搭，白色针织衫，牛仔裤']) {
    assert.deepEqual(interpretIdea(base, instruction, new Set(), pack).recipe.closet.pieces.outer, coat)
  }
  const locked = changeCloset(base, lockSlot(currentCloset(base), 'outer'))
  assert.deepEqual(interpretIdea(locked, idea, new Set(), pack).recipe.closet.pieces.outer, coat)
  assert.equal(interpretIdea(base, '去掉外套', new Set(), pack).recipe.closet.pieces.outer, undefined)
})
test('trial can mix precise cast and photography IDs without overriding locks', () => {
  const input = 'FCF032, FCH030, MU002, FCM011, FCB004, LT008, CA019, ST023'
  const out = interpretIdea(fromPreset(1), input, new Set(), pack).recipe
  assert.equal(out.custom.face.code, 'FCF032')
  assert.equal(out.custom.hair.code, 'FCH030')
  assert.deepEqual(out.styling, {
    makeup: 'MU002',
    mood: 'FCM011',
    build: 'FCB004',
    light: 'LT008',
    camera: 'CA019',
    style: 'ST023',
  })
  const preserved = interpretIdea(
    out,
    'fcf003, mu020, lt010, fcm001',
    new Set(['face', 'light']),
    pack,
  ).recipe
  assert.equal(preserved.custom.face.code, 'FCF032')
  assert.equal(preserved.styling.makeup, 'MU002')
  assert.equal(preserved.styling.light, 'LT008')
  assert.equal(preserved.styling.mood, 'FCM001')
})

test('short model targets retain the manipulated object even with detailed clothing, light and camera', () => {
  for (const [words, pattern] of [
    ['咖啡厅，白衬衫，浅蓝色牛仔裤，双手捧杯，手机半身照，窗光', /mug/],
    ['雨夜撑伞，卡其色风衣，电影感', /umbrella/],
    ['手机自拍，黑色上衣，半身照', /smartphone/],
    ['手捧花，白裙子，花店', /bouquet/],
  ]) {
    const r = interpretIdea(fromPreset(0), words, new Set(), pack).recipe
    const result = targetDraft(r, 'sd15', false)
    assert.match(result.fields.pose, pattern)
    assert.ok(clipTokens(formatDraft(r, 'sd15', result).positive) <= 75)
  }
})
test('workshop recovery stays in this tab and recipe, sanitises text, and handles unavailable storage', async () => {
  const { recoverable } = await import('../src/writer-recovery.ts')
  let data = ''
  const storage = () => ({
    setItem: (_, s) => (data = s),
    getItem: () => data,
    removeItem: () => {
      data = ''
    },
  })
  const store = recoverable('a file that must not be present.jpg', storage)
  const sheet = {
    id: 'natural',
    fields: { wardrobe: '亚麻衬衫' },
    rich: true,
    note: '',
    negative: '',
    pins: ['wardrobe'],
    template: '',
  }
  assert.equal(store.read(), undefined)
  assert.equal(store.save({ ...sheet, img: 'data:image/xyz' }), true)
  assert.deepEqual(store.read(), sheet)
  assert.doesNotMatch(data, /\.jpg|data:image/)
  assert.equal(store.save({ ...sheet, fields: { pose: 'data:image/jpeg;base64,sample' } }), false)
  assert.equal(store.save({ ...sheet, id: 'unknown' }), false)
  assert.equal(recoverable('different look', storage).read(), undefined)
  assert.equal(store.forget(), true)
  assert.equal(store.read(), undefined)
  const blocked = recoverable('use offline', () => {
    throw new Error('browser refused storage')
  })
  assert.equal(blocked.read(), undefined)
  assert.equal(blocked.save(sheet), false)
})
test('blind image comparison reports only unconfirmed cues and never primes the caption with expected contents', async () => {
  const { blindFocus, crossCheck } = await import('../src/writer-check.ts')
  assert.doesNotMatch(blindFocus('只查咖啡杯，场景，衣服颜色和牛仔裤'), /咖啡|杯|牛仔裤/)
  const expected = '坐姿，双手捧着白瓷杯'
  assert.match(crossCheck('pose', expected, '坐在椅子上，双手交叠'), /未确认「杯子」/)
  assert.equal(crossCheck('pose', expected, '坐在窗旁，双手捧着一只杯子。'), '')
  assert.match(crossCheck('pose', expected, '坐姿，双手没有杯子。'), /杯子/)
  assert.equal(crossCheck('pose', 'without a mug', 'hands clasped'), '')
  assert.match(
    crossCheck('wardrobe', '无袖衬衫，浅蓝色牛仔裤', '一件橙色开衫，搭配浅蓝牛仔裤'),
    /未确认「衬衫」/,
  )
  assert.match(crossCheck('scene', '咖啡馆，窗边光', '海边，远山'), /咖啡馆.*窗边/)
})
