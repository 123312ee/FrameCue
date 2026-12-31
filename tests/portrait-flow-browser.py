"""Run against a staged app containing photo #006.

Use the local FrameCue server to test the bridge or pass --static for a plain file server.
python tests/portrait-flow-browser.py http://127.0.0.1:17431/
python tests/portrait-flow-browser.py http://127.0.0.1:18080/ --static
"""

from json import dumps, loads
from pathlib import Path
from shutil import copyfile, which
from tempfile import TemporaryDirectory
from sys import argv
from urllib.parse import urlsplit
from zipfile import ZipFile

from playwright.sync_api import expect, sync_playwright


PHOTO = "FC3A0A611AC2977BF0"
MODELS = {
    "checkpoint": ["test.safetensors"],
    "control": ["control_v11p_sd15_openpose.safetensors"],
    "vae": [],
    "lora": [],
    "upscale": [],
}


def sheet(p, origin):
    """An explicit choice survives a hide, while an automatic choice does not."""
    p.goto(origin + "#portraits")
    el = p.locator
    el('[data-act="enter:portraits"]').click()
    search = el("#rp-pack-search")
    scope = el("[data-pick-scope]")
    quality = el("[data-pick-quality]")
    tile = el(f'[data-pick="{PHOTO}"]')
    back = el(".rp-catalog .rp-tools [data-pk-back]")
    detail = el(".rp-detail")
    hide = detail.locator("[data-mark=hide]")

    def find_photo():
        scope.select_option("all")
        search.fill(PHOTO)
        expect(tile).to_be_visible()
        expect(el(".pick-card")).to_have_count(1)

    find_photo()
    quality.select_option("四肢齐全")
    expect(tile).to_have_count(0)
    el('[data-pk-query=""]').click()
    expect(quality).to_have_value("")
    expect(search).to_have_value("")
    expect(scope).to_have_value("all")
    expect(tile).to_be_visible()
    tile.locator("[data-mark=hide]").click()
    back.click()
    expect(detail.locator(f'[data-id="{PHOTO}"]')).to_have_count(0)

    el("[data-rp=picks]").click()
    el("[data-wall=hide]").click()
    tile.locator("[data-pk-id]").click()
    expect(hide).to_have_attribute("aria-pressed", "true")
    hide.click()
    expect(hide).to_have_attribute("aria-pressed", "false")
    el('[data-rp="layer:skeleton"]').click()
    draft = "保留手写的构图说明和托腮动作。"
    text = el(".rp-brief textarea")
    studio = el("[data-rp=studio]")
    if "--static" in argv:
        expect(el("[data-rp=compose]")).to_have_text("绘图提示词")
        el("[data-rp=compose]").click()
        expect(studio).to_have_count(0)
        text.fill(draft)
        with p.expect_download() as dl:
            el("[data-rp=guide]").click()
        with ZipFile(dl.value.path()) as archive:
            assert set(archive.namelist()) == {
                "prompt-zh.txt", "openpose.json", "openpose.png", "ATTRIBUTION.txt"
            }
            assert archive.read("prompt-zh.txt").decode().strip() == draft
            assert loads(archive.read("openpose.json"))["people"][0]["pose_keypoints_2d"]
            assert archive.read("openpose.png").startswith(b"\x89PNG")
    else:
        expect(el("[data-rp=compose]")).to_contain_text("生图")
        el("[data-rp=compose]").click()
        expect(studio).to_be_in_viewport()
        text.fill(draft)
        studio.click()
        expect(el("#pos")).to_have_value(draft)
        expect(el(".guide-pair canvas")).to_have_count(2)
        original = el(".guide-pair canvas").first
        assert original.evaluate("c => [c.width, c.height]") == [427, 640]
        el("#guideBack").click()
    expect(text).to_have_value(draft)
    el(".pk-one [data-pk-back]").click()
    expect(el("[data-wall=hide]")).to_have_attribute("aria-pressed", "true")
    expect(tile).to_have_count(0)

    el("[data-wall=picks]").click()
    find_photo()
    tile.locator("[data-pk-id]").click()
    expect(text).to_have_value(draft)
    p.keyboard.press("Escape")
    expect(search).to_have_value(PHOTO)
    expect(scope).to_have_value("all")
    tile.locator("[data-mark=hide]").click()
    back.click()
    expect(hide).to_have_attribute("aria-pressed", "true")
    expect(text).to_have_value(draft)
    hide.click()
    expect(hide).to_have_attribute("aria-pressed", "false")
    expect(text).to_have_value(draft)


