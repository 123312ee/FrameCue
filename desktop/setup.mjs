// Windows portable launcher. Importing this file or checking the installation
// never downloads models or creates shortcuts. launch.mjs owns all services.
import { spawnSync } from 'node:child_process'
import { stat, statfs, readFile } from 'node:fs/promises'
import { totalmem } from 'node:os'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { fileURLToPath } from 'node:url'
import { groupsFor, inventory, local, matches, root } from './components.mjs'

const gib = (bytes) => (bytes / 2 ** 30).toFixed(2) + ' GiB'
const systemFile = (...parts) => join(process.env.SystemRoot || 'C:\\Windows', 'System32', ...parts)
const base = [
  'runtime/node.exe',
  'launch.mjs',
  'components.mjs',
  'binaries.json',
  'Start.cmd',
  'service/tools/serve.mjs',
  'service/renderer/models.lock.json',
  ...[
    'index.html',
    'app.js',
    'app.css',
    'assets/coast.png',
    'assets/atelier.png',
    'vision/pose.task',
    'vision/matte.tflite',
    'vision/objects.tflite',
    'vision/hands.task',
    'vision/vision_wasm_internal.js',
    'vision/vision_wasm_internal.wasm',
  ].map((s) => 'service/dist/' + s),
]
async function bytes(path) {
  const s = await stat(path).catch(() => null)
  return s?.isFile() ? s.size : 0
}

export async function missingFiles(dir) {
  const missing = []
  for (const name of base) if (!(await bytes(join(dir, name)))) missing.push(name)
  return missing
}

export async function portraitCount(dir) {
  const folder = join(dir, 'service/dist/assets/portraits')
  const rows = (await readFile(join(folder, 'index.jsonl'), 'utf8'))
    .split(/\r?\n/)
    .filter((s) => s.trim())
  const seen = new Set()
  let good = 0
  for (const row of rows) {
    const { asset_id: id, files, checksums, bytes: sizes } = JSON.parse(row)
    if (!id || seen.has(id)) continue
    seen.add(id)
    const keys = ['original', 'cutout', 'skeleton', 'action', 'keypoints']
    const names = keys.map((k) => files?.[k])
    if (names.some((n) => !n) || new Set(names).size !== names.length) continue
    const ok = await Promise.all(
      keys.map((k) => matches(local(folder, files[k]), { size: sizes?.[k], sha256: checksums?.[k] })),
    )
    if (ok.every(Boolean)) good++
  }
  return { good, total: rows.length }
}

export async function modelCheck(dir, all, mode) {
  const groups = groupsFor(mode, true)
  const missing = []
  for (const item of all.filter((x) => groups.includes(x.kind))) {
    const path = local(dir, item.path)
    if (!(await matches(path, item))) missing.push(item)
  }
  return {
    size: missing.reduce((sum, item) => sum + (item.member ? 0 : item.size), 0),
    extractor: missing.some((item) => item.member),
    missing,
  }
}

export async function report(dir = root, log = console.log) {
  const missing = await missingFiles(dir)
  log('本机检查 · 仅查看和校验，不联网')
  const disk = await statfs(dir).catch(() => null)
  log('内存 ' + gib(totalmem()) + (disk ? '    当前盘可用 ' + gib(disk.bavail * disk.bsize) : ''))
  if (process.platform === 'win32') {
    const gpu = spawnSync(
      systemFile('nvidia-smi.exe'),
      ['--query-gpu=name,driver_version,memory.total,memory.free', '--format=csv,noheader'],
      { encoding: 'utf8', timeout: 5500, windowsHide: true },
    )
    log(
      gpu.status === 0 && gpu.stdout?.trim()
        ? '显卡、驱动、总显存、空闲显存    ' + gpu.stdout.trim()
        : '未读取到 NVIDIA 信息。普通工作台可用，绘图前请检查驱动。',
    )
    if (dir.length > 56) log('首次解压绘图组件需要较短的路径，请选 D:\\FrameCue 等新目录。')
  }
  if (missing.length) {
    log('请把完整 Windows 包解压到新目录。下列文件缺失或为空\n' + missing.join('\n'))
    return false
  }
  log('工作台关键文件齐全。可用 Start.cmd 离线启动。')
  const ref = await portraitCount(dir).catch(() => null)
  const complete = !!ref && ref.total > 0 && ref.good === ref.total
  if (ref) log('内置实拍五项文件 SHA-256 通过 ' + ref.good + ' / ' + ref.total + ' 组')
  if (!complete) log('内置实拍索引或文件校验未通过。请从原 ZIP 恢复。')
  log('核对可选模型的 SHA-256，大文件需要一些时间…')
  const check = await modelCheck(dir, await inventory(dir), 'download')
  if (check.extractor) log('解压组件 runtime\\7za.exe 缺少或受损，请重新解压 Windows 包。')
  if (check.size) log('选装模型与绘图服务需补齐 ' + gib(check.size) + '。暂不生图或写词可跳过。')
  if (!check.missing.length) log('2B 模型与绘图安装文件的摘要通过。用 Verify.cmd 深查运行库。')
  return complete
}

