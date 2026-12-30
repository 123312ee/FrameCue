// From the project root: node --max-old-space-size=128 --max-semi-space-size=3 --experimental-strip-types tools/check-skirt-pressure.mjs
// Intersections are edge crossings, not counts of separate defects.
// Optional argv[2] points at an alternate candidate module.
// BASELINE=/absolute/path/to/original.ts compares motion and face quality against the unpressed skirt.
// Use SMOKE=1 for eight combinations, OUT=1 to retain per-case measurements.
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { readFileSync } from 'node:fs'
const load = (key) => import(pathToFileURL(resolve('src', key + '.ts')).href)
const { Sculpt } = await load('pose3d-mesh')
const { poseRig, splitDrape, sub, add, mul, unit, mix, dot, len, cross, cameraDistance, axes } =
  await load('pose3d-rig')
const { skin } = await load('pose3d-portrait')
const { figure } = await load('pose3d-figure')
const { wardrobe } = await load('pose3d-clothes')
const { mirrorEdits } = await load('rig-edits')
const { changeCloset } = await load('closet')
const { change } = await load('engine')
const { skirt: original } = process.env.BASELINE
  ? await import(pathToFileURL(resolve(process.env.BASELINE)).href)
  : await load('pose3d-clothes-skirt')
const configs = JSON.parse(readFileSync('art/shoot-plans.json', 'utf8'))
const { planShot } = await load('shoot-plans')
const { skirt } =
  process.argv[2] && process.argv[2] !== 'live'
    ? await import(pathToFileURL(resolve(process.argv[2])).href)
    : await load('pose3d-clothes-skirt')
const round = (x) => Math.round(x * 100) / 100,
  cm = (v) => v.map(round)
