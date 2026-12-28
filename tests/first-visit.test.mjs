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
import { plate, sidebar } from '../src/studio.ts'
import { draftLimit, draftsKey, DraftShelf, originalWording } from '../src/drafts.ts'
import { Saving, addSaved, savingKey } from '../src/saving.ts'
import { parseTicket } from '../src/pending.ts'
const pub = catalog()
const book = pub.recipeBook
const asStored = (entry) => readSaved(JSON.parse(exportSaved([entry])))[0]
const local = () => {
  const data = new Map()
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => data.set(k, v),
    removeItem: (k) => data.delete(k),
  }
}
const edit = { lang: 'zh', positive: '手写的正向提示词', negative: '手写的负面词' }
const base = () => ({ ...fromPreset(0), edit: { ...edit }, basedOn: 7 })
const denied = () => {
  throw Error('Storage unavailable')
}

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
test('there is no substitute photo after a changed pose or outfit, even on explicit sample clicks', () => {
  for (const e of pub.examples) {
    assert.equal(plate(e.recipe, 'sample', 0, false, pub).diagram, false)
    const r = change(e.recipe, { mood: (e.recipe.parts.mood + 1) % 4 })
    assert.equal(plate(r, 'sample', 5, false, pub).diagram, true)
    assert.equal(plate(r, 'auto', 2, false, pub).diagram, true)
    assert.equal(plate(r, 'board', 1, false, pub).label, '选款搭配板')
  }
  const present = plate({ ...fromPreset(0), note: '新描述' }, 'sample', 1, false, pub)
  assert.equal(present.general, true)
  assert.match(present.label, /文字修改/)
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
test('unfinished edits survive refresh, dismissal, blank fields and unrelated language changes', () => {
  const area = local(),
    shelf = new DraftShelf(() => area)
  const recipe = base(),
    start = snapshot(recipe, 'zh', '基础', ['hair'])
  const original = originalWording(recipe, 'zh')
  const text = { title: '', positive: '\n正文\n', negative: '仅负面' }
  shelf.update(start, original)
  assert.equal(area.getItem(draftsKey), null)
  shelf.update(start, text)
  const recovered = new DraftShelf(() => area)
  assert.deepEqual(recovered.find(recipe, 'zh'), { base: asStored(start), ...text })
  assert.equal(recovered.find(recipe, 'en'), undefined)
  assert.equal(recovered.find({ ...recipe, note: 'changed' }, 'zh'), undefined)
  recovered.update(start, { ...text, positive: '' })
  assert.equal(new DraftShelf(() => area).find(recipe, 'zh').positive, '')
  recovered.update(start, original)
  assert.equal(area.getItem(draftsKey), null)
})
test('draft recovery fails safely, excludes hidden credentials, and retains the most recent edits', () => {
  const area = local()
  const words = { title: '文字', positive: '临时内容', negative: '' }
  const item = snapshot(base(), 'zh')
  const shelf = new DraftShelf(() => area)
  const secret = 'api' + '_key=test-placeholder'
  shelf.update(item, { ...words, positive: secret })
  shelf.update(snapshot({ ...base(), note: secret }, 'zh'), words)
  assert.equal(area.getItem(draftsKey), null)
  shelf.update(item, words)
  assert.ok(!area.getItem(draftsKey).includes(secret))
  area.setItem(
    draftsKey,
    JSON.stringify([
      null,
      {},
      ...JSON.parse(area.getItem(draftsKey)),
      { base: { title: 'x', recipe: {} }, ...words },
    ]),
  )
  assert.equal(new DraftShelf(() => area).entries.length, 1)
  const offline = new DraftShelf(denied)
  offline.update(item, words)
  assert.equal(offline.volatile, true)
  assert.equal(offline.find(item.recipe, 'zh').positive, words.positive)
  for (let i = 1; i <= draftLimit + 3; i++)
    shelf.update(snapshot({ ...base(), note: 'v' + i }, 'en'), { ...words, title: 'No ' + i })
  const entries = new DraftShelf(() => area).entries
  assert.equal(entries.length, draftLimit)
  assert.equal(entries.at(-1).title, 'No 4')
})
test('quick reload recovers a submitted save exactly once and preserves another tab’s edits', () => {
  const area = local(),
    saving = new Saving(() => area)
  const entry = saving.begin(snapshot(base(), 'en', '同名', ['face']))
  const later = saving.begin(snapshot(base(), 'zh', '同名', []))
  saving.done([later])
  const reload = new Saving(() => area)
  assert.deepEqual(reload.interrupted, [entry])
  const full = reload.interrupted.reduce(addSaved, [later])
  assert.deepEqual(full, [entry, later])
  assert.strictEqual(addSaved(full, entry), full)
  assert.equal(addSaved(full, { ...entry, locks: [] }).length, 3)
  reload.done(reload.interrupted)
  assert.equal(area.getItem(savingKey), null)
  assert.throws(() => saving.begin({ ...entry, title: 'access_token=placeholder' }))
  const blocked = new Saving(denied)
  assert.deepEqual(blocked.begin(entry), entry)
  blocked.done(blocked.interrupted)
  assert.deepEqual(blocked.interrupted, [])
})
test('pending preview remembers its initial language and locks without retaining sensitive text', () => {
  const ticket = {
    id: '4f5f2991-5672-49ce-bfbd-d238724ffacf',
    since: Date.now(),
    recipe: fromPreset(0),
    language: 'en',
    locks: ['face', 'ratio'],
    options: { seed: 14, pass: 'quick', pose: true, adapt: false },
    key: '{}',
    skipped: [],
  }
  assert.deepEqual(parseTicket(JSON.stringify(ticket)), ticket)
  assert.equal(parseTicket(JSON.stringify({ ...ticket, locks: ['bad'] })), undefined)
  ticket.recipe.note = 'api_key=placeholder'
  assert.equal(parseTicket(JSON.stringify(ticket)), undefined)
})

test('framing explains a hidden full-body limit and gives direct ways to resolve it', () => {
  const source = book.find((entry) => entry.recipe.custom.pose?.code === 'I21').recipe
  const view = (recipe) => sidebar({ recipe, section: 4, locks: new Set(), camera: 0 })
  const wider = change(source, { frame: 1 })
  const html = view(wider)
  assert.match(html, /构图和提示词都按半身取景/)
  assert.match(html, /data-do="set\/frame\/0"[^>]*>.*改用半身/)
  assert.match(html, /data-do="goto\/2"[^>]*>.*换动作/)
  for (const recipe of [change(wider, { frame: 0 }), change(wider, { frame: 3 }), book[6].recipe])
    assert.doesNotMatch(view(recipe), /class="frame-hint"/)
  wider.custom.pose.name = '<img src=error>'
  assert.ok(view(wider).includes('「&lt;img src=error&gt;」'))
  assert.doesNotMatch(view(wider), /<img src=error>/)
})
