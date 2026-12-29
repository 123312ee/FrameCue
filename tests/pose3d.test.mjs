import { poseDocument } from '../src/skeleton.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { fromPreset, change, useProp } from '../src/engine.ts'
import { fields, ratios } from '../src/catalog.ts'
import { catalog } from '../src/library.ts'
import { selectEntry } from '../src/packs.ts'
import { closestAngle, pose3dPanel, poseViewport } from '../src/pose3d.ts'
import { linePoseId } from '../src/shisei.ts'
import {
  bend,
  cameraDistance,
  clamp,
  dot,
  initialOrbit,
  len,
  lineJoints,
  lineView,
  local,
  mix,
  poseRig,
  sub,
} from '../src/pose3d-rig.ts'
import { lineDrawing } from '../src/pose3d-lines.ts'
import { poseScene } from '../src/pose3d-scene.ts'
import { camera, cameraJoints, projectMesh, raster } from '../src/pose3d-render.ts'

const poses = catalog().entries.filter((e) => e.kind === 'pose')
const lines = poses.filter((e) => /^Q[PU]\d{3}$/.test(e.data.code))
const line = (id) =>
  selectEntry(
    fromPreset(0),
    lines.find((c) => c.data.code === 'Q' + id),
  )

function close(a, b) {
  assert.ok(Math.abs(a - b) < 0.00001, a + ' vs ' + b)
}
function checkLinks(r) {
  for (const { shoulder, elbow, wrist } of r.arms) {
    close(len(sub(shoulder, elbow)), 27.5 + r.fit.neck * 0.45)
    close(len(sub(elbow, wrist)), 24.8 + r.fit.neck * 0.5)
  }
  for (const { hip, knee, ankle } of r.legs) {
    close(len(sub(hip, knee)), 42 * r.fit.length)
    close(len(sub(knee, ankle)), 41 * r.fit.length)
  }
}

test('rig keeps bone lengths for the whole pose deck, all builds and extreme targets', () => {
  for (const c of poses) {
    const recipe = selectEntry(fromPreset(0), c)
    for (let build = 0; build < fields.build.length; build++) {
      recipe.parts.build = build
      checkLinks(poseRig(recipe))
    }
  }
  for (const end of [
    [0, 0, 0],
    [0, 0, 100],
    [0, 0, -40],
  ]) {
    const [joint, tip] = bend([0, 0, 0], end, [0, 0, 1], 24, 29)
    close(len(joint), 24)
    close(len(sub(tip, joint)), 29)
  }
})

test('every trusted line pose has a real rig, transparent vector guide and 18 finite joints', () => {
  assert.ok(lines.length >= 96)
  const forms = new Set()
  for (const card of lines) {
    const recipe = selectEntry(fromPreset(0), card)
    const expected = card.data.code.slice(1)
    assert.equal(linePoseId(recipe), expected)
    const rig = poseRig(recipe)
    assert.ok(rig.plan, expected)
    const stops = [2, 0, 1, 3].map((a) => initialOrbit(rig, a).pitch)
    assert.ok(
      stops.slice(1).every((p, i) => p > stops[i]),
      expected,
    )
    assert.deepEqual(
      stops.map((p) => closestAngle(p, stops[1])),
      [2, 0, 1, 3],
      expected,
    )
    forms.add(JSON.stringify(rig.plan))
    const svg = lineDrawing(recipe, 'test')
    assert.match(svg, /^<svg class="fashion"/)
    assert.doesNotMatch(svg, /NaN|Infinity|<image|<script|https?:/)
    for (let angle = 0; angle < 4; angle++) {
      recipe.parts.angle = angle
      for (let i = 0; i < ratios.length; i++) {
        recipe.ratio = i
        const joints = lineJoints(recipe)
        assert.equal(joints.length, 18)
        assert.ok(joints.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)))
        assert.ok(
          joints.slice(1, 8).every((p) => p.v === 1),
          expected,
        )
        if (expected.startsWith('U')) assert.ok([9, 10, 12, 13].every((j) => !joints[j].v))
        else
          assert.ok(
            joints.slice(1, 14).every((p) => p.v === 1),
            expected,
          )
      }
    }
  }
  assert.equal(forms.size, lines.length)
})

