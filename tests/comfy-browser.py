"""Check the built app and local ComfyUI bridge against fixtures, or an explicit live test port."""

from json import loads
import os
import re
from pathlib import Path
from shutil import which
from subprocess import PIPE, Popen
from sys import argv
from time import monotonic
from zipfile import ZipFile
from playwright.sync_api import sync_playwright, expect


ROOT = Path(__file__).resolve().parents[1]
live = len(argv) > 1
out = Path(os.environ.get("FRAMECUE_TEST_DIR", "/tmp"))
server = (
    None
    if live
    else Popen(["node", "tests/comfy-browser.mjs"], cwd=ROOT, stdout=PIPE, text=True)
)
origin = argv[1].rstrip("/") if live else server.stdout.readline().strip()
assert origin.startswith("http://127.0.0.1:")


def png_size(bits):
    assert bits.startswith(b"\x89PNG\r\n\x1a\n")
    return [int.from_bytes(bits[i : i + 4], "big") for i in (16, 20)]


def direct_template_flow(p, prompt):
    """The template is previewed and confirmed in context, with no silent generation."""
    submit_count = len(p.request.get(origin + "/submitted").json())
    button = p.locator('[data-t="shoot"]')
    expect(button).to_have_text("按此模板试拍")
    for response, message in [
        ({"status": 503, "json": {"error": "模拟连接中断"}}, "模拟连接中断"),
        ({"json": {"models": {"control": ["depth.safetensors"], "checkpoint":["base"]}}}, "OpenPose"),
    ]:
        p.route("**/api/comfy/config", lambda r: r.fulfill(**response), times=1)
        button.click()
        expect(p.locator("#snack")).to_contain_text(message)
        expect(p.locator("#snack")).to_contain_text("导出姿态包")
        expect(p.locator("#tq")).to_have_value("N0008")
        expect(p.locator(".tkicker")).to_contain_text("N0008")
    section = p.locator("#modal section")
    button.scroll_into_view_if_needed()
    previous = section.evaluate("e => e.scrollTop")
    button.click()
    pos = p.locator("#pos")
    expect(pos).to_have_value(prompt)
    expect(p.locator("#guideBack")).to_have_text("返回模板")
    expect(p.locator(".guide-pair canvas")).to_have_count(1)
    expect(p.locator("#guideTranslate")).to_have_text("用模板英文标签")
    p.locator("#guideTranslate").click()
    assert "prone" in pos.input_value()
    expect(p.locator('#config [data-key="source"]')).to_be_disabled()
    expect(p.locator('#config [data-key="guide"]')).to_have_value("pose")
    assert len(p.request.get(origin + "/submitted").json()) == submit_count
    p.locator("#guideBack").click()
    expect(p.locator("#tq")).to_have_value("N0008")
    expect(p.locator(".tkicker")).to_contain_text("N0008")
    assert abs(section.evaluate("e => e.scrollTop") - previous) <= 1
    button.click()
    expect(pos).to_have_value(prompt)
    with p.expect_response("**/api/comfy/run") as sent:
        p.locator("#create").click()
    assert sent.value.ok
    data = sent.value.request.post_data_json
    assert data["shot"]["positive"] == prompt
    assert not data["source"] and data["guide"]
    assert set(data) == {"shot", "guide", "source"}
    p.request.get(origin + "/finish")
    expect(p.locator("#resultSource")).to_contain_text("模板试拍 N0008")
    expect(p.locator("#poseCheck")).to_be_visible()
    expect(p.locator("#useResult")).to_be_enabled()
    p.locator("#reviseLocal").click()
    expect(pos).to_have_value(prompt)
    p.locator("#guideBack").click()
    expect(p.locator("#tq")).to_have_value("N0008")
    p.locator("#tq").fill("")
    p.locator('[data-t="next"]').click()
    p.locator("#trows .tcard").last.click()
    button.scroll_into_view_if_needed()
    def position():
        return p.evaluate('''() => ["#tpage", ".tkicker", "#trows", "#tpreview .tinfo"].map(
            (s,i) => i<2 ? document.querySelector(s).innerText : document.querySelector(s).scrollTop)''')
    before = position()
    assert before[2] > 0
    button.click()
    p.locator("#guideBack").click()
    assert position() == before
    expect(button).to_be_focused()
    print("OK direct template, offline and wrong model, confirmation, page, scroll and return")


