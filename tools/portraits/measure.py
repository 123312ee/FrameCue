"""Measure a reviewed list of local stills with FrameCue's pinned MediaPipe models.
Usage: python tools/portraits/measure.py sources.json output-dir [--turns 0,1,2,3].
The input is an array with path and, when known, sha1/sha256. No remote fetching.
"""

import argparse
from hashlib import sha256, sha1
import json
import mimetypes
import os
from pathlib import Path
from urllib.parse import urlparse

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
MODEL = ROOT / ".cache/models"
VISION = ROOT / "node_modules/@mediapipe/tasks-vision"
HASHES = {
    "pose.task": "59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a",
    "hands.task": "fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1",
}
ORIGIN = "http://localhost:17824"


def main(args):
    source = json.loads(args.sources.read_text("utf-8-sig"))
    args.output.mkdir(parents=True, exist_ok=True)
    options = {"turns": [int(x) for x in args.turns.split(",")], "edge": args.edge}
    assert all(0 <= n < 4 for n in options["turns"])
    assert 512 <= args.edge <= 6144
    files = {"/" + name: MODEL / name for name in HASHES}
    for name, expected in HASHES.items():
        assert sha256((MODEL / name).read_bytes()).hexdigest() == expected
    files["/vision_bundle.mjs"] = VISION / "vision_bundle.mjs"
    files["/detect.mjs"] = Path(__file__).with_name("detect.mjs")
    files["/scan-preview.mjs"] = ROOT / "src" / "scan-preview.mjs"
    for f in (VISION / "wasm").glob("vision_wasm*"):
        files["/wasm/" + f.name] = f
    info = {
        "provider": "@mediapipe/tasks-vision",
        "version": json.loads((VISION / "package.json").read_text())["version"],
        "pose": "Pose Landmarker Lite float16 v1",
        "hand": "Hand Landmarker float16 v1",
        "sha256": HASHES,
    }
    errors = []
    with sync_playwright() as api:
        b = api.chromium.launch(
            executable_path=os.getenv("CHROME", "/usr/bin/chromium"),
            args=["--disable-dev-shm-usage", "--disable-background-networking",
                  "--enable-unsafe-swiftshader"],
        )
        ctx = b.new_context(service_workers="block")
        page = ctx.new_page()
        page.on("pageerror", lambda e: print("browser", str(e)[:240], flush=True))

        def local(route):
            request = route.request
            rel = urlparse(request.url).path
            if not request.url.startswith(ORIGIN + "/") or request.method != "GET":
                route.abort()
            elif rel == "/":
                route.fulfill(content_type="text/html", body=(
                    '<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,">'
                    '<input type="file" id="source" hidden>'
                    '<script type="module" src="/detect.mjs"></script>'
                ))
            elif rel in files:
                file = files[rel]
                kind = mimetypes.guess_type(file)[0] or "application/octet-stream"
                route.fulfill(path=file, content_type=kind)
            else:
                route.abort()

        ctx.route("**/*", local)
        page.goto(ORIGIN + "/")
        page.wait_for_function("!!window.measure", timeout=240000)
        for i, entry in enumerate(source):
            p = Path(entry["path"])
            code = entry.get("local_id") or entry.get("id") or p.name
            try:
                raw = p.read_bytes()
                digest = sha256(raw).hexdigest()
                if entry.get("sha1") and sha1(raw).hexdigest() != entry["sha1"]:
                    raise ValueError("source SHA1 mismatch")
                if entry.get("sha256") and digest != entry["sha256"]:
                    raise ValueError("source SHA256 mismatch")
                dest = args.output / (digest + ".json")
                if dest.exists():
                    prev = json.loads(dest.read_text())
                    if prev["sha256"] != digest or prev["settings"] != options:
                        raise ValueError("use a different output folder for a new measurement")
                    continue
                with Image.open(p) as im:
                    orientation = im.getexif().get(274, 1)
                    width, height = im.size
                    if orientation in (5, 6, 7, 8):
                        width, height = height, width
                # File input keeps large originals out of the Playwright JSON transport.
                # Verify the byte stream in the browser as well, then release the object URL.
                page.locator("#source").set_input_files(p.resolve(), timeout=240000)
                result = page.evaluate("""async ({digest, ...options}) => {
                    const input = document.getElementById('source')
                    const file = input.files[0]
                    const url = URL.createObjectURL(file)
                    try {
                        const hash = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
                        const hex = [...new Uint8Array(hash)]
                            .map(n => n.toString(16).padStart(2, '0')).join('')
                        if (hex !== digest) throw Error('Source changed during measurement')
                        return await window.measure({url, ...options})
                    } finally {
                        URL.revokeObjectURL(url)
                        input.value = ''
                    }
                }""", {"digest": digest, **options})
                assert (result["width"], result["height"]) == (width, height)
                result.update(sha256=digest, settings=options, exif_orientation=orientation, model=info)
                with dest.open("x") as out:
                    json.dump(result, out, separators=(",", ":"), allow_nan=False)
                print(i, code, digest[:8], [str(len(x["body"])) + "/" +
                      str(len(x["hands"])) for x in result["samples"]], flush=True)
            except Exception as exc:
                errors.append([code, str(exc)[:199]])
                print("ERROR", errors[-1], flush=True)
        b.close()
    if errors:
        raise SystemExit(f"{len(errors)} individual measurements failed")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("sources", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--turns", default="0")
    parser.add_argument("--edge", type=int, default=1440)
    main(parser.parse_args())