test('new poses honor fingertip, support and gravity cues; edits use trusted pose identities', () => {
  const onFloor = poseRig(line('P001'))
  assert.equal(onFloor.mode, 'mat')
  assert.ok(onFloor.arms.every((a) => a.palm[1] < 3.2))
  assert.equal(poseRig(line('P031')).mode, 'tall')
  assert.equal(poseRig(line('P033')).mode, 'lunge')
  assert.equal(poseRig(line('P051')).mode, 'prone')
  assert.equal(poseRig(line('P060')).mode, 'squat')
  assert.ok(poseRig(line('P054')).legs.every((l) => l.ankle[1] > l.hip[1] + 80))
  assert.ok(poseRig(line('P049')).legs.every((l) => l.ankle[1] < 10))
  const heart = line('U001')
  assert.ok(poseRig(heart).arms.every((a) => a.gesture === 'heart'))
  const turned = change(heart, { head: 2 })
  assert.equal(linePoseId(turned), 'U001')
  assert.deepEqual(poseRig(turned).legs, poseRig(heart).legs)
  assert.notDeepEqual(poseRig(turned).face, poseRig(heart).face)
  assert.equal(lineJoints(change(heart, { left: 3 })), undefined)
  const fake = structuredClone(heart)
  fake.custom.pose.zh += ' 修改'
  assert.equal(lineJoints(fake), undefined)
  assert.equal(lineDrawing(fake, 'test'), undefined)
})

test('floor contact, crossing and hand placement agree with the reference poses across builds', () => {
  for (let build = 0; build < fields.build.length; build++) {
    const rig = (code) => {
      const r = selectEntry(
        fromPreset(0),
        poses.find((c) => c.data.code === code),
      )
      r.parts.build = build
      return poseRig(r)
    }
    const step = rig('QP029').legs
    assert.ok(step[1].ankle[0] < step[0].ankle[0] && step[1].ankle[1] < 16)
    assert.ok(rig('QP040').legs.every((leg) => leg.knee[1] < 6 && leg.ankle[2] < 0))
    assert.ok(rig('QP007').arms.every((a) => a.elbow[1] < 6 && a.palm[1] < 3))
    const resting = rig('QP055')
    assert.ok(resting.arms[0].palm[0] < resting.head[0])
    assert.ok(len(sub(resting.arms[1].palm, resting.root)) < 18)
    const folded = rig('QP014')
    assert.ok(folded.arms.every((a) => len(sub(a.palm, folded.legs[0].ankle)) < 11))
    assert.ok(folded.legs[1].ankle[2] > folded.legs[0].ankle[2] + 33)
    for (const id of ['BM14', 'I20']) {
      const r = rig(id)
      assert.ok(r.arms[0].palm[1] > r.legs[1].knee[1])
      assert.ok(len(sub(r.arms[0].palm, r.legs[1].knee)) < 8)
    }
    const bag = rig('M45')
    assert.ok(bag.anchor[2] - 14 > 17 && bag.anchor[1] - 21 < bag.seat)
    assert.ok(len(sub(bag.arms[0].palm, bag.anchor)) < 1)
  }
})

test('wrist and palm centres do not pass through a leg when reaching across it', () => {
  function distance(point, from, to) {
    const axis = sub(to, from)
    const t = clamp(dot(sub(point, from), axis) / dot(axis, axis), 0, 1)
    return len(sub(point, mix(from, to, t)))
  }
  for (const card of poses) {
    const r = selectEntry(fromPreset(0), card)
    for (let build = 0; build < fields.build.length; build++) {
      r.parts.build = build
      const { arms, legs } = poseRig(r)
      for (const arm of arms)
        for (const p of [arm.wrist, arm.palm])
          for (const { hip, knee, ankle } of legs)
            assert.ok(
              Math.min(distance(p, hip, knee), distance(p, knee, ankle)) > 3,
              card.data.code + ' build ' + build,
            )
    }
  }
})

