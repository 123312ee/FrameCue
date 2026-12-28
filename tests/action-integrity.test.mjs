import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { catalog } from '../src/library.ts'
import { change, fixSome, fromPreset, problems, prompt, readCustom, readRecipe } from '../src/engine.ts'
import { readManifest, selectEntry, selectLook } from '../src/packs.ts'
import { fields } from '../src/catalog.ts'
import { keywords } from '../src/tags.ts'

const source = JSON.parse(readFileSync(new URL('../art/studio.json', import.meta.url)))
const pack = readManifest(source)
const actionLooks = pack.looks.filter((l) => /^[IM]\d+$/.test(l.pose.data.code))
function look(code) {
  const record = actionLooks.find((l) => l.pose.data.code === code)
  assert.ok(record, 'Missing public example ' + code)
  return record
}
const recipe = (code, values = {}) => change(selectLook(fromPreset(0), look(code)), values)
function block(r, lang, name = '动作') {
  return prompt(r, lang).blocks.find((x) => x.name === name).text
}

test('changing camera framing retains a single reflection, not a second subject', () => {
  for (const r of [recipe('I07', { frame: 1 }), recipe('I10', { angle: 1 })]) {
    assert.match(block(r, 'zh', '镜头'), /镜中只留一道倒影.*真人.*手机.*取景外/)
    assert.match(block(r, 'en', '镜头'), /single reflection.*photographer.*phone/i)
    assert.match(prompt(r, 'sd').positive, /mirror-only/)
    assert.doesNotMatch(block(r, 'en', '镜头'), /mid-thigh/)
    assert.deepEqual(problems(r), [])
    assert.match(prompt(change(r, { head: 2 }), 'sd').positive, /single reflection/)
  }
  const edge = recipe('I09', { angle: 0 })
  const outside = recipe('I28', { angle: 1 })
  assert.match(block(edge, 'zh', '镜头'), /镜框.*没有第二道人影/)
  assert.match(block(outside, 'en', '镜头'), /mirror out of frame/i)
})

test('an occluding support cannot be fixed by zooming out to reveal hidden shoes', () => {
  const initial = recipe('I21')
  assert.equal(initial.custom.pose.fixedShot, true)
  assert.deepEqual(problems(initial), [])
  const outfit = change(fromPreset(0), { shoes: 2 })
  assert.equal(selectEntry(outfit, look('I21').pose).parts.frame, 0)
  for (const patch of [{ shoes: 1 }, { hosiery: 1 }, { frame: 1, shoes: 1, hosiery: 9 }]) {
    const r = change(initial, patch)
    const before = structuredClone(r)
    assert.match(problems(r)[0].title, /固定景别/)
    assert.doesNotMatch(prompt(r).positive, /从头到脚|鞋底|运动袜|中筒罗纹袜|低帮系带/)
    assert.doesNotMatch(prompt(r, 'sd').positive, /full body|feet visible|sneakers|crew socks/)
    assert.match(prompt(r).positive, /靠背|沙发背后/)
    assert.deepEqual(fixSome(r, new Set()), initial)
    assert.deepEqual(fixSome(r, new Set(['shoes', 'hosiery', 'frame'])), r)
    assert.deepEqual(r, before)
  }
})

test('an unexpected overhead view gets a warning for a standing full figure', () => {
  const r = recipe('M18', { angle: 3 })
  assert.match(problems(r)[0].title, /俯拍/)
  assert.equal(fixSome(r, new Set()).parts.angle, 1)
  assert.equal(fixSome(r, new Set(['angle'])).parts.angle, 3)
  const intended = structuredClone(r)
  Object.assign(intended.custom.pose, { fixedAngle: true, angle: 3 })
  assert.deepEqual(problems(intended), [])
})

test('mood changes keep eyes on the intended target without restoring the original smile', () => {
  for (const code of ['M10', 'I03', 'I08', 'I09', 'I14', 'I20', 'I21', 'I25', 'I34']) {
    const original = recipe(code)
    const r = change(original, { mood: 4 })
    const c = r.custom.pose
    assert.ok(c.gazeZh && c.gazeEn)
    assert.match(block(original, 'zh'), /笑/)
    assert.match(block(r, 'zh', '人物'), /清冷/)
    assert.doesNotMatch(block(r, 'zh'), /笑/)
    assert.doesNotMatch(block(r, 'en'), /smil/i)
    assert.ok(block(r, 'zh').includes(c.gazeZh))
    assert.ok(block(r, 'en').includes(c.gazeEn))
    const motion = c.bodyZh
      .replace('画面左手在耳高处扶着门边，右手提', '画面左侧的手在耳高处扶着门边，画面右侧的手提')
      .replace('画面右手环住花束', '画面右侧的手环住花束')
    assert.ok(block(r, 'zh').includes(motion))
    assert.ok(block(original, 'zh').includes(motion))
    assert.equal(block(change(r, { mood: original.parts.mood }), 'zh'), block(original, 'zh'))
    const locked = selectLook(change(fromPreset(0), { mood: 4 }), look(code), new Set(['mood']))
    assert.equal(block(locked, 'en'), block(r, 'en'))
    assert.equal(block(readRecipe(JSON.parse(JSON.stringify(r))), 'zh'), block(r, 'zh'))
  }
})

