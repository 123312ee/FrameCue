import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { accents } from '../src/accents.ts'
import { drawing, studioJoints, thumbnail } from '../src/drawing.ts'
import { fromPreset, readCustom } from '../src/engine.ts'
import { contour } from '../src/illustration-contour.ts'

const cards = JSON.parse(readFileSync(new URL('../art/studio.json', import.meta.url))).entries
const artwork = (code) => readCustom(cards.find((c) => c.code === code))
const normalise = (svg) => svg.replaceAll(/art\d+/g, 'art')
function plate() {
  const r = fromPreset(0)
  Object.assign(r.parts, {
    frame: 1,
    build: 6,
    head: 2,
    torso: 1,
    face: 1,
    hair: 1,
    legs: 7,
    left: 11,
    right: 0,
    prop: 0,
    shoes: 2,
    hosiery: 8,
  })
  r.ratio = 0
  r.custom = { face: artwork('A08'), hair: artwork('H08'), outfit: artwork('N13') }
  r.accents = { accessory: 'XC406', furniture: 'XF013' }
  return r
}
function clean(svg) {
  assert.doesNotMatch(svg, /NaN|Infinity|undefined|<script|onload=|href=|foreignObject/)
  const ids = Array.from(svg.matchAll(/ id="([^"]+)"/g), (m) => m[1])
  assert.equal(new Set(ids).size, ids.length)
  for (const [, ref] of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(ref), ref)
}

test('crossed seat and the COCO export agree on the raised leg, supporting hand and edited gestures', () => {
  const r = plate()
  const j = studioJoints(r)
  assert.ok(j[13].x < j[12].x && j[12].x < j[9].x)
  assert.ok(j[13].y < j[10].y && j[12].y < j[9].y)
  assert.ok(Math.abs(j[13].x - 0.37) < 0.02 && Math.abs(j[13].y - 0.8) < 0.02)
  assert.ok(Math.abs(j[10].x - 0.51) < 0.02 && Math.abs(j[10].y - 0.88) < 0.02)
  assert.ok(Math.abs(j[4].x - j[12].x) < 0.03 && j[4].y < j[12].y)
  assert.ok(j[7].x > j[11].x && Math.abs(j[7].y - j[11].y) < 0.025)
  assert.match(drawing(r), /data-seat="bench"/)
  const before = thumbnail(r.parts)
  r.parts.left = 4
  r.parts.right = 10
  const changed = studioJoints(r)
  assert.ok(changed[4].y < changed[2].y)
  assert.ok(changed[7].x > changed[5].x + 0.2)
  assert.notEqual(before, thumbnail(r.parts))
})

test('off-shoulder straps, gathered sleeves and seated check follow the cut on a renamed card', () => {
  const r = plate()
  const original = drawing(r)
  clean(original)
  assert.match(original, /data-neck="off"/)
  assert.equal(original.match(/data-sleeve="puff"/g).length, 2)
  assert.match(original, /weave-check/)
  assert.match(original, /data-lower="skirt"/)
  assert.match(original, /clip-path="url\(#art\d+drape\)"/)
  r.custom.outfit.code = 'another-card'
  assert.equal(normalise(drawing(r)), normalise(original))
  r.custom.outfit.zh = r.custom.outfit.cutZh = '水平一字肩，蓬松小袖，宽裙摆'
  assert.doesNotMatch(drawing(r), /weave-check/)
  r.parts.legs = 0
  assert.doesNotMatch(drawing(r), /data-seat=/)
})

test('catalogue accessories are independent per drawing, crop-aware and never read as raw markup', () => {
  const r = plate()
  for (const a of accents.filter((a) => a.kind === 'accessory')) {
    r.accents.accessory = a.code
    r.parts.frame = 1
    const full = drawing(r)
    clean(full)
    assert.ok(full.includes('data-accessory="' + a.code + '"'), a.code)
    r.parts.frame = 3
    const close = drawing(r)
    assert.equal(close.includes('data-accessory="'), !a.hideClose, a.code)
    clean(close)
  }
  r.accents = { accessory: 'XC406" onload="alert(1)', furniture: 'XC406' }
  const malicious = drawing(r)
  clean(malicious)
  assert.doesNotMatch(malicious, /data-accessory=/)
  r.parts.frame = 1
  r.accents = { accessory: 'XC406' }
  clean(drawing(r) + drawing(r))
})

