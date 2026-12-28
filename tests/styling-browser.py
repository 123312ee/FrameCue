"""End-to-end checks for the gallery, recommends, reference exports and 3D return.

    python tests/styling-browser.py --url http://127.0.0.1:3000/ --chromium /usr/bin/chromium
    python tests/styling-browser.py --offline FrameCue.html --firefox
"""

import argparse
import re
from contextlib import nullcontext
import json
from pathlib import Path
from struct import unpack
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright
from standalone import single_file


def exercise(browser, url, args):
    page = browser.new_page(viewport={"width": 390, "height": 844}, locale="zh-CN")
    page.set_default_timeout(15000)
    errors = []
    requests = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("request", lambda req: requests.append(req.url) if req.url.startswith("http") else None)
    page.on("response", lambda resp: errors.append((resp.url, resp.status)) if resp.status >= 400 else None)
    page.goto(url, wait_until="networkidle", timeout=115000)
    dialog = page.locator("dialog[open]")

    def control(cmd):
        return page.locator(f'button[data-do="{cmd}"]:visible').last

    def click(cmd):
        control(cmd).click()

    def png():
        with page.expect_download() as d:
            click("ref-save")
        data = Path(d.value.path()).read_bytes()
        assert data[:8] == b"\x89PNG\r\n\x1a\n" and unpack(">II", data[16:24]) == (300, 400)
        return d.value.suggested_filename, data

    def snapshot(name):
        if args.screenshots:
            page.mouse.move(0, 0)
            page.wait_for_timeout(450)
            page.screenshot(path=args.screenshots / (name + ".png"))

    def layout():
        bad = page.evaluate("""() => Array.from(document.querySelectorAll(
            'dialog[open],.popup,.pop-text,.gallery-kinds,.library-sources,.set-body,.set-detail,.set-foot,.ref-views,.suggest-actions,.look-suggestion,.stylist-scroll,.taste-label,.book-sources,.set-filters'
        )).filter(e=>e.clientWidth && e.scrollWidth>e.clientWidth+2)
        .map(e=>[e.className,e.scrollWidth,e.clientWidth])""")
        assert not bad, (page.viewport_size, bad)
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")

    def preview_and_back(cmd, title, escape=False):
        click(cmd)
        expect(dialog.locator(".pose-stage canvas")).to_be_visible()
        expect(dialog.locator("[data-apply]")).to_have_count(0)
        dialog.locator('[data-orbit="bones"]').click()
        if escape:
            page.keyboard.press("Escape")
        else:
            click("pose-return")
        expect(dialog.locator("h2")).to_contain_text(title)
        expect(dialog.locator(".pose-stage")).to_have_count(0)

    # Landscape uses a scrollable sheet, portrait has a separately scrolling list.
    for width, height in ((844, 390), (320, 568)):
        page.set_viewport_size({"width": width, "height": height})
        for gallery in (True, False):
            click("extras/all" if gallery else "quick-book")
            pane = (".gallery" if gallery else ".book-dialog") if height < 565 else (
                ".catalog-scroll" if gallery else ".mix-scroll"
            )
            target = (dialog.locator('.gallery-box .pack-choice[data-do^="detail/"]').last
                      if gallery else dialog.locator('[data-do="book-view/5"]').first)
            target.evaluate("b=>b.scrollIntoView({block:'center',behavior:'instant'})")
            before = dialog.locator(pane).evaluate("el=>el.scrollTop")
            target.click()
            click("back-gallery" if gallery else "book-back")
            after = dialog.locator(pane).evaluate("el=>el.scrollTop")
            assert before > 10 and abs(before - after) < 12, (pane, before, after)
            click("close")
    page.set_viewport_size({"width": 390, "height": 844})
    # Entering the stylist from the gallery must not replace a light or scene lock.
    click("section/3")
    expect(control("set/light/0")).to_have_attribute("aria-pressed", "true")
    click("lock/light")

    def style_scene(code):
        click("extras/all")
        click("extras-tab/scene")
        dialog.locator("#search-pack").fill(code)
        dialog.locator(".gallery-box .pack-choice").first.click()
        dialog.locator('[data-do^="with-card/"]').click()

    style_scene("BS1")
    click("recommend/use/0")
    click("section/3")
    expect(control("set/light/0")).to_have_attribute("aria-pressed", "true")
    expect(control("lock/light")).to_have_attribute("aria-label", re.compile("解锁光线"))
    click("lock/scene")
    style_scene("BS2")
    expect(page.locator("#snack")).to_contain_text("解锁「场景」")
    expect(dialog.locator(".look-suggestion")).to_have_count(0)
    click("close")
    click("lock/scene")
    click("lock/light")

    # An anchored pose or a book can be inspected before changing the live sketch.
    initial = page.locator(".variant-label").inner_text()
    click("extras/all")
    click("shelf/views")
    click("extras-tab/outfit")
    expect(dialog.locator(".results-bar")).to_contain_text("236 张")
    dialog.locator("#search-pack").fill("WC003")
    dialog.locator(".gallery-box .pack-choice").first.click()
    a, front = png()
    assert a == "FrameCue-WC003-front.png"
    control("ref-view/0").focus()
    page.keyboard.press("End")
    expect(control("ref-view/3")).to_have_attribute("aria-pressed", "true")
    b, back = png()
    assert b == "FrameCue-WC003-back.png" and front != back
    snapshot("angles")
    click("back-gallery")
    click("extras-tab/pose")
    dialog.locator("#search-pack").fill("QP054")
    dialog.locator(".gallery-box .pack-choice").first.click()
    preview_and_back(dialog.locator('[data-do^="peek-entry/"]').get_attribute("data-do"), "QP054", True)
    dialog.locator('[data-do^="with-card/"]').click()
    expect(control("recommend/pin/pose")).to_have_attribute("aria-pressed", "true")
    expect(dialog.locator(".look-suggestion")).to_have_count(3)
    for w, h in [(320, 640), (1280, 854), (390, 844)]:
        page.set_viewport_size({"width": w, "height": h})
        layout()
        assert dialog.locator(".suggest-view").evaluate_all("""buttons=>buttons.every(b=>{
            const a=b.querySelector('.suggest-shot').getBoundingClientRect()
            const z=b.querySelector('.suggest-strip').getBoundingClientRect()
            return b.offsetHeight>0 && a.height>=105 && (a.right<=z.left+1 || a.bottom<=z.top+1)
        })""")
    # The three visible cards use separate projected scenes. A response
    # from a previous batch must never replace one of the new models.
    cards = dialog.locator(".suggest-shot .fc-lit canvas.fc-surface")
    expect(cards).to_have_count(3, timeout=25000)
    assert cards.evaluate_all("els=>els.every(c=>c.width>0 && c.height>0)")
    snapshot("pinned")
    control("recommend/inspect/0").focus()
    page.keyboard.press("Enter")
    expect(dialog.locator(".style-detail-art .board-actor")).to_be_visible(timeout=12000)
    preview_and_back("recommend/peek/0", "第 1 套")
    click("recommend/back")
    assert page.locator(".variant-label").inner_text() == initial
    expect(cards).to_have_count(3, timeout=25000)
    cards.evaluate_all("els=>els.forEach((el,i)=>el.dataset.proof=String(i))")
    titles = dialog.locator(".suggest-caption").all_inner_texts()
    click("recommend/like/0")
    expect(control("recommend/like/0")).to_have_attribute("aria-pressed", "true")
    click("recommend/less/1")
    expect(control("recommend/less/1")).to_have_attribute("aria-pressed", "true")
    assert dialog.locator(".suggest-caption").all_inner_texts() == titles
    expect(cards).to_have_count(3, timeout=25000)
    assert cards.evaluate_all("els=>els.every((el,i)=>el.dataset.proof===String(i))")
    click("recommend/preferences")
    click("recommend/toggle")
    expect(control("recommend/toggle")).to_have_attribute("aria-checked", "false")
    expect(dialog.locator(".vote-btn")).to_have_count(0)
    click("close")
    page.reload(wait_until="networkidle", timeout=115000)
    click("recommend/open")
    expect(control("recommend/toggle")).to_have_attribute("aria-checked", "false")
    click("recommend/toggle")
    click("recommend/clear")
    click("recommend/cancel")
    expect(dialog.locator(".taste-label")).to_contain_text("1 喜欢 · 1 少推荐")
    click("recommend/clear")
    click("recommend/reset")
    expect(dialog.locator(".taste-label")).to_contain_text("0 喜欢 · 0 少推荐")
    assert page.evaluate("localStorage.getItem('framecue.taste.1')") is None
    click("recommend/use/0")
    print("Gallery, PNG export, 3D returns, keyboard, local preferences and pause/reset OK")

    click("quick-book")
    click("book-new")
    expect(dialog.locator(".book-head small")).to_contain_text("286 / 460")
    click("book-dressed")
    expect(dialog.locator(".book-head small")).to_contain_text("60 / 460")
    dialog.locator("#search-book").fill("425")
    click("book-view/424")
    expect(dialog.locator(".book-set > span")).to_have_count(3)
    preview_and_back("peek-book/424", "425", True)
    click("book-use/424")
    click("mode/board")
    expect(page.locator(".stage .trim .board-tile")).to_have_count(3)
    snapshot("styled")
    click("selection")
    expect(dialog.locator(".selected-set button")).to_have_count(3)
    click("accent/selection/accessory")
    click("accent/clear")
    click("accent/back")
    expect(dialog.locator(".selected-set button")).to_have_count(3)
    click("accent/selection/light")
    click("accent/clear")
    for kind, code in [("light", "XL001"), ("prop", "XT001"), ("accessory", "XC445"), ("furniture", "XF003")]:
        click("accent/tab/" + kind)
        field = dialog.locator("#find-set")
        field.fill("无匹配xyz")
        expect(dialog.locator(".set-card")).to_have_count(0)
        field.fill(code.lower())
        expect(dialog.locator(".set-card")).to_have_count(1)
        click("accent/choose/" + code)
        layout()
    expect(dialog.locator(".set-summary")).to_contain_text("已选 4 项")
    for w, h in [(320, 640), (740, 560), (844, 390), (990, 840), (1366, 900), (390, 844)]:
        page.set_viewport_size({"width": w, "height": h})
        layout()
    click("accent/tab/furniture")
    snapshot("details")
    click("accent/apply")
    expect(page.locator(".stage .trim .board-tile")).to_have_count(4)
    click("section/3")
    click("set/light/1")
    expect(page.locator(".stage .trim .board-tile")).to_have_count(3)
    click("undo")
    expect(page.locator(".stage .trim .board-tile")).to_have_count(4)
    click("section/4")
    click("set/frame/3")
    expect(page.locator(".stage .trim .board-tile")).to_have_count(1)
    click("set/frame/1")
    expect(page.locator(".stage .trim .board-tile")).to_have_count(4)
    click("section/1")
    click("accent/studio/prop")
    click("accent/clear")
    click("accent/apply")
    expect(page.locator(".stage .trim .board-tile")).to_have_count(0)
    assert not errors, errors
    assert all(x.startswith(url) for x in requests)
    if args.offline:
        assert set(requests) == {url}
    print("60 styled looks, crop-aware props, uncommitted edits, narrow screens and network isolation OK")
    page.close()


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
