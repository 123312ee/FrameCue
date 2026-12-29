"""Verify the production handoff, offline path, and local image comparison.

python tests/production-browser.py --url http://127.0.0.1:3000/ --chromium /usr/bin/chromium
python tests/production-browser.py --offline FrameCue.html --firefox
"""
import argparse
import hashlib
from contextlib import nullcontext
from io import BytesIO
import json
from pathlib import Path
from struct import unpack
from urllib.parse import urlsplit
from zipfile import ZipFile
from playwright.sync_api import expect, sync_playwright
from standalone import single_file


def png(data):
    assert data[:8] == b"\x89PNG\r\n\x1a\n"
    return unpack(">II", data[16:24])


def exercise(browser, url, args):
    page = browser.new_page(viewport={"width": 1536, "height": 960}, locale="zh-CN", reduced_motion="reduce")
    page.set_default_timeout(20000)
    errors, requests = [], []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.on("request", lambda req: requests.append(req.url) if req.url.startswith("http") else None)
    page.on("response", lambda res: errors.append(str(res.status)+" "+res.url) if res.status >= 400 else None)
    page.add_init_script("""Object.defineProperty(navigator,'clipboard',
        {value:{writeText:async text=>{window.actualCopy=text}}})""")
    page.goto(url+"#studio=425", wait_until="networkidle", timeout=125000)
    dialog = page.locator("dialog[open]")

    def button(command):
        return page.locator(f'button[data-do="{command}"]:visible').last

    def click(command):
        button(command).click()

    def shot(name, selector=None):
        if args.screenshots:
            page.mouse.move(0, 0)
            page.wait_for_timeout(380)
            target = page.locator(selector).first if selector else page
            target.screenshot(path=args.screenshots/(name+".png"))

    def download(command):
        with page.expect_download(timeout=30000) as state:
            click(command)
        return Path(state.value.path()).read_bytes()

    def start():
        click("produce/open")
        expect(dialog.locator(".prod-art canvas")).to_be_visible(timeout=20000)
        expect(button("produce/zip")).to_be_enabled()
        assert dialog.locator(".prod-panel i[data-lucide]").count()==0

    def layout(width, height):
        page.set_viewport_size({"width":width,"height":height})
        bad = page.evaluate("""() => Array.from(document.querySelectorAll(
            'dialog[open],.prod-panel,.prod-layout,.prod-header,.prod-controls,.prod-read,.prod-stage,.prod-top,.prod-foot,.prod-tile,.prod-meta,.prod-art'
          )).filter(e=>e.clientWidth+2<e.scrollWidth).map(e=>[e.className,e.clientWidth,e.scrollWidth])""")
        assert not bad, (width, bad)
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
        if width >= 1024 and height >= 720:
            expect(button("produce/zip")).to_be_in_viewport()
            expect(button("produce/picture")).to_be_in_viewport()

    def reset():
        page.keyboard.press("Escape")
        expect(page.locator(".prod-panel")).to_have_count(0)
        expect(page.locator(".prod-file")).to_have_count(0)

    click("book-use/424")
    expect(page.locator(".desk .plate.photo")).to_have_count(1)
    page.wait_for_function('document.querySelector("#snack").hidden')
    shot("park-studio")
    click("mode/diagram")
    expect(page.locator(".desk canvas.fc-surface")).to_be_visible()
    shot("park-surface")
    click("projection/flat")
    expect(page.locator(".desk canvas.fc-surface")).to_have_count(0)
    expect(page.locator(".desk svg.fashion")).to_be_visible()
    shot("park-drawing")
    click("projection/solid")
    click("full")
    expect(dialog.locator(".expanded canvas.fc-surface")).to_be_visible()
    click("close")
    click("mode/board")
    expect(page.locator(".desk .board-actor")).to_be_visible()
    expect(page.locator(".desk .board .trim")).to_have_count(5)
    info=page.locator(".desk .board-foot .b-info")
    assert info.evaluate("x=>x.clientWidth>=x.parentElement.clientWidth*.9")
    shot("park-board")
    click("mode/diagram")
    original=page.locator(".desk .paragraphs").inner_text()
    start()
    expect(button("produce/view/sample")).to_have_attribute("aria-pressed","true")
    expect(dialog.locator(".prod-tile")).to_have_count(6)
    expect(dialog.locator(".prod-fabric")).to_contain_text("棉府绸")
    text=dialog.locator(".prod-positive").inner_text()
    assert "FACE" in text and "脚在画面中部偏右" in text
    click("produce/copy")
    page.wait_for_function("window.actualCopy!==undefined")
    assert page.evaluate("window.actualCopy")==text
    click("produce/part/motion")
    expect(button("produce/copy")).to_contain_text("复制动作")
    segment=dialog.locator(".prod-positive").inner_text()
    assert "脚在画面中部偏右" in segment and segment in text and "眼尾" not in segment
    click("produce/copy")
    page.wait_for_function("x=>window.actualCopy===x",arg=segment)
    click("produce/part/fabric")
    expect(dialog.locator(".prod-positive")).to_contain_text("格纹")
    fabric=dialog.locator(".prod-positive").inner_text()
    assert fabric.startswith("棉府绸。") and fabric[4:] in text
    expect(dialog.locator(".prod-pieces button")).to_have_count(2)
    with page.expect_download() as detail:
        dialog.get_by_role("button",name="下载人台局部 PNG").click()
    assert png(Path(detail.value.path()).read_bytes())[1]>250
    # A fragment is for the clipboard only. The bundle below must contain the full text.
    click("produce/view/compare")
    if args.screenshots:
        page.wait_for_function('document.querySelector("#snack").hidden')
    shot("production-fabric", ".prod-panel")
    click("produce/part/all")
    shot("production", ".prod-panel")
    click("produce/part/motion")
    click("produce/zoom")
    expect(page.locator(".prod-controls")).not_to_be_visible()
    shot("park-comparison", ".prod-art canvas")
    complete=download("produce/picture")
    assert png(complete)[0]>1500
    controls=dialog.locator(".prod-inspect")
    for area in ["face","feet","hand","cloth"]:
        controls.locator(f'[data-focus="{area}"]').click()
        expect(controls.locator(f'[data-focus="{area}"]')).to_have_attribute("aria-pressed","true")
        expect(button("produce/picture")).to_contain_text("下载局部")
    shot("park-detail", ".prod-panel")
    canvas=dialog.locator(".prod-art canvas")
    crop=download("produce/picture")
    assert png(crop)==png(complete) and crop!=complete
    canvas.press("ArrowUp")
    assert download("produce/picture")!=crop
    canvas.press("Home")
    expect(controls.locator("output")).to_have_text("1×")
    assert download("produce/picture")==complete
    controls.locator('[data-focus="+"]').click()
    expect(controls.locator("output")).to_have_text("1.5×")
    click("produce/zoom")
    click("produce/view/sheet")
    shot("production-sheet", ".prod-panel")
    reference=download("produce/picture")
    assert png(reference)==(1640,1420)
    zipped=ZipFile(BytesIO(download("produce/zip")))
    assert not zipped.testzip()
    assert zipped.read("01-reference.png")==reference
    assert zipped.read("prompt.txt").decode()==text
    click("produce/part/all")
    assert dialog.locator(".prod-positive").inner_text()==text
    assert not any("sample" in n or "comparison" in n for n in zipped.namelist())
    frame=png(zipped.read("preview/composition.png"))
    assert png(zipped.read("02-pose.png"))==png(zipped.read("03-depth.png"))==frame==(1125,1500)
    points=json.loads(zipped.read("02-pose.json"))
    assert [points["canvas_width"],points["canvas_height"]]==list(frame)
    assert len(points["people"][0]["pose_keypoints_2d"])==54
    manifest=json.loads(zipped.read("shot.json"))
    assert not manifest["unavailable"] and not manifest["warnings"]
    assert manifest["shot"]["action"] in text
    assert manifest["shot"]["fabric"] in text
    for width,height in [(1920,1080),(1440,900),(1366,768),(1280,720),(1024,768),(844,390),(781,490),(390,844),(320,568)]:
        layout(width,height)
        if width in (390,1366):
            shot("production-"+str(width))
    layout(1536,960)

    click("produce/refs/off")
    click("produce/lang/en")
    english=dialog.locator(".prod-positive").inner_text()
    assert "reference sheet" not in english and "pattern" in english
    plain=ZipFile(BytesIO(download("produce/zip")))
    assert plain.read("prompt.txt").decode()==english
    assert set(plain.namelist())=={"prompt.txt","negative.txt","shot.json","先读我.txt"}
    click("produce/lang/sd")
    expect(dialog.locator(".prod-fabric")).to_have_count(0)
    assert "frame left palm on upper knee" in dialog.locator(".prod-positive").inner_text()
    reset()
    assert page.locator(".desk .paragraphs").inner_text()==original

    # Transfer a live camera. A changed angle has no matching photograph,
    # even when the underlying recipe still has a reference sample.
    click("pose3d")
    dialog.locator('[data-orbit=format][value=selected]').click()
    dialog.locator('[data-orbit=yaw][value="180"]').click()
    with page.expect_download(timeout=30000) as joints:
        dialog.locator('[data-orbit=joints]').click()
    orbit_doc=json.loads(Path(joints.value.path()).read_bytes())
    dialog.locator('[data-orbit=prepare]').click()
    expect(button("produce/zip")).to_be_enabled()
    assert not dialog.locator('[data-do="produce/view/sample"]').count()
    assert not dialog.locator('[data-do="produce/view/compare"]').count()
    prompt=dialog.locator('.prod-positive').inner_text()
    assert "背面" in prompt and "人物右手" in prompt and "FACE" not in prompt and "HAIR" not in prompt
    archive=ZipFile(BytesIO(download("produce/zip")))
    archived=json.loads(archive.read("shot.json"))
    assert archived['orbit']['yaw']==180 and archived['orbit']['followRatio']
    assert 'face' not in archived['shot']
    assert json.loads(archive.read("02-pose.json"))==orbit_doc
    assert png(archive.read('preview/composition.png'))==png(archive.read('03-depth.png'))==(1350,1800)
    assert archive.read('prompt.txt').decode()==prompt
    for width,height in [(1536,960),(1024,768),(390,844),(320,568)]:
        layout(width,height)
    layout(1536,960)
    click('produce/back')
    expect(dialog.locator('[data-view=yaw]')).to_have_value('180')
    expect(dialog.locator('[data-orbit=format][value=selected]')).to_have_attribute('aria-pressed','true')
    dialog.locator('[data-orbit=yaw][value="45"]').click()
    shot('orbit', '.pose-panel')
    dialog.locator('[data-orbit=prepare]').click()
    expect(button("produce/zip")).to_be_enabled()
    shot('orbit-studio', '.prod-panel')
    page.keyboard.press('Escape')
    expect(dialog.locator('[data-view=yaw]')).to_have_value('45')
    click('close')
    assert page.locator('.desk .paragraphs').inner_text()==original

    click('section/1')
    click('style-panel/fabric')
    expect(page.locator('.fit-main .weave canvas')).to_have_count(6)
    click('finish/cover/2')
    click('finish/fabric/3')
    click('finish/panel/2')
    expect(dialog.locator('.fit-preview.with-sample canvas')).to_be_visible()
    expect(dialog.locator('.weave-3 canvas')).to_have_attribute('width','176')
    expect(page.locator('.fit-main .weave canvas')).to_have_count(6)
    shot('swatches','.fit-dialog')
    click('apply-style')
    start()
    expect(dialog.locator('.prod-positive')).to_contain_text('FABRIC')
    expect(dialog.locator('.prod-alert')).to_contain_text('原款剪裁')
    expect(dialog.locator('.prod-fabric')).to_contain_text('蕾丝')
    click('produce/view/sheet')
    click('produce/refs/off')
    assert 'FABRIC' not in dialog.locator('.prod-positive').inner_text()
    reset()
    click('undo')
    assert page.locator('.desk .paragraphs').inner_text()==original

    # A gesture or ratio change invalidates the sample. A local result can
    # still be compared without uploading it or adding it to the archive.
    page.locator(".desk [data-ratio]").select_option("2")
    start()
    expect(dialog.locator('[data-do="produce/view/sample"]')).to_have_count(0)
    expect(dialog.locator('[data-do="produce/view/compare"]')).to_have_count(0)
    data=dialog.locator(".prod-positive").inner_text()
    before=len(requests)
    field=dialog.locator(".prod-file")
    field.set_input_files({"name":"bad.png","mimeType":"image/png","buffer":b"not an image"})
    expect(page.locator("#snack")).to_be_visible()
    expect(button("produce/upload")).to_be_enabled()
    expect(dialog.locator('[data-do="produce/view/compare"]')).to_have_count(0)
    field.set_input_files({"name":"trial.png","mimeType":"image/png","buffer":reference})
    expect(button("produce/view/compare")).to_have_attribute("aria-pressed","true")
    expect(dialog.locator(".prod-caption")).to_contain_text("本地成图")
    click("produce/view/composition")
    # Reuse an actual canvas snapshot to exercise the desktop drop path.
    dialog.locator(".prod-art").evaluate("""async el=>{
         const bytes=await new Promise(ok=>el.querySelector('canvas').toBlob(ok,'image/png'))
         const transfer=new DataTransfer()
         transfer.items.add(new File([bytes],"test.png",{type:"image/png"}))
         for(const type of ['dragover','drop'])el.dispatchEvent(new DragEvent(type,{dataTransfer:transfer,bubbles:true,cancelable:true}))
    }""")
    expect(button("produce/view/compare")).to_have_attribute("aria-pressed","true")
    assert len(requests)==before
    fresh=ZipFile(BytesIO(download("produce/zip")))
    assert fresh.namelist()==zipped.namelist()
    assert fresh.read("prompt.txt").decode()==data
    assert png(fresh.read("03-depth.png"))==(1500,1500)
    assert json.loads(fresh.read("shot.json"))["aspectRatio"]=="1:1"
    reset()
    start()
    expect(dialog.locator('[data-do="produce/view/compare"]')).to_have_count(0)
    reset()

    click("expand-prompt")
    custom="保留我单独写的指令。\n镜头稍低。"
    dialog.locator("#edited-prompt").fill(custom)
    dialog.locator("#edited-negative").fill("锐化")
    click("apply-edit")
    start()
    expect(dialog.locator(".prod-alert")).to_contain_text("手改稿")
    expect(dialog.locator(".prod-sections button")).to_have_count(0)
    assert dialog.locator(".prod-positive").inner_text()==custom
    click("produce/refs/off")
    literal=ZipFile(BytesIO(download("produce/zip")))
    assert literal.read("prompt.txt").decode()==custom
    assert literal.read("negative.txt").decode()=="锐化"
    assert json.loads(literal.read("shot.json"))["manual"]
    reset()
    page.set_viewport_size({"width":1536,"height":970})
    page.evaluate("location.hash='studio=413&view=compare'")
    expect(button("produce/view/compare")).to_have_attribute("aria-pressed","true",timeout=25000)
    expect(dialog.locator(".prod-lens")).to_contain_text("-38°")
    # The current draft includes measured torso/head angles and may contain the expanded brief.
    # The archived original stays byte-for-byte fixed and is checked separately below.
    live=dialog.locator(".prod-positive").inner_text()
    for phrase in ["乌梅色无袖礼服","上身向人物左侧转约9°","头部相对肩线向人物左侧转约7°","人物右手贴腰","深红帷幔"]:
        assert phrase in live, (phrase,live[:500])
    if not args.offline:
        with page.expect_download(timeout=30000) as original:
            dialog.locator(".prod-original").click()
        assert original.value.suggested_filename == "FrameCue-413.zip"
        assert hashlib.sha256(Path(original.value.path()).read_bytes()).hexdigest()=="ffcef9abb7eba5e5b74b7b17eb9811c315a77b42a4b4e37ec53d7435e9f28205"
    click("produce/zoom")
    shot("gown-comparison",".prod-art canvas")
    controls.locator('[data-focus="cloth"]').click()
    shot("gown-detail",".prod-panel")
    for w,h in [(1280,720),(390,844),(320,568)]:
        page.set_viewport_size({"width":w,"height":h})
        assert controls.evaluate("el=>el.scrollWidth<=el.clientWidth+1")
        assert canvas.bounding_box()["height"]>135
    page.set_viewport_size({"width":1366,"height":768})
    click("produce/zoom")
    expect(button("produce/picture")).to_contain_text("下载此图")
    click("produce/back")
    expect(dialog.locator(".mix-detail h2")).to_contain_text("413")
    click("peek-book/412")
    expect(dialog.locator('[data-view="yaw"]')).to_have_value("-38")
    dialog.locator('[data-orbit="yaw"][value="90"]').click()
    dialog.locator('[data-orbit="prepare"]').click()
    expect(canvas).to_be_visible()
    expect(dialog.locator('[data-do="produce/view/compare"]')).to_have_count(0)
    expect(dialog.locator('[data-do="produce/view/sample"]')).to_have_count(0)
    expect(dialog.locator('.prod-original')).to_have_count(0)
    # A successful external handoff and a less faithful local trial. Switching
    # the result must not change the source recipe, controls or output prompt.
    reset()
    # Escape goes back to the orbit editor. An open editor deliberately
    # ignores hash changes so a link cannot throw away the unsaved camera.
    expect(dialog.locator('.pose-panel')).to_be_visible()
    click('close')
    expect(dialog).to_have_count(0)
    click('help')
    click('guide-proof/430')
    expect(button("produce/trial")).to_be_visible(timeout=30000)
    expect(dialog.locator(".prod-fabric")).to_contain_text("欧根纱 · 蕾丝")
    flower_prompt = dialog.locator(".prod-positive").inner_text()
    expect(dialog.locator("a.prod-original")).to_have_attribute("download", "FrameCue-430.zip")
    shot("flower-desk", ".prod-panel")
    click("produce/zoom")
    shot("flower-comparison", ".prod-art canvas")
    click("produce/zoom")
    click("produce/trial")
    expect(button("produce/revert")).to_be_visible()
    expect(dialog.locator(".prod-caption")).to_contain_text("花束缺失")
    expect(dialog.locator("a.prod-original")).to_have_count(0)
    assert dialog.locator(".prod-positive").inner_text()==flower_prompt
    shot("flower-trial", ".prod-panel")
    click("produce/zoom")
    shot("flower-local", ".prod-art canvas")
    controls.locator('[data-focus="cloth"]').click()
    expect(button("produce/picture")).to_contain_text("下载局部")
    click("produce/zoom")
    click("produce/revert")
    expect(button("produce/trial")).to_be_visible()
    expect(dialog.locator("a.prod-original")).to_have_count(1)
    assert dialog.locator(".prod-positive").inner_text()==flower_prompt
    assert all(x.startswith(url) for x in requests)
    if args.offline:
        assert all(x.split("#")[0]==url for x in requests),requests[:5]
    assert not errors, errors
    page.close()
    print("Production ZIP, orbit export, cloth swatches, controls, compare, manual edits, 9 viewports and local-only import OK")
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
