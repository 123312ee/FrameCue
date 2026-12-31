// Explicit opt-in CLI. The app never downloads a pack on its own.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import * as http from 'node:http'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { unzipSync } from './fflate.mjs'
import { catalog, install, installed, installMatches, verifiedRows } from './install.mjs'
import { archiveUrl, findPacks, limbLabel, ratingHint, splitTerms } from '../../src/portrait-search.mjs'

export { archiveUrl }

export function packList(query = '') {
  const hits = findPacks(catalog, query)
  const lines = hits.map(({ pack, code, matches }) => {
    const example = query
      ? '\n    ' +
        [
          pack.ids[matches[0]],
          pack.cards[matches[0]].action,
          limbLabel(pack.limbs?.[matches[0]], pack.guides?.[matches[0]]),
        ]
          .filter(Boolean)
          .join(' · ')
      : ''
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
      : '没有匹配的分包。' + (ratingHint(query) || '试试减少关键词。'),
    '仅查询本地目录，未下载文件。',
  ].join('\n')
}

export function select(names) {
  assert(names.length, '用法 npm run portraits:download -- 后加 all、001 002 或 --only 关键词')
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

const indexLimit = 64 * 1024 * 1024

async function receive(url, limit, request) {
  const response = await request(url, {
    redirect: 'error',
    credentials: 'omit',
    signal: AbortSignal.timeout(1800000),
  })
  assert(!response.redirected && (!response.url || response.url === url), '不允许重定向')
  assert(response.ok && response.body, 'GitHub 下载失败 HTTP ' + response.status)
  // Fetch decodes compressed text, so count the resulting bytes in all cases.
  const length = response.headers.get('content-encoding')
    ? 0
    : Number(response.headers.get('content-length'))
  assert(Number.isSafeInteger(length) && length <= limit && length >= 0, '下载大小异常')
  const data = new Uint8Array(length || limit)
  let used = 0
  for await (const part of response.body) {
    assert(used + part.length <= data.length, '下载超出大小限制')
    data.set(part, used)
    used += part.length
  }
  assert(used && (!length || length === used), '下载不完整')
  return data.subarray(0, used)
}

async function stageFile(dest, rel, bytes) {
  const p = join(dest, rel)
  await mkdir(dirname(p), { recursive: true })
  await writeFile(p, bytes, { flag: 'wx' })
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
  const raw = take(new Map([[manifest, indexLimit]]))[manifest]
  const rows = verifiedRows(raw, pack)
  const expected = new Map()
  for (const row of rows) {
    for (const [k, rel] of Object.entries(row.files)) {
      expected.set(prefix + rel, row.bytes[k])
    }
  }
  assert.equal(expected.size, pack.count * 5)
  const files = take(expected)
  for (const row of rows) {
    for (const [key, rel] of Object.entries(row.files)) {
      const b = files[prefix + rel]
      assert(
        b.length === row.bytes[key] &&
          createHash('sha256').update(b).digest('hex') === row.checksums[key],
        '素材校验失败 ' + rel,
      )
      await stageFile(dest, rel, b)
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
    // GitHub can re-compress tag archives. Only the extracted content has stable hashes.
    const limit = Math.min(1024 ** 3, Math.ceil(pack.bytes * 1.2 + 1024 ** 2))
    await unpack(await receive(archiveUrl(pack), limit, request), pack, temp)
    return await install([temp], dest)
  } finally {
    await rm(temp, { recursive: true, force: true })
  }
}

export async function downloadOnly(query, dest = 'assets/portraits', request = fetch) {
  const totals = { added: 0, repaired: 0, unchanged: 0, files: 0 }
  if (!query || !splitTerms(query).length) return totals
  for (const hit of findPacks(catalog, query)) {
    const { pack, matches } = hit
    if (await installed(pack, dest, matches)) {
      totals.unchanged += matches.length
      continue
    }
    assert(catalog.includes(pack) && /^[0-9a-f]{40}$/.test(pack.commit), '未登记的提交')
    const base = 'https://raw.githubusercontent.com/123312ee/FrameCue/' + pack.commit + '/'
    const raw = await receive(base + 'index.jsonl', indexLimit, request)
    const temp = await mkdtemp(join(tmpdir(), 'framecue-import-'))
    try {
      const result = await installMatches(hit, raw, temp, dest, async (rel, bytes) => {
        await stageFile(temp, rel, await receive(base + rel, bytes, request))
      })
      for (const key of Object.keys(totals)) totals[key] += result[key]
    } finally {
      await rm(temp, { recursive: true, force: true })
    }
  }
  return totals
}

function report(result) {
  console.log(
    '新增 %d，补齐 %d，保持 %d，写入 %d 个文件',
    result.added,
    result.repaired,
    result.unchanged,
    result.files,
  )
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2)
  if (args[0] === '--list') {
    console.log(packList(args.slice(1).join(' ')))
  } else {
    if (process.env.HTTPS_PROXY || process.env.https_proxy) http.setGlobalProxyFromEnv?.()
    if (args[0] === '--only') {
      try {
        const result = await downloadOnly(args.slice(1).join(' '))
        if (result.added || result.repaired || result.unchanged) report(result)
        else console.log('没有匹配的照片，请检查关键词。未下载文件。')
      } catch (error) {
        console.error(error.message, error.cause?.message || '')
        process.exitCode = 1
      }
    } else {
      for (const pack of select(args)) {
        console.log(pack.tag, pack.count + ' 套，约 ' + Math.ceil(pack.bytes / 1024 ** 2) + ' MiB')
        try {
          report(await download(pack))
        } catch (error) {
          console.error(error.message, error.cause?.message || '')
          console.error(
            '可重新运行，或手动下载后解压并执行 npm run portraits:install -- <目录>\n' +
              archiveUrl(pack),
          )
          process.exitCode = 1
          break
        }
      }
    }
  }
}
