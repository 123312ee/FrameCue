import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { builds, fields, ratios } from '../src/catalog.ts'
import { keywords } from '../src/tags.ts'
import { fromPreset, prompt, readCustom, readRecipe, shuffle } from '../src/engine.ts'
import { buildPhrase, buildThumbnail, drawing, studioJoints, thumbnail } from '../src/drawing.ts'
import { studioPose } from '../src/skeleton.ts'

const cards = JSON.parse(readFileSync(new URL('../art/studio.json', import.meta.url))).entries
const languages = ['zh', 'en', 'sd']
function model(build, code, patch = {}, rear = false) {
  const r = fromPreset(0)
  if (code) r.custom.outfit = readCustom(cards.find((card) => card.code === code))
  if (rear) r.custom.pose = { code: 'back', name: '背面', zh: '背对镜头', en: 'back view', view: 'back' }
  Object.assign(r.parts, { build, frame: 1, torso: 0, left: 0, right: 0, legs: 0, prop: 0 }, patch)
  return r
}
const view = (svg) =>
  svg
    .match(/viewBox="([^"]+)"/)[1]
    .split(' ')
    .map(Number)
function valid(svg) {
  assert.doesNotMatch(svg, /undefined|NaN|Infinity|<script|onload=/)
  const names = [...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1])
  assert.equal(new Set(names).size, names.length)
  for (const [, ref] of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(names.includes(ref))
}

test('build IDs, prompt vocabulary, saved recipes and random selection stay aligned', () => {
  assert.deepEqual(
    builds.slice(0, 4).map((b) => b.name),
    ['自然匀称', '修长纤细', '运动健美', '自然曲线'],
  )
  assert.ok(builds.length >= 8)
  assert.equal(builds.length, keywords.build.length)
  const silhouettes = new Set()
  for (const [i, entry] of builds.entries()) {
    const r = model(i)
    assert.equal(readRecipe(JSON.parse(JSON.stringify(r))).parts.build, i)
    assert.equal(shuffle(r, new Set(), () => (i + 0.5) / builds.length).parts.build, i)
    for (const lang of languages) {
      const full = buildPhrase(i, 1, false, lang)
      assert.equal(full, lang === 'sd' ? keywords.build[i] : entry[lang])
      assert.ok(prompt(r, lang).blocks[0].text.includes(full))
    }
    const svg = buildThumbnail(i)
    valid(svg)
    assert.deepEqual(view(svg), [0, 0, 64, 128])
    silhouettes.add(svg)
  }
  assert.equal(silhouettes.size, builds.length)
  assert.match(builds[3].zh, /上围丰满.*臀线圆润.*双腿纤细/)
})

test('close, partial and rear views describe only the visible part of each figure', () => {
  for (const i of builds.keys())
    for (const frame of fields.frame.keys())
      for (const rear of [false, true]) {
        const r = model(i, 'V25', { frame }, rear)
        for (const lang of languages) {
          const phrase = buildPhrase(i, frame, rear, lang)
          const person = prompt(r, lang).blocks[0].text
          if (frame === 3) assert.equal(phrase, '')
          else assert.ok(phrase && person.includes(phrase))
          if (rear || frame === 3) assert.doesNotMatch(person, /上围|bust/i)
          if (frame !== 1) assert.doesNotMatch(person, /双腿|小腿|大腿|legs|calves|thighs/i)
          if (frame === 0 || frame === 3) assert.doesNotMatch(person, /臀|胯|hips/i)
        }
      }
  const fixed = model(3, 'V25')
  fixed.custom.pose = readCustom(cards.find((c) => c.code === 'I21'))
  assert.doesNotMatch(prompt(fixed).blocks[0].text, /臀|腿/)
})

