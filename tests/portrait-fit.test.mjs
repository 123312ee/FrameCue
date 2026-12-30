import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync as read } from 'node:fs'
import { createHash } from 'node:crypto'
import catalog from '../tools/portraits/packs.json' with { type: 'json' }
import { direction } from '../src/direction.ts'
import { firstLook } from '../src/mixes.ts'
import { readRecipe } from '../src/engine.ts'
import { poseRig } from '../src/pose3d-rig.ts'
import { articulated } from '../src/rig-language.ts'
import { setDials } from '../src/rig-edits.ts'
import { clearance, chain } from '../src/rig-solve.ts'
import { dot, len, sub } from '../src/rig-vectors.ts'
import { applyRigPreset, rigPresets } from '../src/rig-presets.ts'
import { gestureLimbs, readGesture } from '../src/rig-import.ts'
import { portraitGesture, portraitFolders, portraitIndex, searchPortraits } from '../src/portraits.ts'
import { findPacks, limbLabel } from '../src/portrait-search.mjs'
import { fitPortrait, suggestedBase, suggestedDoubleSupport, lockedLimbs } from '../src/portrait-pose.ts'
import {
  photoControl,
  photoGuideStatus,
  photoPrompt,
  singleFrame,
  checkedBrief,
} from '../src/portrait-brief.ts'

const root = new URL('../assets/portraits/', import.meta.url)
const file = (name) => read(new URL(name, root))
const rows = portraitIndex(file('index.jsonl').toString()).rows
function get(id) {
  const row = rows.find((r) => r.asset_id === id)
  assert.ok(row)
  const raw = file(row.files.keypoints)
  assert.equal(createHash('sha256').update(raw).digest('hex'), row.checksums.keypoints)
  return { row, pose: portraitGesture(JSON.parse(raw), row), action: file(row.files.action).toString() }
}
const seated = get('FC00E79E4D0DA24686'),
  standing = get('FC7DE71A7AF3B8FDE9')
const original = firstLook(true)

function observed(joints) {
  const points = Array(54).fill(0)
  for (const [i, [x, y]] of Object.entries(joints)) points.splice(3 * Number(i), 3, x, y, 1)
  return { canvas_width: 401, canvas_height: 601, people: [{ pose_keypoints_2d: points }] }
}

test('frontal photo wrists prefer a visible solution, ambiguous views keep the original depth prior', () => {
  const torso = {
    0: [200, 70],
    2: [120, 180],
    3: [115, 340],
    4: [100, 440],
    5: [280, 185],
    6: [325, 350],
    7: [265, 430],
    8: [140, 470],
    11: [240, 470],
  }
  const pose = observed({ ...torso, 14: [180, 50], 15: [220, 50] })
  const before = structuredClone(pose)
  const depth = (rig) => rig.arms.map((arm) => dot(sub(arm.wrist, arm.shoulder), rig.body[2]))
  assert.ok(depth(poseRig(readGesture(original, pose, 3).recipe))[0] < -10)
  assert.ok(depth(poseRig(fitPortrait(original, pose, 3))).every((x) => x > 0))
  assert.deepEqual(pose, before)
  for (const eyes of [{}, { 14: [220, 50], 15: [180, 50] }]) {
    const ambiguous = observed({ ...torso, ...eyes })
    assert.deepEqual(fitPortrait(original, ambiguous, 3), readGesture(original, ambiguous, 3).recipe)
  }
})

test('raised knees need a floor cue to suggest a mat and feet stay grounded without ankle locks', () => {
  assert.equal(suggestedBase('抱膝坐', ['坐在草地上']), 'AO06')
  assert.equal(suggestedBase('并膝坐', ['双膝屈起', '臀部落在席面']), 'AO06')
  assert.equal(suggestedBase('屈膝坐在椅上', ['并非席地']), 'AM03')
  assert.equal(suggestedBase('席地侧坐'), 'AO08')
  const pose = observed({
    0: [200, 140],
    2: [150, 205],
    3: [125, 315],
    4: [120, 210],
    5: [290, 170],
    6: [240, 240],
    7: [235, 130],
    8: [180, 415],
    9: [145, 280],
    10: [120, 475],
    11: [260, 420],
    12: [200, 285],
    13: [180, 480],
    14: [180, 130],
    15: [220, 110],
  })
  for (const angle of [0, 3]) {
    const start = { ...original, parts: { ...original.parts, angle } }
    const next = fitPortrait(start, pose, 15, 'AO06')
    const rig = poseRig(next)
    assert.equal(next.parts.angle, angle)
    assert.equal(lockedLimbs(next), 0)
    assert.equal(rig.mode, 'mat')
    for (const leg of rig.legs) {
      assert.ok(leg.knee[1] > leg.hip[1])
      assert.ok(Math.abs(leg.ankle[1] - rig.ground - clearance(leg.shoe)) < 0.1)
    }
  }
})

