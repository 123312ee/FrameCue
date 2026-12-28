import test from 'node:test'
import assert from 'node:assert/strict'
import { accents, changeAccents } from '../src/accents.ts'
import { exposure } from '../src/light-preview.ts'
import { fromPreset } from '../src/engine.ts'

test('the fifty lighting cards choose repeatable subject and scene treatments', () => {
  const r = fromPreset(0)
  const choices = accents.filter((x) => x.kind === 'light')
  assert.equal(choices.length, 50)
  const unique = new Set()
  for (const { code } of choices) {
    const v = changeAccents(r, { light: code })
    const t = exposure(v)
    assert.deepEqual(t, exposure(structuredClone(v)))
    // Backlights and window sources can sit just outside the frame.
    for (const n of [t.x, t.y]) assert.ok(n >= -0.5 && n <= 1.5)
    assert.ok(t.amount > 0 && t.amount <= 1)
    for (const color of [t.base, t.fill, t.key, t.rim].filter(Boolean))
      assert.match(color, /^#[a-f0-9]{6}(?:[a-f0-9]{2})?$/i)
    if (code === 'XL047') assert.equal(t.effect, 'silhouette')
    if (code === 'XL054') assert.equal(t.effect, 'leaves')
    unique.add(JSON.stringify(t))
  }
  assert.equal(unique.size, choices.length)
  assert.deepEqual(exposure({ ...r, accents: { light: 'unknown' } }), exposure(r))
})
