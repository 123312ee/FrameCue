// Synthetic engineering mannequin for local skin, joint and material checks.
// All positions are authored here in metres. No scan, photograph or texture.
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const sides = [
  ['Left', 'L', 1],
  ['Right', 'R', -1],
]
const shoulderY = 1.4
const eyeY = 1.641
// Digit name, knuckle X and Z on the left palm, total length.
const digits = [
  ['Index', 0.766, 0.032, 0.076],
  ['Middle', 0.774, 0.011, 0.083],
  ['Ring', 0.77, -0.011, 0.077],
  ['Little', 0.759, -0.032, 0.063],
]

function skeleton() {
  const nodes = []
  const ids = new Map()
  const origins = []
  const inverse = []
  function joint(name, parent, x, y, z = 0) {
    const id = nodes.length
    const parentId = ids.get(parent)
    const origin = [x, y, z]
    const translation = origin.map((v, k) => v - (origins[parentId]?.[k] ?? 0))
    nodes.push({ name, translation, rotation: [0, 0, 0, 1] })
    if (parent) (nodes[parentId].children ??= []).push(id)
    ids.set(name, id)
    origins.push(origin)
    // Mesh vertices are in rest-world space. All rest rotations are identity.
    inverse.push(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -x, -y, -z, 1)
  }
  joint('Hips', null, 0, 0.94)
  joint('Spine', 'Hips', 0, 1.11)
  joint('Chest', 'Spine', 0, 1.285)
  joint('Neck', 'Chest', 0, 1.475)
  joint('Head', 'Neck', 0, 1.533)
  for (const [side, , s] of sides) {
    joint(side + 'Eye', 'Head', s * 0.032, eyeY, 0.075)
    joint(side + 'Shoulder', 'Chest', s * 0.069, shoulderY)
    joint(side + 'UpperArm', side + 'Shoulder', s * 0.18, shoulderY)
    joint(side + 'LowerArm', side + 'UpperArm', s * 0.443, shoulderY)
    joint(side + 'Hand', side + 'LowerArm', s * 0.686, shoulderY)
    joint(side + 'UpperLeg', 'Hips', s * 0.095, 0.903)
    joint(side + 'LowerLeg', side + 'UpperLeg', s * 0.095, 0.49, 0.016)
    joint(side + 'Foot', side + 'LowerLeg', s * 0.095, 0.085)
    joint(side + 'Toes', side + 'Foot', s * 0.095, 0.035, 0.135)
    joint(side + 'Thumb1', side + 'Hand', s * 0.714, shoulderY, 0.03)
    joint(side + 'Thumb2', side + 'Thumb1', s * 0.74, shoulderY, 0.056)
    joint(side + 'Thumb3', side + 'Thumb2', s * 0.761, shoulderY, 0.071)
    for (const [finger, x, z, length] of digits) {
      const stem = side + finger
      joint(stem + '1', side + 'Hand', s * x, shoulderY, z)
      joint(stem + '2', stem + '1', s * (x + length * 0.45), shoulderY, z)
      joint(stem + '3', stem + '2', s * (x + length * 0.75), shoulderY, z)
    }
  }
  return { nodes, ids, inverse }
}

const blend = (a, b, fraction = 0.5) => [a, b, fraction]

function surface(name, color, roughness) {
  return { name, color, roughness, position: [], joints: [], weights: [], triangles: [] }
}

