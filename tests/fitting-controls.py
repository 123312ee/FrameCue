"""Local Chromium checks for focus controls, shared wardrobe entries and disclosure.
Use python tests/fitting-controls.py http://127.0.0.1:3000/ /path/to/qa
"""

from pathlib import Path
import runpy, sys, os, json, hashlib
from playwright.sync_api import expect, sync_playwright

ui = runpy.run_path(str(Path(__file__).with_name("fitting-browser.py")))
act, form, snap, state, start, draw, camera, controls, gallery, save = (
    ui[k]
    for k in ["act", "form", "snap", "state", "start", "draw", "camera", "controls", "gallery", "save"]
)
findings = ui["findings"]


def checked(name, value=True):
    findings[name] = value
    print("ok", name, flush=True)
    save()


def no_overflow(p):
    bad = p.evaluate(
        """()=>[...document.querySelectorAll('#top,#viewbar,#right,#left,#dock,.focus-actions,#selection,.tbar,.tcontrol,.tinfo,#modal>section,#modal>footer,.view-compare')].filter(e=>e.clientWidth>0&&e.scrollWidth>e.clientWidth+2).map(e=>[e.id||e.className,e.clientWidth,e.scrollWidth])"""
    )
    assert not bad, bad


def pressed(p, mode):
    expect(p.locator('[data-act="mode:' + mode + '"]')).to_have_attribute("aria-pressed", "true")


def quick(p, name):
    return p.locator('.focus-actions [data-act="' + name + '"]')


def mobile(b):
    p = start(b, mobile=True)
    p.set_default_timeout(45000)
    act(p, "zone:outfit")
    act(p, "sub:piece")
    form(p, "group", "上衣")
    p.locator("#filter").fill("袖")
    p.wait_for_timeout(430)
    p.wait_for_function("document.querySelectorAll('#grid .pick').length>2")
    scroll = """()=>['#shelf','#grid','#left'].map(s=>document.querySelector(s).scrollTop)"""
    p.evaluate(
        "()=>{for(const s of ['#shelf','#grid','#left'])document.querySelector(s).scrollTop=105}"
    )
    old = p.evaluate(scroll)
    assert sum(old) > 0, old
    first = p.locator(".pick").first.inner_text()
    act(p, "focus")
    no_overflow(p)
    expect(p.locator(".focus-actions button")).to_have_count(5)
    assert (
        min(
            p.locator(".focus-actions button").evaluate_all(
                "ns=>ns.map(el=>el.getBoundingClientRect().height)"
            )
        )
        >= 44
    )
    draw(p, lambda: quick(p, "quick:1").tap())
    pressed(p, "model")
    prev = state(p)
    prevtop = prev["recipe"]["closet"]["pieces"]["top"]["id"]
    draw(p, lambda: quick(p, "quick:1").tap())
    assert state(p)["recipe"]["closet"]["pieces"]["top"]["id"] != prevtop
    draw(p, lambda: quick(p, "quick:-1").tap())
    assert state(p)["recipe"]["closet"]["pieces"]["top"]["id"] == prevtop
    draw(p, lambda: quick(p, "quickPose").tap())
    current = state(p)
    assert current["recipe"]["closet"] == prev["recipe"]["closet"]
    assert current["recipe"]["parts"]["frame"] == prev["recipe"]["parts"]["frame"]
    assert current["recipe"]["parts"]["face"] == prev["recipe"]["parts"]["face"]
    assert current["recipe"]["custom"]["pose"]
    snap(p, "mobile-edit")
    peek = quick(p, "peek")
    # Touch hardware events from Chromium's device emulator, not a physical phone.
    client = p.context.new_cdp_session(p)
    rect = peek.bounding_box()
    point = {"x": rect["x"] + rect["width"] / 2, "y": rect["y"] + rect["height"] / 2}
    client.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [point]})
    p.locator("#peek-view canvas").wait_for()
    snap(p, "mobile-press")
    client.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    p.wait_for_timeout(360)
    assert not p.locator("#peek-view").count()
    peek.tap()
    p.locator("#peek-view canvas").wait_for()
    p.keyboard.press("Escape")
    expect(p.locator("#peek-view")).to_have_count(0)
    peek.focus()
    p.keyboard.press("Enter")
    p.locator("#peek-view canvas").wait_for()
    p.keyboard.press("Enter")
    expect(p.locator("#peek-view")).to_have_count(0)
    assert state(p) == current
    draw(p, lambda: quick(p, "undo").tap())
    assert state(p)["recipe"] == prev["recipe"]
    draw(p, lambda: act(p, "pins"))
    assert p.locator("#handles [data-pin]").count() > 0
    act(p, "pins")
    act(p, "focus")
    assert p.locator("#filter").input_value() == "袖"
    assert p.locator('[data-key="group"]').input_value() == "上衣"
    assert p.locator(".pick").first.inner_text() == first
    assert p.evaluate(scroll) == old, (p.evaluate(scroll), old)
    snap(p, "mobile-back")
    no_overflow(p)
    checked("touch-hold-key-undo-scroll", old)
    act(p, "mode:bones")
    act(p, "focus")
    draw(p, lambda: quick(p, "quick:1").tap())
    pressed(p, "bones")
    act(p, "mode:depth")
    draw(p, lambda: quick(p, "quickPose").tap())
    pressed(p, "depth")
    for w in [320, 360, 390]:
        p.set_viewport_size({"width": w, "height": 844})
        no_overflow(p)
    checked("mobile-working-view")
    p.close()


