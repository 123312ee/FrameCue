import catalog from '../tools/portraits/packs.json' with { type: 'json' }
import { strToU8, zipSync } from 'fflate'

// Only a public catalog ID can initiate a request. Neither the search string
// nor URLs, filenames or hashes from a personal directory are accepted.
const parts = ['original', 'action', 'keypoints', 'cutout', 'skeleton'] as const
const names = ['原片', '动作说明', '关节', '抠图', '骨架']
const extensions = [
  /^original\.(?:jpg|jpeg|png|webp|tif|tiff|avif)$/i,
  /^action_zh\.txt$/,
  /^keypoints\.json$/,
  /^cutout\.png$/,
  /^skeleton\.png$/,
]
const MiB = 1024 * 1024

export async function photoDigest(blob: Blob) {
  const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

export type PublicShot = { id: string; line: string; files: Map<string, File> }
function verify(condition: unknown): asserts condition {
  if (!condition) throw Error('公开文件未通过完整性校验，已停止。可稍后重试或查看来源文件。')
}

export async function publicShot(
  id: string,
  signal: AbortSignal,
  progress: (s: string) => void,
  request = fetch,
): Promise<PublicShot> {
  const pack = catalog.find((p) => p.ids.includes(id))
  if (!pack || !/^FC[A-F0-9]{16}$/.test(id)) throw Error('请从公开分包选择照片。')
  if (!globalThis.crypto?.subtle) throw Error('当前页面无法校验文件，请在本机或 HTTPS 页面打开。')
  verify(/^[a-f0-9]{40}$/.test(pack.commit))
  const base = 'https://raw.githubusercontent.com/123312ee/FrameCue/' + pack.commit + '/'
  async function receive(path: string, hash: string, limit: number, exact = true) {
    signal.throwIfAborted()
    let blob: Blob
    try {
      const res = await request(base + path, {
        method: 'GET',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        redirect: 'error',
        signal,
        cache: 'no-store',
      })
      if (!res.ok || !res.body) throw Error()
      const reader = res.body.getReader()
      const chunks: BlobPart[] = []
      let count = 0
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        count += value.byteLength
        if (count > limit) {
          await reader.cancel()
          throw Error()
        }
        chunks.push(value)
      }
      blob = new Blob(chunks)
    } catch {
      signal.throwIfAborted()
      throw Error('无法读取 GitHub 文件。请重试，或下载整包再用「本机目录」打开。')
    }
    verify((!exact || blob.size === limit) && (await photoDigest(blob)) === hash)
    return blob
  }
  progress('核对分包目录')
  const index = await receive('index.jsonl', pack.index_sha256, 4 * MiB, false)
  const records = (await index.text()).trim().split(/\r?\n/)
  const pos = pack.ids.indexOf(id)
  verify(records.length === pack.count)
  const line = records[pos] + '\n'
  const row = JSON.parse(line)
  verify(row.status === 'accepted' && row.asset_id === id && row.series_id === pack.cards[pos].series_id)
  verify(
    row.sha256 === row.checksums.original &&
      id === 'FC' + row.sha256.slice(0, 16).toUpperCase() &&
      /^[\w.-]+$/.test(row.series_id) &&
      !row.series_id.startsWith('.'),
  )
  const root = row.series_id + '/' + id + '/'
  const files = new Map<string, File>()
  for (const [i, key] of parts.entries()) {
    const path = row.files[key],
      n = row.bytes[key],
      name = path.slice(root.length)
    verify(
      path.startsWith(root) &&
        extensions[i].test(name) &&
        Number.isSafeInteger(n) &&
        n > 0 &&
        n <= 96 * MiB,
    )
    progress(i + 1 + '/5 ' + names[i])
    const blob = await receive(path, row.checksums[key], n)
    const type = name.endsWith('.png')
      ? 'image/png'
      : /\.jpe?g$/i.test(name)
        ? 'image/jpeg'
        : name.endsWith('.webp')
          ? 'image/webp'
          : name.endsWith('.txt')
            ? 'text/plain'
            : name.endsWith('.json')
              ? 'application/json'
              : 'application/octet-stream'
    files.set(path, new File([blob], name, { type }))
  }
  signal.throwIfAborted()
  return { id, line, files }
}

export async function photoArchive(set: PublicShot) {
  const { source: s } = JSON.parse(set.line)
  const root = 'FrameCue-' + set.id + '/'
  const notes = [
    '# ' + set.id,
    s.attribution || s.author,
    s.author !== s.attribution && s.attribution ? s.author : '',
    s.page,
    s.provider_url,
    s.license,
    s.license_url,
    s.changes,
    s.notice,
    s.permission_note,
    '原片和配套文件沿用来源标注的许可。使用时保留作者、原作与许可链接、改动说明及相同方式共享等适用条款。摄影版权许可不涵盖肖像代言。',
  ]
    .filter(Boolean)
    .join('\n\n')
  const contents: Record<string, Uint8Array> = {
    [root + 'ATTRIBUTION.md']: strToU8(notes + '\n'),
    [root + 'index.jsonl']: strToU8(set.line),
  }
  for (const [path, file] of set.files) contents[root + path] = new Uint8Array(await file.arrayBuffer())
  return new Blob([zipSync(contents, { level: 0 })], { type: 'application/zip' })
}
