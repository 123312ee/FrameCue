import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import {
  checkShot,
  importWorkflow,
  kitModels,
  lcmPreset,
  maxPixels,
  presetSize,
  shotSettings,
  workflow,
} from '../tools/comfy-flow.mjs'
import { cleanPng, sampleProgress } from '../tools/comfy-server.mjs'
import { fixture, png } from './comfy-fixture.mjs'

const shot = (fields = {}) =>
  shotSettings({
    checkpoint: 'sdxl_mock.safetensors',
    positive: 'Sunrise on a mountain path',
    negative: 'watermark',
    seed: 0,
    ...fields,
  })
const submit = (settings = shot(), source = '', guide = '') => ({ shot: settings, source, guide })
const start = async (t, options = {}) => {
  const f = await fixture(options)
  t.after(f.close)
  return f
}
test('8 GB presets keep batch one with valid latent strides and preserve seed zero', () => {
  for (const family of ['sd15', 'draft', 'normal', 'detail']) {
    for (let ratio = 0.5; ratio <= 2; ratio += 0.01) {
      const [width, height] = presetSize(ratio, family)
      assert.ok(width * height <= maxPixels)
      assert.ok(Math.abs(width / height - ratio) < 0.06)
      checkShot(shot({ width, height }))
    }
  }
  const g = workflow(shot())
  assert.equal(g['9'].inputs.batch_size, 1)
  assert.equal(g['13'].inputs.seed, 0)
  assert.equal(g['13'].inputs.denoise, 1)
  assert.equal(g['14'].class_type, 'VAEDecodeTiled')
  assert.equal(g['19'].class_type, 'SaveImage')
  assert.deepEqual(g['19'].inputs.images, ['14', 0])
})
test('LCM preset requires all three known files; unrelated LoRAs are never auto-paired', () => {
  const checkpoint = 'Realistic_Vision_V6.0_NV_B1_fp16.safetensors'
  const kit = {
    checkpoint: ['sdxl_mock.safetensors', checkpoint],
    lora: ['other.safetensors', 'pytorch_lora_weights.safetensors', 'FrameCue-LCM15.safetensors'],
    vae: ['FrameCue-VAE.safetensors', 'diffusion_pytorch_model.safetensors'],
  }
  assert.equal(lcmPreset({ ...kit, checkpoint: ['sdxl_mock.safetensors'] }, 0.75), undefined)
  assert.equal(lcmPreset({ ...kit, lora: ['other.safetensors'] }, 0.75), undefined)
  assert.equal(lcmPreset({ ...kit, vae: [] }, 0.75), undefined)
  assert.equal(
    kitModels({
      ...kit,
      lora: ['data/pytorch_lora_weights.safetensors', 'another/pytorch_lora_weights.safetensors'],
    }).lora,
    '',
  )
  const preset = lcmPreset(kit, 0.75)
  assert.deepEqual(preset, {
    checkpoint,
    lora: 'FrameCue-LCM15.safetensors',
    vae: 'FrameCue-VAE.safetensors',
    loraWeight: 1,
    steps: 6,
    cfg: 1.5,
    sampler: 'lcm',
    scheduler: 'sgm_uniform',
    width: 480,
    height: 640,
    tiled: false,
  })
  const g = workflow(shot(preset))
  assert.equal(g['2'].inputs.strength_clip, 1)
  assert.equal(g['13'].inputs.scheduler, 'sgm_uniform')
  assert.equal(g['14'].class_type, 'VAEDecode')
  assert.deepEqual(g['14'].inputs.vae, ['3', 0])
})
test('bounded recipe validation rejects hidden text, paths, extra knobs and mismatched model lists', () => {
  const base = shot()
  for (const key of Object.keys(base)) {
    const value = { ...base }
    delete value[key]
    assert.throws(() => checkShot(value), Error, key)
  }
  for (const patch of [
    { width: 3200 },
    { width: 513 },
    { height: 0 },
    { width: 1200, height: 1024 },
    { cfg: NaN },
    { seed: -1 },
    { seed: Number.MAX_SAFE_INTEGER + 1 },
    { positive: ' ' },
    { negative: '\x00' },
    { positive: 'sk-123456789123456789' },
    { negative: '\u202eabc' },
    { positive: 'p'.repeat(12001) },
    { sampler: 'eval' },
    { scheduler: 'plugin' },
    { steps: 1.2 },
    { tiled: 1 },
    { strength: 3 },
    { mode: 'file' },
    { mode: null },
    { checkpoint: '../../etc/file' },
    { vae: 'a\\..\\file.ckpt' },
    { upscale: 'C:\\file' },
    { lora: '/x' },
    { lora: { name: 'file' } },
    { control: 'https://example.org' },
    { checkpoint: 'some/data/' },
    { checkpoint: 'x:\u0000bad' },
    { prompt: {} },
    { host: 'localhost' },
    { code: 1 },
    { batch_size: 7 },
    { filename: 'foo' },
  ])
    assert.throws(() => checkShot({ ...base, ...patch }), Error, JSON.stringify(patch).slice(0, 45))
  assert.throws(() => checkShot(base, { checkpoint: [] }), /本机未找到/)
})
test('API graph import remains a scalar reconstruction, not a graph relay', () => {
  const full = shot({
    lora: 'linen.safetensors',
    upscale: '2x.pth',
    control: 'pose.safetensors',
    guide: 'file',
    vae: 'vae.safetensors',
    mode: 'inpaint',
  })
  const g = workflow(full)
  assert.equal(g['12'].class_type, 'VAEEncodeForInpaint')
  assert.deepEqual(g['12'].inputs.mask, ['10', 1])
  assert.equal(g['15'].class_type, 'ImageCompositeMasked')
  assert.equal(g['18'].inputs.width, full.width * 2)
  assert.deepEqual(g['13'].inputs.positive, ['8', 0])
  assert.deepEqual(g['13'].inputs.negative, ['8', 1])
  assert.deepEqual(importWorkflow({ prompt: g }), full)
  g['10'].inputs.image = 'secret.png'
  g['19'].inputs.filename_prefix = '/custom'
  g['13'].inputs.unknown = 'payload'
  const rebuilt = workflow(importWorkflow(g))
  assert.doesNotMatch(JSON.stringify(rebuilt), /secret\.png|\/custom|payload/)
  assert.throws(() => importWorkflow({ ...g, 20: { class_type: 'Custom', inputs: {} } }), /不支持/)
  assert.throws(() => importWorkflow({ ...g, 20: g['13'] }), /单阶段/)
  assert.throws(() => importWorkflow({ nodes: [] }), /API/)
  assert.throws(() => workflow(full, { guide: '../../any.png' }), /参考图/)
  assert.throws(() => workflow(full, {}, '../../out'), /编号/)
  assert.deepEqual(importWorkflow(workflow(shot())), shot())
  assert.equal(workflow(shot({ mode: 'image' }))['12'].class_type, 'VAEEncodeTiled')
  assert.equal(workflow(shot({ mode: 'image', tiled: false }))['12'].class_type, 'VAEEncode')
})
test('PNG input/output checks validate size, alpha, checksums and remove embedded prompts', () => {
  const p = png(256, 320)
  assert.ok(p.includes('metadata'))
  const cleaned = cleanPng(p, 256, 320, true)
  assert.ok(!cleaned.includes('metadata'))
  assert.deepEqual(cleanPng(cleaned, 256, 320, true), cleaned)
  for (const q of [p.subarray(0, -1), Buffer.concat([p, p]), png(256, 320, false), png(256, 322)]) {
    assert.throws(() => cleanPng(q, 256, 320, true))
  }
  p[37] ^= 1
  assert.throws(() => cleanPng(p, 256, 320, true))
})
test('only a same-origin loopback application may reach a fixed ComfyUI address', async (t) => {
  const f = await start(t)
  for (const headers of [
    { Origin: 'https://invalid.example' },
    { Origin: 'null' },
    { 'X-FrameCue-Comfy': '0' },
    { 'Sec-Fetch-Site': 'cross-site' },
  ]) {
    assert.equal((await f.post('config', {}, headers)).status, 403)
  }
  assert.equal((await f.post('config', {}, { 'Content-Type': 'text/plain' })).status, 415)
  assert.equal((await f.post('config', { port: 9012 })).status, 400)
  assert.equal((await f.post('run', { ...submit(), graph: {} })).status, 400)
  assert.equal((await f.post('run', submit(shot(), 'url'))).status, 400)
  assert.equal((await f.post('output', { token: randomUUID() })).status, 404)
  assert.equal((await f.post('cancel', { token: 'unknown' })).status, 400)
  assert.equal((await f.post('queue')).status, 404)
  assert.equal(f.calls.length, 0)
  const cloud = await start(t, { host: '0.0.0.0' })
  assert.equal((await cloud.post('config')).status, 403)
  assert.equal(cloud.calls.length, 0)
})
test('bridge lifecycle lists models, validates them, tracks its own job and returns sanitized PNG only', async (t) => {
  const f = await start(t, { initial: 'pending' })
  const config = await (await f.post('config')).json()
  assert.ok(!JSON.stringify(config).includes('not-for-export'))
  assert.deepEqual(config.models.checkpoint, ['sdxl_mock.safetensors', 'sd15_mock.safetensors'])
  assert.equal((await f.post('run', submit(shot({ lora: 'missing.safetensors' })))).status, 400)
  assert.equal(f.prompts.length, 0)
  const response = await f.post('run', submit())
  assert.equal(response.status, 202)
  const job = await response.json()
  assert.notEqual(job.token, f.latest())
  assert.equal((await f.post('output', job)).status, 409)
  assert.equal((await f.post('release', job)).status, 409)
  const track = async () => (await f.post('track', job)).json()
  assert.equal((await track()).phase, 'pending')
  f.phases.set(f.latest(), 'running')
  assert.equal((await track()).phase, 'running')
  f.phases.set(f.latest(), 'done')
  assert.equal((await track()).phase, 'done')
  const image = await f.post('output', job)
  assert.equal(image.headers.get('Content-Type'), 'image/png')
  assert.ok(!Buffer.from(await image.arrayBuffer()).includes('metadata'))
  const foreign = randomUUID()
  f.phases.set(foreign, 'running')
  assert.equal((await (await f.post('release', job)).json()).released, false)
  assert.ok(!f.calls.some((c) => c.path === '/free'))
  f.phases.delete(foreign)
  assert.equal((await (await f.post('release', job)).json()).released, true)
  assert.deepEqual(f.calls.at(-1), {
    path: '/free',
    payload: { unload_models: true, free_memory: true },
  })
})
test('inpainting and pose controls use only client-bound, re-encoded PNG references', async (t) => {
  const f = await start(t)
  const s = shot({ width: 256, height: 256, mode: 'inpaint', control: 'pose.safetensors' })
  const source = png(256, 256).toString('base64'),
    guide = png(256, 256, false).toString('base64')
  assert.equal((await f.post('run', submit(s, guide, guide))).status, 400)
  assert.equal((await f.post('run', submit(s, source, ''))).status, 400)
  assert.equal(f.uploads.length, 0)
  assert.equal((await f.post('run', submit(s, source, guide))).status, 202)
  assert.equal(f.uploads.length, 2)
  for (const { name, raw } of f.uploads) {
    assert.match(name, /^framecue-[a-f\d-]+-(source|guide)\.png$/)
    assert.ok(!raw.includes('metadata'))
  }
  assert.equal(f.prompts[0][10].inputs.image, f.uploads[0].name)
  assert.equal(f.prompts[0][6].inputs.image, f.uploads[1].name)
})
test('cancel targets one ID; older engines never receive global interrupt or queue clear', async (t) => {
  for (const legacy of [true, false]) {
    for (const initial of ['pending', 'running']) {
      const f = await start(t, { initial, legacy })
      const other = randomUUID()
      f.phases.set(other, 'running')
      const own = await (await f.post('run', submit())).json()
      const id = f.latest()
      assert.equal((await f.post('cancel', { token: other })).status, 404)
      const result = await (await f.post('cancel', own)).json()
      assert.equal(result.cancelled, !legacy || initial === 'pending')
      assert.equal(f.phases.get(other), 'running')
      assert.ok(f.calls.some((c) => c.path === '/api/jobs/' + id + '/cancel'))
      assert.ok(!f.calls.some((c) => c.path === '/interrupt' || c.payload?.clear))
    }
  }
})
test('reject foreign history paths and convert private engine failures into actionable messages', async (t) => {
  const f = await start(t, { foreign: true })
  const job = await (await f.post('run', submit())).json()
  assert.equal((await f.post('track', job)).status, 502)
  assert.equal((await f.post('output', job)).status, 409)
  assert.ok(!f.calls.some((c) => c.path === '/view'))
  f.phases.set(f.latest(), 'failed')
  const reply = await (await f.post('track', job)).json()
  assert.match(reply.error, /显存不足.*最低分辨率.*Low-VRAM\.cmd/)
  assert.doesNotMatch(reply.error, /traceback|降低配置|512 档/)
})

