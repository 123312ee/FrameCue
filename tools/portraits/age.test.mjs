import test from 'node:test'
import assert from 'node:assert/strict'
import { checkAge } from './verify.mjs'

const documented = {
  age_at_shoot: null,
  age_min: 23,
  age_max: 24,
  age_sources: ['https://example.org/date', 'https://example.net/event'],
  age_evidence: '两份独立来源只确认出生年，具体生日未知。',
}

test('accept a documented birth year without inventing a precise age', () => {
  checkAge(documented)
  checkAge({ age_at_shoot: 25, age_sources: documented.age_sources })
  for (const patch of [
    { age_at_shoot: 23 },
    { age_min: 21, age_max: 22 },
    { age_min: 25, age_max: 26 },
    { age_min: 22, age_max: 25 },
    { age_max: 23 },
    { age_at_shoot: undefined },
    { age_min: '23' },
    { age_evidence: ' ' },
    { age_sources: ['https://example.org/one', 'https://example.org/two'] },
  ])
    assert.throws(() => checkAge({ ...documented, ...patch }))
})

test('reject missing evidence, unsupported ages and fractional exact ages', () => {
  for (const age of [undefined, null, 21, 22.5, '23', 26])
    assert.throws(() => checkAge({ age_at_shoot: age, age_sources: documented.age_sources }))
  assert.throws(() => checkAge({ age_at_shoot: 24 }))
})
