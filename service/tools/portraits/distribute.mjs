// Public builds are allow-listed. Neither an album scan nor a wildcard copy is safe:
// a real photo may have no usable license or be waiting for a model release.
import { createHash } from 'node:crypto'
import { lstat, readFile, writeFile, mkdir, realpath } from 'node:fs/promises'
import { join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const clean = (s) =>
  String(s)
    .replace(/[\n\r<>]/g, ' ')
    .replace(/([\\\x60~*_\[\]])/g, '\\$1')
const id = (s) => typeof s === 'string' && /^[a-z0-9_-][a-z0-9._-]{0,109}$/i.test(s) && !s.endsWith('.')
const sha = (b) => createHash('sha256').update(b).digest('hex')
// Allow only exact name / link pairs that permit derivatives and redistribution.
const archiveID = '[a-f\\d]{8}(?:-[a-f\\d]{4}){3}-[a-f\\d]{12}'
const archivePage = new RegExp(
  '^https://www\\.nationaalarchief\\.nl/onderzoeken/fotocollectie/' + archiveID + '$',
)
const archiveFile = new RegExp(
  '^https://service\\.archief\\.nl/gaf/api/file/v1/original/' + archiveID + '$',
)
export function isArchiveScan(s) {
  return s.license === 'CC0' && archivePage.test(s.page) && archiveFile.test(s.original_url)
}

// A Fortepan download identifies the same negative in all three places. The
// credited name can be the donor, so preserve the archive's attribution verbatim.
export function isFortepan(s) {
  const match = /^https:\/\/fortepan\.hu\/hu\/photos\/\?id=([1-9]\d*)$/.exec(s.page)
  return (
    !!match &&
    s.filename === 'fortepan_' + match[1] + '.jpg' &&
    s.original_url === 'https://fortepan.download/file/fortepan-eu/download/' + s.filename &&
    s.license === 'CC BY-SA 3.0' &&
    s.license_url === 'https://creativecommons.org/licenses/by-sa/3.0/' &&
    typeof s.author === 'string' &&
    !!s.author.trim() &&
    (s.donor == null || (typeof s.donor === 'string' && !!s.donor.trim())) &&
    s.attribution === 'Fortepan / ' + (s.donor && s.donor !== s.author ? s.donor + ' / ' : '') + s.author
  )
}

export function publicationLicense(name, href) {
  if (typeof name !== 'string' || typeof href !== 'string') return false
  if (/^CC0(?: 1\.0)?$/.test(name))
    return /^https:\/\/creativecommons\.org\/publicdomain\/zero\/1\.0(?:\/deed\.en|\/)?$/.test(href)
  if (name === 'CC BY-SA 2.0 fr')
    return href === 'https://creativecommons.org/licenses/by-sa/2.0/fr/'
  const m = /^https:\/\/creativecommons\.org\/licenses\/(by|by-sa)\/(2\.0|2\.5|3\.0|4\.0)\/?$/.exec(href)
  return !!m && name === 'CC ' + m[1].toUpperCase() + ' ' + m[2]
}
export function credits(rows) {
  const note = [
    '# 真人写真署名与许可',
    '本目录的照片及其衍生文件分别遵循下列许可。每张原片保留来源发布的原始字节和元数据。FrameCue 以正常显示方向制作了透明抠图、关节标注、骨架图和中文动作说明，这些配套文件沿用对应原片许可。分发时请保留原作者、原作链接、许可链接和改动说明。',
    '摄影著作权许可不涵盖肖像代言、隐私、商标等其他权益。这里记录的是公开摄影中的姿态与服装，不表示被摄者参与本项目、同意特定再创作或为产品背书。',
    'Photographs retain their own terms. For each image the credited author, source and license are linked below. FrameCue preserved the published original and created a transparent subject layer, landmark annotations, skeleton and Chinese pose description. These derivatives carry the same license as that photograph. No endorsement, publicity or privacy rights are implied.',
  ]
  for (const r of rows) {
    const s = r.source
    assert(
      (s.page.startsWith('https://commons.wikimedia.org/wiki/File:') ||
        isArchiveScan(s) ||
        isFortepan(s)) &&
        publicationLicense(s.license, s.license_url),
    )
    assert(s.author && s.filename && s.license && s.changes && s.notice)
    const by = isFortepan(s)
      ? s.attribution
      : s.attribution && s.attribution !== s.author
        ? s.author + ' · ' + s.attribution
        : s.author
    const href = s.page.replace(/[() <>]/g, (c) =>
      encodeURIComponent(c).replace('(', '%28').replace(')', '%29'),
    )
    let originalCredit = ''
    if (s.provider_url != null) {
      assert(typeof s.provider_url === 'string' && /^https:\/\/[^\s<>]+$/.test(s.provider_url))
      const publisher = new URL(s.provider_url)
      assert(!publisher.username && !publisher.password && !publisher.port)
      originalCredit =
        ' · [摄影方原页](' + publisher.href.replace(/[()]/g, (c) => (c === '(' ? '%28' : '%29')) + ')'
    }
    note.push(
      '**' +
        r.asset_id +
        '** · [' +
        clean(s.filename) +
        '](' +
        href +
        ') · ' +
        clean(by) +
        (isArchiveScan(s)
          ? ' / Nationaal Archief / ['
          : isFortepan(s)
            ? ' / ['
            : ' / Wikimedia Commons / [') +
        clean(s.license) +
        '](' +
        s.license_url +
        ')' +
        originalCredit,
    )
  }
  return note.join('\n\n') + '\n'
}

export async function distribute(root, target) {
  const index = join(root, 'index.jsonl')
  let text
  try {
    text = await readFile(index, 'utf8')
  } catch (e) {
    if (e.code === 'ENOENT') return
    throw e
  }
  const base = await realpath(root)
  const set = new Set()
  const rows = text
    .split(/\r?\n/)
    .filter((x) => x.trim())
    .map((x) => JSON.parse(x))
    .filter((r) => r.status === 'accepted')
  if (!rows.length) return
  const md = credits(rows)
  for (const r of rows) {
    assert(id(r.series_id) && id(r.asset_id) && !set.has(r.asset_id), 'Invalid portrait ID')
    set.add(r.asset_id)
    const prefix = join(r.series_id, r.asset_id)
    const folder = join(target, prefix)
    const names = {
      original: /^original\.(?:jpe?g|png|webp|tiff?)$/i,
      action: /^action_zh\.txt$/,
      keypoints: /^keypoints\.json$/,
      skeleton: /^skeleton\.png$/,
      cutout: /^cutout\.png$/,
    }
    assert(Object.keys(r.files).length === Object.keys(names).length)
    await mkdir(folder, { recursive: true })
    for (const [k, pattern] of Object.entries(names)) {
      const rel = r.files[k]
      assert(rel.startsWith(r.series_id + '/' + r.asset_id + '/') && pattern.test(rel.split('/').at(-1)))
      assert.equal(rel.split('/').length, 3)
      const p = resolve(root, rel)
      assert((await lstat(p)).isFile() && (await realpath(p)).startsWith(base + sep))
      const bytes = await readFile(p)
      assert(
        bytes.length > 0 && sha(bytes) === r.checksums[k] && bytes.length === r.bytes[k],
        r.asset_id + ' invalid ' + k,
      )
      if (k === 'original') assert.equal(sha(bytes), r.sha256)
      await writeFile(join(target, rel), bytes, { flag: 'wx' })
    }
  }
  await writeFile(join(target, 'ATTRIBUTION.md'), md, { flag: 'wx' })
  await writeFile(join(target, 'index.jsonl'), rows.map((x) => JSON.stringify(x) + '\n').join(''), {
    flag: 'wx',
  })
  console.log('Verified portrait sets:', rows.length)
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const root = process.argv[2] || 'assets/portraits'
  const rows = (await readFile(join(root, 'index.jsonl'), 'utf8'))
    .split(/\r?\n/)
    .filter((s) => s.trim())
    .map((s) => JSON.parse(s))
    .filter((r) => r.status === 'accepted')
  await writeFile(join(root, 'ATTRIBUTION.md'), credits(rows))
}
