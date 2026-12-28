"""Start the local FrameCue studio with the Python environment used for this command."""

import argparse
import os
import shutil
import sys
from pathlib import Path

from .adapter import check_adapter
from .fetch import DEFAULT, ROOT, items
from .prompt import phrases


def command(args):
    node = shutil.which("node")
    if not node:
        raise ValueError("Node.js 22.14 or later is required.")
    if not (ROOT.parent / "dist" / "index.html").is_file():
        raise ValueError("Run npm ci and npm run build first.")
    model = args.model.expanduser().resolve()
    if not 1 <= args.port <= 65535 or not 1 <= args.threads <= 64:
        raise ValueError("Use a port in 1..65535 and a thread count in 1..64.")
    missing = [
        path
        for path, _, meta in items(model, args.pose)
        if not path.is_file() or path.stat().st_size != meta["size"]
    ]
    if missing:
        flag = " --pose" if args.pose else ""
        raise ValueError(
            f"Missing or incomplete model files. Run python -m renderer.fetch{flag} --output {model}"
        )
    # The worker validates all SHA-256 digests before loading either pipeline.
    cmd = [
        node,
        str(ROOT.parent / "tools" / "serve.mjs"),
        "--host",
        "127.0.0.1",
        "--port",
        str(args.port),
        "--model",
        str(model),
        "--python",
        sys.executable,
        "--device",
        args.device,
        "--threads",
        str(args.threads),
    ]
    if args.pose:
        cmd.append("--pose")
    if not args.lazy:
        cmd.append("--warm")
    for flag in ("adapter", "collection", "phrases"):
        value = getattr(args, flag)
        if not value:
            continue
        path = value.expanduser().resolve()
        if path.is_relative_to((ROOT.parent / "dist").resolve()):
            raise ValueError(
                "Keep weights and collections outside the web distribution."
            )
        if flag == "collection":
            if not (path / "manifest.json").is_file():
                raise ValueError("Expected an unpacked collection with manifest.json")
        elif not path.is_file():
            raise ValueError(f"Missing {flag} file.")
        if flag == "adapter":
            check_adapter(path)
        cmd.extend(["--" + flag, str(path)])
    phrases(args.phrases.expanduser().resolve() if args.phrases else None)
    return cmd


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", type=Path, default=DEFAULT)
    parser.add_argument(
        "--adapter", type=Path, help="FrameCue garment weights from renderer.train"
    )
    parser.add_argument(
        "--pose", action="store_true", help="Enable ControlNet pose guidance"
    )
    parser.add_argument(
        "--lazy", action="store_true", help="Load on first request instead of startup"
    )
    parser.add_argument("--device", choices=("cpu", "cuda"), default="cpu")
    parser.add_argument("--port", type=int, default=3000)
    parser.add_argument("--threads", type=int, default=4)
    parser.add_argument("--collection", type=Path)
    parser.add_argument("--phrases", type=Path)
    args = parser.parse_args()
    try:
        cmd = command(args)
        os.execv(cmd[0], cmd)
    except (ValueError, OSError) as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
