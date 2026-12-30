import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ratios } from '../src/catalog.ts'
import { localTags } from '../src/direction.ts'
import { exportSaved, fromPreset, readSaved } from '../src/engine.ts'
import { imageDraft, localDraft } from '../src/generation-draft.ts'
import { frameSize } from '../src/saved-view.ts'
import { compose } from '../src/stage.ts'
import { imageText, instruction, pixels, serializeTask } from '../src/token-plan.ts'
import { shotSettings, workflow } from '../tools/comfy-flow.mjs'

const pack = { examples: [] }
const view = { yaw: -22, pitch: 9, zoom: 1.08, panX: 0.03, panY: -0.02, upper: false }
const languages = ['zh', 'en', 'sd']

function freeFrame(width, height, changes = {}) {
  const recipe = { ...fromPreset(0), ...changes }
  const orbit = { width, height, view, follow: false, references: false }
  const file = exportSaved([{ title: 'Free view', recipe, orbit }])
  return compose(readSaved(JSON.parse(file))[0], pack, 300)
}

test('both image sizes and the generated camera cue use the original saved grid at any preview scale', () => {
  for (const [index, label] of ratios.entries()) {
    const { w, h } = frameSize(...label.split(':').map(Number))
    const frame = freeFrame(w, h, { ratio: (index + 1) % ratios.length })
    for (const lang of languages) {
      const { sizes, prompt, notice } = imageDraft(frame, lang)
      assert.deepEqual(sizes, [pixels(index, false), pixels(index, true)])
      assert.ok(prompt.includes(label + (lang === 'zh' ? ' 画幅' : ' aspect ratio')))
      assert.doesNotMatch(notice, /最接近/)
      for (const size of sizes) {
        const task = { model: 'qwen-image-3.0-pro', size, prompt }
        const json = serializeTask(task)
        assert.deepEqual(JSON.parse(json), task)
        assert.ok(instruction('qwen', task).endsWith(json))
        assert.ok(instruction('codex', task).endsWith(json))
      }
    }
  }
})

test('an unsupported grid is disclosed and only the generated ratio changes', () => {
  const frame = freeFrame(1800, 1029, { note: '保留 75:43 的编号' })
  const before = frame.text('zh').positive
  const { prompt, sizes, notice } = imageDraft(frame, 'zh')
  assert.deepEqual(sizes, ['1344*896', '2400*1600'])
  assert.match(notice, /1800 × 1029 像素.*最接近.*3:2.*边缘/)
  assert.match(prompt, /3:2 画幅/)
  assert.match(prompt, /保留 75:43 的编号/)
  assert.equal(frame.text('zh').positive, before)
  const edit = { lang: 'zh', positive: '保留我写的 4:5 画幅', negative: '无文字' }
  const manual = imageDraft(freeFrame(1800, 1029, { edit }), 'zh')
  assert.equal(manual.prompt, imageText(edit.positive, edit.negative, 'zh'))
  assert.match(manual.notice, /手改稿.*核对/)
})

test('Chinese automatic ComfyUI input uses the visible pose without a hidden SD edit', () => {
  const edit = { lang: 'sd', positive: 'orange robot', negative: 'red dress' }
  const frame = freeFrame(1800, 1200, { edit })
  assert.equal(frame.text('zh').edited, false)
  const { positive, negative, notice } = localDraft(frame, 'zh')
  const expected = freeFrame(1800, 1200).text('sd')
  const graph = workflow(shotSettings({ checkpoint: 'fixture.safetensors', positive, negative }))
  assert.equal(graph['4'].inputs.text, localTags(expected))
  assert.equal(graph['5'].inputs.text, expected.negative)
  assert.doesNotMatch(positive + negative, /orange robot|red dress/)
  assert.match(notice, /重组.*SD 手改稿.*未使用/)
  assert.deepEqual(frame.work.recipe.edit, edit)
  const manual = localDraft(frame, 'sd')
  assert.equal(manual.positive, edit.positive)
  assert.equal(manual.negative, edit.negative)
})

test('standard frames preserve active edits, automatic English and prioritized SD tags', () => {
  const recipe = fromPreset(0)
  const auto = compose({ recipe }, pack)
  const sd = auto.text('sd')
  for (const lang of languages) {
    const text = auto.text(lang)
    const image = imageDraft(auto, lang)
    assert.equal(image.prompt, imageText(text.positive, text.negative, lang))
    assert.deepEqual(image.sizes, ['960*1280', '1728*2304'])
    assert.equal(image.notice, '')
    const local = localDraft(auto, lang)
    assert.equal(local.positive, lang === 'en' ? text.positive : localTags(sd))
    assert.equal(local.negative, lang === 'en' ? text.negative : sd.negative)
    const edit = { lang, positive: 'chosen text ' + lang, negative: 'avoid this' }
    const manual = localDraft(compose({ recipe: { ...recipe, edit } }, pack), lang)
    assert.equal(manual.positive, edit.positive)
    assert.equal(manual.negative, edit.negative)
  }
})
