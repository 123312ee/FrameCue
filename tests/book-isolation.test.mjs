import test from 'node:test'
import assert from 'node:assert/strict'
import { readManifest } from '../src/packs.ts'
import { exportSaved, fromPreset, readSaved } from '../src/engine.ts'
import { emptyCloset, pieceFor } from '../src/closet.ts'
import { eveningPieces } from '../src/closet-catalog.ts'
import { eveningPoses } from '../src/rig-presets.ts'
import { Studio } from '../src/workspace.ts'
import { bookExample, catalog, findBook } from '../src/library.ts'
import { anchorFor, sourceFor } from '../src/editing-view.ts'

const record = (recipe = fromPreset(0)) => ({ title: '007 · 测试', recipe })
const manifest = () => ({
  format: 'framecue-pack/1',
  entries: [{ kind: 'outfit', code: 'KNIT', name: '针织衫', zh: '针织衫', base: 0, file: 'knit.png' }],
  recipeBook: { format: 'framecue/1', items: [record()] },
})

for (const target of ['recipeBook', 'examples'])
  test(target + ' rejects private records, including older restricted recipes without a flag', () => {
    const closet = emptyCloset()
    const piece = eveningPieces[0]
    closet.pieces[piece.slot] = pieceFor(piece.id)
    for (const entry of [
      { ...record(), private: true },
      record({ ...fromPreset(0), custom: { pose: eveningPoses[0].pose } }),
      record({ ...fromPreset(0), closet }),
    ]) {
      const data = manifest()
      if (target === 'examples') data.examples = [{ ...entry, file: 'sample.png' }]
      else data.recipeBook.items.push(entry)
      assert.throws(() => readManifest(data), /成人专区/)
    }
  })

test('private saves still import in their workspace, and legacy day saves still open', () => {
  const day = new Studio(false)
  const night = new Studio(true)
  const original = { ...record(), private: true, recipe: { ...fromPreset(0), note: '我的记录' } }
  const [saved, legacy] = readSaved(JSON.parse(exportSaved([original, record()])))
  assert.throws(() => day.open(saved, false), /成人专区/)
  night.open(saved, false)
  assert.equal(night.r.note, original.recipe.note)
  assert.equal(night.capture().private, true)
  day.open(legacy, false)
  assert.equal(day.capture().private, undefined)
})

test('a second book keeps its own numbers without displacing a built-in reference', () => {
  const core = catalog()
  const merged = catalog(readManifest(manifest()))
  const original = { recipe: core.recipeBook[412].recipe }
  const at = 1723940000000
  const reference = anchorFor(original, core, at)
  assert.match(reference.code, /^example-/)
  assert.equal(findBook(merged.recipeBook, '#007')[0].i, 0)
  assert.equal(bookExample(merged, merged.recipeBook[0], 0), undefined)
  assert.equal(merged.examples.find((e) => e.publicInput === 413).recipe.basedOn, undefined)
  const changed = { recipe: fromPreset(2), reference }
  const source = sourceFor(changed, merged)
  assert.ok(source)
  assert.equal(source.pickedAt, at)
  assert.equal(source.matched, false)
  assert.match(source.title, /^#413 /)
  assert.deepEqual(anchorFor(original, merged, at), reference)
  const studio = new Studio(false, merged)
  studio.open({ ...record(), ...changed }, false)
  const [restored] = readSaved(JSON.parse(exportSaved([studio.capture()])))
  assert.deepEqual(restored.reference, reference)
  assert.equal(sourceFor(restored, core).code, reference.code)
})

test('an imported photo cannot persist as a built-in by copying its title, filename or recipe', () => {
  const core = catalog()
  const sample = core.examples.find((e) => e.publicInput === 413)
  const data = manifest()
  data.examples = [{ ...record(sample.recipe), title: sample.title, file: 'guide-413.png' }]
  const merged = catalog(readManifest(data))
  const work = { recipe: merged.examples[0].recipe }
  const reference = anchorFor(work, merged)
  assert.match(reference.code, /^session-/)
  assert.equal(sourceFor({ ...work, reference }, core), undefined)
  const studio = new Studio(false, merged)
  studio.work = { ...work, reference }
  assert.equal(studio.capture().reference, undefined)
})