test('prone elbow and palm clear the support while a raised wrist stays raised', () => {
  const pose = observed({
    0: [170, 240],
    2: [125, 310],
    3: [130, 480],
    4: [140, 340],
    5: [330, 305],
    6: [290, 475],
    7: [145, 495],
    14: [150, 220],
    15: [200, 220],
  })
  const recipe = fitPortrait(original, pose, 3, 'EZ01')
  const rig = poseRig(recipe)
  for (const arm of rig.arms) {
    for (const point of [arm.elbow, arm.wrist, arm.palm]) assert.ok(point[1] >= rig.ground)
  }
  assert.ok(rig.arms[0].wrist[1] > rig.ground + 15)
  assert.ok(rig.arms[1].wrist[1] < rig.ground + 8)
  const points = Array.from({ length: 18 }, (_, i) => ({ x: 0.5, y: 0.5, v: i === 7 ? 1 : 0 }))
  const describe = (lang) =>
    articulated(
      recipe,
      rig,
      points,
      lang,
      '',
      () => '',
      () => 'center',
    )
  assert.match(describe('zh'), /左手靠近支撑面/)
  assert.doesNotMatch(describe('zh'), /掌心|与脸同高|身后/)
  assert.match(describe('en'), /near the supporting surface/)
  assert.doesNotMatch(describe('en'), /palm |face height|behind her back/)
  rig.arms[1].adjusted = { ...rig.arms[1].adjusted, roll: 20 }
  assert.match(describe('zh'), /掌心/)
  assert.match(describe('en'), /palm /)
})

test('actual measured limbs agree with catalogue, editor and per-photo combined search', () => {
  const masks = new Map(
    catalog.flatMap((p) => {
      assert.equal(p.limbs.length, p.ids.length)
      return p.ids.map((id, i) => [id, p.limbs[i]])
    }),
  )
  for (const row of rows) {
    const { pose } = get(row.asset_id)
    const mask = gestureLimbs(pose)
    assert.equal(masks.get(row.asset_id), mask, row.asset_id)
    if (mask) assert.doesNotThrow(() => readGesture(original, pose))
    else assert.throws(() => readGesture(original, pose))
  }
  const n = (q) => findPacks(catalog, q).reduce((x, m) => x + m.matches.length, 0)
  assert.equal(n('可导入') + n('仅供参考'), masks.size)
  assert.equal(n('四肢齐全'), n('双臂可用＋双腿可用'))
  assert.equal(n('可导入＋仅供参考'), 0)
  assert.equal(n('泳装＋侧坐＋支撑＋全身＋四肢齐全＋' + seated.row.asset_id), 1)
  assert.equal(n('R18＋' + seated.row.asset_id), 0)
  assert.equal(limbLabel(3), '双臂可用')
  assert.equal(limbLabel(0), '仅供参考')
  assert.equal(limbLabel(undefined), '')
  assert.equal(searchPortraits([{ ...seated.row, limbs: 3 }], '双臂可用＋左腿可用').length, 0)
  assert.equal(searchPortraits([seated.row], '仅供参考').length, 0)
})

