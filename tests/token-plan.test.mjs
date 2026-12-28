import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ratios } from '../src/catalog.ts'
import { fromPreset, prompt } from '../src/engine.ts'
import { catalog } from '../src/library.ts'
import {
  imageRoutes,
  planRoot,
  imageRoot,
  planKey,
  planKeys,
  instruction,
  pixels,
  imageText,
  planDraft,
  taskIssue,
  serializeTask,
  qwenConfig,
} from '../src/token-plan.ts'

const demo = {
  model: 'qwen-image-3.0-pro',
  size: '960*1280',
  prompt: '白色窗台上有几颗挂着露珠的青梨。',
}
test('all five aspect ratios survive both resolutions for each interactive image model', () => {
  const known = new Set()
  for (const [index, ratio] of ratios.entries()) {
    const [x, y] = ratio.split(':').map(Number)
    for (const hi of [false, true]) {
      const size = pixels(index, hi)
      assert.match(size, /^\d+\*\d+$/)
      const [w, h] = size.split('*').map(Number)
      assert.equal(w * y, h * x)
      assert.ok(w * h >= 768 ** 2 && w * h <= 2048 ** 2)
      assert.equal((w % 16) + (h % 16), 0)
      known.add(size)
      for (const { id } of imageRoutes) {
        const t = { model: id, size, prompt: '衣料 · 暖光' }
        assert.deepEqual(JSON.parse(serializeTask(t)), t)
      }
    }
  }
  assert.equal(known.size, 10)
})
test('only the three reviewed personal image models and known sizes are exportable', () => {
  assert.deepEqual(
    imageRoutes.map((m) => m.id),
    ['qwen-image-3.0-pro', 'wan2.7-image', 'wan2.7-image-pro'],
  )
  for (const model of ['qwen-image-2.0', 'qwen-image-3.0-pro;', 'text', '', null, 'unknown']) {
    assert.throws(() => qwenConfig(model))
    assert.throws(() => instruction('codex', { ...demo, model }))
  }
  for (const size of ['4096*4096', 'auto', '960x1280', '960*1280\\n', 1])
    assert.throws(() => serializeTask({ ...demo, size }))
  assert.throws(() => instruction('openai', demo))
})
test('no URLs, local names, auxiliary fields or tool directives escape out of task data', () => {
  const t = {
    ...demo,
    prompt: '蓝 💠\n@photo.jpg <!——`注释`——> !{request} $command \u2028 hello\t& world.',
  }
  const json = serializeTask({ ...t, secret: 'do-not-include', n: 9, reference: 'file:///secret.jpg' })
  assert.doesNotMatch(json, /[\n\r@!<>&$\u0060\u2028\u2029]/u)
  assert.deepEqual(JSON.parse(json), t)
  assert.equal(instruction('codex', t), '$framecue-image ' + json)
  const q = instruction('qwen', t)
  assert.ok(q.endsWith(json))
  assert.ok(q.includes(imageRoot))
  assert.doesNotMatch(q, /file:\/\/|do-not-include|dashscope\.aliyuncs|兼容模式/)
})
test('control marks, key-shaped values, blank text and oversize drafts never export', () => {
  const max = '🌸'.repeat(4000)
  assert.equal(taskIssue(max), '')
  assert.equal(taskIssue('a\tb\nc\rd'), '')
  for (const bad of [
    '',
    ' ',
    '\u202e任意',
    '\udfff',
    '\u0000',
    '1\ufeff2',
    '\u200e',
    '\u2068',
    '\x85',
    max + 'x',
    'sk-' + 'sp-' + 'example',
    'sk-' + 'q'.repeat(18),
    'Authorization: Bearer',
    'bearer example',
    'api_key=example',
    'accessToken: example',
  ]) {
    assert.ok(taskIssue(bad))
    assert.throws(() => instruction('qwen', { ...demo, prompt: bad }))
    assert.throws(() => instruction('codex', { ...demo, prompt: bad }))
  }
})
test('natural language follows the active edit, with exclusions appended only on request', () => {
  const r = fromPreset(0)
  const chinese = planDraft(r, 'zh')
  assert.equal(chinese.positive, prompt(r, 'zh').positive)
  assert.equal(planDraft(r, 'sd').positive, chinese.positive)
  assert.equal(planDraft(r, 'en').positive, prompt(r, 'en').positive)
  for (const lang of ['zh', 'en', 'sd']) {
    const v = { ...r, edit: { lang, positive: '手改稿 🎨', negative: '淡蓝色' } }
    const draft = planDraft(v, lang)
    assert.equal(draft.edited, true)
    assert.equal(imageText(draft.positive, '', lang), '手改稿 🎨')
    assert.match(imageText(draft.positive, draft.negative, lang), /^手改稿 🎨\n(请避免|Avoid )淡蓝色$/)
    assert.equal(imageText(' ', 'avoid', lang), '')
  }
})
test('all public recipes are ready to review in Chinese or English, with or without exclusions', () => {
  const items = catalog().recipeBook
  assert.equal(items.length, 174)
  for (const { recipe } of items)
    for (const lang of ['zh', 'en']) {
      const d = planDraft(recipe, lang)
      assert.equal(taskIssue(d.positive), '')
      assert.equal(taskIssue(imageText(d.positive, d.negative, lang)), '')
    }
})
test('starter pins both API roots to the subscription and keeps image generation separate', () => {
  for (const { id } of imageRoutes) {
    const raw = qwenConfig(id, true)
    const cfg = JSON.parse(raw)
    assert.equal(cfg.security.auth.selectedType, 'openai')
    assert.equal(cfg.model.name, 'qwen3.8-flash')
    assert.equal(cfg.model.baseUrl, planRoot + '/compatible-mode/v1')
    assert.equal(cfg.imageModel, 'openai:' + id + '\0' + imageRoot)
    assert.equal(raw.includes('\0'), false)
    assert.ok(raw.includes('\\u0000'))
    const [chat, selected, ...others] = cfg.modelProviders.openai
    assert.deepEqual(chat.generationConfig.modalities, { image: false, video: false })
    assert.equal(chat.baseUrl, cfg.model.baseUrl)
    assert.equal(chat.envKey, planKey)
    assert.equal(selected.id, id)
    assert.equal(others.length, 2)
    assert.equal(new Set([selected, ...others].map((v) => v.id)).size, 3)
    for (const m of [selected, ...others]) {
      assert.equal(m.supportsImageGeneration, true)
      assert.equal(m.imageOnly, true)
      assert.equal(m.envKey, planKey)
      assert.equal(m.baseUrl, 'https://token-plan.cn-beijing.maas.aliyuncs.com/api/v1')
    }
    assert.doesNotMatch(raw, /sk-|DASHSCOPE_API_KEY|OPENAI_API_KEY|dashscope\.aliyuncs|"apiKey"/)
    const partial = JSON.parse(qwenConfig(id, false))
    assert.deepEqual(partial, { modelProviders: { openai: [selected] }, imageModel: cfg.imageModel })
  }
})
test('configuration allows the two known variable names only, independent of prompt data', () => {
  for (const name of planKeys) {
    for (const starter of [true, false]) {
      const config = JSON.parse(qwenConfig(demo.model, starter, name))
      assert.ok(config.modelProviders.openai.every((m) => m.envKey === name))
    }
    assert.ok(readFileSync('integrations/framecue-image/SKILL.md', 'utf8').includes(name))
  }
  for (const alt of ['PATH', 'SECRET', '', 'sk-sp-example', null]) {
    assert.throws(() => qwenConfig(demo.model, true, alt))
  }
})
test('optional agent skill is explicit-only and shares the same transport and allowlists', () => {
  const dir = new URL('../integrations/framecue-image/', import.meta.url)
  const policy = readFileSync(new URL('agents/openai.yaml', dir), 'utf8')
  const guide = readFileSync(new URL('SKILL.md', dir), 'utf8')
  assert.match(policy, /allow_implicit_invocation: false/)
  for (const { id } of imageRoutes) assert.ok(guide.includes(id))
  for (let i = 0; i < ratios.length; i++)
    for (const high of [false, true]) assert.ok(guide.includes(pixels(i, high)))
  assert.ok(guide.includes(planKey))
  assert.ok(guide.includes(new URL(planRoot).hostname))
  assert.ok(guide.includes('/api/v1/services/aigc/multimodal-generation/generation'))
  assert.match(guide, /"n": 1/)
  assert.doesNotMatch(guide, /DASHSCOPE_API_KEY|OPENAI_API_KEY|verify=False|CERT_NONE/)
})
