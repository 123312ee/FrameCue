import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fields, ratios } from '../src/catalog.ts'
import { catalog } from '../src/library.ts'
import { captureOrbit } from '../src/orbit-shot.ts'
import { Sculpt } from '../src/pose3d-mesh.ts'
import { camera, raster, depthImage } from '../src/pose3d-render.ts'
import { fittedRig, poseRig, projectBody, sub } from '../src/pose3d-rig.ts'
import { clearCanopy, heldUmbrella, umbrellaGrip } from '../src/pose3d-umbrella.ts'
import { cameraGuide } from '../src/shot-guide.ts'

const recipes = catalog().recipeBook.map((entry) => entry.recipe)
const pick = (code = 'M41') => structuredClone(recipes.find((r) => r.custom.pose?.code === code))

test('full-length umbrella shots leave room for the finial, curved ribs, hands and feet', () => {
  const prop = new Sculpt()
  heldUmbrella(prop, [0, 0, 0])
  const { xyz } = prop.finish()
  for (const code of ['M41', 'M42', 'M43']) {
    const r = pick(code)
    r.parts.frame = 1
    for (const build of fields.build.keys()) {
      r.parts.build = build
      const rig = poseRig(r)
      const [ox, oy, oz] = rig.anchor
      for (const ratio of ratios.keys())
        for (const angle of fields.angle.keys()) {
          r.ratio = ratio
          r.parts.angle = angle
          const { w, h, project, half, axis } = fittedRig(r, rig)
          let margin = 1
          for (let i = 0; i < xyz.length; i += 3) {
            const [x, y] = project([ox + xyz[i], oy + xyz[i + 1], oz + xyz[i + 2]])
            margin = Math.min(margin, x / w, 1 - x / w, y / h, 1 - y / h)
          }
          assert.ok(margin > 0.025, [code, build, ratio, angle, margin].join(' / '))
          const joints = projectBody(rig, w, h, project, half, axis)
          assert.ok([4, 7, 10, 13].every((i) => joints[i].v))
        }
    }
  }
})

test('both grip directions wrap the handle, stacked grips and a supporting palm have distinct heights', () => {
  for (const code of ['M41', 'M43']) {
    const { arms, anchor } = poseRig(pick(code))
    const m = new Sculpt()
    umbrellaGrip(
      m,
      arms.find((a) => a.hand === 6),
      anchor,
      0xffffff,
    )
    const { xyz } = m.finish()
    let nearest = Infinity
    for (let i = 0; i < xyz.length; i += 3)
      nearest = Math.min(nearest, Math.hypot(xyz[i] - anchor[0], xyz[i + 2] - anchor[2]))
    assert.ok(nearest > 1 && nearest < 1.2)
  }
  const r = pick()
  r.parts.right = 6
  const {
    arms: [upper, lower],
  } = poseRig(r)
  assert.ok(upper.palm[1] - lower.palm[1] > 7)
  r.parts.right = 7
  const { arms, anchor } = poseRig(r)
  const [x, y, z] = sub(arms[1].palm, anchor)
  assert.ok(Math.hypot(x, z) < 0.1 && Math.abs(y + 11.2) < 0.15 && arms[1].inside[1] > 0.95)
  const rain = poseRig(pick('M42'))
  const open = rain.arms[1]
  assert.ok(open.inside[1] > 0.95 && open.palm[0] - rain.anchor[0] > 46)
})

test('clear film transmits the background and never replaces the opaque depth map', () => {
  const { mesh, projection, w, h, rig } = cameraGuide(pick(), 512)
  const draw = (source) => {
    const pixels = new Uint8ClampedArray(w * h * 4)
    const depth = new Float32Array(w * h)
    raster(source, projection, w, h, pixels, depth)
    return { pixels, depth }
  }
  const film = draw(mesh),
    solid = draw({ ...mesh, canopy: undefined })
  assert.deepEqual(film.depth, solid.depth)
  let count = 0,
    glints = 0
  for (let i = 0; i < w * h; i++) {
    const alpha = film.pixels[4 * i + 3]
    if (!solid.depth[i] && alpha > 0 && alpha < 255) {
      count++
      if (film.pixels[i * 4] > 230) glints++
    }
  }
  assert.ok(count > w * h * 0.025 && glints > 0)
  assert.ok(depthImage(film.depth, projection.screen, film.pixels))
  const [x, y, z] = rig.anchor
  const [u, v] = projection.project([x, y + 18, z])
  const p = Math.round(v) * w + Math.round(u)
  assert.ok([p - 1, p, p + 1].some((i) => film.pixels[i * 4] > 0))
  // A foreground surface blocks the glaze as well as the reflected light.
  solid.depth.fill(10)
  solid.pixels.fill(0)
  clearCanopy(mesh.canopy, projection, w, h, solid.pixels, solid.depth)
  assert.ok(!solid.pixels.some(Boolean))
})

test('portrait crops and manual orbit exports respect the lens chosen for the umbrella', () => {
  const r = pick()
  const { mesh, rig, w, h } = cameraGuide(r, 512)
  let prior = 0
  for (const frame of [1, 2, 4, 0, 3]) {
    r.parts.frame = frame
    const lens = fittedRig(r, rig)
    assert.ok(lens.scale > prior)
    prior = lens.scale
  }
  r.parts.frame = 1
  const shoot = (view) =>
    captureOrbit(r, mesh, rig, { view, follow: true, depth: false, move: false, bones: false }, w, h)
  const front = shoot(camera())
  assert.ok(front.complete && front.frame === 1)
  const offset = shoot({ ...camera(), panX: 0.06, panY: -0.04 })
  assert.ok(Math.abs(offset.points[4].x - front.points[4].x - 0.06) < 1e-6)
  assert.ok(Math.abs(offset.points[4].y - front.points[4].y + 0.04) < 1e-6)
  const close = shoot({ ...camera(), zoom: 1.6 })
  assert.ok(close.cut.top && close.cut.bottom)
  for (const shot of [front, offset, shoot(camera(-54, 11)), shoot(camera(46, 25))]) {
    const [px, py] = shot.guide.projection.project(rig.arms[0].wrist)
    const [x, y, v] = shot.guide.doc.people[0].pose_keypoints_2d.slice(12, 15)
    assert.ok(v && Math.abs(x - (px * (w - 1)) / w) < 0.01 && Math.abs(y - (py * (h - 1)) / h) < 0.01)
  }
})
