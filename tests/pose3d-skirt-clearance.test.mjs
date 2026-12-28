import assert from 'node:assert/strict'
import test from 'node:test'
import { fields } from '../src/catalog.ts'
import { catalog } from '../src/library.ts'
import { selectEntry } from '../src/packs.ts'
import { wardrobe } from '../src/pose3d-clothes.ts'
import { seatedThigh, skirt } from '../src/pose3d-clothes-skirt.ts'
import { figure } from '../src/pose3d-figure.ts'
import { Sculpt } from '../src/pose3d-mesh.ts'
import { cross, dot, poseRig, sub } from '../src/pose3d-rig.ts'

const pack = catalog()
function look(outfit, pose, build) {
  const entry = (code) => pack.entries.find((e) => e.data.code === code)
  const r = selectEntry(selectEntry(pack.recipeBook[0].recipe, entry(pose)), entry(outfit))
  r.parts.build = build
  return r
}

// Capture the rendered leg chains and the outside layer. A recessed lining,
// pockets and the open centre of a coat are allowed to overlap on purpose.
function surfaces(r) {
  const rig = poseRig(r),
    card = wardrobe(r, 0)
  const legs = new Sculpt()
  class Legs extends Sculpt {
    rings() {}
    chain(...args) {
      if (rig.legs.some((l) => l.hip === args[0])) legs.chain(...args)
    }
  }
  class Shell extends Sculpt {
    rings(...args) {
      if (this.done) return
      super.rings(...args)
      this.done = true
    }
  }
  const before = structuredClone(rig)
  figure(new Legs(), rig, r)
  const shell = new Shell()
  skirt(shell, rig, card)
  assert.deepEqual(rig, before)
  return [shell.finish(), legs.finish()]
}

function faces({ xyz, index }) {
  assert.ok(index.length > 0 && xyz.every(Number.isFinite))
  const point = (i) => xyz.subarray(3 * i, 3 * i + 3)
  const result = []
  for (let i = 0; i < index.length; i += 3) {
    const a = point(index[i]),
      b = point(index[i + 1]),
      c = point(index[i + 2])
    const lo = [0, 1, 2].map((j) => Math.min(a[j], b[j], c[j]))
    const hi = [0, 1, 2].map((j) => Math.max(a[j], b[j], c[j]))
    result.push({ a, b, c, lo, hi })
  }
  return result
}

// Finite segment / triangle test, in both directions. This catches small
// openings between vertices regardless of view angle, colour or texture.
function pierces({ a, b, c }, x, y) {
  const side = sub(b, a),
    other = sub(c, a),
    axis = sub(y, x)
  const h = cross(axis, other),
    det = dot(side, h)
  if (Math.abs(det) < 1e-9) return false
  const p = sub(x, a),
    u = dot(p, h) / det
  if (u < 0 || u > 1) return false
  const q = cross(p, side),
    v = dot(axis, q) / det
  if (v < 0 || v + u > 1) return false
  const t = dot(other, q) / det
  return t >= 0 && t <= 1
}
function cuts(f, g) {
  return pierces(f, g.a, g.b) || pierces(f, g.b, g.c) || pierces(f, g.c, g.a)
}
function check(outfit, pose, build) {
  const [cloth, legs] = surfaces(look(outfit, pose, build)).map(faces)
  for (const f of cloth)
    for (const g of legs) {
      if (
        f.lo[1] > g.hi[1] ||
        f.hi[1] < g.lo[1] ||
        f.lo[0] > g.hi[0] ||
        f.hi[0] < g.lo[0] ||
        f.lo[2] > g.hi[2] ||
        f.hi[2] < g.lo[2]
      )
        continue
      assert.ok(!cuts(f, g) && !cuts(g, f), [outfit, pose, build, f.a].join(' '))
    }
}

test('the straight hem and the raincoat clear the advancing leg in every build', () => {
  for (const code of ['T30', 'W14']) for (const i of fields.build.keys()) check(code, 'BM10', i)
})

test('a raised heel, wide stance or folded hip does not pierce the skirt or jacket', () => {
  for (const code of ['N01', 'WC053', 'N18', 'W17']) {
    for (const pose of ['BM13', 'BM03', 'QP064', 'BM02']) check(code, pose, 7)
  }
})

test('a seated short skirt clears the cushion contact without altering crossed legs or long gowns', () => {
  for (const code of ['T30', 'T01', 'N18']) {
    for (const i of [0, 5, 7]) check(code, 'BM01', i)
  }
  for (const [code, pose] of [
    ['N13', 'BM14'],
    ['N01', 'BM01'],
    ['T30', 'BM15'],
  ]) {
    const r = look(code, pose, 0)
    const rig = poseRig(r)
    const profile = [[0.51, 7, 7.8]]
    assert.equal(seatedThigh(rig, wardrobe(r, 0), rig.legs[0], rig.body[2], profile), profile)
  }
})

test('only explicit matching hems inherit the neckline trim on the outermost panel', () => {
  for (const pose of ['BM10', 'BM01'])
    for (const panel of [0, 4]) {
      const r = look('T30', pose, 3)
      if (panel) Object.assign(r.parts, { panel, fabric: 3, cover: 1 })
      const rig = poseRig(r),
        card = wardrobe(r, 0)
      const lace = card.slipNeck?.scallop
      assert.ok(lace)
      const make = (c) => {
        const m = new Sculpt()
        skirt(m, rig, c)
        const mesh = m.finish()
        assert.ok(mesh.xyz.every(Number.isFinite) && mesh.normal.every(Number.isFinite))
        return mesh.rgb.includes(lace)
      }
      assert.ok(make(card))
      assert.equal(make({ ...card, text: '细肩带连衣裙，领口有扇形边，裙摆平直' }), false)
      assert.equal(make({ ...card, slipNeck: undefined }), false)
    }
})