def review_flow(p):
    """No reference pixels are invented for text-only or missing pose checks."""
    p.goto(origin + "/index.html")
    target = p.locator('#image canvas[aria-label="生成结果"]')
    for mode in ("text", "depth"):
        p.locator('[data-act="local"]:visible').first.click()
        p.locator('#config [data-key="source"]').select_option("text")
        control = p.locator('#config [data-key="control"]')
        control.select_option("" if mode == "text" else "depth.safetensors")
        if mode == "depth":
            p.locator('#config [data-key="guide"]').select_option("depth")
        draft = p.locator("#pos").input_value() + ", review " + mode
        p.locator("#pos").fill(draft)
        with p.expect_response("**/api/comfy/run") as sent:
            p.locator("#create").click()
        assert sent.value.ok
        submitted = sent.value.request.post_data_json
        assert not submitted["source"] and bool(submitted["guide"]) == (mode == "depth")
        p.request.get(origin + "/finish")
        expect(p.locator("#useResult")).to_be_enabled()
        expect(target).to_have_count(0)
        expect(p.locator("#resultSource")).to_contain_text("本次稿件已改")
        expect(p.locator("#resultSource time")).to_have_attribute("datetime", re.compile("T.*Z"))
        expect(p.locator("#poseCheck, .extra-pose, .result-stage canvas")).to_have_count(0)
        if mode == "depth":
            p.locator('[data-output="1"]').press("Enter")
            first = p.locator(".result-pair > img")
            expect(first).to_have_attribute("alt", "本次提交的深度图")
            assert first.get_attribute("src").split(",")[1] == submitted["guide"]
        else:
            expect(p.locator(".result-pair")).to_have_count(0)
        viewport = p.viewport_size
        if mode == "text":
            p.set_viewport_size({"width": 390, "height": 844})
        review = p.locator(".manual-review")
        review.locator("summary").click()
        for selector in ("#modal", "#modal section", "#modal footer"):
            assert p.locator(selector).evaluate("el => el.scrollWidth <= el.clientWidth + 1")
        labels = review.locator("label").all_text_contents()
        assert set(labels) == {"人物一致性", "眼神", "衣料与质感", "手指与手腕", "服装与鞋子", "重心与支撑", "道具接触"}
        expect(review).to_contain_text("未勾选的项目不代表通过")
        report = p.locator("#poseReport")
        expect(report).to_be_hidden()
        flag = review.get_by_label("人物一致性" if mode == "text" else "衣料与质感", exact=True)
        flag.check()
        with p.expect_download() as download:
            report.click()
        data = loads(Path(download.value.path()).read_text(encoding="utf8"))
        assert data == {"manual_review": {"flagged": ["人物一致性" if mode == "text" else "衣料与质感"]}}
        flag.uncheck()
        expect(report).to_be_hidden()
        if mode == "text":
            p.locator("#reviseLocal").click()
            expect(p.locator("#pos")).to_have_value(draft)
            p.locator('#modal [data-act="close"]').click()
            expect(target).to_have_count(0)
            p.set_viewport_size(viewport)
        else:
            p.locator("#useResult").click()
            expect(target).to_be_visible()
            expect(p.locator("#label")).to_contain_text("生成结果")
            p.locator('[data-act="mode:model"]:visible').first.click()
            expect(target).to_have_count(0)
            p.locator('[data-act="mode:result"]:visible').first.click()
            expect(target).to_be_visible()
    # Selected outputs are session-only and must not cross workspaces.
    gate = p.locator('[data-act="gate"]:visible').first
    gate.click()
    p.locator('[data-act="enter"]').click()
    expect(p.locator('[data-act="mode:result"]')).to_have_count(0)
    expect(target).to_have_count(0)
    gate.click()
    p.locator('[data-act="mode:result"]:visible').first.click()
    expect(target).to_be_visible()
    p.locator('[data-act="clearResult"]:visible').first.click()
    expect(target).to_have_count(0)
    expect(p.locator('[data-act="mode:result"]')).to_have_count(0)
    print("OK text and depth checks, exact input, opt-in display, mode and workspace isolation")


