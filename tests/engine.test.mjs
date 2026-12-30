import test from 'node:test'
import assert from 'node:assert/strict'
import { fields, presets, poses, ratios } from '../src/catalog.ts'
import {
  change,
  applyPose,
  matchingPose,
  matchingPreset,
  fromPreset,
  keys,
  prompt,
  problems,
  fixSome,
  useProp,
  shuffle,
  exportSaved,
  readSaved,
  maxSaved,
  readRecipe,
  readCustom,
  diff,
} from '../src/engine.ts'
import { studioJoints } from '../src/drawing.ts'
import { keywords } from '../src/tags.ts'
import { studioPose } from '../src/skeleton.ts'

const fresh = () => fromPreset(0)
test('every catalog value has two usable descriptions and a short keyword', () => {
  for (const [k, opts] of Object.entries(fields)) {
    assert.equal(keywords[k].length, opts.length, k)
    for (const [i, o] of opts.entries()) {
      assert.ok(o.name && o.zh && o.en)
      assert.ok(keywords[k][i] || (k === 'prop' && i === 0))
    }
  }
})
test('sample, pose and ratio round trips are independent', () => {
  for (let i = 0; i < presets.length; i++) {
    const r = fromPreset(i)
    assert.equal(matchingPreset(r), i)
    assert.equal(matchingPose(r), presets[i].pose)
    assert.deepEqual(problems(r), [])
    r.ratio = 2
    assert.equal(matchingPreset(r), i)
    assert.equal(matchingPreset(change(r, { style: 4 })), -1)
    assert.equal(matchingPreset({ ...r, subject: 'One adult with round glasses' }), -1)
    for (const lang of ['zh', 'en', 'sd']) {
      const out = prompt(r, lang)
      assert.ok(out.positive.includes(ratios[2]))
      assert.ok(out.negative.length > 20)
      assert.doesNotMatch(out.positive, /NaN|undefined|\\u0000/)
      if (lang !== 'zh') assert.doesNotMatch(out.positive, /\p{Script=Han}/u)
      if (lang === 'sd') assert.doesNotMatch(out.positive, /\./)
    }
  }
})
test('gesture and prop text matches cup, umbrella, phone and crossed arms', () => {
  assert.match(prompt(fromPreset(1)).positive, /绕住杯把.*托住杯底/)
  assert.match(prompt(fromPreset(2)).positive, /伞柄.*伞轴/)
  assert.match(prompt(fromPreset(5)).positive, /前臂.*交叠/)
  assert.match(prompt(useProp(fresh(), 6)).positive, /手机侧边/)
  const box = useProp(fromPreset(1), 0)
  assert.equal(box.parts.right, 0)
  assert.doesNotMatch(prompt(box).positive, /杯/)
})
test('near portraits omit off-camera feet and hand props', () => {
  const r = change(fromPreset(3), { frame: 3 })
  assert.doesNotMatch(prompt(r).positive, /球拍|双脚|膝盖/)
  assert.match(problems(r)[0].title, /动作/)
  assert.equal(fixSome(r, new Set(['frame'])).parts.frame, 3)
  assert.equal(fixSome(r, new Set()).parts.frame, 1)
})
test('all full-length poses fit every ratio and the 18-point exports', () => {
  for (let i = 0; i < poses.length; i++)
    for (let a = 0; a < ratios.length; a++) {
      const r = change(applyPose(fromPreset(i % 6), i), { frame: 1 })
      r.ratio = a
      assert.equal(matchingPose(r), i)
      assert.ok(studioJoints(r).every((p) => [p.x, p.y, p.v].every(Number.isFinite)))
      const doc = studioPose(r)
      const [w, h] = ratios[a].split(':').map(Number)
      assert.equal(doc.canvas_width * h, doc.canvas_height * w)
      const joints = doc.people[0].pose_keypoints_2d
      assert.equal(joints.length, 54)
      assert.ok(
        joints.every((n, j) =>
          j % 3 === 2 ? n === 1 : n >= 0 && n < (j % 3 ? doc.canvas_height : doc.canvas_width),
        ),
        poses[i].name + ' ' + ratios[a],
      )
    }
  const zoom = studioPose(change(fresh(), { frame: 3 }))
  assert.deepEqual(zoom.people[0].pose_keypoints_2d.slice(30, 33), [0, 0, 0])
})
test('quality checks explain inconsistent equipment, hands, seat and lighting', () => {
  for (const [values, issue] of [
    [{ prop: 5, left: 1, right: 3 }, '握持'],
    [{ left: 7 }, '道具'],
    [{ left: 11 }, '膝盖'],
    [{ outfit: 5 }, '口袋'],
    [{ head: 5, torso: 0 }, '回眸'],
    [{ scene: 2 }, '光线'],
    [{ light: 2 }, '光源'],
    [{ left: 10 }, '画幅'],
  ]) {
    const r = change(fresh(), values)
    assert.ok(
      problems(r).some((f) => f.title.includes(issue)),
      issue,
    )
    assert.deepEqual(problems(fixSome(r, new Set())), [], issue)
  }
})
test('seeded random mixes keep locks and never mutate the source', () => {
  let seed = 11
  const rng = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  for (let i = 0; i < 400; i++) {
    const r = fromPreset(i % 6),
      before = structuredClone(r)
    const ls = i % 3 ? new Set([keys[i % keys.length], 'ratio']) : new Set()
    const b = shuffle(r, ls, rng)
    for (const k of ls)
      assert.equal(k === 'ratio' ? b.ratio : b.parts[k], k === 'ratio' ? r.ratio : r.parts[k], k)
    if (!ls.size) assert.deepEqual(problems(b), [])
    assert.deepEqual(r, before)
    assert.deepEqual(readRecipe(b), b)
  }
})
test('long English rig descriptions survive backup without lifting other card limits', () => {
  const en = 'finger and wrist, '.repeat(64) + 'left foot pointing out'
  const card = { name: '手脚', zh: '左脚尖向外', en, bodyEn: en, gazeEn: en }
  for (const code of ['FC2-EP08', 'RIG-EDIT']) {
    const recipe = fresh()
    recipe.custom.pose = { ...card, code }
    const [saved] = readSaved(JSON.parse(exportSaved([{ title: code, recipe }])))
    const pose = saved.recipe.custom.pose
    assert.equal(pose.en, en)
    assert.equal(pose.bodyEn, en)
    assert.equal(pose.gazeEn.length, 900)
    const long = readCustom({ ...card, code, en: en.repeat(3), bodyEn: en.repeat(3) })
    assert.equal(long.en.length, 2048)
    assert.equal(long.bodyEn.length, 2048)
  }
  assert.equal(readCustom({ ...card, code: 'A1' }).en.length, 900)
})

test('custom cards are portable text and discard markup-bearing metadata', () => {
  const r = fresh()
  const custom = readCustom({
    code: 'A1',
    name: 'A',
    zh: '测试图卡',
    file: 'external.js',
    swatch: 'red; url(file)',
    url: 'data:x',
  })
  assert.deepEqual(custom, { code: 'A1', name: 'A', zh: '测试图卡' })
  r.custom.outfit = custom
  assert.equal(prompt(r, 'en').extraLanguage, true)
  assert.equal(shuffle(r, new Set(['outfit'])).custom.outfit.code, 'A1')
  assert.deepEqual(diff(r, fresh()), ['穿搭'])
  const items = [{ title: 'mug', recipe: r }]
  assert.deepEqual(readSaved(JSON.parse(exportSaved(items))), items)
  assert.throws(() => readSaved({ format: 'framecue/2', items }))
  assert.throws(() => readSaved({ format: 'framecue/1', items: Array(maxSaved + 1).fill(items[0]) }))
  assert.throws(() => readCustom({ ...custom, code: 'a/../b' }))
  for (const value of [99, -1, 0.5, '3', Infinity, null, {}, undefined]) {
    assert.throws(() => readRecipe({ ...r, parts: { ...r.parts, face: value } }))
  }
})
