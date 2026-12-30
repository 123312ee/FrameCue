import { test } from 'node:test'
import assert from 'node:assert/strict'
import { templates, templateById, templateShot, searchTemplates } from '../src/templates.ts'
import { restricted } from '../src/mixes.ts'
import { change, problems, readRecipe, readSaved } from '../src/engine.ts'
import { setDials } from '../src/rig-edits.ts'
import { lockSlot } from '../src/closet.ts'
import { photoMotion } from '../src/rig-presets.ts'
import { readGesture } from '../src/rig-import.ts'
import { poseRig } from '../src/pose3d-rig.ts'
import { direction } from '../src/direction.ts'
import { kitText } from '../src/template-kit.ts'
import { isStudy } from '../src/phone.ts'

const day = templates(false),
  night = templates(true)
const base = night.filter((t) => !t.variation)
const trio = base.filter((t) => t.cast >= 0 && t.cast < 3)
const example = (id) => base.find((t) => t.pose.id === id)
const fx = (id) => templateShot(example(id))

test('gallery preserves template links, credits, distinct looks and the three portrait series', () => {
  assert.deepEqual([day.length, night.length, base.length, trio.length], [800, 2700, 270, 132])
  assert.equal(new Set(day.map((t) => t.pose.id)).size, 200)
  assert.equal(new Set(day.map((t) => t.group)).size, 40)
  assert.equal(new Set(base.map((t) => t.pose.id)).size, 270)
  assert.equal(new Set(trio.map((t) => t.stance)).size, 8)
  assert.equal(base.filter((t) => isStudy(t.pose.id)).length, 150)
  for (const cast of [0, 1, 2]) assert.equal(trio.filter((t) => t.cast === cast).length, 44)
  for (const [id, code] of Object.entries({
    N0001: 'EP01',
    N0012: 'EP12',
    N0120: 'E412',
    N0121: 'EN01',
    N0139: 'EA01',
    N0259: 'EP01',
    N2581: 'E501',
    N2700: 'E512',
  }))
    assert.equal(templateById(id).pose.id, code)
  for (const bad of ['D0000', 'D0801', 'N2701', 'N001', '__proto__', ''])
    assert.equal(templateById(bad), undefined)
  for (const [platform, n] of [
    ['X', 28],
    ['Telegram', 72],
    ['原创', 170],
  ])
    assert.equal(base.filter((t) => t.platform === platform).length, n)
  const withLink = base.filter((t) => t.via)
  assert.equal(new Set(withLink.map((t) => t.via)).size, 100)
  for (const t of withLink) assert.match(t.via, /^https:\/\/(x\.com\/\w+\/status|t\.me\/\w+)\/\d+$/)
  const seen = new Set()
  for (const t of [...day, ...night]) {
    assert.equal(templateById(t.id), t)
    const ids = t.clothing.map((g) => g.id)
    assert.equal(new Set(t.clothing.map((g) => g.slot)).size, ids.length, t.id)
    const key = [t.pose.id, ...ids.sort()].join('/')
    assert.ok(!seen.has(key), t.id)
    seen.add(key)
  }
  for (const t of base) assert.equal(night.filter((x) => x.pose === t.pose).length, 10, t.id)
})

test('gallery search accepts common action terms and intersects garment filters', () => {
  for (const q of [
    '侧卧 吊带',
    '椅坐 丝袜',
    '蹲姿',
    '自拍',
    '梳头',
    '看书',
    '撑下巴',
    '白丝',
    '黑丝',
    'E502',
    '床沿',
    '侧睡',
    '交膝',
  ]) {
    assert.ok(searchTemplates(base, q).length, q)
  }
  assert.equal(searchTemplates(trio, '原图').length, 12)
  assert.ok(searchTemplates(trio, '敞开衣柜').some((t) => t.id === 'N0001'))
  assert.equal(searchTemplates(trio, 'N0001 木拱门').length, 0)
  assert.equal(searchTemplates(trio, 'n0002')[0].id, 'N0002')
  assert.equal(
    searchTemplates(trio, '看书').some((t) => t.pose.id === 'EP08'),
    true,
  )
  assert.equal(searchTemplates(trio, '手机').length < trio.length, true)
  for (const t of searchTemplates(base, '黑丝'))
    assert.ok(
      t.clothing.some((g) => g.slot === 'socks'),
      t.id,
    )
})

