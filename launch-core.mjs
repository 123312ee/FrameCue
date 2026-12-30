import { existsSync, statSync } from 'node:fs'
import { mkdir, readFile, writeFile, rename, rm, mkdtemp } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { randomUUID } from 'node:crypto'
import net from 'node:net'
import { spawn, spawnSync } from 'node:child_process'
import { setTimeout as wait } from 'node:timers/promises'
import { totalmem } from 'node:os'
import { createInterface } from 'node:readline/promises'
import {
  root,
  service,
  inventory,
  local,
  disk,
  install,
  matches,
  groupsFor,
  comfyFlags,
  modelsYaml,
} from './components.mjs'

const win = process.platform === 'win32'
const mode = process.argv[2] || 'studio'
const appPort = win ? 17382 : Number(process.env.FC_APP_PORT || 17382)
const paintPort = win ? (mode === 'external' ? 8188 : 18188) : Number(process.env.FC_PAINT_PORT || 18188)
const home = 'http://127.0.0.1:' + appPort + '/'
const runtime = resolve(root, 'runtime')
const gpu = resolve(runtime, 'gpu')
const python = resolve(gpu, 'python_embeded/python.exe')
const light = !existsSync(resolve(runtime, 'python/python.exe'))
const hasCards = existsSync(resolve(service, 'collection/manifest.json'))
const modelDir = resolve(root, 'weights')
const wExe = win ? resolve(runtime, 'writer/llama-server.exe') : process.env.FC_WRITER
const log = console.log
let child
// No credentials are required by this build. Keep local-only model processes
// isolated from shell credentials, import paths and user Python installations.
for (const k of Object.keys(process.env)) {
  if (/TOKEN|KEY|SECRET|PASSWORD|PYTHON|^VIRTUAL_ENV$|^CONDA_|^HF_/i.test(k)) delete process.env[k]
}
Object.assign(process.env, {
  PYTHONNOUSERSITE: '1',
  PYTHONDONTWRITEBYTECODE: '1',
  PYTHONUTF8: '1',
  PYTHONIOENCODING: 'utf-8',
  PIP_DISABLE_PIP_VERSION_CHECK: '1',
  HF_HUB_OFFLINE: '1',
  TRANSFORMERS_OFFLINE: '1',
})
function free(port) {
  return new Promise((ok) => {
    const server = net.createServer()
    server.once('error', () => ok(false))
    server.listen(port, '127.0.0.1', () => server.close(() => ok(true)))
  })
}
function exec(file, args, cwd, message) {
  const x = spawnSync(file, args, { cwd, stdio: 'inherit', windowsHide: true })
  if (x.error || x.status !== 0) throw Error(message)
}
function stopChild() {
  if (child?.exitCode === null && !child.killed) child.kill()
}
process.once('exit', stopChild)
process.once('SIGINT', stopChild)
process.once('SIGTERM', stopChild)
if (win)
  process.once('SIGHUP', () => {
    stopChild()
    process.exit(0)
  })
