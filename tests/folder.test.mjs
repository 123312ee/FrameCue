import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { unzipSync } from 'fflate'
import { folderZip, packFolder, prepareGroups } from '../tools/folder.mjs'
import { notices } from '../tools/notices.mjs'

test('offline resources round-trip as inert strings and cannot inject an album caption', async () => {
  const unsafe = Buffer.from(JSON.stringify({ title: '夏天 </script><script>fake()</script>' }))
  const input = new Map([
    ['assets/hello.jpg', Buffer.from([0, 1, 2, 3])],
    ['collection/manifest.json', unsafe],
    ['collection/a/b.png', Buffer.from([137, 80, 78, 71])],
    ['vision/graph.wasm', Buffer.from([0, 97, 115, 109])],
  ])
  const chunks = new Map()
  const result = await prepareGroups(input, (key, js) => chunks.set(key, Buffer.from(js)), 16)
  assert.equal(chunks.size, 3)
  const found = new Map()
  for (const [chunk, files] of result) {
    const js = chunks.get(chunk)
    assert.ok(chunk.includes(createHash('sha256').update(js).digest('hex').slice(0, 20)))
    const s = js.toString()
    assert.doesNotMatch(s, /fake|<script|manifest\.json/)
    const match = /^document\.currentScript\.frameCueData=(\[.+\]);\n$/.exec(s)
    assert.ok(match)
    const parts = JSON.parse(match[1])
    assert.equal(files.length, parts.length)
    for (const [i, [path, size]] of files.entries()) {
      assert.equal(parts[i].length, size)
      found.set(path, Buffer.from(parts[i], 'base64'))
    }
  }
  assert.deepEqual(found, input)
})

test('folder builds refuse untrusted paths, duplicate names, empty input and unsafe destinations', async () => {
  const item = (key) => [key, Buffer.from('tiny')]
  for (const path of [
    '../secret',
    'assets/x/../x.png',
    'collection/a</script>.png',
    'assets/a"b.jpg',
    'other/a.jpg',
    'collection/a\\\\b.png',
    '/x.png',
  ]) {
    await assert.rejects(prepareGroups([item(path)], assert.fail), /Invalid or duplicate/)
  }
  await assert.rejects(prepareGroups([], assert.fail), /Missing offline/)
  await assert.rejects(
    prepareGroups([item('assets/x.png'), item('assets/x.png')], assert.fail),
    /duplicate/,
  )
  await assert.rejects(packFolder('docs/sample.zip'), /outside public/)
  await assert.rejects(packFolder('my-pack.zip', 'personal.zip'), /outside this project/)
  await assert.rejects(packFolder('source.html'), /pack:folder/)
})

test('offline distributions share license text without executable closing tags', async () => {
  const markup = await notices()
  assert.ok(markup.startsWith('<script type="text/plain" id="notices">'))
  assert.match(markup, /Unlicense/)
  assert.match(markup, /Apache License/)
  assert.match(markup, /CC0 1\.0/)
  assert.equal(markup.match(/<\/script>/g)?.length, 1)
  assert.ok(markup.endsWith('</script>'))
})

test('the offline ZIP stores complete byte arrays without losing names, CRCs or empty files', () => {
  const input = {
    'FrameCue-Quick/先读我.txt': Buffer.from('本地相册'),
    'FrameCue-Quick/FrameCue.html': new Uint8Array(),
    'FrameCue-Quick/FrameCue-data/part-1.js': Buffer.from('0123456789abc'.repeat(23000)),
  }
  const out = unzipSync(folderZip(input))
  assert.deepEqual(Object.keys(out), Object.keys(input))
  for (const key of Object.keys(input)) assert.deepEqual(Buffer.from(out[key]), Buffer.from(input[key]))
})
