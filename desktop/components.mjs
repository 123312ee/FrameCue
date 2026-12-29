/** Windows portable component inventory. Nothing is downloaded on app start.
 * "download" and "upgrade-writer" are explicit, separate entry points.
 */
import { createHash } from 'node:crypto'
import { createReadStream, createWriteStream } from 'node:fs'
import { copyFile, stat, statfs, mkdir, readFile, rename, rm } from 'node:fs/promises'
import { dirname, resolve, relative, isAbsolute } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { setTimeout as wait } from 'node:timers/promises'
import files from './binaries.json' with { type: 'json' }
export const binaries = files
export const root = dirname(fileURLToPath(import.meta.url))
export const service = resolve(root, 'service')

export function local(dir, name) {
  const path = resolve(dir, name)
  const rest = relative(dir, path)
  if (!rest || isAbsolute(rest) || rest.startsWith('..') || name.includes(':') || name.includes('\\'))
    throw Error('组件路径无效')
  return path
}
export async function inventory(dir = root) {
  const lock = JSON.parse(await readFile(resolve(dir, 'service/renderer/models.lock.json'), 'utf8'))
  const weights = lock.flatMap((group) =>
    group.files.map((f) => ({
      kind: ['rv', 'vae', 'lcmlora', 'control'].includes(group.folder) ? 'paint' : 'trial',
      path: 'weights/' + group.folder + '/' + f.name,
      size: f.size,
      sha256: f.sha256,
      url: 'https://huggingface.co/' + group.repo + '/resolve/' + group.revision + '/' + f.name,
    })),
  )
  const all = [...files, ...weights]
  const seen = new Set()
  for (const row of all) {
    local(dir, row.path)
    const url = new URL(row.url)
    if (
      url.protocol !== 'https:' ||
      !['github.com', 'huggingface.co', 'www.7-zip.org'].includes(url.hostname) ||
      !Number.isSafeInteger(row.size) ||
      row.size <= 0 ||
      !/^[\da-f]{64}$/.test(row.sha256) ||
      seen.has(row.path)
    )
      throw Error('清单格式错误')
    seen.add(row.path)
  }
  return all
}
export async function matches(path, row) {
  if ((await stat(path).catch(() => null))?.size !== row.size) return false
  const hash = createHash('sha256')
  for await (const block of createReadStream(path, { highWaterMark: 1024 * 1024 })) hash.update(block)
  return hash.digest('hex') === row.sha256
}
async function disk(dir, bytes) {
  const disk = await statfs(dir)
  if (disk.bsize * disk.bavail < bytes + 256 * 1024 ** 2)
    throw Error('磁盘空间不足，建议至少留出 ' + Math.ceil(bytes / 1024 ** 3 + 1) + ' GiB 可用空间。')
}
// Limit each request to pinned bytes, check Content-Range before appending,
// and verify the entire SHA-256 before renaming a staged file. Never echo
// redirects because model hosts may return signed temporary object URLs.
async function receive(row, staging, fetcher, log) {
  let start = (await stat(staging).catch(() => null))?.size ?? 0
  if (start >= row.size) {
    await rm(staging, { force: true })
    start = 0
  }
  const stop = new AbortController()
  let timer = setTimeout(() => stop.abort(), 90000)
  const refresh = () => {
    clearTimeout(timer)
    timer = setTimeout(() => stop.abort(), 90000)
  }
  try {
    let url = new URL(row.url)
    let response
    for (let n = 0; n <= 8; n++) {
      if (url.protocol !== 'https:' || url.username || url.password)
        throw Error('需要安全的 HTTPS 地址。')
      response = await fetcher(url, {
        redirect: 'manual',
        signal: stop.signal,
        headers: { 'accept-encoding': 'identity', ...(start ? { Range: 'bytes=' + start + '-' } : {}) },
      })
      if (![301, 302, 303, 307, 308].includes(response.status)) break
      const dest = response.headers.get('location')
      await response.body?.cancel()
      if (!dest) throw Error('下载站点缺少跳转地址。')
      url = new URL(dest, url)
    }
    if (!response?.body || ![200, 206].includes(response.status)) {
      await response?.body?.cancel()
      throw Error('下载站点返回 HTTP ' + response?.status)
    }
    if (response.status === 200) start = 0
    if (
      response.status === 206 &&
      response.headers.get('content-range') !== 'bytes ' + start + '-' + (row.size - 1) + '/' + row.size
    ) {
      await response.body.cancel()
      throw Error('下载站点返回了不匹配的分段。')
    }
    const bytes = Number(response.headers.get('content-length'))
    if (bytes && bytes !== row.size - start) {
      await response.body.cancel()
      throw Error('下载文件大小与清单不符。')
    }
    let at = start,
      last = Date.now()
    const check = new Transform({
      transform(chunk, _, cb) {
        refresh()
        at += chunk.length
        if (at > row.size) return cb(Error('收到的文件大于清单值。'))
        if (Date.now() - last > 4500) {
          last = Date.now()
          log('  ' + ((100 * at) / row.size).toFixed(1) + '%')
        }
        cb(null, chunk)
      },
    })
    if (start) log('  断点续传，从 ' + ((100 * start) / row.size).toFixed(1) + '% 继续')
    await pipeline(
      Readable.fromWeb(response.body),
      check,
      createWriteStream(staging, { flags: start ? 'a' : 'w', mode: 0o600 }),
    )
    if (at !== row.size) throw Error('下载中断。')
  } finally {
    clearTimeout(timer)
  }
}
export async function install(
  dir,
  rows,
  { from, fetcher = fetch, log = console.log, retryDelay = 1300 } = {},
) {
  const needed = []
  for (const r of rows) if (!(await matches(local(dir, r.path), r))) needed.push(r)
  if (needed.length === 0) {
    log('所有所需组件已校验通过。')
    return
  }
  await disk(
    dir,
    needed.reduce((s, x) => s + x.size, 0),
  )
  for (const [i, row] of needed.entries()) {
    if (row.member) throw Error('缺少随包分发的解压组件。请重新解压安装包。')
    const path = local(dir, row.path)
    await mkdir(dirname(path), { recursive: true })
    const part = path + '.fc-part'
    log(
      '[' +
        (i + 1) +
        '/' +
        needed.length +
        '] ' +
        row.path +
        ' · ' +
        (row.size / 1048576).toFixed(1) +
        ' MiB',
    )
    if (from) {
      const file = local(from, row.path)
      if (!(await matches(file, row))) {
        log('  旧目录无对应版本，跳过。')
        continue
      }
      await copyFile(file, part)
    } else {
      for (let trial = 0; trial < 3; trial++) {
        if (await matches(part, row)) break
        try {
          await receive(row, part, fetcher, log)
          if (await matches(part, row)) break
          await rm(part, { force: true })
          throw Error('SHA-256 不一致。')
        } catch (e) {
          if (trial === 2)
            throw Error(
              row.path +
                ' 下载失败。请确认网络和剩余空间，再双击同一个下载脚本。' +
                (e.message?.startsWith('下载') ? e.message : ''),
            )
          await wait(retryDelay * (trial + 1))
        }
      }
    }
    if (!(await matches(part, row))) throw Error('校验失败，未替换 ' + row.path)
    if (await stat(path).catch(() => null)) await rename(path, path + '.backup-' + Date.now())
    await rename(part, path)
  }
}
export function groupsFor(mode, light = false) {
  const use4 = mode === 'writer4'
  if (mode === 'upgrade-writer') return ['writer4']
  if (mode === 'download-writer') return ['writer2']
  if (mode === 'trial') return ['paint', 'trial']
  if (mode === 'studio' || mode === 'compare') return []
  if (mode === 'writer' || mode === 'external') return ['writer2']
  return [
    use4 ? 'writer4' : 'writer2',
    'extractor',
    'comfy',
    'paint',
    ...(!light && ['download', 'verify', 'reuse'].includes(mode) ? ['trial'] : []),
  ]
}
export function comfyFlags(rootDir, port, low = false) {
  return [
    '-s',
    'ComfyUI/main.py',
    '--listen',
    '127.0.0.1',
    '--port',
    String(port),
    '--offline',
    '--disable-all-custom-nodes',
    '--disable-auto-launch',
    '--disable-metadata',
    '--extra-model-paths-config',
    resolve(rootDir, 'runtime/framecue.yaml'),
    '--output-directory',
    resolve(rootDir, 'Pictures'),
    '--preview-method',
    'none',
    '--cache-none',
    '--reserve-vram',
    low ? '1.6' : '1.0',
    ...(low ? ['--lowvram', '--cpu-vae', '--disable-smart-memory', '--disable-pinned-memory'] : []),
  ]
}
// Base path is relative to runtime/framecue.yaml, so a folder can be moved.
export const modelsYaml = [
  'framecue:',
  '  base_path: ../weights',
  '  checkpoints: rv',
  '  vae: vae',
  '  loras: lcmlora',
  '  controlnet: control',
  '',
].join('\n')
export { disk }
