"""Exercise the built workbench with a temporary local origin and a fresh browser.

    python tests/pose3d-browser.py --root dist --executable /usr/bin/chromium

Use --engine webkit or --engine firefox to check other Playwright engines.
"""
import argparse
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from struct import unpack
from threading import Thread

from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("--root", type=Path, default=Path("dist"))
parser.add_argument("--engine", choices=("chromium", "firefox", "webkit"), default="chromium")
parser.add_argument("--executable")
parser.add_argument("--screenshots", type=Path)
args = parser.parse_args()
assert (args.root / "index.html").is_file(), "Build FrameCue first"


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check(pw, url):
    engine = getattr(pw, args.engine)
    browser = engine.launch(headless=True, executable_path=args.executable)
    page = browser.new_page(reduced_motion="reduce", viewport={"width": 1366, "height": 820})
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.set_default_timeout(8000)
    page.goto(url, wait_until="networkidle")

    stage = page.locator(".pose-stage canvas")

    def command(name):
        page.locator(f'button[data-do="{name}"]:visible').last.click()

    def click(name):
        page.locator(f'button[data-orbit="{name}"]').click()

    def value(axis):
        return int(page.locator(f'[data-view="{axis}"]').input_value())

    def open_pose():
        command("pose3d")
        stage.wait_for()
        page.wait_for_function("document.querySelector('.pose-stage canvas').getContext('2d').getImageData(0, 0, 1, 1).data[3] === 255")

    def picture(name):
        if args.screenshots:
            page.screenshot(path=args.screenshots / f"{args.engine}-{name}.png")

    def fits():
        bounds = page.locator(".pose-panel").bounding_box()
        assert bounds["x"] >= -1 and bounds["y"] >= -1, bounds
        assert bounds["width"] <= page.viewport_size["width"]
        assert bounds["height"] <= page.viewport_size["height"]
        for cls in (".pose-tools", ".pose-workspace", ".pose-stage", ".pose-panel"):
            assert page.locator(cls).evaluate("el=>el.scrollWidth - el.clientWidth") < 2, cls

    def follow_ratio(on=True):
        name = "selected" if on else "viewport"
        button = page.locator(f'[data-orbit="format"][value="{name}"]')
        button.press("Enter")
        assert button.get_attribute("aria-pressed") == "true"
        assert button.evaluate("b=>document.activeElement===b")

    def ratio_bounds(w, h):
        page.locator(".pose-size").get_by_text(f"{w} × {h} px", exact=True).wait_for()
        picture = stage.bounding_box()
        matte = page.locator(".pose-stage").bounding_box()
        assert abs(picture["width"] / picture["height"] - w / h) < .001, picture
        for axis, edge in (("x", "width"), ("y", "height")):
            gap = picture[axis] - matte[axis]
            assert gap > 4 and abs(gap * 2 + picture[edge] - matte[edge]) < 1.5, picture

    def download(name):
        with page.expect_download(timeout=16000) as event:
            click(name)
        return Path(event.value.path()).read_bytes()

    open_pose()
    fits()
    ratio_bounds(1350, 1800)
    # A scenery toggle must not move the camera or contaminate control exports.
    place = page.locator('[data-orbit="place"]')
    place.wait_for(state="visible")
    assert place.get_attribute("aria-pressed") == "true"
    assert "带场景" in page.locator('[data-orbit="save"]').inner_text()
    scene_map=download("map")
    with_scene=download("save")
    click("place")
    assert place.get_attribute("aria-pressed") == "false"
    assert download("map")==scene_map
    assert download("save")!=with_scene
    click("place")
    assert place.get_attribute("aria-pressed")=="true"
    follow_ratio(False)
    page.wait_for_function("""Array.from(document.querySelectorAll('[data-orbit=yaw] canvas'))
        .every(c=>c.getContext("2d").getImageData(5,5,1,1).data[3]===255)""")
    picture("front")
    start_zoom = value("zoom")
    assert value("yaw")==0 and 55<=start_zoom<=290
    start_pitch = value("pitch")
    stage.press("ArrowRight")
    stage.press("ArrowUp")
    stage.press("+")
    assert value("yaw") == 10 and value("pitch") == start_pitch + 5 and value("zoom") == start_zoom+10
    stage.press("Home")
    assert value("yaw") == 0 and value("zoom") == start_zoom
    bounds = stage.bounding_box()
    x, y = bounds["x"] + bounds["width"] / 2, bounds["y"] + bounds["height"] / 2

    def drag():
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x + 114, y + 45, steps=5)
        page.mouse.up()

    drag()
    assert value("yaw") < -25 and value("pitch") > start_pitch
    click("move")
    previous = (value("yaw"), value("pitch"))
    drag()
    assert (value("yaw"), value("pitch")) == previous
    click("reset")
    click("bones")
    assert page.locator(".pose-legend").is_visible()
    page.locator('[data-orbit="yaw"][value="90"]').click()
    assert value("yaw") == 90
    page.wait_for_function("document.querySelector('.pose-stage canvas').width > 520")
    picture("bones")
    with page.expect_download(timeout=16000) as event:
        click("save")
    png = Path(event.value.path()).read_bytes()
    assert png[:8] == b"\x89PNG\r\n\x1a\n" and max(unpack(">II", png[16:24])) == 1800
    page.locator('[data-orbit="yaw"][value="180"]').click()
    with page.expect_download(timeout=16000) as event:
        click("joints")
    doc = json.loads(Path(event.value.path()).read_text(encoding="utf-8"))
    xy = doc["people"][0]["pose_keypoints_2d"]
    assert len(xy) == 54 and xy[6] > xy[15]
    assert all(xy[3 * i + 2] == 0 for i in [0, 14, 15, 16, 17])
    with page.expect_download(timeout=16000) as event:
        click("map")
    skeleton = Path(event.value.path()).read_bytes()
    assert skeleton[:8] == png[:8] and skeleton != png
    assert unpack(">II", skeleton[16:24]) == (doc["canvas_width"], doc["canvas_height"])
    click("depth")
    assert page.locator('[data-orbit="depth"]').get_attribute("aria-pressed") == "true"
    assert page.locator('[data-orbit="bones"]').get_attribute("aria-pressed") == "false"
    assert page.locator(".pose-depth-key").is_visible()
    assert "深度图" in page.locator('[data-orbit="save"]').inner_text()
    picture("depth")
    with page.expect_download(timeout=16000) as event:
        click("save")
    assert event.value.suggested_filename == "FrameCue-depth-3d.png"
    surface = Path(event.value.path()).read_bytes()
    assert surface[:8] == png[:8] and surface not in (png, skeleton)
    assert unpack(">II", surface[16:24]) == (doc["canvas_width"], doc["canvas_height"])
    assert download("map") == skeleton
    click("bones")
    assert page.locator('[data-orbit="depth"]').get_attribute("aria-pressed") == "false"
    upper = page.locator('[data-orbit="upper"]')
    before = upper.get_attribute("aria-pressed")
    assert before in ("true","false")
    click("upper")
    assert upper.get_attribute("aria-pressed") == ("false" if before == "true" else "true")
    page.locator('[data-orbit="pitch"][value="21"]').click()
    command("pose-angle/1")
    assert not stage.count()
    open_pose()
    assert value("pitch") == 21 and value("yaw") == 0
    page.keyboard.press("Escape")
    assert not stage.count()
    command("undo")
    open_pose()
    assert value("pitch") == start_pitch
    command("close")

    # The matte surrounds the image, never the exported pixels. Exercise the
    # two extremes and check desktop-to-phone resize with the panel still open.
    for ratio, w, h in [(1, 1013, 1800), (4, 1800, 1200)]:
        page.locator("select[data-ratio]").first.select_option(str(ratio))
        open_pose()
        assert page.locator('[data-orbit=format][value=selected]').get_attribute("aria-pressed") == "true"
        ratio_bounds(w, h)
        follow_ratio(False)
        stage.press("ArrowRight")
        follow_ratio()
        assert value("yaw") == 10
        ratio_bounds(w, h)
        picture(f"format-{ratio}")
        page.set_viewport_size({"width": 390, "height": 844})
        page.wait_for_function("""() => {
          const box = document.querySelector(".pose-stage canvas").getBoundingClientRect()
          return box.width < 340 && box.height < 340
        }""")
        fits()
        ratio_bounds(w, h)
        picture(f"phone-format-{ratio}")
        doc = json.loads(download("joints"))
        assert (doc["canvas_width"], doc["canvas_height"]) == (w, h)
        for name in ("map", "save"):
            assert unpack(">II", download(name)[16:24]) == (w, h)
        click("reset")
        ratio_bounds(w, h)
        follow_ratio(False)
        assert not page.locator(".pose-stage.framed").count()
        command("close")
        page.set_viewport_size({"width": 1366, "height": 820})

    # Opening from a detail card must leave the underlying selection intact.
    page.locator("select[data-ratio]").first.select_option("0")
    command("section/2")
    command("extras/pose")
    page.locator("#search-pack").fill("QP054")
    page.locator("dialog .pack-choice").filter(has_text="QP054").click()
    preview = page.locator('dialog button[data-do^="peek-entry/"]')
    preview.press("Enter")
    stage.wait_for()
    follow_ratio()
    ratio_bounds(1350, 1800)
    page.keyboard.press("Escape")
    assert preview.is_visible()
    assert preview.evaluate("b=>document.activeElement===b")
    preview.click()
    page.locator("dialog button.preview-return").click()
    assert preview.is_visible()
    command("close")
    command("section/0")

    for w, h in [(320, 568), (390, 844), (512, 320), (568, 320), (680, 360), (720, 960), (1024, 640)]:
        page.set_viewport_size({"width": w, "height": h})
        open_pose()
        fits()
        page.locator('[data-orbit="yaw"][value="180"]').click()
        assert value("yaw") == 180
        picture(f"{w}x{h}")
        follow_ratio()
        ratio_bounds(1350, 1800)
        page.locator('[data-orbit="save"]').scroll_into_view_if_needed()
        bounds = stage.bounding_box()
        assert bounds["y"] >= 0 and bounds["y"] + bounds["height"] <= h, bounds
        click("bones")
        click("reset")
        assert not page.locator(".pose-legend").is_visible()
        command("close")
        assert not stage.count()

    if args.engine == "chromium":
        # Native touch input exercises pointer capture, pinch and cancellation.
        page.set_viewport_size({"width": 390, "height": 844})
        session = page.context.new_cdp_session(page)
        session.send("Emulation.setTouchEmulationEnabled", {"enabled": True, "maxTouchPoints": 5})
        open_pose()
        bounds = stage.bounding_box()
        x, y = bounds["x"] + bounds["width"] / 2, bounds["y"] + 120

        def touch(action, radius):
            points = [{"x": x + sign * radius, "y": y, "id": i + 1}
                      for i, sign in enumerate([-1, 1])] if radius else []
            session.send("Input.dispatchTouchEvent", {"type": action, "touchPoints": points})

        phone_zoom = value("zoom")
        touch("touchStart", 44)
        touch("touchMove", 87)
        touch("touchEnd", 0)
        assert value("zoom") > min(299,phone_zoom*1.6) and value("yaw") == 0
        click("reset")
        assert value("zoom") == phone_zoom
        command("close")

    browser.close()
    assert not errors, errors


with ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(args.root))) as server:
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as playwright:
            check(playwright, f"http://127.0.0.1:{server.server_port}/")
    finally:
        server.shutdown()
print(f"3D pose controls passed in {args.engine}")
