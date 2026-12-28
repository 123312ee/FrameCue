import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog } from '../src/library.ts'
import { selectEntry } from '../src/packs.ts'
import { wardrobe } from '../src/pose3d-clothes.ts'
import { skirt } from '../src/pose3d-clothes-skirt.ts'
import { Sculpt, dim } from '../src/pose3d-mesh.ts'
import { dot, mix, poseRig, sub, unit } from '../src/pose3d-rig.ts'
import { camera, projectMesh, raster } from '../src/pose3d-render.ts'

const pack = catalog()
const recipe = (n) => structuredClone(pack.recipeBook[n - 1].recipe)
const pattern = pack.entries.find((e) => e.kind === 'outfit' && e.data.code === 'N18')
const wearing = (n) => selectEntry(recipe(n), pattern)

class Shell extends Sculpt {
  rings(rows, n, point, paint) {
    this.columns ??= n
    super.rings(rows, n, point, paint)
  }
}
function make(r) {
  const rig = poseRig(r)
  const card = wardrobe(r, 0)
  const before = structuredClone(rig)
  const m = new Shell()
  skirt(m, rig, card)
  const mesh = m.finish()
  assert.deepEqual(rig, before)
  assert.ok(mesh.xyz.every(Number.isFinite) && mesh.normal.every(Number.isFinite))
  return { mesh, rig, card, columns: m.columns }
}

test('a scalloped cutting pattern changes the mesh, independently of its catalogue code', () => {
  const r = recipe(430)
  r.custom.outfit.code = 'LOCAL'
  const { mesh, card, rig, columns } = make(r)
  assert.ok(card.petalHem)
  assert.ok(mesh.rgb.includes(dim(card.lower, 1.21)))
  const axis = unit(sub(rig.root, mix(...rig.legs.map((l) => l.knee))))
  const hem = Array.from({ length: columns }, (_, i) =>
    dot(sub(mesh.xyz.subarray(3 * i, 3 * i + 3), rig.root), axis),
  )
  const cuts = hem.flatMap((y, i) =>
    y > hem[(i + columns - 1) % columns] && y > hem[(i + 1) % columns] ? [i] : [],
  )
  assert.equal(cuts.length, 12)
  const loop = hem.concat(hem)
  for (const [j, i] of cuts.entries()) {
    const end = cuts[j + 1] ?? cuts[0] + columns
    const tip = Math.min(...loop.slice(i, end))
    assert.ok(end - i >= 8)
    assert.ok(loop[i] - tip > 2.6 && loop[i] - tip < 5.2)
  }
  r.custom.outfit.cutZh = r.custom.outfit.zh = '薄荷绿连衣裙，花瓣短袖，平直短裙下摆'
  assert.equal(wardrobe(r, 0).petalHem, false)
  for (const i of [358, 413, 425]) assert.equal(wardrobe(recipe(i), 0).petalHem, false)
})

test('the front and back scallops survive rasterization without colour, trim or texture hints', () => {
  const { mesh, rig } = make(recipe(430))
  const w = 520,
    h = 565
  for (const yaw of [0, 180]) {
    const pr = projectMesh(mesh, rig, camera(yaw, 22), w, h)
    const z = new Float32Array(w * h)
    raster(
      { ...mesh, rgb: new Uint32Array(mesh.rgb.length).fill(0xcccccc), fabric: undefined },
      pr,
      w,
      h,
      new Uint8ClampedArray(4 * w * h),
      z,
    )
    const edge = Array.from({ length: w }, (_, x) => {
      for (let y = h - 1; y >= 0; y--) if (z[y * w + x]) return y
      return -1
    })
    const cuts = edge.filter(
      (y, x) =>
        x >= 16 &&
        x < w - 16 &&
        y > 0 &&
        y < edge[x - 1] &&
        y <= edge[x + 1] &&
        edge[x - 16] > y + 4 &&
        edge[x + 16] > y + 4,
    )
    assert.ok(cuts.length >= 4, yaw + '°')
  }
})

test('the hem and optional surface panel clear a bench, sofa and chair', () => {
  for (const n of [425, 448, 179]) {
    for (const panel of [0, 4]) {
      const r = wearing(n)
      if (panel) Object.assign(r.parts, { panel, cover: 1, fabric: 3 })
      const { mesh, rig, card } = make(r)
      assert.equal(rig.mode, 'seat')
      if (panel) assert.ok(mesh.fabric.some((v, i) => i % 3 === 0 && v >> 8 === card.finish))
      let onSeat = false
      for (let i = 0; i < mesh.xyz.length; i += 3) {
        const y = mesh.xyz[i + 1],
          z = mesh.xyz[i + 2]
        if (z < 17.2) {
          assert.ok(y >= rig.seat, n + ' support')
          if (y < rig.seat + 1) onSeat = true
        }
      }
      assert.ok(onSeat)
    }
  }
})
