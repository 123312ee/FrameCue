import test from 'node:test'
import assert from 'node:assert/strict'
import {
  changeColor,
  changeCloset,
  currentCloset,
  customPiece,
  slotEdit,
  pieceFor,
  pieceText,
} from '../src/closet.ts'
import { direction, localTags } from '../src/direction.ts'
import { localDraft } from '../src/generation-draft.ts'
import { change } from '../src/engine.ts'
import { catalog } from '../src/library.ts'
import { compose, startLens, savedCamera } from '../src/stage.ts'
import { templateShot, templateById } from '../src/templates.ts'
import { templateGuide, matchingTemplateTags } from '../src/template-kit.ts'
import { withEdits } from '../src/rig-import.ts'
import { mirrorEdits, setDials } from '../src/rig-edits.ts'

const pack = catalog()
const flowers = pack.examples.find((ex) => ex.publicInput === 430).recipe
const reading = templateShot(templateById('N0008')).recipe
const pillow = templateShot(templateById('N0009')).recipe
const shot = (recipe) => compose({ recipe }, pack, 540)
function turn(recipe, yaw) {
  const camera = { ...startLens(shot(recipe)), yaw }
  return compose({ recipe, orbit: savedCamera(recipe, camera) }, pack, 540)
}
const mirrored = (recipe) => withEdits(recipe, mirrorEdits(recipe.rig))

test('recolouring a single layer replaces its primary shade across prompts without losing the piping', () => {
  for (const r of [reading, pillow]) {
    const base = currentCloset(r).pieces.bottom
    const edited = changeColor(r, 'bottom', '#ff0000')
    const frame = shot(edited)
    for (const lang of ['zh', 'en', 'sd']) {
      const d = frame.text(lang)
      const red = lang === 'zh' ? /朱红/ : /crimson/i
      const duplicate = /朱红(?:牛乳|鼠尾)|crimson (?:milky|soft blue)|象牙白暖白|ivory warm white/i
      for (const words of [d.look.wardrobe, d.positive, d.photo]) {
        assert.doesNotMatch(words, duplicate)
        assert.match(words, red)
      }
      const local = localDraft(frame, lang).positive
      assert.doesNotMatch(local, duplicate)
      assert.match(local, /crimson/i)
      assert.equal(
        direction(changeColor(edited, 'bottom', base.color), lang, false).look.wardrobe,
        direction(r, lang, false).look.wardrobe,
      )
    }
  }
  const red = changeColor(pillow, 'bottom', '#ff0000')
  assert.match(direction(red, 'zh').look.wardrobe, /朱红全长睡裤.*白色细边/)
  assert.match(direction(red, 'en').look.wardrobe, /crimson lounge pants.*white piping/i)
  assert.match(direction(red, 'sd').look.wardrobe, /crimson lounge pants.*white piping/i)
  assert.doesNotMatch(direction(change(red, { frame: 3 }), 'zh').look.wardrobe, /睡裤|朱红/)
  assert.doesNotMatch(turn(red, 180).text('zh').look.wardrobe, /翻领|领口|鼠尾/)
})

test('shared weave is described once and both garments retain material ownership', () => {
  const red = changeColor(reading, 'bottom', '#ff0000')
  const zh = direction(red, 'zh').look.wardrobe
  const en = direction(red, 'en').look.wardrobe
  assert.equal(zh.split('细腻珠光沿悬垂褶线移动').length, 2)
  assert.equal(en.split('pearly light following fluid folds').length, 2)
  assert.match(zh, /真丝.*睡衣.*真丝.*睡裤|上衣.*下装.*真丝|睡衣.*真丝.*睡裤.*真丝/)
  const c = currentCloset(red)
  const linen = changeCloset(red, slotEdit(c, 'bottom', { ...c.pieces.bottom, fabric: 'linen' }, true))
  assert.match(direction(linen, 'zh').look.wardrobe, /真丝.*朱红睡裤.*亚麻/)
  assert.doesNotMatch(direction(linen, 'en').look.wardrobe, /crimson.*silk/i)
  assert.doesNotMatch(
    pieceText({ ...pieceFor('eve310'), fabric: 'linen', color: '#ff0000' }),
    /牛乳|缎面/,
  )
})

test('contrasting details and independently named layers survive a primary colour edit', () => {
  const layer = customPiece(
    'top',
    '酒红白边上衣内搭黑色背心',
    'wine red top with white piping over a black tank',
  )
  const changed = { ...layer, color: '#ff0000' }
  assert.match(pieceText(changed), /朱红白边上衣内搭黑色背心/)
  assert.match(pieceText(changed, 'sd'), /crimson top with white piping over a black tank/)
  const red = changeColor(flowers, 'dress', '#ff0000')
  const f = shot(red)
  assert.match(f.text('zh').photo, /朱红.*乳白花枝/)
  assert.match(f.text('en').positive, /crimson.*ivory flower spray/i)
  assert.doesNotMatch(f.text('sd').positive, /\bmint\b/i)
})