test('guide eligibility and wrist warnings match the joints even on cropped shots', () => {
  const have = (q) =>
    findPacks(catalog, q).flatMap(({ pack, matches }) => matches.map((i) => pack.ids[i]))
  const controls = have('有控制图')
  assert.equal(controls.length + have('无连线').length, catalog.flatMap((p) => p.ids).length)
  assert.equal(controls.length, have('可导入＋有控制图').length + have('仅二维').length)
  assert.equal(have('仅二维＋可导入').length, 0)
  assert.equal(have('有控制图＋无连线').length, 0)
  assert.deepEqual(have('腕点复核＋无连线'), ['FC6C4B83710849D4AE'])
  assert.equal(have('腕点复核＋R18').length, 0)
  assert.equal(have('有控制图＋R18').length, 0)
  assert.equal(have('仅二维＋动作=侧坐').includes(seated.row.asset_id), false)
  for (const r of rows) {
    const { pose } = get(r.asset_id)
    const status = photoGuideStatus(pose)
    assert.equal(catalog[0].guides[catalog[0].ids.indexOf(r.asset_id)], status)
    assert.equal(controls.includes(r.asset_id), !!photoControl(pose))
  }
  assert.equal(limbLabel(0, 'pose'), '仅二维')
  assert.equal(limbLabel(0, 'isolated'), '无连线')
  assert.equal(limbLabel(0, 'wrist'), '仅二维')
  assert.equal(searchPortraits([seated.row], '腕点复核').length, 0)
})

test('a measured side sit retains clothing and setting, uses a seat in three languages and survives a roundtrip', () => {
  const { pose, row } = seated
  const start = structuredClone(original),
    data = structuredClone(pose)
  const base = suggestedBase(row.action, row.details)
  assert.equal(base, 'AN01')
  const next = fitPortrait(start, pose, 15, base)
  assert.equal(poseRig(next).mode, 'seat')
  assert.deepEqual(start, original)
  assert.deepEqual(pose, data)
  for (const k of ['closet', 'ratio', 'subject', 'portrait']) assert.deepEqual(next[k], start[k])
  for (const k of ['scene', 'light', 'outfit', 'hair', 'face'])
    assert.equal(next.parts[k], start.parts[k])
  const copy = readRecipe(JSON.parse(JSON.stringify(next)))
  for (const lang of ['zh', 'en', 'sd']) {
    const text = direction(next, lang, false).motion
    assert.match(text, lang === 'zh' ? /坐/ : /seat|sitting/i)
    assert.doesNotMatch(text, /双脚同时离地|airborne/)
    assert.equal(direction(copy, lang, false).motion, text)
  }
})
test('a supported leg is grounded, airborne and uncertain annotations do not imply contact', () => {
  const { row, pose } = standing
  const base = suggestedBase(row.action, row.details)
  assert.equal(base, 'AA01')
  const next = fitPortrait(original, pose, 15, base)
  const rig = poseRig(next)
  assert.ok(rig.legs.some((leg) => leg.ankle[1] - rig.ground - Math.max(2, clearance(leg.shoe)) <= 2))
  assert.doesNotMatch(direction(next, 'zh', false).motion, /双脚同时离地/)
  assert.equal(suggestedBase('空中折叠倒转', ['脚离地', '前一帧站在板上']), '')
  assert.equal(suggestedBase('水中展臂', ['腿脚和承重点不可见']), '')
  assert.equal(suggestedBase('仰卧', ['与上一帧相比由站立改为仰卧']), 'EY01')
  assert.equal(suggestedBase('俯卧右食指抵唇'), 'EZ01')
  assert.equal(poseRig(fitPortrait(original, pose, 3, 'EZ01')).mode, 'prone')
})

const upright = {
  2: [130, 120],
  5: [270, 120],
  8: [170, 305],
  9: [174, 425],
  10: [181, 535],
  11: [230, 305],
  12: [226, 425],
  13: [219, 535],
}
const soleGap = (rig, leg) => leg.ankle[1] - rig.ground - clearance(leg.shoe)

