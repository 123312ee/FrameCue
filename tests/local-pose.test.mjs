import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync as read } from 'node:fs'
import { strToU8, zipSync } from 'fflate'
import { portraitGesture } from '../src/portraits.ts'
import {
  photoControl,
  photoPrompt,
  photoDependencies,
  controlWrists,
  preparePhotoGuide,
} from '../src/portrait-brief.ts'
import { readPoseGuide, checkGuideModel, guideTags, guideSource } from '../src/local-pose.ts'
import { firstLook } from '../src/mixes.ts'

const root = new URL('../assets/portraits/', import.meta.url)
const data = (file) => read(new URL(file, root), 'utf8')
const r = data('index.jsonl')
  .trim()
  .split('\n')
  .map(JSON.parse)
  .find((r) => r.asset_id === 'FC00E79E4D0DA24686')
const real = JSON.parse(data(r.files.keypoints))
const pose = photoControl(portraitGesture(real, r))
const source = data(r.files.action)
const first = firstLook(true)
const prompt = photoPrompt(first, r, source)
const credit = '保留署名 ' + r.source.author
function archive(map = pose, edits = {}) {
  const files = {
    'openpose.png': 'ignored bytes',
    'openpose.json': JSON.stringify(map),
    'ATTRIBUTION.txt': credit,
    'prompt-zh.txt': prompt,
    ...edits,
  }
  return new Blob([
    zipSync(
      Object.fromEntries(
        Object.entries(files)
          .filter(([, v]) => v !== null)
          .map(([k, v]) => [k, strToU8(v)]),
      ),
    ),
  ])
}
test('hand alignment is opt-in, uses the actual wrist and never fills a missing wrist', () => {
  const before = structuredClone(pose)
  const base = controlWrists(pose)
  assert.equal(base.hands, 2)
  assert.equal(base.paired, 2)
  assert.match(base.drift[0], /右腕/)
  assert.equal(base.map, pose)
  const alt = controlWrists(pose, 'hand').map
  const [q] = alt.people
  assert.deepEqual(q.pose_keypoints_2d.slice(12, 15), q.hand_right_keypoints_2d.slice(0, 3))
  assert.deepEqual(q.pose_keypoints_2d.slice(21, 24), q.hand_left_keypoints_2d.slice(0, 3))
  assert.match(preparePhotoGuide(r, alt, prompt, 'hand').credit, /手部检测器已测得/)
  const [body] = controlWrists(pose, 'body').map.people
  assert.equal(body.hand_right_keypoints_2d.length, 0)
  assert.equal(body.hand_left_keypoints_2d.length, 0)
  assert.deepEqual(body.pose_keypoints_2d, before.people[0].pose_keypoints_2d)
  const hidden = structuredClone(pose)
  hidden.people[0].pose_keypoints_2d.splice(12, 3, 0, 0, 0)
  const kept = controlWrists(hidden, 'hand')
  assert.equal(kept.paired, 1)
  assert.deepEqual(kept.map.people[0].pose_keypoints_2d.slice(12, 15), [0, 0, 0])
  assert.deepEqual(pose, before)
})

test('CPU input describes physical supports first and skips repeated rendering instructions', () => {
  const short = guideSource(prompt)
  assert.match(short, /右掌在右膝外侧平撑台面/)
  assert.match(short, /左腿沿平台伸向画面右侧/)
  assert.doesNotMatch(short, /公开赛|只出一张照片/)
  assert.equal(guideSource('  我手绘的草稿，右手捧着杯子。  '), '我手绘的草稿，右手捧着杯子。')
  assert.throws(
    () => guideTags({ person: 'a person', pose: 'standing', camera: 'full body, close-up' }),
    /景别/,
  )
})

test('the CPU writer cannot add unsupported weight shifts, a round face or a misidentified chin', () => {
  const tags = {
    person: 'adult woman, round face, round eyes',
    pose: 'standing, weight on left foot, hands on hips',
    camera: 'full body',
  }
  const clean = guideTags(tags, '一位成年女性，心形脸，圆眼睛。双手叉腰，左脚点地。')
  assert.doesNotMatch(clean, /weight|round face/)
  assert.match(clean, /round eyes/)
  assert.match(guideTags(tags, '圆脸，左脚承重。'), /weight on left foot/)
  assert.doesNotMatch(guideTags(tags, '右脚承重。'), /weight on left foot/)
  assert.throws(
    () => guideTags({ ...tags, pose: 'fingers at the base of the neck' }, '手指轻托下巴。'),
    /颈部/,
  )
})

