import test from 'node:test'
import assert from 'node:assert/strict'
import { initialSurface, defaultLayout } from '../src/appearance.ts'
import { findTools } from '../src/tool-search.ts'

test('An appearance link previews only a known layout, ahead of the local preference and default', () => {
  assert.equal(initialSurface('', 'glass', 'classic'), 'glass')
  assert.equal(initialSurface('?ui=classic&x=2', 'glass', 'glass'), 'classic')
  assert.equal(initialSurface('?ui=glass', 'classic', null), 'glass')
  assert.equal(initialSurface('?ui=untrusted', 'invalid', 'glass'), 'glass')
  assert.equal(initialSurface('?ui=', 'invalid', 'untrusted'), 'classic')
  assert.equal(initialSurface('', null, null), 'classic')
  assert.deepEqual(defaultLayout('classic'), { left: 28, right: 28 })
  assert.deepEqual(defaultLayout('glass'), { left: 24, right: 25 })
})
test('Tool search maps Chinese and English intent to navigation, never to a destructive action', () => {
  const tools = findTools('')
  assert.equal(new Set(tools.map(([action]) => action)).size, tools.length)
  for (const [action, , title] of tools) {
    assert.ok(findTools(title).some(([found]) => action === found))
    assert.doesNotMatch(action, /^(?:random|delete|copy|apply|save|download|generate|send)(?:$|\/)/)
  }
  for (const [term, dest] of [
    ['换鞋', 'closet/shoes'],
    ['参考图反推', 'writer/caption'],
    ['调手势', 'pose3d/edit'],
    ['ＣｏｍｆｙＵＩ', 'comfy'],
    ['导出 骨架', 'pose3d'],
    [' dark　', 'preferences'],
    ['妆容', 'style-gallery/makeup'],
  ]) {
    assert.equal(findTools(term)[0]?.[0], dest)
  }
  assert.deepEqual(findTools('<script>'), [])
})
