import assert from 'node:assert/strict'
import test from 'node:test'
import {
  change,
  fromPreset,
  prompt,
  diff,
  reviewNotes,
  readRecipe,
  snapshot,
  readSaved,
  exportSaved,
} from '../src/engine.ts'
import { readStyling, useStyle, styleCards, chosenStyle, stylePhrase } from '../src/styling.ts'
import { selectEntry } from '../src/packs.ts'
import { castEntries } from '../src/cast.ts'
import { portrait } from '../src/illustration-portrait.ts'
import { buildThumbnail } from '../src/drawing.ts'
const lookup = (id) => styleCards.find((c) => c.id === id)
const look = (...ids) =>
  ids.reduce((r, id) => useStyle(r, lookup(id)), change(fromPreset(0), { frame: 1 }))
test('the personal and camera gallery has 510 different selections, each with a validated bilingual recipe', () => {
  assert.equal(styleCards.length, 510)
  assert.equal(new Set(styleCards.map((c) => c.id)).size, 510)
  const shapes = new Set(),
    expressions = new Set(),
    paints = new Set()
  for (const c of styleCards) {
    const r = look(c.id)
    assert.deepEqual(diff(r, readRecipe(r)), [])
    assert.equal(chosenStyle(r, c.kind), c)
    const cn = stylePhrase(r, c.kind, 'zh'),
      en = stylePhrase(r, c.kind, 'en')
    assert.ok(cn.length > 3 && en.length > 4, c.id)
    assert.doesNotMatch(en, /NaN|undefined|\p{Script=Han}/u, c.id)
    if (c.kind === 'build') shapes.add(buildThumbnail(c.base, c.portrait))
    if (['mood', 'makeup'].includes(c.kind)) {
      const { defs, front } = portrait(r, 'gallery')
      assert.doesNotMatch(defs + front, /NaN|undefined|Infinity|<script|foreignObject/)
      ;(c.kind === 'mood' ? expressions : paints).add(defs + front)
    }
  }
  assert.equal(expressions.size, 100)
  assert.equal(shapes.size, 30)
  assert.ok(paints.size >= 40, paints.size)
  assert.throws(() => readStyling({ makeup: 'CA001' }))
  assert.throws(() => readStyling({ mood: 'FCM101' }))
  assert.throws(() => readStyling({ unknown: 'MU001' }))
  assert.throws(() => readStyling(JSON.parse('{"__proto__":"LT001"}')))
})
test('a combined face, expression and photo treatment survives file export and remains manually editable', () => {
  const r = look('MU010', 'FCM004', 'FCB006', 'LT001', 'CA001', 'ST001')
  const copy = readSaved(JSON.parse(exportSaved([snapshot(r, 'zh', '复原动作')])))[0].recipe
  assert.deepEqual(diff(r, copy), [])
  for (const lang of ['zh', 'en']) {
    const text = prompt(copy, lang).positive
    for (const k of Object.keys(r.styling)) {
      assert.ok(
        text.toLocaleLowerCase().includes(stylePhrase(r, k, lang).toLocaleLowerCase()),
        k + ' ' + lang,
      )
    }
  }
  const cast = selectEntry(
    copy,
    castEntries.find((c) => c.kind === 'face' && c.portrait.lip !== r.portrait.lip),
  )
  assert.equal(cast.portrait.lip, r.portrait.lip)
  assert.deepEqual(cast.styling, r.styling)
  const changed = change(cast, { mood: 0, build: 1, light: 1, style: 1, angle: 0 })
  assert.deepEqual(changed.styling, { makeup: 'MU010' })
  assert.equal(changed.portrait.height, undefined)
  assert.equal(changed.portrait.makeup, r.portrait.makeup)
})
test('indoor window lighting on an exposed seaside path produces a reversible, non-blocking note', () => {
  const r = look('LT001')
  assert.ok(reviewNotes(r).some((x) => x.includes('开阔的户外')))
  r.environment = { location: '海边酒店的房间，窗外是海滩' }
  assert.ok(!reviewNotes(r).some((x) => x.includes('开阔的户外')))
  assert.equal(r.styling.light, 'LT001')
})
