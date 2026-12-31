"""Build the public Windows front end from a clean npm build using Python 3.11+.

--core-only creates a separate 2.1 upgrade ZIP and prints its SHA-256.
Optional --base checks a 2.0 layout for missing paths and collisions without
copying any files from it. No personal library or generation models are bundled.
"""

import argparse
import hashlib
import json
import os
import subprocess
from pathlib import Path
from shutil import copyfile, copytree
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent.parent
VERSION = "node-v22.24.0-win-x64"
NODE_HASH = "4263b6f719b291ceec663d4416100e745429f3981e76eb97d362409e635e3366"
ALLOWED = {
    "7z2606-src.tar.xz": "a4e374c8f864f51df48c2cfd0e1413ec3b2ea030deae852d6a655402ebb61ac4",
    "ComfyUI-0.50.0-source.tar.gz": "c191c43fdf60f40005f546c9a7c4e140a576fc6e655269049ab58264eaba80cb",
}
COMMANDS = {
    "Start": "studio",
    "Full": "full",
    "Low-VRAM": "low",
    "Writer": "writer",
    "Full-4B": "writer4",
    "External-Comfy": "external",
    "Download-Writer": "download-writer",
    "Download-Models": "download",
    "Download-4B": "upgrade-writer",
    "Import-Models": "reuse",
    "Verify": "verify",
}
GPU_COMMANDS = {"Test-GPU": 1, "Test-GPU-20": 20}


def digest(file):
    with file.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def checked(file, expected):
    if digest(file) != expected:
        raise ValueError("SHA-256 mismatch: " + file.name)
    return file


def command(root, name, action, pause=False):
    lines = [
        "@echo off",
        "setlocal",
        "chcp 65001 >nul",
        'cd /d "%~dp0" || exit /b 1',
        'if not exist "runtime\\node.exe" (',
        " echo Please extract the entire ZIP before starting FrameCue.",
        " pause",
        " exit /b 1",
        ")",
        '"runtime\\node.exe" ' + action,
        'set "EXIT_STATUS=%ERRORLEVEL%"',
        'if not "%EXIT_STATUS%"=="0" (',
        " echo FrameCue returned an error. Check messages above.",
        " pause",
        ")",
        *(['if "%EXIT_STATUS%"=="0" pause'] if pause else []),
        "exit /b %EXIT_STATUS%",
        "",
    ]
    (root / (name + ".cmd")).write_bytes("\r\n".join(lines).encode("ascii"))


def add_portrait_downloader(service):
    """Ship only the existing verified pack client and its pinned dependencies."""
    photo = service / "tools/portraits"
    photo.mkdir(parents=True, exist_ok=True)
    for name in ("install.mjs", "distribute.mjs", "selection.json", "packs.json", "picks.json", "review.json"):
        copyfile(ROOT / "tools/portraits" / name, photo / name)
    # Keep the portable directory independent of a local Node installation.
    # The fflate MIT notice also ships in service/dist/licenses/Fflate.txt.
    client = (ROOT / "tools/portraits/download.mjs").read_text("utf8")
    dependency = "from 'fflate'"
    if client.count(dependency) != 1:
        raise ValueError("Check portrait downloader dependencies")
    (photo / "download.mjs").write_text(
        client.replace(dependency, "from './fflate.mjs'"), encoding="utf8", newline="\n"
    )
    copyfile(ROOT / "node_modules/fflate/esm/index.mjs", photo / "fflate.mjs")
    (service / "src").mkdir(exist_ok=True)
    for name in ("portrait-search.mjs", "portrait-collections.json", "portrait-lineup.json"):
        copyfile(ROOT / "src" / name, service / "src" / name)


