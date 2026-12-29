import assert from 'node:assert/strict'
import test from 'node:test'
import {
  applyCloset,
  changeCloset,
  currentCloset,
  changeColor,
  wearPiece,
  readCloset,
  closetPieces,
  pieceFor,
  slotEdit,
  randomCloset,
  lockSlot,
  customPiece,
  orderSlot,
  closetText,
  emptyCloset,
  pieceText,
  designFor,
} from '../src/closet.ts'
import { closetSlots, accessorySlots } from '../src/closet-catalog.ts'
import { closetPreview, piecePreview, texturePreview } from '../src/closet-art.ts'
import { closetMaterials, materialsById, validHex } from '../src/closet-materials.ts'
import {
  closetFromSet,
  importClosetPack,
  findCards,
  readShelf,
  saveSelection,
  freshShelf,
} from '../src/closet-shelf.ts'
import { catalog } from '../src/library.ts'
import {
  fromPreset,
  prompt,
  change,
  readRecipe,
  readSaved,
  snapshot,
  exportSaved,
  diff,
} from '../src/engine.ts'
import { selectEntry } from '../src/packs.ts'

function fullRecipe(i = 0) {
  const r = fromPreset(i)
  r.parts.frame = 1
  return r
}
test('Closet catalog has permanent distinct bilingual pieces and validated materials', () => {
  for (const [slot, target] of Object.entries({
    top: 300,
    bottom: 250,
    dress: 200,
    outer: 150,
    socks: 80,
    shoes: 150,
  })) {
    assert.ok(closetPieces.filter((d) => d.slot === slot).length >= target, slot)
  }
  assert.ok(closetPieces.filter((d) => accessorySlots.includes(d.slot)).length >= 300)
  assert.ok(!closetPieces.some((d) => d.id === 's11'))
  assert.match(pieceText(pieceFor('s11')), /未穿袜装/)
  assert.equal(new Set(closetPieces.map((x) => x.en)).size, closetPieces.length)
  assert.equal(new Set(closetPieces.map((x) => x.detailEn)).size, closetPieces.length)
  assert.equal(new Set(closetPieces.map((x) => x.id)).size, closetPieces.length)
  assert.equal(new Set(closetPieces.map((x) => x.name)).size, closetPieces.length)
  assert.equal(new Set(closetPieces.map((x) => x.detail)).size, closetPieces.length)
  assert.equal(materialsById.size, closetMaterials.length)
  assert.ok(closetMaterials.length >= 100)
  for (const m of closetMaterials) {
    for (const key of ['id', 'name', 'en', 'zhDetail', 'enDetail', 'weave'])
      assert.ok(m[key], m.id + ' ' + key)
  }
  const flats = new Set(),
    chinese = new Set(),
    english = new Set()
  for (const d of closetPieces) {
    const p = pieceFor(d.id)
    assert.ok(closetSlots.includes(d.slot), d.id)
    assert.ok(validHex(p.color), d.id)
    assert.ok(materialsById.has(d.fabric), d.id)
    for (const k of ['name', 'en', 'detail', 'detailEn', 'group', 'form'])
      assert.ok(d[k], d.id + ' ' + k)
    assert.match(pieceText(p), /[\u4e00-\u9fff]/, d.id)
    assert.doesNotMatch(pieceText(p, 'en'), /[\u4e00-\u9fff]/, d.id)
    assert.doesNotMatch(pieceText(p, 'sd'), /[\u4e00-\u9fff]/, d.id)
    const svg = piecePreview(p)
    assert.doesNotMatch(svg, /NaN|Infinity|undefined|<script|onload|javascript:/, d.id)
    // IDs only avoid SVG paint collisions. They do not make a different design.
    flats.add(svg.replace(/ccb\d+/g, 'local'))
    chinese.add(pieceText(p, 'zh'))
    english.add(pieceText(p, 'en'))
    assert.doesNotMatch(texturePreview(p), /NaN|undefined/, d.id)
  }
  for (const sample of [flats, chinese, english]) assert.equal(sample.size, closetPieces.length)
})
test('Opening and changing one item keeps pose, person, setting, and neighboring pieces', () => {
  const r = fullRecipe()
  const source = structuredClone(r)
  const c = currentCloset(r)
  const replaced = changeColor(r, 'top', '酒红')
  assert.deepEqual(r, source)
  assert.deepEqual(replaced.parts, r.parts)
  assert.deepEqual(replaced.closet.pieces.bottom, c.pieces.bottom)
  assert.equal(replaced.closet.pieces.top.color, '#782435')
  const withShoes = wearPiece(replaced, 'shoes', 'f04')
  assert.equal(withShoes.parts.shoes, 4)
  assert.deepEqual(withShoes.closet.pieces.top, replaced.closet.pieces.top)
  assert.equal(changeColor(withShoes, 'shoes', 'bad color'), withShoes)
  assert.equal(wearPiece(withShoes, 'shoes', 'd03'), withShoes)
  assert.equal(changeColor(withShoes, 'shoes', '#0fa').closet.pieces.shoes.color, '#00ffaa')
  assert.ok(diff(withShoes, replaced).includes('单品搭配'))
  assert.match(prompt(withShoes, 'zh').blocks[1].text, /酒红.*高跟/)
  assert.match(prompt(withShoes, 'en').blocks[1].text, /wine red.*pumps/i)
  assert.match(prompt(withShoes, 'sd').blocks[1].text, /wine red.*pumps/i)
})
test('Locks protect filled and empty slots, including on random and set swaps', () => {
  const r = fullRecipe()
  const c = lockSlot(lockSlot(currentCloset(r), 'top'), 'shoes')
  const fixed = applyCloset(r, c)
  const n = randomCloset(fixed, () => 0.41)
  assert.deepEqual(n.closet.pieces.top, c.pieces.top)
  assert.notDeepEqual(n.closet.pieces.bottom, c.pieces.bottom)
  assert.equal(changeColor(n, 'top', '白色'), n)
  assert.equal(wearPiece(n, 'shoes', 'f03'), n)
  const court = importClosetPack(catalog()).find((c) => c.key === 'look:BW3')
  const swapped = closetFromSet(c, court)
  assert.equal(swapped.pieces.shoes, undefined)
  assert.deepEqual(swapped.pieces.top, c.pieces.top)
  assert.deepEqual(swapped.pieces.bottom.id, 'b28')
})
test('Shoes and hosiery crop to the actual camera; clothing swaps do not change camera', () => {
  let r = fullRecipe(1)
  for (const [slot, id] of [
    ['shoes', 'f04'],
    ['socks', 's06'],
    ['bag', 'g05'],
  ])
    r = wearPiece(r, slot, id)
  assert.match(closetText(r), /细高跟/)
  assert.match(closetText(r, 'en'), /pumps/)
  const close = change(r, { frame: 3 })
  assert.equal(close.parts.frame, 3)
  assert.doesNotMatch(closetText(close), /高跟|袜|水桶包|半裙/)
  assert.doesNotMatch(closetText(close, 'en'), /pumps|stockings|tights|bucket|skirt/)
  assert.equal(closetText(change(close, { frame: 1 })), closetText(r))
  assert.equal(change(r, { shoes: 2 }).closet.pieces.shoes.id, 'f02')
  assert.equal(change(r, { hosiery: 0 }).closet.pieces.socks, undefined)
  const legacy = change(r, { outfit: 5 })
  assert.equal(legacy.closet, undefined)
  assert.match(prompt(legacy, 'zh').blocks[1].text, /旗袍/)
})
test('Stack order, separate layer editing, dress replacement and exposed warnings', () => {
  const r = fullRecipe()
  const start = currentCloset(r)
  const c = slotEdit(start, 'dress', pieceFor('d01'))
  assert.equal(c.pieces.top, undefined)
  assert.equal(c.pieces.bottom, undefined)
  assert.deepEqual(c.pieces.outer, start.pieces.outer)
  const d = slotEdit(c, 'top', pieceFor('t16'), true)
  const n = slotEdit(d, 'socks', pieceFor('s01'))
  assert.ok(n.order.indexOf('socks') < n.order.indexOf('dress'))
  assert.ok(n.pieces.dress && n.pieces.top)
  const m = orderSlot(n, 'dress', 'outer')
  assert.equal(applyCloset(r, m).custom.outfit.swatch, n.pieces.dress.color)
  assert.notEqual(applyCloset(r, n).custom.outfit.swatch, n.pieces.dress.color)
  assert.equal(n.order.indexOf('dress') < n.order.indexOf('top'), true)
  assert.equal(m.order.indexOf('dress') > m.order.indexOf('top'), true)
  const fabric = slotEdit(
    n,
    'top',
    {
      ...n.pieces.top,
      fabric: 'organza',
      opacity: 45,
      pattern: 'stars',
      neck: 'square',
      sleeve: 'short',
      fit: 'relaxed',
    },
    true,
  )
  const text = closetText(applyCloset(r, fabric))
  assert.match(text, /欧根纱/)
  assert.match(text, /45%.*完整遮盖/)
  assert.match(text, /方领/)
  assert.doesNotMatch(text, /圆环单肩衫/)
  assert.match(closetText(applyCloset(r, fabric), 'en'), /opaque lining/)
})
test('Custom text survives a full backup and SVG never contains user markup', () => {
  const c = emptyCloset()
  const p = customPiece('top', '测试上衣 <img onerror="alert()">', 'my top')
  p.note = '自定义针脚 <script>doBadStuff()</script>'
  p.noteEn = 'contrast embroidery'
  c.pieces.top = p
  c.pieces.shoes = pieceFor('f03')
  c.pieces.bottom = pieceFor('b12')
  c.locks = ['top']
  const r = changeCloset(fullRecipe(), c)
  assert.match(closetText(r), /自定义针脚/)
  assert.match(closetText(r, 'en'), /contrast embroidery/)
  assert.doesNotMatch(closetPreview(c), /onerror|script|<img/)
  r.edit = { lang: 'zh', positive: '有意保留的文字', negative: '' }
  const saved = snapshot(r, 'zh', '我的搭配')
  const restored = readSaved(JSON.parse(exportSaved([saved])))[0]
  assert.deepEqual(restored.recipe, r)
  assert.deepEqual(changeColor(restored.recipe, 'shoes', '红色').edit, undefined)
  assert.deepEqual(readRecipe(r), r)
  assert.deepEqual(readRecipe(fullRecipe()).closet, undefined)
  const shelf = saveSelection(freshShelf(), r.closet, '存下这套')
  assert.deepEqual(readShelf(JSON.parse(JSON.stringify(shelf))), shelf)
  const one = saveSelection(shelf, r.closet, '我的上装', 'top')
  assert.deepEqual(Object.keys(one.items[0].data.pieces), ['top'])
})
test('Malformed cross-slot keys, colors, references and controls fail closed', () => {
  for (const pieces of [
    { top: pieceFor('s03') },
    { badKey: pieceFor('t01') },
    { top: { ...pieceFor('t01'), color: 'url(http://test)' } },
    { top: { ...pieceFor('t01'), fabric: 'unknown' } },
    { top: { ...pieceFor('t01'), pattern: 'invalid' } },
    { top: { ...pieceFor('t01'), opacity: 1 } },
    { top: { ...pieceFor('t01'), id: 'custom' } },
  ]) {
    assert.throws(() => readCloset({ pieces }))
  }
  assert.throws(() => readCloset({ pieces: {}, order: ['top', 'top'] }))
  assert.throws(() => readCloset({ pieces: {}, locks: ['constructor'] }))
  assert.deepEqual(readCloset({ pieces: {} }).pieces, {})
})
test('Legacy outfits load without modifying source and remain portable without the pack', () => {
  const pack = catalog()
  const cards = importClosetPack(pack)
  const entries = pack.entries.filter((x) => x.kind === 'outfit')
  assert.equal(cards.filter((c) => c.full).length, entries.length)
  assert.ok(findCards(cards, '吊带 黑色').length >= 1)
  assert.ok(findCards(cards, 'lace').length >= 5)
  assert.ok(
    findCards(cards, '牛仔 宽松').every((c) => c.search.includes('牛仔') && c.search.includes('宽松')),
  )
  for (const e of entries) {
    const r = selectEntry(fullRecipe(), e)
    const before = JSON.stringify(r)
    const c = currentCloset(r)
    assert.equal(JSON.stringify(r), before)
    assert.ok(c.order.some((k) => c.pieces[k]))
    assert.ok(Object.values(c.pieces).every((p) => !!designFor(p).name))
    const next = wearPiece(r, 'shoes', 'f04')
    assert.match(closetText(next), /高跟/)
    assert.deepEqual(readRecipe(next), next, e.data.code)
    assert.doesNotMatch(closetPreview(next.closet), /undefined|NaN|javascript:/)
  }
})
test('Independent jewelry, bag, head and waist slots may be combined and saved', () => {
  let r = fullRecipe()
  for (const slot of accessorySlots) r = wearPiece(r, slot, closetPieces.find((d) => d.slot === slot).id)
  assert.equal(accessorySlots.length, 5)
  assert.ok(accessorySlots.every((k) => !!r.closet.pieces[k]))
  assert.match(closetText(r), /圆牌.*耳钉.*托特/)
  assert.deepEqual(readRecipe(r), r)
})