// Rings follow +Y for the trunk, or signed X for the outstretched arms.
// Each section gives axial position, two radii, binding, depth and the
// optional angular opening on the front of the cardigan.
function loft(part, rows, { x = 0, y = 0, z = 0, side = 0, steps = 16 } = {}) {
  const open = rows.some((row) => row[5])
  const count = open ? steps + 1 : steps
  const first = part.position.length / 3
  function vertex(row, a, b) {
    const [t, , , bind, depth = 0] = row
    const point = side ? [side * t, y + a, z + depth - side * b] : [x + a, y + t, z + depth + b]
    const binding = typeof bind === 'function' ? bind(point) : bind
    const [left, right, rightWeight] = Array.isArray(binding) ? binding : [binding, null, 0]
    const index = part.position.length / 3
    part.position.push(...point)
    part.joints.push(left, right, null, null)
    part.weights.push(1 - rightWeight, rightWeight, 0, 0)
    return index
  }
  for (const [i, row] of rows.entries()) {
    const gap = row[5] ?? 0
    for (let k = 0; k < count; k++) {
      const angle = Math.PI / 2 + gap + ((2 * Math.PI - 2 * gap) * k) / steps
      vertex(row, row[1] * Math.cos(angle), row[2] * Math.sin(angle))
    }
    if (!i) continue
    const prior = first + (i - 1) * count
    for (let k = 0; k < steps; k++) {
      const a = prior + k
      const b = prior + ((k + 1) % count)
      part.triangles.push(a, a + count, b, b, a + count, b + count)
    }
  }
  if (open) return
  const last = first + (rows.length - 1) * count
  const base = vertex(rows[0], 0, 0)
  const top = vertex(rows.at(-1), 0, 0)
  for (let k = 0; k < steps; k++) {
    const next = (k + 1) % count
    part.triangles.push(base, first + k, first + next, top, last + next, last + k)
  }
}

function oval(part, bind, center, radii) {
  const [x, y, z] = center
  const [rx, ry, rz] = radii
  const rings = [-0.96, -0.69, 0, 0.69, 0.96].map((h) => {
    const k = Math.sqrt(1 - h * h)
    return [ry * h, rx * k, rz * k, bind]
  })
  loft(part, rings, { x, y, z, steps: 10 })
}

