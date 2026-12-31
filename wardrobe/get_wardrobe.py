"""Restore unchanged, selected MakeHuman files from a FrameCue wardrobe lock.

Only downloads user-selected public files. No account, upload, archive
extraction utility, private reference or Blender installation is involved.
Python 3.10 or newer, standard library only.
"""
from __future__ import annotations

import argparse
from collections import defaultdict
import hashlib
import io
import json
from pathlib import Path, PurePosixPath
import re
from urllib.parse import urlsplit
from urllib.request import build_opener, HTTPRedirectHandler, Request
from zipfile import ZipFile, BadZipFile

MAX_BYTES = 64 * 1024 * 1024
BLOCK = 131072
LOCK = Path(__file__).with_name("wardrobe.lock.json")
HOSTS = ("files.makehumancommunity.org", "files1.makehumancommunity.org")


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def public_get(url, byte_range=None):
    part = urlsplit(url)
    if (
        part.scheme != "https" or part.netloc not in HOSTS
        or not part.path.startswith(("/asset_packs/", "/sites/default/files/clothes/"))
        or ".." in part.path or part.query or part.fragment
    ):
        raise ValueError(f"Unexpected source URL {url!r}")
    headers = {"Accept-Encoding": "identity", "User-Agent": "FrameCue/1.0 (asset restorer)"}
    if byte_range:
        headers["Range"] = "bytes=" + byte_range
    variants = (url, url.replace(HOSTS[0], HOSTS[1])) if byte_range else (url,)
    err = None
    for target in variants * 2:
        try:
            with build_opener(NoRedirect).open(Request(target, headers=headers), timeout=60) as r:
                if r.status != (206 if byte_range else 200):
                    raise OSError(f"Unexpected HTTP status {r.status} for {target}")
                b = r.read(MAX_BYTES + 1)
                if len(b) > MAX_BYTES:
                    raise OSError("Oversized file or range")
                if not byte_range:
                    return b
                span = re.fullmatch(r"bytes (\d+)-(\d+)/(\d+)", r.headers.get("Content-Range", ""))
                if not span:
                    raise OSError("Malformed HTTP Content-Range")
                first, last, count = map(int, span.groups())
                if last < first or last >= count or len(b) != last - first + 1:
                    raise OSError("Unexpected archive byte range")
                if byte_range.startswith("-"):
                    ok = first == max(0, count + int(byte_range)) and last == count - 1
                else:
                    ok = byte_range == f"{first}-{last}"
                if not ok:
                    raise OSError("Archive byte range was not honored")
                return first, b, count
        except OSError as exc:
            err = exc
    raise OSError(f"Cannot retrieve {url}: {err}")


class PublicArchive(io.RawIOBase):
    """Only read the ZIP index, public member headers and selected contents."""

    def __init__(self, url):
        super().__init__()
        self.url, self.pos = url, 0
        self.tail = public_get(url, f"-{BLOCK}")
        self.size = self.tail[2]
        self.chunk = self.tail

    def seekable(self):
        return True

    def readable(self):
        return True

    def seek(self, offset, whence=0):
        n = [0, self.pos, self.size][whence] + offset
        if not 0 <= n <= self.size:
            raise OSError("Archive seek outside bounds")
        self.pos = n
        return n

    def tell(self):
        return self.pos

    def read(self, n=-1):
        start = self.pos
        end = self.size if n is None or n < 0 else min(self.size, start + n)
        if end <= start:
            return b""
        if end - start > MAX_BYTES - BLOCK:
            raise OSError("Oversized archive member")
        for offset, data, _ in (self.chunk, self.tail):
            if offset <= start and offset + len(data) >= end:
                break
        else:
            last = min(self.size, max(start + BLOCK, end + 2048)) - 1
            self.chunk = public_get(self.url, f"{start}-{last}")
            offset, data, total = self.chunk
            if total != self.size:
                raise OSError("Public archive changed during download")
        self.pos = end
        return data[start - offset : end - offset]


