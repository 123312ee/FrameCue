import assert from 'node:assert/strict'
import { test } from 'node:test'
import { zipSync, strToU8 } from 'fflate'
import { templateFrame, templateGuide, matchingTemplateTags } from '../src/template-kit.ts'
import { readPoseGuide } from '../src/local-pose.ts'
import { photoControl } from '../src/portrait-brief.ts'
import {
  featuredTemplates,
  mismatchedReference,
  repeatedReferences,
  similarStill,
} from '../src/template-order.ts'
import { templateById, templates } from '../src/templates.ts'

const gallery = templates(true)
const base = gallery.filter((t) => !t.variation)
const trio = base.filter((t) => t.cast >= 0 && t.cast < 3)
const pose = (id) => base.find((t) => t.pose.id === id)

test('the private opening mixes three casts without changing bookmarks or catalogue order', () => {
  for (const source of [trio, base]) {
    const before = source.slice()
    const sorted = featuredTemplates(source)
    const first = sorted.slice(0, 24)
    assert.deepEqual(
      first.slice(0, 3).map((t) => t.id),
      ['N0007', 'N0005', 'N0009'],
    )
    assert.deepEqual(
      first.map((t) => t.cast),
      Array.from({ length: 24 }, (_, i) => i % 3),
    )
    assert.ok(new Set(first.map((t) => t.group)).size >= 6)
    assert.equal(new Set(first.map((t) => t.pose.id)).size, 24)
    assert.equal(sorted.length, before.length)
    assert.deepEqual(
      sorted.slice(24),
      before.filter((t) => !first.includes(t)),
    )
    for (const [i, t] of before.entries()) {
      assert.equal(source[i], t)
      assert.equal(templateById(t.id), t)
    }
  }
})

const near = (url, sourceId = url) => ({ name: '同类动作', url, sourceId, custom: false })
const exact = (url) => ({ name: 'AI 样片', url, custom: false })

test('keep the exact owner in either order and one thumbnail when all are approximate', () => {
  const owner = pose('EP09')
  const a = pose('EJ02')
  const b = pose('EJ05')
  const lookup = (id) => (id === 'EP09' ? exact('same') : near('same'))
  for (const cards of [
    [owner, a, b],
    [a, b, owner],
  ]) {
    assert.deepEqual(repeatedReferences(cards, lookup), new Set([a.id, b.id]))
  }
  assert.deepEqual(repeatedReferences([a, b], lookup), new Set([b.id]))
  assert.equal(repeatedReferences([a, b], (id) => near(id)).size, 0)
})

test('a borrowed reading photo cannot illustrate an ear touch or a look out the window', () => {
  const cards = [pose('EJ06'), pose('EJ10')]
  const lookup = (id) => (id === 'EP08' ? exact('book') : near('book', 'EP08'))
  for (const t of cards) {
    assert.deepEqual(repeatedReferences([t], lookup), new Set([t.id]))
    assert.equal(repeatedReferences([t], (id) => near(id)).size, 0)
  }
})

test('a workbench fallback is limited to the specific mismatched gestures and source images', () => {
  for (const [id, alias] of [
    ['EJ06', 'EP08'],
    ['EJ10', 'EP08'],
    ['EG04', 'EP10'],
    ['EI04', 'EP07'],
    ['EX07', 'E41'],
    ['EH02', 'Z047-1'],
    ['EL09', 'ED07-0'],
  ]) {
    assert.equal(mismatchedReference(id, near(alias)), true)
    assert.equal(mismatchedReference(id, exact(alias)), false)
    assert.equal(mismatchedReference(id, near(id)), false)
    assert.equal(mismatchedReference(id, { ...near(alias), custom: true }), false)
    assert.equal(mismatchedReference(id, undefined), false)
  }
})

test('custom photos, outfit variations, day cards and missing references remain independent', () => {
  const cards = gallery.filter((t) => t.pose.id === 'EJ06')
  assert.equal(cards.length, 10)
  assert.equal(repeatedReferences(cards, () => undefined).size, 0)
  assert.equal(repeatedReferences(cards, () => ({ ...near('book', 'EP08'), custom: true })).size, 0)
  const other = [...cards.slice(1), ...templates(false).slice(0, 24)]
  assert.equal(repeatedReferences(other, () => assert.fail('unexpected reference lookup')).size, 0)
})

test('the alternative is opt-in by exact source and cannot replace an uploaded picture', () => {
  const borrowed = near('book', 'EP08')
  const example = { ...exact('window'), sourceId: 'ES06' }
  assert.equal(
    similarStill('EJ10', borrowed, () => example),
    'ES06',
  )
  assert.equal(
    similarStill('EJ10', undefined, () => example),
    'ES06',
  )
  for (const ref of [
    undefined,
    { ...example, custom: true },
    near('window', 'ES06'),
    { ...example, sourceId: 'EP03' },
  ])
    assert.equal(
      similarStill('EJ10', borrowed, () => ref),
      undefined,
    )
  assert.equal(
    similarStill('EJ10', { ...borrowed, custom: true }, () => example),
    undefined,
  )
  assert.equal(
    similarStill('EJ10', exact('new'), () => example),
    undefined,
  )
  assert.equal(
    similarStill('EJ06', borrowed, () => example),
    undefined,
  )
})

test('template guides reopen with their own pose and prompt without shipping reference images', async () => {
  for (const id of ['D0001', 'N0007', 'N0208', 'N0234', 'N0238', 'N2581']) {
    const t = templateById(id)
    const frame = templateFrame(t, undefined)
    const guide = templateGuide(t, undefined)
    assert.deepEqual(guide.map, photoControl(frame.guide().doc))
    assert.equal(guide.prompt, frame.text('zh').positive.trim())
    assert.ok(guide.credit.includes(t.id))
    assert.match(guide.credit, /模板关节/)
    const file = zipSync({
      'openpose.json': strToU8(JSON.stringify(guide.map)),
      'openpose.png': strToU8('discarded on import'),
      'prompt-zh.txt': strToU8(guide.prompt),
      'ATTRIBUTION.txt': strToU8(guide.credit),
    })
    const restored = await readPoseGuide(new Blob([file]))
    assert.deepEqual(restored, guide)
    assert.ok(matchingTemplateTags(restored, undefined)?.includes('adult'))
    for (const changed of [
      { ...restored, credit: 'FrameCue · N9999 · changed' },
      { ...restored, prompt: guide.prompt + ' 保留我的新稿。' },
      { ...restored, map: { ...guide.map, canvas_width: 123 } },
    ])
      assert.equal(matchingTemplateTags(changed, undefined), undefined)
  }
})