test('shoulders, sleeves and COCO joints stay aligned as the torso tilts and legs change length', () => {
  const legLengths = []
  for (const build of builds.keys()) {
    for (const torso of fields.torso.keys()) {
      const r = model(build, 'V29', { torso, left: 9, right: 10 })
      const svg = drawing(r)
      valid(svg)
      const [x, y, w, h] = view(svg)
      const [a, b, , , tx, ty] = svg
        .match(/data-neck="one"><g transform="matrix\(([^)]+)\)/)[1]
        .split(' ')
        .map(Number)
      const joints = studioJoints(r)
      for (const [offset, joint] of [
        [-44, 2],
        [44, 5],
      ]) {
        assert.ok(Math.abs(tx + a * offset - (x + joints[joint].x * w)) < 1e-8)
        assert.ok(Math.abs(ty + b * offset - (y + joints[joint].y * h)) < 1e-8)
      }
      if (torso === 0) legLengths.push((joints[10].y - joints[8].y) * h)
    }
    for (const ratio of ratios.keys()) {
      for (const legs of fields.legs.keys()) {
        const outfit = [null, 'V22', 'W16', 'V25', 'W38'][legs % 5]
        const r = model(build, outfit, { legs, torso: legs % 6, angle: legs % 3, left: 3, right: 2 })
        r.ratio = ratio
        const svg = drawing(r)
        valid(svg)
        valid(thumbnail(r.parts))
        const [, , w, h] = view(svg)
        const pose = studioPose(r)
        assert.ok(Math.abs(w / h - pose.canvas_width / pose.canvas_height) < 1e-8)
        const joints = studioJoints(r)
        assert.equal(joints.length, 18)
        for (const [n, point] of joints.entries()) {
          assert.equal(point.v, 1)
          assert.ok(point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1)
          assert.equal(pose.people[0].pose_keypoints_2d[n * 3 + 2], 1)
        }
      }
      const close = model(build, null, { frame: 3, left: 9, right: 9 })
      close.ratio = ratio
      assert.ok(view(drawing(close))[3] < 190)
      const closePoints = studioJoints(close)
      for (const i of [2, 5]) assert.equal(closePoints[i].v, 1)
    }
  }
  assert.ok(legLengths[4] > legLengths[0] && legLengths[0] > legLengths[5])
})

test('skirts mask the legs at their own hem; shorts remain separate and linings stay solid', () => {
  for (const build of builds.keys())
    for (const legs of [3, 5, 6, 7, 8]) {
      for (const code of ['V22', 'V25', 'W19', 'W38']) {
        const svg = drawing(model(build, code, { legs, fabric: 5, panel: 2, cover: 2 }))
        valid(svg)
        if (code === 'V22') assert.doesNotMatch(svg, /clip-path=/)
        else {
          const edge = svg.match(/<clipPath id="art\d+hem"><path d="M([^H]+)H/)[1]
          const skirt = svg.match(/data-lower="(?:skirt|skort)" data-hem="[^"]+"><path d="([^"]+)"/)[1]
          assert.ok(skirt.includes(edge))
          assert.match(svg, /clip-path="url\(#art\d+hem\)"/)
        }
        for (const role of ['fabric', 'legs']) {
          const images = [
            ...svg.matchAll(/<path [^>]*fill="url\(#art\d+(fabric|legs)\)"[^>]+>/g),
          ].filter(([, id]) => id === role)
          assert.ok(images.length)
          for (const [tag] of images) assert.match(tag, /opacity="1"/)
        }
      }
    }
})

test('atelier shapes keep their cut and visible outer hem through a change of build', () => {
  const details = [
    ['T01', 'wrap', 'skirt', 'knee'],
    ['T03', 'sweetheart', 'skirt', 'ankle'],
    ['T19', 'one', 'shorts', 'short'],
    ['T24', 'crew', 'skirt', 'knee'],
    ['T27', 'straps', 'skirt', 'ankle'],
    ['T32', 'crew', 'skirt', 'midi'],
    ['T34', 'stand', 'skort', 'short'],
    ['T43', 'straight', 'shorts', 'short'],
    ['T44', 'straps', 'skirt', 'midi'],
    ['T48', 'halter', 'skirt', 'short'],
  ]
  for (const [code, neck, shape, hem] of details)
    for (const build of builds.keys()) {
      const svg = drawing(model(build, code, { torso: build % 6, legs: build }, build % 2 === 0))
      valid(svg)
      assert.ok(svg.includes('data-neck="' + neck + '"'), code)
      assert.ok(svg.includes('data-lower="' + shape + '" data-hem="' + hem + '"'), code)
      if (code === 'T19') assert.equal(svg.match(/data-sleeve="long"/g)?.length, 1)
    }
})

test('cropped COCO confidence and face coordinates follow the exact SVG transforms', () => {
  for (const ratio of ratios.keys())
    for (const angle of fields.angle.keys())
      for (const face of fields.face.keys()) {
        const r = model((face + ratio) % builds.length, 'V22', {
          frame: 3,
          angle,
          face,
          torso: face,
          head: (face + angle) % fields.head.length,
        })
        r.ratio = ratio
        const svg = drawing(r)
        const [vx, vy, width, height] = view(svg)
        const points = studioJoints(r)
        const doc = studioPose(r).people[0].pose_keypoints_2d
        for (const [i, { x, y, v }] of points.entries()) {
          assert.equal(v, Number(x >= 0 && x <= 1 && y >= 0 && y <= 1))
          if (!v) assert.deepEqual(doc.slice(i * 3, i * 3 + 3), [0, 0, 0])
        }
        for (const i of [4, 7, 8, 9, 10, 11, 12, 13]) assert.equal(points[i].v, 0)
        for (const i of [0, 1, 2, 5, 14, 15, 16, 17]) assert.equal(points[i].v, 1)
        const [cx, cy, turn, sx, sy] = svg
          .match(
            /translate\(([-.\d]+) ([-.\d]+)\) rotate\(([-.\d]+)\) scale\(([-.\d]+) ([-.\d]+)\)"><ellipse cx="0" cy="-3" rx="36"/,
          )
          .slice(1)
          .map(Number)
        const camera = svg.match(/translate\(0 ([-.\d]+)\) skewX\(([-.\d]+)\) scale\(1 ([-.\d]+)\)/)
        const [offset, shear, zoom] = camera ? camera.slice(1).map(Number) : [0, 0, 1]
        const t = (turn * Math.PI) / 180
        const check = (index, x, y) => {
          const py = (cy + x * sx * Math.sin(t) + y * sy * Math.cos(t)) * zoom
          const px =
            cx + x * sx * Math.cos(t) - y * sy * Math.sin(t) + Math.tan((shear * Math.PI) / 180) * py
          assert.ok(Math.abs(points[index].x * width + vx - px) < 1e-8)
          assert.ok(Math.abs(points[index].y * height + vy - py - offset) < 1e-8)
        }
        check(16, -28, 3)
        check(17, 28, 3)
        const [nx, ny] = svg
          .match(/translate\(([-.\d]+) ([-.\d]+)\)"><path d="M0 6Q-2 12/)
          .slice(1)
          .map(Number)
        check(0, nx, ny + 12)
        const eyes = [
          ...svg.matchAll(
            /translate\(([-.\d]+) ([-.\d]+)\) scale\(-?1 [\d.]+\) rotate\([-.\d]+\)"><path d="M-6 /g,
          ),
        ]
        assert.equal(eyes.length, 2)
        eyes.forEach((match, index) => check(14 + index, Number(match[1]), Number(match[2])))
      }
})

test('a rear view preserves anatomical sides and omits facial control points', () => {
  const front = model(3, 'V22', { left: 1, right: 3, legs: 2, angle: 2 })
  const rear = model(3, 'V22', front.parts, true)
  const a = studioJoints(front),
    b = studioJoints(rear)
  for (const pair of [
    [2, 5],
    [3, 6],
    [4, 7],
    [8, 11],
    [9, 12],
    [10, 13],
  ]) {
    const [left, right] = pair
    assert.deepEqual(a[left], b[right])
    assert.deepEqual(a[right], b[left])
  }
  const doc = studioPose(rear).people[0].pose_keypoints_2d
  for (const index of [0, 14, 15, 16, 17]) {
    assert.equal(b[index].v, 0)
    assert.deepEqual(doc.slice(index * 3, index * 3 + 3), [0, 0, 0])
  }
})