def template_flow(p):
    """Use a real template ZIP in the local panel, with no writer installed."""
    writers = []
    p.on("request", lambda req: writers.append(req.url) if "/api/writer/" in req.url else None)
    p.goto(origin + "/#private-templates")
    p.locator('[data-act^="enter:"]').first.click()
    p.locator("#tq").fill("N0008")
    expect(p.locator(".tkicker")).to_contain_text("N0008")
    with p.expect_download() as item:
        p.locator("[data-t=posezip]").click()
    path = item.value.path()
    with ZipFile(path) as z:
        prompt = z.read("prompt-zh.txt").decode().strip()
    direct_template_flow(p, prompt)
    p.goto(origin + "/index.html")
    expect(p.locator('#right [data-act="local"]')).to_have_text("按当前编辑试拍")
    p.locator('[data-act="local"]:visible').first.click()
    pos, toggle = p.locator("#pos"), p.locator("#guideTranslate")
    initial = pos.input_value()
    p.locator("#guideFile").set_input_files(path)
    expect(pos).to_have_value(prompt)
    expect(toggle).to_have_text("用模板英文标签")
    pos.fill(prompt + " 清晨。")
    expect(toggle).to_have_text("本机转英文标签")
    pos.fill(prompt)
    toggle.click()
    expect(pos).to_have_value(re.compile(".*open book.*"))
    assert "prone" in pos.input_value()
    expect(p.locator("#guideStatus")).to_contain_text("无需写词模型")
    toggle.click()
    expect(pos).to_have_value(prompt)
    p.locator("#guideRemove").click()
    expect(pos).to_have_value(initial)
    assert not writers
    item.value.delete()
    print("OK template guide, built-in SD tags, edits and restore")


