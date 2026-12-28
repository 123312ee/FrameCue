import test from 'node:test'
import assert from 'node:assert/strict'
import { fromPreset } from '../src/engine.ts'
import { comparisonFor, identifyExample, readManifest } from '../src/packs.ts'
import { imageFiles } from '../tools/collection-files.mjs'

const model = 'qwen-image-3.0-pro'
function row(prompt, file) {
  const recipe = fromPreset(0)
  recipe.parts.prop = 1
  recipe.propName = '陶瓷水杯'
  recipe.ratio = 0
  recipe.edit = { lang: 'zh', positive: prompt, negative: '' }
  return {
    title: '选款',
    file: 'studio/ref.png',
    recipe,
    comparison: { model, size: '960*1280', prompt, file },
  }
}
function manifest() {
  return {
    format: 'framecue-pack/1',
    entries: [
      { kind: 'outfit', code: 'SAMPLE', name: '针织衫', zh: '红色针织衫', base: 0, file: 'knit.png' },
    ],
    examples: [row('红色的水杯', 'one.png'), row('蓝色的水杯', 'two.jpg')],
  }
}
test('matching image instructions stay distinct with the same pose, title and named prop', () => {
  const data = manifest()
  const pack = readManifest(data)
  const [a, b] = pack.examples
  assert.equal(identifyExample(structuredClone(b.recipe), pack), b)
  assert.equal(identifyExample(structuredClone(a.recipe), pack), a)
  assert.equal(comparisonFor(b.recipe, b.comparison.task, pack), b.comparison)
  assert.equal(comparisonFor(a.recipe, b.comparison.task, pack), b.comparison)
  assert.equal(b.comparison.extension, '.jpg')
  assert.equal(b.comparison.photo.url, './collection/two.jpg')
  for (const change of [{ model: 'wan2.7-image' }, { size: '1728*2304' }, { prompt: '改成白色' }])
    assert.equal(comparisonFor(b.recipe, { ...b.comparison.task, ...change }, pack), undefined)
  const v = { ...b.recipe, propName: '保温壶' }
  assert.equal(identifyExample(v, pack), undefined)
  assert.equal(comparisonFor(v, b.comparison.task, pack), undefined)
})
test('every transport includes each local image once and ignores no path checks', () => {
  const data = manifest()
  assert.deepEqual([...imageFiles(data)], ['knit.png', 'studio/ref.png', 'one.png', 'two.jpg'])
  for (const file of [
    '../escape.png',
    '/etc/test.jpg',
    '<invalid>.png',
    'file:///a.jpg',
    'https://example.com/a.png',
    'a.png?token=1',
    'x.svg',
    true,
    ['x.jpg'],
  ]) {
    data.examples[0].comparison.file = file
    assert.throws(() => readManifest(data))
    assert.throws(() => imageFiles(data))
  }
  const noProof = manifest()
  delete noProof.examples[0].comparison
  const pack = readManifest(noProof)
  assert.equal(identifyExample(structuredClone(pack.examples[1].recipe), pack), pack.examples[1])
})
test('a bundled result requires the matching edit, matching ratio and a single supported instruction', () => {
  for (const change of [
    { prompt: 'mismatch' },
    { size: '1024*1024' },
    { model: 'other' },
    { count: 2 },
    { endpoint: 'other' },
    { prompt: [] },
  ]) {
    const data = manifest()
    Object.assign(data.examples[0].comparison, change)
    assert.throws(() => readManifest(data))
  }
  const data = manifest()
  delete data.examples[0].recipe.edit
  assert.throws(() => readManifest(data))
  data.examples[0] = row('sk-' + 'sp-fixture', 'one.png')
  assert.throws(() => readManifest(data))
})
