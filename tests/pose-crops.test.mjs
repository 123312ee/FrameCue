import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog } from '../src/library.ts'
import { selectEntry } from '../src/packs.ts'
import { change, fromPreset, prompt, readCustom, readRecipe } from '../src/engine.ts'
import { fields } from '../src/catalog.ts'
import { framedJoints } from '../src/drawing.ts'
import { keywords } from '../src/tags.ts'
import { cropRank } from '../src/wardrobe.ts'
import crops from '../art/motion-crops.json' with { type: 'json' }

const entries = catalog().entries.filter((e) => e.kind === 'pose')
const chosen = (code) =>
  selectEntry(
    fromPreset(0),
    entries.find((e) => e.data.code === code),
  )
const action = (r, lang = 'zh') => prompt(r, lang).blocks.find((b) => b.name === '动作').text
const languages = ['zh', 'en', 'sd']
const middle = [0, 4, 2]

test('the 216 built-in poses describe only visible body parts after reframing', () => {
  assert.equal(entries.length, 216)
  for (const {
    data: { code },
  } of entries) {
    const base = chosen(code)
    const before = structuredClone(base)
    for (const frame of middle) {
      for (const patch of [{}, { head: 6 }, { mood: 4 }]) {
        const r = change(base, { frame, ...patch })
        for (const lang of languages) {
          const text = action(r, lang)
          const label = [code, frame, lang, text].join(' / ')
          assert.ok(text, label)
          assert.doesNotMatch(
            text,
            /脚|踝|鞋|小腿|\b(?:foot|feet|heels?|shoes?|toes?|ankles?|calves|full-length|full body)\b/i,
            label,
          )
          if (frame !== 2) assert.doesNotMatch(text, /膝|\bknees?\b/i, label)
          if (frame === 0) assert.doesNotMatch(text, /腿|\b(?:legs?|thighs?|lap)\b/i, label)
          if (lang === 'sd') assert.doesNotMatch(text, /[.。]|\p{Script=Han}/u, label)
        }
      }
    }
    assert.deepEqual(base, before)
  }
})

test('every authored crop is used, and head edits replace only the direction', () => {
  for (const [code, row] of Object.entries(crops)) {
    const base = chosen(code)
    for (const frame of middle) {
      if (cropRank[frame] > cropRank[row.lastFrame ?? 2]) continue
      const r = change(base, { frame })
      const redirected = change(r, { head: 6 })
      for (const [lang, suffix] of [
        ['zh', 'Zh'],
        ['en', 'En'],
        ['sd', 'Keywords'],
      ]) {
        const body =
          (frame === 2 && row['knee' + suffix]) ||
          (frame !== 0 && row['thigh' + suffix]) ||
          row['waist' + suffix]
        const original = action(r, lang)
        const edited = action(redirected, lang)
        const id = [code, frame, lang].join('/')
        assert.ok(original.startsWith(body), id)
        assert.ok(edited.startsWith(body), id)
        const visible = (r) =>
          framedJoints(r)
            .slice(14, 16)
            .some((p) => p.v)
        if (!visible(redirected)) {
          assert.ok(
            edited.includes(lang === 'zh' ? '头转向画面左侧' : 'head turned toward frame left'),
            id,
          )
          assert.doesNotMatch(edited, /目光跟随|gaze turned|looking left/i, id)
        } else if (lang === 'sd') {
          assert.equal(edited, body + ', ' + keywords.head[6], id)
        } else assert.ok(edited.includes(fields.head[6][lang]), id)
        if (lang === 'sd' && visible(r)) assert.ok(original.endsWith(row.gazeKeywords), id)
      }
    }
  }
})

test('waist, thigh, knee and full-length actions keep different amounts of useful detail', () => {
  const pose = chosen('I34')
  const inFrame = (frame) => change(pose, { frame })
  for (const frame of [...middle, 1]) {
    assert.match(action(inFrame(frame)), /阅读椅.*白瓷杯把.*扶手/)
    assert.match(action(inFrame(frame), 'en'), /reading chair.*mug.*armrest/i)
  }
  assert.match(action(inFrame(4)), /双腿偏向/)
  assert.match(action(inFrame(2)), /双膝/)
  assert.match(action(inFrame(1)), /脚踝轻叠/)
  assert.equal(action(inFrame(1), 'en'), pose.custom.pose.en)
  assert.equal(action(inFrame(1), 'sd'), pose.custom.pose.keywords)
  assert.match(action(change(chosen('M01'), { frame: 1 }), 'sd'), /crossed ankles/)
  for (const code of ['BM14', 'BM15', 'BM17', 'BM20', 'BM23']) {
    const base = chosen(code)
    for (const frame of [0, 4]) {
      const r = change(base, { frame })
      assert.match(action(r), /前臂.*放低/)
      assert.match(action(r, 'sd'), /forearm lowered/)
    }
    for (const frame of [1, 2]) {
      const r = change(base, { frame })
      assert.match(action(r), /膝/)
      if (code === 'BM14') {
        assert.match(
          action(r, 'sd'),
          /frame left palm on upper knee, frame right palm on bench beside hip/,
        )
        assert.match(action(r), /上方的膝盖.*长椅座面/)
      } else assert.match(action(r, 'sd'), /hand on knee/)
    }
  }
})

