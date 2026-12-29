import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  allPieces,
  closetPieces,
  closetSlots,
  dayPieces,
  eveningPieces,
  isEveningId,
} from '../src/closet-catalog.ts'
import { piecePreview } from '../src/closet-art.ts'
import {
  pieceFor,
  pieceText,
  lockSlot,
  currentCloset,
  changeCloset,
  designFor,
  readCloset,
} from '../src/closet.ts'
import {
  change,
  readSaved,
  readRecipe,
  problems,
  exportSaved,
  snapshot,
  fromPreset,
  option,
} from '../src/engine.ts'
import { ratios, builds } from '../src/catalog.ts'
import { eveningPoses, rigPresets, applyRigPreset, handPresets } from '../src/rig-presets.ts'
import { poseRig, len, sub } from '../src/pose3d-rig.ts'
import { setDials, mirrorEdits } from '../src/rig-edits.ts'
import { chain } from '../src/rig-solve.ts'
import { gestureFile, readGesture, withEdits } from '../src/rig-import.ts'
import { compose, limbs, dragJoint, savedCamera, startLens, rotate, exampleFor } from '../src/stage.ts'
import {
  dayLooks,
  eveningLooks,
  firstLook,
  restricted,
  borrow,
  swapPiece,
  applyCapsule,
  regionNames,
  respectPins,
} from '../src/mixes.ts'
import { catalog } from '../src/library.ts'
import { cards, initShelf } from '../src/shelf.ts'
import { surprise, Studio, loadSaves } from '../src/workspace.ts'
import { randomFor } from '../src/mix.ts'
import { direction, poseName } from '../src/direction.ts'
import { placeEntries } from '../src/places.ts'

const pack = catalog()
function init(night = false) {
  const data = new Map()
  Object.defineProperty(globalThis, 'localStorage', {
    value: {
      setItem(k, v) {
        data.set(k, String(v))
      },
      getItem(k) {
        return data.get(k) ?? null
      },
      removeItem(k) {
        data.delete(k)
      },
    },
    configurable: true,
  })
  return new Studio(night)
}
const bad = /NaN|undefined|Infinity|<script|foreignObject|javascript:/i
test('individual garments have unique bilingual captions, construction details and drawings, without relying on internal SVG ids', () => {
  assert.deepEqual(
    [allPieces.length, closetPieces.length, dayPieces.length, eveningPieces.length],
    [1940, 1540, 110, 400],
  )
  for (const key of ['id', 'name', 'en', 'detail', 'detailEn']) {
    const keys = allPieces.map((item) => item[key].trim().toLowerCase())
    assert.ok(keys.every(Boolean))
    assert.equal(new Set(keys).size, allPieces.length, key)
  }
  const seen = new Map()
  for (const d of allPieces) {
    const p = pieceFor(d.id)
    const svg = piecePreview(p).replace(/ccb\d+/g, 'local')
    assert.doesNotMatch(svg, bad)
    assert.ok(!seen.has(svg), d.id + ' = ' + seen.get(svg))
    seen.set(svg, d.id)
    assert.equal(designFor(p).slot, d.slot)
    assert.equal(isEveningId(d.id), eveningPieces.includes(d))
    for (const lang of ['zh', 'en', 'sd']) {
      const text = pieceText(p, lang)
      assert.ok(text.length > 4, d.id)
      assert.doesNotMatch(text, bad, d.id)
      if (lang !== 'zh') assert.doesNotMatch(text, /\p{Script=Han}/u, d.id + ' ' + lang)
    }
  }
})