test('face-framing gestures leave both eyes visible through the actual rasterized hands', () => {
  const w = 336,
    h = 442
  const rgba = new Uint8ClampedArray(w * h * 4),
    depth = new Float32Array(w * h)
  for (const id of ['U004', 'U018', 'U025']) {
    const r = line(id)
    for (let build = 0; build < fields.build.length; build++) {
      r.parts.build = build
      const { mesh, rig } = poseScene(r)
      const { yaw, pitch } = initialOrbit(rig, r.parts.angle)
      const pr = projectMesh(mesh, rig, camera(yaw, pitch, true), w, h)
      raster(mesh, pr, w, h, rgba, depth)
      const face = local(rig.head, rig.face)
      for (const eye of [-3, 3]) {
        const [x, y, k] = pr.project(face(eye, 0.27, 7.7))
        const center = Math.round(y) * w + Math.round(x)
        for (const p of [center - 1, center, center + 1]) {
          const offset = cameraDistance / k - cameraDistance / depth[p]
          assert.ok(Math.abs(offset) < 1.4, id + ' build ' + build + ' eye ' + eye)
        }
      }
    }
  }
})

test('a rear view swaps viewer-side sockets once; held objects and supports follow the pose', () => {
  const r = fromPreset(0)
  r.custom.pose = { code: 'ZZ', name: '转身', view: 'back', zh: '背向镜头' }
  const original = structuredClone(r)
  const rig = poseRig(r)
  assert.equal(initialOrbit(rig, 0).yaw, 180)
  assert.equal(rig.arms[1].hand, r.parts.left)
  assert.equal(rig.arms[0].hand, r.parts.right)
  assert.deepEqual(r, original)
  const sitting = poseRig(fromPreset(1))
  assert.equal(sitting.mode, 'seat')
  assert.ok(sitting.seat > sitting.legs[0].ankle[1])
  assert.ok(sitting.arms.every((a) => len(sub(a.palm, sitting.anchor)) < 9))
  for (let i = 1; i < fields.prop.length; i++) {
    const { rig, mesh } = poseScene(useProp(fromPreset(0), i))
    assert.equal(rig.prop, i)
    assert.ok(mesh.xyz.every(Number.isFinite) && mesh.normal.every(Number.isFinite))
    assert.ok(mesh.index.every((ix) => ix < mesh.rgb.length))
  }
})

test('depth buffering is independent of triangle order and camera yaw changes projected depth', () => {
  const { rig, mesh } = poseScene(fromPreset(0))
  const w = 184,
    h = 210
  const render = (yaw, indices = mesh.index) => {
    const projection = projectMesh(mesh, rig, camera(yaw, 8), w, h)
    const rgba = new Uint8ClampedArray(w * h * 4),
      depth = new Float32Array(w * h)
    raster({ ...mesh, index: indices }, projection, w, h, rgba, depth)
    assert.ok(depth.every(Number.isFinite))
    assert.ok(depth.filter((d) => d > 0).length > 900)
    return { rgba, depth, projection }
  }
  const front = render(0),
    side = render(90),
    rear = render(180)
  const a = rig.arms[0].shoulder,
    b = rig.arms[1].shoulder
  const diff = (view) => view.projection.project(a)[2] - view.projection.project(b)[2]
  assert.ok(diff(front) * diff(rear) < 0)
  assert.notDeepEqual(front.rgba, side.rgba)
  assert.notDeepEqual(front.rgba, rear.rgba)
  const reversed = mesh.index.slice()
  for (let i = 0; i < mesh.index.length; i += 3)
    reversed.set(mesh.index.subarray(i, i + 3), mesh.index.length - i - 3)
  assert.deepEqual(render(0, reversed).depth, front.depth)
})

test('panel escapes untrusted names and offers only allowed camera writeback', () => {
  const r = fromPreset(2)
  r.custom.pose = { code: 'ZZ', name: '<img onerror="x">', zh: '站姿', fixedAngle: true }
  const html = pose3dPanel(r)
  assert.doesNotMatch(html, /<img|data-apply/)
  assert.match(html, /&lt;img/)
  assert.match(html, /tabindex="0"/)
  assert.match(html, /data-do="close"/)
  assert.match(pose3dPanel(fromPreset(2)), /data-apply/)
  assert.deepEqual([-20, 0, 21, 90].map(closestAngle), [2, 0, 1, 3])
})

