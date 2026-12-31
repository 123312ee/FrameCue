// Offline, incremental import of official, unzipped FrameCue photo packs.
// The local SHA-256 allowlist fixes the manifest and, transitively, all five files.
// No network, no image libraries and no arbitrary paths from user-provided JSON.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { constants } from 'node:fs'
import {
  appendFile,
  chmod,
  copyFile,
  lstat,
  mkdir,
  open,
  readFile,
  readdir,
  realpath,
  unlink,
} from 'node:fs/promises'
import { dirname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import selection from './selection.json' with { type: 'json' }
import { credits } from './distribute.mjs'

export const catalog = JSON.parse(await readFile(new URL('./packs.json', import.meta.url), 'utf8'))
const digest = (b) => createHash('sha256').update(b).digest('hex')
const names = {
  original: /^original\.(?:jpe?g|png|webp|tiff?)$/i,
  cutout: /^cutout\.png$/,
  action: /^action_zh\.txt$/,
  skeleton: /^skeleton\.png$/,
  keypoints: /^keypoints\.json$/,
}
const parts = Object.keys(names)
const parse = (data) =>
  new TextDecoder('utf-8', { fatal: true })
    .decode(data)
    .split(/\r?\n/)
    .filter((x) => x.trim())
    .map((x) => JSON.parse(x))

// Both import paths authenticate the complete index before selecting any rows.
export function verifiedRows(raw, expected) {
  const hash = digest(raw)
  // One additional complete, signed-off set spans several public packs.
  // Never substitute it for a particular pack fetched over the network.
  if (!expected && hash === selection.index_sha256) {
    const rows = parse(raw)
    assert.deepEqual(
      rows.map((r) => r.asset_id),
      Object.keys(selection.rows),
    )
    return rows
  }
  const pack = expected ?? catalog.find((p) => p.index_sha256 === hash)
  assert(catalog.includes(pack), '未登记或已改动的素材包，请更新项目或在本机目录模式下查看')
  assert.equal(hash, pack.index_sha256, '分包索引摘要不符')
  const rows = parse(raw)
  assert.equal(rows.length, pack.count)
  let size = raw.length
  for (const [i, row] of rows.entries()) {
    assert(row.status === 'accepted' && row.sha256 === row.checksums.original)
    assert(row.asset_id === pack.ids[i] && /^FC[A-F0-9]{16}$/.test(row.asset_id), '分包编号不符')
    assert(row.series_id === pack.cards[i].series_id && /^[\w-]+$/.test(row.series_id), '系列编号不符')
    const prefix = row.series_id + '/' + row.asset_id + '/'
    assert.equal(Object.keys(row.files).length, parts.length)
    for (const key of parts) {
      const rel = row.files[key]
      assert(rel.startsWith(prefix) && names[key].test(rel.slice(prefix.length)), '素材路径不符')
      assert(Number.isSafeInteger(row.bytes[key]) && row.bytes[key] > 0)
      assert(/^[a-f0-9]{64}$/.test(row.checksums[key]))
      size += row.bytes[key]
    }
  }
  assert(size <= pack.expanded, '分包大小异常')
  return rows
}

async function regular(file) {
  try {
    const st = await lstat(file)
    assert(st.isFile() && st.nlink >= 1, '不是普通文件 ' + file)
    return st
  } catch (e) {
    if (e.code !== 'ENOENT') throw e
    return null
  }
}

async function paths(root) {
  const dest = await realpath(root)
  if (await regular(join(dest, 'index.jsonl'))) return [dest]
  const folders = []
  for (const f of await readdir(dest, { withFileTypes: true })) {
    if (
      f.isDirectory() &&
      !f.isSymbolicLink() &&
      /^FrameCue-portrait-(?:pack-\d{3,}|selection-v\d+)$/.test(f.name)
    )
      folders.push(join(dest, f.name))
  }
  assert(folders.length, '请选择已解压的包或这些文件夹的上一级目录')
  return folders.sort()
}

async function checked(base, row, key) {
  const p = join(base, row.files[key])
  const meta = await regular(p)
  if (!meta) return false
  assert(
    (await realpath(p)).startsWith(base + sep) &&
      meta.size === row.bytes[key] &&
      digest(await readFile(p)) === row.checksums[key],
    '文件与登记值不符，已停止写入 ' + p,
  )
  return true
}

async function localFiles(inputs) {
  const manifests = []
  // Check every package, including duplicate downloads, before writing any photo.
  for (const path of inputs) {
    const f = join(path, 'index.jsonl')
    const st = await regular(f)
    assert(st && st.size <= 64 * 1024 * 1024, '缺少有效的 index.jsonl')
    for (const row of verifiedRows(await readFile(f))) {
      for (const key of parts) assert(await checked(path, row, key), '素材包缺少文件 ' + row.files[key])
      manifests.push({ path, row })
    }
  }
  return manifests
}

function normalizedHash(value) {
  assert(typeof value === 'string' && /^[a-f0-9]{64}$/i.test(value), '本地文件摘要无效')
  return value.toLowerCase()
}

// Older personal libraries can have either original digest, both, or neither.
// Normalize for comparison only. Never rewrite a local record.
function originalHash(row) {
  const hash = row.sha256 == null ? undefined : normalizedHash(row.sha256)
  const original = row.checksums?.original == null ? undefined : normalizedHash(row.checksums.original)
  assert(!hash || !original || hash === original, '本地原片摘要冲突，请先检查')
  return hash ?? original
}

function localIndex(raw) {
  const byID = new Map(),
    byHash = new Map()
  function record(row) {
    const hash = originalHash(row)
    assert(!byID.has(row.asset_id) && !byHash.has(hash), '本地索引包含重复项，请先检查')
    byID.set(row.asset_id, row)
    if (hash) byHash.set(hash, row)
  }
  parse(raw).forEach(record)
  return { byID, byHash, record }
}

async function plan(manifests, target) {
  const idx = join(target, 'index.jsonl')
  const meta = await regular(idx)
  const old = meta ? await readFile(idx) : Buffer.alloc(0)
  const { byID, byHash, record } = localIndex(old)
  const changes = [],
    assets = [],
    verified = new Map()
  let repaired = 0,
    unchanged = 0
  for (const { row, path } of manifests) {
    const prior = byID.get(row.asset_id) || byHash.get(row.sha256)
    if (prior) {
      assert(
        prior.asset_id === row.asset_id &&
          originalHash(prior) === row.sha256 &&
          prior.status === 'accepted',
        '照片或编号与本地记录冲突',
      )
      assert.deepEqual(prior.files, row.files, '保留本地路径，不改写不同的记录')
      for (const key of parts) {
        if (key === 'original') continue
        assert.equal(
          normalizedHash(prior.checksums?.[key]),
          row.checksums[key],
          '保留本地标注，不替换有差异的文件',
        )
      }
      if (verified.has(row.asset_id)) continue
    } else {
      record(row)
      assets.push(row)
    }
    verified.set(row.asset_id, row)
    let missing = false
    for (const key of parts) {
      if (await checked(target, row, key)) continue
      if (!prior) assert(!(await regular(join(target, row.files[key]))), '目标路径已占用')
      changes.push({ path, row, key })
      missing = true
    }
    if (prior) missing ? repaired++ : unchanged++
  }
  return {
    changes,
    assets,
    creditRows: [...verified.values()],
    repaired,
    unchanged,
    idx,
    separator: old.length && old.at(-1) !== 10 ? '\n' : '',
  }
}

// Only skip a download after checking installed bytes against the pinned index.
// A local override is preserved. Its paths are never used for network requests.
export async function installed(pack, dest = 'assets/portraits', matches) {
  assert(catalog.includes(pack), '未登记的素材包')
  if (!(await regular(join(dest, 'index.jsonl')))) return false
  const root = await realpath(dest)
  const { byID } = localIndex(await readFile(join(root, 'index.jsonl')))
  const subset = pack.ids.map((id) => byID.get(id))
  // The full pack keeps its original pin. For an installed selection we
  // also know the exact signed-off line for each ID, including paths, text,
  // all five file digests, source and attribution. Recheck the bytes below.
  const line = (r) => JSON.stringify(r) + '\n'
  const selected =
    matches?.length &&
    matches.every((i) => {
      const id = pack.ids[i]
      return subset[i] && digest(line(subset[i])) === selection.rows[id]
    })
  if (!selected && (!subset.every(Boolean) || digest(subset.map(line).join('')) !== pack.index_sha256))
    return false
  const attr = join(root, 'ATTRIBUTION.md')
  if (!(await regular(attr))) return false
  const text = await readFile(attr, 'utf8')
  for (const [i, r] of subset.entries()) {
    if (matches && !matches.includes(i)) continue
    if (!text.includes('**' + r.asset_id + '**')) return false
    for (const key of parts) if (!(await checked(root, r, key))) return false
  }
  return true
}

export async function install(inputs, dest = 'assets/portraits') {
  assert(inputs?.length, '用法 node tools/portraits/install.mjs <已解压目录> [更多目录]')
  const roots = (await Promise.all(inputs.map(paths))).flat()
  return merge(await localFiles(roots), dest)
}

export async function installMatches({ pack, matches }, raw, path, dest, stage) {
  const rows = verifiedRows(raw, pack)
  const selected = rows.filter((_, i) => matches.includes(i))
  assert(selected.length && selected.length === matches.length, '无效的照片选择')
  assert.equal(typeof stage, 'function')
  const dir = await realpath(path)
  return merge(
    selected.map((row) => ({ path: dir, row })),
    dest,
    stage,
  )
}

async function merge(manifests, dest, stage) {
  await mkdir(dest, { recursive: true })
  const target = await realpath(dest)
  // Keep the network outside the write lock. Recheck the library after staging
  // in case another import or a local edit happened while requests were in flight.
  const staged = new Set()
  if (stage) {
    const { changes } = await plan(manifests, target)
    for (const { path, row, key } of changes) {
      await stage(row.files[key], row.bytes[key])
      assert(await checked(path, row, key), '素材包缺少文件 ' + row.files[key])
      staged.add(row.files[key])
    }
  }
  const lock = join(target, '.writing')
  const fd = await open(lock, 'wx')
  try {
    const { changes, assets, creditRows, repaired, unchanged, idx, separator } = await plan(
      manifests,
      target,
    )
    if (stage)
      assert(
        changes.every(({ row, key }) => staged.has(row.files[key])),
        '本地文件已变化，请重试',
      )
    const notices = join(target, 'ATTRIBUTION.md')
    const current = (await regular(notices)) ? await readFile(notices, 'utf8') : ''
    const missing = creditRows.filter((r) => !current.includes('**' + r.asset_id + '**'))
    const attribution = missing.length ? credits(missing) : ''
    for (const { path, row, key } of changes) {
      const p = join(target, row.files[key])
      for (const dir of [dirname(dirname(p)), dirname(p)]) {
        try {
          await mkdir(dir)
        } catch (e) {
          if (e.code !== 'EEXIST') throw e
        }
        assert((await lstat(dir)).isDirectory() && (await realpath(dir)) === dir, '不允许链接目录')
      }
      await copyFile(join(path, row.files[key]), p, constants.COPYFILE_EXCL)
      if (key === 'original') await chmod(p, 0o444)
      assert(await checked(target, row, key))
    }
    if (attribution)
      await appendFile(
        notices,
        current ? '\n' + attribution.slice(attribution.indexOf('**')) : attribution,
      )
    if (assets.length)
      await appendFile(idx, separator + assets.map((r) => JSON.stringify(r) + '\n').join(''))
    return { added: assets.length, repaired, unchanged, files: changes.length }
  } finally {
    await fd.close()
    await unlink(lock)
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(await install(process.argv.slice(2)))
}
