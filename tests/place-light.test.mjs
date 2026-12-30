import assert from 'node:assert/strict'
import test from 'node:test'
import { accentText, changeAccents } from '../src/accents.ts'
import { change, fromPreset, prompt, readRecipe } from '../src/engine.ts'
import { localDraft } from '../src/generation-draft.ts'
import { selectEntry } from '../src/packs.ts'
import { places, placeEntries } from '../src/places.ts'
import { compose } from '../src/stage.ts'
import { styleCards, useStyle } from '../src/styling.ts'
import { shotSettings, workflow } from '../tools/comfy-flow.mjs'

const frame = (recipe) => compose({ recipe }, { examples: [] }, 300)
const scene = (r) => prompt(r, 'sd').blocks.find((b) => b.name === '环境').text

test('all 180 saved locations retain their own light in bilingual text, SD and ComfyUI', () => {
  assert.equal(placeEntries.length, 180)
  for (const [i, entry] of placeEntries.entries()) {
    const p = places[i]
    const r = readRecipe(JSON.parse(JSON.stringify(selectEntry(fromPreset(0), entry))))
    const shot = frame(r)
    assert.ok(shot.text('zh').positive.includes(p.lightZh), p.code)
    assert.ok(shot.text('en').positive.includes(p.lightEn), p.code)
    assert.equal(shot.text('sd').look.setting, p.keywords + ', ' + p.lightEn, p.code)
    for (const lang of ['zh', 'sd']) {
      const { positive, negative } = localDraft(shot, lang)
      const graph = workflow(shotSettings({ checkpoint: 'fixture.safetensors', positive, negative }))
      assert.equal(graph['4'].inputs.text.split(p.lightEn).length, 2, p.code + ' ' + lang)
    }
    for (const edited of [
      change(r, { light: (p.ambient + 1) % 6 }),
      { ...r, environment: { source: 3 } },
    ]) {
      assert.ok(!scene(edited).includes(p.lightEn), p.code)
      assert.ok(!localDraft(frame(edited), 'zh').positive.includes(p.lightEn), p.code)
    }
  }
})

test('explicit lights, copied IDs and manual scene drafts take priority over location metadata', () => {
  const entry = placeEntries[0]
  const p = places[0]
  const r = selectEntry(fromPreset(0), entry)
  const style = styleCards.find((card) => card.kind === 'light' && card.base === p.ambient)
  const styled = useStyle(r, style)
  assert.ok(scene(styled).includes(style.keywords))
  const accented = changeAccents(r, { light: 'XL047' })
  assert.ok(scene(accented).includes(accentText(accented, 'light', 'sd')))
  const custom = selectEntry(fromPreset(0), {
    ...entry,
    source: 'import',
    data: { ...entry.data, zh: '另一处景色' },
  })
  for (const other of [styled, accented, custom]) assert.ok(!scene(other).includes(p.lightEn))
  for (const source of [p.keywords, scene(r)]) {
    const script = {
      lang: 'sd',
      source: { scene: source },
      edits: { scene: 'my own setting' },
      pins: [],
    }
    const edited = readRecipe({ ...r, script })
    assert.equal(scene(edited), 'my own setting')
    assert.ok(!localDraft(frame(edited), 'sd').positive.includes(p.lightEn))
  }
  const edit = { lang: 'sd', positive: 'manually chosen light', negative: 'other light' }
  assert.equal(localDraft(frame({ ...r, edit }), 'sd').positive, edit.positive)
})
