import assert from 'node:assert/strict'
import test from 'node:test'
import { places, placeEntries, placeSvg, withPlaces } from '../src/places.ts'
import { catalog, isSelected, matches, favoriteKey } from '../src/library.ts'
import { selectEntry } from '../src/packs.ts'
import { fromPreset, prompt, readCustom, readRecipe } from '../src/engine.ts'
import { visualFor } from '../src/board.ts'
import { compatible } from '../src/support.ts'

const base = catalog()
const book = withPlaces(base)
test('Location plates keep the original book, scene IDs, private overlays and unrelated cards', () => {
  assert.equal(places.length, 180)
  assert.equal(placeEntries.length, places.length)
  assert.equal(book.entries.length, base.entries.length + 180)
  const scenes = book.entries.filter((e) => e.kind === 'scene')
  assert.ok(scenes.length >= 302)
  assert.equal(new Set(scenes.map((e) => e.data.name)).size, scenes.length)
  assert.equal(new Set(scenes.map(favoriteKey)).size, scenes.length)
  assert.strictEqual(book.recipeBook, base.recipeBook)
  assert.strictEqual(book.looks, base.looks)
  assert.strictEqual(withPlaces(book), book)
  assert.deepEqual(
    [...new Set(places.map((p) => p.group))].map((g) => places.filter((p) => p.group === g).length),
    Array(18).fill(10),
  )
  for (const field of [
    'code',
    'name',
    'placeZh',
    'placeEn',
    'keywords',
    'objects',
    'lightZh',
    'lightEn',
  ]) {
    assert.equal(new Set(places.map((p) => p[field])).size, places.length, field)
  }
  const privateCard = {
    ...placeEntries[0],
    source: 'import',
    data: { ...placeEntries[0].data, zh: '个人照片背景' },
  }
  const overlay = withPlaces({
    ...base,
    entries: [
      privateCard,
      { ...privateCard, kind: 'outfit', data: { ...privateCard.data, code: 'PL002' } },
    ],
  })
  assert.strictEqual(overlay.entries[0], privateCard)
  assert.ok(!overlay.entries.includes(placeEntries[0]))
  assert.ok(overlay.entries.includes(placeEntries[1]))
})
test('Every plate is searchable, round-trips through saved settings and supports explicit light replacement', () => {
  const contacts = new Set(
    'outside floor rail seat post wall bench lamp stool table door garden road display armchair rain glass shelf window mirror fullmirror curtain vanity sofa sliding bed court'.split(
      ' ',
    ),
  )
  for (const [i, e] of placeEntries.entries()) {
    const p = places[i]
    assert.equal(p.code, 'PL' + String(i + 1).padStart(3, '0'))
    assert.equal(e.kind, 'scene')
    assert.equal(e.source, 'studio')
    assert.deepEqual(readCustom(e.data), e.data, p.code)
    assert.ok(p.tags.length >= 3)
    assert.ok(p.provides.includes('floor'))
    assert.ok(
      p.provides.every((c) => contacts.has(c)),
      p.code,
    )
    assert.ok(matches(e, p.code + ' ' + p.tags[0]) && matches(e, p.group + ' ' + p.name))
    assert.ok(p.placeZh.length >= 24 && p.placeEn.length >= 65)
    assert.doesNotMatch(e.data.en, /[\u3400-\u9fff]/)
    const r = readRecipe(JSON.parse(JSON.stringify(selectEntry(fromPreset(0), e))))
    assert.ok(isSelected(r, e))
    assert.strictEqual(visualFor(r, 'scene', book), e.visual)
    assert.equal(r.parts.light, e.data.ambient)
    for (const [lang, place, light] of [
      ['en', p.placeEn, p.lightEn],
      ['zh', p.placeZh, p.lightZh],
    ]) {
      const positive = (env) =>
        prompt(env, lang)
          .blocks.find((block) => block.name === '环境')
          .text.toLowerCase()
      const own = positive(r)
      assert.ok(
        own.includes(place.toLowerCase()) && own.includes(light.toLowerCase()),
        p.code + ' ' + own,
      )
      for (const changed of [
        { ...r, environment: { source: 3 } },
        { ...r, parts: { ...r.parts, light: (r.parts.light + 1) % 6 } },
      ]) {
        const edited = positive(changed)
        assert.ok(
          edited.includes(place.toLowerCase()) && !edited.includes(light.toLowerCase()),
          p.code + ' ' + edited,
        )
      }
    }
    assert.ok(prompt(r, 'sd').positive.includes(p.keywords), p.code)
    assert.deepEqual(selectEntry(r, placeEntries[(i + 1) % places.length], new Set(['scene'])), r)
  }
  assert.ok(matches(placeEntries[0], '灯塔 lighthouse'))
  assert.ok(matches(placeEntries[121], '更衣镜 粉色 室内'))
})
test('Furniture and sports requirements are driven by the scene, not its base sketch', () => {
  for (const [code, need, expected] of [
    ['PL001', 'rail', true],
    ['PL001', 'bed', false],
    ['PL121', 'bed', true],
    ['PL122', 'fullmirror', true],
    ['PL141', 'court', true],
    ['PL142', 'court', false],
    ['PL149', 'table', true],
  ]) {
    const r = selectEntry(
      fromPreset(0),
      placeEntries.find((e) => e.data.code === code),
    )
    r.custom.pose = { code: 'TEST', name: '动作', zh: '动作', requires: [need] }
    assert.equal(compatible(r), expected, code + ' ' + need)
  }
})
test('All original SVGs are deterministic, local, renderable as images and free of executable or external content', async () => {
  const originals = new Set()
  let bytes = 0
  for (const [i, p] of places.entries()) {
    const v = placeEntries[i].visual
    const svg = placeSvg(p.code)
    assert.equal(svg, placeSvg(p.code))
    assert.match(svg, /^<svg [^>]*viewBox="0 0 480 640"/)
    assert.match(svg, /<\/svg>$/)
    assert.doesNotMatch(
      svg,
      /<script|<foreignObject|<image|href=|onload|javascript:|data:|url\((?!#[a-z]+\))|@[a-z]|undefined|NaN|Infinity|opacity="-|(?:width|height)="-/i,
    )
    assert.ok(svg.length < 64000)
    bytes += Buffer.byteLength(svg)
    originals.add(svg)
    assert.equal(v.aspect, 0.75)
    assert.match(v.url, /^blob:/)
    assert.equal(await (await fetch(v.url)).text(), svg)
  }
  assert.equal(originals.size, places.length)
  assert.ok(bytes < 3 * 1024 * 1024)
  assert.throws(() => placeSvg('https://example.invalid/foo.svg'))
})
