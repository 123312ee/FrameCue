import { handGuide } from './hand.mjs'
import { handPresets } from '../src/rig-hand-presets.ts'
// Optional authoring task. The static client never starts an image encoder.
// Render the thumbnails with the very same CPU mesh and projection as the editor.
import { spawnSync } from 'node:child_process'
import { change, fromPreset } from '../src/engine.ts'
import { applyCapsule, dayLooks, eveningLooks, firstLook } from '../src/mixes.ts'
import { applyRigPreset, eveningPoses, rigPresets } from '../src/rig-presets.ts'
import { cameraGuide, surface } from '../src/shot-guide.ts'

function sheet(name, entries, cols, recipe) {
  if (process.argv[2] && !name.includes(process.argv[2])) return
  const h = 320,
    w = (h * 3) / 4,
    width = w * cols,
    height = h * Math.ceil(entries.length / cols)
  const pixels = Buffer.alloc(width * height * 4)
  for (const [index, entry] of entries.entries()) {
    const g = recipe === handGuide ? handGuide(entry, w, h, base) : cameraGuide(recipe(entry), h)
    if (g.w !== w || g.h !== h) throw Error(name + ' ' + index)
    const image = Buffer.from(surface(g, true).pixels.buffer)
    for (let row = 0; row < h; row++) {
      const at = ((Math.floor(index / cols) * h + row) * width + (index % cols) * w) * 4
      image.copy(pixels, at, row * w * 4, (row + 1) * w * 4)
    }
  }
  const file = 'assets/' + name + '.webp'
  const run = spawnSync(
    'convert',
    ['-size', width + 'x' + height, '-depth', '8', 'rgba:-', '-resize', '60%', '-quality', '88', file],
    { input: pixels },
  )
  if (run.status !== 0)
    throw Error(
      run.stderr?.toString() || 'ImageMagick is required to rebuild the optional thumbnail sheets',
    )
  console.log(file, entries.length)
}
const base = change(fromPreset(0), { frame: 1 })
const day = applyCapsule(base, dayLooks[0]),
  evening = firstLook(true)
sheet('new-looks', dayLooks, 6, (x) => applyCapsule(base, x))
sheet('evening-looks', eveningLooks, 6, (x) => applyCapsule(evening, x))
sheet('evening-poses', eveningPoses, 6, (x) =>
  applyRigPreset(applyCapsule(evening, eveningLooks[21]), x),
)
for (let i = 0; i < 2; i++)
  sheet('poses-core-' + i, rigPresets.slice(100 * i, 100 * (i + 1)), 10, (x) => applyRigPreset(day, x))
import { castEntries } from '../src/cast.ts'
import { selectEntry } from '../src/packs.ts'
const portrait = (item) =>
  selectEntry(change(base, { mood: 1, hair: 5, torso: 0, left: 0, right: 0, head: 0, frame: 3 }), item)
sheet('faces-core', castEntries.slice(0, 96), 12, portrait)
for (let i = 0; i < 2; i++)
  sheet('hair-core-' + i, castEntries.slice(96 + 72 * i, 168 + 72 * i), 12, portrait)
import { styleCards, useStyle } from '../src/styling.ts'
for (const kind of ['build', 'mood'])
  sheet(
    'visual-' + kind,
    styleCards.filter((x) => x.kind === kind),
    10,
    (item) =>
      useStyle(
        change(base, { torso: 0, head: 0, left: 0, right: 0, frame: kind === 'build' ? 1 : 3 }),
        item,
      ),
  )
for (let i = 0; i < 2; i++)
  sheet('hands-core-' + i, handPresets.slice(i * 75, (i + 1) * 75), 15, handGuide)