test('double support keeps stance height and bone lengths and can be switched off', () => {
  const pose = observed(upright)
  const preset = applyRigPreset(
    original,
    rigPresets.find((p) => p.id === 'AA01'),
    false,
  )
  const base = poseRig(preset)
  assert.equal(suggestedDoubleSupport(pose, 12, 'AA01'), true)
  const fitted = fitPortrait(original, pose, 12, 'AA01')
  const rig = poseRig(fitted)
  assert.equal(lockedLimbs(fitted), 0)
  assert.deepEqual(rig.root, base.root)
  for (const [i, leg] of rig.legs.entries()) {
    assert.ok(Math.abs(soleGap(rig, leg)) < 0.01)
    assert.ok(Math.abs(leg.knee[0] - leg.hip[0]) < 4)
    const lengths = (l) => [len(sub(l.knee, l.hip)), len(sub(l.ankle, l.knee))]
    const before = lengths(base.legs[i])
    lengths(leg).forEach((n, j) => assert.ok(Math.abs(n - before[j]) < 1e-6))
  }
  const free = poseRig(fitPortrait(original, pose, 12, 'AA01', false))
  assert.equal(free.legs.filter((leg) => soleGap(free, leg) < 1).length, 1)
  assert.deepEqual(pose, observed(upright))
})

test('standing knee correction preserves one-leg imports, raised feet and ordinary OpenPose', () => {
  const pose = observed(upright)
  const preset = applyRigPreset(
    original,
    rigPresets.find((p) => p.id === 'AA01'),
    false,
  )
  const generic = poseRig(readGesture(preset, pose, 4).recipe)
  const single = poseRig(fitPortrait(original, pose, 4, 'AA01', true))
  assert.deepEqual(single.legs[1], poseRig(preset).legs[1])
  assert.deepEqual(single.legs[0].ankle, generic.legs[0].ankle)
  assert.ok(Math.abs(single.legs[0].knee[0] - single.legs[0].hip[0]) < 4)
  assert.ok(Math.abs(generic.legs[0].knee[0] - generic.legs[0].hip[0]) > 20)
  assert.equal(suggestedDoubleSupport(pose, 4, 'AA01'), false)
  assert.equal(suggestedDoubleSupport(pose, 12, 'AG01'), false)
  assert.equal(suggestedDoubleSupport({}, 12, 'AA01'), false)
  const crossed = observed({ ...upright, 10: [211, 535], 13: [189, 535] })
  assert.equal(suggestedDoubleSupport(crossed, 12, 'AA01'), false)
  const raised = observed({ ...upright, 12: [255, 397], 13: [244, 439] })
  assert.equal(suggestedDoubleSupport(raised, 12, 'AA01'), false)
  const step = poseRig(fitPortrait(original, raised, 12, 'AA01', true))
  assert.ok(soleGap(step, step.legs[0]) < 1)
  assert.ok(soleGap(step, step.legs[1]) > 10)
  const pinned = { ...original, rig: setDials(original.rig, 'leftLeg', { locked: 1 }) }
  assert.throws(() => fitPortrait(pinned, pose, 12, 'AA01', true), /脚踝/)
})

test('borrowing one arm keeps all other edits, a pinned leg and incomplete chains are never silently accepted', () => {
  const { pose } = seated
  const pinned = { ...original, rig: setDials(original.rig, 'rightLeg', { locked: 1 }) }
  assert.equal(lockedLimbs(pinned), 4)
  const next = fitPortrait(pinned, pose, 2)
  const a = poseRig(pinned),
    b = poseRig(next)
  for (const k of ['rightArm', 'rightLeg', 'leftLeg']) assert.deepEqual(chain(b, k), chain(a, k))
  assert.notDeepEqual(chain(b, 'leftArm'), chain(a, 'leftArm'))
  assert.equal(lockedLimbs(next), 4)
  assert.throws(() => fitPortrait(pinned, pose, 4), /脚踝/)
  assert.throws(() => fitPortrait(pinned, pose, 1, 'AN01'), /脚踝/)
  assert.throws(() => fitPortrait(original, pose, 3, 'not-a-preset'))
  const partial = structuredClone(pose),
    a2 = partial.people[0].pose_keypoints_2d
  a2[3 * 4 + 2] = 0.54
  a2[3 * 7] = -1
  a2.splice(3 * 9, 3, ...a2.slice(3 * 8, 3 * 8 + 3))
  assert.equal(gestureLimbs(partial), 8)
  for (const m of [-1, 0, 1, 9, 15, 17, 8.1, NaN]) assert.throws(() => fitPortrait(original, partial, m))
  assert.doesNotThrow(() => fitPortrait(original, partial, 8))
})