def folder_import(p, origin):
    """Keep a custom view, then show a plain folder with no focus picks."""
    root = Path(__file__).resolve().parents[1] / "assets" / "portraits"
    lines = (root / "index.jsonl").read_text(encoding="utf-8").splitlines()
    line = next(s for s in lines if loads(s)["asset_id"] == PHOTO)
    p.goto(origin + "#portraits")
    el = p.locator
    el('[data-act="enter:portraits"]').click()
    view = {"format": "framecue-view/1", "ids": [PHOTO]}
    el('[aria-label="导入选片偏好"]').set_input_files({
        "name": "view.json", "mimeType": "application/json", "buffer": dumps(view).encode()
    })
    expect(el("[data-exit-view]")).to_be_visible()
    with TemporaryDirectory(prefix="framecue-album-") as folder:
        base = Path(folder)
        (base / "index.jsonl").write_text(line + "\n", encoding="utf-8")
        for path in loads(line)["files"].values():
            (base / path).parent.mkdir(parents=True, exist_ok=True)
            copyfile(root / path, base / path)
        with TemporaryDirectory(prefix="framecue-zip-") as scratch:
            archive = Path(scratch) / "album.zip"
            with ZipFile(archive, "w") as output:
                for file in base.rglob("*"):
                    if file.is_file():
                        output.write(file, "FrameCue/" + file.relative_to(base).as_posix())
            with p.expect_file_chooser() as select_zip:
                el("[data-pick-archive]").click()
            select_zip.value.set_files(archive)
            expect(el("[data-pk-back]").first).to_contain_text("已载入 1 张")
            expect(el("[data-exit-view]")).to_be_visible()
            expect(el(f'[data-pk-id="{PHOTO}"]')).to_be_visible()
            el("#rp-zip").set_input_files({"name": "broken.zip", "mimeType": "application/zip", "buffer": b"bad"})
            expect(el("#snack")).to_contain_text("无法打开写真 ZIP")
            expect(el("[data-exit-view]")).to_be_visible()
            expect(el(f'[data-pk-id="{PHOTO}"]')).to_be_visible()
        el("#rp-dir").set_input_files(folder)
        expect(el("[data-pk-back]").first).to_contain_text("已载入 1 张")
        expect(el("[data-exit-view]")).to_be_visible()
        expect(el(f'[data-pk-id="{PHOTO}"]')).to_be_visible()
        el("[data-exit-view]").click()
        expect(el("[data-pick-scope]")).to_have_value("focus")
        el("#rp-dir").set_input_files(folder)
        expect(el(".rp-stats")).to_contain_text("1 张")
        expect(el(".rp-list button")).to_be_visible()
        el(".rp-list button").click()
        expect(el(".rp-ref")).to_contain_text(PHOTO)


