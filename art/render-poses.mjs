// Rebuild the original in-app pose contact sheet. Requires Node 22.14+ and Inkscape.
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fromPreset } from '../src/engine.ts'
import { readManifest, selectEntry } from '../src/packs.ts'
import { drawing } from '../src/drawing.ts'

const here = fileURLToPath(new URL('.', import.meta.url))
const pack = readManifest(JSON.parse(await readFile(join(here, 'studio.json'), 'utf8')))
const cards = pack.entries.filter((x) => x.kind === 'pose' && x.visual.url.endsWith('/gestures.png'))
if (cards.length !== 120 || cards.some((x, i) => x.visual.index !== i))
  throw Error('Unexpected pose atlas order')
const { rows, cols } = cards[0].visual
const w = 240,
  h = 320
const cells = cards.map((entry, i) => {
  const r = selectEntry(fromPreset(0), entry)
  r.parts.frame = 1
  r.parts.hair = 0
  r.parts.outfit = 4
  r.custom.outfit = {
    code: 'neutral',
    name: 'Travel set',
    zh: '棉上衣和长裤',
    swatch: ['#b75a40', '#58897f', '#e4b361', '#6687ac', '#bd747b', '#618590'][Math.floor(i / 10) % 6],
    shape: 'pants',
    neck: 'crew',
    sleeve: 'short',
    lower: '#3c5064',
  }
  const x = (i % cols) * w,
    y = Math.floor(i / cols) * h
  return `<g transform="translate(${x} ${y})"><rect width="${w}" height="${h}" fill="#f6f4ef"/>${drawing(r).replace('<svg ', `<svg x="5" y="5" width="${w - 10}" height="${h - 10}" `)}</g>`
})
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${cols * w}" height="${rows * h}">${cells.join('')}</svg>`
const folder = await mkdtemp(join(tmpdir(), 'framecue-art-'))
try {
  const file = join(folder, 'gestures.svg')
  await writeFile(file, svg)
  execFileSync('inkscape', [file, '--export-filename=' + join(here, '../assets/gestures.png')])
  console.log('Rendered', cards.length, 'original pose previews')
} finally {
  await rm(folder, { recursive: true, force: true })
}