test('all 3500 templates resolve, retain their scope and generate clean prompts in all languages', () => {
  for (const t of [...day, ...night]) {
    const source = templateShot(t).recipe
    const r = readRecipe(source)
    assert.equal(r.custom.pose.en, source.custom.pose.en, t.id)
    assert.equal(r.custom.pose.bodyEn, source.custom.pose.bodyEn, t.id)
    assert.equal(restricted(r), t.night, t.id)
    assert.equal(r.custom.pose.code, 'FC2-' + t.pose.id)
    assert.deepEqual(problems(r), [], t.id)
    assert.deepEqual(poseRig(r).cautions, [], t.id)
    for (const lang of ['zh', 'en', 'sd']) {
      const p = direction(r, lang, false)
      assert.ok(p.motion && p.positive.includes('22') && p.negative, t.id)
      assert.doesNotMatch(p.positive, /\b(?:undefined|NaN|Infinity)\b|<script/, t.id)
      if (lang !== 'zh') assert.doesNotMatch(p.positive, /\p{Script=Han}/u, t.id)
    }
  }
})

test('partial application keeps locks, the face, lens, pose and scene independent', () => {
  const saved = fx('EP02')
  const before = structuredClone(saved)
  const next = example('EP03')
  const changed = templateShot(next, saved, new Set(), 'outfit')
  assert.deepEqual(changed.recipe.rig, saved.recipe.rig)
  assert.deepEqual(changed.recipe.custom.scene, saved.recipe.custom.scene)
  assert.deepEqual(changed.recipe.portrait, saved.recipe.portrait)
  assert.deepEqual(changed.recipe.environment, saved.recipe.environment)
  assert.notDeepEqual(changed.recipe.closet, saved.recipe.closet)
  const moved = templateShot(next, saved, new Set(), 'pose')
  assert.deepEqual(moved.recipe.closet, saved.recipe.closet)
  assert.deepEqual(moved.recipe.custom.scene, saved.recipe.custom.scene)
  assert.deepEqual(moved.recipe.custom.face, saved.recipe.custom.face)
  assert.notDeepEqual(moved.recipe.rig, saved.recipe.rig)
  const locked = templateShot(next, saved, new Set(['face', 'scene']))
  assert.deepEqual(locked.recipe.custom.scene, saved.recipe.custom.scene)
  assert.deepEqual(locked.recipe.custom.face, saved.recipe.custom.face)
  assert.deepEqual(saved, before)
  assert.throws(() => templateShot(next, saved, new Set(['outfit']), 'outfit'), /解锁/)
  assert.throws(() => templateShot(next, saved, new Set(['outfit', 'face', 'scene', 'pose'])), /解锁/)
  saved.recipe.closet = lockSlot(saved.recipe.closet, 'top')
  const pinned = templateShot(next, saved)
  assert.deepEqual(pinned.recipe.closet.pieces.top, saved.recipe.closet.pieces.top)
})

test('camera, contacts and garment-specific words follow the actual selection', () => {
  assert.match(direction(fx('EP01').recipe, 'zh', false).positive, /滑门推开/)
  assert.match(direction(fx('EP02').recipe, 'zh', false).positive, /对镜自拍/)
  const look = fx('EP04').recipe
  assert.doesNotMatch(photoMotion(change(look, { frame: 0 }), 'zh')?.text ?? '', /踝带|金属扣/)
  assert.equal(
    photoMotion({ ...look, rig: setDials(look.rig, 'rightArm', { dx: 23 }) }, 'zh'),
    undefined,
  )
  assert.equal(photoMotion({ ...look, rig: { ...look.rig, mirror: true } }, 'zh'), undefined)
  for (const [pose, zh, en] of [
    ['EP04', /踝带/, /buckle/i],
    ['E502', /鞋带/, /lace/i],
    ['ET07', /方扣/, /buckle/i],
    ['ER09', /袜口/, /stocking/i],
    ['E205', /耳饰/, /earring/i],
    ['E210', /袖口/, /cuff/i],
    ['ET05', /颈链/, /necklace/i],
    ['E209', /系带/, /halter/i],
  ]) {
    const shot = fx(pose)
    const swap = templateShot(example('EP01'), shot, new Set(), 'outfit')
    for (const [lang, re] of [
      ['zh', zh],
      ['en', en],
    ]) {
      assert.match(direction(shot.recipe, lang, false).motion, re, pose)
      assert.doesNotMatch(direction(swap.recipe, lang, false).motion, re, pose)
    }
  }
})
test('a photo kit restores a private recipe and directly importable gesture without embedding a photo', () => {
  for (const t of trio) {
    const docs = kitText(t)
    const [saved] = readSaved(JSON.parse(docs['FrameCue.json']))
    assert.ok(saved.private)
    const move = JSON.parse(docs['gesture.json'])
    assert.equal(move.format, 'framecue-gesture/1')
    assert.deepEqual(readGesture(saved.recipe, move).recipe.rig, saved.recipe.rig)
    assert.doesNotMatch(docs['FrameCue.json'], /blob:|data:image|file:\/\//)
    assert.match(docs['reference-zh.txt'], /图一.*图二/)
    assert.ok(docs['sd.txt'].includes('Negative prompt'))
  }
})