def local_path(dest, rel):
    p = PurePosixPath(rel)
    if (
        p.is_absolute() or ".." in p.parts or ":" in rel or "\\" in rel
        or not p.parts or p.parts[0] not in ("mh", "legacy")
    ):
        raise ValueError(f"Unsafe local path {rel!r}")
    f = dest / p
    if not f.resolve().is_relative_to(dest) or f.is_symlink():
        raise ValueError(f"Invalid local path {rel!r}")
    return f


def matches(record, data):
    return (
        len(data) == record["bytes"]
        and hashlib.sha256(data).hexdigest() == record["sha256"]
    )


def restore(lock, dest, ids=None, *, verify_only=False, include_previews=True):
    data = json.loads(Path(lock).read_text(encoding="utf-8"))
    if data.get("schema") != 1:
        raise ValueError("Unsupported wardrobe schema")
    entries = {d["id"]: d for d in data["assets"]}
    selected = set(entries if ids is None else ids)
    if selected - entries.keys():
        raise ValueError(f"Unknown wardrobe items: {sorted(selected - entries.keys())}")
    dest = Path(dest).resolve()
    groups = defaultdict(list)
    files = {}
    missing = []
    for key in sorted(selected):
        a = entries[key]
        for record in a["files"]:
            if not include_previews and record["path"].lower().endswith(".thumb"):
                continue
            if not 0 < record["bytes"] <= MAX_BYTES:
                raise ValueError("Invalid member size")
            path = local_path(dest, record["path"])
            if path in files:
                if files[path]["sha256"] != record["sha256"]:
                    raise ValueError(f"Conflicting lock entries for {path}")
                continue
            files[path] = record
            if path.exists():
                if path.stat().st_size != record["bytes"] or not matches(record, path.read_bytes()):
                    raise ValueError(f"Existing file differs; left untouched: {path}")
            elif verify_only:
                missing.append(record["path"])
            else:
                groups[a.get("archive")].append((record, path))
    if missing:
        raise FileNotFoundError(f"Missing {len(missing)} files, first is {missing[0]}")

    def save(record, path, blob):
        if not matches(record, blob):
            raise ValueError(f"Source SHA-256 or size changed: {record['path']}")
        path.parent.mkdir(parents=True, exist_ok=True)
        with path.open("xb") as f:
            f.write(blob)

    for url, batch in groups.items():
        if not url:
            for record, path in batch:
                save(record, path, public_get(record["url"]))
            continue
        with PublicArchive(url) as stream, ZipFile(stream) as archive:
            def info(item):
                return archive.getinfo(item[0]["member"])
            for record, path in sorted(batch, key=lambda x: info(x).header_offset):
                member = info((record, path))
                if member.is_dir() or member.file_size != record["bytes"]:
                    raise BadZipFile(f"Changed ZIP member: {member.filename}")
                save(record, path, archive.read(member))
    return {
        "assets": len(selected),
        "files": len(files),
        "bytes": sum(r["bytes"] for r in files.values()),
        "downloaded": sum(map(len, groups.values())),
    }


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("ids", nargs="*", help="Item ids, as listed by --list")
    p.add_argument("--root", type=Path, default=Path("wardrobe"))
    p.add_argument("--lock", type=Path, default=LOCK)
    p.add_argument("--no-previews", action="store_true")
    action = p.add_mutually_exclusive_group()
    action.add_argument("--list", action="store_true")
    action.add_argument("--verify", action="store_true", help="Offline SHA-256 verification")
    action.add_argument("--all", action="store_true", help="Fetch all locked files")
    args = p.parse_args()
    if args.list:
        for a in json.loads(args.lock.read_text(encoding="utf-8"))["assets"]:
            print(a["id"], a["license"], a["author"], sep="\t")
    elif not (args.ids or args.all or args.verify):
        p.error("Choose asset ids or --all, --verify or --list")
    else:
        print(json.dumps(restore(args.lock, args.root, args.ids or None,
                                  verify_only=args.verify, include_previews=not args.no_previews)))
