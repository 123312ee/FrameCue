"""Build the light, public, offline-capable Windows front end from local inputs.
No user directory, environment file, model weights or prior build is searched.
Requires Python 3.11+, a clean npm build, and the files in docs/windows.md.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
from shutil import copyfile, copytree
from zipfile import ZipFile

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
    for file in ["components.mjs", "launch.mjs", "binaries.json"]:
        copyfile(ROOT / "desktop" / file, dest / file)
    for file in notices:
        copyfile(src / file, license_dir / file)
    copyfile(ROOT / "licenses/Apache-2.0.txt", license_dir / "Qwen-Apache-2.0.txt")
    copyfile(ROOT / "desktop/NOTICES.md", license_dir / "README.md")
    copyfile(ROOT / "desktop/README-zh.txt", dest / "先读我.txt")
    copyfile(extractor, runtime / "7za.exe")
    with ZipFile(node) as archive:
        (runtime / "node.exe").write_bytes(archive.read(VERSION + "/node.exe"))
        (license_dir / "Node-LICENSE.txt").write_bytes(archive.read(VERSION + "/LICENSE"))
    lock = []
    with ZipFile(server) as archive:
        for name in archive.namelist():
            if not (name.endswith(".dll") or name == "llama-server.exe" or name.startswith("LICENSE")):
                continue
            if Path(name).name != name or "\\" in name or ":" in name:
                raise ValueError("Unexpected server archive layout")
            f = writer / name
            f.write_bytes(archive.read(name))
            lock.append({"name": name, "size": f.stat().st_size, "sha256": digest(f)})
    for item in ["llama-server.exe", "llama-server-impl.dll", "ggml.dll", "llama.dll", "mtmd.dll"]:
        if not (writer / item).is_file():
            raise ValueError("Missing " + item)
    (runtime / "writer-lock.json").write_text(json.dumps(lock, indent=2) + "\n", "utf8")
    copytree(ROOT / "dist", service / "dist")
    copyfile(ROOT / "renderer/models.lock.json", service / "renderer/models.lock.json")
    for name in ["serve", "collection-files", "writer", "comfy-check", "comfy-server", "comfy-flow"]:
        copyfile(ROOT / "tools" / (name + ".mjs"), tools / (name + ".mjs"))
    for name, mode in COMMANDS.items():
        command(dest, name, '"launch.mjs" ' + mode, name.startswith(("Verify", "Download", "Import")))
    for name, count in GPU_COMMANDS.items():
        command(dest, name, '"service\\tools\\comfy-check.mjs" --port 17382 --count ' +
                str(count) + ' > "' + name + '-result.json" && type "' + name + '-result.json"', True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dependencies", type=Path)
    parser.add_argument("destination", type=Path)
    args = parser.parse_args()
    os.umask(0o077)
    assemble(args.dependencies.resolve(), args.destination.resolve())
