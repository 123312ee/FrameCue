import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import manifest from '../art/studio.json' with { type: 'json' }
import scenes from '../licenses/Scenes.json' with { type: 'json' }
import { catalog, matches, findRecipes } from '../src/library.ts'
import { selectEntry, selectLook, readManifest } from '../src/packs.ts'
import {
  fromPreset,
  change,
  problems,
  prompt,
  readRecipe,
  reviewNotes,
  applyPose,
} from '../src/engine.ts'
import { compatible, supports } from '../src/support.ts'
import { batch } from '../src/mix.ts'
import { board } from '../src/board.ts'
import { fields, poses, ratios } from '../src/catalog.ts'
import { studioPose } from '../src/skeleton.ts'
import { fitRecipe } from '../src/controls.ts'
const pack = catalog()
const cards = (kind) => pack.entries.filter((e) => e.kind === kind)
const get = (code) => pack.entries.find((e) => e.data.code === code)
const look = (code) =>
  selectLook(
    fromPreset(0),
    pack.looks.find((l) => l.pose.data.code === code),
  )
const dir = (file) => new URL('../assets/' + file, import.meta.url)

test('every public tile resolves to a bundled file with bilingual text and a valid cell', () => {
  assert.deepEqual(
    ['face', 'hair', 'outfit', 'pose', 'scene'].map((k) => cards(k).length),
    [18, 18, 436, 216, 122],
  )
  assert.equal(pack.looks.length, 460)
  const refs = manifest.entries
  assert.equal(new Set(refs.map((x) => x.code)).size, refs.length)
  for (const [i, c] of refs.entries()) {
    const e = pack.entries[i]
    assert.ok(existsSync(dir(c.file)), c.file)
    assert.equal(e.visual.url, './assets/' + c.file)
    assert.ok(c.en && c.zh, c.code)
    assert.doesNotMatch(c.en, /\p{Script=Han}/u)
    assert.ok(e.visual.index < e.visual.rows * e.visual.cols)
    assert.ok(e.visual.cols >= 1 && e.visual.rows >= 1)
  }
})
test('all photographs have the expected source metadata, CC0 declaration and byte digest', () => {
  assert.equal(scenes.length, 40)
  for (const s of scenes) {
    const e = get(s.code)
    assert.equal(e.credit.author, s.credit.author)
    assert.equal(e.credit.source, s.credit.source)
    assert.equal(s.credit.license, 'CC0 1.0')
    assert.match(e.credit.source, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/)
    assert.match(s.sourceRevision, /oldid=\d+/)
    const bytes = readFileSync(dir(s.file))
    assert.equal(createHash('sha256').update(bytes).digest('hex'), s.imageSHA256, s.code)
  }
})
test('published looks have unique triplets, coherent support and portable prompt blocks', () => {
  const ids = new Set()
  for (const l of pack.looks) {
    const key = [l.outfit, l.pose, l.scene].map((e) => e.data.code).join('/')
    assert.ok(!ids.has(key))
    ids.add(key)
    const r = selectLook(fromPreset(0), l)
    assert.equal(compatible(r), true, key)
    assert.deepEqual(problems(r), [], key)
    assert.deepEqual(reviewNotes(r), [], key)
    assert.doesNotMatch(board(r, pack), /undefined|NaN|<script/)
    for (const lang of ['zh', 'en', 'sd']) {
      const p = prompt(r, lang)
      assert.equal(p.blocks.length, 5, key)
      assert.ok(p.blocks.every((b) => b.text.trim().length > 1))
      assert.doesNotMatch(p.positive, /undefined|NaN|，。|。。|,,|，，/)
      if (lang !== 'zh') assert.doesNotMatch(p.positive, /\p{Script=Han}/u)
      assert.deepEqual(prompt(readRecipe(r), lang), p)
    }
  }
})
test('search separates garment attributes from group names and distinguishes deep Vs', () => {
  const outfits = (q) =>
    cards('outfit')
      .filter((c) => matches(c, q))
      .map((e) => e.data.code)
  assert.ok(outfits('吊带 短裙').includes('V02'))
  assert.equal(outfits('吊带 短裙').includes('V22'), false)
  assert.ok(outfits('吊带 短裤').includes('V22'))
  assert.ok(outfits('深 V').includes('V12'))
  assert.deepEqual(outfits('深 V'), outfits('deep V'))
  assert.ok(!outfits('深 V').some((c) => ['W06', 'W13', 'W31', 'V06'].includes(c)))
  assert.ok(outfits('私房').length >= 30)
  assert.deepEqual(
    outfits('新款'),
    ['T', 'N'].flatMap((prefix) =>
      Array.from({ length: 48 }, (_, i) => prefix + String(i + 1).padStart(2, '0')),
    ),
  )
  assert.ok(outfits('新款 紧身').length >= 20)
  assert.ok(outfits('新款 露背').includes('T09'))
  assert.ok(outfits('新款 泳装').includes('T41'))
  assert.ok(outfits('半透明').includes('T25'))
  for (const search of ['spaghetti strap', 'mini skirt', 'side cutout']) {
    assert.ok(outfits(search).length > 0, search)
    assert.deepEqual(outfits(search + 's'), outfits(search))
  }
  assert.deepEqual(outfits('lace'), outfits('蕾丝'))
  assert.deepEqual(outfits('shorts'), outfits('短裤'))
})
test('the starter book features every face, hair and body type', () => {
  for (const [key, total] of [
    ['face', 18],
    ['hair', 18],
    ['build', 8],
  ]) {
    const values = new Set(pack.recipeBook.map(({ recipe: r }) => r.custom[key]?.code ?? r.parts[key]))
    assert.equal(values.size, total, key)
  }
})
test('no support-dependent action is stranded, including mirror and sofa actions', () => {
  for (const p of cards('pose'))
    assert.ok(
      cards('scene').some((s) => supports(p.data, s.data)),
      p.data.code,
    )
  const compatibleCodes = (key) =>
    cards('scene')
      .filter((s) => supports(get(key).data, s.data))
      .map((s) => s.data.code)
      .sort()
  assert.deepEqual(compatibleCodes('I21'), ['R04', 'R10', 'SE001', 'SE002', 'SE003', 'SE025'])
  assert.deepEqual(compatibleCodes('I10'), ['R02', 'R08', 'SE014', 'SE055'])
  const sofa = look('I21')
  const scenes = batch(sofa, pack, new Set(), '173821', 'scene')
  assert.equal(scenes.total, 5)
  assert.deepEqual(scenes.list.map((r) => r.custom.scene.code).sort(), [
    'R10',
    'SE001',
    'SE002',
    'SE003',
    'SE025',
  ])
  assert.equal(batch(look('M48'), pack, new Set(), 'lawn', 'scene').total, 0)
  const mismatch = selectEntry(sofa, get('SC01'))
  assert.ok(reviewNotes(mismatch).some((message) => message.includes('沙发')))
  for (const mode of ['pose', 'scene']) {
    const pool = batch(sofa, pack, new Set(), '173821', mode, 0, 256)
    assert.ok(pool.list.every(compatible))
  }
})
test('the fitting room preserves the base recipe, explicit framing locks and hidden legs', () => {
  const base = fromPreset(0),
    before = structuredClone(base)
  const fit = (r, k, locks = []) =>
    fitRecipe(r, { parts: { ...r.parts, ...k }, tab: 'shoes', locks: new Set(locks) })
  assert.equal(fit(base, { shoes: 8 }).parts.frame, 1)
  assert.equal(fit(base, { hosiery: 3 }).parts.frame, 2)
  assert.equal(fit(base, { shoes: 8 }, ['frame']).parts.frame, base.parts.frame)
  const fixed = fit(look('I21'), { shoes: 5 })
  assert.equal(fixed.parts.frame, 0)
  assert.doesNotMatch(prompt(fixed).positive, /猫跟/)
  assert.deepEqual(base, before)
})
test('when a crop would hide a wrist it is flagged before pose export', () => {
  let visible = 0
  for (const [idx] of poses.entries())
    for (const [ratio] of ratios.entries())
      for (const [angle] of fields.angle.entries())
        for (const frame of [0, 1, 2, 4]) {
          const r = { ...change(applyPose(fromPreset(0), idx), { frame, angle }), ratio }
          if (problems(r).length) continue
          const keypoints = studioPose(r).people[0].pose_keypoints_2d
          for (const i of [4, 7])
            assert.equal(keypoints[3 * i + 2], 1, JSON.stringify({ idx, frame, ratio, angle, i }))
          visible++
        }
  assert.ok(visible >= 700)
})

