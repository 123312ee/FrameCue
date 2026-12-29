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

import { checkCaptureAge } from './assemble.mjs'
import { credits, isFortepan } from './distribute.mjs'

test('year-only photographs require both bounds to agree with the recorded ages', () => {
  const r = {
    ...documented,
    age: null,
    taken: '1962',
    taken_min: '1962-01-01',
    taken_max: '1962-12-31',
    taken_source: 'Archive record',
    birth: '1938-06-26',
  }
  checkCaptureAge(r)
  const dated = {
    age: 23,
    birth: r.birth,
    age_sources: r.age_sources,
    taken: r.taken,
    taken_min: r.taken_min,
    taken_max: '1962-06-25',
    taken_source: r.taken_source,
  }
  checkCaptureAge(dated)
  assert.throws(() => checkCaptureAge({ ...dated, taken_max: '1962-06-26' }))
  for (const patch of [
    { birth: '1937-06-26' },
    { taken_min: '1962-06-26' },
    { taken_max: '1963-01-01' },
    { birth: '1938-02-30' },
    { taken_source: '' },
  ])
    assert.throws(() => checkCaptureAge({ ...r, ...patch }))
})

test('Fortepan credits require one archive number, the original file and the full attribution', () => {
  const photo = {
    page: 'https://fortepan.hu/hu/photos/?id=18551',
    original_url: 'https://fortepan.download/file/fortepan-eu/download/fortepan_18551.jpg',
    filename: 'fortepan_18551.jpg',
    author: 'Kotnyek Antal',
    attribution: 'Fortepan / Kotnyek Antal',
    license: 'CC BY-SA 3.0',
    license_url: 'https://creativecommons.org/licenses/by-sa/3.0/',
    changes: 'layers',
    notice: 'rights',
  }
  const note = (source) => credits([{ source, asset_id: 'TEST' }])
  assert.ok(isFortepan(photo))
  assert.ok(note(photo).includes(photo.attribution))
  assert.ok(!note(photo).includes('Wikimedia Commons'))
  const joint = {
    ...photo,
    donor: 'Révész György',
    author: 'Markovics Ferenc',
    attribution: 'Fortepan / Révész György / Markovics Ferenc',
  }
  assert.ok(isFortepan(joint))
  assert.ok(note(joint).includes(joint.attribution))
  assert.ok(!isFortepan({ ...joint, donor: undefined }))
  assert.ok(!isFortepan({ ...joint, attribution: 'Fortepan / Markovics Ferenc' }))
  assert.ok(!isFortepan({ ...joint, donor: {} }))
  for (const patch of [
    { page: photo.page + '0' },
    { original_url: photo.original_url.replace('download/fortepan_', '480/fortepan_') },
    { filename: 'fortepan_1.jpg' },
    { license: 'CC BY 3.0' },
    { license_url: photo.license_url.replace('3.0', '4.0') },
    { attribution: 'Kotnyek Antal' },
  ]) {
    assert.ok(!isFortepan({ ...photo, ...patch }))
    assert.throws(() => note({ ...photo, ...patch }))
  }
})