def strip(b):
    p = start(b)
    p.set_default_timeout(40000)
    p.set_viewport_size({"width": 1100, "height": 850})
    before = p.evaluate("""()=>{
       window.firstThumbnail=document.querySelector('#strip button')
       const strip=document.querySelector('#strip')
       strip.scrollLeft=620
       return [strip.scrollLeft,strip.childElementCount]
    }""")
    assert before[0] > 0 and before[1] == 12, before
    act(p, "zone:outfit")
    act(p, "sub:piece")
    draw(p, lambda: act(p, "pick:2"))
    assert p.evaluate("firstThumbnail.isConnected")
    assert p.locator("#strip").evaluate("el=>el.scrollLeft") == before[0]
    expect(p.locator('#strip [aria-pressed=true]')).to_have_count(0)
    draw(p, lambda: act(p, "sample:1"))
    expect(p.locator('#strip [data-act="sample:1"]')).to_have_attribute("aria-pressed", "true")
    assert p.evaluate("firstThumbnail.isConnected")
    act(p, "gate")
    act(p, "enter")
    assert not p.evaluate("firstThumbnail.isConnected")
    p.evaluate("window.nightButton=document.querySelector('#strip button')")
    act(p, "gate")
    assert not p.evaluate("nightButton.isConnected")
    expect(p.locator("#strip button")).to_have_count(before[1])
    expect(p.locator('#strip [data-act="sample:1"]')).to_have_attribute("aria-pressed", "true")
    checked("daily strip stays mounted on edit and is replaced on both workspace changes", before)
    p.close()


def desk(b):
    p = start(b)
    p.set_default_timeout(40000)
    no_overflow(p)
    act(p, "lock:face")
    act(p, "mode:model")
    act(p, "zone:outfit")
    act(p, "sub:piece")
    draw(p, lambda: act(p, "pick:2"))
    after = state(p)
    assert after["reference"]["code"] == "preset-0"
    camera(p, yaw=58, pitch=4)
    angled = state(p)
    act(p, "zone:pose")
    draw(p, lambda: act(p, "pick:1"))
    one = state(p)
    assert one["orbit"] == angled["orbit"]
    assert one["recipe"]["parts"]["frame"] == after["recipe"]["parts"]["frame"]
    assert one["recipe"]["closet"] == after["recipe"]["closet"]
    assert one["recipe"]["parts"]["face"] == after["recipe"]["parts"]["face"]
    assert one["reference"] == after["reference"]
    draw(p, lambda: act(p, "mode:photo"))
    expect(p.locator("#label")).to_contain_text("原参考")
    for s in ["#001", "穿搭", "动作", "机位"]:
        expect(p.locator("#label")).to_contain_text(s)
    snap(p, "001-compare")
    act(p, "referenceInfo")
    expect(p.locator("dialog")).to_contain_text("内置 AI 样片")
    act(p, "close")
    draw(p, lambda: act(p, "mode:model"))
    assert state(p) == one
    draw(p, lambda: act(p, "undo"))
    draw(p, lambda: act(p, "redo"))
    assert state(p) == one
    act(p, "save")
    act(p, "saveNow")
    p.reload()
    p.locator("#image canvas").wait_for()
    assert state(p) == one
    pressed(p, "model")
    act(p, "mode:photo")
    expect(p.locator("#label")).to_contain_text("#001")
    checked("template-edit-reference-undo-redo-save")
    act(p, "edit")
    draft = p.locator("#positive").input_value() + "。"
    p.locator("#positive").fill(draft)
    draw(p, lambda: act(p, "applyText"))
    before = state(p)
    p.locator('#selection [data-act="pieceEdit:top"]').click()
    act(p, "put:top")
    assert state(p) == before
    assert state(p)["recipe"]["edit"]["positive"] == draft
    assert "\n\n".join(p.locator("#promptBody > p").all_text_contents()) == draft
    act(p, "worn")
    p.locator('#left [data-act="pieceEdit:top"]').click()
    act(p, "put:top")
    assert state(p) == before
    checked("same editor no-op retains exact manual text")
    p.close()