// All script text is constant. The local path is passed only as the working
// directory. File.Move refuses a colliding destination even after the check.
const linkCommand = [
  "$ErrorActionPreference='Stop'",
  "$dst=[Environment]::GetFolderPath('DesktopDirectory')",
  'if ([string]::IsNullOrEmpty($dst)) { exit 3 }',
  "$target=Join-Path $dst 'FrameCue.lnk'",
  'if (Test-Path -LiteralPath $target) { exit 2 }',
  "$temp=Join-Path $dst (([guid]::NewGuid()).ToString()+'.lnk')",
  '$dir=[Environment]::CurrentDirectory',
  "$start=Join-Path $dir 'Start.cmd'",
  'if (-not (Test-Path -LiteralPath $start -PathType Leaf)) { exit 4 }',
  "try { $link=(New-Object -ComObject WScript.Shell).CreateShortcut($temp); $link.TargetPath=$start; $link.WorkingDirectory=$dir; $link.Description='FrameCue Studio'; $link.Save(); [IO.File]::Move($temp,$target) } finally { if ([IO.File]::Exists($temp)) { [IO.File]::Delete($temp) } }",
].join('; ')

export function addLink(dir, run = spawnSync) {
  const res = run(
    systemFile('WindowsPowerShell', 'v1.0', 'powershell.exe'),
    ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', linkCommand],
    { cwd: dir, timeout: 15000, windowsHide: true, stdio: 'ignore' },
  )
  if (res.status === 2) return '桌面已有 FrameCue 快捷方式，原文件保持不变。'
  if (res.status !== 0) return '未能创建快捷方式。请右键 Start.cmd，选择「发送到 → 桌面快捷方式」。'
  return '已创建桌面 FrameCue 快捷方式，双击将直接打开工作台。'
}

export async function menu(ask, log = console.log, dir = root) {
  log('\n  FrameCue 镜语    Windows 本地工作台')
  for (;;) {
    log('\n  1   打开工作台        回车直接进入，离线可用')
    log('  2   创建桌面快捷方式   指向当前目录的 Start.cmd')
    log('  3   本机检查          工作台、实拍、模型和显存')
    log('  4   低显存启动        适合 8 GB，已装绘图组件时使用')
    log('  5   下载配套模型      2B 写词与本机绘图')
    log('  6   只下载写词模型    Qwen3-VL 2B')
    log('  7   启动写词工作台    CPU 运行')
    log('  0   退出\n')
    const n = (await ask('输入数字后按回车  ')).trim()
    if (n === '0') return
    if (n === '3') {
      await report(dir, log)
      continue
    }
    if (!['', '1', '2', '4', '5', '6', '7'].includes(n)) {
      log('请选择菜单里的数字。')
      continue
    }
    if ((await missingFiles(dir)).length) {
      log('工作台文件不全。选 3 查看缺少的文件，或把整个 ZIP 解压到新目录。')
      continue
    }
    if (n === '2') {
      log(process.platform === 'win32' ? addLink(dir) : '桌面快捷方式仅在 Windows 上提供。')
      continue
    }
    if (n === '5' || n === '6') {
      const mode = n === '5' ? 'download' : 'download-writer'
      log('正在核对已有文件…')
      const check = await modelCheck(dir, await inventory(dir), mode)
      if (check.extractor) {
        log('解压组件缺失或损坏，请重新解压完整程序。')
        continue
      }
      if (!check.size) {
        log('已核验，所选模型文件已齐全。')
        continue
      }
      log('将从 ' + (n === '5' ? 'GitHub 和 ' : '') + 'Hugging Face 下载约 ' + gib(check.size) + '。')
      log('下载目标为本机当前目录。已有同名且摘要不同的文件会先保留备份。')
      if (n === '5') log('建议为模型、展开文件和后续出图预留 35 GB。旧安装可先用 Import-Models.cmd。')
      if ((await ask('按 Y 并回车开始，其他输入返回  ')).trim().toUpperCase() === 'Y') return mode
      continue
    }
    log('请保持此窗口打开。按 Ctrl+C 停止工作台。')
    return n === '4' ? 'low' : n === '7' ? 'writer' : 'studio'
  }
}

async function run() {
  if (process.argv[2] === '--check') {
    if (!(await report())) process.exitCode = 1
    return
  }
  const cli = createInterface({ input: process.stdin, output: process.stdout })
  let mode
  try {
    mode = await menu((text) => cli.question(text))
  } finally {
    cli.close()
  }
  if (!mode) return
  if (mode.startsWith('download') && process.stdin.isTTY) {
    process.once('beforeExit', (code) => {
      if (code) return
      console.log('下次请双击 ' + (mode === 'download' ? 'Low-VRAM.cmd' : 'Writer.cmd') + '。')
      const done = createInterface({ input: process.stdin, output: process.stdout })
      done.question('按回车退出  ').finally(() => done.close())
    })
  }
  process.argv = [process.execPath, join(root, 'launch.mjs'), mode]
  await import('./launch.mjs')
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  run().catch((e) => {
    console.error('FrameCue · ' + e.message)
    process.exitCode = 1
  })
}
