import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { builds, fields, ratios } from '../src/catalog.ts'
import { keywords } from '../src/tags.ts'
import { fromPreset, prompt, readCustom, readRecipe, shuffle } from '../src/engine.ts'
import { buildPhrase, studioJoints } from '../src/drawing.ts'
import { studioPose } from '../src/skeleton.ts'

const cards = JSON.parse(readFileSync(new URL('../art/studio.json', import.meta.url))).entries
const languages = ['zh', 'en', 'sd']
function model(build, code, patch = {}, rear = false) {
  const r = fromPreset(0)
  if (code) r.custom.outfit = readCustom(cards.find((card) => card.code === code))
  if (rear) r.custom.pose = { code: 'back', name: '背面', zh: '背对镜头', en: 'back view', view: 'back' }
  Object.assign(r.parts, { build, frame: 1, torso: 0, left: 0, right: 0, legs: 0, prop: 0 }, patch)
  return r
}
import { poseScene } from '../src/pose3d-scene.ts'
test('build IDs, prompt vocabulary, saved recipes and random selection stay aligned', () => {
  assert.deepEqual(
    builds.slice(0, 4).map((b) => b.name),
    ['自然匀称', '修长纤细', '运动健美', '自然曲线'],
  )
  assert.ok(builds.length >= 8)
  assert.equal(builds.length, keywords.build.length)
  const silhouettes = new Set()
  for (const [i, entry] of builds.entries()) {
    const r = model(i)
    assert.equal(readRecipe(JSON.parse(JSON.stringify(r))).parts.build, i)
    assert.equal(shuffle(r, new Set(), () => (i + 0.5) / builds.length).parts.build, i)
    for (const lang of languages) {
      const full = buildPhrase(i, 1, false, lang)
      assert.equal(full, lang === 'sd' ? keywords.build[i] : entry[lang])
      assert.ok(prompt(r, lang).blocks[0].text.includes(full))
    }
    const { mesh } = poseScene(r)
    assert.ok(mesh.xyz.every(Number.isFinite))
    silhouettes.add(JSON.stringify(mesh.xyz.slice(0, 3000)))
  }
  assert.equal(silhouettes.size, builds.length)
  assert.match(builds[3].zh, /上围丰满.*臀线圆润.*双腿纤细/)
})

test('close, partial and rear views describe only the visible part of each figure', () => {
  for (const i of builds.keys())
    for (const frame of fields.frame.keys())
      for (const rear of [false, true]) {
        const r = model(i, 'V25', { frame }, rear)
        for (const lang of languages) {
          const phrase = buildPhrase(i, frame, rear, lang)
          const person = prompt(r, lang).blocks[0].text
          if (frame === 3) assert.equal(phrase, '')
          else assert.ok(phrase && person.includes(phrase))
          if (rear || frame === 3) assert.doesNotMatch(person, /上围|bust/i)
          if (frame !== 1) assert.doesNotMatch(person, /双腿|小腿|大腿|legs|calves|thighs/i)
          if (frame === 0 || frame === 3) assert.doesNotMatch(person, /臀|胯|hips/i)
        }
      }
  const fixed = model(3, 'V25')
  fixed.custom.pose = readCustom(cards.find((c) => c.code === 'I21'))
  assert.doesNotMatch(prompt(fixed).blocks[0].text, /臀|腿/)
})

test('a rear view preserves anatomical sides and omits facial control points', () => {
  const front = model(3, 'V22', { left: 1, right: 3, legs: 2, angle: 2 })
  const rear = model(3, 'V22', front.parts, true)
  const a = studioJoints(front),
    b = studioJoints(rear)
  for (const pair of [
    [2, 5],
    [3, 6],
    [4, 7],
    [8, 11],
    [9, 12],
    [10, 13],
  ]) {
    const [left, right] = pair
    assert.ok(a[left].x < a[right].x && b[left].x > b[right].x)
    assert.ok(Math.abs(a[left].y - b[right].y) < 0.1 && Math.abs(a[right].y - b[left].y) < 0.1)
  }
  const doc = studioPose(rear).people[0].pose_keypoints_2d
  for (const index of [0, 14, 15, 16, 17]) {
    assert.equal(b[index].v, 0)
    assert.deepEqual(doc.slice(index * 3, index * 3 + 3), [0, 0, 0])
  }
})
