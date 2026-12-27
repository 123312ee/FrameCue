import { unzipSync, strFromU8 } from 'fflate'
import { actionParts, fields, poses, type Part, type Parts } from './catalog.ts'
import {
  readCustom,
  readRecipe,
  shuffle,
  fixSome,
  extensionKeys,
  clean,
  change,
  applyPose,
  type Recipe,
  type Extend,
  type Custom,
  type Lock,
} from './engine.ts'
import type { Tile } from './assets.ts'
export type Visual = Tile & { aspect: number }
export type Entry = {
  kind: Extend
  data: Custom
  group: string
  base: number
  visual: Visual
  posture?: Partial<Parts>
}
export type Example = { title: string; photo: Visual; recipe: Recipe }
export type Pack = { title: string; entries: Entry[]; examples: Example[]; close: () => void }
const fail = (): never => {
  throw Error('素材包格式不正确，请使用含 manifest.json 的 FrameCue ZIP')
}
const integer = (x: unknown, max: number): x is number =>
  typeof x === 'number' && Number.isInteger(x) && x >= 0 && x < max
const imagePath = /^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(png|webp|jpg|jpeg)$/
const size = 1024 * 1024
/** Packages contain data, never markup. Images only live in the current tab. */
export function readPack(data: Uint8Array): Pack {
  if (data.byteLength > 95 * size) throw Error('请使用小于 95 MB 的素材包')
  let total = 0,
    count = 0
  const files = unzipSync(data, {
    filter(info) {
      const { name, originalSize, compression } = info
      if (name.endsWith('/')) return false
      const manifest = name === 'manifest.json'
      if (!manifest && !imagePath.test(name)) return false
      total += originalSize
      if (
        ++count > 160 ||
        total > 128 * size ||
        originalSize > (manifest ? 2 : 12) * size ||
        ![0, 8].includes(compression)
      )
        throw Error('素材包内容过大或不受支持')
      return true
    },
  })
  if (!files['manifest.json']) fail()
  return readManifest(JSON.parse(strFromU8(files['manifest.json'])), files)
}
/** Trusted self-hosted catalog is served as data only. Never fetch URLs in a manifest. */
export function readManifest(json: Record<string, any>, files?: Record<string, Uint8Array>): Pack {
  if (
    !json ||
    json.format !== 'framecue-pack/1' ||
    !Array.isArray(json.entries) ||
    json.entries.length > 1000 ||
    !json.entries.length
  )
    fail()
  const cache = new Map<string, string>()
  const close = () => cache.forEach((u) => URL.revokeObjectURL(u))
  const visual = (o: Record<string, unknown>): Visual => {
    const { file, cols = 1, rows = 1, index = 0, aspect = 1 } = o
    if (
      typeof file !== 'string' ||
      !imagePath.test(file) ||
      (files && !Object.hasOwn(files, file)) ||
      !integer(cols, 13) ||
      !cols ||
      !integer(rows, 13) ||
      !rows ||
      !integer(index, cols * rows) ||
      typeof aspect !== 'number' ||
      aspect < 0.2 ||
      aspect > 4
    )
      return fail()
    if (!files) return { url: './collection/' + file, cols, rows, index, aspect }
    if (!cache.has(file)) {
      const a = files[file]
      const mime =
        a[0] === 137 && a[1] === 80 && a[2] === 78 && a[3] === 71
          ? 'image/png'
          : a[0] === 255 && a[1] === 216
            ? 'image/jpeg'
            : strFromU8(a.slice(0, 4)) === 'RIFF' && strFromU8(a.slice(8, 12)) === 'WEBP'
              ? 'image/webp'
              : ''
      if (!mime) return fail()
      const url = URL.createObjectURL(new Blob([new Uint8Array(a)], { type: mime }))
      cache.set(file, url)
    }
    return { url: cache.get(file)!, cols, rows, index, aspect }
  }
  try {
    const codes = new Set<string>(),
      entries: Entry[] = [],
      examples: Example[] = []
    for (const o of json.entries) {
      if (!o || !extensionKeys.includes(o.kind)) fail()
      const kind: Extend = o.kind
      const item = readCustom(o)
      if (codes.has(item.code) || !integer(o.base, kind === 'pose' ? poses.length : fields[kind].length))
        fail()
      codes.add(item.code)
      const record: Entry = {
        kind,
        data: item,
        group: clean(o.group, 40) || '其他',
        visual: visual(o),
        base: o.base,
      }
      if (o.posture && kind === 'pose') {
        const posture: Partial<Parts> = {}
        for (const k of ['head', 'torso', 'left', 'right', 'legs', 'prop', 'frame'] as Part[]) {
          const v = o.posture[k]
          if (v === undefined) continue
          if (!integer(v, fields[k].length)) fail()
          posture[k] = v
        }
        record.posture = posture
      }
      entries.push(record)
    }
    if (json.examples != null) {
      if (!Array.isArray(json.examples) || json.examples.length > 50) fail()
      for (const ex of json.examples)
        examples.push({
          title: clean(ex.title, 36) || '素材示例',
          photo: visual(ex),
          recipe: readRecipe(ex.recipe),
        })
    }
    return { title: clean(json.title, 60) || '我的图卡', entries, examples, close }
  } catch (e) {
    close()
    throw e
  }
}
export function selectEntry(r: Recipe, item: Entry, locks = new Set<Lock>()) {
  let n: Recipe
  if (item.kind === 'pose') {
    n = applyPose(r, item.base, locks)
    if (item.posture) n = change(n, item.posture, locks)
  } else {
    n = change(r, { [item.kind]: item.base }, locks)
    if (item.kind === 'scene' && !locks.has('light')) n.parts.light = item.base
  }
  n.custom[item.kind] = { ...item.data }
  return n
}
export function identifyExample(r: Recipe, pack?: Pack) {
  if (!pack) return
  return pack.examples.find((x) => {
    const b = x.recipe
    return (
      (Object.keys(b.parts) as Part[]).every((k) => b.parts[k] === r.parts[k]) &&
      extensionKeys.every((k) => b.custom[k]?.zh === r.custom[k]?.zh) &&
      r.subject === b.subject
    )
  })
}

/** Prefer imported cards when available. An imported pose is atomic: never
 * retain its copy after only part of the geometry has been substituted. */
export function shuffleWithCards(r: Recipe, pack: Pack, locks: Set<Lock>, rng = Math.random): Recipe {
  let n = shuffle(r, locks, rng)
  if (!locks.has('style')) n.parts.style = r.parts.style
  if (!locks.has('build')) n.parts.build = r.parts.build
  for (const kind of ['face', 'hair', 'outfit', 'scene', 'pose'] as const) {
    if (kind === 'pose' ? actionParts.some((k) => locks.has(k)) || locks.has('frame') : locks.has(kind))
      continue
    const items = pack.entries.filter((a) => a.kind === kind && a.data.code !== r.custom[kind]?.code)
    if (items.length === 0) continue
    const picked = items[Math.floor(rng() * items.length)]
    n = selectEntry(n, picked, locks)
  }
  return fixSome(n, locks)
}