def photo_flow(p):
    """Real photo + measured pose, mocked Comfy engine. No external traffic."""
    import base64
    from io import BytesIO

    photo = "FC00E79E4D0DA24686"
    p.goto(origin + "/index.html#portraits=" + photo)
    p.get_by_role("button", name="我已满 18 岁，进入").click()
    expect(p.locator(".rp-ref")).to_contain_text(photo)

    def field(k):
        return p.locator(f'#config [data-key="{k}"]')

    def op(k):
        p.locator(f'[data-rp="{k}"]:visible').first.click()

    op("compose")
    area = p.locator(".rp-brief textarea")
    assert "金色镶饰盘发" in area.input_value()
    assert "巧克力色长卷发" not in area.input_value()
    scenes = p.get_by_role("checkbox", name="用我的场景")
    scenes.check()
    p.locator(".rp-match button").first.click()
    assert area.evaluate("a=>a.value.slice(a.selectionStart,a.selectionEnd)") == "平台"
    scenes.uncheck()
    draft = area.input_value() + " 含自然光。"
    area.fill(draft)
    wrists = p.locator(".rp-wrists select")
    expect(p.locator(".rp-wrists span")).to_contain_text("右腕")
    wrists.select_option("hand")
    # Narrow and broaden the rows. The detail panel still owns this draft.
    fit = p.locator('[data-key="rp-fit"]')
    fit.select_option("腕点复核")
    expect(p.locator(".rp-stats b")).to_have_text("3 张")
    fit.select_option("")
    expect(p.locator(".rp-stats b")).to_have_text("24 张")
    search = p.locator("#rp-search")
    search.fill("无此照片XYZ")
    expect(p.locator(".rp-notice")).to_be_visible()
    p.locator('.rp-notice [data-rp="clear"]').click()
    expect(search).to_have_value("")
    expect(p.locator(".rp-notice")).to_be_hidden()
    expect(p.locator(".rp-ref")).to_contain_text(photo)
    expect(area).to_have_value(draft)
    expect(wrists).to_have_value("hand")
    with p.expect_download() as event:
        op("guide")
    zpath = Path(event.value.path())
    with ZipFile(zpath) as ref:
        assert ref.testzip() is None
        assert photo in ref.read("ATTRIBUTION.txt").decode()
        assert ref.read("prompt-zh.txt").decode().strip() == draft
        assert png_size(ref.read("openpose.png")) == [1024, 683]
        packed = {n: ref.read(n) for n in ref.namelist()}
        joints = loads(packed["openpose.json"])["people"][0]
        assert joints["pose_keypoints_2d"][12:15] == joints["hand_right_keypoints_2d"][:3]

    # A missing local service must never discard the draft or gallery.
    p.route("**/api/comfy/config", lambda r: r.fulfill(status=503, json={"error":"测试离线"}),times=1)
    op("studio")
    expect(p.locator("#snack")).to_contain_text("测试离线")
    expect(area).to_have_value(draft)
    op("studio")
    expect(p.locator("#pos")).to_have_value(draft)
    expect(p.locator("#guideStatus")).to_contain_text("1024 × 683")
    expect(p.locator(".guide-pair canvas")).to_have_count(2)
    assert p.locator("#modal").evaluate("el=>el.scrollWidth<=el.clientWidth+1")
    expect(field("source")).to_be_disabled()
    expect(field("guide")).to_be_disabled()
    assert field("source").input_value() == "text"
    assert field("guide").input_value() == "pose"
    assert "640 × 424" in field("quality").inner_text()
    p.locator("#guideBack").click()
    expect(area).to_have_value(draft)
    expect(p.locator(".rp-ref")).to_contain_text(photo)
    expect(wrists).to_have_value("hand")
    op("studio")
    expect(p.locator("#guideInfo")).to_be_visible()
    p.locator("#guideRemove").click()
    original = p.locator("#pos").input_value()
    assert original and original != draft
    expect(field("source")).to_be_enabled()
    expect(field("guide")).to_be_enabled()
    assert field("source").input_value() == "image"

    def upload(data):
        p.locator("#guideFile").set_input_files({
            "name": "test.zip", "mimeType": "application/zip", "buffer": data
        })

    upload(b"bad")
    expect(p.locator("#guideStatus")).to_contain_text("请选择")
    expect(p.locator("#pos")).to_have_value(original)
    raw = BytesIO()
    packed["openpose.png"] = b"FILE_NOT_TO_BE_SENT"
    with ZipFile(raw, "w") as z:
        for name, data in packed.items():
            z.writestr(name, data)
    upload(raw.getvalue())
    expect(p.locator("#pos")).to_have_value(draft)
    expect(p.locator(".guide-pair canvas")).to_have_count(1)
    # Only the text is sent to the writer. Its result remains optional.
    fields = dict(person="adult woman", pose="seated, right hand on platform, legs folded in front, right leg extending to the right side of the frame",
                  wardrobe="white swimsuit", scene="poolside",camera="full body")
    p.route("**/api/writer/run", lambda r: r.fulfill(json={"fields": fields}),times=1)
    with p.expect_request("**/api/writer/run") as writer:
        p.locator("#guideTranslate").click()
    rq = writer.value.post_data_json
    assert "pixels" not in rq and "金色镶饰盘发" in rq["base"] and photo not in rq["base"]
    expect(p.locator("#guideTranslate")).to_contain_text("恢复")
    anchored = p.locator("#pos").input_value()
    assert "seated" in anchored and "right leg folded in front" in anchored
    assert "left leg reaching toward the right of the frame" in anchored
    assert "right leg extending" not in anchored
    read_only = p.locator("#guideCompare")
    read_only.locator("summary").click()
    assert read_only.locator("p").inner_text() == draft
    viewport = p.viewport_size
    for width in (1366, 390):
        p.set_viewport_size({"width": width, "height": 810})
        ref = read_only.bounding_box()
        target = p.locator("#pos").bounding_box()
        if width >= 900:
            assert ref["x"] + ref["width"] <= target["x"]
            assert abs(ref["y"] - target["y"]) < 50
        else:
            assert ref["y"] + ref["height"] <= target["y"]
            assert ref["x"] + ref["width"] <= width
    p.set_viewport_size(viewport)
    english = anchored + ", edited by user"
    p.locator("#pos").fill(english)
    p.locator("#guideTranslate").click()
    expect(p.locator("#pos")).to_have_value(draft)
    expect(p.locator("#guideTranslate")).to_have_text("取回英文稿")
    assert read_only.locator("p").inner_text() == english
    p.locator("#pos").fill(draft + "新内容")
    expect(read_only).to_be_hidden()
    expect(read_only.locator("p")).to_be_empty()
    expect(p.locator("#guideTranslate")).to_have_text("本机转英文标签")
    p.locator("#pos").fill(draft)
    p.locator("#guideTranslate").click()
    expect(p.locator("#pos")).to_have_value(english)
    expect(p.locator("#guideStatus")).to_contain_text("未重新调用")
    read_only.locator("summary").click()
    assert read_only.locator("p").inner_text() == draft
    p.locator("#guideTranslate").click()
    expect(p.locator("#pos")).to_have_value(draft)
    control = field("control").input_value()
    field("control").select_option("")
    p.locator("#create").click()
    expect(p.locator("#snack")).to_contain_text("OpenPose")
    field("control").select_option(control)
    settings = p.locator("#config .comfy-settings details")
    settings.locator("summary").click()
    expect(field("strength")).to_be_visible()
    expect(field("strength")).to_have_value("0.75")
    field("strength").fill("1.05")
    field("controlEnd").fill("0.92")
    field("control").select_option("")
    expect(field("strength")).to_be_hidden()
    field("control").select_option(control)
    expect(field("strength")).to_have_value("1.05")
    settings.locator("summary").click()
    with p.expect_download() as workflow:
        p.locator("#flow").click()
    with ZipFile(workflow.value.path()) as z:
        assert z.testzip() is None
        assert set(z.namelist()) == {
            "workflow.json", "input/framecue-guide.png", "ATTRIBUTION.txt"
        }
        assert photo in z.read("ATTRIBUTION.txt").decode()
        pixels = z.read("input/framecue-guide.png")
        assert png_size(pixels) == [640,424]
        assert "FILE_NOT_TO_BE_SENT" not in str(pixels)
        assert photo not in z.read("workflow.json").decode()
        graph = loads(z.read("workflow.json"))
        assert any(n["inputs"].get("text")==draft for n in graph.values())
        control_node = next(n["inputs"] for n in graph.values() if "control_net" in n["inputs"])
        assert control_node["strength"] == 1.05 and control_node["end_percent"] == 0.92
    with p.expect_response("**/api/comfy/run") as sent:
        p.locator("#create").click()
    assert sent.value.ok, sent.value.text()
    data = sent.value.request.post_data_json
    assert not data["source"]
    assert data["shot"]["positive"] == draft
    assert data["shot"]["strength"] == 1.05 and data["shot"]["controlEnd"] == 0.92
    assert photo not in sent.value.request.post_data
    assert "edited by user" not in sent.value.request.post_data
    assert base64.b64decode(data["guide"]) == pixels
    p.locator("#stop").click()
    expect(p.locator("#progress")).to_contain_text("取消")
    p.locator("#reviseLocal").click()
    expect(p.locator("#pos")).to_have_value(draft)
    expect(field("seed")).to_have_value(str(data["shot"]["seed"]))
    expect(field("guide")).to_be_disabled()
    edited = draft + " 保留同样的支撑姿势。"
    p.locator("#pos").fill(edited)
    for result in ("fail", "finish"):
        with p.expect_response("**/api/comfy/run") as again:
            p.locator("#create").click()
        assert again.value.ok
        shot = again.value.request.post_data_json
        assert shot["shot"]["seed"] == data["shot"]["seed"]
        assert shot["shot"]["positive"] == edited
        assert data["guide"] == shot["guide"]
        p.request.get(origin + "/" + result)
        if result == "finish":
            expect(p.locator("img.result")).to_be_visible()
            expect(p.locator("#modal")).to_contain_text(str(data["shot"]["seed"]))
            pair=p.locator(".result-pair")
            preview=pair.locator(":scope > img")
            expect(preview).to_be_hidden()
            p.locator('[data-output="1"]').click()
            expect(preview).to_be_visible()
            expect(preview).to_have_attribute("alt", "本次提交的骨架图")
            assert base64.b64decode(preview.get_attribute("src").split(",")[1])==pixels
            p.locator('[data-output="2"]').click()
            slider=p.locator(".compare-output input")
            slider.press("Home")
            expect(slider).to_have_attribute("aria-valuetext","骨架图占 0%")
            slider.press("End")
            expect(slider).to_have_attribute("aria-valuetext","骨架图占 100%")
            p.locator('[data-output="0"]').click()
            expect(preview).to_be_hidden()
            p.locator(".manual-review summary").click()
            flag=p.get_by_label("服装与鞋子",exact=True)
            flag.check()
            with p.expect_download() as report:
                p.locator("#poseReport").click()
            assert loads(Path(report.value.path()).read_text(encoding="utf8"))=={"manual_review":{"flagged":["服装与鞋子"]}}
            flag.uncheck()
            expect(p.locator("#poseReport")).to_be_hidden()
        else:
            expect(p.locator("#progress")).to_contain_text("Low-VRAM.cmd")
        expect(p.locator("#reviseLocal")).to_have_count(1)
        p.locator("#reviseLocal").click()
        expect(p.locator("#pos")).to_have_value(edited)
        expect(field("control")).to_have_value(control)
    p.locator("#guideBack").click()
    expect(area).to_have_value(draft)
    print("photo to local: draft, return, ZIP, translated tags, 640x424 redrawn control, no source, retry after cancel/failure/success")


