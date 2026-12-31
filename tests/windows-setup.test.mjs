import { strict as assert } from 'node:assert'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import {
  addLink,
  menu,
  missingFiles,
  modelCheck,
  portraitCount,
  report,
  syncPhotos,
} from '../desktop/setup.mjs'

const hash = (data) => createHash('sha256').update(data).digest('hex')
async function put(path, data) {
  await mkdir(dirname(path), { recursive: true })
  await writeFile(path, data)
}
async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), 'FrameCue 路径 & (甲)!-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  for (const name of await missingFiles(dir)) await put(join(dir, name), 'x')
  await put(join(dir, 'service/renderer/models.lock.json'), '[]')
  return dir
}
const ignore = () => {}
function choose(dir, ...choices) {
  return menu(
    async () => {
      assert.ok(choices.length, 'unexpected extra prompt')
      return choices.shift()
    },
    ignore,
    dir,
  )
}
test('portable menu opens the standard desktop without downloads and has explicit low-VRAM and writer modes', async (t) => {
  const dir = await fixture(t)
  assert.deepEqual(await missingFiles(dir), [])
  assert.equal(await choose(dir, ''), 'studio')
  assert.equal(await choose(dir, ' 1 '), 'studio')
  assert.equal(await choose(dir, '4'), 'low')
  assert.equal(await choose(dir, '7'), 'writer')
  assert.equal(await choose(dir, 'hello', '0'), undefined)
  await put(join(dir, 'service/dist/app.js'), '')
  assert.deepEqual(await missingFiles(dir), ['service/dist/app.js'])
  assert.equal(await choose(dir, '1', '0'), undefined)
  assert.equal(await report(dir, ignore), false)
})
test('model plans require a deliberate confirmation and never treat an absent extractor as downloadable', async (t) => {
  const dir = await fixture(t)
  assert.equal(await choose(dir, '6', '', '0'), undefined)
  assert.equal(await choose(dir, '6', 'no', '1'), 'studio')
  assert.equal(await choose(dir, '6', 'y'), 'download-writer')
  assert.equal(await choose(dir, '5', '0'), undefined)
  const data = 'valid writer'
  const rows = [
    { kind: 'extractor', path: 'runtime/7za.exe', member: '7za.exe', size: 2, sha256: hash('7z') },
    { kind: 'writer2', path: 'weights/writer/test.bin', size: data.length, sha256: hash(data) },
    { kind: 'paint', path: 'weights/paint/test.bin', size: 64, sha256: hash('paint') },
  ]
  const pending = await modelCheck(dir, rows, 'download')
  assert.equal(pending.size, 64 + data.length)
  assert.equal(pending.extractor, true)
  await put(join(dir, rows[1].path), 'bad contents')
  assert.equal((await modelCheck(dir, rows, 'download-writer')).size, data.length)
  await put(join(dir, rows[1].path), data)
  assert.equal((await modelCheck(dir, rows, 'download-writer')).size, 0)
  assert.equal((await modelCheck(dir, rows, 'download')).size, 64)
})
test('the photo menu never fetches on cancel or accepts arbitrary URLs or paths', async (t) => {
  const dir = await fixture(t)
  const { select } = await import('../tools/portraits/download.mjs')
  const client = { select, download: () => assert.fail('unexpected download') }
  for (const value of ['all', '001，002', 'https://example.invalid', '..', '000 / 001', '']) {
    const inputs = [value, 'n']
    assert.equal(await syncPhotos(async () => inputs.shift(), ignore, dir, client), undefined)
  }
  assert.equal(await choose(dir, '8', '', '1'), 'studio')
})
test('official photo packs keep their install location, skip duplicates and report retry numbers', async (t) => {
  const dir = await fixture(t)
  const { select } = await import('../tools/portraits/download.mjs')
  const seen = []
  const client = {
    select,
    async download(pack, dest) {
      assert.equal(dest, join(dir, 'service/dist/assets/portraits'))
      seen.push(pack.tag)
      if (pack.tag.endsWith('001')) throw Error('unavailable')
      return { added: 1, repaired: 2, files: 7 }
    },
  }
  const inputs = ['000 001，001,002', 'y']
  assert.deepEqual(await syncPhotos(async () => inputs.shift(), ignore, dir, client), {
    added: 2,
    repaired: 4,
    failed: ['001'],
  })
  assert.deepEqual(seen, ['portrait-pack-000', 'portrait-pack-001', 'portrait-pack-002'])
  client.download = async () => {
    throw Object.assign(Error('disk'), { code: 'ENOSPC' })
  }
  inputs.push('000 001 002', 'Y')
  assert.deepEqual((await syncPhotos(async () => inputs.shift(), ignore, dir, client)).failed, [
    '000',
    '001',
    '002',
  ])
})
test('photo check detects altered bytes, repeated IDs and a missing file', async (t) => {
  const dir = await fixture(t)
  const home = join(dir, 'service/dist/assets/portraits')
  const path = join(home, 'index.jsonl')
  const record = { asset_id: 'case', files: {}, bytes: {}, checksums: {} }
  for (const k of ['original', 'cutout', 'skeleton', 'action', 'keypoints']) {
    record.files[k] = 'series/' + k
    record.bytes[k] = k.length
    record.checksums[k] = hash(k)
    await put(join(home, record.files[k]), k)
  }
  const json = JSON.stringify(record) + '\n'
  await put(path, json)
  assert.deepEqual(await portraitCount(dir), { good: 1, total: 1 })
  assert.equal(await report(dir, ignore), true)
  await put(path, json + json)
  assert.deepEqual(await portraitCount(dir), { good: 1, total: 2 })
  await put(path, json)
  await put(join(home, record.files.action), 'ACTION')
  assert.deepEqual(await portraitCount(dir), { good: 0, total: 1 })
  await put(join(home, record.files.action), 'action')
  await rm(join(home, record.files.cutout))
  assert.equal(await report(dir, ignore), false)
})
test('desktop shortcut keeps the selected folder out of script text and never replaces a link', async () => {
  const path = "D:\\A & B (甲)!' $(echo 1)\\FrameCue"
  const mock = (status) => (exe, args, options) => {
    assert.match(exe, /powershell\.exe$/)
    assert.equal(options.cwd, path)
    assert.equal(options.shell, undefined)
    assert.ok(!args.join(' ').includes(path))
    assert.ok(!args.join(' ').includes('Bypass'))
    assert.match(args.at(-1), /Test-Path -LiteralPath \$target/)
    assert.match(args.at(-1), /\[IO.File\]::Move\(\$temp,\$target\)/)
    assert.match(args.at(-1), /Start\.cmd/)
    return { status }
  }
  assert.match(addLink(path, mock(2)), /保持不变/)
  assert.match(addLink(path, mock(0)), /已创建/)
  assert.match(addLink(path, mock(null)), /未能/)
  const body = await readFile(new URL('../desktop/FrameCue.cmd', import.meta.url), 'utf8')
  assert.match(body, /DisableDelayedExpansion/)
  assert.match(body, /cd \/d "%~dp0"/)
  assert.match(body, /"runtime\\node.exe" "setup.mjs"/)
})
