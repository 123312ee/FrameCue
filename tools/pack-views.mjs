// Untouched CC0 reference files for tools that cannot import FrameCue packs.
// The only input accepted is the local, pinned set used by reference-atlas.mjs.
import { readFile, realpath, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { resolve, sep } from 'node:path'
import { zipSync, strToU8 } from 'fflate'
import source from '../licenses/Shisei.json' with { type: 'json' }
import main from '../art/studio.json' with { type: 'json' }
import extras from '../art/accents.json' with { type: 'json' }
const [src, output] = process.argv.slice(2)
if (!src || !output?.endsWith('.zip'))
  throw Error('Usage: npm run pack:views -- <Shisei checkout> <new-output.zip>')
const root = await realpath(src)
const assetDir = await realpath(resolve(root, 'images'))
if (!assetDir.startsWith(root + sep)) throw Error('Invalid image directory')
const categories = {
  WC: 'outfits',
  QP: 'poses',
  QU: 'portraits',
  SE: 'scenes',
  XL: 'light',
  XC: 'accessories',
  XF: 'furniture',
  XT: 'objects',
}
const angles = {
  front: '正面',
  diag: '斜侧',
  side: '侧面',
  back: '背面',
  eye: '平视',
  below: '仰视',
  above: '俯视',
}
const map = new Map([...main.entries, ...extras].map((x) => [x.code, x]))
const catalog = [],
  files = {}
const seen = new Set()
for (const [code, items] of Object.entries(source.groups)) {
  const card = map.get(code)
  const folder = categories[code.slice(0, 2)]
  if (!card || !folder || !/^[A-Z]{2}[0-9]{3}$/.test(code)) throw Error('Unknown reference ' + code)
  const images = {}
  for (const [view, path, blob] of items) {
    const input = await realpath(resolve(root, path))
    if (!input.startsWith(assetDir + sep) || !angles[view] || images[view] || seen.has(input))
      throw Error('Unexpected image ' + path)
    seen.add(input)
    const data = await readFile(input)
    const check = createHash('sha1')
      .update('blob ' + data.length + '\0')
      .update(data)
      .digest('hex')
    if (check !== blob) throw Error('Wrong source file ' + path)
    const name = `${folder}/${code}/${code}-${view}.webp`
    images[view] = name
    files[name] = new Uint8Array(data)
  }
  const { name, kind, group, zh, en } = card
  catalog.push({ code, kind, group, name, zh, en, images })
}
const index = [['编号', '分类', '名称', '角度', '文件', '中文描述', '英文描述']]
for (const c of catalog)
  for (const [view, path] of Object.entries(c.images))
    index.push([c.code, c.group, c.name, angles[view], path, c.zh, c.en])
const quote = (value) => '"' + String(value || '').replaceAll('"', '""') + '"'
files['index.csv'] = strToU8('\uFEFF' + index.map((row) => row.map(quote).join(',')).join('\r\n'))
files['catalog.json'] = strToU8(JSON.stringify({ format: 'framecue-views/1', catalog }, null, 2))
for (const name of ['Shisei.json', 'Shisei-CC0.txt'])
  files['licenses/' + name] = new Uint8Array(
    await readFile(new URL('../licenses/' + name, import.meta.url)),
  )
files.LICENSE = new Uint8Array(await readFile(new URL('../LICENSE', import.meta.url)))
files['README.txt'] = strToU8(
  [
    'FrameCue · 多视角参考图',
    '完整解压后用表格软件打开 index.csv，搜索中文名称或编号，在对应目录取图。catalog.json 提供同一套图卡的中英文描述与相对路径。',
    '这里有 ' +
      catalog.length +
      ' 组、' +
      seen.size +
      ' 张独立参考图。同一组的多个视角是同一款素材。需要在工作台导入图卡时请使用 FrameCue-cards.zip。',
    'Shisei 原始 WebP 图像按 CC0 1.0 提供，角度筛选与中文、英文描述由 FrameCue 整理。各图来源及 Git 标识见 licenses/Shisei.json。',
    source.source + '/tree/' + source.revision,
    source.notice,
  ].join('\r\n\r\n'),
)
await writeFile(output, zipSync(files, { level: 0 }), { flag: 'wx' })
console.log('Saved', catalog.length, 'groups and', seen.size, 'view files.')