test('cropped gestures retain the intended props, gaze, mirrors and expression edits', () => {
  for (const [code, detail] of [
    ['M44', /小包.*门板/],
    ['I18', /床头.*软枕/],
    ['I31', /书脊.*拉绳/],
    ['I21', /沙发.*靠背.*摆/],
  ]) {
    assert.match(action(change(chosen(code), { frame: 0 })), detail)
  }
  for (const code of ['M24', 'M54', 'I06', 'I26']) {
    const r = change(chosen(code), { frame: 0 })
    assert.match(action(r), /闭/)
    assert.match(action(r, 'sd'), /eyes closed/)
    assert.doesNotMatch(action(change(r, { head: 2 }), 'sd'), /eyes closed/)
  }
  for (const frame of middle) {
    const r = change(chosen('I10'), { frame })
    assert.match(prompt(r, 'sd').positive, /mirror-only portrait, single reflection/)
    assert.match(action(r), /肩头/)
    const smile = change(chosen('I14'), { frame })
    assert.match(action(smile), /笑/)
    const calm = change(smile, { mood: 4 })
    assert.doesNotMatch(action(calm), /笑/)
    assert.ok(action(calm).includes(calm.custom.pose.gazeZh))
    assert.doesNotMatch(action(calm, 'en'), /smil/i)
  }
})

test('a local card may reuse a public code, override a crop or retain legacy wording', () => {
  const base = change(chosen('M01'), { frame: 0 })
  const original = base.custom.pose
  const other = {
    code: 'M01',
    name: original.name,
    zh: '手拿白纸。目光向下。',
    bodyZh: '手拿白纸。',
    en: 'Holding paper. Looking down.',
    bodyEn: 'Holding paper.',
    keywords: 'paper, looking down',
    gazeZh: '低头看白纸',
    gazeEn: 'Looking down at the paper',
    bodyKeywords: 'holding paper',
  }
  const legacy = { ...base, custom: { pose: readCustom(other) } }
  assert.equal(action(legacy), other.zh)
  assert.equal(action(legacy, 'en'), other.en)
  assert.equal(action(legacy, 'sd'), other.keywords)
  const changed = { ...base, custom: { pose: { ...original, en: 'Locally edited English.' } } }
  assert.equal(action(changed, 'en'), 'Locally edited English.')
  const own = readCustom({
    ...other,
    waistZh: '左手扶住白纸',
    waistEn: 'Left hand steadying paper',
    waistKeywords: 'paper held at left',
    thighZh: '左手握纸，纸面朝向大腿',
    thighEn: 'Paper angled toward thigh',
    thighKeywords: 'paper beside thigh',
    gazeKeywords: 'looking down',
    kneeZh: [],
    kneeEn: 123,
    kneeKeywords: {},
  })
  assert.equal(own.kneeZh, undefined)
  assert.equal(own.kneeEn, undefined)
  assert.equal(own.kneeKeywords, undefined)
  const r = readRecipe(JSON.parse(JSON.stringify({ ...base, custom: { pose: own } })))
  assert.equal(action(r), '左手扶住白纸。低头看白纸。')
  assert.equal(action(r, 'sd'), 'paper held at left, looking down')
  assert.equal(
    action(change(r, { frame: 2 }), 'en'),
    'Paper angled toward thigh. Looking down at the paper.',
  )
  assert.equal(action(change(r, { frame: 1 })), other.zh)
  assert.equal(action(change(r, { head: 2 }), 'sd'), 'paper held at left, looking right')
  const back = { ...r, custom: { pose: { ...own, view: 'back' } } }
  assert.equal(action(back, 'sd'), 'paper held at left')
  const manual = { ...r, edit: { lang: 'zh', positive: '照录手改稿，鞋尖。', negative: '' } }
  assert.equal(prompt(manual, 'zh').positive, manual.edit.positive)
})

test('partial local cards avoid inventing a gaze behind an obstruction', () => {
  const base = fromPreset(0)
  const common = {
    code: 'LOCAL',
    name: '阅读',
    zh: '手拿书。',
    en: 'Holding a book.',
    bodyZh: '手拿书。',
    bodyEn: 'Holding a book.',
    waistZh: '手举展开的书',
    waistEn: 'Holding up an open book',
    waistKeywords: 'raised open book',
  }
  const occluded = { ...base, custom: { pose: readCustom({ ...common, view: 'occluded' }) } }
  assert.equal(action(occluded), '手举展开的书。')
  assert.equal(action(occluded, 'sd'), 'raised open book')
  const closed = {
    ...base,
    custom: { pose: readCustom({ ...common, view: 'closed', gazeKeywords: 'tilted head' }) },
  }
  assert.equal(action(closed, 'sd'), 'raised open book, tilted head, eyes closed')
  assert.equal(action(change(closed, { head: 2 }), 'sd'), 'raised open book, looking right')
})