test('the numbered book is searchable by title, code and visible action', () => {
  const book = catalog().recipeBook
  assert.equal(book.length, 460)
  for (let i = 0; i < 6; i++) assert.deepEqual(book[i].recipe, fromPreset(i))
  assert.equal(findRecipes(book, 'V12 I01').length, 1)
  assert.equal(findRecipes(book, 'V12 花纹蕾丝').length, 1)
  assert.ok(findRecipes(book, '丝袜').length > 2)
  assert.equal(findRecipes(book, '126 夜湖蓝')[0].i, 125)
  assert.equal(findRecipes(book, 'v12 束带')[0].entry.recipe.custom.scene.code, 'R01')
  const snapshot = structuredClone(book[0])
  const addon = readManifest({ ...manifest, recipeBook: { format: 'framecue/1', items: [snapshot] } })
  assert.equal(catalog(addon).recipeBook.length, 1)
  assert.equal(catalog().recipeBook.length, 460)
  assert.deepEqual(catalog().recipeBook[0], snapshot)
  assert.throws(() => readManifest({ ...manifest, recipeBook: { format: 'framecue/1', items: [{}] } }))
})

test('re-importing the public cards preserves indoor selection without trusting an ID alone', () => {
  const reimport = catalog(readManifest(manifest))
  const prior = batch(fromPreset(0), catalog(), new Set(), 'test', 'indoor')
  const fresh = batch(fromPreset(0), reimport, new Set(), 'test', 'indoor')
  assert.ok(prior.total > 0)
  assert.equal(fresh.total, prior.total)
})
