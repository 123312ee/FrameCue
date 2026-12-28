import { test } from 'node:test'
import assert from 'node:assert/strict'
import { exportSaved, fromPreset, maxSaved, readSaved, snapshot } from '../src/engine.ts'
import { catalog } from '../src/library.ts'
import { pixels } from '../src/plan-options.ts'
import { mergeSaved } from '../src/saved-merge.ts'
import { LocalList } from '../src/storage.ts'

const restored = (items) => readSaved(JSON.parse(exportSaved(items)))
const row = (title) => ({ title, recipe: fromPreset(0) })

test('importing a backup twice keeps the original rows, copies, and relative order', () => {
  const current = [row('A'), row('A'), row('B')]
  const incoming = restored([row('C'), row('A'), row('D'), row('C'), row('B')])
  const untouched = structuredClone([current, incoming])
  const next = mergeSaved(current, incoming)
  assert.deepEqual(
    next.map((s) => s.title),
    ['C', 'D', 'A', 'A', 'B'],
  )
  assert.strictEqual(next[0], incoming[0])
  for (const [i, item] of current.entries()) assert.strictEqual(next[i + 2], item)
  assert.strictEqual(mergeSaved(next, restored(next)), next)
  assert.deepEqual([current, incoming], untouched)
})

test('normalized keys and unordered sets match without losing different camera options', () => {
  const entry = snapshot(catalog().recipeBook[424].recipe, 'en', '3D', ['angle', 'face'])
  entry.orbit = {
    view: { yaw: 30, pitch: 4, zoom: 1, panX: 0, panY: 0, upper: false },
    width: 1350,
    height: 1800,
    follow: true,
    references: true,
  }
  const copy = structuredClone(entry)
  const reverse = (o) => Object.fromEntries(Object.entries(o).reverse())
  copy.locks.reverse()
  copy.orbit.view = reverse(copy.orbit.view)
  copy.recipe.accents = reverse(copy.recipe.accents)
  copy.recipe.custom.scene.provides.reverse()
  delete copy.recipe.parts.fabric
  const current = [entry]
  const untouched = structuredClone([entry, copy])
  const another = (update) => {
    const item = structuredClone(entry)
    update(item)
    return item
  }
  const alternatives = [
    another((x) => {
      x.language = 'sd'
    }),
    another((x) => {
      x.orbit.references = false
    }),
    another((x) => {
      x.orbit.follow = false
    }),
    another((x) => {
      x.orbit.view.panX = 0.01
    }),
    another((x) => {
      x.locks = []
    }),
    another((x) => {
      delete x.locks
    }),
    another((x) => {
      x.title = '3D copy'
    }),
  ]
  assert.strictEqual(mergeSaved(current, restored([copy])), current)
  const next = mergeSaved(current, restored([copy, ...alternatives, ...alternatives]))
  assert.deepEqual(next, [...restored(alternatives), entry])
  assert.deepEqual([entry, copy], untouched)
})

test('same-title manual wording, local seeds and generation options are separate versions', () => {
  const entry = snapshot(fromPreset(0), 'en', 'A')
  const edit = { lang: 'en', positive: 'A flower in sunlight.', negative: 'text' }
  const manual = { ...entry, recipe: { ...entry.recipe, edit } }
  const plan = { model: 'qwen-image-3.0-pro', client: 'qwen', size: pixels(0, false), include: true }
  const shot = { pass: 'quick', seed: 2, adapt: false, pose: true }
  const versions = restored([
    entry,
    manual,
    { ...manual, recipe: { ...manual.recipe, edit: { ...edit, negative: 'logo' } } },
    { ...manual, plan },
    { ...manual, plan: { ...plan, include: false } },
    { ...entry, shot },
    { ...entry, shot: { ...shot, seed: 3 } },
  ])
  assert.deepEqual(mergeSaved([], restored([...versions, ...versions])), versions)
})

test('deduplication uses the latest storage snapshot before enforcing the combined limit', async () => {
  const existing = Array.from({ length: maxSaved - 1 }, (_, i) => row(String(i)))
  let raw = exportSaved(existing)
  const area = {
    getItem: () => raw,
    setItem: (_, value) => {
      raw = value
    },
    removeItem: () => {
      raw = null
    },
  }
  const tab = () =>
    new LocalList(
      'views',
      readSaved,
      (items) => exportSaved(restored(items)),
      () => area,
    )
  const a = tab(),
    b = tab()
  assert.equal(a.read().length, maxSaved - 1)
  const backup = restored([row('new'), ...existing])
  await b.update((latest) => mergeSaved(latest, backup))
  const merged = await a.update((latest) => mergeSaved(latest, backup))
  assert.deepEqual(merged, backup)
  await assert.rejects(
    a.update((latest) => mergeSaved(latest, [row('overflow')])),
    /500/,
  )
  assert.deepEqual(a.read(), backup)
  assert.deepEqual(tab().read(), backup)
})
