import assert from 'node:assert/strict'
import test from 'node:test'
import { fromPreset } from '../src/engine.ts'
import { catalog } from '../src/library.ts'
import { selectEntry } from '../src/packs.ts'
import { poseScene } from '../src/pose3d-scene.ts'
import { camera, cameraJoints, projectMesh, raster, depthImage } from '../src/pose3d-render.ts'

test('depth is black at infinity, brighter toward the lens, valid for flat and empty views', () => {
  const screen = new Float32Array([8, 0, 0.5, 2, 0, 1.5])
  const rgba = new Uint8ClampedArray(16)
  const line = new Float32Array([0, 0.5, 1, 1.5])
  assert.ok(depthImage(line, screen, rgba))
  assert.deepEqual(
    Array.from(rgba),
    [0, 0, 0, 255, 32, 32, 32, 255, 144, 144, 144, 255, 255, 255, 255, 255],
  )
  assert.ok(depthImage(line.fill(1), screen, rgba))
  assert.equal(rgba[0], 144, 'panning must not change the same surface')
  assert.ok(depthImage(line, new Float32Array([0, 0, 1]), rgba))
  assert.equal(rgba[0], 170)
  assert.equal(depthImage(line.fill(0), screen, rgba), false)
  assert.ok(rgba.every((v, i) => v === (i % 4 === 3 ? 255 : 0)))
})

test('depth uses the exact mannequin silhouette for posed, overhead and cropped control images', () => {
  for (const code of ['BM14', 'M19', 'QP029', 'QP040', 'QP055', 'QU003', 'QU018', 'QU025']) {
    const card = catalog().entries.find((e) => e.kind === 'pose' && e.data.code === code)
    const recipe = selectEntry(fromPreset(0), card)
    const { mesh, rig } = poseScene(recipe)
    for (const [yaw, pitch, upper] of [
      [0, 8, false],
      [180, 21, true],
      [90, 90, false],
    ]) {
      const w = 144,
        h = 192
      const v = camera(yaw, pitch, upper)
      v.panX = 0.04
      const pr = projectMesh(mesh, rig, v, w, h)
      const rgb = new Uint8ClampedArray(w * h * 4),
        raw = new Float32Array(w * h)
      raster(mesh, pr, w, h, rgb, raw)
      const gray = new Uint8ClampedArray(rgb.length)
      assert.ok(depthImage(raw, pr.screen, gray))
      const values = new Set()
      for (let i = 0; i < rgb.length; i += 4) {
        assert.equal(gray[i] > 0, rgb[i + 3] !== 0)
        assert.equal(gray[i], gray[i + 1])
        assert.equal(gray[i], gray[i + 2])
        assert.equal(gray[i + 3], 255)
        values.add(gray[i])
      }
      assert.ok(values.size > 24, code)
      const visible = cameraJoints(mesh, rig, v, w, h).filter((p) => p.v)
      assert.ok(visible.length, code)
      for (const p of visible) {
        const cx = Math.floor(p.x * w),
          cy = Math.floor(p.y * h)
        let touch = false
        for (let y = Math.max(0, cy - 2); y <= Math.min(h - 1, cy + 2); y++)
          for (let x = Math.max(0, cx - 2); x <= Math.min(w - 1, cx + 2); x++)
            if (gray[4 * (y * w + x)]) touch = true
        assert.ok(touch, code + ' ' + yaw + ' ' + pitch + ' ' + cx + ',' + cy)
      }
    }
  }
})
