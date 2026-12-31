// A deliberately small subset of glTF for a single, author-prepared #001
// outfit kit. Check all dependencies and resource budgets BEFORE parsing
// textures or allocating a GPU context. No glTF extensions or remote decoders.
export const maxGlbBytes = 64 * 1024 * 1024
export const fittingSides = ['Left', 'Right'] as const
export const fittingFingers = ['Thumb', 'Index', 'Middle', 'Ring', 'Little'] as const
export type AssetInfo = {
  model: string
  fixture: boolean
  author: string
  license: string
  unit: 'm' | 'cm'
  combinations: string[]
  joints: number
  vertices: number
  texturePixels: number
}
const required = ['Body', 'Hair', 'Jeans', 'Shoes', 'HandL', 'HandR', 'ThumbL', 'ThumbR']
export const sections = [...required, 'Cardigan', 'TopA', 'TopB', 'TopC']
const parent: { [key: string]: string } = { Spine: 'Hips', Chest: 'Spine', Neck: 'Chest', Head: 'Neck' }
for (const s of fittingSides) {
  parent[s + 'Eye'] = 'Head'
  parent[s + 'Shoulder'] = 'Chest'
  parent[s + 'UpperArm'] = s + 'Shoulder'
  parent[s + 'LowerArm'] = s + 'UpperArm'
  parent[s + 'Hand'] = s + 'LowerArm'
  parent[s + 'UpperLeg'] = 'Hips'
  parent[s + 'LowerLeg'] = s + 'UpperLeg'
  parent[s + 'Foot'] = s + 'LowerLeg'
  parent[s + 'Toes'] = s + 'Foot'
  for (const finger of fittingFingers)
    for (let i = 1; i <= 3; i++) parent[s + finger + i] = i === 1 ? s + 'Hand' : s + finger + (i - 1)
}
export const jointNames = ['Hips', ...Object.keys(parent)]