function mannequin() {
  const shell = [0.76, 0.7, 0.58, 1]
  const body = surface('Body', shell, 0.74)
  const hair = surface('Hair', [0.039, 0.054, 0.084, 1], 0.49)
  const jeans = surface('Jeans', [0.033, 0.115, 0.265, 1], 0.86)
  const cardigan = surface('Cardigan', [0.91, 0.145, 0.033, 1], 0.81)
  const tops = [
    surface('TopA', [0.94, 0.81, 0.48, 1], 0.92),
    surface('TopB', [0.025, 0.44, 0.38, 1], 0.71),
    surface('TopC', [0.4, 0.057, 0.27, 1], 0.29),
  ]
  const shoes = surface('Shoes', [0.095, 0.103, 0.141, 1], 0.42)
  const hands = sides.map(([, id]) => surface('Hand' + id, shell, 0.74))
  const thumbs = sides.map(([, id]) => surface('Thumb' + id, shell, 0.74))
  const waist = blend('Hips', 'Spine')
  const ribs = blend('Spine', 'Chest')
  const neck = blend('Chest', 'Neck')
  loft(body, [
    [0.86, 0.126, 0.076, 'Hips'],
    [0.94, 0.159, 0.098, 'Hips'],
    [1.03, 0.131, 0.082, waist],
    [1.11, 0.113, 0.073, 'Spine'],
    [1.205, 0.137, 0.085, ribs],
    [1.31, 0.152, 0.096, 'Chest'],
    [1.395, 0.168, 0.079, 'Chest'],
    [1.448, 0.127, 0.061, 'Chest'],
    [1.474, 0.052, 0.047, neck],
    [1.51, 0.047, 0.044, 'Neck'],
    [1.559, 0.047, 0.045, blend('Neck', 'Head')],
  ])
  loft(body, [
    [1.529, 0.043, 0.052, 'Head', 0.022],
    [1.569, 0.074, 0.075, 'Head', 0.012],
    [1.635, 0.086, 0.092, 'Head', 0.004],
    [1.699, 0.077, 0.084, 'Head'],
    [1.738, 0.044, 0.045, 'Head'],
  ])
  // Hard cap and small, deliberately schematic direction markers.
  loft(hair, [
    [1.678, 0.092, 0.1, 'Head'],
    [1.71, 0.087, 0.096, 'Head'],
    [1.742, 0.059, 0.07, 'Head'],
    [1.753, 0.033, 0.038, 'Head'],
  ])
  oval(hair, 'Head', [0, 1.58, 0.09], [0.023, 0.003, 0.004])
  loft(jeans, [
    [0.86, 0.168, 0.094, 'Hips'],
    [0.93, 0.182, 0.114, 'Hips'],
    [1.015, 0.155, 0.104, waist],
    [1.036, 0.15, 0.102, waist],
  ])
  // Three nested alternatives. A viewer can select a single top at a time.
  for (const [i, top] of tops.entries()) {
    const trim = i * 0.004
    loft(top, [
      [0.988 + trim, 0.18 - trim, 0.13 - trim, waist],
      [1.11, 0.146 - trim, 0.103 - trim, 'Spine'],
      [1.205, 0.158 - trim, 0.111 - trim, ribs],
      [1.31, 0.178 - trim, 0.12 - trim, 'Chest'],
      [1.395, 0.186 - trim, 0.102 - trim, 'Chest'],
      [1.448, 0.147 - trim, 0.08 - trim, 'Chest'],
      [1.48 - trim, 0.068 - trim, 0.06 - trim, neck],
    ])
  }
  loft(
    cardigan,
    [
      [0.956, 0.207, 0.147, 'Hips', 0, 0.34],
      [1.11, 0.173, 0.125, 'Spine', 0, 0.21],
      [1.205, 0.187, 0.136, ribs, 0, 0.25],
      [1.31, 0.206, 0.147, 'Chest', 0, 0.34],
      [1.395, 0.213, 0.124, 'Chest', 0, 0.43],
      [1.453, 0.171, 0.103, 'Chest', 0, 0.62],
      [1.49, 0.073, 0.066, neck, 0, 0.8],
    ],
    { steps: 24 },
  )

  for (const [i, [side, , s]] of sides.entries()) {
    const bind = (key) => side + key
    const eye = bind('Eye')
    oval(body, eye, [s * 0.032, eyeY, 0.089], [0.019, 0.012, 0.013])
    oval(hair, eye, [s * 0.032, eyeY, 0.102], [0.008, 0.009, 0.005])
    const shoulder = bind('Shoulder')
    const upper = bind('UpperArm')
    const forearm = bind('LowerArm')
    const hand = bind('Hand')
    const alongArm = { side: s, y: shoulderY }
    for (const [part, allowance] of [
      [body, 0],
      [cardigan, 0.019],
    ]) {
      const rows = [
        [0.115, 0.043, 0.055, blend('Chest', shoulder)],
        [0.151, 0.055, 0.062, shoulder],
        [0.18, 0.057, 0.063, blend(shoulder, upper)],
        [0.224, 0.051, 0.054, upper],
        [0.37, 0.041, 0.044, upper],
        [0.418, 0.037, 0.039, blend(upper, forearm, 0.2)],
        [0.443, 0.036, 0.038, blend(upper, forearm)],
        [0.468, 0.037, 0.039, blend(upper, forearm, 0.8)],
        [0.503, 0.039, 0.04, forearm],
        [0.635, 0.026, 0.031, forearm],
        [0.658, 0.023, 0.029, blend(forearm, hand, 0.1)],
        [part === body ? 0.69 : 0.68, 0.022, 0.027, blend(forearm, hand)],
      ]
      loft(
        part,
        rows.map(([x, a, b, bone]) => [x, a + allowance, b + allowance, bone]),
        alongArm,
      )
    }
    loft(
      hands[i],
      [
        [0.676, 0.02, 0.026, blend(forearm, hand)],
        [0.704, 0.023, 0.035, hand],
        [0.745, 0.021, 0.046, hand],
        [0.767, 0.016, 0.043, hand],
        [0.779, 0.011, 0.028, hand],
      ],
      alongArm,
    )
    for (const [finger, x, z, length] of digits) {
      const stem = bind(finger)
      const [a, b, c] = [1, 2, 3].map((k) => stem + k)
      loft(
        hands[i],
        [
          [x - 0.012, 0.01, 0.01, hand],
          [x, 0.009, 0.009, blend(hand, a)],
          [x + length * 0.24, 0.009, 0.009, a],
          [x + length * 0.45, 0.008, 0.008, blend(a, b)],
          [x + length * 0.6, 0.008, 0.008, b],
          [x + length * 0.75, 0.007, 0.007, blend(b, c)],
          [x + length * 0.93, 0.007, 0.007, c],
          [x + length, 0.004, 0.004, c],
        ],
        { ...alongArm, z, steps: 8 },
      )
    }
    const [t1, t2, t3] = [1, 2, 3].map((k) => bind('Thumb' + k))
    loft(
      thumbs[i],
      [
        [0.703, 0.014, 0.016, hand, 0.021],
        [0.714, 0.015, 0.017, blend(hand, t1), 0.03],
        [0.73, 0.013, 0.014, t1, 0.048],
        [0.74, 0.012, 0.014, blend(t1, t2), 0.056],
        [0.751, 0.011, 0.012, t2, 0.065],
        [0.761, 0.011, 0.012, blend(t2, t3), 0.071],
        [0.776, 0.009, 0.009, t3, 0.079],
        [0.782, 0.005, 0.005, t3, 0.082],
      ],
      { ...alongArm, steps: 10 },
    )
    const thigh = bind('UpperLeg')
    const shin = bind('LowerLeg')
    const foot = bind('Foot')
    const toe = bind('Toes')
    const alongLeg = { x: s * 0.095 }
    for (const [part, allowance] of [
      [body, 0],
      [jeans, 0.013],
    ]) {
      const rows = [
        [part === body ? 0.075 : 0.101, 0.033, 0.036, blend(foot, shin)],
        [0.135, 0.035, 0.042, shin],
        [0.324, 0.054, 0.063, shin, 0.002],
        [0.456, 0.047, 0.056, blend(shin, thigh, 0.2), 0.014],
        [0.49, 0.049, 0.059, blend(shin, thigh), 0.016],
        [0.526, 0.055, 0.062, blend(shin, thigh, 0.8), 0.014],
        [0.699, 0.069, 0.078, thigh],
        [0.823, 0.078, 0.087, thigh],
        [0.903, 0.074, 0.08, blend(thigh, 'Hips')],
        [0.942, 0.055, 0.063, 'Hips'],
      ]
      loft(
        part,
        rows.map(([y, a, b, bone, z]) => [y, a + allowance, b + allowance, bone, z]),
        alongLeg,
      )
    }
    const sole = ([, , z]) => (z < 0.1 ? foot : z > 0.156 ? toe : blend(foot, toe))
    loft(
      shoes,
      [
        [0, 0.05, 0.129, sole, 0.064],
        [0.016, 0.054, 0.134, sole, 0.064],
        [0.042, 0.053, 0.132, sole, 0.064],
        [0.065, 0.05, 0.115, sole, 0.05],
        [0.094, 0.047, 0.067, foot, 0.007],
        [0.116, 0.044, 0.051, blend(foot, shin)],
      ],
      alongLeg,
    )
  }
  return [body, hair, jeans, cardigan, ...tops, shoes, ...hands, ...thumbs]
}

