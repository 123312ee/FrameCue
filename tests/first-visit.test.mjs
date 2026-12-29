import test from 'node:test'
import assert from 'node:assert/strict'
import { poses, ratios } from '../src/catalog.ts'
import {
  change,
  applyPose,
  useProp,
  exportSaved,
  fromPreset,
  prompt,
  readSaved,
  snapshot,
  savedLanguage,
  titleFor,
} from '../src/engine.ts'
import { lookNumber, findBook, catalog, findRecipes, bookExample, bookNumber } from '../src/library.ts'
import { imageRoutes, pixels } from '../src/plan-options.ts'
const pub = catalog()
const book = pub.recipeBook
const asStored = (entry) => readSaved(JSON.parse(exportSaved([entry])))[0]
const edit = { lang: 'zh', positive: '手写的正向提示词', negative: '手写的负面词' }
const base = () => ({ ...fromPreset(0), edit: { ...edit }, basedOn: 7 })
test('numbered queries are exact for every book entry, including full-width mobile input', () => {
  for (const [index, entry] of book.entries()) {
    const number = index + 1
    assert.equal(bookNumber(entry, index), number)
    for (const term of [
      String(number),
      '#' + String(number).padStart(3, '0'),
      '第 ' + number + ' 组',
      '编号' + number,
      'No. ' + number,
    ]) {
      const [match, ...other] = findBook(book, term)
      assert.equal(match.i, index, term)
      assert.equal(match.entry, entry, term)
      assert.equal(other.length, 0, term)
    }
  }
  assert.equal(lookNumber('　＃００７　'), 7)
  assert.equal(lookNumber('第９套'), 9)
  for (const term of ['T03', '4:5', '1 2', '3e2', '3.0', '-1', '4k', '35 mm', '7 吊带'])
    assert.equal(lookNumber(term), undefined)
  assert.equal(findBook(book, '#000').length, 0)
  assert.equal(findBook(book, '#999').length, 0)
  assert.equal(findBook(book, 'V12 I01').length, 1)
  const shuffled = [book[5], book[2], book[4]]
  assert.equal(findBook(shuffled, '#003')[0].i, 1)
})
test('temporary books cannot claim a built-in example for their own index', () => {
  const e = pub.examples[0],
    i = e.recipe.basedOn - 1
  assert.equal(bookExample(pub, book[i], i), e)
  const privatePack = {
    ...pub,
    recipeBook: [book[i]],
    examples: [],
    addon: undefined,
    entries: [],
    looks: [],
  }
  const merged = catalog(privatePack)
  assert.equal(bookExample(merged, book[i], 0), undefined)
  assert.equal(merged.examples[0].recipe.basedOn, undefined)
  assert.equal(pub.examples[0].recipe.basedOn, i + 1)
})
test('saving the visible language cannot revive a hidden edit, and source survives a rename', () => {
  const source = base()
  const entry = snapshot(source, 'en', '新名称', new Set(['hair', 'ratio']))
  assert.equal(entry.recipe.edit, undefined)
  assert.equal(source.edit.positive, edit.positive)
  const restored = asStored(entry)
  assert.equal(savedLanguage(restored), 'en')
  assert.deepEqual(restored.locks, ['hair', 'ratio'])
  assert.match(titleFor(restored.recipe), /^#007/)
  for (const term of ['7', '#7', '007', '#007', '第7组', '英文'])
    assert.equal(findRecipes([restored], term).length, 1, term)
  assert.doesNotMatch(prompt(restored.recipe, restored.language).positive, /手写/)
  assert.deepEqual(asStored(snapshot(source, 'zh')).recipe.edit, edit)
  const old = asStored({ title: '旧稿', recipe: source })
  assert.equal(savedLanguage(old, 'en'), 'zh')
  assert.ok(!('language' in old) && !('locks' in old))
  assert.equal(savedLanguage({ title: '旧版', recipe: fromPreset(1) }, 'sd'), 'sd')
})
test('reject inconsistent languages, prototype keys, and extra plan settings on import', () => {
  const good = snapshot(base(), 'zh', '手写', [])
  for (const row of [
    { locks: ['constructor'] },
    { locks: ['unknown'] },
    { locks: 'hair' },
    { language: 'en' },
    { language: ['zh'] },
    { language: 'unknown' },
  ])
    assert.throws(() => asStored({ ...good, ...row }))
  assert.deepEqual(asStored({ ...good, locks: ['face', 'face', 'ratio'] }).locks, ['face', 'ratio'])
  const plan = { client: 'codex', model: imageRoutes[0].id, size: pixels(0, false), include: true }
  for (const row of [
    { client: 'web' },
    { model: 'other' },
    { size: '8*1' },
    { include: 'yes' },
    { secret: 'extra' },
  ])
    assert.throws(() => asStored({ ...good, plan: { ...plan, ...row } }))
  assert.throws(() =>
    asStored({ ...good, plan, shot: { pass: 'quick', seed: 8, pose: false, adapt: true } }),
  )
  assert.throws(() =>
    asStored({ ...good, plan, recipe: { ...good.recipe, note: 'authorization: Bearer example-text' } }),
  )
})
test('all 360 handoff combinations round trip without changing the selected text', () => {
  let count = 0
  for (const lang of ['zh', 'en', 'sd'])
    for (const [ratio] of ratios.entries())
      for (const high of [true, false])
        for (const { id: model } of imageRoutes)
          for (const client of ['qwen', 'codex'])
            for (const include of [false, true]) {
              const recipe = { ...base(), ratio, edit: { ...edit, lang } }
              const plan = { model, client, size: pixels(ratio, high), include }
              const result = asStored({ ...snapshot(recipe, lang, '测试', ['ratio']), plan })
              assert.deepEqual(result.plan, plan)
              assert.deepEqual(result.recipe.edit, recipe.edit)
              assert.equal(savedLanguage(result), lang)
              assert.deepEqual(result.locks, ['ratio'])
              count++
            }
  assert.equal(count, 360)
})
test('a frame adjustment clears text bound to the previous crop, unless the crop was locked', () => {
  const p = poses.findIndex((t) => t.name.includes('网球'))
  assert.ok(p >= 0)
  for (const action of [(r, l) => applyPose(r, p, l), (r, l) => useProp(r, 14, l)]) {
    const r = action(fromPreset(0), new Set())
    r.parts.frame = 3
    r.edit = { ...edit }
    const next = action(r, new Set())
    assert.notEqual(next.parts.frame, 3)
    assert.equal(next.edit, undefined)
    assert.deepEqual(action(r, new Set(['frame'])).edit, edit)
    assert.equal(r.parts.frame, 3)
    assert.deepEqual(r.edit, edit)
  }
})
