import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { copyFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import test from 'node:test'

test(
  'serve streams complete archives, resumes one range, and handles invalid ranges',
  { timeout: 15_000 },
  async (t) => {
    const root = await mkdtemp(join(tmpdir(), 'framecue-download-'))
    t.after(() => rm(root, { recursive: true, force: true }))
    await mkdir(join(root, 'tools'))
    await mkdir(join(root, 'dist'))
    for (const name of [
      'serve.mjs',
      'collection-files.mjs',
      'writer.mjs',
      'comfy-server.mjs',
      'comfy-flow.mjs',
    ])
      await copyFile(new URL('../tools/' + name, import.meta.url), join(root, 'tools', name))
    const source = Buffer.from('abcdefghijklmnopqrstuvwxyz')
    await writeFile(join(root, 'dist/FrameCue.zip'), source)
    await writeFile(join(root, 'dist/index.html'), '<!doctype html>')
    const worker = spawn(process.execPath, ['tools/serve.mjs', '--port', '0', '--host', '127.0.0.1'], {
      cwd: root,
      stdio: ['ignore', 'pipe', 'inherit'],
    })
    const done = once(worker, 'exit')
    t.after(async () => {
      worker.kill()
      await done
    })
    const lines = createInterface({ input: worker.stdout })
    const [line] = await once(lines, 'line')
    const origin = line.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0]
    assert.ok(origin)
    const get = (range, extra = {}, method = 'GET') =>
      fetch(origin + '/FrameCue.zip', {
        method,
        headers: { ...(range ? { Range: range } : {}), ...extra },
      })
    const head = await get(null, {}, 'HEAD')
    assert.equal(head.status, 200)
    assert.equal(head.headers.get('content-length'), '26')
    assert.equal(head.headers.get('accept-ranges'), 'bytes')
    assert.equal(head.headers.get('content-disposition'), 'attachment')
    assert.equal(await head.text(), '')
    const stamp = head.headers.get('last-modified')
    assert.ok(stamp)
    for (const [range, expected] of [
      ['bytes=0-4', 'abcde'],
      ['bytes=23-', 'xyz'],
      ['bytes=23-400', 'xyz'],
      ['bytes=-5', 'vwxyz'],
      ['bytes=-90', source.toString()],
    ]) {
      const part = await get(range, { 'If-Range': stamp })
      assert.equal(part.status, 206)
      const start = source.indexOf(expected)
      assert.equal(part.headers.get('content-range'), `bytes ${start}-${start + expected.length - 1}/26`)
      assert.equal(part.headers.get('content-length'), String(expected.length))
      assert.equal(await part.text(), expected)
    }
    for (const range of ['bytes=400-500', 'bytes=5-2', 'bytes=-0']) {
      const inv = await get(range)
      assert.equal(inv.status, 416)
      assert.equal(inv.headers.get('content-range'), 'bytes */26')
      assert.equal(await inv.text(), '')
    }
    for (const response of [
      await get(),
      await get('bytes=0-5', { 'If-Range': 'Mon, 13 Mar 2000 11:31:20 GMT' }),
      await get('bytes=0-1,4-6'),
    ]) {
      assert.equal(response.status, 200)
      assert.equal(await response.text(), source.toString())
    }
    const page = await fetch(origin + '/')
    assert.equal(await page.text(), '<!doctype html>')
    assert.equal((await fetch(origin + '/tools/serve.mjs')).status, 404)
  },
)
