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
import { credits } from './distribute.mjs'

export const catalog = JSON.parse(await readFile(new URL('./packs.json', import.meta.url), 'utf8'))
const digest = (b) => createHash('sha256').update(b).digest('hex')
const parts = ['original', 'cutout', 'action', 'skeleton', 'keypoints']
const parse = (data) =>
  data
    .toString('utf8')
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((x) => x.trim())
    .map((x) => JSON.parse(x))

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
    if (f.isDirectory() && !f.isSymbolicLink() && /^FrameCue-portrait-pack-\d{3,}$/.test(f.name))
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

async function plan(inputs, target) {
  const manifests = []
  // Check every package, including duplicate downloads, before writing any photo.
  for (const path of inputs) {
    const f = join(path, 'index.jsonl')
    const st = await regular(f)
    assert(st && st.size <= 64 * 1024 * 1024, '缺少有效的 index.jsonl')
    const raw = await readFile(f)
    const sum = digest(raw)
    const pack = catalog.find((p) => p.index_sha256 === sum)
    assert(pack, '未登记或已改动的素材包，请更新项目或在本机目录模式下查看')
    const rows = parse(raw)
    assert(rows.length === pack.count)
    for (const row of rows) {
      assert(row.status === 'accepted' && row.sha256 === row.checksums.original)
      for (const key of parts) assert(await checked(path, row, key), '素材包缺少文件 ' + row.files[key])
      manifests.push({ path, row })
    }
  }
  const idx = join(target, 'index.jsonl')
  const meta = await regular(idx)
  const old = meta ? await readFile(idx) : Buffer.alloc(0)
  const byID = new Map(),
    byHash = new Map()
  function record(row) {
    assert(!byID.has(row.asset_id) && !byHash.has(row.sha256), '本地索引包含重复项，请先检查')
    byID.set(row.asset_id, row)
    byHash.set(row.sha256, row)
  }
  const previous = parse(old)
  previous.forEach(record)
  const changes = [],
    assets = [],
    seen = new Set()
  let repaired = 0,
    unchanged = 0
  for (const { row, path } of manifests) {
    if (seen.has(row.sha256)) continue
    seen.add(row.sha256)
    const prior = byID.get(row.asset_id) || byHash.get(row.sha256)
    if (prior) {
      assert(
        prior.asset_id === row.asset_id && prior.sha256 === row.sha256 && prior.status === 'accepted',
        '照片或编号与本地记录冲突',
      )
      assert.deepEqual(prior.files, row.files, '保留本地路径，不改写不同的记录')
      assert.deepEqual(prior.checksums, row.checksums, '保留本地标注，不替换有差异的文件')
    } else {
      record(row)
      assets.push(row)
    }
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
    previous,
    repaired,
    unchanged,
    idx,
    separator: old.length && old.at(-1) !== 10 ? '\n' : '',
  }
}

// Only skip a download after checking installed bytes against the pinned index.
// A local override is preserved. Its paths are never used for network requests.
export async function installed(pack, dest = 'assets/portraits') {
  if (!(await regular(join(dest, 'index.jsonl')))) return false
  const root = await realpath(dest)
  const rows = parse(await readFile(join(root, 'index.jsonl')))
  const map = new Map(rows.map((r) => [r.asset_id, r]))
  const subset = pack.ids.map((id) => map.get(id))
  if (!subset.every(Boolean)) return false
  if (digest(subset.map((r) => JSON.stringify(r) + '\n').join('')) !== pack.index_sha256) return false
  const attr = join(root, 'ATTRIBUTION.md')
  if (!(await regular(attr))) return false
  const text = await readFile(attr, 'utf8')
  for (const r of subset) {
    if (!text.includes('**' + r.asset_id + '**')) return false
    for (const key of parts) if (!(await checked(root, r, key))) return false
  }
  return true
}

export async function install(inputs, dest = 'assets/portraits') {
  assert(inputs?.length, '用法 node tools/portraits/install.mjs <已解压目录> [更多目录]')
  const roots = (await Promise.all(inputs.map(paths))).flat()
  await mkdir(dest, { recursive: true })
  const target = await realpath(dest)
  const lock = join(target, '.writing')
  const fd = await open(lock, 'wx')
  try {
    const { changes, assets, previous, repaired, unchanged, idx, separator } = await plan(roots, target)
    const notices = join(target, 'ATTRIBUTION.md')
    const current = (await regular(notices)) ? await readFile(notices, 'utf8') : ''
    const creditRows = [...previous.filter((r) => r.status === 'accepted'), ...assets]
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
