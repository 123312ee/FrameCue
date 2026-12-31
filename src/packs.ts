import { sameData } from './same-data.ts'
import { readAccents, sameAccents, type Accents } from './accents.ts'
import { unzipSync, strFromU8 } from 'fflate'
import { actionParts, fields, poses, type Part, type Parts } from './catalog.ts'
import { restricted } from './recipe-scope.ts'
import {
  readCustom,
  readSaved,
  type Saved,
  shuffle,
  fixSome,
  problems,
  diff,
  extensionKeys,
  clean,
  change,
  applyPose,
  type Recipe,
  type Extend,
  type Custom,
  type Lock,
} from './engine.ts'
import { asset, type Tile } from './assets.ts'
import { frameAllowed } from './shisei.ts'
import { details } from './wardrobe.ts'
import { pixels, serializeTask, type ImageTask } from './token-plan.ts'
import { compatible } from './support.ts'
export type Visual = Tile & { aspect: number }
export type Entry = {
  kind: Extend
  data: Custom
  group: string
  base: number
  visual: Visual
  portrait?: import('./portrait.ts').Portrait
  posture?: Partial<Parts>
  builtin?: boolean
  source?: 'import' | 'base' | 'studio'
  indoor?: boolean
  context?: string[]
  credit?: { author: string; source: string }
}
export type Comparison = { photo: Visual; extension: string; task: ImageTask }
export type Example = Saved & {
  photo: Visual
  publicInput?: 413 | 425 | 430
  comparison?: Comparison
  shotJoints?: (number[] | null)[]
  /** A curated camera for a public reference. Never imported from a pack. */
  lens?: { yaw: number; pitch: number }
}
export type Look = {
  outfit: Entry
  pose: Entry
  scene: { data: Custom; base: number; builtin?: boolean }
  styling?: Partial<Parts>
  angle?: number
  accents?: Accents
  manualOnly?: boolean
}
export type Pack = {
  looks: Look[]
  recipeBook?: Saved[]
  title: string
  addon?: Pack
  entries: Entry[]
  examples: Example[]
  defaultLocks: Lock[]
  close: () => void
}
const fail = (): never => {
  throw Error('素材包格式不正确，请使用含 manifest.json 的 FrameCue ZIP')
}
const integer = (x: unknown, max: number): x is number =>
  typeof x === 'number' && Number.isInteger(x) && x >= 0 && x < max
