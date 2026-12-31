import { Camera, Matrix4, Vector3, Quaternion, Object3D, SkinnedMesh, MeshStandardMaterial } from 'three'
import { currentCloset } from './closet.ts'
import { fittingSides, fittingFingers, jointNames, sections, type AssetInfo } from './fitting-asset.ts'
import type { fittingChoice } from './fitting-plan.ts'
import type { Guide } from './shot-guide.ts'
import { fingerPaths } from './rig-hand.ts'
import {
  cameraDistance,
  clamp,
  rad,
  mul,
  add,
  sub,
  mix,
  dot,
  len,
  unit,
  type Axes,
  type V,
} from './rig-vectors.ts'

type Choice = NonNullable<ReturnType<typeof fittingChoice>>
const vec = (v: V) => new Vector3(...v)
const q = () => new Quaternion()
const basis = ([x, y, z]: Axes) =>
  q()
    .setFromRotationMatrix(new Matrix4().makeBasis(vec(x), vec(y), vec(z)))
    .normalize()
const forward = (dir: V, to: V) => q().setFromUnitVectors(vec(dir).normalize(), vec(to).normalize())
const world = (b: Object3D) => b.getWorldQuaternion(q())
const position = (b: Object3D) => b.getWorldPosition(new Vector3())
const sign = (value: number) => (value > 0 ? 'Left' : 'Right')
function limit(rotation: Quaternion, degrees: number) {
  const start = q()
  return rotation.angleTo(start) > rad(degrees) ? start.rotateTowards(rotation, rad(degrees)) : rotation
}

// Reconstruct the exact asymmetric sensor from the existing projection.
// Derivatives along u and v account for rounded output extents. Sampling
// along n also handles the reference planes of a frozen saved camera.
export function alignCamera(camera: Camera, g: Guide) {
  const D = cameraDistance,
    root = g.rig.root,
    { project, basis: axes } = g.projection
  const [u, v, n] = axes
  const [x, y, k] = project(root)
  const [x2, y2, k2] = project(add(root, mul(n, 24)))
  const sx = (project(add(root, mul(u, 20)))[0] - x) / (20 * k)
  const sy = (y - project(add(root, mul(v, 20)))[1]) / (20 * k)
  const cx = (x * k2 - x2 * k) / (k2 - k),
    cy = (y * k2 - y2 * k) / (k2 - k)
  if (!(sx > 0 && sy > 0 && k > 0 && [cx, cy, sx, sy, k].every(Number.isFinite)))
    throw Error('当前相机不支持试装')
  camera.position
    .copy(vec(root))
    .addScaledVector(vec(n), D / k)
    .addScaledVector(vec(u), (cx - x) / (k * sx))
    .addScaledVector(vec(v), (y - cy) / (k * sy))
  camera.quaternion.copy(basis(axes))
  const near = 1
  camera.projectionMatrix.makePerspective(
    (-cx * near) / (D * sx),
    ((g.w - cx) * near) / (D * sx),
    (cy * near) / (D * sy),
    (-(g.h - cy) * near) / (D * sy),
    near,
    1600,
  )
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  camera.updateMatrixWorld(true)
  return camera
}

function target(b: Object3D, point: V) {
  b.position.copy(b.parent!.worldToLocal(vec(point)))
  b.updateWorldMatrix(false, false)
}
function orient(b: Object3D, desired: Quaternion, degrees: number) {
  const local = world(b.parent!).invert().multiply(desired).normalize()
  b.quaternion.copy(limit(local, degrees))
  b.updateWorldMatrix(false, false)
}
function morph(mesh: SkinnedMesh, key: string, value: number) {
  const i = mesh.morphTargetDictionary?.[key]
  if (i !== undefined && mesh.morphTargetInfluences) mesh.morphTargetInfluences[i] = clamp(value, 0, 1)
}