test('a continuous sleeve centres its cuff at the wrist for either arm and extreme bends', () => {
  const a = [-27, 123],
    b = [-66, 185]
  for (const c of [
    [-64, 250],
    [10, 191],
    [-82, 110],
    [-30, 92],
    [98, 149],
  ]) {
    const { outline, cuff } = contour(a, b, c, [14, 11, 8], [2, 1.4])
    assert.doesNotMatch(outline, /NaN|Infinity/)
    const [x, y] = cuff
      .match(/translate\(([^)]+)\)/)[1]
      .split(',')
      .map(Number)
    const angle = Math.atan2(a[0] - b[0], b[1] - a[1])
    assert.ok(Math.abs(a[0] + x * Math.cos(angle) - y * Math.sin(angle) - c[0]) < 0.01)
    assert.ok(Math.abs(a[1] + x * Math.sin(angle) + y * Math.cos(angle) - c[1]) < 0.01)
  }
})

test('tights have separate rendered patterns and boot shafts turn with the calf', () => {
  const r = plate()
  r.parts.legs = 2
  r.custom.outfit = artwork('V25')
  const views = new Set()
  for (let hosiery = 0; hosiery < 11; hosiery++) {
    r.parts.hosiery = hosiery
    const svg = drawing(r)
    clean(svg)
    views.add(normalise(svg))
    if (hosiery === 5) assert.match(svg, /fill="url\(#art\d+dots\)"/)
  }
  assert.equal(views.size, 11)
  r.parts.shoes = 8
  const svg = drawing(r)
  clean(svg)
  const [vx, vy, w, h] = svg
    .match(/viewBox="([^"]+)"/)[1]
    .split(' ')
    .map(Number)
  const points = studioJoints(r)
  const shafts = Array.from(
    svg.matchAll(
      /translate\(([-.\d]+) ([-.\d]+)\) rotate\(([-.\d]+)\)"><path d="M[-.\d]+ [-.\d]+Q0 [^"]+" fill="#784a35"/g,
    ),
    (m) => m.slice(1, 4).map(Number),
  )
  assert.equal(shafts.length, 2)
  for (const [i, [x, y, angle]] of shafts.entries()) {
    const knee = points[i ? 12 : 9],
      ankle = points[i ? 13 : 10]
    const turn = (Math.atan2(w * (knee.x - ankle.x), h * (ankle.y - knee.y)) * 180) / Math.PI
    assert.ok(Math.abs(knee.x * w + vx - x) < 1e-6)
    assert.ok(Math.abs(knee.y * h + vy - y) < 1e-6)
    assert.ok(Math.abs(turn - angle) < 1e-6)
  }
})

test('the six starter outfits and custom cuts respond to material and panel changes', () => {
  for (let i = 0; i < 6; i++) {
    const r = fromPreset(i)
    Object.assign(r.parts, { left: 1, right: 0, frame: 1, legs: 0, prop: 0 })
    for (const [fabric, motif] of [
      [1, 'voile'],
      [2, 'chiffon'],
      [3, 'lace'],
      [4, 'organza'],
      [5, 'mesh'],
    ]) {
      r.parts.fabric = fabric
      r.parts.cover = 1
      r.parts.panel = 0
      const svg = drawing(r)
      clean(svg)
      assert.ok(svg.includes('weave-' + motif), i + ' / ' + motif)
      r.parts.panel = 2
      const insert = drawing(r)
      clean(insert)
      assert.ok(insert.includes('weave-' + motif))
      assert.notEqual(normalise(insert), normalise(svg))
    }
  }
  const r = plate()
  Object.assign(r.parts, { fabric: 3, cover: 2, panel: 1 })
  // A lace sleeve insert leaves the dress's gingham and lined base intact.
  const svg = drawing(r)
  clean(svg)
  assert.match(svg, /weave-lace/)
  assert.match(svg, /weave-check/)
  for (const m of svg.matchAll(/<path [^>]+fill="url\(#art\d+(?:fabric|legs)\)"[^>]+>/g))
    assert.match(m[0], /opacity="1"/)
})