const imagePath = /^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(png|webp|jpg|jpeg)$/
const size = 1024 * 1024
// A manifest always populates the day catalogue, including its thumbnails
// and deep links. Check the same boundaries as Studio.open before exposing
// any rows. Importing Studio or mixes here would make the registry cyclic.
function checkBookRecord({ private: flagged, recipe }: Saved) {
  if (flagged || restricted(recipe))
    throw Error('日常素材包不能包含私房方案。请在成人专区导入方案 JSON。')
}
/** Packages contain data, never markup. Images only live in the current tab. */
export function readPack(data: Uint8Array): Pack {
  const { manifest, files } = extractPack(data)
  return readManifest(manifest, files)
}
export function extractPack(data: Uint8Array) {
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
  return { manifest: JSON.parse(strFromU8(files['manifest.json'])), files }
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
    if (!files)
      return {
        get url() {
          return asset('collection/' + file)
        },
        cols,
        rows,
        index,
        aspect,
      }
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
        for (const k of [
          'head',
          'torso',
          'left',
          'right',
          'legs',
          'prop',
          'frame',
          'angle',
          'mood',
        ] as Part[]) {
          const v = o.posture[k]
          if (v === undefined) continue
          if (!integer(v, fields[k].length)) fail()
          posture[k] = v
        }
        record.posture = posture
        if (posture.frame !== undefined && item.shot === undefined) item.shot = posture.frame
        if (posture.angle !== undefined && item.angle === undefined) item.angle = posture.angle
        if (item.angle !== undefined) posture.angle = item.angle
        if (item.shot !== undefined) posture.frame = item.shot
        // Compare with the authored mood, including when the user's mood is locked.
        if (posture.mood !== undefined && (item.gazeZh || item.gazeEn)) item.poseMood = posture.mood
      }
      if (Array.isArray(o.contexts))
        record.context = o.contexts
          .slice(0, 8)
          .map((x: unknown) => clean(x, 24))
          .filter(Boolean)
      entries.push(record)
    }
    if (json.examples != null) {
      if (!Array.isArray(json.examples) || json.examples.length > 50) fail()
      for (const ex of json.examples) {
        const title = clean(ex.title, 36) || '素材示例'
        const [saved] = readSaved({
          format: 'framecue/1',
          items: [{ title, recipe: ex.recipe, shot: ex.shot, private: ex.private }],
        })
        checkBookRecord(saved)
        const sample: Example = { ...saved, photo: visual(ex) }
        // Archive the COCO-18 control used for a past trial. It is never
        // applied to the live preview, other recipes or new random seeds.
        if (ex.shotJoints !== undefined) {
          const points = ex.shotJoints
          if (
            !sample.shot?.pose ||
            !Array.isArray(points) ||
            points.length !== 18 ||
            !points.every(
              (pair) =>
                pair === null ||
                (Array.isArray(pair) && pair.length === 2 && pair.every((n) => integer(n, 10001))),
            )
          )
            return fail()
          sample.shotJoints = structuredClone(points)
        }
        // Bind a reference to one exact instruction. A different draft, model
        // or size must never inherit this picture as its generated result.
        if (ex.comparison !== undefined) {
          const pair = ex.comparison
          if (
            !pair ||
            typeof pair !== 'object' ||
            Object.keys(pair).sort().join(',') !== 'file,model,prompt,size'
          )
            return fail()
          const { model, size, prompt } = pair
          if (
            typeof prompt !== 'string' ||
            !prompt ||
            prompt !== saved.recipe.edit?.positive.trim() ||
            ![pixels(saved.recipe.ratio, false), pixels(saved.recipe.ratio, true)].includes(size)
          )
            return fail()
          const task = { model, size, prompt }
          serializeTask(task)
          const [w, h] = size.split('*').map(Number)
          sample.comparison = {
            task,
            photo: visual({ file: pair.file, aspect: w / h }),
            extension: pair.file.slice(pair.file.lastIndexOf('.')),
          }
        }
        examples.push(sample)
      }
    }
    const defaultLocks: Lock[] = []
    if (json.defaultLocks !== undefined) {
      if (!Array.isArray(json.defaultLocks) || json.defaultLocks.length > Object.keys(fields).length + 1)
        fail()
      for (const lock of json.defaultLocks) {
        if (typeof lock !== 'string' || (lock !== 'ratio' && !Object.hasOwn(fields, lock))) fail()
        if (!defaultLocks.includes(lock)) defaultLocks.push(lock)
      }
    }
    const looks: Look[] = []
    if (json.looks !== undefined) {
      if (!Array.isArray(json.looks) || json.looks.length > 3000) fail()
      const index = new Map(entries.map((x) => [x.data.code, x]))
      for (const item of json.looks) {
        if (typeof item !== 'object' || !item) fail()
        const outfit = index.get(item.outfit),
          pose = index.get(item.pose)
        if (!outfit || !pose || outfit.kind !== 'outfit' || pose.kind !== 'pose') return fail()
        let scene: Look['scene']
        if (typeof item.scene === 'string') {
          const card = index.get(item.scene)
          if (!card || card.kind !== 'scene') return fail()
          scene = card
        } else {
          if (!item.scene || !integer(item.scene.base, fields.scene.length)) return fail()
          scene = { base: item.scene.base, data: readCustom(item.scene) }
        }
        const styling: Partial<Parts> = {}
        for (const k of details) {
          if (item[k] == null) continue
          if (!integer(item[k], fields[k].length)) fail()
          styling[k] = item[k]
        }
        if (item.angle !== undefined && !integer(item.angle, 3)) fail()
        const set = readAccents(item.accents)
        looks.push({
          ...(set ? { accents: set } : {}),
          ...(item.angle === undefined ? {} : { angle: item.angle }),
          outfit,
          pose,
          scene,
          styling,
          manualOnly: item.manualOnly === true || [outfit, pose, scene].some((x) => x.data.manualOnly),
        })
      }
    }
    const recipeBook = json.recipeBook == null ? undefined : readSaved(json.recipeBook)
    recipeBook?.forEach(checkBookRecord)
    return {
      title: clean(json.title, 60) || '我的图卡',
      entries,
      examples,
      defaultLocks,
      looks,
      recipeBook,
      close,
    }
  } catch (e) {
    close()
    throw e
  }
}
export function selectEntry(r: Recipe, item: Entry, locks = new Set<Lock>()) {
  let n: Recipe
  if (item.kind === 'pose' ? actionParts.some((k) => locks.has(k)) : locks.has(item.kind))
    return structuredClone(r)
  if (item.kind === 'pose') {
    n = applyPose(r, item.base, locks)
    if (item.posture) n = change(n, item.posture, locks)
    if (n.parts.shoes && !locks.has('frame') && !item.data.fixedShot) n.parts.frame = 1
  } else {
    n = change(r, { [item.kind]: item.base }, locks)
    if (item.kind === 'scene' && !locks.has('light') && !n.styling?.light)
      n.parts.light = item.data.ambient ?? item.base
  }
  if (item.portrait) {
    const lip = n.styling?.makeup ? n.portrait?.lip : undefined
    n.portrait = { ...n.portrait, ...item.portrait }
    if (lip != null) n.portrait.lip = lip
  }
  if (!item.builtin) n.custom[item.kind] = { ...item.data }
  delete n.edit
  return n
}
function sameSelection(r: Recipe, b: Recipe) {
  return (
    sameAccents(r, b) &&
    sameData(r.styling, b.styling) &&
    sameData(r.environment, b.environment) &&
    sameData(r.closet, b.closet) &&
    sameData(r.rig, b.rig) &&
    sameData(r.portrait, b.portrait) &&
    r.ratio === b.ratio &&
    r.custom.pose?.headEdited === b.custom.pose?.headEdited &&
    r.propName === b.propName &&
    (Object.keys(b.parts) as Part[]).every((k) => b.parts[k] === r.parts[k]) &&
    extensionKeys.every((k) => b.custom[k]?.zh === r.custom[k]?.zh) &&
    r.subject === b.subject
  )
}

