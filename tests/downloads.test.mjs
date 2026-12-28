import assert from 'node:assert/strict'
import test from 'node:test'
import { execFileSync } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { unzipSync, strFromU8 } from 'fflate'
import meta from '../package.json' with { type: 'json' }
import { help } from '../src/dialogs.ts'

const root = fileURLToPath(new URL('../', import.meta.url))
const version = meta.version
const make = (tool, target) =>
  execFileSync(process.execPath, ['--experimental-strip-types', 'tools/' + tool, target], {
    cwd: root,
    stdio: 'pipe',
  })

test('first-use instructions point to the same edition as the public downloads', async () => {
  const readme = await readFile(join(root, 'README.md'), 'utf8')
  for (const link of readme.matchAll(/refs\/tags\/downloads-v([^/]+)\//g)) assert.equal(link[1], version)
  assert.ok(help(true).includes('FrameCue ' + version.split('.').slice(0, 2).join('.')))
  const quickStart = await readFile(join(root, 'docs/start-here.txt'), 'utf8')
  assert.ok(quickStart.includes('FrameCue.html'))
  assert.ok(quickStart.includes('#007'))
})

test('newly built instruction kit and book use the current guide and never overwrite a file', async (t) => {
  const tmp = await mkdtemp(join(tmpdir(), 'framecue-download-'))
  t.after(() => rm(tmp, { force: true, recursive: true }))
  const pack = join(tmp, 'kit.zip')
  const book = join(tmp, 'book.md')
  make('pack-agent.mjs', pack)
  make('export-book.mjs', book)
  const archive = await readFile(pack)
  const files = unzipSync(archive)
  const text = await readFile(book, 'utf8')
  assert.ok(strFromU8(files['先读我.txt']).includes('镜语 ' + version))
  for (const [name, ext] of [
    ['token-plan.png', 'png'],
    ['使用说明.md', 'md'],
  ])
    assert.deepEqual(Buffer.from(files[name]), await readFile(join(root, 'docs/token-plan.' + ext)))
  assert.ok(text.includes('FrameCue ' + version))
  assert.ok(text.includes('/blob/v' + version + '/NOTICE.md'))
  assert.throws(() => make('pack-agent.mjs', pack), /EEXIST/)
  assert.throws(() => make('export-book.mjs', book), /EEXIST/)
  assert.deepEqual(await readFile(pack), archive)
  assert.equal(await readFile(book, 'utf8'), text)
})
