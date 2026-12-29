// Explicit opt-in CLI. The app never downloads a pack on its own.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import * as http from 'node:http'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { unzipSync } from 'fflate'
import { catalog, install, installed } from './install.mjs'
import { archiveUrl, findPacks } from '../../src/portrait-search.mjs'

export { archiveUrl }

export function packList(query = '') {
  const hits = findPacks(catalog, query)
  const lines = hits.map(({ pack, code, matches }) => {
    const example = query ? '\n    ' + pack.ids[matches[0]] + ' · ' + pack.cards[matches[0]].action : ''
    return (
      [
        code,
        pack.title,
        matches.length + '/' + pack.count + ' 套',
        Math.ceil(pack.bytes / 1024 ** 2) + ' MiB',
      ].join(' · ') + example
    )
  })
  const total = hits.reduce((n, p) => n + p.matches.length, 0)
  const size = hits.reduce((n, p) => n + p.pack.expanded, 0)
  return [
    ...lines,
    total
      ? '匹配 ' +
        total +
        ' 套，涉及 ' +
        hits.length +
        ' 个分包，整包解压合计约 ' +
        Math.ceil(size / 1024 ** 2) +
        ' MiB。'
      : '没有匹配的分包，试试减少关键词。',
    '仅查询本地目录，未下载文件。',
  ].join('\n')
}

export function select(names) {
  assert(names.length, '用法 npm run portraits:download -- all 或 npm run portraits:download -- 001 002')
  if (names.length === 1 && names[0] === 'all') return catalog
  return [
    ...new Set(
      names.map((name) => {
        const pack = catalog.find((p) => p.tag === name || p.tag === 'portrait-pack-' + name)
        assert(pack, '找不到已登记的分包 ' + name)
        return pack
      }),
    ),
  ]
}

async function receive(response, pack) {
  assert(response.ok && response.body, 'GitHub 下载失败 HTTP ' + response.status)
  // GitHub can re-compress tag archives. Only the extracted content has stable hashes.
  const limit = Math.min(1024 ** 3, Math.ceil(pack.bytes * 1.2 + 1024 ** 2))
  const length = Number(response.headers.get('content-length'))
  assert(length <= limit && length >= 0, '下载大小异常')
  const zip = new Uint8Array(length || limit)
  let used = 0
  for await (const part of response.body) {
    assert(used + part.length <= zip.length, '压缩包超出大小限制')
    zip.set(part, used)
    used += part.length
  }
  assert(used && (!length || length === used), '下载不完整')
  return zip.subarray(0, used)
}

// Decode only the exact paths in the locally pinned JSONL, never extract filenames
// supplied by a remote server. Discard archive attributes (e.g. links) entirely.
export async function unpack(data, pack, dest) {
  const prefix = 'FrameCue-' + pack.tag + '/'
  const take = (allowed) => {
    const files = unzipSync(data, {
      filter({ name, compression, size, originalSize }) {
        if (!allowed.has(name)) return false
        const max = allowed.get(name)
        assert(
          (compression === 0 || compression === 8) &&
            Number.isSafeInteger(originalSize) &&
            originalSize > 0 &&
            originalSize <= max &&
            (compression || size === originalSize),
          '解压大小异常 ' + name,
        )
        allowed.delete(name)
        return true
      },
    })
    assert(!allowed.size, '分包缺少文件 ' + [...allowed.keys()][0])
    return files
  }
  const manifest = prefix + 'index.jsonl'
  const raw = take(new Map([[manifest, 64 * 1024 * 1024]]))[manifest]
  assert.equal(createHash('sha256').update(raw).digest('hex'), pack.index_sha256, '分包索引摘要不符')
  const rows = new TextDecoder('utf-8', { fatal: true })
    .decode(raw)
    .trim()
    .split(/\r?\n/)
    .map((s) => JSON.parse(s))
  assert.deepEqual(
    rows.map((r) => r.asset_id),
    pack.ids,
    '分包编号不符',
  )
  const expected = new Map()
  let bytes = raw.length
  for (const row of rows) {
    for (const [k, rel] of Object.entries(row.files)) {
      assert(
        /^[A-Za-z0-9_-][A-Za-z0-9._-]{0,109}\/FC[A-F0-9]{16}\/(original\.(jpe?g|png|webp|tiff?)|cutout\.png|action_zh\.txt|skeleton\.png|keypoints\.json)$/i.test(
          rel,
        ),
      )
      expected.set(prefix + rel, row.bytes[k])
      bytes += row.bytes[k]
    }
  }
  assert(expected.size === pack.count * 5 && bytes <= pack.expanded)
  const files = take(expected)
  for (const row of rows) {
    for (const [key, rel] of Object.entries(row.files)) {
      const b = files[prefix + rel]
      assert(
        b.length === row.bytes[key] &&
          createHash('sha256').update(b).digest('hex') === row.checksums[key],
        '素材校验失败 ' + rel,
      )
      const p = join(dest, rel)
      await mkdir(dirname(p), { recursive: true })
      await writeFile(p, b, { flag: 'wx' })
    }
  }
  await writeFile(join(dest, 'index.jsonl'), raw, { flag: 'wx' })
}

export async function download(pack, dest = 'assets/portraits', request = fetch) {
  assert(catalog.includes(pack), '只允许下载项目登记的公开分包')
  if (await installed(pack, dest))
    return { added: 0, repaired: 0, unchanged: pack.count, files: 0, skipped: true }
  const temp = await mkdtemp(join(tmpdir(), 'framecue-import-'))
  try {
    const response = await request(archiveUrl(pack), {
      redirect: 'error',
      credentials: 'omit',
      signal: AbortSignal.timeout(1800000),
    })
    await unpack(await receive(response, pack), pack, temp)
    return await install([temp], dest)
  } finally {
    await rm(temp, { recursive: true, force: true })
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2)
  if (args[0] === '--list') {
    console.log(packList(args.slice(1).join(' ')))
  } else {
    if (process.env.HTTPS_PROXY || process.env.https_proxy) http.setGlobalProxyFromEnv?.()
    for (const pack of select(args)) {
      console.log(pack.tag, pack.count + ' 套，约 ' + Math.ceil(pack.bytes / 1024 ** 2) + ' MiB')
      try {
        const result = await download(pack)
        console.log(
          '新增 %d，补齐 %d，保持 %d，写入 %d 个文件',
          result.added,
          result.repaired,
          result.unchanged,
          result.files,
        )
      } catch (error) {
        console.error(error.message, error.cause?.message || '')
        console.error(
          '可重新运行，或手动下载后解压并执行 npm run portraits:install -- <目录>\n' + archiveUrl(pack),
        )
        process.exitCode = 1
        break
      }
    }
  }
}
