import { test } from 'node:test'
import assert from 'node:assert/strict'
import { unzipSync, strFromU8 } from 'fflate'
import { catalog } from '../src/library.ts'
import { direction, studioFrame } from '../src/direction.ts'
import { drapeNotes } from '../src/fabric-guide.ts'
import { productionZip, sampleFor } from '../src/production-assets.ts'
import { cameraGuide, surface } from '../src/shot-guide.ts'
import { change, fromPreset, prompt, defaultSubject } from '../src/engine.ts'
import { ratios } from '../src/catalog.ts'
import { depthImage } from '../src/pose3d-render.ts'
import { accents, changeAccents } from '../src/accents.ts'
import { poseRig, fittedRig } from '../src/pose3d-rig.ts'
import { Sculpt } from '../src/pose3d-mesh.ts'
import { headwear } from '../src/pose3d-headwear.ts'
const pack = catalog()
const page = (n) => structuredClone(pack.recipeBook[n - 1].recipe)

test('rich handoff retains the visible shot and the real action on every page', () => {
  const materials = new Set()
  for (const [index, item] of pack.recipeBook.entries()) {
    const src = structuredClone(item.recipe)
    for (const lang of ['zh', 'en', 'sd']) {
      const art = direction(src, lang),
        text = direction(src, lang, false)
      const original = prompt(studioFrame(src), lang)
      const key = index + 1 + ' ' + lang
      assert.equal(art.negative, original.negative, key)
      assert.equal(text.controls, '')
      assert.equal(text.ratio, ratios[src.ratio])
      assert.equal(text.motion, original.blocks.find((b) => b.name === '动作').text, key)
      assert.ok(text.motion.trim().length > 0, key)
      assert.equal(art.look.action, art.motion)
      assert.ok(text.positive.includes(text.motion), key)
      if (lang === 'sd') {
        assert.equal(art.positive, original.positive, key)
        assert.equal(text.positive, original.positive, key)
        continue
      }
      assert.ok(art.controls.length > 0, key)
      assert.equal(art.positive, art.controls + '\n\n' + text.positive)
      for (const b of original.blocks) assert.ok(art.positive.includes(b.text), key + ' ' + b.name)
      assert.ok(text.positive.includes(text.material.text), key)
      assert.ok(!text.positive.includes('undefined'), key)
      if (lang === 'en') assert.doesNotMatch(text.material.text, /\p{Script=Han}/u)
      else {
        assert.notEqual(text.material.label, '原款面料', key)
        materials.add(text.material.label)
      }
    }
    assert.deepEqual(item.recipe, src)
  }
  assert.ok(materials.size >= 35)
})