class Draft extends Sculpt {
  envelope = true
  rings(rows, n, ...args) {
    super.rings(rows, Math.min(n, 12), ...args)
  }
}
function legMeshes(g, r, M) {
  const models = [new M(), new M()],
    arms = [new M(), new M()]
  const forearms = []
  let count = 0
  class Capture extends Sculpt {
    envelope = true
    rings() {}
    chain(a, ...args) {
      let i = g.legs.findIndex((l) => l.hip === a)
      if (i !== -1) {
        models[i].chain(a, ...args)
        count++
      }
      const j = g.arms.findIndex((l) => l.elbow === args[0] && l.wrist === args[1])
      if (j !== -1) {
        arms[j].chain(a, ...args)
        // Sculpt.chain ends with all rows below the hinge. Keep elbow to wrist only.
        const { index, xyz } = arms[j].finish(),
          columns = M === Draft ? Math.min(12, args[6]) : args[6]
        forearms[j] = { xyz, index: index.subarray(index.length - (args[3].length - 1) * 6 * columns) }
      }
    }
  }
  figure(new Capture(), g, r)
  if (count !== 2) throw Error('Failed to capture two native leg meshes')
  if (!forearms[0]?.index.length || !forearms[1]?.index.length)
    throw Error('Failed to capture both forearms')
  return [...models, ...arms].map((m) => m.finish()).concat(forearms)
}
function bvh(mesh) {
  let { xyz, index } = mesh,
    size = index.length / 3
  if (!size) return (p, dir) => 0
  let values = new Float32Array(size * 12),
    centers = new Float32Array(size * 3),
    order = new Int32Array(size)
  for (let i = 0; i < size; i++) {
    let a = index[i * 3] * 3,
      b = index[i * 3 + 1] * 3,
      c = index[i * 3 + 2] * 3
    order[i] = i
    for (let j = 0; j < 3; j++) {
      values[12 * i + j] = xyz[a + j]
      values[12 * i + 3 + j] = xyz[b + j] - xyz[a + j]
      values[12 * i + 6 + j] = xyz[c + j] - xyz[a + j]
      centers[3 * i + j] = (xyz[a + j] + xyz[b + j] + xyz[c + j]) / 3
    }
  }
  const build = (lo, hi, level = 0) => {
    const lower = [1e4, 1e4, 1e4],
      upper = [-1e4, -1e4, -1e4]
    for (let j = lo; j < hi; j++) {
      let i = order[j] * 3
      for (let k = 0; k < 3; k++)
        for (let h = 0; h < 3; h++) {
          let d = xyz[index[i + h] * 3 + k]
          if (d < lower[k]) lower[k] = d
          if (d > upper[k]) upper[k] = d
        }
    }
    let node = { lower, upper, lo, hi }
    if (hi - lo < 16 || level > 26) return node
    let span = sub(upper, lower),
      cut = span.indexOf(Math.max(...span)),
      mid = (upper[cut] + lower[cut]) * 0.5,
      t = lo
    for (let i = lo; i < hi; i++)
      if (centers[order[i] * 3 + cut] < mid) {
        let a = order[i]
        order[i] = order[t]
        order[t++] = a
      }
    if (t === lo || t === hi) t = (lo + hi) >> 1
    node.a = build(lo, t, level + 1)
    node.b = build(t, hi, level + 1)
    return node
  }
  const root = build(0, size)
  return (p, dir) => {
    const inv = dir.map((x) => 1 / (x || 1e-20))
    let best = 0
    function walk(n) {
      let lo = best,
        hi = 1
      for (let j = 0; j < 3; j++) {
        let a = (n.lower[j] - p[j]) * inv[j],
          b = (n.upper[j] - p[j]) * inv[j]
        lo = Math.max(lo, Math.min(a, b))
        hi = Math.min(hi, Math.max(a, b))
        if (hi < lo) return
      }
      if (n.a) {
        walk(n.a)
        walk(n.b)
        return
      }
      for (let j = n.lo; j < n.hi; j++) {
        let k = order[j] * 12,
          ax = values[k],
          ay = values[k + 1],
          az = values[k + 2],
          bx = values[k + 3],
          by = values[k + 4],
          bz = values[k + 5],
          cx = values[k + 6],
          cy = values[k + 7],
          cz = values[k + 8]
        let rx = dir[1] * cz - dir[2] * cy,
          ry = dir[2] * cx - dir[0] * cz,
          rz = dir[0] * cy - dir[1] * cx,
          det = rx * bx + ry * by + rz * bz
        if (Math.abs(det) < 1e-12) continue
        let ox = p[0] - ax,
          oy = p[1] - ay,
          oz = p[2] - az,
          u = (ox * rx + oy * ry + oz * rz) / det
        if (u < 0 || u > 1) continue
        let qx = oy * bz - oz * by,
          qy = oz * bx - ox * bz,
          qz = ox * by - oy * bx,
          v = (dir[0] * qx + dir[1] * qy + dir[2] * qz) / det
        if (v < 0 || u + v > 1) continue
        let t = (cx * qx + cy * qy + cz * qz) / det
        if (t > best && t < 1) best = t
      }
    }
    walk(root)
    return best * len(dir)
  }
}

// Each intersecting mesh edge is counted once per direction, not once per contact patch.
const hits = (a, b) => {
  let probe = bvh(b),
    out = [],
    seen = new Set(),
    N = a.xyz.length
  const pos = (i) => Array.from(a.xyz.subarray(i * 3, i * 3 + 3))
  for (let j = 0; j < a.index.length; j += 3)
    for (let i = 0; i < 3; i++) {
      const l = a.index[j + i],
        k = a.index[j + ((i + 1) % 3)],
        code = l < k ? l * N + k : k * N + l
      if (seen.has(code)) continue
      seen.add(code)
      const p = pos(l),
        q = pos(k)
      const dir = sub(q, p),
        n = len(dir)
      if (n < 1e-5) continue
      const t = probe(p, dir)
      if (t > 1e-5 && t < n - 1e-5) out.push(add(p, mul(dir, t / n)))
    }
  return out
}