test('the 360 curated looks resolve to their named outfit, scene and joint preset, serialize and keep all visible limbs within reach', () => {
  const rows = [...dayLooks, ...eveningLooks]
  assert.equal(rows.length, 360)
  const names = new Set()
  for (const look of rows) {
    assert.ok(!names.has(look.name))
    names.add(look.name)
    const r = applyCapsule(firstLook(look.night), look)
    const next = readRecipe(JSON.parse(JSON.stringify(r)))
    assert.deepEqual(next.closet, readCloset(look.closet), look.name)
    assert.equal(restricted(next), look.night)
    assert.equal(next.custom.pose.code, 'FC2-' + look.pose)
    assert.equal(next.custom.scene?.code ?? 'BS' + next.parts.scene, look.place)
    assert.deepEqual(poseRig(next).cautions, [], look.name)
    assert.deepEqual(problems(next), [], look.name)
    const f = compose({ recipe: next }, pack, 300)
    const g = f.guide()
    assert.ok(g.mesh.xyz.every(Number.isFinite), look.name)
    assert.equal(g.doc.people[0].pose_keypoints_2d.length, 54)
    for (const lang of ['zh', 'en', 'sd']) {
      const text = f.text(lang)
      assert.doesNotMatch(text.positive, bad)
      assert.match(text.positive, /22/)
      if (lang !== 'zh') assert.doesNotMatch(text.positive, /\p{Script=Han}/u, look.name)
      assert.equal(text.positive, direction(r, lang, false).positive, look.name)
    }
  }
})
test('all 318 evening poses fit each of eight builds without a joint-limit warning, and action files are independent of clothing', () => {
  assert.equal(eveningPoses.length, 318)
  const ids = new Set(rigPresets.map((x) => x.id))
  const signatures = new Set()
  const source = firstLook(true)
  for (const pose of eveningPoses) {
    assert.ok(!ids.has(pose.id))
    ids.add(pose.id)
    const full = applyRigPreset(source, pose)
    const file = gestureFile(full)
    assert.doesNotMatch(file, /"closet"|"faceName"|"outfit"|"scene"|"subject"/)
    const loaded = readGesture(firstLook(false), JSON.parse(file)).recipe
    assert.deepEqual(loaded.rig, full.rig)
    assert.equal(restricted(loaded), true)
    assert.equal(loaded.closet, undefined)
    for (const build of builds.keys()) {
      const r = change(loaded, { build })
      const rig = poseRig(r)
      assert.deepEqual(rig.cautions, [], [pose.id, build].join(' '))
      const pts = limbs.flatMap((k) => chain(rig, k).flat())
      assert.ok(pts.every(Number.isFinite))
      if (!build) signatures.add(pts.map((x) => Math.round(x / 2)).join('/'))
    }
  }
  assert.equal(signatures.size, 318)
  assert.equal(ids.size, 518)
})

test('body, head, arm and leg borrowing retains identity, garments and independent joints; mirror twice restores the rig', () => {
  const r = firstLook(true)
  const before = structuredClone(r)
  const source = applyRigPreset(r, eveningPoses[21])
  for (const part of Object.keys(regionNames)) {
    const next = borrow(r, source, part)
    assert.deepEqual(next.closet, r.closet)
    assert.deepEqual(next.custom.scene, r.custom.scene)
    assert.equal(next.parts.face, r.parts.face)
    const double = mirrorEdits(mirrorEdits(next.rig))
    assert.deepEqual(double, next.rig)
    const rig = poseRig(next)
    for (const limb of limbs) {
      if (part !== limb) assert.deepEqual(next.rig[limb], r.rig[limb], part + ' ' + limb)
      const measure = (q) => {
        const [a, b, c] = chain(q, limb)
        return [len(sub(a, b)), len(sub(b, c))]
      }
      const base = measure(poseRig(r))
      assert.ok(measure(rig).every((n, j) => Math.abs(n - base[j]) < 0.01))
    }
  }
  const lock = withEdits(r, setDials(r.rig, 'leftLeg', { locked: 1 }))
  assert.throws(() => borrow(lock, source, 'leftLeg'), /解锁/)
  assert.throws(() => dragJoint(compose({ recipe: lock }, pack, 350), 'leftLeg', false), /解锁/)
  assert.deepEqual(r, before)
})
test('moving a wrist/ankle and setting a bend do not overwrite another limb or lose the camera', () => {
  const r = firstLook(true)
  const frame = compose({ recipe: r }, pack, 480)
  const v = startLens(frame)
  const orbit = savedCamera(r, v)
  for (const part of limbs) {
    for (const pole of [false, true]) {
      const out = dragJoint(compose({ recipe: r, orbit }, pack, 320), part, pole)(0.09, 0.08)
      assert.deepEqual(out.orbit, orbit)
      const next = readRecipe(out.recipe)
      for (const limb of limbs) if (limb !== part) assert.deepEqual(next.rig[limb], r.rig[limb])
      assert.ok(chain(poseRig(next), part).flat().every(Number.isFinite))
      assert.notDeepEqual(next.rig[part], r.rig[part], part + ' ' + pole)
    }
  }
})
test('camera export survives all five aspect ratios, including the rounded 9 by 16 sensor', () => {
  const r = firstLook(true)
  for (const ratio of ratios.keys()) {
    const recipe = { ...r, ratio }
    const shot = { recipe }
    const v = startLens(compose(shot, pack, 300))
    for (const pan of [false, true]) {
      const out = rotate(shot, v, 0.1, -0.05, pan)
      const saved = readSaved(JSON.parse(exportSaved([{ ...out, title: '测试' }])))[0]
      assert.deepEqual(saved.orbit, out.orbit)
      const g = compose(saved, pack, 1800).guide()
      assert.deepEqual([g.w, g.h], [out.orbit.width, out.orbit.height])
    }
  }
})

