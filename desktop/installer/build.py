"""Build only from a known Windows release. Never repack an in-use installation."""

import argparse
import hashlib
import json
import shutil
import subprocess
import tempfile
from pathlib import Path, PurePosixPath

HERE = Path(__file__).resolve().parent


def prepare(source, destination):
    source = source.resolve(strict=True)
    entries = json.loads((HERE / "hashes.json").read_bytes())
    if len(entries) != 448:
        raise ValueError("Incomplete distribution manifest")
    # Copy only the allowlist into a fresh staging area. Runtime downloads and
    # personal folders beside the editor must not be picked up by File /r.
    for name, expected in entries.items():
        relative = PurePosixPath(name)
        if (
            relative.is_absolute()
            or ".." in relative.parts
            or "\\" in name
            or ":" in name
        ):
            raise ValueError(name)
        path = source / relative
        if not path.resolve(strict=True).is_relative_to(source) or not path.is_file():
            raise ValueError(name)
        out = destination / relative
        out.parent.mkdir(parents=True, exist_ok=True)
        with path.open("rb") as src, out.open("xb") as dst:
            shutil.copyfileobj(src, dst)
        with out.open("rb") as data:
            if hashlib.file_digest(data, "sha256").hexdigest() != expected:
                raise ValueError("SHA-256 mismatch: " + name)
    print("Verified", len(entries), "release files", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path, help="directory containing Start.cmd")
    parser.add_argument(
        "output", type=Path, nargs="?", help="new .exe path, omit for validation only"
    )
    parser.add_argument("--makensis", default="makensis")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(prefix="framecue-win-") as work:
        payload = Path(work) / "payload"
        prepare(args.folder, payload)
        if not args.output:
            return
        if args.output.exists() or args.output.suffix.lower() != ".exe":
            parser.error("Choose a new .exe filename")
        exe = Path(work) / "FrameCue-Setup-x64.exe"
        subprocess.run(
            [
                args.makensis,
                "-INPUTCHARSET",
                "UTF8",
                f"-DOUTPUT={exe}",
                f"-DPAYLOAD={payload}",
                f"-DCHECKER={HERE / 'check.cjs'}",
                f"-DHASHES={HERE / 'hashes.json'}",
                str(HERE / "FrameCue.nsi"),
            ],
            check=True,
        )
        with exe.open("rb") as src, args.output.open("xb") as dst:
            shutil.copyfileobj(src, dst)
        with args.output.open("rb") as data:
            print(hashlib.file_digest(data, "sha256").hexdigest(), args.output.name)


if __name__ == "__main__":
    main()
