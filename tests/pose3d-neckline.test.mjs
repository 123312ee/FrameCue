import test from 'node:test'
import assert from 'node:assert/strict'
import { fromPreset } from '../src/engine.ts'
import { bodice, wardrobe } from '../src/pose3d-clothes.ts'
import { scallopTrim } from '../src/pose3d-clothes-neckline.ts'
import { Sculpt } from '../src/pose3d-mesh.ts'
import { dot, len, poseRig, sub, local } from '../src/pose3d-rig.ts'
import { camera, projectMesh, raster } from '../src/pose3d-render.ts'

const blue = 0x47638b,
  skin = 0xff0000
function top(description, parts = {}) {
  const r = fromPreset(0)
  Object.assign(r.parts, parts)
  r.custom.outfit = {
    code: 'EXAMPLE',
    name: '夏日上装',
    shape: 'pants',
    swatch: '#47638b',
    sleeve: 'bare',
    neck: 'wide',
    zh: '细吊带上衣，' + description,
  }
  return wardrobe(r, skin)
}
test('an explicit V cut survives typographic variants and ignores unrelated hem details', () => {
  const plain = top('Ｖ 字领')
  for (const part of ['V 形领', 'v型领口', '领口裁成V字', 'V 领', 'V-neckline'])
    assert.deepEqual(top(part).slipNeck, plain.slipNeck, part)
  assert.ok(top('浅 V 领').slipNeck.point > plain.slipNeck.point)
  assert.ok(top('窄v领').slipNeck.angle < plain.slipNeck.angle)
  assert.equal(top('V型领，扇贝边下摆').slipNeck.scallop, undefined)
  assert.equal(top('圆领，后背为V字领').vneck, false)
  assert.equal(top('方领，肩部装饰为 V 形').vneck, false)
  for (const part of ['深V领', '交叠 V 领', '宽肩带交叉V领', '挂脖 V 形领'])
    assert.equal(top(part).slipNeck, undefined)
  const dark = top('领口呈 V 字，沿领边拼酒红色扇贝边').slipNeck.scallop
  const light = top('V型领配象牙白扇形饰边').slipNeck.scallop
  assert.ok(dark > 0 && dark < light)
})

class Seams extends Sculpt {
  paths = []
  path(points, width, color, n) {
    this.paths.push({ points, width, color })
    super.path(points, width, color, n)
  }
}
function fitted(build, parts) {
  const r = fromPreset(0)
  r.parts.build = build
  const rig = poseRig(r)
  const m = new Seams()
  const c = top('Ｖ 字领缝一圈黑色扇贝边', parts)
  bodice(m, rig, c, skin)
  return { rig, mesh: m.finish(), paths: m.paths, c }
}
test('two fine straps meet the raised ends of the front V and the straight back edge', () => {
  for (const build of [0, 1, 2, 4, 7]) {
    const { rig, paths, c } = fitted(build)
    const seam = paths.find(({ color }) => color === c.slipNeck.scallop).points
    const straps = paths.filter(({ color }) => color === blue)
    assert.equal(straps.length, 2)
    const heights = seam.map((p) => dot(sub(p, rig.root), rig.body[1]))
    const high = Math.max(...heights)
    assert.ok(heights[0] > 36 && high - heights[0] > 5 && high - heights[0] < 8)
    const rear = heights.slice((heights.length - 1) * 0.25, (heights.length - 1) * 0.75)
    assert.ok(Math.max(...rear) - Math.min(...rear) < 0.01)
    for (const { points, width } of straps) {
      assert.ok(width < 0.53)
      const from = points[0]
      assert.ok(Math.abs(high - dot(sub(from, rig.root), rig.body[1])) < 0.4)
      for (const end of [from, points.at(-1)])
        assert.ok(Math.min(...seam.map((p) => len(sub(p, end)))) < 1.1)
    }
  }
})

test('the shaped front stays opaque over the bust from either side', () => {
  const { rig, mesh } = fitted(1)
  const at = local(rig.root, rig.body),
    w = 348,
    h = 410
  const facing = (Math.atan2(rig.body[2][0], rig.body[2][2]) * 180) / Math.PI
  for (const yaw of [facing - 32, facing, facing + 32]) {
    const view = projectMesh(mesh, rig, camera(yaw, 3), w, h),
      rgba = new Uint8ClampedArray(w * h * 4)
    raster(mesh, view, w, h, rgba, new Float32Array(w * h))
    for (let x = -6; x <= 6; x++)
      for (let y = 26; y <= 35; y++) {
        const [u, v] = view.project(at(x, y, 6))
        const i = 4 * (Math.floor(v) * w + Math.floor(u))
        assert.equal(rgba[i + 3], 255)
        assert.ok(rgba[i + 2] > rgba[i], 'blue lining covers the red test surface')
      }
  }
})

test('a lined overshirt leaves the V and its trim open between the two fronts', () => {
  const { rig, mesh } = fitted(3, { fabric: 3, cover: 2, panel: 5 })
  const xyz = mesh.xyz
  for (let i = 0; i < mesh.index.length; i += 3) {
    const widths = []
    for (let j = i; j < i + 3; j++) {
      const q = mesh.index[j] * 3
      const v = sub(xyz.subarray(q, q + 3), rig.root)
      widths.push(dot(v, rig.body[0]))
    }
    assert.ok(Math.max(...widths) < 3 || Math.min(...widths) > -3, 'no triangle crosses the open front')
  }
})

test('the scalloped binding has a repeating curved lower edge and outward normals', () => {
  const m = new Sculpt(),
    edge = new Map()
  scallopTrim(
    m,
    (h, a, d) => {
      edge.set(a, Math.min(h, edge.get(a) ?? Infinity))
      return [(13 + d) * Math.sin(a), h, (10 + d) * Math.cos(a)]
    },
    () => 42,
    blue,
  )
  const heights = [...edge.values()],
    n = heights.length
  const lobes = heights.filter((y, i) => y < heights[(i + 1) % n] && y <= heights[(i + n - 1) % n])
  assert.ok(lobes.length >= 24 && Math.max(...heights) - Math.min(...heights) > 0.85)
  const { xyz, normal } = m.finish()
  for (let i = 0; i < xyz.length; i += 3) assert.ok(xyz[i] * normal[i] + xyz[i + 2] * normal[i + 2] > 0)
})
