import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fromPreset, prompt, readCustom } from '../src/engine.ts'

const data = (name) => JSON.parse(readFileSync(new URL(`../art/${name}.json`, import.meta.url), 'utf8'))
const cards = data('studio').entries.filter((item) => item.file === 'editorial.webp')
const { outfit } = data('phrases')
const cuts = data('cuts')
const backs = data('backs')

test('each editorial outfit has one atlas cell and six concise renderer phrases', () => {
  const image = readFileSync(new URL('../assets/editorial.webp', import.meta.url))
  // The offline generator emits a single lossy VP8 frame without EXIF or ICC chunks.
  assert.equal(image.toString('ascii', 8, 16), 'WEBPVP8 ')
  assert.equal(image.readUInt32LE(4) + 8, image.length)
  assert.equal(image.readUInt16LE(26) & 0x3fff, 8 * 360)
  assert.equal(image.readUInt16LE(28) & 0x3fff, 6 * 480)
  assert.equal(cards.length, 48)
  assert.equal(new Set(cards.map((c) => c.index)).size, cards.length)
  for (const { code, index, cols, rows, aspect, kind } of cards) {
    assert.deepEqual([kind, cols, rows, aspect], ['outfit', 8, 6, 0.75])
    assert.ok(Number.isInteger(index) && index >= 0 && index < cols * rows)
    assert.equal(code, 'N' + String(index + 1).padStart(2, '0'))
    const lines = [outfit[code], ...cuts[code], ...backs[code]]
    assert.equal(lines.length, 6)
    for (const [index, line] of lines.entries()) {
      assert.match(line, /^[\x20-\x7e]+$/, code)
      assert.ok(line.trim().split(/\s+/).length <= [12, 10, 10, 10, 12, 10][index], code)
      if (/\b(lace|mesh|voile|chiffon|organza|tulle|sheer|gauze)\b/i.test(line))
        assert.match(line, /\b(opaque|lined)\b/i, code)
    }
    for (const i of [2, 3, 5]) assert.doesNotMatch(lines[i], /\b(skirt|trousers|shorts|hem|waist)\b/i)
    assert.notEqual(outfit[code], backs[code][0], code)
  }
})

test('editorial crops and rear views stay consistent as the fabric changes', () => {
  for (const c of cards) {
    const r = fromPreset(c.base)
    r.custom.outfit = readCustom(c)
    for (const view of ['front', 'back']) {
      r.custom.pose = { code: 'test-view', name: '试拍', zh: '站立', en: 'standing', view }
      for (const frame of [1, 3]) {
        for (const fabric of [0, 1, 2, 3, 4, 5]) {
          Object.assign(r.parts, {
            frame,
            fabric,
            cover: fabric ? 1 : 0,
            panel: 0,
            shoes: 9,
            hosiery: 7,
          })
          for (const lang of ['zh', 'en', 'sd']) {
            const text = prompt(r, lang).blocks[1].text
            const label = [c.code, lang, frame, view, fabric].join('/')
            if (lang !== 'zh') assert.doesNotMatch(text, /\p{Script=Han}/u, label)
            if (view === 'back')
              assert.doesNotMatch(text, /深V|前襟|胸前|\b(sweetheart|front|v-neck|cowl)\b/i, label)
            if (frame === 3)
              assert.doesNotMatch(
                text,
                /裤|裙摆|腰|臀|鞋|袜|膝|\b(skirt|hem|hips|shoes|waist|boots|shorts|trousers|feet|ankle|knee)\b/i,
                label,
              )
            if (view === 'front' && fabric > 0) {
              const cut = frame === 3 ? 'upperCut' : 'cut'
              const expected = c[cut + (lang === 'zh' ? 'Zh' : 'En')]
              assert.ok(text.toLowerCase().startsWith(expected.toLowerCase()), label)
            }
          }
        }
      }
    }
  }
})