const gpuFiles = [
  'python_embeded/python.exe',
  'python_embeded/Lib/site-packages/torch/lib/torch_cuda.dll',
  'ComfyUI/main.py',
]
function installed(path) {
  const info = statSync(path, { throwIfNoEntry: false })
  return info?.isFile() && info.size > 0
}
const gpuFound = () => gpuFiles.every((name) => installed(join(gpu, name)))
function checkInterface(core) {
  const files = core
    ? [
        'core.html',
        'core.css',
        'core.js',
        'assets/atelier.png',
        'vision/pose.task',
        'vision/matte.tflite',
      ]
    : ['index.html', 'app.css', 'app.js']
  const missing = files.filter((name) => !installed(resolve(service, 'dist', name)))
  if (!missing.length) return
  const action = core
    ? '请先解压完整的 2.0 程序和界面包，再将并行升级包解压到含 Full.cmd 的目录。'
    : '请完整解压安装包。使用 2.0 双包版时，将 FrameCue-Windows-ui.zip 和 FrameCue-Windows-kit.zip 解压到同一位置，合并 FrameCue 文件夹。'
  throw Error('工作台界面文件缺失或为空：service/dist/' + missing.join('、') + '。' + action)
}
async function checkWriter() {
  const folder = resolve(runtime, 'writer')
  if (!win) return !!wExe && existsSync(wExe)
  const rows = await readFile(join(runtime, 'writer-lock.json'), 'utf8')
    .then(JSON.parse)
    .catch(() => null)
  if (
    !Array.isArray(rows) ||
    rows.some((x) => typeof x?.name !== 'string') ||
    !rows.some((x) => x.name === 'llama-server.exe') ||
    !rows.some((x) => x.name === 'llama-server-impl.dll')
  )
    return false
  for (const row of rows) if (!(await matches(local(folder, row.name), row))) return false
  return true
}
async function extract() {
  if (gpuFound()) return
  if (!win) throw Error('GPU 便携版仅适用于 Windows。')
  if (existsSync(gpu)) throw Error('runtime\\gpu 中有残缺文件。请将该目录另存后再启动。')
  if (root.length > 56) throw Error('路径太长，请先将整个目录移至 D:\\FrameCue 等较短位置。')
  await disk(root, 4800000000)
  const stage = await mkdtemp(join(runtime, 'tmp-'))
  try {
    log('首次启动，正在本机解开 ComfyUI 和 CUDA。约 6.5 万个文件，可能需要几分钟。')
    exec(
      join(runtime, '7za.exe'),
      ['x', '-y', '-bsp1', '-bso0', '-o' + stage, join(runtime, 'ComfyUI_windows_portable_nvidia.7z')],
      root,
      'ComfyUI 解压失败，请核对路径长度、空间和压缩包。',
    )
    const extracted = join(stage, 'ComfyUI_windows_portable')
    for (const name of gpuFiles)
      if (!installed(join(extracted, name))) throw Error('ComfyUI 解压不完整。')
    await rename(extracted, gpu)
  } finally {
    await rm(stage, { force: true, recursive: true, maxRetries: 3 }).catch(() => {})
  }
}
async function runComfy() {
  if (!win) return
  if (!(await free(paintPort)))
    throw Error(
      '端口 ' +
        paintPort +
        ' 正在使用。请关闭旧版工作台，或用 External-Comfy.cmd 连接你自己的 8188 服务。',
    )
  await extract()
  const out = resolve(root, 'Pictures')
  await mkdir(out, { recursive: true })
  // Only this generated YAML is replaced. Existing user workflows are untouched.
  await writeFile(resolve(runtime, 'framecue.yaml'), modelsYaml)
  log('准备本机绘图服务。请保留此窗口，按 Ctrl+C 可一起退出。')
  const args = comfyFlags(root, paintPort, mode === 'low')
  child = spawn(python, args, { cwd: gpu, windowsHide: true, stdio: ['ignore', 'inherit', 'inherit'] })
  child.on('error', () => log('ComfyUI 无法启动，请检查驱动和微软 VC++ x64 运行库。'))
  child.on('exit', (code) => {
    if (code && code !== 0)
      log('ComfyUI 已退出。请检查 NVIDIA 驱动。可试 Low-VRAM.cmd，文字和搭配仍可用。')
  })
  const status = 'http://127.0.0.1:' + paintPort + '/system_stats'
  for (let i = 0; i < 140; i++) {
    if (child.exitCode !== null || !child.pid) throw Error('绘图引擎没有正常启动。')
    try {
      const res = await fetch(status, { redirect: 'error', signal: AbortSignal.timeout(2000) })
      if (res.ok) {
        const state = await res.json()
        const device = state.devices?.find((x) => x.type === 'cuda')
        if (!device) throw Error('no gpu')
        log('已连接 ' + device.name + ' · ' + (device.vram_total / 1073741824).toFixed(1) + ' GiB')
        log('成图位于 ' + out)
        return
      }
    } catch (e) {
      if (e.message === 'no gpu') {
        stopChild()
        throw Error('ComfyUI 没有检测到 NVIDIA GPU。')
      }
    }
    await wait(650)
  }
  log('ComfyUI 仍在准备。连接就绪后，请在「本地生图」窗口点「重试」。')
}
async function oldCamera(args) {
  const py = resolve(runtime, 'python/python.exe')
  if (light) throw Error('本安装包没有旧版 CPU 试拍模块。')
  const ready = resolve(runtime, 'ready.txt')
  if (!existsSync(ready)) {
    exec(
      py,
      [
        '-I',
        '-m',
        'pip',
        'install',
        '--isolated',
        '--no-index',
        '--only-binary=:all:',
        '--no-compile',
        '--no-warn-script-location',
        '--find-links',
        resolve(runtime, 'wheels'),
        '-r',
        resolve(runtime, 'windows.lock'),
      ],
      service,
      '试拍组件安装失败。',
    )
  }
  exec(
    py,
    [
      '-c',
      'from renderer.model import Camera; import torchvision; from renderer.adapter import check_adapter; from pathlib import Path;check_adapter(Path("garments.safetensors"))',
    ],
    service,
    '试拍组件检查失败，请安装 VC++ x64 运行库。',
  )
  await writeFile(ready, '2.0')
  args.push(
    '--model',
    modelDir,
    '--python',
    py,
    '--device',
    'cpu',
    '--pose',
    '--adapter',
    'garments.safetensors',
    '--phrases',
    'personal.local.json',
  )
}
async function audit(rows) {
  log('FrameCue · 本机检查  ' + new Date().toLocaleString())
  log(
    '操作系统 ' +
      process.platform +
      ' ' +
      process.arch +
      ' · 内存 ' +
      (totalmem() / 1073741824).toFixed(1) +
      ' GiB · Node ' +
      process.version,
  )
  if (hasCards) {
    const count = JSON.parse(await readFile(resolve(service, 'collection/manifest.json'), 'utf8'))
      .recipeBook?.items?.length
    log('本地方案 ' + (count || 0) + ' 套')
  }
  if (win) {
    const exe = join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'nvidia-smi.exe')
    const driver = spawnSync(
      exe,
      ['--query-gpu=name,driver_version,memory.total,memory.free', '--format=csv'],
      { encoding: 'utf8', windowsHide: true },
    )
    log(driver.stdout?.trim() || '没有读取到 NVIDIA 驱动，请用 NVIDIA App 检查更新。')
  }
  const writerReady = await checkWriter()
  const partial = existsSync(gpu) && !gpuFound()
  log('提示词引擎 ' + (writerReady ? '文件正常' : '需要重新解压程序包'))
  log('ComfyUI ' + (partial ? '解压不完整' : gpuFound() ? '已经解压' : '首次执行 Full.cmd 时解压'))
  const bad = []
  for (const row of rows) if (!(await matches(local(root, row.path), row))) bad.push(row.path)
  const issues = []
  if (!writerReady || bad.includes('runtime/7za.exe')) issues.push('运行库不完整，请重新解压程序包。')
  if (partial) issues.push('请将 runtime\\gpu 目录另存后再启动。')
  if (bad.some((name) => name !== 'runtime/7za.exe'))
    issues.push('运行 Download-Models.cmd 补齐模型和绘图组件。')
  if (bad.length) log(bad.join('\n'))
  if (issues.length) throw Error('校验未通过。' + issues.join(''))
  log('校验完成，共 ' + rows.length + ' 个组件或模型文件。性能和显存需要启动后实测。')
}
async function main() {
  if (
    ![
      'studio',
      'compare',
      'verify',
      'full',
      'low',
      'trial',
      'writer',
      'writer4',
      'external',
      'reuse',
      'download',
      'download-writer',
      'upgrade-writer',
    ].includes(mode)
  )
    throw Error('未知启动方式。')
  const core = process.argv.includes('--core')
  if (!['reuse', 'download', 'download-writer', 'upgrade-writer'].includes(mode)) checkInterface(core)
  const groups = groupsFor(mode, light)
  const all = await inventory()
  const rows = all.filter((row) => groups.includes(row.kind))
  if (mode === 'verify') return audit(rows)
  if (mode === 'reuse') {
    const cli = createInterface({ input: process.stdin, output: process.stdout })
    let old
    try {
      old = (await cli.question('把旧版 FrameCue 文件夹拖入此处，按回车复制已校验的模型。\n'))
        .trim()
        .replace(/^"|"$/g, '')
    } finally {
      cli.close()
    }
    if (!old || !existsSync(resolve(old, 'weights')) || resolve(old) === root)
      throw Error('请指定另一个含 weights 子目录的安装位置。')
    await install(
      root,
      rows.filter((r) => r.kind !== 'extractor'),
      { from: resolve(old) },
    )
    return log('旧版文件未变动。接下来可执行 Download-Models.cmd 补齐剩余组件。')
  }
  if (['download', 'download-writer', 'upgrade-writer'].includes(mode)) {
    log('仅下载缺少的组件。网络中断后可再次运行此脚本。')
    await install(root, rows)
    return log(
      '校验完成。下一步运行 ' +
        (mode === 'upgrade-writer' ? 'Full-4B' : mode === 'download-writer' ? 'Writer' : 'Full') +
        '.cmd。',
    )
  }
  if (!(await free(appPort)))
    throw Error('工作台端口 ' + appPort + ' 已占用。请先在原窗口按 Ctrl+C 退出。')
  const args = ['--host', '127.0.0.1', '--port', String(appPort), '--comfy-port', String(paintPort)]
  if (hasCards) args.push('--collection', 'collection')
  if (rows.length) log('正在从本机核验组件，请稍候。')
  const bad = new Set()
  for (const row of rows) {
    if (gpuFound() && (row.kind === 'comfy' || row.kind === 'extractor')) continue
    if (!win && ['paint', 'comfy', 'extractor'].includes(row.kind)) continue
    if (!(await matches(local(root, row.path), row))) bad.add(row.kind)
  }
  const writer = rows.filter((f) => f.kind.startsWith('writer'))
  if (writer.length) {
    if (!(await checkWriter())) log('提示词运行库不完整。请重新解压程序包，当前仍可使用工作台。')
    else if (!bad.has(writer[0].kind)) {
      args.push(
        '--writer',
        wExe,
        '--writer-model',
        local(root, writer.find((f) => !f.path.includes('mmproj')).path),
        '--writer-vision',
        local(root, writer.find((f) => f.path.includes('mmproj')).path),
      )
      log(
        '已配置 Qwen3-VL ' +
          (mode === 'writer4' ? '4B' : '2B') +
          '。在编辑提示词或描述参考图时载入 CPU，空闲时释放。',
      )
    } else
      log(
        '本机提示词模型未就绪。请运行 ' +
          (mode === 'writer4' ? 'Download-4B' : 'Download-Writer') +
          '.cmd。',
      )
  }
  if (mode === 'trial') {
    if (bad.size) throw Error('试拍所需文件不完整，运行 Download-Models.cmd 后再试。')
    await oldCamera(args)
  } else if (['full', 'low', 'writer4'].includes(mode)) {
    if (bad.has('extractor'))
      log('缺少解压组件 runtime\\7za.exe。请重新解压程序包，当前仍可使用工作台。')
    else if (['paint', 'comfy'].some((k) => bad.has(k)))
      log('绘图组件不完整。可运行 Download-Models.cmd 后重试，现先打开创作台。')
    else
      try {
        await runComfy()
      } catch (e) {
        log(e.message, '\n保留创作台与可用的文字功能。')
      }
  }
  const dest = home + (mode === 'compare' ? 'rain/index.html' : core ? 'core.html' : '')
  const server = core ? 'tools/serve-core.mjs' : 'tools/serve.mjs'
  process.chdir(service)
  process.argv = [process.execPath, resolve(service, server), ...args]
  await import('./service/' + server)
  log('本机工作台 ' + dest + '\n按 Ctrl+C 结束服务，关闭浏览器标签页后服务仍会保留。')
  for (let i = 0; i < 40; i++) {
    try {
      const probe = await fetch(home + '?ready=' + randomUUID(), { signal: AbortSignal.timeout(3000) })
      if (probe.ok && (await probe.text()).includes('FrameCue')) {
        if (win)
          spawn(
            join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'rundll32.exe'),
            ['url.dll,FileProtocolHandler', dest],
            { stdio: 'ignore', windowsHide: true },
          ).on('error', () => log('请在浏览器打开 ' + dest))
        return
      }
    } catch {}
    await wait(250)
  }
  log('未自动打开。请在浏览器输入 ' + dest)
}
main().catch((e) => {
  console.error('FrameCue · ' + e.message)
  stopChild()
  process.exitCode = 1
})
