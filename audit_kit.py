"""Check the FrameCue Coast source inventory offline. Only --fetch-extra uses HTTPS."""
from __future__ import annotations
import argparse
import hashlib
import io
import json
from pathlib import Path, PurePosixPath
import struct
import sys
from urllib.parse import urlsplit
from urllib.request import build_opener, HTTPRedirectHandler, Request
from zipfile import ZipFile

HERE = Path(__file__).resolve().parent
LIMIT = 64 * 1024 * 1024


def scrub_jpeg(source):
    """Copy exact coded JPEG bytes, omitting only APP1/APP13 containing source workstation paths."""
    if source[:2] != b"\xff\xd8":
        raise ValueError("Expected a JPEG header")
    out = bytearray(source[:2])
    i = 2
    while i + 4 <= len(source) and source[i] == 255:
        t = source[i + 1]
        if t == 218:
            return bytes(out) + source[i:]
        n = struct.unpack_from(">H", source, i + 2)[0]
        if n < 2 or i + n + 2 > len(source):
            raise ValueError("Malformed JPEG")
        data = source[i:i+n+2]
        if t not in (225, 237) or b":\\" not in data:
            out.extend(data)
        i += n + 2
    raise ValueError("No JPEG scan found")


def sha(data):
    return hashlib.sha256(data).hexdigest()


def local(path):
    f = PurePosixPath(path)
    if f.is_absolute() or not f.parts or '..' in f.parts or '\\' in path or ':' in path:
        raise ValueError("Unsafe asset path")
    p = HERE / f
    if p.is_symlink() or not p.resolve().is_relative_to(HERE):
        raise ValueError("Asset path is not local")
    return p


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def pull_extra(row, cache):
    url = row["url"]
    check = urlsplit(url)
    if check.scheme != "https" or check.netloc not in {
        "files.makehumancommunity.org", "dl.polyhaven.org", "raw.githubusercontent.com"
    } or check.query or check.fragment:
        raise ValueError("Not an approved public source")
    if url not in cache:
        req = Request(url, headers={"User-Agent": "FrameCue/1 Coast input verification"})
        with build_opener(NoRedirect).open(req, timeout=75) as fp:
            if fp.status != 200:
                raise ValueError("Expected a complete response")
            data = fp.read(LIMIT + 1)
            if len(data) > LIMIT:
                raise ValueError("Download too large")
        if "member" in row:
            if sha(data) != row["archive_sha256"]:
                raise ValueError("Changed upstream archive")
            cache[url] = data
    if "member" in row:
        with ZipFile(io.BytesIO(cache[url])) as z:
            it = z.getinfo(row["member"])
            if it.file_size != row["bytes"] or it.file_size > LIMIT:
                raise ValueError("Unexpected archive member size")
            data = z.read(it)
    if sha(data) != row.get("source_sha256", row["sha256"]):
        raise ValueError("Upstream hash mismatch")
    if row.get("transform") == "strip-source-paths":
        data = scrub_jpeg(data)
    if len(data) != row["bytes"] or sha(data) != row["sha256"]:
        raise ValueError("Unexpected file content")
    p = local(row["path"])
    p.parent.mkdir(parents=True, exist_ok=True)
    with p.open("xb") as f:
        f.write(data)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--fetch-extra", action="store_true",
                     help="Fetch missing auxiliary eye, surface and facial morph files only")
    opt = cli.parse_args()
    catalog = json.loads((HERE / "files.json").read_text(encoding="utf-8"))
    if catalog.get("schema") != "framecue.coast.sources/1":
        raise ValueError("Unrecognized manifest")
    rows = catalog["files"]
    seen = set()
    bad = []
    total = 0
    cache = {}
    for row in rows:
        path = row["path"]
        key = path.casefold()
        if key in seen:
            raise ValueError("Conflicting file names")
        seen.add(key)
        try:
            p = local(path)
            if not p.exists() and opt.fetch_extra and path.startswith(("headresearch/", "raw/")):
                pull_extra(row, cache)
            if not 0 < row["bytes"] <= LIMIT or p.stat().st_size != row["bytes"]:
                raise ValueError("Incorrect file length")
            if sha(p.read_bytes()) != row["sha256"]:
                raise ValueError("Incorrect SHA-256")
            total += row["bytes"]
        except Exception as exc:
            print(path, exc, file=sys.stderr)
            bad.append(path)
    print(f"Verified {len(rows)-len(bad)}/{len(rows)} files, {total:,} bytes")
    return int(bool(bad))


if __name__ == "__main__":
    raise SystemExit(main())