export function comparisonFor(r: Recipe, task: ImageTask, pack?: Pack) {
  return pack?.examples.find(
    ({ comparison: pair, recipe }) =>
      pair &&
      task.model === pair.task.model &&
      task.size === pair.task.size &&
      task.prompt === pair.task.prompt &&
      sameSelection(r, recipe),
  )?.comparison
}
export function identifyExample(r: Recipe, pack?: Pack) {
  if (!pack) return
  // Several examples can share a composition but differ in text or model.
  // Prefer the selected object, then its exact wording before a visual match.
  const exact = pack.examples.find((ex) => ex.recipe === r)
  if (exact) return exact
  let first: Example | undefined
  for (const ex of pack.examples) {
    const b = ex.recipe
    if (!sameSelection(r, b)) continue
    if (
      r.note === b.note &&
      r.edit?.lang === b.edit?.lang &&
      r.edit?.positive === b.edit?.positive &&
      r.edit?.negative === b.edit?.negative
    )
      return ex
    first ??= ex
  }
  return first
}

/** Prefer imported cards when available. An imported pose is atomic: never
 * retain its copy after only part of the geometry has been substituted. */
export function shuffleWithCards(r: Recipe, pack: Pack, locks: Set<Lock>, rng = Math.random): Recipe {
  // Retain the best valid attempt when locks rule out a coordinated look.
  let best = r,
    score = problems(r).length
  for (let tries = 0; tries < 16; tries++) {
    const candidate = tryShuffle(r, pack, locks, rng)
    if (!compatible(candidate)) continue
    const count = problems(candidate).length
    if (!count && diff(r, candidate).length) return candidate
    if (count < score) {
      best = candidate
      score = count
    }
  }
  return structuredClone(best)
}
function tryShuffle(r: Recipe, pack: Pack, locks: Set<Lock>, rng: () => number) {
  let n = shuffle(r, locks, rng)
  const canMove = !actionParts.some((k) => locks.has(k))
  const relevant = pack.looks.filter(
    (a) =>
      !a.manualOnly &&
      (!locks.has('outfit') ||
        (a.outfit.builtin
          ? !r.custom.outfit && a.outfit.base === r.parts.outfit
          : a.outfit.data.code === r.custom.outfit?.code)) &&
      (!locks.has('scene') ||
        (a.scene.builtin
          ? !r.custom.scene && a.scene.base === r.parts.scene
          : a.scene.data.code === r.custom.scene?.code)) &&
      (!locks.has('frame') || frameAllowed(a.pose.data, r.parts.frame)) &&
      (!locks.has('angle') || !a.pose.data.fixedAngle || r.parts.angle === a.pose.data.angle) &&
      (canMove || !r.custom.pose || a.pose.data.code === r.custom.pose.code),
  )
  const different = relevant.filter(
    (a) =>
      a.outfit.data.code !== r.custom.outfit?.code ||
      a.pose.data.code !== r.custom.pose?.code ||
      a.scene.data.code !== r.custom.scene?.code,
  )
  const pool = different.length ? different : relevant
  if (pool.length) n = selectLook(n, pool[Math.floor(rng() * pool.length)], locks)
  for (const kind of ['face', 'hair', 'outfit', 'scene', 'pose'] as const) {
    if (pool.length && kind !== 'face' && kind !== 'hair') continue
    if (kind === 'pose' ? actionParts.some((k) => locks.has(k)) || locks.has('frame') : locks.has(kind))
      continue
    const items = pack.entries.filter(
      (a) => a.kind === kind && !a.data.manualOnly && a.data.code !== r.custom[kind]?.code,
    )
    if (items.length === 0) continue
    const picked = items[Math.floor(rng() * items.length)]
    n = selectEntry(n, picked, locks)
  }
  return fixSome(n, locks)
}