type Node = {
  name: string
  mesh?: number
  skin?: number
  children?: number[]
  translation?: number[]
  rotation?: number[]
  scale?: number[]
  matrix?: number[]
}
type Tag = Omit<AssetInfo, 'joints' | 'vertices' | 'texturePixels'> & {
  adult: boolean
  schema: number
  up: string
  front: string
  rest: string
}
type AttributeGroup = Record<string, number>
type TextureRef = { index: number; texCoord?: number }
type MaterialSpec = {
  name: string
  pbrMetallicRoughness?: { baseColorTexture?: TextureRef; metallicRoughnessTexture?: TextureRef }
  normalTexture?: TextureRef
  occlusionTexture?: TextureRef
  emissiveTexture?: TextureRef
}
type Doc = {
  asset: { version: string; extras?: { framecue?: Tag } }
  nodes: Node[]
  skins: { skeleton?: number; joints: number[]; inverseBindMatrices: number }[]
  buffers: { byteLength: number }[]
  bufferViews: { buffer: number; byteOffset?: number; byteLength: number; byteStride?: number }[]
  accessors: {
    componentType: number
    type: string
    count: number
    bufferView: number
    byteOffset?: number
    sparse?: unknown
    normalized?: boolean
  }[]
  images?: { bufferView: number; mimeType: string }[]
  textures?: { source: number; sampler?: number }[]
  samplers?: unknown[]
  materials: MaterialSpec[]
  meshes: {
    name: string
    primitives: {
      mode?: number
      material: number
      attributes: AttributeGroup
      indices: number
      targets?: AttributeGroup[]
    }[]
    extras?: { targetNames?: string[] }
  }[]
  scenes: { nodes: number[] }[]
  scene?: number
  animations?: unknown[]
}
function check(ok: unknown, hint: string): asserts ok {
  if (!ok) throw Error(hint)
}
const uint = (x: number, max = 0xffffffff) => Number.isSafeInteger(x) && x >= 0 && x <= max
const shortText = (s: unknown) => typeof s === 'string' && s.trim().length > 0 && s.length <= 180
function authorization(doc: Doc) {
  const t = doc.asset?.extras?.framecue
  check(
    t?.schema === 1 && t.adult === true && shortText(t.author) && shortText(t.license),
    '缺少成年角色声明、制作者或许可。请核对 GLB 的 FrameCue 元数据。',
  )
  check(
    (t.fixture === true && t.model === 'fc-rig-test') ||
      (t.fixture === false && t.model === 'fc-coast-001'),
    '只支持经适配的海边开衫角色和本地工程夹具',
  )
  check(
    (t.unit === 'm' || t.unit === 'cm') && t.up === '+Y' && t.front === '+Z' && t.rest === 'T',
    '请使用米或厘米、Y 向上、Z 朝前的 T 字静止姿态',
  )
  const combinations = ['A', 'B', 'C'].flatMap((x) =>
    ['AA01', 'BM00', 'BM08'].flatMap((y) => [0, 4].map((l) => '001-' + x + '-' + y + '-L' + l)),
  )
  const used = t.fixture ? combinations : t.combinations
  check(
    Array.isArray(used) &&
      used.length > 0 &&
      used.length <= 18 &&
      new Set(used).size === used.length &&
      used.every((c) => combinations.includes(c)),
    '模型未申明可用的 #001 服装、动作和灯光组合',
  )
  return {
    model: t.model,
    author: t.author.trim(),
    license: t.license.trim(),
    fixture: t.fixture,
    unit: t.unit,
    combinations: used,
  }
}
function hierarchy(doc: Doc, info: ReturnType<typeof authorization>) {
  const { nodes, skins, scenes, meshes, materials } = doc
  check(
    skins?.length === 1 &&
      scenes?.length === 1 &&
      (!doc.scene || doc.scene === 0) &&
      !doc.animations?.length,
    '需一个静态场景、一套共享蒙皮，无预录动画',
  )
  check(
    Array.isArray(nodes) &&
      nodes.length <= 80 &&
      Array.isArray(meshes) &&
      meshes.length <= sections.length,
    '场景层级或网格数量不符合试装规范',
  )
  const byName = new Map(nodes.map((n, i) => [n.name, i]))
  const skin = skins[0],
    bones = new Set(skin.joints)
  check(
    byName.size === nodes.length &&
      byName.has('Hips') &&
      skin.skeleton === byName.get('Hips') &&
      bones.size === jointNames.length &&
      bones.size === skin.joints.length,
    '骨骼重名，或缺少 Hips 根节点及完整双手映射',
  )
  const owners = new Map<number, number>()
  const world = new Map<number, number[]>()
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i]
    check(
      !n.matrix &&
        (!n.scale || n.scale.join(',') === '1,1,1') &&
        (!n.rotation || n.rotation.join(',') === '0,0,0,1'),
      '静止态请烘焙节点旋转与缩放',
    )
    check(
      !n.translation || (n.translation.length === 3 && n.translation.every(Number.isFinite)),
      '无效的节点位置',
    )
    for (const j of n.children ?? []) {
      check(uint(j, nodes.length - 1) && !owners.has(j) && j !== i, '骨骼层级存在环或多个父节点')
      owners.set(j, i)
    }
  }
  for (const name of jointNames) {
    const i = byName.get(name)
    check(i !== undefined && bones.has(i) && nodes[i].mesh == null, '缺少关节 ' + name)
    check(
      name === 'Hips' ? !owners.has(i) : owners.has(i) && owners.get(i) === byName.get(parent[name]),
      '骨骼父子关系错误 · ' + name,
    )
    const prev = world.get(owners.get(i)!) ?? [0, 0, 0]
    const p = nodes[i].translation ?? [0, 0, 0]
    check(Math.hypot(...p) > 1e-6 || name === 'Hips', '关节长度为零 · ' + name)
    world.set(
      i,
      p.map((v, j) => v + prev[j]),
    )
  }
  const pos = (name: string) => world.get(byName.get(name)!)!
  const scale = info.unit === 'm' ? 100 : 1
  check(pos('Head')[1] * scale > 110 && pos('Head')[1] * scale < 220, '角色单位或身高范围不符')
  for (const s of fittingSides) {
    const a = pos(s + 'UpperArm'),
      w = pos(s + 'Hand')
    check(
      (w[0] - a[0]) * (s === 'Left' ? 1 : -1) * scale > 32 && Math.abs(w[1] - a[1]) * scale < 10,
      '左右方向或 T 字静止姿态不符 · ' + s,
    )
  }
  const roots = new Set(scenes[0].nodes)
  check(
    roots.size === meshes.length + 1 &&
      roots.size === scenes[0].nodes.length &&
      roots.has(skin.skeleton!) &&
      nodes.length === meshes.length + bones.size,
    '需直接挂载独立的身体与服装网格',
  )
  const garments = new Set<number>()
  for (const i of roots) {
    if (i === skin.skeleton) continue
    const n = nodes[i]
    check(
      n &&
        n.mesh !== undefined &&
        n.skin === 0 &&
        sections.includes(n.name) &&
        !n.children?.length &&
        !owners.has(i) &&
        !n.translation?.some(Boolean),
      '无效网格挂载 · ' + (n?.name ?? i),
    )
    const m = meshes[n.mesh]
    check(
      m?.name === n.name && m.primitives?.length === 1 && !garments.has(n.mesh),
      '请为 ' + n.name + ' 提供同名独立网格',
    )
    garments.add(n.mesh)
    const primitive = m.primitives[0]
    check(
      (primitive.mode ?? 4) === 4 && materials?.[primitive.material]?.name === n.name,
      '缺少三角形或独立材质分区 · ' + n.name,
    )
    check((primitive.targets?.length ?? 0) <= 12, '单件形变目标过多')
    // GLTFLoader ignores the whole dictionary on a length mismatch, and
    // duplicate names silently redirect a channel to the last target.
    const names = m.extras?.targetNames
    if (names !== undefined)
      check(
        Array.isArray(names) &&
          names.length === (primitive.targets?.length ?? 0) &&
          names.every(shortText) &&
          new Set(names).size === names.length,
        '形变名称数量不符或重名 · ' + n.name,
      )
    if (n.name === 'Body')
      for (const key of ['BlinkLeft', 'BlinkRight']) {
        const id = names?.indexOf(key) ?? -1
        check(id >= 0 && primitive.targets?.[id]?.POSITION != null, '身体缺少眼睑形变 · ' + key)
      }
  }
  const needed = info.combinations.flatMap((id) =>
    id[4] === 'A' ? ['TopA', 'Cardigan'] : ['Top' + id[4]],
  )
  for (const name of new Set([...required, ...needed]))
    check(byName.has(name), '缺少 ' + name + ' 网格，请补齐或缩小组合清单')
  return world
}

