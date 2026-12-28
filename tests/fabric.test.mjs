import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { fromPreset, prompt, readCustom, readRecipe } from '../src/engine.ts'
import { fabricRule, swatch } from '../src/wardrobe.ts'

const languages = ['zh', 'en', 'sd']
const cards = JSON.parse(
  readFileSync(new URL('../art/studio.json', import.meta.url), 'utf8'),
).entries.filter((c) => c.kind === 'outfit' && /^[WVLT]\d\d$/.test(c.code))
function outfit(card, parts = {}, view = 'front') {
  const r = fromPreset(card?.base ?? 3)
  if (card) r.custom.outfit = readCustom(card)
  if (view !== 'front') r.custom.pose = { code: 'rear', name: '转身', zh: '转身', en: 'turned', view }
  Object.assign(r.parts, { frame: 1 }, parts)
  return r
}
const wording = (r, lang) => prompt(r, lang).blocks[1].text

test('fabric defaults never introduce minimal coverage without an explicit choice', () => {
  const p = fromPreset(0).parts
  assert.equal(fabricRule(p).active, false)
  assert.deepEqual(fabricRule({ ...p, fabric: 5 }), { active: true, fabric: 5, cover: 1, panel: 0 })
  assert.deepEqual(fabricRule({ ...p, cover: 2 }), { active: true, fabric: 2, cover: 2, panel: 2 })
  assert.deepEqual(fabricRule({ ...p, panel: 4 }), { active: true, fabric: 2, cover: 2, panel: 4 })
  assert.deepEqual(fabricRule({ ...p, cover: 3 }), { active: true, fabric: 5, cover: 3, panel: 0 })
})

test('legacy cards use the English garment phrase and do not mutate source text', () => {
  const source = { ...cards.find((x) => x.code === 'V01') }
  delete source.cutEn
  delete source.cutZh
  const before = structuredClone(source)
  for (const cover of [1, 2, 3]) {
    const r = outfit(source, { cover, fabric: 4, panel: 2 })
    for (const lang of ['en', 'sd']) {
      const text = wording(r, lang)
      assert.match(text, /pear green dress with slim straps/i)
      assert.doesNotMatch(text, /\p{Script=Han}|satin|full-length lining/u)
    }
    assert.match(wording(r, 'zh'), /青梨色吊带裙/)
  }
  assert.deepEqual(source, before)
  assert.match(wording(outfit(source), 'zh'), /缎面/)
})

test('all public cuts keep color and details through five fabrics and three coverage settings', () => {
  assert.equal(cards.length, 144)
  for (const c of cards) {
    const r = outfit(c, { panel: 1 })
    assert.ok(c.cutZh && c.cutEn && c.upperCutZh && c.upperCutEn, c.code)
    for (const cover of [1, 2, 3]) {
      for (const lang of languages) {
        const found = new Set()
        for (const fabric of [1, 2, 3, 4, 5]) {
          Object.assign(r.parts, { fabric, cover })
          const text = wording(r, lang)
          const expected = lang === 'zh' ? c.cutZh : c.cutEn
          assert.ok(text.toLowerCase().startsWith(expected.toLowerCase()), c.code)
          if (lang !== 'zh') assert.doesNotMatch(text, /\p{Script=Han}/u)
          assert.doesNotMatch(text, /undefined|NaN|，，|,,|fully lined, sheer shoulders/i)
          if (cover === 1) assert.match(text, /完整不透色内衬|opaque lining/)
          if (cover === 2) assert.match(text, /其余衣身不透|opaque main garment/)
          if (cover === 3) {
            assert.match(text, /逆光|backlight/)
            assert.match(text, /裆部与臀部|pelvis and seat/)
            assert.doesNotMatch(
              text,
              /完整内衬|内衬与裙身等长|fully lined|full[- ]length lining|full lining/,
            )
          }
          found.add(text)
        }
        assert.equal(found.size, 5)
      }
    }
  }
})

test('close crops use neutral upper cuts and omit lower panels and footwear in all three modes', () => {
  for (const c of cards) {
    const r = outfit(c, { frame: 3, shoes: 8, hosiery: 7, cover: 3, fabric: 5, panel: 2 })
    for (const lang of languages) {
      const text = wording(r, lang)
      assert.ok(
        text.toLowerCase().startsWith((lang === 'zh' ? c.upperCutZh : c.upperCutEn).toLowerCase()),
        c.code,
      )
      assert.doesNotMatch(
        text,
        /臀部|裆部|裤脚|鞋|丝袜|腰侧|侧腰|下摆|\b(pelvis|seat|hips|waist|boots|socks|tights|shoes|hem)\b/i,
      )
      assert.equal(wording(readRecipe(r), lang), text)
    }
  }
})

test('base outfits, old rear cards and rear close-ups avoid front and lower body instructions', () => {
  for (let base = 0; base < 6; base++) {
    for (const view of ['front', 'back']) {
      const r = outfit(null, { outfit: base, frame: 3, cover: 3, fabric: 5, panel: 4 }, view)
      for (const lang of languages) {
        const text = wording(r, lang)
        assert.doesNotMatch(
          text,
          /针织|亚麻|牛仔|cotton|denim|linen|鞋|裤|裆部|下摆|hips|seat|feet|shoes|hem|waist|pelvis/i,
        )
        if (view === 'back') assert.doesNotMatch(text, /盘扣|胸前|内搭|lapels|tank|front/i)
      }
    }
  }
  const example = {
    code: 'old',
    name: '蓝色套装',
    zh: '蓝色吊带裙',
    en: 'a blue dress with fine straps',
    backZh: '交叉肩带，裙摆落地',
    backEn: 'crossed straps, floor-length skirt',
  }
  assert.match(wording(outfit(example, {}, 'back'), 'en'), /crossed straps/i)
  assert.doesNotMatch(wording(outfit(example, { frame: 3 }, 'back'), 'en'), /floor|skirt|waist/i)
})

test('shoe overrides appear once in full-length views, long boots hide short socks', () => {
  const r = outfit(null, { outfit: 3, hosiery: 9, shoes: 8 })
  assert.match(wording(r, 'sd'), /brown knee-high boots/)
  assert.doesNotMatch(wording(r, 'sd'), /socks|court shoes/)
  r.parts.shoes = 0
  assert.match(wording(r, 'sd'), /gray crew socks, white court shoes/)
  for (const frame of [0, 2, 3, 4]) {
    r.parts.frame = frame
    assert.doesNotMatch(wording(r, 'sd'), /shoes|socks/)
  }
  Object.assign(r.parts, { frame: 2, hosiery: 5 })
  assert.match(wording(r, 'sd'), /black dotted tights/)
})

test('cloth preview is self-contained and distinguishes weaves and panel cuts', () => {
  const p = fromPreset(0).parts
  const art = swatch({ ...p, fabric: 5 }, 'red" onload="bad', '"><script>')
  assert.doesNotMatch(art, /onload|<script|href=|NaN|undefined/i)
  assert.match(art, /viewBox="0 0 104 118"/)
  const set = (key) =>
    new Set(
      [1, 2, 3, 4, 5].map((n) => swatch({ ...p, fabric: 2, cover: 2, [key]: n }, '#522744', 'test')),
    )
  assert.equal(set('fabric').size, 5)
  assert.equal(set('panel').size, 5)
})