test('known no-VAE jobs fail before the bridge reads or uploads any images', async (t) => {
  const f = await start(t, { kit: true })
  const settings = shot({
    checkpoint: 'Realistic_Vision_V6.0_NV_B1_fp16.safetensors',
    mode: 'image',
  })
  const res = await f.post('run', submit(settings, 'invalid-image'))
  assert.equal(res.status, 400)
  assert.match((await res.json()).error, /外置 VAE/)
  assert.equal(f.calls.length, 0)
  assert.equal(f.uploads.length, 0)
})

test('progress exposes only confirmed KSampler counts for this job', () => {
  const id = randomUUID()
  const event = (overrides) =>
    JSON.stringify({
      type: 'progress',
      data: {
        node: '13',
        prompt_id: id,
        value: 2,
        max: 6,
        private_url: 'never forwarded',
        ...overrides,
      },
    })
  assert.deepEqual(sampleProgress(event({}), id), { current: 2, total: 6 })
  for (const d of [
    { node: 14 },
    { max: 0 },
    { value: 7 },
    { max: 81 },
    { value: -1 },
    { prompt_id: randomUUID() },
  ])
    assert.equal(sampleProgress(event(d), id), undefined)
  assert.equal(sampleProgress('malformed', id), undefined)
  assert.equal(sampleProgress(new ArrayBuffer(24), id), undefined)
})

test('one-click preview enables the bundled OpenPose model only for the matching SD1.5 kit', async () => {
  const { previewPoseModel } = await import('../tools/comfy-flow.mjs')
  const checkpoint = 'Realistic_Vision_V6.0_NV_B1_fp16.safetensors'
  const models = {
    checkpoint: [checkpoint],
    control: ['diffusion_pytorch_model.fp16.safetensors'],
    lora: [],
    vae: [],
  }
  assert.equal(previewPoseModel(models, checkpoint), models.control[0])
  assert.equal(previewPoseModel(models, 'genericXL.safetensors'), '')
  assert.equal(
    previewPoseModel(
      { ...models, control: ['depth/diffusion_pytorch_model.fp16.safetensors'] },
      checkpoint,
    ),
    '',
  )
  assert.equal(
    previewPoseModel({ ...models, control: ['FrameCue-OpenPose.safetensors'] }, checkpoint),
    'FrameCue-OpenPose.safetensors',
  )
})
