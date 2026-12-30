import { test } from 'node:test'
import assert from 'node:assert/strict'
import cues from '../art/phone-cues.json' with { type: 'json' }
import { change } from '../src/engine.ts'
import { direction } from '../src/direction.ts'
import { photoMotion } from '../src/rig-presets.ts'
import { templates, templateShot } from '../src/templates.ts'

const trio = templates(true).filter((t) => !t.variation && t.cast >= 0 && t.cast < 3)
const sample = (id) => templateShot(trio.find((t) => t.pose.id === id)).recipe

test('subject sides in the 132 originals survive English and cropped SD prompts', () => {
  assert.equal(trio.length, 132)
  for (const t of trio) {
    const id = t.pose.id
    // Bilateral cues and screen directions do not identify a particular hand.
    const upper = cues[id][0].replaceAll('左右', '').replace(/画面[左右]/g, '')
    if (!/[左右]/.test(upper)) continue
    const crop = change(templateShot(t).recipe, { frame: 0 })
    for (const lang of ['en', 'sd']) {
      const words = photoMotion(crop, lang).text
      if (upper.includes('左')) assert.match(words, /\bleft\b/i, id)
      if (upper.includes('右')) assert.match(words, /\bright\b/i, id)
    }
  }
  assert.match(photoMotion(sample('EQ06'), 'sd').text, /left foot forward/)
  assert.match(cues.E501[3], /toes.*right edge of the frame/)
  assert.match(cues.E510[4], /gaze toward frame right/)
})

test('N0008 keeps the supporting hand and page hand distinct even in a shorter crop', () => {
  const r = sample('EP08')
  for (const shot of [r, change(r, { frame: 0 })]) {
    const sd = direction(shot, 'sd', false)
    assert.match(sd.motion, /prone.*chin.*right palm, left fingertips.*open book.*turn page/)
    assert.ok(sd.positive.includes(sd.motion))
    assert.match(direction(shot, 'en', false).motion, /chin in the right hand.*left fingertips.*page/)
    assert.match(direction(shot, 'zh', false).motion, /右掌托住下巴.*左手指腹轻贴书页，准备翻页/)
  }
})

test('mirror phones, camera controls and hair gestures stay on the intended side', () => {
  const short = (id) => photoMotion(change(sample(id), { frame: 0 }), 'sd').text
  for (const id of ['EP02', 'EP06', 'EQ06', 'E208'])
    assert.match(short(id), /mirror selfie.*phone.*left hand.*single reflection/, id)
  assert.match(short('E208'), /right fingertips just below shoulder/)
  assert.match(short('E508'), /right index finger.*shutter, left palm under lens/)
  assert.match(short('E506'), /right hand tucking hair.*left wrist on knee/)
})

test('chair and cushion cues follow visible contacts without guessing an obscured hand', () => {
  assert.match(cues.EP05[0], /右手指尖轻触耳垂.*左手沿椅子外侧自然垂下/)
  assert.match(cues.EP05[4], /right fingertips by earlobe, left hand hanging down outside chair/)
  assert.match(cues.ER03[0], /右手.*胸前.*视线朝向镜头.*左掌.*坐垫边缘/)
  assert.match(
    cues.ER03[4],
    /right hand.*white cup at chest level, left palm.*seat cushion.*gaze toward camera/,
  )
  assert.match(cues.ES11[4], /right elbow on cushion, right hand in hair behind ear/)
  assert.doesNotMatch(cues.ES11.join(' '), /另一手|左手|膝前|left hand|free hand|in front of the knees/i)
})