test('switching to an alternate language never discards an edited draft; undo invalidates the redo branch after new work', () => {
  const app = init()
  const edit = { lang: 'zh', positive: '礼服，窗边手握玫瑰。', negative: '模糊' }
  app.commit({ recipe: { ...app.r, edit } }, true)
  app.lang = 'en'
  app.remember()
  const captured = app.capture('原稿')
  assert.equal(captured.language, 'zh')
  assert.deepEqual(captured.recipe.edit, edit)
  const saved = new Studio(false)
  assert.deepEqual(saved.r.edit, edit)
  assert.equal(saved.lang, 'zh')
  saved.commit({ recipe: change(saved.r, { hair: 1 }) })
  assert.equal(saved.r.edit, undefined)
  saved.history(true)
  assert.deepEqual(saved.r.edit, edit)
  saved.history(false)
  assert.equal(saved.r.parts.hair, 1)
  saved.history(true)
  saved.commit({ recipe: change(saved.r, { face: 3 }) })
  assert.equal(saved.future.length, 0)
  for (let i = 0; i < 70; i++) saved.commit({ recipe: { ...saved.r, note: 'draft-' + i } })
  assert.equal(saved.past.length, 60)
})
test('private drafts, saved looks and stars are separate even when the look consists entirely of regular items', () => {
  const day = init()
  day.heart('set-0-0')
  day.remember()
  const before = localStorage.getItem('framecue.core.v1.draft')
  const night = new Studio(true)
  night.heart('set-1-0')
  assert.deepEqual([...night.hearts], ['set-1-0'])
  const evening = night.capture('test-private')
  assert.throws(() => day.open(evening), /专区/)
  assert.throws(() => day.save([evening]), /专区/)
  assert.throws(() => day.commit(night.work), /专区/)
  assert.throws(() => night.commit({ recipe: { ...night.r, subject: '年龄未设定' } }), /成年/)
  night.commit(day.work)
  const normal = night.capture('private-normal')
  const list = readSaved(JSON.parse(exportSaved([evening, normal])))
  assert.ok(list.every((x) => x.private))
  assert.throws(() => day.open(list[1]), /专区/)
  night.save(list)
  assert.equal(localStorage.getItem('framecue.core.v1.draft'), before)
  const day2 = new Studio(false)
  assert.deepEqual([...day2.hearts], ['set-0-0'])
  assert.equal(day2.saved.length, 0)
  assert.equal(new Studio(true).saved.length, 2)
  assert.equal(loadSaves('regular').length, 0)
})
test('invalid imports, secret-like notes and a refused write never replace the last good save', () => {
  const app = init()
  app.save([app.capture('good')])
  const prior = localStorage.getItem('framecue.core.v1.regular')
  const item = app.capture('bad')
  item.recipe.note = 'api_key = example'
  assert.throws(() => app.save([item]), /密钥/)
  assert.throws(() => app.capture('   '), /名字/)
  assert.throws(() => app.save(Array(501).fill(item)), /500/)
  assert.equal(app.saved[0].title, 'good')
  assert.equal(localStorage.getItem('framecue.core.v1.regular'), prior)
  localStorage.setItem('framecue.core.v1.private', '{bad')
  const corrupt = new Studio(true)
  assert.ok(corrupt.notice)
  assert.throws(() => corrupt.save([corrupt.capture('second')]))
  assert.equal(localStorage.getItem('framecue.core.v1.private'), '{bad')
  localStorage.setItem = () => {
    throw Error('no space')
  }
  assert.throws(() => app.save([app.capture('second')]), /space/)
  assert.equal(app.saved[0].title, 'good')
  app.remember()
  assert.match(app.notice, /失败/)
})
test('a stale tab must reload before deleting or replacing saved work written by a different tab', () => {
  const tab = init()
  tab.save([tab.capture('A')])
  const other = new Studio(false)
  other.save([other.capture('B'), ...other.saved])
  assert.throws(() => tab.save([]), /有更新/)
  assert.deepEqual(
    tab.saved.map((v) => v.title),
    ['B', 'A'],
  )
  assert.deepEqual(
    loadSaves('regular').map((v) => v.title),
    ['B', 'A'],
  )
  tab.save(tab.saved.slice(1))
  assert.deepEqual(
    loadSaves('regular').map((v) => v.title),
    ['A'],
  )
})
test('version 2 records, personal garment selections, favorites and exported snapshots migrate without changing originals', () => {
  const app = init()
  const records = exportSaved([
    snapshot(fromPreset(0), 'zh', '旧版'),
    snapshot(fromPreset(2), 'en', 'old'),
  ])
  const closet = dayLooks[0].closet
  localStorage.setItem('framecue.saved.1', records)
  localStorage.setItem('framecue.favorites.1', JSON.stringify(['BM01']))
  localStorage.setItem(
    'framecue.closet.v2',
    JSON.stringify({ items: [{ title: '穿搭', data: closet }], stars: ['day12'] }),
  )
  assert.equal(app.legacy(), 3)
  assert.equal(app.legacy(), 0)
  assert.ok(app.hearts.has('BM01') && app.hearts.has('wear-day12'))
  const next = new Studio(false)
  assert.equal(next.legacy(), 0)
  assert.equal(localStorage.getItem('framecue.saved.1'), records)
  next.open(next.saved[2])
  assert.deepEqual(readCloset(next.r.closet), readCloset(closet))
  assert.equal(new Studio(true).legacy(), undefined)
})
test('sealed outfit slots survive capsule, wardrobe and shuffled updates including swaps between a dress and separates', () => {
  const source = applyCapsule(firstLook(false), dayLooks[0])
  const dress = dayLooks.find((l) => l.closet.pieces.dress)
  const combined = applyCapsule(source, dress)
  const rng = randomFor('stable cycle')
  for (const [r, k] of [
    [source, 'top'],
    [source, 'bottom'],
    [combined, 'dress'],
  ]) {
    const locked = changeCloset(r, lockSlot(currentCloset(r), k))
    const before = structuredClone(locked)
    const held = locked.closet.pieces[k]
    assert.ok(held)
    assert.throws(() => swapPiece(locked, k), /锁定/)
    assert.throws(() => swapPiece(locked, k, held), /锁定/)
    for (const out of [
      respectPins(locked, source),
      respectPins(locked, combined),
      ...Array.from({ length: 16 }, () => surprise(locked, pack, false, new Set(), rng)),
    ]) {
      assert.deepEqual(out.closet.pieces[k], held)
      assert.deepEqual(out.closet.locks, [k])
      assert.ok(!(out.closet.pieces.dress && (out.closet.pieces.top || out.closet.pieces.bottom)))
      assert.ok(!restricted(out))
      readRecipe(out)
    }
    assert.deepEqual(locked, before)
  }
})
test('a worn dress is converted to complete separates or explicitly layered, never silently combined with a locked piece', () => {
  const r = applyCapsule(
    firstLook(false),
    dayLooks.find((l) => l.closet.pieces.dress),
  )
  for (const k of ['top', 'bottom']) {
    const p = dayLooks[0].closet.pieces[k]
    const a = swapPiece(r, k, p)
    assert.ok(!a.closet.pieces.dress && a.closet.pieces.top && a.closet.pieces.bottom)
    const b = swapPiece(r, k, p, true)
    assert.deepEqual(b.closet.pieces.dress, r.closet.pieces.dress)
    const c = changeCloset(r, lockSlot(currentCloset(r), 'dress'))
    assert.throws(() => swapPiece(c, k, p), /叠穿/)
    assert.deepEqual(swapPiece(c, k, p, true).closet.pieces.dress, c.closet.pieces.dress)
  }
})
test('a locked category survives shuffle even on a customized rig and wardrobe, with no effect on the input', () => {
  const random = randomFor('locks')
  for (const night of [false, true]) {
    const recipe = applyCapsule(firstLook(night), night ? eveningLooks[3] : dayLooks[1])
    const previous = structuredClone(recipe)
    const zones = ['face', 'outfit', 'pose', 'scene']
    assert.throws(() => surprise(recipe, pack, night, new Set(zones), random), /解锁/)
    for (const lock of zones) {
      for (let i = 0; i < 14; i++) {
        const out = surprise(recipe, pack, night, new Set([lock]), random)
        assert.equal(out.ratio, recipe.ratio)
        if (lock === 'pose') {
          assert.deepEqual(out.rig, recipe.rig)
          assert.deepEqual(out.custom.pose, recipe.custom.pose)
          assert.equal(out.parts.frame, recipe.parts.frame)
        }
        if (lock === 'outfit') assert.deepEqual(out.closet, recipe.closet)
        if (lock === 'scene') assert.equal(option(out, 'scene').zh, option(recipe, 'scene').zh)
        if (lock === 'face')
          for (const k of ['face', 'hair', 'build', 'mood'])
            assert.equal(option(out, k).zh, option(recipe, k).zh)
        if (!night) assert.ok(!restricted(out))
        readRecipe(out)
      }
    }
    assert.deepEqual(recipe, previous)
  }
})
test('no 18+ item enters the regular shelf and both scopes have deterministic favorites and hand counts', () => {
  for (const night of [true, false]) {
    const ctx = {
      night,
      pack,
      s: initShelf(night),
      r: firstLook(night),
      locks: new Set(),
      hearts: new Set(),
    }
    for (const [key, count] of [
      ['capsule', night ? 324 : 36],
      ['piece', night ? 400 : 1540],
      ['rig', night ? 318 : 200],
      ['hands', 150],
    ]) {
      ctx.s.zone = ['rig', 'hands'].includes(key) ? 'pose' : 'outfit'
      ctx.s.sub[ctx.s.zone] = key
      const list = cards(ctx)
      assert.equal(list.length, count)
      assert.equal(new Set(list.map((c) => c.id)).size, count)
      for (const c of list) {
        if (!night) assert.doesNotMatch(c.id, /^wear-eve|^E[VWX]/)
        const art = c.art()
        assert.ok(art)
        assert.doesNotMatch(art, bad)
      }
    }
  }
})
test('every pre-rendered art sheet is present with webp content, and all 180 scene cells are mapped exactly once', () => {
  const sheets = [
    'new-looks',
    'evening-looks',
    'evening-poses',
    'faces-core',
    'visual-build',
    'visual-mood',
  ]
  for (const key of ['poses-core', 'hands-core', 'hair-core', 'light-sheet', 'place-sheet'])
    for (let i = 0; i < (key.includes('sheet') ? 6 : 2); i++) sheets.push(key + '-' + i)
  for (const key of sheets) {
    const data = readFileSync(new URL('../assets/' + key + '.webp', import.meta.url))
    assert.equal(data.toString('ascii', 0, 4), 'RIFF', key)
    assert.equal(data.toString('ascii', 8, 12), 'WEBP', key)
    assert.equal(data.readUInt32LE(4) + 8, data.length, key)
  }
  const refs = placeEntries.map(({ visual: v }) => {
    assert.ok(v.index >= 0 && v.index < v.cols * v.rows)
    assert.match(v.url, /place-sheet-\d\.webp$/)
    return v.url + '#' + v.index
  })
  assert.equal(new Set(refs).size, 180)
})
test('non-matching edits never advertise a still from the original sample', () => {
  const r = fromPreset(0)
  assert.ok(exampleFor({ recipe: r }, pack))
  for (const changed of [
    { note: 'other' },
    { ratio: 1 },
    { portrait: { eye: 2 } },
    { rich: true, edit: { lang: 'en', positive: 'custom', negative: '' } },
  ])
    assert.equal(exampleFor({ recipe: { ...r, ...changed } }, pack), undefined)
})