test('local catalog flags cannot grant fake coverage when a pose checksum fails', async () => {
  const load = async (damaged, photo) => {
    const r = { ...seated.row, limbs: 0, guide: 'none' }
    const data = { 'index.jsonl': JSON.stringify(r) }
    for (const [kind, name] of Object.entries(r.files)) {
      const bytes = file(name)
      if ((kind === 'keypoints' && damaged) || (kind === 'original' && photo)) bytes[0] ^= 1
      data[name] = bytes
    }
    return portraitFolders(
      Object.entries(data).map(([name, bytes]) => {
        const f = new File([bytes], name.split('/').at(-1))
        return Object.assign(f, { webkitRelativePath: 'Shots/' + name })
      }),
    )
  }
  const local = (await load(false)).rows[0]
  assert.equal(local.limbs, 15)
  assert.equal(local.guide, 'wrist')
  assert.equal(searchPortraits([local], '腕点复核＋有控制图＋四肢齐全').length, 1)
  assert.equal(searchPortraits([local], '仅二维').length, 0)
  const damaged = (await load(true)).rows[0]
  assert.equal(damaged.guide, undefined)
  assert.equal(searchPortraits([damaged], '无连线').length, 0)
  assert.deepEqual(JSON.parse(JSON.stringify(local)), seated.row)
  assert.equal((await load(true)).rows[0].limbs, 0)
  assert.equal((await load(false, true)).rows.length, 0)
})

test('a new editable photo prompt keeps single-frame details, crop, outfit substitutions and no old draft', () => {
  const { row, action } = seated
  const from = { ...original, edit: { lang: 'zh', positive: '旧稿不得带出', negative: '' } }
  const brief = photoPrompt(from, row, action)
  assert.match(brief, /右掌在右膝外侧平撑台面/)
  assert.match(brief, /左手指尖与腿面重叠/)
  assert.ok(brief.includes(row.clothing) && brief.includes(row.scene))
  assert.doesNotMatch(brief, /上一张|改成|旧稿不得带出|遮挡与画面边界|同时离地/)
  assert.ok(!brief.includes(row.source.author))
  const swapped = photoPrompt(from, row, action, true, true)
  assert.ok(!swapped.includes(row.clothing) && !swapped.includes(row.scene))
  assert.match(swapped, /右掌在右膝外侧平撑台面/)
  assert.match(swapped, /横幅单人写真/)
  assert.equal(
    singleFrame('托腮。与同组另一张相比，松开右手。\n\n遮挡与画面边界\n右脚在画外。'),
    '托腮。\n右脚在画外。',
  )
  assert.throws(() => checkedBrief('  '))
  assert.throws(() => checkedBrief('access_token=EXAMPLE'))
  assert.equal(checkedBrief(' 修改好的一句。 '), '修改好的一句。')
  assert.equal(from.edit.positive, '旧稿不得带出')
})

test('portable 2D control comes straight from observed joints, no 3D approximation or empty map', () => {
  const { pose } = seated,
    raw = structuredClone(pose)
  const result = photoControl(pose)
  assert.equal(Math.max(result.canvas_width, result.canvas_height), 1024)
  assert.deepEqual(pose, raw)
  assert.equal(result.people.length, 1)
  assert.deepEqual(result.people[0].face_keypoints_2d, [])
  for (const k of ['pose_keypoints_2d', 'hand_left_keypoints_2d', 'hand_right_keypoints_2d']) {
    const ref = pose.people[0][k],
      out = result.people[0][k]
    assert.equal(ref.length, out.length)
    for (let i = 0; i < out.length; i += 3) {
      if (ref[i + 2] < 0.55) {
        assert.deepEqual(out.slice(i, i + 3), [0, 0, 0])
        continue
      }
      assert.ok(Math.abs(out[i] / (result.canvas_width - 1) - ref[i] / (pose.canvas_width - 1)) < 1e-8)
      assert.ok(
        Math.abs(out[i + 1] / (result.canvas_height - 1) - ref[i + 1] / (pose.canvas_height - 1)) < 1e-8,
      )
      assert.equal(out[i + 2], ref[i + 2])
    }
  }
  raw.people[0].pose_keypoints_2d.fill(0)
  assert.equal(photoControl(raw), undefined)
})
