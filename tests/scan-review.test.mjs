import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fromPreset, readRecipe, prompt } from '../src/engine.ts'
import { describe, startDraft, transfer, propReview, motionFor, selectPerson } from '../src/interpret.ts'
import { describePose, contactDistance, subjectHands } from '../src/observations.ts'

const point = (x, y, v = 1) => ({ x, y, v })
function person(x = 0.5) {
  const p = Array.from({ length: 33 }, () => point(0, 0, 0))
  for (const [i, y, dx] of [
    [11, 0.24, 0.07],
    [13, 0.36, 0.09],
    [15, 0.47, 0.07],
    [23, 0.5, 0.055],
    [25, 0.7, 0.055],
    [27, 0.94, 0.055],
  ]) {
    p[i] = point(x + dx, y)
    p[i + 1] = point(x - dx, y)
  }
  return p
}
function object(type = 'cup', x = 0.5) {
  return {
    type,
    name: type === 'cup' ? '杯子' : type,
    position: '中央',
    near: true,
    score: 0.9,
    box: [x - 0.08, 0.42, 0.16, 0.08],
  }
}
function scene(poses = [person()], boxes = [object()]) {
  const report = {
    poses,
    boxes,
    hands: [],
    gestures: [],
    action: null,
    palette: { vertical: '方形构图', colors: [], light: '自然光', contrast: '明暗适中' },
  }
  const draft = startDraft(report, 1)
  const apply = (recipe = fromPreset(0), locks = []) =>
    transfer(recipe, report, draft, 1, new Set(locks))
  return { report, draft, apply, review: () => propReview(report, draft) }
}
const grip = (r) => [r.parts.prop, r.parts.left, r.parts.right]
test('another person’s nearby cup cannot follow the selected pose or produce a grip', () => {
  const { report, draft, apply, review } = scene([person(0.25), person(0.75)], [object('cup', 0.25)])
  assert.deepEqual(grip(apply()), [1, 6, 7])
  draft.person = 1
  assert.deepEqual(review().options, [])
  assert.deepEqual(grip(apply()), [0, 3, 3])
  assert.doesNotMatch(describe(report, draft), /靠近杯子|手部接近|握住/)
  draft.propByPerson[1] = 0
  assert.equal(apply().parts.prop, 0)
})
test('ownership is by wrist distance, not order, side of the subject or a global near flag', () => {
  const { draft, apply, review } = scene(
    [person(0.25), person(0.75)],
    [object('apple', 0.75), object('cup', 0.25)],
  )
  assert.equal(review().chosen.index, 1)
  draft.propByPerson[0] = -1
  assert.equal(apply().parts.prop, 0)
  draft.person = 1
  assert.deepEqual(grip(apply()), [16, 7, 3])
  draft.person = 0
  assert.equal(apply().parts.prop, 0)
})
test('an overlap between subjects requires a separate decision for each person', () => {
  const { draft, apply, review } = scene([person(0.4), person(0.6)])
  assert.equal(review().options[0].shared, true)
  assert.equal(apply().parts.prop, 0)
  draft.propByPerson[0] = 0
  assert.deepEqual(grip(apply()), [1, 3, 6])
  draft.person = 1
  assert.equal(apply().parts.prop, 0)
  draft.propByPerson[1] = 0
  assert.deepEqual(grip(apply()), [1, 6, 3])
})
test('renaming a cup retains its category, user wording, hand placement and saved name', () => {
  const { apply, report, draft } = scene()
  draft.names[0] = '  白色搪瓷杯  '
  const r = apply()
  assert.deepEqual(grip(r), [1, 6, 7])
  assert.equal(r.propName, '白色搪瓷杯')
  assert.equal(readRecipe(r).propName, r.propName)
  assert.match(describe(report, draft), /靠近白色搪瓷杯/)
  assert.doesNotMatch(describe(report, draft), /抓住|握住|杯把/)
  draft.enabled[0] = false
  assert.equal(apply(r).propName, undefined)
  assert.doesNotMatch(describe(report, draft), /搪瓷/)
})
test('a locked prop keeps its own label and grip, and a locked hand stays put', () => {
  const { apply, draft } = scene([person()], [object('bottle')])
  const r = fromPreset(1)
  r.propName = '自带杯'
  draft.names[0] = '透明水瓶'
  const locked = apply(r, ['prop'])
  assert.equal(locked.propName, '自带杯')
  assert.deepEqual(grip(locked), [1, 6, 7])
  assert.equal(apply(fromPreset(0), ['left']).parts.left, 2)
  assert.equal(apply().parts.prop, 9)
})
test('competing objects never choose by detection order and a disabled choice is not reused', () => {
  const { apply, draft, review } = scene([person()], [object('book'), object('suitcase')])
  assert.equal(review().options.length, 2)
  assert.equal(apply().parts.prop, 0)
  draft.propByPerson[0] = 1
  assert.equal(apply().parts.prop, 14)
  draft.enabled[1] = false
  assert.equal(apply().parts.prop, 0)
})
test('nearby objects, generic balls and low scores need confirmation before transfer', () => {
  const weak = object('cup')
  weak.score = 0.45
  for (const b of [object('sports ball'), weak, object('bottle', 0.32)]) {
    const { draft, review, apply } = scene([person()], [b])
    draft.enabled[0] = true
    assert.equal(review().options.length, 1)
    assert.equal(apply().parts.prop, 0)
    draft.propByPerson[0] = 0
    assert.ok(apply().parts.prop)
  }
})
test('hidden wrists and off-frame wrists cannot claim props, and width scaling is applied', () => {
  const p = person()
  p[15].v = 0.2
  p[16] = point(-0.001, 0.47)
  const { review, apply } = scene([p], [object('bottle', 0.03)])
  assert.deepEqual(review().options, [])
  assert.equal(apply().parts.prop, 0)
  const umbrella = object('umbrella')
  umbrella.box = [0.3, 0.04, 0.4, 0.25]
  assert.equal(contactDistance(point(0.5, 0.02), umbrella, 1), Infinity)
  assert.equal(contactDistance(point(0.5, 0.5), umbrella, 1), 0)
  assert.ok(contactDistance(point(0.54, 0.5), umbrella, 2) > 0.07)
})
test('one raised knee and an unrelated chair cannot imply both knees are bent or seated', () => {
  const p = person()
  p[25] = point(0.75, 0.5)
  p[27] = point(0.75, 0.7)
  const { draft, report } = scene([p], [object('chair', 0.1)])
  const motion = motionFor(report, draft, 1)
  assert.equal(motion.legs, 4)
  assert.doesNotMatch(motion.features.join(''), /坐姿|双腿弯曲/)
  p[26] = point(0.25, 0.5)
  p[28] = point(0.25, 0.7)
  assert.equal(describePose(p, 1, []).legs, 5)
  p[28].v = 0.3
  const cropped = describePose(p, 1, [])
  assert.equal(cropped.legs, null)
  assert.equal(cropped.frame, 2)
  assert.ok(cropped.notes.some((note) => note.includes('下肢')))
})

