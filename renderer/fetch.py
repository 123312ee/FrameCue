"""Explicit, hash-checked model installer. Never invoked by the web server."""

import argparse
import hashlib
import json
import os
import shutil
import ssl
import sys
import tempfile
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent
INDEX = json.loads((ROOT / "models.lock.json").read_text("utf-8"))
DEFAULT = ROOT.parent / ".cache" / "renderer"


def items(directory, pose=False):
    for repo in INDEX:
        if not pose and repo["folder"] == "control":
            continue
        for f in repo["files"]:
            path = directory / repo["folder"] / f["name"]
            url = f"https://huggingface.co/{repo['repo']}/resolve/{repo['revision']}/{f['name']}"
            yield path, url, f


def matches(path, f):
    if not path.is_file() or path.stat().st_size != f["size"]:
        return False
    with path.open("rb") as data:
        return hashlib.file_digest(data, "sha256").hexdigest() == f["sha256"]


def verify(directory, pose=False):
    for path, _, f in items(directory, pose):
        if not matches(path, f):
            raise RuntimeError(
                f"Missing or invalid weight file: {path}. Run python -m renderer.fetch"
            )


def install(directory, pose=False):
    needed = [(p, u, f) for p, u, f in items(directory, pose) if not matches(p, f)]
    directory.mkdir(exist_ok=True, parents=True)
    if sum(f["size"] for _, _, f in needed) > shutil.disk_usage(directory).free:
        raise RuntimeError("Not enough free disk space")
    for path, url, f in needed:
        path.parent.mkdir(exist_ok=True, parents=True)
        print(f"{path.relative_to(directory)} ({f['size']:,} bytes)", flush=True)
        # A partial or corrupt download must never replace a trusted checkpoint.
        handle, name = tempfile.mkstemp(dir=path.parent, prefix=".part-")
        temp = Path(name)
        try:
            with (
                os.fdopen(handle, "wb") as out,
                urllib.request.urlopen(
                    url, timeout=120, context=ssl.create_default_context()
                ) as src,
            ):
                if not src.geturl().startswith("https://"):
                    raise RuntimeError("Insecure redirect")
                while block := src.read(1024 * 1024):
                    if out.tell() + len(block) > f["size"]:
                        raise RuntimeError("Unexpected download size")
                    out.write(block)
            if not matches(temp, f):
                raise RuntimeError(f"Checksum failed for {path}")
            temp.replace(path)
        finally:
            temp.unlink(missing_ok=True)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--output", type=Path, default=DEFAULT)
    cli.add_argument("--pose", action="store_true", help="Include OpenPose ControlNet")
    cli.add_argument(
        "--verify",
        action="store_true",
        help="Only check existing files, without networking",
    )
    cli.add_argument(
        "--list",
        action="store_true",
        help="Show size, sources and licenses, without networking",
    )
    args = cli.parse_args()
    destination = args.output.expanduser().resolve()
    if args.list:
        for entry in INDEX:
            if entry["folder"] != "control" or args.pose:
                print(
                    entry["license"],
                    "https://huggingface.co/"
                    + entry["repo"]
                    + "/tree/"
                    + entry["revision"],
                )
        print(f"{sum(i['size'] for _, _, i in items(destination, args.pose)):,} bytes")
        return
    if destination.is_relative_to((ROOT.parent / "dist").resolve()):
        cli.error("Model files must be kept outside the public directory.")
    if args.verify:
        verify(destination, args.pose)
    else:
        install(destination, args.pose)
    print("Verified", destination)


if __name__ == "__main__":
    try:
        main()
    except (RuntimeError, OSError) as error:
        print(str(error), file=sys.stderr)
        raise SystemExit(1)