try:
    with sync_playwright() as w:
        b = w.chromium.launch(
            executable_path=which("chromium"), args=["--disable-dev-shm-usage"]
        )
        p = b.new_page(viewport={"width": 1366, "height": 768}, accept_downloads=True)
        p.set_default_timeout(15000)
        errors = []
        p.on("pageerror", lambda e: errors.append(str(e)))
        p.on(
            "request",
            lambda r: (
                errors.append("external request")
                if r.url.startswith("http") and not r.url.startswith(origin + "/")
                else None
            ),
        )
        p.goto(origin)
        p.locator("#image canvas").wait_for()

        def click(k):
            p.locator(f'[data-act="{k}"]:visible').first.click()

        def field(k):
            return p.locator(f'#config [data-key="{k}"]')

        def export():
            with p.expect_download(timeout=13000) as event:
                p.locator("#flow").click()
            return Path(event.value.path())

        def check_bundle(expected):
            with ZipFile(export()) as z:
                assert z.testzip() is None
                graph = loads(z.read("workflow.json"))
                if live and "input/framecue-source.png" in expected:
                    (out / "core-guide.png").write_bytes(
                        z.read("input/framecue-source.png")
                    )
                assert graph["13"]["inputs"]["sampler_name"] == "lcm"
                assert all(png_size(z.read(f)) == [480, 640] for f in expected)
                assert set(z.namelist()) == set(expected) | {"workflow.json"}
                names = {
                    "input/" + v["inputs"]["image"]
                    for v in graph.values()
                    if v["class_type"] == "LoadImage"
                }
                assert names == set(expected)
                print("workflow inputs", sorted(names))
                return graph

        def run():
            with p.expect_response(lambda r: r.url.endswith("/api/comfy/run")) as res:
                p.locator("#create").click()
            assert res.value.ok, res.value.text()
            expect(p.locator("#stop")).to_be_enabled()
            click("close")
            click("local")
            expect(p.locator("#progress")).to_be_visible()
            return res.value.request.post_data_json["shot"]["seed"]

        try:
            click("local")
            p.locator("#config").wait_for()
            assert "Realistic_Vision" in field("checkpoint").input_value()
            assert all(field(name).input_value() for name in ("vae", "lora", "control"))
            assert field("steps").input_value() == "6"
            assert field("cfg").input_value() == "1.5"
            assert p.locator("#pos").input_value()
            p.locator("#config .comfy-settings summary").click()
            field("seed").fill("741925")
            p.locator("#config .comfy-settings summary").click()
            assert field("source").input_value() == "image"
            check_bundle(["input/framecue-source.png", "input/framecue-guide.png"])
            field("source").select_option("text")
            control = field("control").input_value()
            field("control").select_option("")
            plain = loads(export().read_text())
            assert not any(node["class_type"] == "LoadImage" for node in plain.values())
            field("control").select_option(control)
            graph = check_bundle(["input/framecue-guide.png"])
            assert graph["13"]["inputs"]["seed"] == 741925
            if not live:
                p.locator("#config .comfy-settings summary").click()
                vae = field("vae").input_value()
                field("vae").select_option("")
                expect(p.locator("#samplerNote")).to_contain_text("外置 VAE")
                p.locator("#create").click()
                expect(p.locator("#snack")).to_contain_text("外置 VAE")
                field("vae").select_option(vae)
                p.locator("#config .comfy-settings summary").click()
                field("guide").select_option("depth")
                p.locator("#create").click()
                expect(p.locator("#snack")).to_contain_text("骨架图")
                assert not p.request.get(origin + "/submitted").json()
                field("guide").select_option("pose")
                field("checkpoint").select_option("sdxl_mock.safetensors")
                assert not any(
                    field(x).input_value() for x in ("control", "lora", "vae")
                )
                expect(p.locator("#samplerNote")).to_contain_text("常规采样")
                regular = loads(export().read_text())["13"]["inputs"]
                assert regular["sampler_name"] == "dpmpp_2m"
                assert regular["steps"] == int(field("steps").input_value()) == 24
                assert regular["cfg"] == float(field("cfg").input_value()) == 6
                field("checkpoint").select_option(
                    "Realistic_Vision_V6.0_NV_B1_fp16.safetensors"
                )
                assert field("steps").input_value() == "6"
                assert field("cfg").input_value() == "1.5"
                run()
                p.locator("#stop").click()
                expect(p.locator("#progress")).to_contain_text("取消")
                click("close")
                click("local")
                p.locator("#config").wait_for()
                run()
                p.request.get(origin + "/fail")
                expect(p.locator("#progress")).to_contain_text("Low-VRAM.cmd")
                p.locator('#modal [data-act="local"]').click()
                p.locator("#config").wait_for()
            if live and "image" in argv[2:]:
                field("source").select_option("image")
            started = monotonic()
            submitted_seed = run()
            if not live:
                assert len(p.request.get(origin + "/submitted").json()) == 3
                p.request.get(origin + "/finish")
            p.wait_for_function(
                "() => document.querySelector('img.result')?.complete || document.querySelector('#stop')?.hidden",
                timeout=480000,
            )
            assert p.locator("img.result").count(), p.locator("#modal").inner_text()[
                :200
            ]
            with p.expect_download() as result:
                p.locator("#modal a[download]").click()
            output = Path(result.value.path()).read_bytes()
            assert png_size(output) == [480, 640]
            if live:
                (out / "core-live.png").write_bytes(output)
            print(
                "ComfyUI via built client",
                "live" if live else "transport fixture",
                len(output),
                "bytes",
                round(monotonic() - started, 1),
                "s",
            )
            if not live:
                expect(p.locator("#resultSource")).to_contain_text(f"种子 {submitted_seed}")
                expect(p.locator("#poseCheck")).to_be_visible()
                expect(p.locator(".manual-review input[type=checkbox]")).to_have_count(7)
                expect(p.locator("#useResult")).to_be_enabled()
                photo_flow(p)
                template_flow(p)
                review_flow(p)
            assert not errors, errors
        except Exception:
            print(
                "client diagnostics",
                p.locator("#modal").inner_text()[:250],
                p.locator("#snack").text_content()[:120],
                errors,
            )
            p.screenshot(path=out / "test-comfy-error.png")
            raise
        finally:
            b.close()
finally:
    if server:
        server.terminate()
        server.wait(timeout=8)
