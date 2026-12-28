import test from 'node:test'
import assert from 'node:assert/strict'
import { parseTicket, pinTicket, forgetTicket, resumeTicket } from '../src/pending.ts'
import { fromPreset } from '../src/engine.ts'
const make = () => ({
  id: '4f5f2991-5672-49ce-bfbd-d238724ffacf',
  since: Date.now() - 50,
  recipe: fromPreset(0),
  options: { seed: 19, pass: 'fine', pose: true, adapt: false },
  key: '{}',
  skipped: [],
})
test('resuming a trial requires a recent task ID, valid recipe and known settings', () => {
  const initial = make()
  assert.deepEqual(parseTicket(JSON.stringify(initial)), initial)
  for (const invalid of [
    { id: 'unexpected' },
    { since: initial.since + 5000 },
    { since: initial.since - 3600001 },
    { recipe: {} },
    { skipped: ['1'.repeat(26)] },
    { options: { ...initial.options, seed: -2 } },
    { key: 'a'.repeat(5000) },
    { id: '../notes' },
    { id: null },
    { since: '30' },
    { skipped: [{}] },
    { recipe: null },
  ])
    assert.equal(parseTicket(JSON.stringify({ ...initial, ...invalid }), initial.since), undefined)
  assert.equal(parseTicket('{'), undefined)
  assert.equal(parseTicket(''.padEnd(96010, '[')), undefined)
})
test('a prior deletion cannot clear a newer trial and missing storage is optional', () => {
  const items = new Map()
  const real = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage')
  try {
    Object.defineProperty(globalThis, 'sessionStorage', {
      configurable: true,
      value: {
        getItem: (key) => items.get(key) ?? null,
        setItem: (k, v) => items.set(k, v),
        removeItem: (k) => items.delete(k),
      },
    })
    const task = make()
    assert.ok(pinTicket(task))
    assert.deepEqual(resumeTicket(), task)
    forgetTicket('another')
    assert.equal(items.size, 1)
    forgetTicket(task.id)
    assert.equal(items.size, 0)
    assert.ok(!pinTicket({ ...task, id: 'external' }))
    Object.defineProperty(globalThis, 'sessionStorage', {
      configurable: true,
      get() {
        throw Error('disabled')
      },
    })
    assert.ok(!pinTicket(task))
    assert.equal(resumeTicket(), undefined)
    assert.doesNotThrow(() => forgetTicket(task.id))
  } finally {
    if (real) Object.defineProperty(globalThis, 'sessionStorage', real)
    else delete globalThis.sessionStorage
  }
})
