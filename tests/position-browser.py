"""Exercise the local comparison tool against the shipped portrait and a blank frame.

python tests/position-browser.py --url http://127.0.0.1:3000/ --chromium /usr/bin/chromium
python tests/position-browser.py --offline FrameCue.html --firefox
"""

import argparse
import base64
from contextlib import nullcontext
from io import BytesIO
from pathlib import Path
from struct import unpack
from urllib.parse import urlsplit
from zipfile import ZipFile

from playwright.sync_api import expect, sync_playwright
from standalone import single_file


def exercise(browser, url, args):
    page = browser.new_page(viewport={"width": 1572, "height": 978}, locale="zh-CN")
    page.set_default_timeout(50000)
    errors, network = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda req: network.append((req.url, req.method)) if req.url.startswith("http") else None)
    page.add_init_script("""Object.defineProperty(navigator, 'clipboard',
        {value: {writeText: async value => {window.copied = value}}})""")
    if args.no_model:
        page.add_init_script("""const nativeFetch = window.fetch.bind(window);
        window.fetch=(input, ...args)=>String(input).includes('pose.task')
          ? Promise.reject(new Error('offline model unavailable')) : nativeFetch(input,...args);""")
    if args.interrupt:
        page.add_init_script("""const nativeFetch = window.fetch.bind(window)
        window.fetch = async (input,...args)=>{
            if (String(input).includes('pose.task') && !window.resumeModel)
                await new Promise(done=>window.resumeModel=done)
            return nativeFetch(input,...args)
        }
        const rawDecode=Image.prototype.decode
        Image.prototype.decode = async function(...args) {
            if(this.src.startsWith('blob:') && window.holdImage)
                await new Promise(done=>window.finishImage=done)
            return rawDecode.apply(this,args)
        }""")
    page.goto(url + "#studio=430&view=compare", wait_until="domcontentloaded", timeout=120000)

    def cmd(name):
        return page.locator('[data-do="produce/' + name + '"]')

    def control(name):
        return page.locator('[data-align="' + name + '"]')

    def get_file(button):
        with page.expect_download(timeout=60000) as result:
            button.click()
        return Path(result.value.path()).read_bytes()

    def shot(name):
        if args.screenshots:
            page.mouse.move(1, 1)
            page.locator(".align-box").screenshot(path=args.screenshots / ("position-" + name + ".png"))

    def check_frame(width, height):
        page.set_viewport_size({"width": width, "height": height})
        assert page.evaluate("""() => [document.documentElement, ...document.querySelectorAll(
          '.align-box,.align-nav,.align-main,.align-side,.align-detail,.align-joints,.prod-meta,.prod-stage,.align-box .pop-head'
        )].every(el => el.scrollWidth <= el.clientWidth + 1)"""), width
        assert page.evaluate("""() => [...document.querySelectorAll('.align-plots canvas:not([hidden])')]
          .every(el => el.clientWidth > 50 && el.clientHeight > 50 &&
          Math.abs(el.clientWidth/el.clientHeight-el.width/el.height) < .02)"""), width

    def photo(width, height):
        raw = page.evaluate("""([w,h])=>{
            const c = document.createElement('canvas')
            c.width=w; c.height=h; const ctx=c.getContext('2d')
            ctx.fillStyle='#fcf8ee';ctx.fillRect(0,0,w,h)
            return c.toDataURL('image/png').split(',')[1]
        }""", [width, height])
        page.locator("input.prod-file").set_input_files({
            "name": "blank-photo.png", "mimeType": "image/png", "buffer": base64.b64decode(raw)})
        expect(page.locator(".prod-caption")).to_contain_text("本地成图", timeout=30000)

    expect(cmd("view/compare")).to_have_attribute("aria-pressed", "true", timeout=100000)
    assert not any("/vision/" in req for req, _ in network)
    initial = page.locator(".prod-read").inner_text()
    cmd("check").click()
    if args.interrupt:
        page.wait_for_function("!!window.resumeModel")
        control("close").click()
        expect(page.locator(".align-box")).to_have_count(0)
        cmd("check").click()
        page.evaluate("window.resumeModel()")
    page.locator(".align-overview").first.wait_for()
    def mark(n, x, y):
        page.locator(f'[data-mark="{n}"]').click()
        page.locator('[data-coordinate=x]').fill(str(x))
        page.locator('[data-coordinate=y]').fill(str(y))
        page.locator('[data-coordinate=y]').press("Enter")
        expect(page.locator(f'[data-mark="{n}"] small')).to_have_text("手动")

    if args.no_model or "暂时无法定位" in page.locator(".align-side").inner_text():
        assert args.no_model or args.allow_unavailable
        expect(page.locator(".align-side")).to_contain_text("暂时无法定位")
        expect(control("save")).to_be_disabled()
        expect(control("overlay")).to_be_disabled()
        control("edit").click()
        mark(2, 34, 26)
        mark(3, 33.8, 44)
        mark(4, 44, 42)
        page.locator('[data-mark="5"]').click()
        canvas = page.locator('[data-image="photo"]')
        canvas.click(position={"x": canvas.bounding_box()["width"] * .6,
                               "y": canvas.bounding_box()["height"] * .26})
        expect(page.locator("[data-mark='5'] small")).to_have_text("手动")
        shot("manual")
        check_frame(320, 640)
        check_frame(1536, 960)
        page.locator('[data-mark-action=finish]').click()
        expect(control("overlay")).to_be_enabled()
        expect(page.locator(".align-edit")).to_contain_text("手动 4")
        expect(page.locator(".align-joints button")).to_have_count(4)
        control("edit").click()
        page.locator('[data-mark-action=skip]').click()
        page.locator('[data-mark-action=finish]').click()
        expect(control("overlay")).to_be_disabled()
        expect(page.locator(".align-edit")).to_contain_text("跳过 1")
        expect(page.locator(".align-overview strong").last).to_have_text("—")
        control("close").click()
        expect(cmd("zip")).to_be_enabled()
        assert page.locator(".prod-read").inner_text() == initial
        assert not errors, errors
        print("Manual comparison is available without a position model")
        return

    count = page.locator(".align-joints button").count()
    assert 8 <= count <= 12, count
    assert 0 < float(page.locator(".align-overview strong").last.inner_text().strip("%")) < 15
    check_frame(1572, 978)
    shot("pair")
    page.locator('[data-point="4"]').click()
    expect(page.locator(".align-detail strong")).to_have_text("右腕")
    control("copy").click()
    page.wait_for_function("window.copied?.includes('人物自身的右腕')")
    pair = get_file(control("save"))
    assert pair[:8] == b"\x89PNG\r\n\x1a\n"
    assert unpack(">II", pair[16:24]) == (2256, 1686)
    control("overlay").click()
    expect(page.locator('[data-image="target"]')).to_be_hidden()
    expect(page.locator('[data-image="photo"]')).to_be_visible()
    shot("overlay")
    over = get_file(control("save"))
    assert unpack(">II", over[16:24]) == (1160, 1686)
    assert pair != over
    control("edit").click()
    mark(4, 38.5, 41)
    page.keyboard.press("Escape")
    expect(page.locator(".align-edit")).to_contain_text("手动 0")
    control("edit").click()
    mark(4, 43.2, 49)
    page.locator('[data-mark-action=reset]').click()
    expect(page.locator('[data-mark="4"] small')).to_have_text("自动")
    page.locator('[data-coordinate=x]').fill("103")
    page.locator('[data-mark-action=finish]').click()
    expect(page.locator(".mark-note")).to_contain_text("0 至 100")
    page.locator('[data-coordinate=x]').fill("43.2")
    page.locator('[data-coordinate=y]').fill("49")
    page.locator('[data-mark="3"]').click()
    expect(page.locator('[data-mark="4"] small')).to_have_text("手动")
    page.locator('[data-coordinate=x]').fill("33.6")
    page.locator('[data-mark-action=finish]').click()
    expect(page.locator(".align-edit")).to_contain_text("手动 2")
    assert get_file(control("save")) != over
    for w, h in [(1280, 720), (1024, 768), (844, 390), (390, 844), (320, 640)]:
        check_frame(w, h)
    control("pair").click()
    check_frame(390, 844)
    shot("mobile")
    check_frame(320, 640)
    page.keyboard.press("Escape")
    expect(page.locator(".align-box")).to_have_count(0)
    expect(page.locator(".prod-panel")).to_be_visible()
    page.set_viewport_size({"width": 1366, "height": 900})
    assert page.locator(".prod-read").inner_text() == initial
    assert not any(("objects.tflite" in r or "hands.task" in r) for r, _ in network)
    n = len(network)
    cmd("lang/en").click()
    cmd("check").click()
    expect(page.locator(".align-detail")).to_be_visible()
    assert len(network) == n
    expect(page.locator(".align-edit")).to_contain_text("手动 0")
    page.locator('[data-point="7"]').click()
    control("copy").click()
    page.wait_for_function("window.copied?.includes('left wrist')")
    control("close").click()
    cmd("trial").click()
    expect(page.locator(".prod-caption")).to_contain_text("本地试拍")
    cmd("check").click()
    expect(page.locator(".align-overview")).to_be_visible()
    expect(page.locator(".align-legend")).to_contain_text("本地试拍")
    shot("trial")
    control("close").click()
    cmd("revert").click()
    if args.interrupt:
        n = len(network)
        cmd("trial").click()
        expect(page.locator(".prod-caption")).to_contain_text("本地试拍")
        cmd("check").click()
        expect(page.locator(".align-overview")).to_be_visible()
        assert len(network) == n
        control("close").click()
        cmd("revert").click()
        page.evaluate("window.holdImage=true")
        raw = page.evaluate("""()=>{const c=document.createElement('canvas')
            c.width=1545;c.height=2000;return c.toDataURL().split(',')[1]}""")
        page.locator("input.prod-file").set_input_files({
            "name": "portrait.png", "mimeType": "image/png", "buffer": base64.b64decode(raw)})
        page.wait_for_function("!!window.finishImage")
        expect(cmd("check")).to_be_disabled()
        page.evaluate("window.holdImage=false;window.finishImage()")
        expect(cmd("check")).to_be_enabled()
        cmd("check").click()
        # The original 1545 × 2000 is exactly 3% wider than 3:4. Its
        # resized preview (1159 × 1500) would fail this boundary check.
        expect(control("edit")).to_be_visible()
        expect(page.locator(".align-note")).not_to_contain_text("画幅相差")
        control("close").click()
        cmd("revert").click()
        photo(1546, 2000)
        cmd("check").click()
        expect(page.locator(".align-note")).to_contain_text("画幅相差")
        control("close").click()
        cmd("revert").click()
    input_before = get_file(cmd("zip"))
    photo(420, 220)
    cmd("check").click()
    expect(page.locator(".align-note")).to_contain_text("画幅相差")
    expect(control("save")).to_be_disabled()
    expect(control("overlay")).to_be_disabled()
    expect(page.locator(".align-joints")).to_have_count(0)
    control("close").click()
    cmd("revert").click()
    photo(300, 400)
    cmd("check").click()
    expect(page.locator(".align-note")).to_contain_text("未找到")
    expect(page.locator(".align-overview strong").last).to_have_text("—")
    control("close").click()
    input_after = get_file(cmd("zip"))
    with ZipFile(BytesIO(input_before)) as a, ZipFile(BytesIO(input_after)) as b:
        assert sorted(a.namelist()) == sorted(b.namelist()) and len(a.namelist()) == 10
        assert a.read("04-mask.png").startswith(b"\x89PNG") and a.read("04-mask.png") == b.read("04-mask.png")
        assert a.read("prompt.txt") == b.read("prompt.txt")
        assert a.read("02-pose.json") == b.read("02-pose.json")
        assert not any("check" in name or "blank" in name for name in b.namelist())
    assert not errors, errors
    assert all(urlsplit(r)[:2] == urlsplit(url)[:2] and method == "GET" and
               not urlsplit(r).path.startswith("/api/") for r, method in network)
    if args.offline:
        assert all(r.split("#")[0] == url for r, _ in network)
    page.close()
    print("Local pose geometry, export, device sizes, cache, language and privacy passed", count)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="http://127.0.0.1:3000/")
    parser.add_argument("--offline", type=Path)
    parser.add_argument("--screenshots", type=Path)
    parser.add_argument("--no-model", action="store_true")
    parser.add_argument("--interrupt", action="store_true", help="Pause model and photo loading on a local server")
    parser.add_argument("--allow-unavailable", action="store_true")
    targets = parser.add_mutually_exclusive_group()
    targets.add_argument("--chromium")
    targets.add_argument("--firefox", action="store_true")
    targets.add_argument("--webkit", nargs="?", const="")
    opts = parser.parse_args()
    if urlsplit(opts.url).hostname not in ("localhost", "127.0.0.1", "::1"):
        parser.error("Use a public-edition test server on loopback.")
    if opts.screenshots:
        opts.screenshots.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw, (single_file(opts.offline) if opts.offline else nullcontext(opts.url)) as site:
        if opts.webkit is not None:
            app = pw.webkit.launch(executable_path=opts.webkit or None)
        elif opts.firefox:
            app = pw.firefox.launch()
        else:
            app = pw.chromium.launch(executable_path=opts.chromium, args=["--enable-unsafe-swiftshader"])
        try:
            exercise(app, site, opts)
        finally:
            app.close()