import { detailInput, extendPrompt } from '../src/brief.ts'
import { localTags } from '../src/direction.ts'
import { nightBatch } from '../src/workspace.ts'
import { wearing } from '../src/mixes.ts'
test('a short model cannot truncate or duplicate the draft, including detailed SD tags and Unicode', () => {
  const original = '一位 22 岁的成年女性，面向镜头。'
  assert.equal(
    extendPrompt(
      original,
      {
        person: original,
        wardrobe: '红色开衫，红色开衫。',
        scene: '海边有白色栏杆。' + '还没有写完'.repeat(14),
      },
      'zh',
    ),
    original + '\n\n红色开衫。\n\n海边有白色栏杆。',
  )
  assert.equal(
    extendPrompt(
      'a tilted head, copper silk',
      { person: 'a tilted head', wardrobe: 'copper silk, ribbed cuffs, ribbed cuffs' },
      'sd',
    ),
    'a tilted head, copper silk, ribbed cuffs',
  )
  const en = 'Keep the 22-year-old woman by the window.'
  assert.equal(
    extendPrompt(en, { person: en, pose: 'Hand on the window sill.' }, 'en'),
    en + '\n\nHand on the window sill.',
  )
  assert.equal(extendPrompt(en, { person: 'x'.repeat(265) }, 'en'), en)
})
test('local SD ranks outfit layers and contact ahead of minor details without changing user text', () => {
  const original = firstLook(false)
  const auto = direction(original, 'sd', false)
  const result = localTags(auto)
  assert.match(result, /22-year-old adult Asian woman, \(open red ribbed knit cardigan:1.25\)/)
  assert.ok(result.indexOf('light blue jeans') < result.indexOf('almond eyes'))
  assert.match(result, /frame left hand in pocket/)
  assert.doesNotMatch(result, /undefined|NaN/)
  const hand = {
    ...original,
    edit: { lang: 'sd', positive: '(blue:1.3), a coat over the shoulder', negative: '' },
  }
  assert.equal(localTags(direction(hand, 'sd', false)), hand.edit.positive)
})
test('private batch avoids duplicates, changes just one requested feature and honors category and slot locks', () => {
  const r = firstLook(true)
  const key = (x) => direction(x, 'zh', false).positive
  for (const k of ['outfit', 'pose', 'scene', 'all']) {
    const rng = randomFor('01')
    const set = nightBatch(r, new Set(), k, rng)
    assert.equal(set.length, 6)
    assert.equal(new Set([r, ...set].map(key)).size, 7)
    assert.deepEqual(set, nightBatch(r, new Set(), k, randomFor('01')))
    for (const n of set) {
      if (k !== 'all' && k !== 'outfit') assert.deepEqual(n.closet, r.closet)
      if (k !== 'all' && k !== 'pose') assert.deepEqual(n.rig, r.rig)
      if (k !== 'all' && k !== 'scene') assert.equal(option(n, 'scene').zh, option(r, 'scene').zh)
    }
  }
  assert.deepEqual(nightBatch(r, new Set(['pose']), 'pose'), [])
  assert.deepEqual(nightBatch(r, new Set(['pose', 'scene', 'outfit']), 'all'), [])
  const pinned = changeCloset(r, lockSlot(r.closet, 'socks'))
  for (const n of nightBatch(pinned, new Set(), 'outfit'))
    assert.deepEqual(n.closet.pieces.socks, r.closet.pieces.socks)
  assert.equal(wearing(r, eveningLooks[0]), true)
  assert.equal(wearing(r, eveningLooks[1]), false)
  assert.equal(wearing(swapPiece(r, 'socks'), eveningLooks[0]), false)
})
test('a stale tab never loads private records from an invalid regular list', () => {
  const s = init()
  const invalid = snapshot(firstLook(true), 'zh', 'private')
  localStorage.setItem('framecue.core.v1.regular', exportSaved([invalid]))
  assert.throws(() => s.save([s.capture()]), /专区/)
  assert.deepEqual(s.saved, [])
})

