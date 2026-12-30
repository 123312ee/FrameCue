import assert from 'node:assert/strict'
import { resolveObjectURL } from 'node:buffer'
import { setImmediate as settle } from 'node:timers/promises'
import test from 'node:test'
import { portraitThumbnails } from '../src/portrait-thumbnails.ts'

// No DOM, album or network is needed. Node's real Blob URL registry also
// lets us verify that a previous page no longer holds a live object URL.
function album(n) {
  return new Map(Array.from({ length: n }, (_, i) => [String(i), new File([String(i)], i + '.jpg')]))
}
function tiles(...names) {
  const images = names.map((key) => ({
    isConnected: true,
    dataset: { thumbnail: String(key) },
    getAttribute: (name) => (name === 'width' ? '5328' : '8000'),
    removeAttribute(name) {
      delete this[name]
    },
  }))
  return { images, querySelectorAll: () => images }
}

test('rapid filtering keeps one decode active, drops stale rows and shares a pending result', async (t) => {
  const files = album(4)
  const started = []
  const finish = []
  const cache = portraitThumbnails((file, width, height) => {
    started.push([file.name, width, height])
    return new Promise((done) => finish.push(() => done(new Blob(['preview ' + file.name]))))
  })
  t.after(cache.clear)
  const old = tiles(0, 1, 2)
  const next = tiles(0, 3)
  cache.show(old, files)
  cache.show(next, files)
  assert.deepEqual(started, [['0.jpg', 5328, 8000]])
  finish.shift()()
  await settle()
  assert.deepEqual(
    started.map((e) => e[0]),
    ['0.jpg', '3.jpg'],
  )
  assert.ok(old.images.every((i) => !i.src))
  const url = next.images[0].src
  assert.equal(await resolveObjectURL(url).text(), 'preview 0.jpg')
  cache.pause()
  assert.equal(resolveObjectURL(url), undefined)
  assert.ok(next.images.every((i) => !i.src))
  finish.shift()()
  await settle()
  const back = tiles(3, 0)
  cache.show(back, files)
  assert.equal(started.length, 2)
  assert.equal(await resolveObjectURL(back.images[0].src).text(), 'preview 3.jpg')
  const active = back.images.map((i) => i.src)
  cache.clear()
  assert.ok(active.every((u) => !resolveObjectURL(u)))
})

test('switching albums and closing cannot leak results from a same-name file', async (t) => {
  const first = album(1)
  const second = album(1)
  const jobs = []
  const cache = portraitThumbnails((file) => new Promise((done) => jobs.push({ file, done })))
  t.after(cache.clear)
  const before = tiles(0)
  const after = tiles(0)
  cache.show(before, first)
  cache.show(after, second)
  assert.equal(jobs.length, 1)
  jobs.shift().done(new Blob(['old']))
  await settle()
  assert.equal(jobs[0].file, second.get('0'))
  assert.ok(!before.images[0].src && !after.images[0].src)
  cache.clear()
  jobs.shift().done(new Blob(['late']))
  await settle()
  assert.equal(after.images[0].src, undefined)
  cache.show(after, second)
  assert.equal(jobs.length, 1)
  jobs.shift().done(new Blob(['new']))
  await settle()
  const url = after.images[0].src
  assert.equal(await resolveObjectURL(url).text(), 'new')
  cache.show(tiles(0), undefined)
  assert.equal(resolveObjectURL(url), undefined)
})

test('revisiting a recent tile refreshes it while the LRU and encoded byte budgets evict older tiles', async (t) => {
  const files = album(67)
  const calls = []
  const large = new Blob([new Uint8Array(2 * 1024 ** 2 + 1)])
  const cache = portraitThumbnails(async (file) => {
    calls.push(file.name)
    return parseInt(file.name, 10) >= 65 ? large : new Blob(['tile'])
  })
  t.after(cache.clear)
  for (let n = 0; n < 64; n += 8) {
    cache.show(tiles(...Array.from({ length: 8 }, (_, i) => i + n)), files)
    await settle()
  }
  cache.show(tiles(0, 64), files)
  await settle()
  cache.show(tiles(0, 1), files)
  await settle()
  assert.deepEqual(calls.slice(64), ['64.jpg', '1.jpg'])
  cache.show(tiles(65, 66), files)
  await settle()
  cache.show(tiles(66, 65), files)
  await settle()
  assert.deepEqual(calls.slice(-3), ['65.jpg', '66.jpg', '65.jpg'])
})

test('a broken thumbnail or detached row does not block the next item', async (t) => {
  const files = album(3)
  const calls = []
  const cache = portraitThumbnails(async (file) => {
    calls.push(file.name)
    if (file === files.get('1')) throw Error('unreadable')
    return new Blob(['ok'])
  })
  t.after(cache.clear)
  const list = tiles(0, 1, 2)
  list.images[0].isConnected = false
  cache.show(list, files)
  await settle()
  assert.deepEqual(calls, ['1.jpg', '2.jpg'])
  assert.equal(list.images[1].alt, '缩略图不可用')
  assert.equal(await resolveObjectURL(list.images[2].src).text(), 'ok')
})
