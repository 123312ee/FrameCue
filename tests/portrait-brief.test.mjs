import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fromPreset } from '../src/engine.ts'
import { numberedId, pickEdit } from '../src/portrait-search.mjs'
import { singleFrame, photoPrompt, photoDependencies } from '../src/portrait-brief.ts'

const photo = {
  width: 600,
  height: 900,
  view: '正面',
  framing: '全身',
  clothing: '羊毛衫',
  scene: '书房',
}
const boundary = '\r\n\r\n遮挡与画面边界\r\n'

test('the eight reviewed looks keep visible hair and light independently of wardrobe and set', () => {
  const base = fromPreset(0)
  for (const n of [841, 368, 836, 29, 410, 848, 133, 854]) {
    const asset_id = numberedId('#' + n)
    const { hair, light } = pickEdit(asset_id)
    assert.ok(hair && light)
    const row = { ...photo, asset_id, sha256: asset_id.slice(2).toLowerCase().padEnd(64, '0') }
    const words = '两手出画。'
    for (const outfit of [true, false])
      for (const scene of [true, false])
        for (const mine of [true, false]) {
          const result = photoPrompt(base, row, words, outfit, scene, mine)
          assert.equal(result.includes(hair), !mine)
          assert.equal(result.includes(light), !scene)
          assert.ok(result.includes(words))
        }
    assert.ok(!photoPrompt(base, { ...row, sha256: '0'.repeat(64) }, words).includes(hair))
    if (n === 29) {
      const other = { ...row, scene: '户外舞台、日光侧照、黑柄银头话筒' }
      const prompt = photoPrompt(base, other, '双手及话筒没入画面下方。')
      assert.doesNotMatch(prompt, /话筒/)
      assert.match(prompt, /双手在画面下方出画/)
    }
    if (n === 836) assert.doesNotMatch(photoPrompt(base, row, '两脚抬起，脚跟相抵。'), /相抵/)
    if (n === 854) assert.match(photoPrompt(base, row, '以指节抵住下巴。'), /靠近下巴/)
  }
})

test('a multi-sentence comparison ends at the separate crop notes', () => {
  const motion = '右手举过肩。左手轻扶发髻。'
  const comparison = '与同组第一张相比，镜头推近。右手从桌沿抬起。构图由横转竖。'
  const hidden = '枫叶挡住右耳。鞋尖在画外。'
  const raw = motion + comparison + boundary + hidden
  assert.equal(singleFrame(raw), motion + '\n' + hidden)
  const text = photoPrompt(fromPreset(0), photo, raw, false, true)
  assert.ok(text.includes(motion) && text.includes(hidden))
  assert.doesNotMatch(text, /第一张|桌沿|横转竖/)
  assert.deepEqual(photoDependencies(raw, text, false, true), ['枫叶'])
  assert.equal(singleFrame('与灯罩相隔一掌。手掌朝上。'), '与灯罩相隔一掌。手掌朝上。')
})

test('shoe substitution removes only the barefoot qualifier and keeps support geometry', () => {
  const recipe = fromPreset(0)
  recipe.parts.shoes = 4
  const raw = '赤足前掌踩住席边，右手举起红叶。'
  const text = photoPrompt(recipe, photo, raw, true, true)
  assert.match(text, /高跟鞋/)
  assert.match(text, /前脚掌踩住席边/)
  assert.doesNotMatch(text, /赤足/)
  assert.deepEqual(photoDependencies(raw, text, true, true), ['席边', '红叶'])
  assert.ok(photoPrompt(recipe, photo, raw, false, true).includes(raw))
  assert.match(
    photoPrompt(recipe, photo, '两只赤足并拢。光脚站在台阶上。', true),
    /两只脚并拢。站在台阶上。/,
  )
  recipe.parts.shoes = 0
  assert.ok(photoPrompt(recipe, photo, raw, true).includes(raw))
})

test('retained contact and obstruction cues cover supports, garments and carried items', () => {
  for (const [raw, scene, outfit] of [
    ['俯卧在席面上，双肘倚住小垫。', ['席面', '小垫'], []],
    ['左臂贴垫，手腕伸到席边。', ['席边', '贴垫'], []],
    ['侧脸朝前，双臂交叉压在石沿。', ['石沿'], []],
    ['右手捏着枫叶，左腕被瓷瓶挡住。', ['瓷瓶', '枫叶'], ['枫叶']],
    ['手包贴住裙面，手指压在手包上。', ['手包'], ['裙面', '手包']],
    ['左腕露出袖口，腕表贴着下巴。', [], ['袖口', '腕表']],
    ['左手托着手机，手背靠着卡座。', ['卡座', '手机'], ['手机']],
    ['背后露出泳装系带。' + boundary + '枫叶遮住侧脸。', ['枫叶'], ['泳装系带', '枫叶']],
  ]) {
    assert.deepEqual(photoDependencies(raw, raw, false, true), scene, raw)
    assert.deepEqual(photoDependencies(raw, raw, true, false), outfit, raw)
    assert.deepEqual(photoDependencies(raw, raw, false, false), [], raw)
  }
})

test('uncertain, offscreen and edited-away objects do not trigger contact reminders', () => {
  const hidden = '无法确认是否握着麦克风。' + boundary + '双手及话筒没入画面下方。'
  assert.deepEqual(photoDependencies(hidden, hidden, true, true), [])
  const raw = '双手包住手机，手肘没有碰到扶手。桌沿在画外，脚下是台阶。'
  assert.deepEqual(photoDependencies(raw, raw, true, true), ['台阶', '手机'])
  assert.deepEqual(photoDependencies(raw, '手机未入镜。双脚落在台阶上。', true, true), ['台阶'])
  assert.deepEqual(photoDependencies(raw, '双手空着，双脚并拢。', true, true), [])
  assert.deepEqual(photoDependencies('手贴席面，脚靠席边。', '脚靠席边。', false, true), ['席边'])
})