test('grounded support words, cropped posture, and incidental camera terms survive tag conversion', () => {
  const run = (pose, source) => guideTags({ person: 'one adult', pose }, source)
  assert.match(run('seated, right palm on table surface', '人物坐在平台，右掌贴台面。'), /on platform/)
  assert.match(
    run('seated, right palm on table surface', '人物坐在平台，右掌贴桌面。'),
    /on table surface/,
  )
  assert.doesNotMatch(run('standing, fingers under chin', '近景，抬手托下巴。'), /standing/)
  assert.match(run('standing, fingers under chin', '半身近景，人物站在窗边托下巴。'), /standing/)
  assert.equal(
    run(
      'arms spread out to sides, hands on hips, foot lifted',
      '肘尖向两旁撑开，左右手分别压在两侧腰间，鞋跟抬高，刀尖轻触冰面。',
    ),
    'one adult, elbows out, hands on hips, heel raised',
  )
  assert.match(
    run('arms spread out to sides, foot lifted', '双臂平举，左脚悬空。'),
    /arms spread out to sides, foot lifted/,
  )
})

test('photo ZIP imports only the real joints, prose and attribution, never a supplied image', async () => {
  const ready = await readPoseGuide(archive())
  assert.equal(ready.prompt, prompt)
  assert.equal(ready.credit, credit)
  assert.deepEqual(Object.keys(ready).sort(), ['credit', 'map', 'prompt'])
  assert.equal(ready.map.canvas_width, 1024)
  assert.equal(ready.map.canvas_height, 683)
  for (const [key, a] of Object.entries(ready.map.people[0])) {
    const b = pose.people[0][key]
    assert.equal(a.length, b.length)
    assert.ok(a.every((c, j) => Math.abs(c - b[j]) < 1e-6))
  }
  assert.deepEqual(ready.map.people[0].face_keypoints_2d, [])
})
test('invalid ZIP, missing data, incompatible controls and untrusted text never replace the user draft', async () => {
  for (const b of [
    new Blob(),
    new Blob(['x']),
    new Blob([new Uint8Array(4 * 1024 ** 2 + 1)]),
    archive({ ...pose, canvas_height: 0 }),
    archive({ ...pose, people: [...pose.people, ...pose.people] }),
    archive({ ...pose, people: [{ pose_keypoints_2d: Array(54).fill(0) }] }),
    ...[
      { 'original.jpg': 'not expected' },
      { 'openpose.png': null },
      { 'ATTRIBUTION.txt': null },
      { 'prompt-zh.txt': '  ' },
      { 'prompt-zh.txt': 'access_token=EXAMPLE' },
      { 'ATTRIBUTION.txt': 'a'.repeat(192 * 1024 + 1) },
      { '../openpose.json': 'x' },
    ].map((v) => archive(pose, v)),
  ]) {
    await assert.rejects(readPoseGuide(b), /姿态包/)
  }
  for (const n of [
    '',
    'depth.safetensors',
    'line_art.safetensors',
    'control_v11p_sd15_canny.safetensors',
  ])
    assert.throws(() => checkGuideModel(n), /OpenPose/)
  checkGuideModel('control_v11p_sd15_openpose.safetensors')
})
test('photo hairstyle wins over a contradictory default, swaps preserve supports and flag important contacts', () => {
  assert.match(prompt, /金色镶饰盘发/)
  assert.doesNotMatch(prompt, /巧克力色长卷发|发梢落在肩头/)
  const swap = photoPrompt(first, r, source, true, true)
  assert.doesNotMatch(swap, /金色镶饰盘发|池边平台/)
  assert.match(swap, /巧克力色长卷发/)
  assert.match(swap, /坐在平台/)
  assert.match(swap, /右掌在右膝外侧平撑台面/)
  assert.deepEqual(photoDependencies(source, swap, true, true), ['平台'])
  assert.deepEqual(photoDependencies(source, prompt, false, false), [])
  const raw = '右手提裙摆，左手握住楼梯扶手。'
  assert.deepEqual(photoDependencies(raw, raw, true, true), ['裙摆', '楼梯', '扶手'])
  assert.deepEqual(photoDependencies(raw, '左手握住楼梯扶手。', true, false), [])
  const text = photoPrompt(first, r, '短发遮挡左耳。左手扶椅背。', true, true)
  assert.doesNotMatch(text, /长卷发/)
  assert.equal(data(r.files.action), source)
})
test('require an actual English pose instead of silently dropping the most important field', () => {
  const v = {
    person: 'adult woman',
    wardrobe: 'white swimsuit',
    pose: 'seated, right palm on platform',
    scene: 'poolside',
    camera: 'full body',
  }
  assert.match(guideTags(v), /white swimsuit, seated, right palm on platform/)
  for (const bad of [
    { ...v, pose: '' },
    { ...v, pose: 'leaning on 右手' },
    { ...v, person: '   ' },
    { ...v, pose: 'access_token=EXAMPLE' },
  ])
    assert.throws(() => guideTags(bad))
})
