import { Unzip, UnzipInflate } from 'fflate'

export type ArchiveItem = { path: string; file: File }

const MB = 1024 * 1024
const limit = 768 * MB
const tooBig = '写真包较大，请先解压，再通过「本机目录」载入。'
const invalid = '无法打开写真 ZIP。请选择含 index.jsonl 和配套文件的完整素材包。'
const mime: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  avif: 'image/avif',
  tif: 'image/tiff',
  tiff: 'image/tiff',
  json: 'application/json',
  jsonl: 'application/x-ndjson',
  txt: 'text/plain',
}

// The individual files stay in memory. Never extract archive paths to disk.
// Require the end record as well as complete entries so a truncated bundle
// cannot silently replace an existing album with its first few photos.
async function entryCount(zip: Blob) {
  if (!zip.size || zip.size > limit) throw Error(tooBig)
  const end = new DataView(await zip.slice(-65557).arrayBuffer())
  for (let i = end.byteLength - 22; i >= 0; i--) {
    if (end.getUint32(i, true) !== 0x06054b50 || i + 22 + end.getUint16(i + 20, true) !== end.byteLength)
      continue
    const n = end.getUint16(i + 10, true)
    if (
      !n ||
      end.getUint32(i + 4, true) ||
      end.getUint16(i + 8, true) !== n ||
      end.getUint32(i + 12, true) + end.getUint32(i + 16, true) !== zip.size - end.byteLength + i
    )
      break
    if (n > 4096) throw Error(tooBig)
    return n
  }
  throw Error(invalid)
}

export async function readPortraitZip(zip: Blob, signal?: AbortSignal, progress?: (pc: number) => void) {
  signal?.throwIfAborted()
  const count = await entryCount(zip)
  const items: ArchiveItem[] = []
  const paths = new Set<string>()
  let done = 0,
    total = 0
  const unzip = new Unzip((entry) => {
    const path = entry.name
    const parts = path.replace(/\/$/, '').split('/')
    if (
      !path ||
      path.length > 1024 ||
      /[\\:\p{Cc}\p{Cf}]/u.test(path) ||
      parts.some((k) => !k || k === '.' || k === '..') ||
      paths.has(path) ||
      paths.size >= count
    )
      throw Error(invalid)
    paths.add(path)
    const name = parts.at(-1)!
    const type = mime[name.split('.').pop()?.toLowerCase() ?? '']
    const keep =
      !path.endsWith('/') &&
      !parts.includes('__MACOSX') &&
      /^(index\.jsonl|original\.(?:jpe?g|webp|png|avif|tiff?)|(?:skeleton|cutout)\.png|action_zh\.txt|keypoints\.json)$/i.test(
        name,
      )
    const max = type?.startsWith('image/') ? 192 * MB : 32 * MB
    if ((entry.originalSize ?? 0) > max) throw Error(tooBig)
    if (entry.compression !== 0 && entry.compression !== 8) throw Error(invalid)
    let bytes = 0
    const chunks: BlobPart[] = []
    entry.ondata = (err, data, final) => {
      if (err) throw Error(invalid)
      bytes += data.length
      total += data.length
      if (bytes > max || total > limit) throw Error(tooBig)
      if (keep) chunks.push(data)
      if (!final) return
      if (entry.originalSize != null && bytes !== entry.originalSize) throw Error(invalid)
      if (keep) items.push({ path, file: new File(chunks, name, { type }) })
      done++
    }
    entry.start()
  })
  unzip.register(UnzipInflate)
  let at = 0,
    pc = -1
  try {
    while (at < zip.size) {
      signal?.throwIfAborted()
      const raw = new Uint8Array(await zip.slice(at, at + MB).arrayBuffer())
      if (!raw.length) throw Error(invalid)
      for (let i = 0; i < raw.length; i += 32768) {
        const piece = raw.subarray(i, i + 32768)
        at += piece.length
        unzip.push(piece, at === zip.size)
      }
      const next = Math.floor((100 * at) / zip.size)
      if (next !== pc) progress?.((pc = next))
    }
  } catch (err) {
    signal?.throwIfAborted()
    if (err instanceof Error && err.message === tooBig) throw err
    throw Error(invalid)
  }
  signal?.throwIfAborted()
  if (done !== count || !items.some((x) => x.file.name === 'index.jsonl')) throw Error(invalid)
  if (paths.has('index.jsonl')) for (const item of items) item.path = 'FrameCue/' + item.path
  return items
}
