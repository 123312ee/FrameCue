import assert from 'node:assert/strict'
import test from 'node:test'
import { catalog } from '../src/library.ts'
import { change, fromPreset, prompt, readCustom, readRecipe } from '../src/engine.ts'
import { selectEntry } from '../src/packs.ts'

const pack = catalog()
const card = (code) => pack.entries.find((entry) => entry.data.code === code)
const languages = ['zh', 'en', 'sd']
const garment = readCustom({
  code: 'CUT',
  name: '蓝色交叉带礼服',
  zh: '蓝色缎面礼服，前襟有银扣，裙摆及踝',
  en: 'a blue satin gown with a silver front clasp and ankle-length skirt',
  keywords: 'blue satin gown, silver front clasp, ankle-length skirt',
  cutZh: '蓝色礼服，前襟有银扣，裙摆及踝',
  cutEn: 'a blue gown with a silver front clasp and ankle-length skirt',
  upperZh: '缎面前襟有银扣，交叉肩带在后肩相接',
  upperEn: 'a silver front clasp in satin, straps crossing at the back',
  upperCutZh: '前襟有银扣，交叉肩带在后肩相接',
  upperCutEn: 'a silver front clasp, straps crossing at the back',
  backZh: '蓝色露背礼服，后腰打结',
  backEn: 'a blue open-back gown, knot at the waist',
})
const wording = (r, lang) => prompt(r, lang).blocks.find((b) => b.name === '服饰').text
function outfit(code, parts = {}) {
  const r = change(selectEntry(fromPreset(0), card(code)), { frame: 1, ...parts })
  r.custom.outfit = { ...garment }
  return r
}

test('a side glance keeps the main cut, a pivot uses the back even after a gaze edit', () => {
  const pivots = new Set(['M16', 'M19', 'M23', 'M43', 'M47', 'I08', 'I16'])
  const poses = pack.entries.filter(
    (e) => e.kind === 'pose' && /^[MI]\d\d$/.test(e.data.code) && e.data.view === 'turned',
  )
  assert.ok(poses.length > pivots.size)
  for (const code of pivots)
    assert.ok(
      poses.some((e) => e.data.code === code),
      code,
    )
  for (const { data } of poses) {
    const rear = pivots.has(data.code)
    const r = outfit(data.code)
    for (const lang of languages) {
      const text = wording(r, lang)
      const frontCut = /前襟|front clasp/i
      const backCut = /露背|open-back/i
      assert.match(text, rear ? backCut : frontCut, data.code)
      assert.doesNotMatch(text, rear ? frontCut : backCut, data.code)
      assert.equal(wording(change(r, { head: rear ? 0 : 5 }), lang), text, data.code)
    }
  }
})

test('built-in and manual shoulder directions work without an imported pose', () => {
  const leaning = outfit('BM05')
  const turning = outfit('BM08')
  for (const lang of languages) {
    assert.match(wording(leaning, lang), /前襟|front clasp/i)
    assert.match(wording(turning, lang), /露背|open-back/i)
    assert.equal(wording(change(leaning, { torso: 5 }), lang), wording(turning, lang))
    assert.equal(wording(change(turning, { torso: 1 }), lang), wording(leaning, lang))
  }
})

test('explicit front and back override the approximate posture of an imported card', () => {
  for (const view of ['front', 'back']) {
    const r = outfit(view === 'front' ? 'M19' : 'M11')
    r.custom.pose = readCustom({ code: 'ALT', name: '自定义', zh: '停步', en: 'pause', view })
    const restored = readRecipe(r)
    for (const lang of languages) {
      const text = wording(restored, lang)
      assert.match(text, view === 'front' ? /前襟|front clasp/i : /露背|open-back/i)
      assert.equal(text, wording(r, lang))
    }
  }
})

test('fabric changes respect the selected side and the limits of close framing', () => {
  for (const [code, rear] of [
    ['M11', false],
    ['I02', false],
    ['M19', true],
    ['I16', true],
  ]) {
    const r = outfit(code, { fabric: 2, cover: 2, panel: 1 })
    const close = change(r, { frame: 3, shoes: 8, hosiery: 7 })
    for (const lang of languages) {
      const text = wording(r, lang)
      const detail = wording(close, lang)
      assert.match(text, rear ? /露背|open-back/i : /前襟|front clasp/i)
      assert.match(detail, rear ? /后肩|straps crossing/i : /前襟|front clasp/i)
      if (rear) assert.doesNotMatch(detail, /前襟|front clasp/i)
      assert.match(detail, /雪纺|chiffon/i)
      assert.doesNotMatch(detail, /后腰|裙摆|缎面|长靴|连裤袜|waist|skirt|satin|boots|tights/i)
    }
  }
})

test('a legacy outfit without a rear drawing keeps its full ensemble on a three-quarter turn', () => {
  const r = selectEntry(outfit('M19'), card('W07'))
  for (const lang of languages) assert.match(wording(r, lang), /阔腿裤|trousers|pants/i)
})

test('a rear close-up excludes mixed clauses describing both neckline and nape', () => {
  const r = outfit('M19', { frame: 3 })
  r.custom.outfit.upperZh = '深V前领金链通往后肩，颈后有银扣'
  r.custom.outfit.upperEn = 'deep crossover V with chain ties at the nape, silver nape clasp'
  for (const lang of languages) {
    assert.match(wording(r, lang), /银扣|silver nape clasp/i)
    assert.doesNotMatch(wording(r, lang), /前领|金链|crossover|chain/i)
  }
})

test('atelier cuts survive a side pose, with rear details reserved for a genuine turn', () => {
  const clothes = pack.entries.filter((e) => e.kind === 'outfit' && /^T\d\d$/.test(e.data.code))
  assert.ok(clothes.length)
  for (const entry of clothes) {
    const side = selectEntry(outfit('M11'), entry)
    const turn = selectEntry(outfit('M19'), entry)
    for (const lang of languages) {
      const cut = lang === 'zh' ? entry.data.cutZh : entry.data.cutEn
      const back = lang === 'zh' ? entry.data.backZh : entry.data.backEn
      assert.ok(
        wording(change(side, { fabric: 2 }), lang)
          .toLowerCase()
          .startsWith(cut.toLowerCase()),
      )
      assert.ok(wording(turn, lang).toLowerCase().startsWith(back.toLowerCase()))
      const crop = wording(change(turn, { frame: 3 }), lang)
      assert.doesNotMatch(crop, /前领|前襟|深V|腰|裤|裙摆|鞋|front|deep crossover|waist|hem|shoes/i)
    }
  }
})
