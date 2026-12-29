"""Check direct editing, both shelves and portable gestures on a fresh origin.

    python tests/rig-browser.py --root dist --executable /usr/bin/chromium
"""

import argparse
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("--root", type=Path, default=Path("dist"))
parser.add_argument("--engine", choices=("chromium", "firefox", "webkit"), default="chromium")
parser.add_argument("--executable")
args = parser.parse_args()
assert (args.root / "index.html").is_file(), "Build FrameCue first"


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check(playwright, url):
    engine = getattr(playwright, args.engine)
    browser = engine.launch(headless=True, executable_path=args.executable)
    page = browser.new_page(reduced_motion="reduce", viewport={"width": 1366, "height": 820})
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.set_default_timeout(9000)
    page.goto(url, wait_until="networkidle")

    def click(selector):
        page.locator(selector + ":visible").last.click()

    def button(key):
        click(f'button[data-rig="{key}"]')

    def open_editor():
        click('button[data-do="pose3d"]')
        expect(page.locator('[data-orbit="format"][value="selected"]')).to_have_attribute(
            "aria-pressed", "true"
        )
        button("edit")
        expect(page.locator('[data-joint="leftArm/2"]')).to_be_visible()

    def tab(name):
        click(f'button[data-gallery="{name}"]')

    def adjust(key, value):
        field = page.locator(f'input[data-number="{key}"]')
        field.fill(str(value))
        field.press("Enter")

    def save():
        with page.expect_download(timeout=20000) as action:
            button("export")
        return json.loads(Path(action.value.path()).read_text(encoding="utf-8"))

    def fit():
        for selector in [".pose-tools", ".pose-workspace", ".pose-stage", ".pose-panel", ".rig-editor"]:
            node = page.locator(selector)
            box = node.bounding_box()
            assert box["x"] >= -1 and box["y"] >= -1, (selector, box)
            assert box["width"] <= page.viewport_size["width"] + 1, (selector, box)
            assert node.evaluate("e=>e.scrollWidth-e.clientWidth") < 2, selector

    def pictured():
        page.wait_for_function("""() => {
            const cells = [...document.querySelectorAll(".rig-cards canvas")]
            return cells.length && cells.every(c =>
                !c.hidden && c.getContext("2d").getImageData(0,0,c.width,c.height).data.some(x => x))
        }""")

    try:
        open_editor()
        fit()
        before = save()
        joint = page.locator('[data-joint="leftArm/2"]').bounding_box()
        x, y = joint["x"] + joint["width"] / 2, joint["y"] + joint["height"] / 2
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x + 52, y - 87, steps=8)
        page.mouse.up()
        edited = save()
        assert "leftArm" in edited["rig"] and edited != before
        button("undo")
        assert save() == before
        button("redo")
        assert save() == edited
        button("detail")
        click('[data-shape="4"]')
        click(".rig-digits summary")
        adjust("little", 15)
        click('[data-section="face"]')
        adjust("gazeX", -18)
        click('[data-section="leftLeg"]')
        button("lock")
        expect(page.locator('[data-dial="dx"]')).to_be_disabled()
        click('[data-section="body"]')
        adjust("shift", 12)
        button("mirror")
        mirror = save()
        assert mirror["rig"]["rightArm"]["little"] == 15
        assert mirror["rig"]["face"]["gazeX"] == 18
        button("mirror")
        button("camera")
        with page.expect_download(timeout=18000) as output:
            click('[data-orbit="joints"]')
        doc = json.loads(Path(output.value.path()).read_text(encoding="utf-8"))
        assert len(doc["people"][0]["hand_left_keypoints_2d"]) == 63
        assert (doc["canvas_width"], doc["canvas_height"]) == (1350, 1800)
        button("edit")
        button("apply")
        open_editor()
        assert save()["rig"]["leftArm"]["little"] == 15
        button("all")
        assert not save().get("rig")
        page.locator("[data-rig-file]").set_input_files({
            "name": "gesture.json", "mimeType": "application/json", "buffer": json.dumps(mirror).encode()
        })
        expect(page.locator(".rig-warning")).to_contain_text("载入动作")
        assert save() == mirror
        tab("body")
        pictured()
        assert page.locator(".rig-cards button").count() == 9
        click("[data-preset=AA02]")
        click("[data-browse=next]")
        expect(page.locator("[data-preset=AB05]")).to_be_visible()
        page.locator(".rig-search input").fill("取景")
        click("[data-preset=AF03]")
        tab("manual")
        assert save()["pose"]["code"] == "FC2-AF03"
        click("[data-section=face]")
        button("isolate")
        button("isolate")
        tab("hand")
        click("[data-side=rightArm]")
        click("[data-preset=N03]")
        page.locator(".rig-search select").select_option("镜头互动")
        pictured()
        click("[data-preset=F03]")
        button("mirror")
        expect(page.locator("[data-side=leftArm]")).to_have_attribute("aria-pressed", "true")
        button("mirror")
        click("[data-side=leftArm]")
        click("[data-preset=F04]")
        tab("manual")
        result = save()
        assert result["rig"]["leftArm"]["index"] == 2
        assert result["rig"]["rightArm"]["index"] == 9
        button("undo")
        assert save()["rig"]["leftArm"]["index"] != 2
        button("redo")
        assert save() == result
        tab("body")
        page.locator(".rig-search input").fill("")
        for w, h in [(1920,1080), (1100,680), (720,540), (413,896), (320,640)]:
            page.set_viewport_size({"width": w, "height": h})
            fit()
        assert not errors, errors
    finally:
        browser.close()


with ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(args.root))) as server:
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as playwright:
            check(playwright, f"http://127.0.0.1:{server.server_port}/")
    finally:
        server.shutdown()
print(f"3D gesture controls passed in {args.engine}")