function dimensions(view: DataView, mime: string) {
  if (
    mime === 'image/png' &&
    view.byteLength >= 33 &&
    view.getUint32(0) === 0x89504e47 &&
    view.getUint32(4) === 0x0d0a1a0a &&
    view.getUint32(12) === 0x49484452
  )
    return [view.getUint32(16), view.getUint32(20)]
  if (mime === 'image/jpeg' && view.byteLength > 4 && view.getUint16(0) === 0xffd8) {
    let p = 2
    while (p + 10 < view.byteLength && view.getUint8(p++) === 255) {
      const marker = view.getUint8(p++),
        length = view.getUint16(p)
      if (length < 2 || p + length > view.byteLength) break
      if ([0xc0, 0xc1, 0xc2].includes(marker)) return [view.getUint16(p + 5), view.getUint16(p + 3)]
      if (marker === 0xda) break
      p += length
    }
  }
  throw Error('纹理需为嵌入式 PNG 或 JPEG')
}

function validateGeometry(doc: Doc, bin: DataView, bind: Map<number, number[]>) {
  const { bufferViews: views, accessors, images = [], textures = [] } = doc
  check(
    views.length <= 1024 && accessors.length <= 1024 && images.length <= 32 && textures.length <= 32,
    '模型或纹理分区过多',
  )
  for (const v of views) {
    const offset = v.byteOffset ?? 0
    check(
      v.buffer === 0 &&
        uint(offset) &&
        uint(v.byteLength) &&
        offset + v.byteLength <= bin.byteLength &&
        (v.byteStride === undefined ||
          (v.byteStride >= 4 && uint(v.byteStride, 252) && v.byteStride % 4 === 0)),
      '模型缓冲区越界',
    )
  }
  let texturePixels = 0
  for (const img of images) {
    const v = views[img.bufferView]
    check(v && !v.byteStride, '贴图必须放在 GLB 内')
    const [w, h] = dimensions(
      new DataView(bin.buffer, bin.byteOffset + (v.byteOffset ?? 0), v.byteLength),
      img.mimeType,
    )
    check(w > 0 && h > 0 && Math.max(w, h) <= 4096, '单张纹理上限 4096 像素')
    texturePixels += w * h
  }
  check(
    texturePixels <= 24 * 1024 * 1024 &&
      textures.every(
        (t) =>
          uint(t.source, images.length - 1) &&
          (t.sampler === undefined || uint(t.sampler, (doc.samplers?.length ?? 0) - 1)),
      ),
    '贴图索引无效或总像素超过 24 MP',
  )
  let floats = 0
  const arrays = accessors.map((a) => {
    const v = views[a.bufferView],
      offset = a.byteOffset ?? 0
    const channels = new Map([
      ['SCALAR', 1],
      ['VEC2', 2],
      ['VEC3', 3],
      ['VEC4', 4],
      ['MAT4', 16],
    ]).get(a.type)
    const unit = new Map([
      [5121, 1],
      [5123, 2],
      [5125, 4],
      [5126, 4],
    ]).get(a.componentType)
    check(
      v &&
        unit &&
        channels &&
        !a.sparse &&
        !a.normalized &&
        uint(a.count, 2400000) &&
        a.count > 0 &&
        uint(offset),
      '只接受密集、未归一化的标准网格',
    )
    const stride = v.byteStride ?? unit * channels
    const start = (v.byteOffset ?? 0) + offset
    check(
      start % unit === 0 &&
        stride >= unit * channels &&
        offset + (a.count - 1) * stride + unit * channels <= v.byteLength,
      '模型数据长度不符',
    )
    floats += a.count * channels
    check(floats <= 20 * 1024 * 1024, '展开后的属性超过 80 MiB')
    const get = (i: number, c = 0) => {
      const n = start + i * stride + c * unit
      return a.componentType === 5126
        ? bin.getFloat32(n, true)
        : unit === 4
          ? bin.getUint32(n, true)
          : unit === 2
            ? bin.getUint16(n, true)
            : bin.getUint8(n)
    }
    if (a.componentType === 5126)
      for (let i = 0; i < a.count; i++)
        for (let k = 0; k < channels; k++)
          check(Number.isFinite(get(i, k)) && Math.abs(get(i, k)) < 10000, '模型包含无效数值')
    return { ...a, get }
  })
  const skin = doc.skins[0]
  const inverse = arrays[skin.inverseBindMatrices]
  check(
    inverse?.type === 'MAT4' && inverse.count === skin.joints.length && inverse.componentType === 5126,
    '缺少逆绑定矩阵',
  )
  for (const [i, id] of skin.joints.entries()) {
    const origin = bind.get(id)!
    for (let j = 0; j < 16; j++) {
      const expected = j >= 12 && j <= 14 ? -origin[j - 12] : j % 5 === 0 ? 1 : 0
      check(
        Math.abs(inverse.get(i, j) - expected) < 0.001,
        '骨骼与逆绑定矩阵未对齐 · ' + doc.nodes[id].name,
      )
    }
  }
  let vertices = 0,
    indices = 0,
    targets = 0
  for (const mesh of doc.meshes) {
    const p = mesh.primitives[0],
      a = p.attributes
    const m = doc.materials[p.material],
      base = m.pbrMetallicRoughness
    for (const ref of [
      base?.baseColorTexture,
      base?.metallicRoughnessTexture,
      m.normalTexture,
      m.occlusionTexture,
      m.emissiveTexture,
    ]) {
      if (ref === undefined) continue
      const uv = ref.texCoord ?? 0
      check(
        uint(ref.index, textures.length - 1) && uint(uv, 1) && a['TEXCOORD_' + uv] !== undefined,
        '贴图索引或 UV 坐标缺失 · ' + mesh.name,
      )
    }
    const pos = arrays[a.POSITION],
      j = arrays[a.JOINTS_0],
      wt = arrays[a.WEIGHTS_0],
      idx = arrays[p.indices]
    check(
      pos?.type === 'VEC3' &&
        pos.componentType === 5126 &&
        arrays[a.NORMAL]?.type === 'VEC3' &&
        wt?.type === 'VEC4' &&
        wt.componentType === 5126 &&
        j?.type === 'VEC4' &&
        [5121, 5123].includes(j.componentType),
      '缺少顶点、法线、关节或蒙皮权重 · ' + mesh.name,
    )
    const kinds: Record<string, string> = {
      POSITION: 'VEC3',
      NORMAL: 'VEC3',
      JOINTS_0: 'VEC4',
      WEIGHTS_0: 'VEC4',
      TEXCOORD_0: 'VEC2',
      TANGENT: 'VEC4',
      TEXCOORD_1: 'VEC2',
    }
    for (const [key, id] of Object.entries(a)) {
      check(
        Object.hasOwn(kinds, key) &&
          arrays[id]?.type === kinds[key] &&
          arrays[id].count === pos.count &&
          (key === 'JOINTS_0' || arrays[id].componentType === 5126),
        '顶点属性数量或格式不符 · ' + mesh.name,
      )
    }
    for (const shape of p.targets ?? [])
      for (const [key, id] of Object.entries(shape)) {
        check(
          ['POSITION', 'NORMAL'].includes(key) &&
            arrays[id]?.type === 'VEC3' &&
            arrays[id].count === pos.count &&
            arrays[id].componentType === 5126,
          '形变目标与网格不符',
        )
        targets += pos.count
      }
    if (mesh.name === 'Body') {
      const [left, right] = fittingSides.map(
        (s) => arrays[p.targets![mesh.extras!.targetNames!.indexOf('Blink' + s)].POSITION],
      )
      let l = false,
        r = false,
        distinct = false
      for (let i = 0; i < pos.count && !(l && r && distinct); i++)
        for (let c = 0; c < 3; c++) {
          const x = left.get(i, c),
            y = right.get(i, c)
          l ||= x !== 0
          r ||= y !== 0
          distinct ||= x !== y
        }
      check(l && r && distinct, '左右眼睑需要独立且非空的形变')
    }
    check(idx?.type === 'SCALAR' && idx.componentType !== 5126 && idx.count % 3 === 0, '无效三角形索引')
    vertices += pos.count
    indices += idx.count
    check(
      vertices <= 400000 && indices <= 2400000 && targets <= 1800000,
      '试装网格过大，请使用适合实时预览的版本',
    )
    for (let i = 0; i < idx.count; i++) check(idx.get(i) < pos.count, '三角形超出网格范围')
    for (let i = 0; i < pos.count; i++) {
      let sum = 0
      for (let c = 0; c < 4; c++) {
        const w = wt.get(i, c)
        check(j.get(i, c) < skin.joints.length && w >= 0 && w <= 1, '蒙皮权重或关节编号无效')
        sum += w
      }
      check(Math.abs(1 - sum) < 0.003, '存在未绑定或权重异常的顶点')
    }
  }
  return { vertices, texturePixels, joints: skin.joints.length }
}