test('Search recognizes color, bilingual synonyms and specific garment families', () => {
  const cards = importClosetPack()
  const yes = (q, k) =>
    assert.ok(
      findCards(cards, q).some((c) => c.key === k),
      q + ' ' + k,
    )
  yes('黑色吊带', 't02')
  yes('white top', 't01')
  yes('cream tank', 't01')
  yes('半身裙', 'b37')
  yes('牛仔裤', 'b01')
  yes('长链', 'n26')
  assert.ok(
    !findCards(cards, 'red').some((c) => c.search.includes('tailored') && !/\breds?\b/.test(c.search)),
  )
  assert.doesNotThrow(() => findCards(cards, '[a+('))
  assert.doesNotThrow(() => findCards(cards, 'constructor'))
  assert.ok(!findCards(cards, '耳钉', '腰带与腰包').length)
})
test('Camera borders and overrides remove details that conflict with a selected design', () => {
  const cotton = { ...pieceFor('d01'), fabric: 'cotton', neck: 'square', sleeve: 'short' }
  assert.match(pieceText(cotton), /精梳棉.*方领.*短袖/)
  assert.doesNotMatch(pieceText(cotton), /吊带|缎裙|V领/)
  assert.doesNotMatch(pieceText(cotton, 'en'), /strap|satin|slip dress/)
  assert.doesNotMatch(pieceText({ ...pieceFor('b01'), fabric: 'linen' }), /牛仔/)
  assert.doesNotMatch(pieceText({ ...pieceFor('b01'), fabric: 'linen' }, 'en'), /jeans|denim/)
  for (const frame of [0, 2, 3]) {
    assert.doesNotMatch(pieceText(pieceFor('b01'), 'zh', frame), /鞋面|脚踝/)
    assert.doesNotMatch(pieceText(pieceFor('b01'), 'en', frame), /shoes|ankle/)
  }
  assert.match(pieceText(pieceFor('b01'), 'en', 1), /shoes/)
  assert.throws(() => readCloset({ pieces: { bottom: { ...pieceFor('b01'), neck: 'v' } } }))
  const changed = {
    ...pieceFor('t02'),
    neck: 'square',
    color: '#782435',
    fabric: 'chiffon',
    opacity: 45,
    fit: 'tailored',
  }
  assert.match(pieceText(changed), /细肩带吊带衫.*方领.*调节环/)
  assert.match(pieceText(changed, 'en'), /camisole.*square neck.*strap sliders/)
  assert.doesNotMatch(pieceText(changed), /荡领/)
  assert.doesNotMatch(pieceText(changed, 'en'), /cowl/)
  const named = customPiece('top', '酒红色缎面吊带', 'wine red satin camisole')
  assert.equal(named.color, '#782435')
  const tinted = { ...named, color: '#21232b' }
  assert.match(pieceText(tinted), /^墨黑缎面吊带/)
  assert.doesNotMatch(pieceText(tinted, 'en'), /wine red/)
  assert.equal(designFor(tinted).name, '酒红色缎面吊带')
  assert.match(pieceText(customPiece('bottom', '牛仔裤')), /牛仔裤/)
  const made = customPiece('top', '缎面吊带')
  assert.equal(made.fabric, 'satin')
  assert.equal(designFor(made).form, 'strap')
  assert.equal(designFor(customPiece('bag', '编织水桶包')).form, 'bucket')
})
test('A colored edit on an imported whole garment updates both swatches', () => {
  const whole = { ...customPiece('dress', '双拼连衣裙') }
  whole.source.lower = '#111111'
  const c = emptyCloset()
  c.pieces.dress = whole
  const first = applyCloset(fullRecipe(), c)
  assert.equal(first.custom.outfit.lower, '#111111')
  const second = changeColor(first, 'dress', '#101030')
  assert.equal(second.custom.outfit.lower, '#101030')
  assert.equal(second.custom.outfit.swatch, '#101030')
  assert.equal(first.custom.outfit.lower, '#111111')
})
