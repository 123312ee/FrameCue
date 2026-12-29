import test from 'node:test'
import assert from 'node:assert/strict'
import { photoRecipes } from '../src/photo-album.ts'
import { fields } from '../src/catalog.ts'
import data from '../art/lighting.json' with { type: 'json' }
const plates = data.map(([kind, group, rows]) => ({ kind, group, rows: rows.join('\n') }))

const ids = { light: 'LT', camera: 'CA', style: 'ST' }
const fieldByKind = { light: 'light', camera: 'angle', style: 'style' }
test('Photography album has 100 stable, independent bilingual cards in each of three categories', () => {
  assert.equal(photoRecipes.length, 300)
  for (const [kind, prefix] of Object.entries(ids)) {
    const entries = photoRecipes.filter((e) => e.kind === kind)
    assert.equal(entries.length, 100)
    assert.equal(new Set(entries.map((e) => e.group)).size, 10)
    for (const [i, card] of entries.entries()) {
      assert.equal(card.id, prefix + String(i + 1).padStart(3, '0'))
      assert.equal(entries.filter((e) => e.group === card.group).length, 10)
      assert.ok(Number.isInteger(card.base) && fields[fieldByKind[kind]][card.base], card.id)
      assert.ok(card.swatch.length >= 3 && card.swatch.length <= 5)
      assert.equal(new Set(card.swatch).size, card.swatch.length)
      for (const tone of card.swatch) assert.match(tone, /^#[0-9A-F]{6}$/)
      assert.match(card.zh, /[\u3400-\u9fff]{2,}/)
      assert.ok(card.zh.length >= 25 && card.en.length >= 75, card.id)
      assert.match(card.en, /[a-z]{3,}/)
      assert.match(card.keywords, /^[\w.,/+ -]+$/)
      assert.doesNotMatch(card.en, /[\u3400-\u9fff]/)
      for (const value of [card.name, card.zh, card.en, card.keywords]) {
        assert.equal(value, value.trim())
        assert.doesNotMatch(value, /https?:|<|>|[。.,，]$/)
      }
    }
  }
  for (const key of ['id', 'name', 'zh', 'en', 'keywords']) {
    assert.equal(new Set(photoRecipes.map((p) => p[key])).size, photoRecipes.length, key + ' repeats')
  }
  assert.ok(new Set(photoRecipes.map((p) => p.swatch.join())).size >= 50)
})
test('Placement parameters, light softness and framing stay in range', () => {
  for (const { kind, rows } of plates) {
    for (const row of rows.trim().split('\n')) {
      const cols = row.split('|')
      assert.equal(cols.length, 8)
      const [motif, x, y, z] = cols[4].split(' ')
      assert.match(motif, /^[a-z]+$/)
      assert.ok(+x >= 0 && +x <= 100)
      if (kind === 'light') {
        assert.ok(+y >= 0 && +y <= 100)
        assert.ok(+z >= 0 && +z <= 100)
      } else if (kind === 'camera') {
        assert.ok(+y >= 50 && +y <= 300)
        assert.ok(Math.abs(+z) <= 15)
      } else {
        assert.ok(+y >= 90 && +y <= 240)
        assert.ok(+z >= 0 && +z <= 100)
      }
    }
  }
})