def assemble(src, dest):
    data = json.loads((ROOT / "desktop/binaries.json").read_text("utf8"))
    deps = {meta["kind"]: meta for meta in data}
    node = checked(src / (VERSION + ".zip"), NODE_HASH)
    server = checked(src / Path(deps["llama"]["path"]).name, deps["llama"]["sha256"])
    extractor = checked(src / "7za.exe", deps["extractor"]["sha256"])
    for key, checksum in ALLOWED.items():
        checked(src / key, checksum)
    notices = [*ALLOWED, "llama-LICENSE.txt", "7zip-LICENSE.txt", "ComfyUI-LICENSE.txt"]
    for file in notices:
        if not (src / file).is_file():
            raise ValueError("No " + file)
    # Build to a fresh directory outside the working tree. Existing installations
    # can have modified assets or workflows and are never overwritten.
    if dest.is_relative_to(ROOT) or dest.exists():
        raise ValueError("Choose a new output directory outside the repository")
    if not (ROOT / "dist/app.js").is_file() or (ROOT / "dist/collection").exists():
        raise ValueError("Run npm run build before packaging")
    runtime = dest / "runtime"
    license_dir = runtime / "notices"
    writer = runtime / "writer"
    service = dest / "service"
    tools = service / "tools"
    for path in [license_dir, writer, tools, service / "renderer"]:
        path.mkdir(parents=True)
    add_portrait_downloader(service)
    for file in ["components.mjs", "launch.mjs", "binaries.json", "setup.mjs", "FrameCue.cmd", "README-Windows.md"]:
        copyfile(ROOT / "desktop" / file, dest / file)
    for file in notices:
        copyfile(src / file, license_dir / file)
    copyfile(ROOT / "licenses/Apache-2.0.txt", license_dir / "Qwen-Apache-2.0.txt")
    copyfile(ROOT / "desktop/NOTICES.md", license_dir / "README.md")
    guide = (ROOT / "desktop/README-zh.txt").read_text("utf8")
    (dest / "先读我.txt").write_text(guide, encoding="utf-8-sig", newline="\r\n")
    copyfile(ROOT / "docs/device-check.html", dest / "Device-Check.html")
    fitting = (ROOT / "docs/fitting-room.md").read_text("utf8")
    fitting = fitting.split("### 在开发环境重复验证", 1)[0].rstrip() + "\n"
    fitting = fitting.replace("[本机生成与控制图](comfy.md)", "同目录的 `先读我.txt`")
    fitting = fitting.replace("[实拍说明](portraits.md)", "同目录的 `先读我.txt`")
    (dest / "Fitting-Room.md").write_text(fitting, encoding="utf-8-sig", newline="\r\n")
    copyfile(extractor, runtime / "7za.exe")
    with ZipFile(node) as archive:
        (runtime / "node.exe").write_bytes(archive.read(VERSION + "/node.exe"))
        (license_dir / "Node-LICENSE.txt").write_bytes(
            archive.read(VERSION + "/LICENSE")
        )
    lock = []
    with ZipFile(server) as archive:
        for name in archive.namelist():
            if not (
                name.endswith(".dll")
                or name == "llama-server.exe"
                or name.startswith("LICENSE")
            ):
                continue
            if Path(name).name != name or "\\" in name or ":" in name:
                raise ValueError("Unexpected server archive layout")
            f = writer / name
            f.write_bytes(archive.read(name))
            lock.append({"name": name, "size": f.stat().st_size, "sha256": digest(f)})
    for item in [
        "llama-server.exe",
        "llama-server-impl.dll",
        "ggml.dll",
        "llama.dll",
        "mtmd.dll",
    ]:
        if not (writer / item).is_file():
            raise ValueError("Missing " + item)
    (runtime / "writer-lock.json").write_text(json.dumps(lock, indent=2) + "\n", "utf8")
    copytree(ROOT / "dist", service / "dist")
    copyfile(ROOT / "renderer/models.lock.json", service / "renderer/models.lock.json")
    for name in [
        "serve",
        "collection-files",
        "writer",
        "comfy-check",
        "gpu-monitor",
        "comfy-server",
        "comfy-flow",
    ]:
        copyfile(ROOT / "tools" / (name + ".mjs"), tools / (name + ".mjs"))
    for name, mode in COMMANDS.items():
        command(
            dest,
            name,
            '"launch.mjs" ' + mode,
            name.startswith(("Verify", "Download", "Import")),
        )
    measurement_commands(dest)
    for name, count in GPU_COMMANDS.items():
        command(
            dest,
            name,
            '"service\\tools\\comfy-check.mjs" --port 17382 --count '
            + str(count)
            + ' > "'
            + name
            + '-result.json" && type "'
            + name
            + '-result.json"',
            True,
        )


