// Build an offline folder from the same trusted distribution as FrameCue.html.
// Albums are data only. Never concatenate an imported JSON or filename into executable code.
import { createHash } from 'node:crypto'
import { lstat, readFile, readdir, realpath, writeFile } from 'node:fs/promises'
import { dirname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { strToU8, Zip, ZipPassThrough } from 'fflate'
import { deflateRawSync } from 'node:zlib'
import { extractPack, readManifest } from '../src/packs.ts'
import { imageFiles } from './collection-files.mjs'
import { openFolder } from './folder-boot.mjs'
import { notices } from './notices.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const read = (name) => readFile(resolve(root, 'dist', name))
const digest = (data) => createHash('sha256').update(data).digest('hex').slice(0, 20)
const boot = `<div id="app"><section id="fc-opening" aria-labelledby="folder-name">
<style>
#fc-opening{margin:clamp(40px,18vh,180px) auto 0;width:min(360px,88vw);padding:24px;background:white;border:1px solid #e6e4df;border-radius:21px;box-shadow:0 10px 32px #39240e09;color:#222}
#folder-name{display:flex;align-items:center;gap:12px;font-size:21px;letter-spacing:-.5px}
#folder-name small{color:#67676c;font-size:14px;font-weight:500}
#fc-opening progress{margin:23px 0 14px;width:100%;height:9px;accent-color:#e24c23}
#folder-message{font-size:14px;color:#535359;line-height:1.7;overflow-wrap:anywhere;margin-top:7px}
#folder-retry{padding:10px 15px;background:#29292e;color:white;border-radius:10px;margin-top:14px}
#fc-opening [hidden]{display:none}
</style>
<strong id="folder-name"><svg aria-hidden="true" width="36" height="36" viewBox="0 0 36 36"><rect width="36" height="36" rx="11" fill="#fa5a2c"/><path d="M8.4 14.4V9.7q0-1.3 1.3-1.3h4.7m7.2 0h4.7q1.3 0 1.3 1.3v4.7m0 7.2v4.7q0 1.3-1.3 1.3h-4.7m-7.2 0H9.7q-1.3 0-1.3-1.3v-4.7" fill="none" stroke="white" stroke-width="2.45" stroke-linecap="round"/><circle cx="18" cy="18" r="4" fill="white"/></svg>FrameCue <small>离线工作台</small></strong>
<progress id="folder-progress" aria-label="读取离线素材"></progress>
<p role="status" id="folder-message">请在桌面浏览器中打开，并允许此页运行 JavaScript。</p>
<button type="button" id="folder-retry" hidden>重新读取</button>
</section></div>`

export async function* resources(pack) {
  for (const folder of ['vision', 'assets']) {
    const names = await readdir(resolve(root, 'dist', folder))
    for (const name of names.sort()) {
      // The full-resolution album is an optional local folder, separate from
      // the in-memory artwork bundle. Keep rejecting any other unknown entry.
      if (
        folder === 'assets' &&
        name === 'portraits' &&
        (await lstat(resolve(root, 'dist', folder, name))).isDirectory()
      )
        continue
      const proof = folder === 'assets' && /^guide-(413|425|430)\.zip$/.test(name)
      if (!proof && !/^[a-zA-Z0-9_-]+\.(?:png|webp|jpe?g|wasm|js|task|tflite)$/.test(name))
        throw Error('Invalid distribution file')
      const path = folder + '/' + name
      yield [path, await read(path)]
    }
  }
  if (pack) {
    const { manifest, files } = extractPack(await readFile(pack))
    readManifest(manifest, files).close()
    for (const path of ['manifest.json', ...imageFiles(manifest)])
      yield ['collection/' + path, files[path]]
  }
}

export async function prepareGroups(resources, emit, maxBytes = 12 * 1024 * 1024) {
  const groups = []
  const seen = new Set()
  let strings = []
  let paths = []
  let size = 0
  const flush = () => {
    if (!strings.length) return
    const js = strToU8('document.currentScript.frameCueData=' + JSON.stringify(strings) + ';\n')
    const name = 'part-' + (groups.length + 1) + '-' + digest(js) + '.js'
    emit(name, js)
    groups.push([name, paths])
    strings = []
    paths = []
    size = 0
  }
  for await (const [key, bytes] of resources) {
    if (!/^(?:vision|assets|collection)\/(?:[\w-]+\/)*[\w-]+\.[a-z0-9]+$/.test(key) || seen.has(key))
      throw Error('Invalid or duplicate resource name')
    seen.add(key)
    const data = Buffer.from(bytes).toString('base64')
    if (size && size + data.length > maxBytes) flush()
    strings.push(data)
    paths.push([key, data.length])
    size += data.length
  }
  flush()
  if (groups.length === 0) throw Error('Missing offline assets')
  return groups
}

// Each entry is already present as a single byte array. Native DEFLATE
// compresses the Base64 model files more tightly than the JS-only encoder.
// fflate still handles CRCs, the UTF-8 index and ZIP descriptors.
class Resource extends ZipPassThrough {
  compression = 8
  process(bytes, final) {
    if (!final) throw Error('Expected a complete offline file')
    this.ondata(null, deflateRawSync(bytes), true)
  }
}

export function folderZip(files) {
  const output = []
  let complete = false
  const archive = new Zip((error, chunk, final) => {
    if (error) throw error
    output.push(chunk)
    if (final) complete = true
  })
  for (const [name, contents] of Object.entries(files)) {
    const entry = new Resource(name)
    archive.add(entry)
    entry.push(contents, true)
  }
  archive.end()
  if (!complete) throw Error('Could not complete the offline folder')
  return Buffer.concat(output)
}

export async function packFolder(output, pack) {
  if (!output?.toLowerCase().endsWith('.zip'))
    throw Error('Usage: npm run pack:folder -- <new-output.zip> [optional-album.zip]')
  const destination = (await realpath(dirname(resolve(output)))) + sep
  if (pack && destination.startsWith(root)) throw Error('Keep personal ZIPs outside this project.')
  for (const dir of ['dist', 'assets', 'src', 'docs', 'art', 'licenses', 'examples'])
    if (destination.startsWith(resolve(root, dir) + sep))
      throw Error('Choose an output directory outside public project folders.')
  const title = pack ? 'FrameCue-Private/' : 'FrameCue-Quick/'
  const name = pack ? 'FrameCue.local.html' : 'FrameCue.html'
  const assets = {}
  const add = (path, data) => {
    assets[title + path] = typeof data === 'string' ? strToU8(data) : new Uint8Array(data)
  }
  const addPart = (file, data) => add('FrameCue-data/' + file, data)
  const groups = await prepareGroups(resources(pack), addPart)
  const js = await read('app.js')
  const application = 'app-' + digest(js) + '.js'
  addPart(application, js)
  const html = (await read('index.html')).toString()
  for (const marker of [
    '<div id="app"></div>',
    '<script src="./app.js" defer></script>',
    '<link rel="stylesheet" href="./app.css">',
  ])
    if (!html.includes(marker) || html.includes('name="framecue-collection"'))
      throw Error('Expected a fresh public build. Run npm run build first.')
  const style = (await read('app.css')).toString()
  const legal = await notices()
  const data = JSON.stringify(groups).replaceAll('<', '\\u003c')
  const start = `<script>(${openFolder.toString()})(${data},${JSON.stringify(application)})</script>`
  add(
    name,
    html
      .replace(
        '<link rel="stylesheet" href="./app.css">',
        () =>
          (pack ? '<meta name="framecue-collection" content="embedded">' : '') +
          '<style>' +
          style +
          '</style>',
      )
      .replace('<div id="app"></div>', () => boot)
      .replace('<script src="./app.js" defer></script>', () => legal + start),
  )
  const intro = pack
    ? '本份工作台内含私人素材，建议只在自己的设备上使用。\n'
    : '打开「搭配册」搜 #007，点选卡片。试试「动作」中的「自选多个部位」。\n'
  add(
    '先读我.txt',
    `FrameCue 镜语 · 离线文件夹版

完整解压 ZIP 后，在桌面浏览器中打开 ${name}。
请保留旁边的 FrameCue-data 文件夹。请勿从 ZIP 预览页直接打开。
${intro}
第一次使用可点右上角问号查看帮助。如果提示文件不全，请重新解压到空文件夹。
离线版可以选款、保存和解析图片。使用本地 Qwen 或 ComfyUI 需要从 Windows 启动器进入工作台。
在模板里输入编号可单独查看整套中文稿。「导出姿态包」包含模板关节投影、控制图、文字和说明。
「真人动作参考」可先按编号或动作筛选。离线查看原片可点「打开 ZIP」，或用「本机目录」载入含 index.jsonl 的完整文件夹。
「导出清单」只保存当前筛选出的编号。导入清单不改动原有爱心与隐藏标记。
移动工作台、换版本或更换浏览器之前，先从「我的方案」导出全部。图片和临时改稿请另行保存。
只使用来源可信的文件。不要把私人文件夹部署到公共网站。

Unzip the whole folder. Open ${name} in a desktop browser and keep FrameCue-data next to it.
Before moving or updating the workbench, export your saved recipes and save images separately.
`,
  )
  const zip = folderZip(assets)
  await writeFile(output, zip, { flag: 'wx', mode: 0o600 })
  return groups.length
}
