import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { mkdtemp, mkdir, copyFile, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import binaries from '../desktop/binaries.json' with { type: 'json' }
import lock from '../renderer/models.lock.json' with { type: 'json' }
import {
  checkShot,
  kitModels,
  lcmPreset,
  previewPoseModel,
  shotSettings,
  workflow,
} from '../tools/comfy-flow.mjs'

// Run the actual launcher against the shipped inventory layout, with tiny stand-ins
// for the model bytes. Never start a GPU process or contact a download host.
async function portable(t) {
  const root = await mkdtemp(join(tmpdir(), 'framecue-portable-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const write = async (path, data = 'fixture') => {
    const file = join(root, path)
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, data)
  }
  const stub = async (file, path) => {
    const bytes = Buffer.from('stub ' + path)
    file.size = bytes.length
    file.sha256 = createHash('sha256').update(bytes).digest('hex')
    await write(path, bytes)
  }
  for (const name of ['launch.mjs', 'components.mjs'])
    await copyFile(new URL('../desktop/' + name, import.meta.url), join(root, name))
  const weights = structuredClone(lock)
  const files = structuredClone(binaries)
  for (const file of files) await stub(file, file.path)
  for (const group of weights)
    for (const row of group.files) await stub(row, 'weights/' + group.folder + '/' + row.name)
  await write('binaries.json', JSON.stringify(files))
  await write('service/renderer/models.lock.json', JSON.stringify(weights))
  const writer = ['llama-server.exe', 'llama-server-impl.dll'].map((name) => ({ name }))
  for (const file of writer) await stub(file, 'runtime/writer/' + file.name)
  await write('runtime/writer-lock.json', JSON.stringify(writer))
  const run = (...args) =>
    spawnSync(process.execPath, ['launch.mjs', ...args], {
      cwd: root,
      env: {
        SystemRoot: process.env.SystemRoot,
        FC_WRITER: join(root, 'runtime/writer/llama-server.exe'),
      },
      encoding: 'utf8',
      timeout: 10000,
    })
  return { root, write, run }
}

test('a missing UI package fails before model checks or server startup, with separate upgrade checks', async (t) => {
  const { write, run } = await portable(t)
  for (const mode of ['studio', 'verify', 'full', 'low']) {
    const res = run(mode)
    assert.equal(res.status, 1)
    assert.match(res.stderr, /index\.html.*FrameCue-Windows-ui\.zip.*FrameCue-Windows-kit\.zip/)
    assert.doesNotMatch(res.stdout, /校验完成/)
  }
  for (const name of ['index.html', 'app.js', 'app.css']) await write('service/dist/' + name)
  assert.equal(run('verify').status, 0)
  assert.match(run('verify', '--core').stderr, /core\.html.*并行升级包/)
  for (const ext of ['html', 'js', 'css']) await write('service/dist/core.' + ext)
  assert.match(run('verify', '--core').stderr, /assets\/atelier.png.*2\.0/)
  for (const path of ['assets/atelier.png', 'vision/pose.task', 'vision/matte.tflite'])
    await write('service/dist/' + path)
  await write('service/dist/app.js', '')
  assert.match(run('verify').stderr, /app\.js/)
  assert.equal(run('verify', '--core').status, 0)
})

test('Verify distinguishes missing runtime, damaged GPU extraction and missing model files', async (t) => {
  const { root, write, run } = await portable(t)
  for (const name of ['index.html', 'app.js', 'app.css']) await write('service/dist/' + name)
  await rm(join(root, 'runtime/writer/llama-server.exe'))
  await write('runtime/gpu/python_embeded/python.exe')
  await write('runtime/gpu/ComfyUI/main.py')
  await rm(join(root, binaries.find((row) => row.kind === 'writer2').path))
  const res = run('verify')
  assert.equal(res.status, 1)
  assert.match(res.stderr, /重新解压程序包.*gpu.*Download-Models\.cmd/)
  assert.doesNotMatch(res.stdout, /校验完成/)
})

const model = (folder) =>
  lock.find((x) => x.folder === folder).files.find((f) => f.name.endsWith('.safetensors')).name
const kit = {
  checkpoint: [model('rv')],
  vae: [model('vae')],
  lora: [model('lcmlora')],
  control: [model('control')],
}
const shot = (settings) => shotSettings({ positive: 'studio portrait', ...settings })

test('the shipped files form a valid 480 × 640 LCM graph with separate VAE and pose control', () => {
  const fast = lcmPreset(kit, 0.75)
  const control = previewPoseModel(kit, fast.checkpoint)
  assert.equal(control, model('control'))
  const graph = workflow(checkShot(shot({ ...fast, control, mode: 'image' }), kit))
  assert.equal(graph['2'].inputs.lora_name, model('lcmlora'))
  assert.equal(graph['3'].inputs.vae_name, model('vae'))
  for (const id of [8, 12, 14]) assert.deepEqual(graph[id].inputs.vae, ['3', 0])
  assert.deepEqual([graph['11'].inputs.width, graph['11'].inputs.height], [480, 640])
  assert.equal(graph['13'].inputs.sampler_name, 'lcm')
})

test('known no-VAE checkpoints require a VAE but other checkpoints and explicit external VAE choices still work', () => {
  const missing = { ...kit, vae: [] }
  const selection = kitModels(missing)
  assert.equal(selection.lora, '')
  assert.equal(lcmPreset(missing, 0.75), undefined)
  assert.throws(() => checkShot(shot(selection), missing), /外置 VAE/)
  assert.throws(() => workflow(shot({ checkpoint: 'sd15\\' + model('rv').toUpperCase() })), /外置 VAE/)
  const own = workflow(shot({ checkpoint: 'personal/my-checkpoint.safetensors' }))
  assert.deepEqual(own['14'].inputs.vae, ['1', 2])
  const explicit = workflow(shot({ ...selection, vae: 'personal/vae.safetensors' }))
  assert.deepEqual(explicit['14'].inputs.vae, ['3', 0])
  assert.throws(
    () =>
      workflow(
        shot({ checkpoint: 'custom.ckpt', control: 'FrameCue-OpenPose.safetensors', guide: 'depth' }),
      ),
    /骨架图/,
  )
})

test('generic SDXL filenames do not auto-pair with SD 1.5, while named subfolder aliases remain compatible', () => {
  const other = {
    ...kit,
    vae: ['other/SDXL/' + model('vae')],
    lora: ['other\\SDXL\\' + model('lcmlora')],
  }
  assert.equal(kitModels(other).vae, '')
  assert.equal(kitModels({ ...other, vae: kit.vae }).lora, '')
  assert.equal(lcmPreset(other, 0.75), undefined)
  const aliases = {
    ...kit,
    vae: ['my/FrameCue-VAE.safetensors'],
    lora: ['my/FrameCue-LCM15.safetensors'],
  }
  assert.equal(lcmPreset(aliases, 0.75).lora, aliases.lora[0])
})