test('OpenPose coordinates follow arbitrary orbit and pan; far-side and out-of-frame points stay absent', () => {
  const w = 1080,
    h = 1350
  const { mesh, rig } = poseScene(fromPreset(0))
  const joints = (view) => cameraJoints(mesh, rig, view, w, h)
  const front = joints(camera()),
    rear = joints(camera(180))
  assert.ok(front[2].x < front[5].x && rear[2].x > rear[5].x)
  for (const i of [0, 14, 15, 16, 17]) {
    assert.equal(front[i].v, 1)
    assert.equal(rear[i].v, 0)
  }
  const side = joints(camera(78))
  assert.equal(side[14].v, 0)
  assert.equal(side[15].v, 1)
  for (const view of [
    camera(-43, 27),
    camera(45, -11),
    camera(20, 90),
    { ...camera(0, 7), zoom: 2.6, panY: 0.36, panX: -0.25 },
  ]) {
    const points = joints(view)
    const proj = projectMesh(mesh, rig, view, w, h)
    const [x, y] = proj.project(rig.arms[1].wrist)
    close(points[7].x, x / w)
    close(points[7].y, y / h)
    const doc = poseDocument(points, w, h)
    const xy = doc.people[0].pose_keypoints_2d
    for (let j = 0; j < 18; j++) {
      const [px, py, v] = xy.slice(j * 3, j * 3 + 3)
      assert.ok(px >= 0 && px < w && py >= 0 && py < h)
      if (points[j].v) assert.equal(v, 1)
      else assert.deepEqual([px, py, v], [0, 0, 0])
    }
  }
  const crop = poseScene(line('U001'))
  const armFrame = cameraJoints(crop.mesh, crop.rig, camera(0, 0, true), w, h)
  assert.equal(armFrame[10].v, 0)
  assert.ok(armFrame.slice(2, 8).every((p) => p.v === 1))
})

test('line guide and orbit at the source angle agree on face visibility', () => {
  let hidden = 0,
    visible = 0
  for (const id of ['P001', 'P009', 'P039', 'P051', 'P054', 'P070', 'U001', 'U040']) {
    const recipe = line(id)
    for (let angle = 0; angle < 4; angle++) {
      recipe.parts.angle = angle
      const { mesh, rig } = poseScene(recipe)
      const { yaw, pitch } = initialOrbit(rig, angle)
      const points = cameraJoints(mesh, rig, camera(yaw, pitch, id.startsWith('U')), 500, 720)
      const board = lineJoints(recipe)
      for (const i of [0, 14, 15, 16, 17]) {
        assert.equal(board[i].v, points[i].v, id + ' / ' + angle)
        points[i].v ? visible++ : hidden++
      }
    }
  }
  assert.ok(hidden > 0 && visible > 0)
})

test('line portraits zoom through five true sensor crops and respect upper-body source limits', () => {
  for (const card of lines) {
    const recipe = selectEntry(fromPreset(0), card)
    const upper = linePoseId(recipe).startsWith('U')
    for (const ratio of ratios.keys())
      for (const angle of fields.angle.keys()) {
        recipe.ratio = ratio
        recipe.parts.angle = angle
        let previous = 0
        for (const frame of [1, 2, 4, 0, 3]) {
          recipe.parts.frame = frame
          const { rig, w, h, project } = lineView(recipe)
          const scale = project(rig.root)[2]
          const [x, y] = project(rig.head)
          assert.ok(x > 0 && x < w && y > 0 && y < h, card.data.code)
          if (upper && frame !== 3 && previous) close(scale, previous)
          else
            assert.ok(scale > previous, card.data.code + ' / ' + ratio + ' / ' + angle + ' / ' + frame)
          previous = scale
        }
      }
  }
})