test('hand skeletons and gesture text follow the nearest visible wrist, excluding ties', () => {
  const { report, draft } = scene([person(0.4), person(0.6)], [])
  report.hands = [[point(0.54, 0.47)], [point(0.5, 0.47)], [point(0.33, 0.47)]]
  report.gestures = ['手指伸展', '手指收拢', '食指和中指伸出']
  draft.gesture = true
  assert.deepEqual(subjectHands(report, 0, 1).hands, [report.hands[2]])
  assert.match(describe(report, draft), /食指和中指伸出/)
  assert.doesNotMatch(describe(report, draft), /手指收拢|手指伸展/)
  draft.person = 1
  assert.deepEqual(subjectHands(report, 1, 1).hands, [report.hands[0]])
  assert.match(describe(report, draft), /手指伸展/)
  assert.doesNotMatch(describe(report, draft), /手指收拢|食指和中指伸出/)
  report.poses[1][16].v = 0
  assert.doesNotMatch(describe(report, draft), /手势/)
})
test('a renamed prop in a close portrait remains in the generated prompt unless framing is locked', () => {
  const p = person()
  for (const point of p.slice(23)) point.v = 0
  const { draft, apply } = scene([p])
  draft.names[0] = '白色搪瓷杯'
  const r = apply()
  assert.equal(r.parts.frame, 0)
  for (const lang of ['zh', 'en', 'sd']) assert.match(prompt(r, lang).positive, /白色搪瓷杯/)
  const locked = fromPreset(0)
  locked.parts.frame = 3
  assert.equal(apply(locked, ['frame']).parts.frame, 3)
})