def borrow(b):
    p = start(b)
    p.set_default_timeout(40000)

    def borrow_card(how):
        act(p, "templates")
        p.locator("#tq").fill("D0001")
        expect(p.locator(".tkicker")).to_contain_text("D0001")
        draw(p, lambda: gallery(p, how))

    # A borrowed movement must not replace a selected comparison image.
    camera(p, yaw=58, pitch=4)
    before = state(p)
    borrow_card("pose")
    done = state(p)
    assert done["reference"] == before["reference"]
    assert done["orbit"] == before["orbit"]
    assert done["recipe"]["parts"]["frame"] == before["recipe"]["parts"]["frame"]
    draw(p, lambda: act(p, "mode:photo"))
    expect(p.locator("#label")).to_contain_text("#001")
    draw(p, lambda: act(p, "mode:model"))
    p.set_viewport_size({"width": 390, "height": 844})
    act(p, "focus")
    quick(p, "peek").click()
    expect(p.locator("#peek-view")).to_contain_text("#001")
    quick(p, "peek").click()
    act(p, "focus")
    p.set_viewport_size({"width": 1440, "height": 900})
    checked("borrow-movement-keeps-lens-and-comparison")
    act(p, "book")
    p.locator("#find").fill("#413")
    draw(p, lambda: act(p, "look:412"))
    original = camera(p)
    assert (original["yaw"], original["pitch"]) == (-38, 5)
    act(p, "edit")
    text = p.locator("#positive")
    text.fill(text.input_value() + "！")
    draw(p, lambda: act(p, "applyText"))
    p.reload()
    p.locator("#image canvas").wait_for()
    expect(p.locator("#label")).to_contain_text("文稿已改")
    expect(p.locator("#label")).not_to_contain_text("动作")
    ref = state(p)["reference"]
    for part in ["outfit", "all"]:
        if part == "all":
            act(p, "lock:pose")
        borrow_card(part)
        assert camera(p) == original
        assert state(p)["reference"] == ref
        draw(p, lambda: act(p, "undo"))
        assert camera(p) == original
    checked("413-borrow-outfit-locked-pose-implicit-lens")
    p.close()


