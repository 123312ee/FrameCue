"""Check the camera's UI and privacy boundary using a local, stubbed transport.
The fixture is a project-owned illustration, never a generated result or a model call.
"""

import argparse
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

cli = argparse.ArgumentParser()
cli.add_argument("--url", default="http://127.0.0.1:3000/")
engine = cli.add_mutually_exclusive_group()
engine.add_argument("--chromium", default=None)
engine.add_argument("--webkit", nargs="?", const="")
engine.add_argument("--firefox", action="store_true")
args = cli.parse_args()
if urlsplit(args.url).hostname not in ("127.0.0.1", "localhost", "::1"):
    cli.error("Use a local test build.")
root = Path(__file__).resolve().parents[1]
fixture = (root / "assets" / "lounge.png").read_bytes()


def test(browser):
    page = browser.new_page(
        viewport={"width": 1440, "height": 910}, accept_downloads=True
    )
    page.set_default_timeout(17000)
    errors, posts, removed = [], [], []
    inspections, images = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    state = {"step": 0, "outcome": "done", "hold": True}

    def html(route):
        response = route.fetch()
        source = response.text()
        assert "framecue-render" not in source, (
            "Use a static public build for the mock transport"
        )
        head = '<meta name="framecue-render" content="photo pose adapter">'
        if state.get("base_only"):
            head = '<meta name="framecue-render" content="photo">'
        route.fulfill(
            response=response, body=source.replace("</head>", head + "</head>")
        )

    def handle(route):
        req = route.request
        assert req.headers["x-framecue"] == "1"
        if req.method == "POST":
            assert "do-not-upload" not in req.post_data
            posts.append(req.post_data_json)
            state.update(step=0, id=f"fe838c99-749d-4550-8b1e-{len(posts):012d}")
            return route.fulfill(
                status=202, json={"id": state["id"], "state": "loading", "step": 0}
            )
        if req.method == "DELETE":
            removed.append(req.url)
            return route.fulfill(json={"ok": True})
        assert req.method == "GET"
        image = req.url.endswith("/image")
        (images if image else inspections).append(req.url)
        target = "image" if image else "inspect"
        if state.get("offline") == target:
            return route.abort("failed")
        if state.get("expired") == target:
            return route.fulfill(status=404, json={"error": "expired"})
        if image:
            assert state["outcome"] == "done"
            if state.get("truncate"):
                state["truncate"] = False
                # The MIME type and size remain plausible, but IEND is missing.
                return route.fulfill(content_type="image/png", body=fixture[:-8])
            return route.fulfill(content_type="image/png", body=fixture)
        state["step"] += 1
        status = "sampling" if state["hold"] or state["step"] == 1 else state["outcome"]
        return route.fulfill(
            json={
                "state": status,
                "reason": state.get("reason"),
                "step": 1,
                "id": state["id"],
                "ms": 7893,
                "plan": {
                    "text": "adult fashion photo",
                    "width": 480,
                    "height": 640,
                    "steps": 6,
                    "tokens": 3,
                    "omitted": [],
                },
            }
        )

    page.route(args.url, html)
    page.route("**/api/shot**", handle)
    page.goto(args.url, wait_until="networkidle")

    def hit(action):
        page.locator(f'button[data-do="{action}"]:visible').first.click()

    def suspend_polling_until_reload():
        # A backgrounded page can be refreshed before its next 800 ms poll.
        # Hold that timer on the outgoing document so the mock does not try
        # to fulfill a fetch for a WebKit document that's being destroyed.
        # Navigation restores the real timers. The POST is still acknowledged,
        # and all progress and result requests run on the new document.
        page.evaluate("""() => {
            const timer = window.setTimeout.bind(window)
            window.setTimeout = (fn, ms, ...args) =>
              timer(fn, ms === 800 ? 60000 : ms, ...args)
        }""")

    def sizes():
        return page.evaluate("""() => {
          const visible = el=>el.getBoundingClientRect().width>0
          const check=[...document.querySelectorAll('.shot-content,.shot-layout,.shot-actions,.mobile-bar,.copy-area')].filter(visible)
          const art=document.querySelector('.shot-mat .plate,.shot-mat img')
          return [document.documentElement.scrollWidth <= innerWidth + 1, check.every(el=>el.scrollWidth<=el.clientWidth+2),art.clientHeight>110,art.clientWidth>85]
        }""")

    page.locator("#note").fill("do-not-upload")
    hit("shot/open")
    assert all(sizes()), sizes()
    assert "手改稿" in page.locator(".shot-caveat").inner_text()
    page.locator("#shot-seed").fill("2147483648")
    hit("shot/run")
    assert not posts and "2147483647" in page.locator("#snack").inner_text()
    page.locator("#shot-seed").fill("7003")
    hit("shot/fine")
    hit("shot/pose")
    suspend_polling_until_reload()
    hit("shot/run")
    page.locator(".shot-progress").wait_for()
    # A slow browser must be able to finish clicking the background button
    # before our simulated server switches from computing to completed.
    page.locator('.shot-actions [data-do="close"]').click()
    page.locator("dialog[open]").wait_for(state="detached")
    page.wait_for_function("()=>Boolean(sessionStorage.getItem('framecue.pending/1'))")
    page.reload(wait_until="domcontentloaded")
    page.wait_for_function(
        "()=>document.querySelector('[data-shot-label]')?.textContent==='生成中'"
    )
    assert len(posts) == 1 and not removed, "Refresh must resume the original task"
    state["hold"] = False
    page.wait_for_function(
        "()=>document.querySelector('[data-shot-label]').textContent==='看成图'"
    )
    assert page.evaluate("()=>sessionStorage.getItem('framecue.pending/1')") is None
    assert posts[0]["pass"] == "fine" and posts[0]["seed"] == 7003
    assert len(posts[0]["joints"]) == 18
    hit("shot/open")
    assert all(sizes())
    with TemporaryDirectory() as t:
        with page.expect_download() as dl:
            page.locator(".save-print").click()
        target = Path(t) / "result.png"
        dl.value.save_as(target)
        assert target.read_bytes() == fixture
    hit("shot/restore")
    assert page.locator("#shot-seed").input_value() == "7003"
    hit("shot/run")
    page.locator(".shot-output").wait_for()
    assert len(posts) == 1
    # Reusing pixels never restores an older note from the cached recipe.
    hit("shot/new")
    page.locator("#shot-seed").fill("730")
    hit("shot/select/0")
    hit("shot/new")
    assert page.locator("#shot-seed").input_value() == "730"
    page.locator("#shot-seed").fill("7003")
    page.keyboard.press("Escape")
    page.locator("#note").fill("do-not-upload-revised")
    hit("shot/open")
    hit("shot/run")
    page.locator(".shot-output").wait_for()
    hit("shot/restore")
    assert page.locator("#note").input_value() == "do-not-upload-revised"
    hit("shot/run")
    page.locator(".shot-output").wait_for()
    assert len(posts) == 1
    hit("shot/save")
    page.wait_for_function(
        "()=>document.querySelector('.my-work b')?.textContent==='1'"
    )
    hit("shot/save")
    page.wait_for_function(
        "()=>document.getElementById('snack')?.textContent.includes('已经保存')"
    )
    hit("shot/new")
    hit("shot/roll")
    hit("shot/quick")
    hit("shot/pose")
    page.keyboard.press("Escape")
    hit("library")
    assert page.locator(".saved-item").count() == 1
    hit("load/0")
    hit("shot/open")
    assert page.locator("#shot-seed").input_value() == "7003"
    for key in ("fine", "pose", "adapt"):
        assert (
            page.locator(f'[data-do="shot/{key}"]').get_attribute("aria-pressed")
            == "true"
        )
    hit("shot/run")
    page.locator(".shot-output").wait_for()
    assert len(posts) == 1
    for w, h in [
        (1360, 840),
        (1100, 760),
        (1024, 768),
        (885, 740),
        (768, 920),
        (750, 850),
        (430, 884),
        (390, 844),
        (360, 740),
        (320, 640),
        (844, 390),
    ]:
        page.set_viewport_size({"width": w, "height": h})
        page.wait_for_timeout(90)
        assert all(sizes()), (w, sizes())
        hit("shot/compare")
        assert all(sizes()), (w, sizes())
        hit("shot/compare")
    state["hold"] = True
    hit("shot/again")
    page.wait_for_function("()=>document.querySelector('.shot-progress')")
    hit("shot/cancel")
    page.wait_for_timeout(1000)
    assert page.locator(".shot-past").count() == 1
    assert len(removed) >= 2
    assert page.evaluate("()=>sessionStorage.getItem('framecue.pending/1')") is None
    state.update(hold=False, outcome="blocked")
    hit("shot/roll")
    hit("shot/run")
    page.locator(".shot-alert").wait_for()
    assert "未通过" in page.locator(".shot-alert").inner_text()
    assert not page.locator(".shot-output").count()
    assert len(posts) == 3
    assert not any(state["id"] in url for url in images + removed)
    assert page.evaluate("()=>sessionStorage.getItem('framecue.pending/1')") is None
    assert not page.locator('[data-do="shot/run"]').count()
    hit("shot/recover")
    assert not page.locator("dialog[open]").count()
    assert page.locator("#note").input_value() == "do-not-upload-revised"
    hit("shot/open")
    hit("shot/select/0")
    hit("shot/delete")
    assert not page.locator(".shot-past").count()
    page.keyboard.press("Escape")
    assert not page.locator("dialog[open]").count()

    # Drive the same retry loop in a phone viewport. Shorten only the polling
    # and backoff waits, leaving the request timeout and browser timers intact.
    page.set_viewport_size({"width": 390, "height": 844})
    page.evaluate("""() => {
        const timer = window.setTimeout.bind(window)
        window.restoreRealTimers = () => { window.setTimeout = timer }
        const waits = new Set([800, 1600, 3200, 6400, 10000])
        window.setTimeout = (callback, ms, ...args) =>
          timer(callback, waits.has(ms) ? 30 : ms, ...args)
    }""")
    state.update(outcome="done", truncate=True)
    hit("shot/open")

    def start(seed):
        if page.locator(".shot-output").count():
            hit("shot/new")
        page.locator("#shot-seed").fill(str(seed))
        before = len(posts)
        hit("shot/run")
        page.locator(".shot-output, .shot-alert").first.wait_for()
        assert len(posts) == before + 1 and posts[-1]["seed"] == seed
        return state["id"]

    def count(log, task):
        return sum(task in url for url in log)

    def ticket():
        raw = page.evaluate("()=>sessionStorage.getItem('framecue.pending/1')")
        return json.loads(raw)["id"] if raw else None

    task = start(801)
    assert count(images, task) == 2 and count(inspections, task) == 2
    assert ticket() is None
    with page.expect_download() as dl:
        page.locator(".save-print").click()
    with TemporaryDirectory() as directory:
        target = Path(directory) / "recovered.png"
        dl.value.save_as(target)
        assert target.read_bytes() == fixture

    for seed, stage in [(802, "image"), (803, "inspect")]:
        state.update(offline=stage)
        task = start(seed)
        log = images if stage == "image" else inspections
        assert count(log, task) == 7
        assert count(removed, task) == 0 and ticket() == task
        assert "7" in page.locator(".shot-alert").inner_text()
        assert not page.locator('[data-do="shot/run"]').count()
        assert all(sizes()), sizes()
        submitted = len(posts)
        page.keyboard.press("Escape")
        state.update(offline=None)
        hit("shot/open")
        hit("shot/resume")
        page.locator(".shot-output").wait_for()
        assert len(posts) == submitted and ticket() is None
        assert count(images, task) == (8 if stage == "image" else 1)
        assert count(inspections, task) == (2 if stage == "image" else 9)

    for seed, stage in [(804, "inspect"), (805, "image")]:
        state.update(offline=stage)
        task = start(seed)
        submitted = len(posts)
        assert ticket() == task
        hit("shot/discard")
        page.wait_for_timeout(150)
        assert ticket() is None and count(removed, task) == 1
        assert len(posts) == submitted
        assert count(images if stage == "image" else inspections, task) == 7
        assert page.locator('[data-do="shot/run"]').is_visible()

    state.update(offline=None)
    for seed, outcome, expired, reason, message in [
        (806, "done", "image", None, "已过期"),
        (807, "done", "inspect", None, "已过期"),
        (808, "cancelled", None, None, "已取消"),
        (809, "failed", None, "startup_timeout", "10 分钟"),
        (810, "failed", None, "render_timeout", "12 分钟"),
        (811, "failed", None, "worker_stopped", "重启"),
        (812, "failed", None, "other", "试拍未完成"),
    ]:
        state.update(outcome=outcome, expired=expired, reason=reason)
        task = start(seed)
        assert message in page.locator(".shot-alert").inner_text()
        assert ticket() is None and count(removed, task) == 0
        assert count(images, task) == int(expired == "image")
        assert count(inspections, task) == (1 if expired == "inspect" else 2)
        assert not page.locator('[data-do="shot/resume"]').count()
        hit("shot/recover")
        hit("shot/open")
        assert page.locator("#shot-seed").input_value() == str(seed)
    page.keyboard.press("Escape")

    # Stop accelerating the old page before navigating. In particular, it
    # must not see the restarted worker's 404 during the navigation itself.
    page.evaluate("() => window.restoreRealTimers()")
    # A full-length pose with closed eyes becomes eligible for a local portrait
    # only once the user explicitly redirects the gaze.
    page.set_viewport_size({"width": 1440, "height": 910})
    hit("extras/all")
    hit("extras-tab/pose")
    page.locator("#search-pack").fill("M24")
    page.locator(".gallery-box .pack-choice").first.click()
    page.locator('[data-do^="apply-entry/"]').first.click()
    hit("shot/open")
    for key in ("pose", "adapt"):
        control = page.locator(f'[data-do="shot/{key}"]')
        if control.get_attribute("aria-pressed") != "true":
            hit("shot/" + key)
    quality = page.locator('[data-do="shot/quick"] small')
    assert "最多" not in quality.inner_text()
    page.keyboard.press("Escape")
    page.locator('select[data-field="head"]').select_option("6")
    hit("shot/open")
    assert "最多" in quality.inner_text()

    # Simulate a service restart without the optional controls. Never send
    # stale adapter or joint options from the now-expired task.
    state.update(hold=True, outcome="done", reason=None)
    page.locator("#shot-seed").fill("813")
    suspend_polling_until_reload()
    hit("shot/run")
    page.wait_for_function("()=>Boolean(sessionStorage.getItem('framecue.pending/1'))")
    assert posts[-1]["view"] == "front" and posts[-1]["headEdit"]
    assert posts[-1]["adapt"] and posts[-1]["joints"]
    submitted = len(posts)
    state.update(base_only=True)
    page.reload(wait_until="domcontentloaded")
    state.update(expired="inspect")
    page.wait_for_function(
        "()=>document.querySelector('[data-shot-label]')?.textContent==='查看原因'"
    )
    assert ticket() is None and len(posts) == submitted
    hit("shot/open")
    hit("shot/recover")
    hit("shot/open")
    assert page.locator("#shot-seed").input_value() == "813"
    assert not page.locator(".shot-toggle").count()
    state.update(expired=None, hold=False)
    hit("shot/run")
    page.locator(".shot-output").wait_for()
    assert len(posts) == submitted + 1 and posts[-1]["seed"] == 813
    assert posts[-1]["joints"] is None and not posts[-1]["adapt"]
    page.keyboard.press("Escape")

    # Adopting sample parameters never starts a generation. Missing optional
    # controls stay disabled even for a pose-guided reference photo.
    for i, seed in enumerate([271814, 28471, 18527]):
        hit("example/" + str(i))
        hit("shot/open")
        assert page.locator("#shot-seed").input_value() == str(seed)
        assert not page.locator(".shot-toggle").count()
        page.keyboard.press("Escape")
    assert len(posts) == submitted + 1
    assert not errors, errors
    print(
        "Camera dialog, mobile previews, privacy, cache, cancellation, rejection, "
        "truncated PNG recovery, bounded retries and download passed."
    )