test('multi-select applies the same pose regardless of click order and changes no unselected limbs', () => {
  const current = firstLook(true),
    donor = applyCapsule(current, eveningLooks[4])
  const before = structuredClone(current)
  const group = ['leftArm', 'face', 'body', 'rightArm']
  const a = borrow(current, donor, group),
    b = borrow(current, donor, group.toReversed())
  assert.deepEqual(a, b)
  assert.deepEqual(a.rig.body, donor.rig.body)
  assert.deepEqual(a.rig.face, donor.rig.face)
  for (const k of ['leftArm', 'rightArm']) assert.notDeepEqual(a.rig[k], current.rig[k])
  for (const k of ['leftLeg', 'rightLeg']) assert.deepEqual(a.rig[k], current.rig[k])
  assert.deepEqual(a.closet, current.closet)
  const locked = withEdits(current, setDials(current.rig, 'leftLeg', { locked: 1 }))
  assert.throws(() => borrow(locked, donor, ['rightArm', 'leftLeg']), /解锁/)
  assert.throws(() => borrow(current, donor, []), /至少/)
  assert.deepEqual(current, before)
  readRecipe(a)
})

test('trousers hide stockings and garters in the prompt without losing either choice', () => {
  const original = firstLook(true)
  const long = swapPiece(original, 'bottom', pieceFor('eve33'))
  assert.equal(long.closet.pieces.socks.id, 'eve63')
  for (const lang of ['zh', 'en', 'sd']) {
    const dress = (r) => direction(r, lang).look.wardrobe
    const hidden = /吊袜带|吊带丝袜|garter belt|suspender stockings|stockings/i
    assert.doesNotMatch(dress(long), hidden)
    const short = swapPiece(long, 'bottom', pieceFor('eve31'))
    assert.match(dress(short), hidden)
    const cropped = swapPiece(long, 'bottom', { ...pieceFor('eve33'), length: 'knee' })
    assert.match(dress(cropped), hidden)
    if (lang === 'sd') assert.ok(dress(short).indexOf('bra') < dress(short).indexOf('stockings'))
  }
})
test('the pose label distinguishes an edited stance from the original pose', () => {
  const a = applyRigPreset(firstLook(true), eveningPoses[0])
  const b = applyRigPreset(a, eveningPoses[7])
  assert.equal(poseName(readRecipe(a)), eveningPoses[0].name)
  const c = borrow(a, b, ['rightArm', 'face'])
  assert.match(poseName(c), /已调整/)
  assert.equal(poseName(applyRigPreset(c, eveningPoses[7])), eveningPoses[7].name)
})

