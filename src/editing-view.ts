import { actionParts, presets, type Part } from './catalog.ts'
import { fromPreset, matchingPreset, titleFor, type Recipe } from './engine.ts'
import { catalog } from './library.ts'
import { identifyExample, type Example, type Pack } from './packs.ts'
import { sameData as eq } from './same-data.ts'
import { preservePlanView } from './shoot-plans.ts'
import { exampleFor, inheritedLens, type Shot } from './stage.ts'

export function editingLens(previous: Shot, next: Recipe, pack: Pack) {
  return inheritedLens(previous, next, pack, preservePlanView(previous, next))
}

const session = new WeakMap<Example, string>()
let key = 0
function codeFor(ex: Example) {
  // A second book copies the built-in examples to clear its own numbering.
  // Only the trusted photo object survives that copy, never an imported URL.
  const index = catalog().examples.findIndex((item) => item.photo === ex.photo)
  if (index >= 0) return 'example-' + index
  if (!session.has(ex)) session.set(ex, 'session-' + ++key)
  return session.get(ex)!
}
type Anchor = NonNullable<Shot['reference']>
function selected(work: Shot, pack: Pack) {
  if (!exampleFor(work, pack)) return
  const sample = identifyExample(work.recipe, pack)
  return sample ? codeFor(sample) : 'preset-' + matchingPreset(work.recipe)
}
/** Only explicit source choices replace the comparison target. Imported
 * references are session-only and neither an id nor a timestamp establishes
 * a new sample match. */
export function anchorFor(work: Shot, pack: Pack, at = Date.now()): Anchor | undefined {
  const code = selected(work, pack)
  if (code) return { code, pickedAt: at }
  if (!work.recipe.edit && !work.recipe.note && !work.orbit) return
  const original = selected({ recipe: { ...work.recipe, note: '', edit: undefined } }, pack)
  if (original) return { code: original, pickedAt: at }
  return undefined
}

export function sourceFor(work: Shot, pack: Pack) {
  const link = work.reference ?? anchorFor(work, pack)
  if (!link) return
  const { code, pickedAt } = link
  const source = code.startsWith('session-') ? pack : catalog()
  let recipe: Recipe
  let title: string
  if (code.startsWith('preset-')) {
    const n = Number(code.slice(7))
    if (!Number.isInteger(n) || !presets[n]) return
    recipe = fromPreset(n)
    title = '#' + String(n + 1).padStart(3, '0') + ' ' + titleFor(recipe)
  } else {
    const entry = source.examples.find((e) => codeFor(e) === code)
    if (!entry) return
    recipe = entry.recipe
    title = (recipe.basedOn ? '#' + String(recipe.basedOn).padStart(3, '0') + ' ' : '') + entry.title
  }
  const draw = exampleFor({ recipe }, source)
  if (!draw) return
  const matched = selected(work, pack) === code
  return { code, title, pickedAt, draw, matched, changes: matched ? [] : differences({ recipe }, work) }
}

const groups = {
  人物: ['face', 'hair', 'build', 'mood'],
  穿搭: ['outfit', 'shoes', 'hosiery', 'cover', 'fabric', 'panel'],
  动作: [...actionParts],
  场景: ['scene', 'style', 'light'],
  机位: ['frame', 'angle'],
} satisfies Record<string, Part[]>
export function differences(a: Shot, b: Shot) {
  const x = a.recipe,
    y = b.recipe
  const extras: Record<string, (r: Recipe) => unknown> = {
    人物: (r) => [r.subject, r.portrait, r.custom.face, r.custom.hair],
    穿搭: (r) => [r.custom.outfit, r.closet?.pieces, r.closet?.order, r.accents],
    动作: (r) => [r.custom.pose, r.propName, r.rig],
    场景: (r) => [r.custom.scene, r.environment],
    机位: (r) => r.ratio,
  }
  const list = Object.entries(groups)
    .filter(
      ([k, keys]) =>
        keys.some((f) => x.parts[f] !== y.parts[f]) ||
        !eq(extras[k](x), extras[k](y)) ||
        (k === '机位' && !eq(a.orbit, b.orbit)),
    )
    .map(([k]) => k)
  if (!eq(x.styling, y.styling)) list.push('造型')
  if (x.note !== y.note || !eq(x.edit, y.edit) || !eq(x.script, y.script)) list.push('文稿')
  return list
}