export function selectLook(r: Recipe, look: Look, locks = new Set<Lock>()) {
  let result = change(r, { fabric: 0, cover: 0, panel: 0, hosiery: 0, shoes: 0, ...look.styling }, locks)
  if (!locks.has('outfit')) result = selectEntry(result, look.outfit, locks)
  if (!locks.has('scene')) {
    if (look.scene.builtin) delete result.custom.scene
    else result.custom.scene = { ...look.scene.data }
    result.parts.scene = look.scene.base
    if (!locks.has('light')) result.parts.light = look.scene.data.ambient ?? look.scene.base
  } else if (!locks.has('light')) result.parts.light = r.custom.scene?.ambient ?? r.parts.scene
  if (!actionParts.some((k) => locks.has(k))) {
    result = selectEntry(result, look.pose, locks)
    if (look.angle !== undefined && !locks.has('angle') && !look.pose.data.fixedAngle)
      result.parts.angle = look.angle
  }
  // A user's explicit props and lighting take precedence over look defaults.
  // Don't bring a supporting prop across a locked action or setting.
  if (
    look.accents &&
    !r.accents &&
    !locks.has('scene') &&
    !locks.has('outfit') &&
    !actionParts.some((k) => locks.has(k))
  ) {
    const set = { ...look.accents }
    if (locks.has('light')) delete set.light
    if (Object.keys(set).length) result.accents = set
  }
  if (r.edit && diff(r, result).length) delete result.edit
  return result
}
