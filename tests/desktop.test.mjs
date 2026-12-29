import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtemp, rm, readFile, writeFile, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { local, comfyFlags, modelsYaml, groupsFor, install, binaries } from '../desktop/components.mjs'

const hash = (b) => createHash('sha256').update(b).digest('hex')
async function scratch(t) {
  const root = await mkdtemp(resolve(tmpdir(), 'fc-import-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  return root
}
function fixture(name, data = 'verify before rename') {
  return {
    kind: 'writer2',
    url: 'https://huggingface.co/fixture',
    path: name,
    size: Buffer.byteLength(data),
    sha256: hash(data),
  }
}
const log = () => {}
test('desktop launches one trusted local process at a time and supplies its shared model paths', () => {
  const dir = resolve('绘图 文件夹')
  for (const requested of [
    '../private.png',
    '..\\private.png',
    'D:\\xxx',
    '/tmp/data',
    '\\test',
    'service:ads',
  ])
    assert.throws(() => local(dir, requested))
  const opts = comfyFlags(dir, 18188, true)
  for (const arg of [
    '--cpu-vae',
    '--cache-none',
    '--reserve-vram',
    '--offline',
    '--disable-all-custom-nodes',
    '--disable-metadata',
    '--disable-auto-launch',
  ])
    assert.ok(opts.includes(arg), arg)
  assert.equal(opts[opts.indexOf('--listen') + 1], '127.0.0.1')
  assert.equal(opts[opts.indexOf('--port') + 1], '18188')
  assert.ok(!comfyFlags(dir, 18188).includes('--cpu-vae'))
  assert.match(modelsYaml, /loras: lcmlora/)
  assert.deepEqual(groupsFor('studio'), [])
  assert.deepEqual(groupsFor('writer'), ['writer2'])
  assert.ok(groupsFor('writer4').includes('writer4'))
  assert.ok(!groupsFor('full').includes('trial'))
  assert.ok(!groupsFor('download', true).includes('trial'))
  assert.ok(groupsFor('download').includes('trial'))
  for (const f of binaries) {
    assert.match(f.url, /^https:\/\//)
    assert.match(f.sha256, /^[a-f0-9]{64}$/)
    assert.ok(f.size > 100000)
  }
})
test('moving a 1.x installation copies only identical verified model contents', async (t) => {
  const dir = await scratch(t)
  const old = await scratch(t)
  const good = fixture('assets/ok')
  await mkdir(resolve(old, 'assets'))
  await writeFile(resolve(old, good.path), 'verify before rename')
  await writeFile(resolve(old, 'old.gguf'), 'different content')
  const bad = fixture('old.gguf')
  await writeFile(resolve(dir, bad.path), 'keep my files')
  await install(dir, [good, bad], { from: old, log })
  assert.equal(await readFile(resolve(dir, good.path), 'utf8'), 'verify before rename')
  assert.equal(await readFile(resolve(dir, bad.path), 'utf8'), 'keep my files')
  assert.equal(await readFile(resolve(old, bad.path), 'utf8'), 'different content')
})
test('model downloads resume verified ranges or replace an ignored range from byte zero', async (t) => {
  for (const partial of [true, false]) {
    const dir = await scratch(t),
      data = 'verify before rename',
      row = fixture('model')
    await writeFile(resolve(dir, 'model.fc-part'), data.slice(0, 5))
    let calls = 0
    const fetcher = async (url, opts) => {
      calls++
      assert.equal(opts.headers.Range, 'bytes=5-')
      return partial
        ? new Response(data.slice(5), { status: 206, headers: { 'content-range': 'bytes 5-19/20' } })
        : new Response(data)
    }
    await install(dir, [row], { fetcher, log, retryDelay: 1 })
    await install(dir, [row], { fetcher, log })
    assert.equal(calls, 1)
    assert.equal(await readFile(resolve(dir, 'model'), 'utf8'), data)
  }
})
test('a bad model, wrong range or insecure redirect cannot overwrite an existing file', async (t) => {
  for (const status of [200, 302, 206]) {
    const dir = await scratch(t)
    const path = resolve(dir, 'model')
    await writeFile(path, 'good')
    const fetcher = async () =>
      new Response('different data.....!', {
        status,
        headers: { location: 'http://invalid.local/', 'content-range': 'bytes 4-23/24' },
      })
    await assert.rejects(install(dir, [fixture('model')], { fetcher, retryDelay: 1, log }))
    assert.equal(await readFile(path, 'utf8'), 'good')
  }
})
