import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { catalog } from '../src/library.ts'
import { readManifest, identifyExample } from '../src/packs.ts'
import { requestFor } from '../src/shoot.ts'
import { fromPreset, readSaved } from '../src/engine.ts'

// Pin the actual delivered PNG to the exact parameters sent to the worker.
// If a contributing pose or look changes, render a new sample before publishing.
const files = [
  [
    'T01',
    271814,
    'd6d9db409d19de6834f731aed915f111ce7524151bd7ef6dd9e15c137bf3acf9',
    '43e2bb6f9e0a26f6928d6e8336bd67d763d89c62b6d6fe835224a02da9158725',
  ],
  [
    'T09',
    28471,
    'f32709bb058371b29a2212717c80742f9823da1413e6532db180444885945fe6',
    '1e3c656bf304691eb82024f573e0cb14058f788cc3addb452d29997348be6592',
  ],
  [
    'W09',
    18527,
    'b5dfdde6cda250b37d42a2a03fb02639e4bee7b8e3b93a113cc831f004d08f9b',
    '3a5fbfc8abbcaa3ba99f4ea01c67a58474783d0c2f27f55593016d48dfb6429b',
  ],
]
const digest = (value) => createHash('sha256').update(value).digest('hex')
test('actual sample images carry the settings that produced them, independent of the book', () => {
  const pack = catalog()
  for (const [code, seed, pngHash, requestHash] of files) {
    const sample = pack.examples.find((a) => a.shot?.seed === seed)
    const { data, missed } = requestFor(sample.recipe, sample.shot)
    assert.deepEqual(missed, [])
    assert.equal(data.cards.outfit, code)
    assert.equal(data.parts.build, 3)
    assert.equal(digest(JSON.stringify(data)), requestHash)
    assert.equal(digest(readFileSync(sample.photo.url)), pngHash)
    assert.equal(sample.photo.aspect, 0.75)
    assert.equal(identifyExample(sample.recipe, pack), sample)
    const [saved] = readSaved({ format: 'framecue/1', items: [sample] })
    assert.deepEqual(saved.shot, sample.shot)
    assert.deepEqual(saved.recipe, sample.recipe)
    assert.notEqual(
      sample.recipe,
      pack.recipeBook.find((x) => x.recipe.custom.outfit?.code === code).recipe,
    )
  }
})
test('book pages only adopt a trial seed if the whole look matches', () => {
  const pack = catalog()
  for (const sample of pack.examples.filter((x) => x.shot)) {
    const page = pack.recipeBook[sample.recipe.basedOn - 1]
    const same = identifyExample(page.recipe, pack) === sample
    assert.equal(same, sample.shot.seed === 18527)
    assert.deepEqual(page.shot, same ? sample.shot : undefined)
  }
})
test('imported samples precede built-ins and accept only known shot parameters', () => {
  const data = {
    format: 'framecue-pack/1',
    entries: [
      { kind: 'outfit', code: 'SAMPLE', name: '针织衫', zh: '红色针织衫', base: 0, file: 'knit.png' },
    ],
    examples: [
      {
        title: '针织衫',
        file: 'knit.png',
        recipe: fromPreset(1),
        shot: { pass: 'quick', seed: 7, pose: false, adapt: true, arbitrary: 'ignore' },
      },
    ],
  }
  const incoming = readManifest(data)
  const pack = catalog(incoming)
  assert.equal(pack.examples[0], incoming.examples[0])
  assert.deepEqual(pack.examples[0].shot, { pass: 'quick', seed: 7, pose: false, adapt: true })
  assert.deepEqual(pack.examples.slice(1), catalog().examples)
  data.examples[0].shot.seed = -1
  assert.throws(() => readManifest(data), /试拍/)
  delete data.examples[0].shot
  assert.equal(readManifest(data).examples[0].shot, undefined)
})
