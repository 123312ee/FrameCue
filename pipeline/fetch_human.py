"""Recreate or audit the pinned #001 development inputs, without Blender.

Usage: python fetch_human.py [--verify] [--dest PATH] [--groups base shape ...]
Existing files must match the manifest. There is no overwrite switch.
"""
from __future__ import annotations

import argparse
import concurrent.futures
import hashlib
import json
from pathlib import Path
import struct
import sys
import urllib.error
import urllib.request
import zipfile
import zlib

HERE = Path(__file__).resolve().parent
INDEX = json.loads((HERE / "human-sources.json").read_text(encoding="utf-8"))


def get(url, limit, part=None):
    """Fail closed if the server cannot return the requested byte range."""
    if not url.startswith("https://"):
        raise ValueError("Expected a public HTTPS address")
    headers = {"Accept-Encoding": "identity", "User-Agent": "FrameCue-asset-builder/1"}
    if part:
        start, end, total = part
        headers["Range"] = f"bytes={start}-{end}"
    req = urllib.request.Request(url, headers=headers)
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=45) as reply:
                if not reply.geturl().startswith("https://"):
                    raise ValueError("Insecure redirect")
                if part and (reply.status != 206 or reply.getheader("Content-Range") !=
                             f"bytes {start}-{end}/{total}"):
                    raise ValueError("Expected a byte range. Supply --system-zip for a local ZIP.")
                content = reply.read(limit + 1)
                if len(content) != limit:
                    raise ValueError(f"Expected {limit} bytes but got {len(content)}")
                return content
        except urllib.error.HTTPError as err:
            if err.code not in (408, 502, 503, 504) or attempt == 2:
                raise
        except (TimeoutError, urllib.error.URLError):
            if attempt == 2:
                raise


def zip_member(source, item):
    """Read a single pinned deflate member. Validate its local header and CRC."""
    start, end = item["header"], item["end"]
    buf = get(source["url"], end - start + 1, (start, end, source["bytes"]))
    sig, _, flags, method, _, _, crc, packed, size, nl, xl = struct.unpack_from(
        "<4s5H3I2H", buf
    )
    name = buf[30:30 + nl].decode("utf-8")
    if (sig != b"PK\x03\x04" or flags & 9 or method != 8 or size != item["bytes"]
            or packed + 30 + nl + xl != len(buf) or name != item["entry"]):
        raise ValueError("Changed ZIP header or archive order, try --system-zip")
    inflater = zlib.decompressobj(-15)
    data = inflater.decompress(buf[30 + nl + xl:], size + 1)
    if (not inflater.eof or inflater.unused_data or crc != zlib.crc32(data)
            or f"{crc:08x}" != item["crc32"]):
        raise ValueError("ZIP member integrity failed")
    return data


def download(item, pack):
    source = INDEX["sources"][item["source"]]
    if item["source"] == "system":
        if pack is not None:
            with zipfile.ZipFile(pack) as local:
                info = local.getinfo(item["entry"])
                if info.file_size != item["bytes"]:
                    raise ValueError("Wrong local archive member length")
                return local.read(info)
        return zip_member(source, item)
    if item["source"] == "charactercreator":
        start, n = item["offset"], item["bytes"]
        return get(source["url"], n, (start, start + n - 1, source["bytes"]))
    return get(item["url"], item["bytes"])


def check_bytes(data, item):
    if len(data) != item["bytes"] or hashlib.sha256(data).hexdigest() != item["sha256"]:
        raise ValueError("SHA-256 or size mismatch")


def prepare(item, dest, verify, pack):
    path = dest / item["path"]
    if not path.resolve().is_relative_to(dest) or path.is_symlink():
        raise ValueError("Unsafe destination")
    if path.exists() or verify:
        if path.stat().st_size != item["bytes"]:
            raise ValueError("Existing file has a different size")
        check_bytes(path.read_bytes(), item)
        return "verified"
    data = download(item, pack)
    check_bytes(data, item)
    path.parent.mkdir(parents=True, exist_ok=True)
    # Exclusive creation protects the user's existing work, even across runs.
    with path.open("xb") as f:
        f.write(data)
    return "fetched"


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--dest", type=Path, default=HERE / "srcfiles")
    cli.add_argument("--verify", action="store_true", help="Check offline, never download")
    cli.add_argument("--system-zip", type=Path, help="Local official CC0 MakeHuman system ZIP")
    groups = sorted({f["group"] for f in INDEX["files"]})
    cli.add_argument("--groups", choices=groups, nargs="+", default=groups)
    opt = cli.parse_args()
    dest = opt.dest.resolve()
    bad = []
    items = [f for f in INDEX["files"] if f["group"] in opt.groups]
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        jobs = {
            pool.submit(prepare, f, dest, opt.verify, opt.system_zip): f["path"]
            for f in items
        }
        for job in concurrent.futures.as_completed(jobs):
            try:
                print(job.result(), jobs[job], flush=True)
            except Exception as e:
                bad.append(jobs[job])
                print("error", jobs[job], str(e), file=sys.stderr, flush=True)
    print(f"{len(items) - len(bad)}/{len(items)} source files verified")
    return int(bool(bad))


if __name__ == "__main__":
    raise SystemExit(main())