# New public files in 2.1, relative to the unmodified 2.0 Windows release.
# Match exact filenames. Local builds can contain private figures and user albums.
CORE_ART = [
    "evening-looks",
    "evening-poses",
    "faces-core",
    "new-looks",
    "visual-build",
    "visual-mood",
    *(f"{part}-core-{n}" for part in ("hair", "hands", "poses") for n in range(2)),
    *(f"{part}-sheet-{n}" for part in ("light", "place") for n in range(6)),
]
# Release pins: only the 24 approved sets and their published credits. The
# index itself pins all 120 original/layer files by size and SHA-256.
PORTRAIT_INDEX = "1deaeb7be3a55ecc49624cf7626179d9c9f94180c37ca53d6cfb51d41a84d3c3"
PORTRAIT_CREDITS = "552c3b55fe729cef8afa3f68d7e8edd4083957337cc180f13e257eba20d4f574"
MATTE = "c6748b1253a99067ef71f7e26ca71096cd449baefa8f101900ea23016507e0e0"
CORE_README = r"""FrameCue 2.1 · 公开版并行升级包

需要已完整解压的 FrameCue 2.0 Windows x64。先导出旧版方案备份，在旧窗口按 Ctrl+C 关闭服务。
若使用双包版，请先把 FrameCue-Windows-ui.zip 和 FrameCue-Windows-kit.zip 解压到同一位置，合并 FrameCue 目录。
把本包解压到有 Full.cmd、runtime 和 service 的目录，确认 Core-Start.cmd 和 Full.cmd 在同一层。
只增加文件。如果系统提示替换已有文件，请先取消，备份旧目录后用干净的 2.0 目录重试。

双击 Core-Start.cmd 直接搭配。浏览器未打开时访问 http://127.0.0.1:17382/core.html
需要本机模型时用 Core.cmd，显存紧张时用 Core-Low-VRAM.cmd。
需要检查配套模型和运行库时用 Core-Verify.cmd。只使用工作台无需安装绘图模型。
可选的显存检查适用于安装了 NVIDIA 驱动的本机。先运行 Core-Monitor-GPU.cmd，
再点「按当前编辑试拍」做测试，导出用时记录。停止采样后用 Core-Compare-GPU.cmd 对照两份文件。
采样覆盖整张显卡，会受到其他程序影响。用时含等待和取图，不包含编辑提示词的时间。
只启动写词服务用 Core-Writer.cmd，连接已有 ComfyUI 用 Core-External-Comfy.cmd。
在原浏览器的「我的方案」中选择「导入旧版记录」，核对后另存新版备份。
返回旧版时在新版启动窗口按 Ctrl+C，再运行原来的 Start.cmd 或 Full.cmd。两版共用端口。

模板详情可选「按此模板试拍」或导出姿态包。在试拍页载入原版模板姿态包，可直接使用模板英文标签。手动编辑后可另用本机写词服务。
打开 #001，锁住人物后单换一件上衣。「原参考」看选中时的样片，「3D」看当前构图。可选 GLB 仅在本机加载，写实样例待验。
本包不含个人图库、账户密钥和生成模型，沿用原目录已有的运行库、素材与本机模型。
在「真人动作参考」搜索时只读内置目录。点「打开本张」从 GitHub 下载所选公开照片和配套文件。
在精选搜 #029 看短发侧望。用「导出清单」保存当前照片编号，「退出清单」可返回首选。「已移出」和「已隐藏」均保留文件。
单个写真包可点「打开 ZIP」直接载入。多包先解压再选「本机目录」。
需要保留拍摄角度时点「用原片姿态」。想改关节时点「拟合到 3D」，并核对双脚支点和遮挡。
成人专区独立保存，离开前请主动保存。年龄确认与内容分区不提供密码保护。
24 套公开摄影及配套文件各按原许可分发，请保留逐图作者、来源、改动与许可说明。
详见 service\dist\core\portraits\ATTRIBUTION.md、index.jsonl 及 service\dist\Core-NOTICE.md。
新增的浏览器分割组件为 Google MediaPipe SelfieMulticlass 256×256，采用 Apache-2.0 许可。
"""


def public_bytes(path, checksum=None):
    """Read a specific ordinary file only. Never follow a linked parent or file."""
    if path.resolve(strict=True) != path or not path.is_file():
        raise ValueError("Expected an ordinary public build file: " + str(path))
    data = path.read_bytes()
    if checksum and hashlib.sha256(data).hexdigest() != checksum:
        raise ValueError("SHA-256 mismatch: " + path.name)
    return data