test('seated gingham retains the correct hands, crossed legs, seat and weave across outputs', () => {
  const src = page(425)
  const a = direction(src)
  assert.equal(a.look.subject, defaultSubject)
  assert.equal(a.material.label, '棉府绸')
  assert.match(a.material.text, /平纹.*格纹.*褶谷.*座面/)
  assert.match(
    a.motion,
    /画面左侧.*上方的膝盖.*画面右侧.*长椅座面.*左膝叠在右膝上.*左脚向画面左侧悬空.*右脚.*踩实/,
  )
  assert.match(a.look.wardrobe, /蕾丝.*漆皮.*礼帽/)
  assert.match(a.look.setting, /长椅.*薄雾/)
  assert.match(direction(src, 'en').material.text, /weave.*pattern.*seat/i)
  assert.match(direction(src, 'sd').motion, /frame left palm on upper knee, frame right palm on bench/)
  const tight = direction(change(src, { frame: 3 }))
  assert.doesNotMatch(tight.material.text, /大腿|膝盖|座面/)
  assert.doesNotMatch(tight.motion, /左脚|膝盖/)
  const changed = change(src, { fabric: 3 })
  assert.match(drapeNotes(changed).label, /蕾丝/)
  assert.doesNotMatch(drapeNotes(changed).text, /格纹/)
  const rear = page(222)
  rear.custom.pose.view = 'back'
  const guide = direction(rear)
  assert.equal(guide.look.face, undefined)
  assert.doesNotMatch(guide.controls, /FACE/)
})
test('source fibres and coverage come from the chosen clothing, not from footwear, furniture or notes', () => {
  const r = page(425)
  r.note = '毛呢坐垫，金色亮片装饰的手袋'
  assert.equal(drapeNotes(r).label, '棉府绸')
  for (const [n, label] of [
    [10, '提花织锦'],
    [16, '塔夫绸'],
    [31, '绗缝与填充'],
    [83, '麂皮质感'],
    [313, '氯丁橡胶'],
  ]) {
    assert.equal(drapeNotes(page(n)).label, label)
  }
  const c = fromPreset(0)
  c.custom.outfit = { code: 'TEST', zh: '暗紫色滚边', name: '小样' }
  assert.equal(drapeNotes(c).label, '原款面料')
})
test('editable prompts stay literal, language specific, and local-only metadata stays out of the ZIP', async () => {
  const r = page(425)
  r.edit = { lang: 'zh', positive: '这是手改稿。\n保持换行。', negative: '避开标识' }
  r.note = '仅用于编辑器里的备注'
  const exact = direction(r)
  assert.equal(exact.controls, '')
  assert.equal(exact.positive, r.edit.positive)
  assert.equal(exact.negative, r.edit.negative)
  assert.equal(direction(r, 'en').edited, false)
  const files = unzipSync(await productionZip(r, 'zh', false))
  assert.deepEqual(
    Object.keys(files).sort(),
    ['negative.txt', 'prompt.txt', 'shot.json', '先读我.txt'].sort(),
  )
  assert.equal(strFromU8(files['prompt.txt']), r.edit.positive)
  const shot = JSON.parse(strFromU8(files['shot.json']))
  assert.ok(shot.manual && !shot.shot && !shot.size)
  for (const entry of Object.values(files)) assert.ok(!strFromU8(entry).includes(r.note))
  r.note = 'api_key = example'
  await assert.rejects(productionZip(r, 'zh', false), /密钥/)
  r.note = ''
  r.custom.outfit.name = 'unsafe\u202einput'
  await assert.rejects(productionZip(r, 'zh', false), /控制字符/)
  const text = unzipSync(await productionZip(page(425), 'en', false))
  const manifest = JSON.parse(strFromU8(text['shot.json']))
  assert.equal(manifest.aspectRatio, '3:4')
  assert.equal(manifest.shot.action, direction(page(425), 'en').motion)
  assert.ok(manifest.shot.fabric.includes('weave'))
  assert.ok(!manifest.size)
  await assert.rejects(productionZip(page(425), 'zh', true), /参考图/)
})
test('comparison never reuses a stale sample after a note, edit, accent or aspect change', () => {
  const r = fromPreset(0)
  assert.ok(sampleFor(r, pack))
  for (const mods of [
    { note: '换颜色' },
    { ratio: 2 },
    { edit: { lang: 'zh', positive: '换光', negative: '' } },
    { accents: { accessory: 'XC406' } },
  ])
    assert.equal(sampleFor({ ...r, ...mods }, pack), undefined)
  const ex = pack.examples[0]
  assert.equal(sampleFor(structuredClone(ex.recipe), pack)?.title, ex.title)
  assert.equal(sampleFor({ ...ex.recipe, note: '换颜色' }, pack), undefined)
})
test('photograph, COCO guidance and depth use one lens for every aspect', () => {
  for (const [i, ratio] of ratios.entries()) {
    const r = { ...page(425), ratio: i }
    const g = cameraGuide(r, 420)
    const [a, b] = ratio.split(':').map(Number)
    assert.ok(Math.abs(g.w / g.h - a / b) < 0.01)
    assert.equal(g.doc.canvas_height, g.h)
    assert.equal(g.doc.canvas_width, g.w)
    const { pixels, depth } = surface(g)
    const k = g.doc.people[0].pose_keypoints_2d
    assert.equal(k.length, 54)
    const filled = depth.reduce((n, x) => n + Number(x > 0), 0)
    assert.ok(filled > g.w * g.h * 0.04)
    for (const j of [0, 1, 2, 5, 8, 11]) {
      const [x, y, score] = k.slice(j * 3, j * 3 + 3)
      assert.ok(score > 0 && x > 0 && x < g.w && y > 0 && y < g.h)
      assert.ok(depth[Math.round(y) * g.w + Math.round(x)] > 0)
    }
    assert.equal(k[13 * 3] < k[10 * 3], true, 'the model’s suspended left foot projects on the left')
    assert.equal(k[13 * 3 + 1] < k[10 * 3 + 1], true)
    assert.ok(depthImage(depth, g.projection.screen, pixels))
  }
})
test('hat brims and crowns fit the full-body lens, including vertical and high shots', () => {
  for (const x of accents.filter((x) => x.kind === 'accessory' && Number(x.code.slice(2)) <= 443)) {
    for (const ratio of [0, 1, 4])
      for (const angle of [0, 1, 2, 3]) {
        const r = changeAccents(page(425), { accessory: x.code })
        Object.assign(r, { ratio })
        r.parts.angle = angle
        const rig = poseRig(r),
          lens = fittedRig(r, rig)
        const m = new Sculpt()
        headwear(m, rig, Number(x.code.slice(2)))
        const { xyz } = m.finish()
        assert.ok(xyz.length > 0, x.name)
        for (let i = 0; i < xyz.length; i += 3) {
          const [a, b] = lens.project([xyz[i], xyz[i + 1], xyz[i + 2]])
          if (a < 0 || a > lens.w || b < 0 || b > lens.h)
            assert.fail(x.name + ' outside shot ' + angle + ' ' + ratio)
        }
      }
  }
})

test('separate sleeves, appliqué and lining survive a prompt handoff without leaking into a replacement material', () => {
  const r = page(430)
  const native = direction(r)
  assert.equal(native.material.label, '欧根纱 · 蕾丝')
  assert.match(native.positive, /欧根纱袖片.*蕾丝部分.*两片错开.*细包边.*弧形领口/)
  assert.match(direction(r, 'en').material.text, /Organza sleeves.*Lace.*Small pearls/)
  assert.equal(drapeNotes(page(434)).label, '欧根纱 · 绉面')
  assert.equal(drapeNotes(page(433)).label, '蕾丝 · 轻纱 · 绸缎')
  assert.equal(drapeNotes(page(445)).label, '蕾丝 · 绸缎 · 棉布')
  assert.doesNotMatch(drapeNotes(change(r, { fabric: 2 })).text, /珍珠|花瓣|欧根纱|蕾丝/)
  assert.doesNotMatch(drapeNotes(change(r, { frame: 3 })).text, /裙摆|膝|腿|脚/)
})

test('tell the user when a separated drape is only a preview convention', async () => {
  const { shotChecks } = await import('../src/direction.ts')
  const { pose3dPanel } = await import('../src/pose3d.ts')
  const s = page(253)
  assert.match(shotChecks(s).join(''), /分片显示/)
  assert.match(pose3dPanel(s), /分片显示/)
  assert.doesNotMatch(direction(s).positive, /分片显示/)
  assert.doesNotMatch(shotChecks(page(430)).join(''), /分片显示/)
  const tight = change(s, { frame: 3 })
  assert.doesNotMatch(shotChecks(tight).join(''), /分片显示/)
})