test('the object grip and hair gesture precede indistinct background flowers in local tags', () => {
  const f = shot(flowers)
  const grip = /frame left hand gripping [^,]*bouquet[^,]*(?:tie|binding|tied|bound)/i
  const hair = /frame right hand [^,]*hair[^,]*ear/i
  for (const text of [f.text('sd').motion, localTags(f.text('sd')), localDraft(f, 'zh').positive]) {
    assert.match(text, grip)
    assert.match(text, hair)
    if (text.includes('metal buckets')) assert.ok(text.search(grip) < text.indexOf('metal buckets'))
  }
  assert.doesNotMatch(shot(change(flowers, { frame: 3 })).text('sd').motion, /bouquet/)
  assert.doesNotMatch(shot(change(flowers, { prop: 1 })).text('sd').motion, /bouquet/)
})

test('reading includes both hands, gaze and bent legs in the active SD draft', () => {
  const f = shot(reading)
  for (const words of [f.text('sd').motion, localDraft(f, 'zh').positive]) {
    assert.match(words, /prone.*chin.*right palm.*left fingertips.*open book/)
    assert.match(words, /eyes lowered|looking down|downcast eyes/)
    assert.match(words, /bent knees.*crossed (?:feet|ankles)/)
  }
  const cropped = shot(change(reading, { frame: 0 })).text('sd')
  assert.doesNotMatch(cropped.motion, /crossed feet|bent knees/)
  const kit = templateGuide(templateById('N0008'), pack)
  assert.match(
    matchingTemplateTags(kit, pack),
    /right palm.*left fingertips.*eyes lowered.*crossed feet/,
  )
  assert.equal(matchingTemplateTags({ ...kit, prompt: kit.prompt + '。' }, pack), undefined)
  const altered = structuredClone(kit)
  altered.map.people[0].pose_keypoints_2d[12] += 1
  assert.equal(matchingTemplateTags(altered, pack), undefined)
})

test('changing the camera updates screen sides and mirroring changes the anatomical grip', () => {
  const front = turn(flowers, 0)
  const rear = turn(flowers, 180)
  const mirror = shot(mirrored(flowers))
  assert.match(front.text('sd').motion, /her right hand[^,]*gripping[^,]*bouquet/)
  assert.match(rear.text('sd').motion, /her right hand[^,]*gripping[^,]*bouquet/)
  assert.match(mirror.text('sd').motion, /her left hand[^,]*gripping[^,]*bouquet/)
  assert.match(front.text('zh').photo, /人物右手[^。]*画面[^。]*左/)
  assert.match(rear.text('zh').photo, /人物右手[^。]*画面[^。]*右/)
  assert.match(rear.text('sd').motion, /her right hand[^,]*bouquet[^,]*right/)
  assert.doesNotMatch(turn(reading, 180).text('sd').motion, /eyes lowered/)
  assert.doesNotMatch(shot(reading).text('zh').photo, /鞋底/)
  assert.doesNotMatch(rear.text('zh').photo, /看向镜头|闭唇浅笑/)
})

test('photographic copy uses visible contact and weight while preserving the technical draft and literal edits', () => {
  const mirror = shot(mirrored(reading)).text('zh')
  assert.match(mirror.photo, /左掌托住下巴.*右手指腹.*书页/)
  assert.match(mirror.positive, /°/)
  assert.doesNotMatch(mirror.photo, /°|参考图|FACE|HAIR|POSE|OUTFIT/)
  const close = shot(change(reading, { frame: 3 })).text('zh')
  assert.doesNotMatch(close.photo, /书页|双脚|下装/)
  const changed = { ...reading, rig: setDials(reading.rig, 'leftArm', { dx: 23 }) }
  assert.doesNotMatch(shot(changed).text('zh').photo, /左手指腹轻贴书页/)
  for (const lang of ['zh', 'en', 'sd']) {
    const edit = { lang, positive: '  keep 17° and repeats, repeats!\n', negative: ' untouched ' }
    const f = shot({ ...reading, edit })
    assert.equal(f.text(lang).positive, edit.positive)
    assert.equal(f.text(lang).photo, edit.positive)
    assert.equal(localDraft(f, lang).positive, edit.positive)
    assert.equal(localDraft(f, lang).negative, edit.negative)
  }
})

test('concealed grasp is distinguished from a visible grip without hiding or moving OpenPose points', () => {
  const front = turn(flowers, 0),
    back = turn(flowers, 180)
  const saved = structuredClone(back.guide().doc)
  assert.match(back.text('zh').photo, /握[^。]*遮挡/)
  assert.match(back.text('sd').motion, /gripp[^,]+occluded/i)
  assert.match(back.text('en').photo, /gripp[^.]+occluded/i)
  assert.doesNotMatch(front.text('en').photo, /occluded/i)
  assert.doesNotMatch(front.text('zh').photo, /遮挡/)
  assert.deepEqual(back.guide().doc, saved)
})
