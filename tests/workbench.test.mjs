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
import { withCast, castEntries } from '../src/cast.ts'
import { catalog } from '../src/library.ts'
import { withPlaces } from '../src/places.ts'
import { selectEntry } from '../src/packs.ts'
import { readPortrait } from '../src/portrait.ts'
import { readAtmosphere } from '../src/setting.ts'
import { sectionIds, readScript } from '../src/brief.ts'
import { currentCloset, lockSlot, changeCloset } from '../src/closet.ts'
import { writerInput, parseReply } from '../tools/writer.mjs'
const pack = withCast(withPlaces(catalog()))
test('every drawn cast card has its own preview and decodes into editable bilingual values', () => {
  const seen = new Set()
  assert.equal(castEntries.filter((c) => c.kind === 'face').length, 96)
  assert.equal(castEntries.filter((c) => c.kind === 'hair').length, 144)
  assert.equal(withCast(pack), pack)
  assert.equal(withPlaces(pack), pack)
  for (const entry of castEntries) {
    const svg = JSON.stringify(entry.visual)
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