const geom = (M, g, c, draw) => {
  let panel
  class Shape extends M {
    rings(...args) {
      super.rings(...args)
      if (!panel) {
        panel = this.finish()
        panel.n = this.envelope ? Math.min(args[1], 12) : args[1]
      }
    }
  }
  const m = new Shape()
  draw(m, g, c)
  return { mesh: m.finish(), panel }
}
const deformation = (a, b) => {
  if (
    a.xyz.length !== b.xyz.length ||
    a.index.length !== b.index.length ||
    !a.index.every((v, i) => b.index[i] === v)
  )
    throw Error('changed tessellation')
  const pos = (mesh, i) => Array.from(mesh.xyz.subarray(i * 3, i * 3 + 3))
  const at = (m, i, j) => pos(m, m.index[i + j])
  let lengths = [],
    moved = [],
    flip = 0,
    distorted = 0,
    maxArea = 0,
    newDeg = 0,
    maxMove = [0],
    maxLength = [0],
    faces = 0
  const n = a.n
  const changed = []
  for (let i = 0; i < a.xyz.length / 3; i++) {
    let shift = len(sub(pos(a, i), pos(b, i)))
    changed[i] = shift > 0.04
    if (changed[i]) {
      moved.push(shift)
      if (shift > maxMove[0])
        maxMove = [round(shift), Math.floor(i / n), i % n, cm(pos(a, i)), cm(pos(b, i))]
    }
  }
  for (let i = 0; i < a.index.length; i += 3) {
    const ia = a.index[i],
      ib = a.index[i + 1],
      ic = a.index[i + 2]
    if (!(changed[ia] || changed[ib] || changed[ic])) continue
    let [u, v, w] = [at(a, i, 0), at(a, i, 1), at(a, i, 2)],
      [x, y, z] = [at(b, i, 0), at(b, i, 1), at(b, i, 2)]
    const o = cross(sub(v, u), sub(w, u)),
      p = cross(sub(y, x), sub(z, x))
    const ratio = len(p) / Math.max(1e-7, len(o))
    faces++
    if (len(o) >= 0.001 && len(p) < 0.001) newDeg++
    if (dot(o, p) < 0) flip++
    maxArea = Math.max(maxArea, ratio)
    if (ratio < 0.3 || ratio > 2.2) distorted++
    for (let j = 0; j < 3; j++) {
      let base = len(sub(at(a, i, j), at(a, i, (j + 1) % 3))),
        now = len(sub(at(b, i, j), at(b, i, (j + 1) % 3)))
      if (base < 0.12) continue
      const s = now / base
      lengths.push(s)
      if (s > maxLength[0])
        maxLength = [round(s), Math.floor(ia / n), ia % n, round(base), round(now), cm(u), cm(x)]
    }
  }
  const pct = (xs, p) => round(xs.sort((a, b) => a - b)[Math.floor(xs.length * p)] ?? 0)
  return {
    moved: moved.length,
    peak: maxMove[0],
    p99: pct(lengths, 0.99),
    below: pct(lengths, 0.01),
    maxLength: maxLength[0],
    maxArea: round(maxArea),
    flip,
    newDeg,
    distorted,
    faces,
    edges: lengths.length,
    detail: process.env.DEBUG ? [maxMove, maxLength] : undefined,
  }
}
const samples = new Map(),
  outfits = [5, 11, 13, 17],
  poses = [2, 6],
  smoke = !!process.env.SMOKE