test('close-ups retain visible hands and closed eyes until explicitly redirected', () => {
  for (const code of ['M24', 'M54', 'I06', 'I26']) {
    const r = recipe(code, { frame: 3, shoes: 0, hosiery: 0 })
    const c = r.custom.pose
    assert.ok(block(r, 'zh').includes(c.closeZh))
    assert.match(block(r, 'zh'), /闭/)
    assert.match(block(r, 'sd'), /eyes closed/)
    assert.doesNotMatch(block(r, 'en'), /, The /)
    assert.doesNotMatch(block(r, 'zh'), /双脚|膝盖|落地|脚踝/)
    const turned = change(r, { head: 2 })
    assert.ok(block(turned, 'zh').includes(c.closeZh))
    assert.doesNotMatch(block(turned, 'zh'), /闭/)
    assert.match(block(turned, 'sd'), /looking right/)
    assert.doesNotMatch(block(turned, 'sd'), /eyes closed/)
  }
  assert.match(block(recipe('M54', { frame: 3 }), 'zh'), /盖住耳朵/)
})

test('public action tags stay compact and eye direction is replaceable across all authored poses', () => {
  assert.equal(new Set(actionLooks.map((l) => l.pose.data.code)).size, 96)
  for (const l of actionLooks) {
    const r = selectLook(fromPreset(0), l)
    const c = r.custom.pose
    assert.deepEqual(problems(r), [], c.code)
    assert.ok(c.bodyKeywords, c.code)
    const en = block(r, 'en', '镜头')
    assert.doesNotMatch(en, /grain, [A-Z]/, c.code)
    if (c.shotEn) {
      const usingShot = c.shot === r.parts.frame && (c.angle === undefined || c.angle === r.parts.angle)
      assert.equal(en.includes('. ' + c.shotEn), usingShot, c.code)
    }
    for (const [head, tag] of keywords.head.entries()) {
      const q = change(r, { head })
      const action = block(q, 'sd')
      assert.equal(action, c.bodyKeywords + ', ' + tag, c.code)
      assert.doesNotMatch(action, /[.。]/, c.code)
      assert.ok(block(q, 'zh').includes(fields.head[head].zh), c.code)
      assert.ok(block(q, 'en').includes(fields.head[head].en), c.code)
    }
  }
})

test('legacy cards remain portable without new fields, edits remain literal', () => {
  const r = fromPreset(0)
  r.custom.pose = readCustom({
    code: 'LEGACY',
    name: 'Old',
    zh: '握住杯把。',
    en: 'Holding the handle.',
    bodyZh: '握住杯把。',
    bodyEn: 'Holding the handle.',
    mirror: 'anything',
    poseMood: 123,
    closeZh: [],
    fixedShot: 1,
  })
  assert.equal(r.custom.pose.mirror, undefined)
  assert.equal(r.custom.pose.poseMood, undefined)
  assert.equal(r.custom.pose.fixedShot, undefined)
  assert.equal(r.custom.pose.closeZh, undefined)
  assert.equal(block(r, 'en'), 'Holding the handle.')
  assert.equal(block(change(r, { mood: 3 }), 'zh'), '握住杯把。')
  assert.match(block(change(r, { head: 2 }), 'sd'), /looking right/)
  const manual = recipe('I21', { frame: 1 })
  manual.edit = { lang: 'zh', positive: '保留手写稿。', negative: '保留。' }
  assert.equal(prompt(manual).positive, manual.edit.positive)
  assert.deepEqual(readRecipe(manual), manual)
})

test('closed eyes retain facial structure without iris color, smiles mention eye shape once', () => {
  const book = catalog().recipeBook
  for (const i of [143, 385, 404]) {
    const r = book[i - 1].recipe
    assert.equal(r.custom.pose.view, 'closed')
    assert.doesNotMatch(prompt(r).positive, /瞳色温暖|清亮杏眼|黑亮杏眼/)
    assert.doesNotMatch(prompt(r, 'en').positive, /warm brown eyes|clear almond eyes|bright almond eyes/)
    assert.match(prompt(r).positive, /下巴/)
  }
  for (const i of [225, 364, 460]) {
    assert.equal(prompt(book[i - 1].recipe).positive.split('眼尾微弯').length, 2)
  }
  assert.match(prompt(change(book[384].recipe, { head: 0 })).positive, /瞳色温暖/)
})