def shared_preferences(p, origin):
    """Flush a pending filter on export and react to edits from another tab."""
    short = "FC4737A8487E2CF6AA"  # #29
    leaf = "FC1AA07EA8867A30F1"  # #368

    def open_picks(page):
        page.goto(origin + "#portraits")
        page.locator('[data-act="enter:portraits"]').click()
        for photo in (short, leaf):
            expect(page.locator(f'[data-pick="{photo}"]')).to_be_visible()

    def immediate_export(value):
        # Both actions occur in one task, before the 110 ms input timer fires.
        p.locator('#rp-pack-search').evaluate("""(input, value) => {
          input.value = value
          input.dispatchEvent(new Event('input', { bubbles: true }))
          document.querySelector('[data-pref=view]').click()
        }""", value)

    open_picks(p)
    downloads = []
    p.on("download", lambda item: downloads.append(item))
    with p.expect_download() as result:
        immediate_export("#29")
    item = result.value
    assert loads(item.path().read_bytes()) == {"format": "framecue-view/1", "ids": [short]}
    item.delete()
    immediate_export("#000")
    expect(p.locator('[data-pref=view]')).to_have_count(0)
    assert len(downloads) == 1
    p.locator('[data-pk-query=""]').click()
    expect(p.locator(f'[data-pick="{short}"]')).to_be_visible()

    errors = []
    other = p.context.new_page()
    other.on("pageerror", lambda e: errors.append(e.stack))
    try:
        open_picks(other)
        p.locator(f'[data-pick="{short}"] [data-mark=heart]').click()
        expect(other.locator(f'[data-pick="{short}"] [data-mark=heart]')).to_have_attribute(
            "aria-pressed", "true"
        )
        other.locator(f'[data-pick="{leaf}"] [data-mark=hide]').click()
        expect(p.locator(f'[data-pick="{leaf}"]')).to_have_count(0)
        with p.expect_download() as result:
            p.locator('[data-pref=save]').click()
        item = result.value
        assert loads(item.path().read_bytes()) == {
            "format": "framecue-picks/1", "marks": {short: "heart", leaf: "hide"}
        }
        item.delete()
        assert not errors, errors
    finally:
        other.close()


def editing(p, origin):
    def click(key):
        p.locator(f'[data-act="{key}"]:visible').first.click()

    def check(view):
        expect(p.locator("#image canvas")).to_have_attribute("aria-label", view, timeout=15000)

    p.goto(origin)
    check("参考样片")
    click("gate")
    click("enter")
    has_reference = p.locator('[data-act="mode:cut"]').count()
    check("模特动作参考" if has_reference else "3D 构图")
    click("zone:pose")
    p.locator("select[data-key=target]").select_option("rightArm")
    click("pick:4")
    check("3D 构图")
    click("undo")
    click("redo")
    check("3D 构图")
    if has_reference:
        click("mode:cut")
        check("模特动作参考")
    click("zone:outfit")
    click("wearOnly:only")
    click("pick:2")
    check("3D 构图")
    click("mode:model")
    click("zone:pose")
    p.locator("select[data-key=target]").select_option("all")
    click("pick:1")
    check("3D 构图")
    click("mode:bones")
    click("pick:0")
    check("骨架")
    if has_reference:
        click("mode:cut")
        check("模特动作参考")
    else:
        click("mode:model")
    click("book")
    click("vary:all")
    p.locator("select[data-key=mix]").select_option("outfit")
    expect(p.locator(".variant canvas")).to_have_count(6, timeout=30000)
    click("accept:0")
    check("3D 构图")
    if has_reference:
        click("mode:cut")
        check("模特动作参考")
    click("shuffle")
    check("3D 构图")


def run(browser, origin):
    errors = []

    def local_only(route):
        req = route.request
        if "--static" not in argv and req.url == origin + "api/comfy/config":
            assert req.post_data_json == {}
            return route.fulfill(json={"models": MODELS, "device": "test"})
        if req.url.startswith(origin) and req.method in ("GET", "HEAD"):
            return route.continue_()
        errors.append(req.url[:96])
        route.abort()

    for test, w, h in [
        (sheet, 390, 844),
        (sheet, 1440, 900),
        (folder_import, 390, 844),
        (shared_preferences, 1440, 900),
        (editing, 1440, 900),
    ]:
        context = browser.new_context(viewport={"width": w, "height": h}, service_workers="block")
        p = context.new_page()
        p.context.route("**/*", local_only)
        p.on("pageerror", lambda e: errors.append(e.stack))
        p.set_default_timeout(10000)
        test(p, origin)
        context.close()
        assert not errors, errors
        print("OK", test.__name__, w, h)


if __name__ == "__main__":
    base = argv[1].rstrip("/") + "/"
    parsed = urlsplit(base)
    assert parsed.scheme == "http" and parsed.hostname in {"127.0.0.1", "localhost", "::1"}
    with sync_playwright() as pw:
        chromium = pw.chromium.launch(executable_path=which("chromium"))
        run(chromium, base)
        chromium.close()