def browser_bundle():
    # Use the exact same esbuild settings as npm run build, without ever
    # rebuilding dist or relying on marker strings in a prebuilt app.js.
    return subprocess.check_output(
        [
            "node",
            "--input-type=module",
            "-e",
            "import { browserBundle } from './tools/browser-bundle.mjs';"
            "process.stdout.write(await browserBundle())",
        ],
        cwd=ROOT,
    )


def swap(data, old, new, count=1):
    if data.count(old) != count:
        raise ValueError("Check the 2.1 upgrade path: " + old.decode())
    return data.replace(old, new)


def core_photos(dist):
    base = dist / "assets/portraits"
    index = public_bytes(base / "index.jsonl", PORTRAIT_INDEX)
    credits = public_bytes(base / "ATTRIBUTION.md", PORTRAIT_CREDITS)
    rows = [json.loads(line) for line in index.splitlines()]
    if len(rows) != 24 or any(row["status"] != "accepted" for row in rows):
        raise ValueError("Expected the 24 approved public portrait sets")
    target = "service/dist/core/portraits/"
    yield target + "ATTRIBUTION.md", credits
    yield target + "index.jsonl", index
    for row in rows:
        for part in ("original", "cutout", "skeleton", "keypoints", "action"):
            name = row["files"][part]
            # The locked index is also the path allow-list. Do not enumerate
            # this folder: a local installation can have unrelated files.
            data = public_bytes(base / name, row["checksums"][part])
            if len(data) != row["bytes"][part]:
                raise ValueError("Unexpected file length: " + name)
            yield target + name, data


def measurement_commands(folder, upgrade=False):
    prefix, suffix = ("Core-", "-core") if upgrade else ("", "")
    script = rf'"service\tools\gpu-monitor{suffix}.mjs"'
    names = []
    for label, args in (("Monitor-GPU", ""), ("Compare-GPU", " --join")):
        name = prefix + label
        command(folder, name, script + args, True)
        names.append(name)
    return names


def core_files():
    dist = ROOT / "dist"
    if (dist / "collection").exists() or (dist / "photo-credits.txt").exists():
        raise ValueError("Use a clean public build from npm run build")
    html = public_bytes(dist / "index.html")
    css = public_bytes(dist / "app.css")
    js = public_bytes(dist / "app.js")
    if (
        html != public_bytes(ROOT / "src/index.html")
        or css != public_bytes(ROOT / "src/style.css")
        or js != browser_bundle()
    ):
        raise ValueError("Stale or modified application. Run npm run build first")
    html = swap(html, b"./app.css", b"./core.css")
    html = swap(html, b"./app.js", b"./core.js")
    js = swap(js, b"./assets/portraits/", b"./core/portraits/")
    server = public_bytes(ROOT / "tools/serve.mjs")
    server = swap(server, b"index.html", b"core.html", 2)
    server = swap(server, b"./writer.mjs", b"./writer-core.mjs")
    server = swap(server, b"./comfy-server.mjs", b"./comfy-server-core.mjs")
    bridge = public_bytes(ROOT / "tools/comfy-server.mjs")
    bridge = swap(bridge, b"./comfy-flow.mjs", b"./comfy-flow-core.mjs")
    with TemporaryDirectory() as tmp:
        folder = Path(tmp).resolve()
        for key in ("Full", "Start", "Low-VRAM", "External-Comfy", "Writer", "Verify"):
            name = "Core" if key == "Full" else "Core-" + key
            command(folder, name, '"launch-core.mjs" ' + COMMANDS[key] + " --core", key == "Verify")
            yield name + ".cmd", (folder / (name + ".cmd")).read_bytes()
        for name in measurement_commands(folder, True):
            yield name + ".cmd", (folder / (name + ".cmd")).read_bytes()
    yield "service/tools/gpu-monitor-core.mjs", public_bytes(ROOT / "tools/gpu-monitor.mjs")
    yield "Core-Readme.txt", CORE_README.replace("\n", "\r\n").encode("utf-8-sig")
    yield "launch-core.mjs", public_bytes(ROOT / "desktop/launch.mjs")
    yield "service/tools/serve-core.mjs", server
    yield "service/tools/writer-core.mjs", public_bytes(ROOT / "tools/writer.mjs")
    yield "service/tools/comfy-server-core.mjs", bridge
    yield (
        "service/tools/comfy-flow-core.mjs",
        public_bytes(ROOT / "tools/comfy-flow.mjs"),
    )
    yield "service/dist/core.html", html
    yield "service/dist/core.css", css
    yield "service/dist/core.js", js
    notice = public_bytes(ROOT / "NOTICE.md").replace(
        b"assets/portraits/", b"core/portraits/"
    )
    notice += (
        b"\n## Windows 2.1 upgrade\n\n"
        b"vision/matte.tflite is the unmodified Google MediaPipe SelfieMulticlass "
        b"256x256 float32 v1 image segmenter. [Apache-2.0](core/licenses/Apache-2.0.txt). "
        b"[Model card](https://huggingface.co/litert-community/"
        b"MediaPipe-ImageSegmenter-Selfie-Multiclass).\n"
    )
    yield "service/dist/Core-NOTICE.md", notice
    yield "service/dist/core/LICENSE", public_bytes(ROOT / "LICENSE")
    for license_name in ("Apache-2.0.txt", "Fflate.txt", "Lucide.txt", "Three.txt"):
        yield (
            "service/dist/core/licenses/" + license_name,
            public_bytes(ROOT / "licenses" / license_name),
        )
    yield (
        "service/dist/vision/matte.tflite",
        public_bytes(dist / "vision/matte.tflite", MATTE),
    )
    for stem in sorted(CORE_ART):
        name = "assets/" + stem + ".webp"
        data = public_bytes(dist / name)
        if data != public_bytes(ROOT / name):
            raise ValueError("Stale or modified artwork: " + name)
        yield "service/dist/" + name, data
    yield from core_photos(dist)