def catalog(b):
    p = start(b)
    p.set_default_timeout(45000)
    expect(p.locator('#right [data-act="local"]')).to_have_count(0)
    expect(p.locator('#right [data-act="export:options"]')).to_have_text("导出生成素材")
    act(p, "export:options")
    expect(p.locator('[data-act="download:all"]')).to_be_visible()
    act(p, "close")
    act(p, "templates")
    p.locator("#tq").fill("D0001")
    p.locator('[data-thumbnail="D0001"] canvas').wait_for()
    assert not p.locator('[data-t="shoot"]').count()
    gallery(p, "shots")
    expect(p.locator(".view-compare canvas")).to_have_count(2, timeout=25000)
    no_overflow(p)
    snap(p, "D0001-comparison")
    draw(p, lambda: gallery(p, "viewShot:1"))
    assert state(p)["orbit"]["view"]["yaw"] != 0
    act(p, "lock:pose")
    act(p, "templates")
    form(p, "tsource", "机位对照")
    expect(p.locator(".view-compare")).to_contain_text("已锁定")
    assert not p.locator('.view-compare button:has-text("环绕")').count()
    act(p, "close")
    checked("correct thumbnail, offline, camera and lock")
    act(p, "gate")
    act(p, "enter")
    act(p, "book")
    expect(p.locator("#look-list article")).to_have_count(12)
    act(p, "look-section:match")
    expect(p.locator(".look-summary")).to_contain_text("270")
    act(p, "look-section:solo")
    expect(p.locator(".look-summary")).to_contain_text("54")
    act(p, "look-section:all")
    act(p, "look-action:only")
    key = p.locator("[data-choose]").first.get_attribute("data-choose")
    title = p.locator("[data-choose] b").first.inner_text()
    p.locator("#look-query").fill("set-1-" + key)
    assert p.locator("[data-choose] b").first.inner_text() == title
    p.locator("#look-query").fill("")
    act(p, "look-turn:1")
    snap(p, "capsule-shared")
    no_overflow(p)
    act(p, "close")
    act(p, "zone:outfit")
    act(p, "sub:capsule")
    assert p.locator("#grid .pick .cardtitle").first.inner_text() == title
    expect(p.locator('[data-act="wearOnly:only"]')).to_have_attribute("aria-pressed", "true")
    act(p, "book")
    act(p, "look-section:match")
    p.locator("[data-compare]").first.click()
    expect(p.locator(".view-compare canvas")).to_have_count(3, timeout=30000)
    snap(p, "capsule-compare")
    no_overflow(p)
    act(p, "close")
    act(p, "gate")
    assert not p.locator(".view-compare,[data-choose]").count()
    checked("shared wardrobe logic 270+54 and private boundary")
    p.close()


def plan_import(b):
    """The matrix is a portable book. Test a real file-chooser handoff."""
    p = start(b)
    act(p, "fitting")
    expect(p.locator("[data-fit-id]")).to_have_count(18)
    with p.expect_download() as dl:
        p.locator("#fitExport").click()
    path = Path(dl.value.path())
    exported = json.loads(path.read_text(encoding="utf-8"))
    rows = exported["items"]
    assert len({row["title"] for row in rows}) == len(rows) == 18
    act(p, "close")
    act(p, "import")
    with p.expect_file_chooser() as opened:
        act(p, "file:recipe")
    opened.value.set_files(
        {"name": "FrameCue-18.json", "mimeType": "application/json", "buffer": path.read_bytes()}
    )
    expect(p.locator('[data-act^="open:"]')).to_have_count(18)
    with p.expect_download() as backup:
        act(p, "backup")
    book = json.loads(Path(backup.value.path()).read_text(encoding="utf-8"))
    assert [r["title"] for r in book["items"]] == [r["title"] for r in rows]
    for incoming, saved in zip(rows, book["items"], strict=True):
        assert not saved.get("private") and not saved.get("locks")
        assert incoming["recipe"]["parts"] == saved["recipe"]["parts"]
        assert incoming["recipe"].get("closet") == saved["recipe"].get("closet")
        assert incoming["recipe"].get("rig") == saved["recipe"].get("rig")
    act(p, "open:17")
    old = state(p)["recipe"]
    assert old["closet"]["pieces"]["top"]["id"] == "t167"
    assert old["parts"]["light"] == 4
    act(p, "fitting")
    expect(p.locator('[data-fit-id="001-C-BM08-L4"]')).to_have_attribute("aria-pressed", "true")
    act(p, "close")
    p.reload()
    p.locator("#image canvas").wait_for()
    act(p, "saved")
    expect(p.locator('[data-act^="open:"]')).to_have_count(18)
    checked("18 exported, imported, backed up and reopened, final outfit and light retained")
    p.close()


with sync_playwright() as pw:
    b = pw.chromium.launch(
        executable_path=os.environ.get("CHROME", "/usr/bin/chromium"), args=["--disable-dev-shm-usage"]
    )
    try:
        for name, fun in [
            ("strip", strip),
            ("mobile", mobile),
            ("desk", desk),
            ("catalog", catalog),
            ("borrow", borrow),
            ("plan", plan_import),
        ]:
            if len(sys.argv) < 4 or name in sys.argv[3:]:
                fun(b)
        assert not ui["errors"] and not ui["external"]
    finally:
        for ctx in b.contexts:
            for p in ctx.pages:
                p.screenshot(path=Path(sys.argv[2]) / "error.jpg", quality=89)
        save()
        b.close()