function vertexNormals({ position: p, triangles }) {
  const out = Array(p.length).fill(0)
  for (let i = 0; i < triangles.length; i += 3) {
    const [a, b, c] = triangles.slice(i, i + 3).map((v) => 3 * v)
    const [ux, uy, uz] = [0, 1, 2].map((k) => p[b + k] - p[a + k])
    const [vx, vy, vz] = [0, 1, 2].map((k) => p[c + k] - p[a + k])
    for (const v of [a, b, c]) {
      out[v] += uy * vz - uz * vy
      out[v + 1] += uz * vx - ux * vz
      out[v + 2] += ux * vy - uy * vx
    }
  }
  for (let i = 0; i < out.length; i += 3) {
    const n = Math.hypot(out[i], out[i + 1], out[i + 2])
    if (!n) throw Error('Degenerate mannequin surface')
    for (let k = 0; k < 3; k++) out[i + k] /= n
  }
  return out
}

function glb(doc, data) {
  const json = Buffer.from(JSON.stringify(doc))
  const pad = Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)
  const header = Buffer.alloc(20)
  header.write('glTF')
  header.writeUInt32LE(2, 4)
  header.writeUInt32LE(28 + json.length + pad.length + data.length, 8)
  header.writeUInt32LE(json.length + pad.length, 12)
  header.write('JSON', 16)
  const bin = Buffer.alloc(8)
  bin.writeUInt32LE(data.length)
  bin.write('BIN', 4)
  return Buffer.concat([header, json, pad, bin, data])
}