def core_zip(destination, base=None):
    """Create a reproducible side-by-side update. Never read files from an old installation."""
    destination = destination.parent.resolve() / destination.name
    if destination.is_relative_to(ROOT):
        raise ValueError("Choose a new output ZIP outside the repository")
    if base is not None:
        base = base.resolve()
        for name in (
            "Full.cmd",
            "Start.cmd",
            "runtime/node.exe",
            "components.mjs",
            "binaries.json",
            "service/dist/index.html",
            "service/dist/app.js",
            "service/dist/app.css",
            "service/tools/collection-files.mjs",
            "service/renderer/models.lock.json",
        ):
            if not (base / name).is_file() or not (base / name).stat().st_size:
                raise ValueError("Missing 2.0 prerequisite: " + name)
        if destination.is_relative_to(base):
            raise ValueError("Keep the output ZIP outside the old installation")
    # Reserve a new path exclusively. Remove only our own partial archive if
    # a later file, license, or collision check fails.
    output = destination.open("xb")
    try:
        with output, ZipFile(output, "w") as out:
            used = set()
            for name, data in core_files():
                if name.casefold() in used:
                    raise ValueError("Duplicate upgrade path: " + name)
                used.add(name.casefold())
                if base and ((base / name).exists() or (base / name).is_symlink()):
                    raise ValueError("Would overwrite an existing 2.0 file: " + name)
                # Fixed timestamps and attributes keep ZIPs independent of the
                # checkout, build time, and host platform.
                info = ZipInfo(name)
                info.create_system = 3
                info.external_attr = 0o100644 << 16
                out.writestr(info, data, compress_type=ZIP_DEFLATED, compresslevel=6)
    except BaseException:
        destination.unlink(missing_ok=True)
        raise


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--core-only",
        action="store_true",
        help="Build a side-by-side ZIP for an existing 2.0 installation",
    )
    parser.add_argument(
        "--base",
        type=Path,
        help="Check the layout of this extracted 2.0 directory and reject path conflicts",
    )
    parser.add_argument("dependencies", type=Path, nargs="?")
    parser.add_argument("destination", type=Path)
    args = parser.parse_args()
    os.umask(0o077)
    if args.core_only:
        if args.dependencies:
            parser.error("Use --core-only with only the output ZIP path")
        core_zip(args.destination, args.base)
        print(digest(args.destination) + "  " + args.destination.name)
    else:
        if args.base:
            parser.error("--base only applies to --core-only")
        if not args.dependencies:
            parser.error("Specify dependencies and destination for a full build")
        assemble(args.dependencies.resolve(), args.destination.resolve())
