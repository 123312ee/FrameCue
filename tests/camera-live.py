"""Opt-in loopback smoke test. Run a single real generation on the public catalog."""

import argparse
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from time import monotonic
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

cli = argparse.ArgumentParser(description=__doc__)
cli.add_argument("--url", default="http://127.0.0.1:3000/")
cli.add_argument("--chromium")
cli.add_argument("--look", type=int, default=6)
cli.add_argument("--seed", type=int, default=18527)
cli.add_argument("--build", type=int, choices=range(8))
cli.add_argument("--fine", action="store_true")
cli.add_argument("--pose", action=argparse.BooleanOptionalAction)
cli.add_argument("--adapt", action=argparse.BooleanOptionalAction)
cli.add_argument(
    "--output",
    type=Path,
    help="Save the result and screenshots to a new local directory",
)
args = cli.parse_args()
site = urlsplit(args.url)
if site.hostname not in ("127.0.0.1", "localhost", "::1") or site.scheme != "http":
    cli.error("Use a local build.")
if not 0 <= args.seed < 2**31 or not 1 <= args.look <= 174:
    cli.error("Unknown look or seed")
if args.output:
    args.output.mkdir(parents=True, exist_ok=False)


def check(browser, output):
    page = browser.new_page(
        viewport={"width": 1440, "height": 940}, locale="zh-CN", accept_downloads=True
    )
    page.set_default_timeout(25000)
    posts, errors, states, disposed = [], [], [], []

    def request(req):
        if req.url.startswith("http") and urlsplit(req.url).netloc != site.netloc:
            errors.append("Off-site request")
        if req.method == "POST":
            posts.append(req.post_data_json)
        if req.method == "DELETE":
            disposed.append(req.url)

    def response(res):
        if res.status >= 400:
            errors.append(str(res.status))
        if (
            "/api/shot" in res.url
            and res.request.method in ("GET", "POST")
            and not res.url.endswith("/image")
            and res.ok
        ):
            job = res.json()
            current = (job.get("state"), job.get("step"))
            if not states or current != states[-1]:
                states.append(current)
                print(*current, flush=True)
            if job.get("state") == "done":
                (output / "settings.json").write_text(
                    json.dumps(
                        {"job": posts[0], "ms": job["ms"], "plan": job["plan"]},
                        indent=2,
                    ),
                    encoding="utf-8",
                )

    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("request", request)
    page.on("response", response)
    page.goto(args.url, wait_until="networkidle")
    assert not page.locator('meta[name="framecue-collection"]').count(), (
        "Use a separate, public-only build."
    )
    assert page.locator('meta[name="framecue-render"]').count(), (
        "Start the renderer first."
    )

    def hit(action):
        page.locator(f'button[data-do="{action}"]:visible').first.click()

    def capture(name):
        if args.output:
            page.screenshot(path=str(output / (name + ".png")), animations="disabled")

    hit("library")
    hit("book")
    page.locator("#search-book").fill(f"{args.look:03d}")
    hit(f"book-use/{args.look - 1}")
    if args.build is not None:
        hit(f"set/build/{args.build}")
    hit("shot/open")
    hit("shot/fine" if args.fine else "shot/quick")
    for key, target in (("pose", args.pose), ("adapt", args.adapt)):
        if target is not None:
            ctrl = page.locator(f'button[data-do="shot/{key}"]')
            assert ctrl.count(), f"{key} control missing"
            if (ctrl.get_attribute("aria-pressed") == "true") != target:
                hit("shot/" + key)
    page.locator("#shot-seed").fill(str(args.seed))
    capture("settings")
    started = monotonic()
    hit("shot/run")
    page.locator(".shot-progress").wait_for()
    page.locator('.shot-actions [data-do="close"]').click()
    page.locator("dialog[open]").wait_for(state="detached")
    page.wait_for_function(
        """()=>['看成图','查看原因'].includes(document.querySelector('[data-shot-label]')?.textContent)""",
        timeout=915000,
    )
    finished = monotonic()
    hit("shot/open")
    assert len(posts) == 1 and posts[0]["seed"] == args.seed
    if page.locator(".shot-alert").count():
        reason = page.locator(".shot-alert").inner_text()
        assert not page.locator(".shot-output,.save-print").count()
        if "未通过" in reason:
            print("Blocked. No output image or retry.")
            return
        raise AssertionError(reason)
    page.wait_for_function("()=>document.querySelector('.shot-output')?.naturalWidth>0")
    capture("window")
    with page.expect_download() as dl:
        page.locator(".save-print").click()
    dl.value.save_as(output / "result.png")
    data = (output / "result.png").read_bytes()
    assert data[:8] == b"\x89PNG\r\n\x1a\n"
    assert (output / "settings.json").is_file()
    details = json.loads((output / "settings.json").read_text(encoding="utf-8"))
    plan = details["plan"]
    assert [int.from_bytes(data[i : i + 4], "big") for i in (16, 20)] == [
        plan["width"],
        plan["height"],
    ]
    assert max(plan["lengths"]) <= 75
    assert details["ms"] > 0 and any(s[0] == "sampling" for s in states)
    assert len(disposed) == 1
    hit("shot/compare")
    capture("compare")
    hit("shot/restore")
    start_cache = monotonic()
    hit("shot/run")
    page.wait_for_function("()=>document.querySelector('.shot-output')?.naturalWidth>0")
    cache = monotonic() - start_cache
    assert len(posts) == 1
    page.set_viewport_size({"width": 390, "height": 844})
    page.locator("#snack").wait_for(state="hidden", timeout=6000)
    capture("mobile")
    assert not errors, errors
    print(
        f"OK. Worker {details['ms'] / 1000:.2f}s, end-to-end {finished - started:.2f}s, local cache {cache:.2f}s."
    )
    print(plan["text"])


with sync_playwright() as pw, TemporaryDirectory() as folder:
    browser = pw.chromium.launch(executable_path=args.chromium or None)
    try:
        check(browser, args.output or Path(folder))
    finally:
        browser.close()
