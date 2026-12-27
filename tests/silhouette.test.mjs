import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readManifest, selectLook } from '../src/packs.ts'
import { fromPreset, readCustom } from '../src/engine.ts'
import { drawing, studioJoints } from '../src/drawing.ts'
import { hosieryColor, shoeAtAnkle } from '../src/finishing.ts'

const data = JSON.parse(readFileSync(new URL('../art/studio.json', import.meta.url)))
const cards = data.entries.filter((c) => c.kind === 'outfit' && /^[VWL]\d\d$/.test(c.code))
function recipe(code, patch = {}) {
  const r = fromPreset(0)
  r.custom.outfit = readCustom(cards.find((c) => c.code === code))
  Object.assign(
    r.parts,
    { frame: 1, torso: 0, left: 0, right: 0, build: 0, legs: 0, angle: 0, prop: 0 },
    patch,
  )
  return r
}
const draw = (code, patch) => drawing(recipe(code, patch))

function validSvg(svg, code) {
  assert.doesNotMatch(svg, /NaN|Infinity|undefined|<script|onload=/, code)
  const ids = [...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1])
  assert.equal(new Set(ids).size, ids.length, code)
  for (const [, name] of svg.matchAll(/url\(#([^)]+)\)/g))
    assert.ok(ids.includes(name), code + ' missing ' + name)
}

test('one shoulder, camisole straps, halter and off-shoulder necklines use distinct cuts', () => {
  for (const [code, neck, sleeve, n] of [
    ['V25', 'one', '', 0],
    ['V29', 'one', 'long', 1],
    ['V03', 'straps', '', 0],
    ['V24', 'halter', '', 0],
    ['V18', 'off', 'puff', 2],
    ['V30', 'off', 'bell', 2],
    ['W28', 'square', 'lantern', 2],
    ['W41', 'stand', 'elbow', 2],
    ['W40', 'lapel', 'long', 2],
  ]) {
    const svg = draw(code)
    assert.ok(svg.includes('data-neck="' + neck + '"'), code)
    assert.deepEqual(
      [...svg.matchAll(/data-sleeve="([^"]+)"/g)].map((m) => m[1]),
      Array(n).fill(sleeve),
      code,
    )
  }
  // A single sleeve joins the same raised shoulder as the top of the neckline.
  assert.match(draw('V29'), /data-sleeve="long"><g transform="translate\(44 127\)/)
  assert.match(draw('V25'), /M-44 14Q-4 12 25 -10/)
  assert.match(draw('V22'), /M-25 15L-26 -8M-32 16L-33 -5/)
})

test('skirt paths end above, at or below the knees, and shorten on a seat', () => {
  const hem = (code, legs = 0) => {
    const svg = draw(code, { legs })
    const path = svg.match(/data-lower="(?:skirt|skort)" data-hem="[^"]+"><path d="([^"]+)"/)?.[1]
    assert.ok(path, code)
    return Number(path.match(/,([\d.]+)Q[\d.-]+ [\d.]+ [\d.-]+,[\d.]+[CQ]/)?.[1])
  }
  const short = hem('V25'),
    knee = hem('W11'),
    midi = hem('V29'),
    ankle = hem('V26')
  assert.ok(
    short > 280 &&
      short < 330 &&
      knee > 340 &&
      knee < 370 &&
      midi > 375 &&
      midi < 420 &&
      ankle > 440 &&
      ankle < 470,
  )
  assert.equal(hem('V03'), short)
  assert.equal(hem('W19'), short)
  for (const code of ['W34', 'W38', 'L09']) assert.equal(hem(code), ankle)
  for (const legs of [5, 6, 7]) {
    assert.ok(hem('V25', legs) < short)
    assert.ok(hem('V26', legs) > hem('V25', legs))
    assert.ok(hem('V26', legs) < 400)
  }
})

test('shorts, cropped and long trousers have separate legs, while a skort has a single pleated hem', () => {
  for (const [code, shape, hem] of [
    ['V18', 'shorts', 'short'],
    ['V22', 'shorts', 'short'],
    ['W05', 'shorts', 'bermuda'],
    ['W16', 'trousers', 'calf'],
    ['W40', 'trousers', 'ankle'],
    ['L06', 'trousers', 'ankle'],
  ]) {
    const svg = draw(code, { shoes: 2 })
    assert.ok(svg.includes('data-lower="' + shape + '" data-hem="' + hem + '"'), code)
    for (const i of [0, 1]) assert.ok(svg.includes('data-leg="' + i + '"'), code)
    assert.equal(svg.split(shoeAtAnkle(2)).length, 3)
    if (shape === 'trousers') {
      // The lower leg continues underneath the cuff to each shoe.
      for (const ankle of ['-39 471', '30 472']) assert.ok(svg.includes('translate(' + ankle + ')'))
      assert.match(
        svg,
        /translate\(-[\d.]+ (?:401|454)\.\d+\) rotate\([^)]+\)"><path [^>]+fill="url\(#art\d+skin\)"/,
      )
    }
  }
  assert.doesNotMatch(draw('W19'), /data-leg=/)
  assert.ok(draw('V25', { hosiery: 1 }).includes(hosieryColor(1)))
  assert.match(draw('W19', { hosiery: 10 }), /#2c4660/)
})

test('the upper garment follows both shoulder joints through all torso and build combinations', () => {
  for (let torso = 0; torso < 6; torso++)
    for (let build = 0; build < 4; build++) {
      const r = recipe('V25', { torso, build, left: 9, right: 10 })
      const svg = drawing(r)
      const [a, b, , , tx, ty] = svg
        .match(/data-neck="one"><g transform="matrix\(([^)]+)\)/)[1]
        .split(' ')
        .map(Number)
      const [x, y, w, h] = svg
        .match(/viewBox="([^"]+)"/)[1]
        .split(' ')
        .map(Number)
      const joints = studioJoints(r)
      for (const [u, index] of [
        [-44, 2],
        [44, 5],
      ]) {
        assert.ok(Math.abs(tx + a * u - (x + joints[index].x * w)) < 1e-8)
        assert.ok(Math.abs(ty + b * u - (y + joints[index].y * h)) < 1e-8)
      }
    }
})

test('material overlays never replace the opaque foundation or the racket mesh', () => {
  const weaves = new Set()
  for (let fabric = 1; fabric <= 5; fabric++)
    for (let cover = 1; cover <= 3; cover++) {
      const svg = draw('V25', { fabric, cover, left: 6, prop: 3 })
      validSvg(svg, 'V25')
      assert.match(svg, /fill="url\(#art\d+mesh\)"/)
      const name = svg.match(/id="art\d+weave-([^"]+)"/)?.[1]
      assert.ok(name)
      weaves.add(name)
      for (const layer of ['fabric', 'legs']) {
        const fills = [...svg.matchAll(/<path [^>]+fill="url\(#art\d+(fabric|legs)\)"[^>]+>/g)].filter(
          (m) => m[1] === layer,
        )
        assert.ok(fills.length)
        for (const [tag] of fills) assert.match(tag, /opacity="1"/)
      }
    }
  assert.equal(weaves.size, 5)
  const r = recipe('V22', { fabric: 5, cover: 2, panel: 1 })
  assert.match(drawing(r), /weave-mesh/)
  r.custom.outfit = readCustom({
    ...r.custom.outfit,
    zh: '<script>bad()</script>',
    name: '" onload="alert(1)',
  })
  validSvg(drawing(r), 'import')
})

test('the public looks render with independent SVG references and unchanged pose exports', () => {
  const pack = readManifest(data)
  for (const look of pack.looks) {
    const r = selectLook(fromPreset(0), look)
    const before = structuredClone(r)
    validSvg(drawing(r), look.outfit.data.code)
    validSvg(drawing(r, true), look.outfit.data.code)
    assert.deepEqual(r, before)
    const joints = studioJoints(r)
    delete r.custom.outfit
    assert.deepEqual(studioJoints(r), joints)
  }
  for (let legs = 0; legs < 10; legs++)
    for (const code of ['V25', 'V29', 'W16', 'V18', 'V30', 'W38']) {
      validSvg(draw(code, { legs, build: legs % 4, torso: legs % 6 }), code)
    }
})