test('cropped SVG and control map use the same projected sockets, including reclining poses', () => {
  for (const id of ['P033', 'P049', 'P051', 'P054', 'P055', 'P073', 'U001', 'U040']) {
    const original = line(id)
    const framing = new Set()
    for (const frame of [3, 0, 4, 2, 1]) {
      const recipe = change(original, { frame })
      const svg = lineDrawing(recipe, 'crop')
      assert.match(svg, /overflow="hidden"/)
      assert.doesNotMatch(svg, /NaN|Infinity/)
      framing.add(svg)
      const { rig, w, h, project } = lineView(recipe)
      const points = lineJoints(recipe)
      const doc = poseDocument(points, 900, 1200)
      const controls = doc.people[0].pose_keypoints_2d
      const sockets = [
        rig.collar,
        ...rig.arms.flatMap((a) => [a.shoulder, a.elbow, a.wrist]),
        ...rig.legs.flatMap((l) => [l.hip, l.knee, l.ankle]),
      ]
      for (const [index, socket] of sockets.entries()) {
        const key = index + 1
        const [x, y] = project(socket)
        const p = points[key]
        close(p.x, x / w)
        close(p.y, y / h)
        if (!p.v) assert.deepEqual(controls.slice(key * 3, key * 3 + 3), [0, 0, 0])
        else assert.ok(p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1)
      }
      if (['P049', 'P073'].includes(id)) {
        assert.equal(points[10].v, Number(frame === 1))
        assert.equal(points[9].v, Number(frame === 1 || frame === 2))
        assert.equal(points[8].v, Number(frame !== 3))
      }
      if (id.startsWith('U')) assert.ok([9, 10, 12, 13].every((k) => !points[k].v))
    }
    assert.equal(framing.size, id.startsWith('U') ? 2 : 5)
  }
})

test('selected aspect previews share one 1800 px output box and retain the same camera joints', () => {
  const expected = [
    [1350, 1800],
    [1013, 1800],
    [1800, 1800],
    [1440, 1800],
    [1800, 1200],
  ]
  const { mesh, rig } = poseScene(line('P033'))
  const view = { ...camera(-47, 18), panX: 0.1, panY: -0.05, zoom: 1.21 }
  for (const [w, h] of [
    [576, 642],
    [343, 296],
    [197, 210],
    [440, 162],
  ]) {
    const original = poseViewport(w, h)
    assert.deepEqual([original.screenW, original.screenH], [w, h])
    assert.equal(Math.max(original.w, original.h), 1800)
    for (const ratio of ratios.keys()) {
      const box = poseViewport(w, h, ratio)
      assert.deepEqual([box.w, box.h], expected[ratio])
      assert.ok(box.screenW < w && box.screenH < h)
      close(box.screenW / box.screenH, box.w / box.h)
      const shown = cameraJoints(mesh, rig, view, box.screenW, box.screenH)
      const saved = cameraJoints(mesh, rig, view, box.w, box.h)
      for (const [i, p] of shown.entries()) {
        close(p.x, saved[i].x)
        close(p.y, saved[i].y)
        assert.equal(p.v, saved[i].v)
      }
    }
  }
  const r = fromPreset(0)
  r.ratio = 1
  const html = pose3dPanel(r, true)
  assert.match(html, /跟随 9:16/)
  assert.match(html, /value="selected" aria-pressed="true"/)
  assert.match(html, /data-do="pose-return"/)
  assert.doesNotMatch(html, /data-apply/)
})

test('a support at the shoulder turns both soles and torso while keeping the folded arms and gaze', () => {
  const r = fromPreset(5)
  Object.assign(r.parts, { head: 5, torso: 3, left: 5, right: 5, legs: 0, frame: 1, angle: 0, prop: 0 })
  r.custom.pose = {
    code: 'LOCAL',
    name: '倚柱',
    zh: '身体侧向画面右方，肩背靠木柱，回头看向镜头',
    requires: ['post'],
  }
  const rig = poseRig(r)
  checkLinks(rig)
  assert.ok(rig.body[2][0] > 0.5)
  assert.ok(rig.face[2][2] > 0.99)
  assert.ok(rig.arms[0].wrist[1] > rig.arms[1].wrist[1])
  for (const leg of rig.legs) assert.ok(leg.shoe[2][0] > 0.15)
})