test('targeted model requests use just one matching section and always honor manual edits', () => {
  for (const lang of ['zh', 'en', 'sd']) {
    const r = { ...firstLook(false), rich: true }
    const draft = direction(r, lang, false)
    const ask = detailInput(draft.positive, 'wardrobe', draft)
    assert.deepEqual(ask.keys, ['wardrobe'])
    assert.equal(ask.base, draft.look.wardrobe)
    assert.match(ask.style, /衣料/)
    assert.ok(ask.base.length < draft.positive.length)
    assert.equal(detailInput(draft.positive, 'all', draft).base, draft.positive)
    const manual = 'A new direction. ' + draft.positive
    assert.equal(detailInput(manual, 'wardrobe', draft).base, manual)
    const edited = direction({ ...r, edit: { lang, positive: 'My test', negative: '' } }, lang, false)
    assert.equal(detailInput(edited.positive, 'wardrobe', edited).base, 'My test')
  }
})
test('an echoed fragment is not a useful extension and does not create a false success', () => {
  const original = '针织部分，针目随受力方向拉开，袖口与领口的收边保持形状。'
  const echo = '罗纹针织部分，针目随受力方向拉开，袖口与领口的收边保持形状。'
  assert.equal(extendPrompt(original, { wardrobe: echo }, 'zh'), original)
  assert.equal(
    extendPrompt(original, { wardrobe: echo + '针脚走向略带弧度。' }, 'zh'),
    original + '\n\n针脚走向略带弧度。',
  )
})
