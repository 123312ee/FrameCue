// Emit camera controls for the actual lookbook. No uploaded text or images.
import { catalog } from '../src/library.ts'
import { change } from '../src/engine.ts'
import { requestFor } from '../src/shoot.ts'

const options = { pass: 'quick', adapt: true, pose: true, seed: 71603 }
for (const [i, { recipe: r }] of catalog().recipeBook.entries()) {
  for (const [label, recipe] of [
    ['stock', r],
    ['close', change(r, { frame: 3 })],
    ['eyes', change(r, { head: 6 })],
    ['full', change(r, { frame: 1, build: 3 })],
    ['sleeves', change(r, { cover: 2, panel: 1, fabric: 3, build: 3 })],
  ]) {
    const { data, missed } = requestFor(recipe, options)
    if (missed.length) throw Error('Missing built-in card')
    console.log(JSON.stringify({ number: i + 1, label, data }))
  }
}