def delayed_catalog(browser):
    page = browser.new_page(viewport={"width": 1440, "height": 910})
    page.set_default_timeout(20000)
    held = []

    def html(route):
        source = route.fetch()
        head = '<meta name="framecue-collection" content="enabled">'
        route.fulfill(
            response=source, body=source.text().replace("</head>", head + "</head>")
        )

    page.route(args.url, html)
    page.route("**/collection/manifest.json", lambda route: held.append(route))
    page.route(
        "**/collection/heads.png",
        lambda route: route.fulfill(content_type="image/png", body=fixture),
    )
    page.goto(args.url, wait_until="domcontentloaded")

    def click(action):
        page.locator(f'button[data-do="{action}"]:visible').first.click()

    click("extras/all")
    click("extras-tab/outfit")
    page.locator("#search-pack").fill("T43")
    choice = page.locator(".gallery-box .pack-choice")
    assert choice.count() == 1
    # An extra card at the front of the list would shift every visible index.
    addition = json.loads((root / "art" / "studio.json").read_text(encoding="utf-8"))[
        "entries"
    ][0]
    addition.update(code="EXTRA", name="延迟图卡")
    assert held
    held.pop().fulfill(json={"format": "framecue-pack/1", "entries": [addition]})
    page.wait_for_timeout(350)
    choice.first.click()
    page.locator('[data-do^="apply-entry/"]').first.click()
    page.wait_for_timeout(250)
    click("extras/all")
    page.locator("#search-pack").fill("延迟图卡")
    assert page.locator(".gallery-box .pack-choice").count() == 1
    click("close")
    page.locator("dialog[open]").wait_for(state="detached")
    assert "黑色平口无肩带连体泳衣" in page.locator(".paragraphs").inner_text()
    ratio = page.locator("select[data-ratio]:visible").first
    ratio.focus()
    assert ratio.evaluate("el=>el===document.activeElement")
    ratio.select_option("2")
    assert ratio.evaluate("el=>el===document.activeElement")
    print("Late catalog loading preserves the visible card and keyboard focus.")


with sync_playwright() as pw:
    if args.firefox:
        browser = pw.firefox.launch()
    elif args.webkit is not None:
        browser = pw.webkit.launch(executable_path=args.webkit or None)
    else:
        browser = pw.chromium.launch(executable_path=args.chromium or None)
    try:
        test(browser)
        delayed_catalog(browser)
    finally:
        browser.close()