test('a nearby hand can disambiguate an inferred umbrella shaft on either side of the photo', () => {
  for (const mirror of [false, true]) {
    const p = person()
    p[11] = point(0.67, 0.32)
    p[12] = point(0.33, 0.32)
    p[15] = point(0.56, 0.5)
    p[16] = point(0.37, 0.68)
    for (const joint of p.slice(23)) joint.v = 0
    // The left wrist is below the inferred end of the shaft. The other wrist
    // is nearer its centre line, but only the left hand reaches the shaft.
    const hand = Array.from({ length: 21 }, () => point(0.48, 0.55))
    hand[0] = point(0.39, 0.63)
    if (mirror) for (const joint of [...p, ...hand]) joint.x = 1 - joint.x
    const umbrella = { ...object('umbrella'), name: '雨伞', box: [0.17, 0.02, 0.66, 0.24] }
    const { draft, report, apply, review } = scene([p], [umbrella])
    report.hands = [hand]
    const side = mirror ? '右' : '左'
    assert.ok(describe(report, draft).includes('画面' + side + '侧手靠近雨伞'))
    assert.equal(review().options[0].both, false)
    assert.equal(review().chosen, null)
    assert.equal(apply().parts.prop, 0)
    draft.propByPerson[0] = 0
    const r = apply()
    assert.equal(r.parts.frame, 0)
    assert.equal(r.parts.prop, 2)
    assert.equal(r.parts[mirror ? 'right' : 'left'], 6)
    assert.ok(prompt(r).positive.includes('画面' + side + '侧手在肩旁握住伞柄'))
    assert.doesNotMatch(prompt(r).positive, /近景拍到上胸/)
    p[16].v = 0.2
    p[15].v = 0.2
    assert.equal(review().options.length, 0)
  }
})

test('waist-up framing keeps visible arms, while a portrait with no visible wrists stays close', () => {
  const p = person()
  for (const joint of p.slice(23)) joint.v = 0
  p[15].v = 0.1
  p[16] = point(0.62, 0.36)
  const { apply } = scene([p], [])
  assert.equal(apply().parts.frame, 0)
  assert.match(prompt(apply()).positive, /画面左侧前臂横过/)
  p[16] = point(0.51, 0.36)
  assert.doesNotMatch(describePose(p, 1, []).features.join(''), /横过/)
  p[16].v = 0.1
  assert.equal(apply().parts.frame, 3)
  assert.equal(apply(fromPreset(1), ['prop']).parts.frame, 0)
  assert.deepEqual(grip(apply(fromPreset(1), ['prop'])), [1, 6, 7])
})

test('switching subjects restores each manual movement, even a deliberately cleared field', () => {
  const { report, draft } = scene([person(0.25), person(0.75)], [])
  draft.motionEdited = true
  draft.motion = '抬起前臂'
  selectPerson(draft, 1)
  assert.equal(draft.motionEdited, false)
  assert.doesNotMatch(describe(report, draft), /抬起前臂/)
  draft.motionEdited = true
  draft.motion = ''
  selectPerson(draft, 0)
  assert.equal(draft.motion, '抬起前臂')
  assert.match(describe(report, draft), /抬起前臂/)
  selectPerson(draft, 1)
  assert.equal(draft.motionEdited, true)
  assert.equal(draft.motion, '')
  assert.doesNotMatch(describe(report, draft), /画面[左右]侧手/)
})