for (const n of [...poses, ...outfits]) samples.set(n, planShot(n).recipe)
const points = (a, b) => [...hits(a, b), ...hits(b, a)]
// Project 51 centreline samples from the elbow to the wrist into the first camera.
// A hit must be at least 1 mm in front of the visible arm mesh to count.
function coverage(g, parts, cloth, camera, mirror) {
  const { yaw, pitch } = camera
  const eye = add(g.root, mul(axes(mirror ? -yaw : yaw, -pitch)[2], cameraDistance))
  const test = bvh(cloth)
  return g.arms.map(({ elbow, wrist }, i) => {
    const arm = bvh(parts[2 + i])
    let count = 0
    for (let j = 0; j <= 50; j++) {
      const p = mix(elbow, wrist, j / 50),
        dir = sub(eye, p)
      const armHit = arm(p, dir)
      if (armHit && test(p, dir) > armHit + 0.1) count++
    }
    return count
  })
}
const rows = []
function run(id, n, build, mirror, draft) {
  let r = changeCloset(samples.get(id), samples.get(n).closet)
  if (build !== undefined) r = change(r, { build })
  if (mirror) r.rig = mirrorEdits(r.rig)
  const g = poseRig(r),
    c = wardrobe(r, skin),
    M = draft ? Draft : Sculpt
  if (!c.skirted || splitDrape(g)) throw Error('Missing cloth')
  const before = JSON.stringify(g)
  const { mesh: cloth, panel } = geom(M, g, c, skirt)
  if (JSON.stringify(g) !== before) throw Error('Rig was changed by the skirt')
  const base = geom(M, g, c, original)
  if (
    base.mesh.index.length !== cloth.index.length ||
    !base.mesh.index.every((v, i) => v === cloth.index[i])
  )
    throw Error('Changed garment topology')
  if (!cloth.xyz.every(Number.isFinite) || !cloth.normal.every(Number.isFinite))
    throw Error('Non-finite cloth geometry')
  const metrics = deformation(base.panel, panel),
    parts = legMeshes(g, r, M)
  const camera = configs.find((p) => p.id === id).cameras[0]
  const high = g.legs[0].knee[1] > g.legs[1].knee[1] ? 0 : 1
  const legHits = g.legs.map((l, j) => points(parts[j], cloth))
  const legs = legHits.flat().length
  const knees = legHits.flatMap((h, i) => h.filter((p) => len(sub(p, g.legs[i].knee)) < 12)).length
  const measure = (mesh) => {
    const hits = parts.slice(2).map((p) => points(p, mesh).length)
    const hidden = coverage(g, parts, mesh, camera, mirror)
    return {
      arms: hits[0] + hits[1],
      forearms: hits[2] + hits[3],
      hidden: hidden[0] + hidden[1],
      bracing: id === 2 ? hidden[1 - high] : 0,
    }
  }
  const test = measure(cloth)
  const initial = original === skirt ? test : measure(base.mesh)
  rows.push({ id, n, build: build ?? r.parts.build, mirror, draft, legs, knees, metrics, initial, test })
}
for (const id of poses)
  for (const n of outfits)
    for (const build of smoke ? [undefined] : [0, 1, 2, 3, 4, 5, 6, 7])
      for (const mirror of smoke ? [false] : [false, true])
        for (const draft of smoke ? [false] : [false, true]) run(id, n, build, mirror, draft)
const report = (group) => {
  const sum = (fn) => group.reduce((v, s) => v + fn(s), 0)
  const max = (k) => Math.max(...group.map((r) => r.metrics[k]))
  const measure = (k) => [sum((r) => r.initial[k]), sum((r) => r.test[k])]
  return {
    cases: group.length,
    legs: sum((r) => r.legs),
    knees: sum((r) => r.knees),
    arms: measure('arms'),
    forearms: measure('forearms'),
    hidden: measure('hidden'),
    bracing: measure('bracing'),
    shiftCm: max('peak'),
    stretch: max('maxLength'),
    p99: max('p99'),
    maxArea: max('maxArea'),
    faces: sum((r) => r.metrics.faces),
    flip: sum((r) => r.metrics.flip),
    newDeg: sum((r) => r.metrics.newDeg),
    distorted: sum((r) => r.metrics.distorted),
  }
}
for (const id of poses)
  for (const draft of smoke ? [false] : [false, true]) {
    const group = rows.filter((r) => r.id === id && r.draft === draft)
    console.log(id, draft ? 'draft' : 'full', JSON.stringify(report(group)))
  }
const all = report(rows)
console.log('all', JSON.stringify({ ...all, peakMB: round(process.resourceUsage().maxRSS / 1024) }))
if (process.env.OUT) console.log('details', JSON.stringify(rows))
if (
  all.cases !== (smoke ? 8 : 256) ||
  all.legs ||
  all.knees ||
  (!smoke &&
    (all.forearms[1] > 5942 ||
      rows.some((r) => !r.draft && (r.id === 6 ? r.test.forearms : r.test.bracing)))) ||
  all.flip ||
  all.newDeg ||
  all.distorted ||
  all.stretch > 1.65 ||
  all.p99 > 1.32 ||
  all.forearms[1] > all.forearms[0]
)
  process.exitCode = 1