export function inspectGlb(buffer: ArrayBuffer): AssetInfo {
  check(buffer.byteLength >= 32 && buffer.byteLength <= maxGlbBytes, '需要 64 MiB 以内的完整 GLB 文件')
  const h = new DataView(buffer)
  check(
    h.getUint32(0, true) === 0x46546c67 &&
      h.getUint32(4, true) === 2 &&
      h.getUint32(8, true) === buffer.byteLength,
    '不是完整的 GLB 2.0 文件',
  )
  const len = h.getUint32(12, true),
    offset = 20 + len
  check(
    h.getUint32(16, true) === 0x4e4f534a &&
      len % 4 === 0 &&
      len < 1024 * 1024 &&
      offset + 8 < buffer.byteLength,
    '损坏的 GLB 描述区',
  )
  check(
    h.getUint32(offset + 4, true) === 0x004e4942 &&
      offset + 8 + h.getUint32(offset, true) === buffer.byteLength,
    '应仅有一个内嵌二进制区',
  )
  const doc = JSON.parse(
    new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(buffer, 20, len)),
    (k, v) => {
      check(
        ![
          'uri',
          'url',
          'extensions',
          'extensionsUsed',
          'extensionsRequired',
          '__proto__',
          'constructor',
          'prototype',
        ].includes(k),
        '仅接受完全自含的基础 GLB，不允许外部地址、数据链接或扩展',
      )
      return v
    },
  ) as Doc
  check(doc?.asset?.version === '2.0' && doc.buffers?.length === 1, '模型版本或缓冲区数量不符')
  const size = doc.buffers[0].byteLength
  check(
    uint(size) && size > 0 && buffer.byteLength - offset - 8 === Math.ceil(size / 4) * 4,
    '模型数据长度不符',
  )
  const info = authorization(doc)
  const bind = hierarchy(doc, info)
  return { ...info, ...validateGeometry(doc, new DataView(buffer, offset + 8, size), bind) }
}