export function fixture() {
  const { nodes, ids, inverse } = skeleton()
  const parts = mannequin()
  const bufferViews = []
  const accessors = []
  const blocks = []
  let byteLength = 0
  function accessor(values, type, componentType = 5126, target, bounds = false) {
    const size = { SCALAR: 1, VEC3: 3, VEC4: 4, MAT4: 16 }[type]
    const stride = componentType === 5126 ? 4 : 2
    const bytes = values.length * stride
    const block = Buffer.alloc(bytes + ((4 - (bytes % 4)) % 4))
    const min = Array(size).fill(Infinity)
    const max = Array(size).fill(-Infinity)
    for (const [i, value] of values.entries()) {
      if (!Number.isFinite(value)) throw Error('Invalid joint or mesh value')
      const v = stride === 4 ? Math.fround(value) : value
      if (stride === 4) block.writeFloatLE(v, i * stride)
      else block.writeUInt16LE(v, i * stride)
      if (bounds) {
        min[i % size] = Math.min(min[i % size], v)
        max[i % size] = Math.max(max[i % size], v)
      }
    }
    const bufferView = bufferViews.length
    bufferViews.push({ buffer: 0, byteOffset: byteLength, byteLength: bytes, target })
    blocks.push(block)
    byteLength += block.length
    accessors.push({
      bufferView,
      componentType,
      count: values.length / size,
      type,
      ...(bounds ? { min, max } : {}),
    })
    return accessors.length - 1
  }
  const skin = {
    name: 'T-pose',
    skeleton: ids.get('Hips'),
    joints: [...ids.values()],
    inverseBindMatrices: accessor(inverse, 'MAT4'),
  }
  const roots = [skin.skeleton]
  const materials = parts.map(({ name, color, roughness }) => ({
    name,
    doubleSided: name === 'Cardigan',
    pbrMetallicRoughness: {
      baseColorFactor: color,
      metallicFactor: 0,
      roughnessFactor: roughness,
    },
  }))
  const meshes = parts.map((part, index) => {
    const { name, position, joints, weights, triangles } = part
    const slots = joints.map((joint) => (joint === null ? 0 : ids.get(joint)))
    const primitive = {
      mode: 4,
      material: index,
      attributes: {
        POSITION: accessor(position, 'VEC3', 5126, 34962, true),
        NORMAL: accessor(vertexNormals(part), 'VEC3', 5126, 34962),
        JOINTS_0: accessor(slots, 'VEC4', 5123, 34962),
        WEIGHTS_0: accessor(weights, 'VEC4', 5126, 34962),
      },
      indices: accessor(triangles, 'SCALAR', 5123, 34963),
    }
    const mesh = { name, primitives: [primitive] }
    if (name === 'Body' || name === 'Hair') {
      mesh.weights = [0, 0]
      mesh.extras = { targetNames: ['BlinkLeft', 'BlinkRight'] }
      primitive.targets = sides.map(([side]) => {
        const delta = Array(position.length).fill(0)
        for (let i = 0; i < joints.length / 4; i++) {
          if (joints[4 * i] === side + 'Eye') delta[3 * i + 1] = (eyeY - position[3 * i + 1]) * 0.94
        }
        return { POSITION: accessor(delta, 'VEC3', 5126, 34962, true) }
      })
    }
    roots.push(nodes.length)
    nodes.push({ name, mesh: index, skin: 0 })
    return mesh
  })
  const framecue = {
    schema: 1,
    model: 'fc-rig-test',
    fixture: true,
    license: 'MIT',
    author: 'FrameCue',
    unit: 'm',
    rest: 'T',
    front: '+Z',
    up: '+Y',
    adult: true,
  }
  const doc = {
    asset: { version: '2.0', generator: 'FrameCue synthetic rig fixture', extras: { framecue } },
    scene: 0,
    scenes: [{ name: 'Engineering mannequin', nodes: roots }],
    nodes,
    skins: [skin],
    materials,
    meshes,
    buffers: [{ byteLength }],
    bufferViews,
    accessors,
  }
  return glb(doc, Buffer.concat(blocks))
}

// Importing this module and invoking it without an output path are read-only.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href && process.argv[2]) {
  const file = process.argv[2]
  if (!/\.glb$/i.test(file) || process.argv.length !== 3) throw Error('Expected one output.glb path')
  writeFileSync(file, fixture())
}
