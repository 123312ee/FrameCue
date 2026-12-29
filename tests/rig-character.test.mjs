import test from 'node:test'
import assert from 'node:assert/strict'
import { characterSets, characterText, expressionPose } from '../src/character-sets.ts'
import { fromPreset, readRecipe } from '../src/engine.ts'
import { fields } from '../src/catalog.ts'
import { readPortrait } from '../src/portrait.ts'
import { useStyle, stylePhrase } from '../src/styling.ts'
import { poseRig } from '../src/pose3d-rig.ts'
import { poseScene } from '../src/pose3d-scene.ts'

const builds = characterSets.filter((p) => p.kind === 'build')
const moods = characterSets.filter((p) => p.kind === 'mood')

test('body and expression shelves contain unique hand-authored captions and serialized choices', () => {
  assert.equal(builds.length, 30)
  assert.equal(moods.length, 100)
  assert.equal(new Set(builds.map((c) => c.group)).size, 6)
  assert.equal(new Set(moods.map((c) => c.group)).size, 10)
  for (const key of ['id', 'zh', 'name', 'en', 'keywords'])
    assert.equal(new Set(characterSets.map((c) => c[key])).size, 130, key)
  const source = fromPreset(0)
  for (const card of characterSets) {
    assert.ok(fields[card.kind][card.base])
    assert.doesNotMatch(card.en + card.keywords, /\p{Script=Han}/u)
    assert.match(card.zh, /\p{Script=Han}/u)
    const choice = readRecipe(useStyle(source, card))
    assert.equal(choice.styling?.[card.kind], card.id)
    assert.equal(choice.parts[card.kind], card.base)
    assert.equal(stylePhrase(choice, card.kind, 'zh', 1, false), card.zh)
  }
})

test('a body card adjusts four real proportions and omits hidden regions in the requested crop', () => {
  const forms = new Set()
  for (const card of builds) {
    const traits = readPortrait(card.portrait)
    assert.deepEqual(Object.keys(traits).sort(), ['height', 'legs', 'shoulder', 'waist'])
    const r = useStyle(fromPreset(0), card)
    forms.add(JSON.stringify(poseRig(r).fit))
    assert.match(characterText(card, 'zh', 1), /厘米/)
    assert.doesNotMatch(characterText(card, 'zh', 0), /厘米|臀|大腿|小腿|髋|膝|踝/)
    assert.doesNotMatch(characterText(card, 'zh', 2), /厘米|小腿|踝/)
    assert.doesNotMatch(characterText(card, 'zh', 3), /胸|腰|上围|身高|厘米|手臂|小腿|踝|髋/)
    assert.doesNotMatch(characterText(card, 'zh', 1, true), /胸|腹|上围|锁骨/)
    assert.doesNotMatch(characterText(card, 'en', 1, true), /bust|chest|abdomen/i)
    assert.doesNotMatch(characterText(card, 'sd', 0), /cm tall|hip|calf|ankle|knee|leg/i)
  }
  assert.equal(forms.size, 30)
})

test('expressions preserve identity, hair, eye direction, body and joint positions', () => {
  const base = {
    ...fromPreset(0),
    portrait: { skin: 2, eye: 2, lips: 2, brow: 4, lip: 3, tint: 1 },
    rig: { version: 1, face: { gazeX: -16, gazeY: 9 } },
  }
  const rig = poseRig(base)
  const expressions = new Set()
  for (const card of moods) {
    const r = useStyle(base, card)
    const pose = expressionPose(card.id)
    assert.ok(pose && pose.every(Number.isFinite))
    expressions.add(JSON.stringify(pose))
    assert.deepEqual(r.portrait, base.portrait)
    assert.deepEqual(poseRig(r).face, rig.face)
    assert.equal(characterText(card, 'zh', 1, true), '')
    assert.doesNotMatch(card.zh, /发型|发色|头发|抬头|低头|闭眼|闭上|镜头|看向/)
    assert.doesNotMatch(card.en, /looking (at|up|down)|closed eyes|eyes closed|hair/i)
  }
  assert.equal(expressions.size, 100)
  const variant0 = useStyle(base, moods[0]),
    variant1 = useStyle(base, moods[1])
  assert.equal(variant0.parts.mood, variant1.parts.mood)
  const a = poseScene(variant0),
    b = poseScene(variant1)
  assert.notDeepEqual(a.mesh.xyz, b.mesh.xyz)
  assert.deepEqual(a.rig.arms, b.rig.arms)
  assert.deepEqual(a.rig.legs, b.rig.legs)
})
