"""Save an edited 3D camera, restore on a different display, then borrow it.

python tests/lens-browser.py --url http://127.0.0.1:3000/ --chromium /usr/bin/chromium
python tests/lens-browser.py --offline FrameCue.html --firefox
"""
import argparse
from contextlib import nullcontext
from io import BytesIO
import json
from pathlib import Path
from urllib.parse import urlsplit
from zipfile import ZipFile

from playwright.sync_api import expect, sync_playwright
from standalone import single_file


def stable_png(payload):
    # Firefox can attach a different 16-byte deBG token for each canvas export.
    # Compare every other chunk, including every compressed pixel and its CRC.
    assert payload.startswith(b"\x89PNG\r\n\x1a\n")
    chunks, offset = [], 8
    while offset < len(payload):
        length = int.from_bytes(payload[offset:offset + 4], "big")
        end = offset + length + 12
        assert end <= len(payload)
        if payload[offset + 4:offset + 8] != b"deBG" or length != 16:
            chunks.append(payload[offset:end])
        offset = end
    assert chunks and chunks[-1][4:8] == b"IEND"
    return chunks


def exercise(browser, url, args):
    errors, requests = [], []

    def fresh(w, h, number):
        page = browser.new_page(viewport={"width": w, "height": h}, locale="zh-CN")
        page.set_default_timeout(45000)
        page.on("pageerror", lambda err: errors.append(str(err)))
        page.on("request", lambda req: requests.append(req.url) if req.url.startswith("http") else None)
        page.goto(url + "#studio=" + str(number), timeout=120000)
        page.locator('[data-do="book-use/' + str(number - 1) + '"]').click()
        return page

    def button(cmd):
        return p.locator(f'button[data-do="{cmd}"]:visible').last

    def download(cmd):
        with p.expect_download(timeout=65000) as result:
            button(cmd).click()
        return Path(result.value.path()).read_bytes()

    def screenshot(name):
        if args.screenshots:
            p.mouse.move(0, 0)
            p.wait_for_function("document.querySelector('#snack').hidden")
            p.locator("dialog[open] > section, dialog[open] > .popup").first.screenshot(
                path=args.screenshots / (name + ".png"))

    def read_zip():
        expect(button("produce/zip")).to_be_enabled(timeout=55000)
        with ZipFile(BytesIO(download("produce/zip"))) as z:
            return {n: z.read(n) for n in z.namelist()}

    def bounds():
        assert p.evaluate("""() => [...document.querySelectorAll(
            '.prod-panel,.prod-controls,.prod-lens,.pose-format,.saved-title,.prod-top,.prod-stage'
            )].every(el=>el.scrollWidth<=el.clientWidth+1)""")
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth+1")

    p = fresh(1536, 930, 47)
    first = p.locator(".desk .paragraphs .passage > div").all_text_contents()
    button("pose3d").click()
    expect(p.locator('[data-orbit=format][value="selected"]')).to_have_attribute("aria-pressed","true")
    p.locator('[data-orbit=format][value="viewport"]').click()
    p.locator('[data-orbit=yaw][value="45"]').click()
    p.locator('[data-view=pitch]').press("ArrowRight")
    p.locator(".pose-stage canvas").press("Shift+ArrowRight")
    p.locator('[data-orbit=prepare]').click()
    button("produce/lang/en").click()
    original = read_zip()
    before = json.loads(original["shot.json"])["orbit"]
    assert before["yaw"] == 45 and before["panX"] and not before["followRatio"], before
    button("produce/save-orbit").click()
    expect(button("produce/save-orbit")).to_have_text("已存机位")
    bounds()
    screenshot("lens-saved")
    button("produce/refs/off").click()
    expect(button("produce/save-orbit")).to_be_enabled()
    button("produce/save-orbit").click()
    expect(button("produce/save-orbit")).to_have_text("已存机位")
    p.keyboard.press("Escape")
    p.locator('[data-view=pitch]').press("ArrowRight")
    p.locator('[data-orbit=prepare]').click()
    expect(button("produce/refs/off")).to_have_attribute("aria-pressed", "true")
    expect(button("produce/lang/en")).to_have_attribute("aria-pressed", "true")
    button("close").click()
    assert first == p.locator(".desk .paragraphs .passage > div").all_text_contents()
    button("library").click()
    expect(p.locator(".saved-item")).to_have_count(2)
    p.locator("#search-saved").fill("机位")
    expect(p.locator(".saved-item")).to_have_count(2)
    expect(p.locator("[data-saved-view] canvas")).to_have_count(2, timeout=20000)
    expect(p.locator(".saved-item").first).to_contain_text("纯文字")
    expect(p.locator(".saved-item").last).to_contain_text("配合参考图")
    screenshot("lens-library")
    data = download("export")
    items = json.loads(data)["items"]
    assert [x["orbit"]["references"] for x in items] == [False, True]
    assert b"data:image/" not in data
    p.close()

    p = fresh(390, 844, 48)
    second = p.locator(".desk .paragraphs .passage > div").all_text_contents()
    assert first != second
    button("library").click()
    with p.expect_file_chooser() as pick:
        button("import").click()
    pick.value.set_files({"name": "frames.json", "mimeType": "application/json", "buffer": data})
    expect(p.locator(".saved-item")).to_have_count(2)
    bounds()
    button("resume/1").click()
    restored = read_zip()
    for name in ("prompt.txt", "02-pose.json"):
        assert restored[name] == original[name], name
    for name in ("02-pose.png", "03-depth.png", "04-mask.png"):
        assert stable_png(restored[name]) == stable_png(original[name]), name
    assert json.loads(restored["shot.json"])["orbit"] == before
    assert restored["shot.json"] == original["shot.json"]
    assert all(x["recipe"]["builtInBook"] for x in items)
    button("produce/lang/sd").click()
    button("produce/refs/off").click()
    bounds()
    button("produce/back").click()
    expect(p.locator('[data-orbit="format"][value="stored"]')).to_have_attribute("aria-pressed", "true")
    p.set_viewport_size({"width": 320, "height": 640})
    bounds()
    screenshot("lens-original-frame")
    with p.expect_download() as result:
        p.locator('[data-orbit=joints]').click()
    assert json.loads(Path(result.value.path()).read_bytes()) == json.loads(original["02-pose.json"])
    p.locator('[data-orbit=prepare]').click()
    expect(button("produce/lang/sd")).to_have_attribute("aria-pressed","true")
    expect(button("produce/refs/off")).to_have_attribute("aria-pressed","true")
    button("produce/back").click()
    button("pose-return").click()
    button("load/0").click()
    expect(button("produce/refs/off")).to_have_attribute("aria-pressed", "true")
    assert len(read_zip()) == 4
    button("close").click()
    assert p.locator(".desk .paragraphs .passage > div").all_text_contents() == second

    p.set_viewport_size({"width": 1440, "height": 931})
    button("library").click()
    button("borrow-view/1").click()
    expect(button("produce/view/compare")).to_have_attribute("aria-pressed", "true", timeout=60000)
    expect(button("produce/view/compare")).to_have_text("同机位对照")
    screenshot("lens-outfits")
    paired = read_zip()
    assert len(paired) == 10 and "04-mask.png" in paired
    assert json.loads(paired["shot.json"])["orbit"] == before
    assert paired["prompt.txt"] != original["prompt.txt"]
    assert paired["02-pose.json"] != original["02-pose.json"]
    assert all("comparison" not in name for name in paired)
    button("produce/zoom").click()
    p.locator('.prod-inspect [data-focus="face"]').click()
    expect(button("produce/picture")).to_contain_text("下载局部")
    button("produce/zoom").click()
    p.locator("input.prod-file").set_input_files(
        {"name": "check.png", "mimeType": "image/png", "buffer": paired["02-pose.png"]})
    button("produce/baseline").click()
    expect(button("produce/view/compare")).to_have_text("同机位对照")
    button("close").click()
    assert p.locator(".desk .paragraphs .passage > div").all_text_contents() == second
    button("library").click()
    button("recipe-only/0").click()
    expect(p.locator(".desk .variant-label")).to_contain_text("#047")
    assert not errors, errors
    assert all(urlsplit(r)[:2] == urlsplit(url)[:2] and not urlsplit(r).path.startswith("/api/") for r in requests)
    if args.offline:
        assert all(r.split("#")[0] == url for r in requests)
    p.close()
    print("Reopened 3D lens and identical controls, text-only mode, borrowing and isolation passed")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="http://127.0.0.1:3000/")
    parser.add_argument("--offline", type=Path)
    parser.add_argument("--screenshots", type=Path)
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
            app = pw.chromium.launch(executable_path=opts.chromium)
        try:
            exercise(app, site, opts)
        finally:
            app.close()