// Absolute rotations are fitted parent first, then converted to a bounded
// local quaternion. Nothing is written to the source Rig or its controls.
export function bindAvatar(root: Object3D, info: AssetInfo) {
  root.scale.setScalar(info.unit === 'm' ? 100 : 1)
  const b = Object.fromEntries(
    jointNames.map((name) => {
      const bone = root.getObjectByName(name)
      if (!bone || !('isBone' in bone)) throw Error('找不到蒙皮关节 ' + name)
      return [name, bone]
    }),
  ) as Record<string, Object3D>
  const meshes = new Map<string, SkinnedMesh>()
  for (const name of sections) {
    const mesh = root.getObjectByName(name)
    if (!mesh) continue
    if (!(mesh instanceof SkinnedMesh) || !(mesh.material instanceof MeshStandardMaterial))
      throw Error('需要标准 PBR 蒙皮网格 · ' + name)
    mesh.frustumCulled = false
    meshes.set(name, mesh)
  }
  const body = meshes.get('Body')!
  for (const s of fittingSides) {
    const id = body.morphTargetDictionary?.['Blink' + s]
    if (id === undefined || body.morphTargetInfluences?.[id] === undefined)
      throw Error('身体的眼睑形变未能绑定 · ' + s)
  }
  root.updateMatrixWorld(true)
  const rest = new Map(Object.values(b).map((x) => [x, x.position.clone()]))
  const shoes = meshes.get('Shoes')!
  const { position: feet, skinIndex, skinWeight } = shoes.geometry.attributes
  // Moving Foot also moves its Toes child, but not the shin. Precompute
  // each vertex's actual response to a one-centimetre shift of its foot.
  const weight = new Float32Array(feet.count)
  const footSide = shoes.skeleton.bones.map((bone) =>
    bone === b.LeftFoot || bone === b.LeftToes
      ? 1
      : bone === b.RightFoot || bone === b.RightToes
        ? -1
        : 0,
  )
  for (let i = 0; i < feet.count; i++) {
    const bindSide = feet.getX(i) > 0 ? 1 : -1
    for (let c = 0; c < 4; c++) {
      const side = footSide[skinIndex.getComponent(i, c)]
      const w = skinWeight.getComponent(i, c)
      if (!side || !w) continue
      if (side !== bindSide) throw Error('左右鞋底的脚踝权重交叉')
      weight[i] += w
    }
  }
  function placeSoles(g: Guide) {
    root.updateMatrixWorld(true)
    const v = new Vector3()
    const height = (i: number) =>
      shoes.getVertexPosition(i, v).applyMatrix4(shoes.matrixWorld).y - g.rig.ground
    // The lowest point can change with shoe pitch. The smallest shift
    // satisfying height + weight * shift >= 0 for every vertex gives contact.
    const offsets = [-Infinity, -Infinity]
    for (let i = 0; i < feet.count; i++) {
      if (!weight[i]) continue
      const side = feet.getX(i) > 0 ? 1 : 0
      offsets[side] = Math.max(offsets[side], -height(i) / weight[i])
    }
    for (const leg of g.rig.legs) {
      const foot = b[sign(leg.side) + 'Foot']
      const shift = offsets[leg.side > 0 ? 1 : 0]
      if (!Number.isFinite(shift) || Math.abs(shift) > 6)
        throw Error('鞋底与支撑面距离过大，请检查脚踝权重')
      const current = position(foot)
      target(foot, [current.x, current.y + shift, current.z])
    }
    root.updateMatrixWorld(true)
    const gaps = [Infinity, Infinity]
    for (let i = 0; i < feet.count; i++) {
      const side = feet.getX(i) > 0 ? 1 : 0
      gaps[side] = Math.min(gaps[side], height(i))
    }
    if (!gaps.every((gap) => Math.abs(gap) < 0.01)) throw Error('鞋底无法贴合支撑面，请检查脚踝权重')
  }
  function clothes(choice: Choice) {
    const { pieces } = currentCloset(choice.recipe)
    for (const [name, mesh] of meshes) {
      mesh.visible =
        name === 'Cardigan'
          ? choice.outfit === 'A'
          : !name.startsWith('Top') || name === 'Top' + choice.outfit
      const piece =
        name === 'Cardigan'
          ? pieces.outer
          : name === 'Jeans'
            ? pieces.bottom
            : name.startsWith('Top')
              ? pieces.top
              : undefined
      const m = mesh.material as MeshStandardMaterial
      if (piece) {
        m.color.set(piece.color)
        // Keep the author's weave/normal and roughness maps. Use the
        // fallback scalar only for the synthetic material test swatches.
        if (info.fixture)
          m.roughness =
            name === 'Cardigan' ? 0.8 : name === 'TopC' ? 0.27 : name === 'TopB' ? 0.93 : 0.72
      }
      mesh.morphTargetInfluences?.fill(0)
    }
  }
  function pose(g: Guide, choice: Choice) {
    if (!info.combinations.includes(choice.id)) throw Error('当前组合未列入模型试装清单')
    for (const [bone, point] of rest) {
      bone.position.copy(point)
      bone.quaternion.identity()
    }
    root.updateMatrixWorld(true)
    clothes(choice)
    const r = g.rig,
      body = basis(r.body),
      face = basis(r.face)
    const hips = add(r.root, [0, 3.5, 0])
    target(b.Hips, hips)
    const hipAxis = unit(sub(r.legs[1].hip, r.legs[0].hip))
    orient(b.Hips, forward([1, 0, 0], hipAxis), 72)
    target(b.Spine, mix(hips, r.collar, 0.35))
    orient(b.Spine, world(b.Hips).slerp(body, 0.48), 42)
    target(b.Chest, mix(hips, r.collar, 0.74))
    orient(b.Chest, body, 45)
    target(b.Neck, add(r.collar, mul(r.body[1], 2.7)))
    orient(b.Neck, body.clone().slerp(face, 0.44), 44)
    target(b.Head, add(r.head, mul(r.face[1], -8.7)))
    orient(b.Head, face, 62)
    for (const a of r.arms) {
      const s = sign(a.side),
        suffix = s[0],
        base: V = [a.side, 0, 0]
      const shoulder = b[s + 'Shoulder'],
        upper = b[s + 'UpperArm'],
        lower = b[s + 'LowerArm'],
        hand = b[s + 'Hand']
      target(shoulder, mix(r.collar, a.shoulder, 0.4))
      orient(shoulder, forward(base, sub(a.shoulder, r.collar)), 38)
      target(upper, a.shoulder)
      const armDir = sub(a.elbow, a.shoulder),
        foreDir = sub(a.wrist, a.elbow)
      const armQ = forward(base, armDir)
      orient(upper, armQ, 166)
      target(lower, a.elbow)
      const elbowQ = forward(armDir, foreDir).multiply(world(upper))
      orient(lower, elbowQ, 155)
      target(hand, a.wrist)
      const x = vec(a.forward).normalize().multiplyScalar(a.side)
      const z = x.clone().cross(vec(a.inside).negate()).normalize()
      const y = z.clone().cross(x).normalize()
      const wristQ = q().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z))
      orient(hand, wristQ, 105)
      // The author supplies an independently occludable finger/palm region.
      // Preserve the thumb outside the pocket on either mirrored side.
      const pocket = a.hand === 2
      meshes.get('Hand' + suffix)!.visible = !pocket
      meshes.get('Thumb' + suffix)!.visible = true
      const flex = Math.acos(
        clamp(dot(armDir, foreDir) / Math.max(1, len(armDir) * len(foreDir)), -1, 1),
      )
      for (const m of meshes.values()) {
        morph(m, 'Elbow' + s, flex / 2.35)
        morph(m, 'Pocket' + s, pocket ? 1 : 0)
        morph(m, 'Hair' + s, a.hand === 1 ? 1 : 0)
      }
      const paths = fingerPaths(a)
      for (const [i, key] of fittingFingers.entries()) {
        for (let j = 0; j < 3; j++) {
          const joint = b[s + key + (j + 1)]
          if (paths) {
            orient(joint, forward(base, sub(paths[i][j + 1], paths[i][j])), j === 0 ? 72 : 95)
          } else {
            const bend = i === 0 ? (pocket ? 8 : 13) : pocket ? 16 : a.hand === 1 ? 12 : 8 + i * 2
            joint.quaternion.setFromAxisAngle(
              new Vector3(0, 0, 1),
              -a.side * rad(clamp(bend * (j === 1 ? 1.2 : 1), 0, 82)),
            )
          }
        }
      }
    }
    for (const l of r.legs) {
      const s = sign(l.side)
      const thigh = b[s + 'UpperLeg'],
        shin = b[s + 'LowerLeg'],
        foot = b[s + 'Foot']
      const dir = sub(l.knee, l.hip)
      target(thigh, l.hip)
      orient(thigh, forward([0, -1, 0], dir), 118)
      target(shin, l.knee)
      orient(shin, forward(dir, sub(l.ankle, l.knee)).multiply(world(thigh)), 148)
      target(foot, l.ankle)
      orient(foot, basis(l.shoe), 68)
    }
    placeSoles(g)
  }
  function gaze(g: Guide, eye: Vector3, blink = 0) {
    const head = g.rig.head
    const direction = eye.clone().sub(vec(head)).normalize().applyQuaternion(world(b.Head).invert())
    // Bound the gaze cone. Looking behind one's head never flips the eyes.
    const yaw = clamp(Math.atan2(direction.x, Math.max(0.2, direction.z)), -0.38, 0.38)
    const pitch = clamp(-Math.asin(clamp(direction.y, -1, 1)), -0.22, 0.3)
    for (const side of fittingSides) {
      const ball = b[side + 'Eye']
      ball.rotation.set(pitch, yaw + (side === 'Left' ? -0.01 : 0.01), 0, 'YXZ')
      const closure = blink + (1 - blink) * Math.max(0, pitch * 0.5)
      for (const mesh of meshes.values()) morph(mesh, 'Blink' + side, closure)
    }
    root.updateMatrixWorld(true)
  }
  return { bones: b, meshes, pose, gaze }
}
