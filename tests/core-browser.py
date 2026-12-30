"""Real Chromium workflows. Usage: python tests/core-browser.py http://127.0.0.1:17431/"""

import json
import os
from pathlib import Path
import tempfile
from zipfile import ZipFile
from sys import argv
from playwright.sync_api import sync_playwright, expect

URL = argv[1] if len(argv) > 1 else "http://127.0.0.1:3000/"
OUT = Path(os.environ.get("FRAMECUE_TEST_DIR") or tempfile.mkdtemp())
OUT.mkdir(exist_ok=True)
errors = []


def start(b, width=1440, height=900):
    p = b.new_page(viewport={"width": width, "height": height}, accept_downloads=True)
    p.on("pageerror", lambda e: errors.append(e.stack))
    p.on(
        "response",
        lambda r: (
            errors.append(str(r.status) + " " + r.url[:90])
            if r.status >= 400 and "/api/" not in r.url
            else None
        ),
    )
    p.set_default_timeout(5000)
    p.goto(URL)
    p.locator("#image canvas").wait_for(timeout=15000)
    return p


def button(p, key):
    return p.locator('[data-act="' + key + '"]:visible').first


def click(p, key):
    button(p, key).click()


def select(p, key, value):
    p.locator('select[data-key="' + key + '"]').select_option(str(value))


def note(p):
    return p.locator("#promptBody").inner_text()


def settle(p, ms=220):
    p.wait_for_timeout(ms)


def snap(p, file):
    settle(p, 350)
    p.screenshot(path=OUT / (file + ".png"))


def persisted(p):
    return json.loads(p.evaluate("localStorage.getItem('framecue.core.v1.draft')"))[
        "items"
    ][0]["recipe"]


def data(p, key="recipe"):
    with p.expect_download(timeout=30000) as info:
        click(p, "download:" + key)
    return Path(info.value.path())


def sized(p):
    bad = p.evaluate(
        """()=>['#top','main','#viewbar','#right','#left','#tabs','.filters','.subnav','.tools','#center','#mobile','#grid','#promptBody','.actions','.bar'].flatMap(k=>[...document.querySelectorAll(k)].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+2).map(e=>[k,e.clientWidth,e.scrollWidth]))"""
    )
    assert not bad, (p.viewport_size, bad)


def input_file(p, which, path):
    click(p, "import")
    with p.expect_file_chooser() as fc:
        click(p, "file:" + which)
    fc.value.set_files(str(path))


def run(b):
    p = start(b)
    assert "22 岁" in note(p)
    first = note(p)
    snap(p, "studio")
    click(p, "zone:outfit")
    click(p, "pick:0")
    assert "码头翻边" in note(p)
    assert p.locator("#label").inner_text().startswith("3D")
    saved_recipe = persisted(p)
    snap(p, "new")
    click(p, "worn")
    click(p, "pieceEdit:top")
    click(p, "dye:#21232b")
    select(p, "fabric", "denim")
    click(p, "put:top")
    assert persisted(p)["closet"]["pieces"]["top"]["fabric"] == "denim"
    click(p, "pinWear:top")
    click(p, "sub:capsule")
    click(p, "pick:1")
    r = persisted(p)
    assert r["closet"]["pieces"]["top"]["fabric"] == "denim"
    assert (
        r["closet"]["pieces"]["bottom"]["id"]
        != saved_recipe["closet"]["pieces"]["bottom"]["id"]
    )
    print("OK daily look, material and single-slot lock")
    click(p, "sub:piece")
    p.locator("#filter").fill("吊带")
    settle(p)
    assert p.locator(".pick").count() > 0
    click(p, "heart:0")
    click(p, "favorite")
    assert p.locator(".pick").count() == 1
    click(p, "favorite")
    p.locator("#filter").fill("内裤")
    settle(p)
    assert p.locator(".pick").count() == 0
    click(p, "clearFilter")
    click(p, "zone:pose")
    select(p, "target", "rightArm")
    orig = persisted(p)
    click(p, "pick:4")
    after = persisted(p)
    assert orig["parts"] == after["parts"]
    assert orig["rig"].get("leftLeg") == after["rig"].get("leftLeg")
    assert orig["rig"].get("rightArm") != after["rig"].get("rightArm")
    select(p, "target", "multi")
    click(p, "region:face")
    assert p.locator(".region-picks button[aria-pressed=true]").count() == 3
    click(p, "pick:2")
    snap(p, "multi")
    partial = persisted(p)
    assert partial["rig"].get("face") != after["rig"].get("face")
    for k in ["leftLeg", "rightLeg", "body"]:
        assert partial["rig"].get(k) == after["rig"].get(k)
    assert partial["closet"] == after["closet"]
    click(p, "undo")
    assert persisted(p) == after
    select(p, "target", "all")
    click(p, "sub:hands")
    click(p, "hand:leftArm")
    click(p, "pick:2")
    assert "index" in persisted(p)["rig"]["leftArm"]
    click(p, "adjust")
    select(p, "joint", "rightArm")
    p.locator("[data-dial=dx]").press("ArrowRight")
    click(p, "mirror")
    assert persisted(p)["rig"]["mirror"]
    click(p, "mirror")
    assert not persisted(p)["rig"].get("mirror")
    print("OK pose borrowing, hand, mirror")
    settle(p, 500)
    pin = p.locator('[data-pin="leftArm"]')
    pin.wait_for()
    before = persisted(p)
    rect = pin.bounding_box()
    x, y = rect["x"] + 15, rect["y"] + 15
    p.mouse.move(x, y)
    p.mouse.down()
    p.mouse.move(x + 43, y - 45, steps=4)
    p.mouse.up()
    settle(p, 500)
    moved = persisted(p)
    assert moved.get("rig", {}).get("leftArm") != before["rig"]["leftArm"], (
        moved.get("rig"),
        before["rig"],
    )
    click(p, "undo")
    assert persisted(p) == before
    click(p, "redo")
    assert persisted(p) == moved
    snap(p, "joint")
    click(p, "pins")
    box = p.locator("#paper").bounding_box()
    x = box["x"] + 25
    y = box["y"] + box["height"] * 0.45
    p.mouse.move(x, y)
    p.mouse.down()
    p.mouse.move(x + 60, y - 8, steps=3)
    p.mouse.up()
    settle(p, 450)
    assert (
        "orbit"
        in json.loads(p.evaluate("localStorage.getItem('framecue.core.v1.draft')"))[
            "items"
        ][0]
    )
    click(p, "mode:depth")
    snap(p, "depth")
    click(p, "mode:bones")
    snap(p, "bones")
    click(p, "camera")
    click(p, "center")
    click(p, "mode:model")
    print("OK joint drag, undo/redo, camera, depth and bones")
    click(p, "lang:en")
    assert "22-year-old" in note(p)
    click(p, "lang:zh")
    click(p, "edit")
    p.locator("#extra").fill("阳光穿过蓝色窗帘。")
    click(p, "extend")
    assert "蓝色窗帘" in note(p)
    click(p, "edit")
    p.locator("#positive").fill("一位 22 岁亚洲成年女性，穿着蓝色外套。")
    click(p, "applyText")
    assert "蓝色外套" in note(p)
    click(p, "lang:en")
    click(p, "detail")
    assert persisted(p)["edit"]["lang"] == "zh" and not persisted(p).get("rich")
    click(p, "detail")
    click(p, "lang:zh")
    assert "蓝色外套" in note(p)
    click(p, "save")
    p.locator("#title").fill("测试日常")
    click(p, "saveNow")
    click(p, "sample:0")
    assert note(p) == first
    click(p, "saved")
    click(p, "open:0")
    assert "蓝色外套" in note(p)
    click(p, "export")
    saved = data(p)
    assert json.loads(saved.read_text())["items"][0]["recipe"]["edit"]["lang"] == "zh"
    click(p, "close")
    click(p, "sample:0")
    input_file(p, "recipe", saved)
    expect(p.locator("#promptBody")).to_contain_text("蓝色外套")
    print("OK prompt editing, save/reopen and JSON round trip")
    click(p, "sample:0")
    clean = note(p)
    click(p, "gate")
    click(p, "close")
    assert note(p) == clean
    click(p, "gate")
    click(p, "enter")
    assert "文胸" in note(p) and "22 岁" in note(p)
    assert "eve" not in str(persisted(p).get("closet"))
    snap(p, "night")
    click(p, "book")
    click(p, "vary:all")
    select(p, "mix", "pose")
    assert p.locator(".variant").count() == 6
    click(p, "accept:0")
    assert "文胸" in note(p)
    click(p, "undo")
    click(p, "sub:piece")
    select(p, "group", "袜装")
    assert p.locator(".pick").count() == 24
    click(p, "next")
    assert p.locator(".pick").count() == 14
    click(p, "prev")
    click(p, "pick:0")
    select(p, "group", "颈饰")
    click(p, "pick:1")
    assert "锁骨水滴" in note(p)
    select(p, "group", "下装")
    click(p, "pick:12")
    assert "开踝" in note(p) and "吊袜带" not in note(p) and "吊带丝袜" not in note(p)
    click(p, "worn")
    assert "暂不入词" in p.locator('#left [data-act="pieceEdit:socks"]').inner_text()
    click(p, "sub:piece")
    select(p, "group", "下装")
    snap(p, "private-garments")
    click(p, "zone:pose")
    select(p, "group", "软椅与坐姿")
    click(p, "pick:2")
    seated = note(p)
    select(p, "target", "leftArm")
    click(p, "pick:4")
    assert note(p) != seated
    assert "已调整" in p.locator("#right").inner_text()
    click(p, "save")
    p.locator("#title").fill("私房测试")
    click(p, "saveNow")
    click(p, "export")
    evening = data(p)
    archive = data(p, "all")
    with ZipFile(archive) as f:
        assert {
            "FrameCue.json",
            "openpose.json",
            "pose.png",
            "depth.png",
            "composition.png",
            "zh.txt",
            "sd.txt",
            "en.txt",
            "actor.png",
            "gesture.json",
        } <= set(f.namelist())
        assert f.testzip() is None
        assert f.read("composition.png").startswith(b"\x89PNG")
        assert (
            len(json.loads(f.read("openpose.json"))["people"][0]["pose_keypoints_2d"])
            == 54
        )
        assert "锁骨水滴" in f.read("zh.txt").decode()
    click(p, "close")
    previous = note(p)
    click(p, "gate")
    assert note(p) == clean
    click(p, "saved")
    assert "私房测试" not in p.locator("#modal").inner_text()
    click(p, "close")
    input_file(p, "recipe", evening)
    settle(p)
    assert note(p) == clean
    if p.locator("#modal").is_visible():
        click(p, "close")
    click(p, "gate")
    click(p, "enter")
    assert note(p) == previous
    p.reload()
    p.locator("#image canvas").wait_for()
    assert note(p) == clean
    click(p, "gate")
    click(p, "enter")
    click(p, "saved")
    click(p, "open:0")
    assert "锁骨水滴" in note(p)
    click(p, "gate")
    print("OK private scope, wardrobe, poses, ZIP export, import gate, persistence")
    assert not errors, errors
    p.close()


def gallery(b):
    """Run against either build. Private images must never leak into a default build."""
    p = b.new_page(viewport={"width": 1440, "height": 940}, accept_downloads=True)
    p.on("pageerror", lambda error: errors.append(str(error)))
    p.on("response", lambda r: errors.append(r.url) if r.status >= 400 and "/api/" not in r.url else None)
    p.set_default_timeout(12000)

    def action(key):
        p.locator('[data-t="' + key + '"]:visible').first.click()

    def count(n):
        expect(p.locator("#tsummary b")).to_have_text(f"{n} 套")

    p.goto(URL.split("#")[0] + "#private-templates")
    gate = p.locator("[data-act^=enter]")
    expect(gate).to_be_visible()
    assert p.evaluate(
        r"""!performance.getEntriesByType('resource').some(r =>
        /\/fig-(?:E[A-Z0-9]\d\d|head-)/.test(r.name))"""
    )
    gate.click()
    count(270)
    select(p, "tsource", "首组 12 张")
    count(12)
    p.locator("#tq").fill("敞开衣柜")
    count(1)
    expect(p.locator(".tkicker")).to_contain_text("N0001")
    p.locator("#tq").fill("N0234")
    count(1)
    expect(p.locator(".tdiagram canvas")).to_be_visible()
    expect(p.locator(".treader")).to_contain_text("屈膝抬起小腿")
    with p.expect_download() as downloaded:
        action("posezip")
    assert downloaded.value.suggested_filename == "FrameCue-N0234-pose.zip"
    with ZipFile(downloaded.value.path()) as pose:
        assert set(pose.namelist()) == {"openpose.png", "openpose.json", "prompt-zh.txt", "ATTRIBUTION.txt"}
        info = json.loads(pose.read("openpose.json"))
        png = pose.read("openpose.png")
        assert png.startswith(b"\x89PNG\r\n\x1a\n")
        for axis, offset in [("width", 16), ("height", 20)]:
            dim = info["canvas_" + axis]
            assert int.from_bytes(png[offset:offset + 4], "big") == dim
            assert p.locator(".tdiagram canvas").evaluate("c => c." + axis) == dim
        assert "N0234" in pose.read("ATTRIBUTION.txt").decode()
        assert "人物左手抬到耳侧" in pose.read("prompt-zh.txt").decode()
        assert len(info["people"][0]["pose_keypoints_2d"]) == 54
    action("reset")
    for group, n in [("X", 28), ("Telegram", 72), ("三人精选", 132)]:
        select(p, "tsource", group)
        count(n)
    select(p, "tstance", "蹲姿")
    count(13)
    action("pick:N2581")
    if p.locator("#model-book").count():
        action("face")
        expect(p.locator(".tbanner img")).to_have_attribute("src", "./assets/fig-head-0.webp")
        action("face")
        with p.expect_download() as downloaded:
            action("kit")
        with ZipFile(downloaded.value.path()) as kit:
            assert kit.testzip() is None
            assert json.loads(kit.read("FrameCue.json"))["items"][0]["private"]
            assert json.loads(kit.read("gesture.json"))["format"] == "framecue-gesture/1"
            assert len(json.loads(kit.read("openpose.json"))["people"][0]["pose_keypoints_2d"]) == 54
            assert "鞋架" in kit.read("reference-zh.txt").decode()
            assert kit.read("cutout.png").startswith(b"\x89PNG")
    else:
        assert not p.locator('[data-t="kit"]').count()
        assert not p.locator('[data-t="face"]').count()
    action("reset")
    action("actor:1")
    count(44)
    action("pick:N0002")
    action("all")
    link = p.locator('[data-act="templates:cast"]')
    model = link.inner_text()
    for _ in range(2):
        prior = note(p)
        click(p, "sameCast")
        assert prior != note(p) and model == link.inner_text()
        assert "花边大腿袜" in note(p) and "百褶短裙" in note(p)
    click(p, "templates")
    count(44)
    expect(p.locator('.tcard[aria-pressed="true"]')).to_have_attribute("data-t", "pick:N0002")
    action("reset")
    select(p, "tsource", "全部")
    count(2700)
    p.set_viewport_size({"width": 390, "height": 844})
    p.locator("#tq").fill("N0008")
    count(1)
    action("pick:N0008")
    expect(p.locator(".tkicker")).to_contain_text("N0008")
    assert p.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert not errors, errors
    print("OK gallery, threshold, search, pose, references, cast changes and mobile picker")
    p.close()


def references(b):
    p = start(b)
    private = p.locator("meta[name=framecue-collection]").count() > 0
    # Wait for the optional manifest via the public UI. Deep links work in both editions.
    p.goto(URL + "#studio=007")
    button(p, "look:6").wait_for(timeout=20000)
    click(p, "look:6")
    assert persisted(p)["basedOn"] == 7 and persisted(p)["builtInBook"]
    click(p, "book")
    if private:
        expect(button(p, "book:studio")).to_be_visible()
        mine = p.locator("#modal .record").count()
        assert mine > 0
        click(p, "book:studio")
    assert p.locator("#modal .record").count() == 460
    p.locator("#find").fill("#007")
    assert p.locator("#modal .record:visible").count() == 1
    if private:
        click(p, "book:mine")
        assert p.locator("#modal .record").count() == mine
        click(p, "close")
        p.goto(URL + "#look=007")
        click(p, "look:6")
        assert persisted(p)["basedOn"] == 7 and not persisted(p).get("builtInBook")
    else:
        click(p, "close")
    print(
        "OK deep link 007, search by number, books", mine if private else "bundled", 460
    )
    click(p, "zone:outfit")
    click(p, "sub:outfit")
    p.locator("#filter").fill("WC003")
    p.locator(".view-count").first.click()
    angles = p.locator(".variant")
    assert angles.count() >= 2
    with p.expect_download() as info:
        angles.last.click()
    assert info.value.suggested_filename.startswith("FrameCue-WC003-")
    assert Path(info.value.path()).read_bytes().startswith(b"\x89PNG")
    click(p, "close")
    input_file(p, "image", Path(__file__).resolve().parents[1] / "assets/coast.png")
    p.locator("#observed").wait_for(timeout=30000)
    assert p.locator("#ref canvas,#ref img").count() == 1
    assert "主要色调" in p.locator("#observed").input_value()
    p.locator("#observed").fill("阳光下的露台和天空。")
    click(p, "applyPhoto")
    assert "光下的露台" in note(p)
    print("OK alternate angles, PNG download and local photo review")
    click(p, "gate")
    click(p, "enter")
    click(p, "export")
    with ZipFile(data(p, "all")) as f:
        pose = OUT / "private-pose.json"
        pose.write_bytes(f.read("gesture.json"))
    click(p, "close")
    click(p, "gate")
    prev = note(p)
    input_file(p, "gesture", pose)
    settle(p)
    assert note(p) == prev
    if p.locator("#modal").is_visible():
        click(p, "close")
    print("OK private gesture import gate")
    assert not errors, errors
    p.close()


def curation(b):
    """Opening a contact sheet or a plan must not request external files."""
    for width, height in [(1440, 900), (390, 844)]:
        p = start(b, width, height)
        requests = []
        p.on("request", lambda r: requests.append(r.url) if r.url.startswith("https://") else None)
        p.goto(URL.split("#")[0]+"#portraits")
        p.locator('[data-act^="enter:"]').first.click()
        heading = p.locator(".pk-head strong")
        expect(heading).to_contain_text("精选 4 张")
        scope = p.locator("[data-pick-scope]")
        expect(scope).to_have_value("focus")
        scope.select_option("archive")
        expect(heading).to_contain_text("已移出 3 张")
        expect(p.locator(".pick-reason")).to_have_count(3)
        scope.select_option("all")
        expect(heading).to_contain_text("旧版全部 19 张")
        scope.select_option("focus")
        expect(p.locator('[data-pref="load"]')).to_have_count(1)
        expect(p.locator('[data-pref="save"]')).to_have_count(1)
        search = p.locator("#rp-pack-search")
        search.fill("＃０２９")
        expect(heading).to_contain_text("精选 1 张")
        search.fill("#129")
        p.locator("[data-find-range]").click()
        expect(scope).to_have_value("archive")
        expect(heading).to_contain_text("已移出 1 张")
        scope.select_option("focus")
        search.fill("#841")
        expect(p.locator(".pk-results [data-pick-folder]")).to_be_visible()
        search.fill("礼服＋手包")
        p.locator("[data-find-more]").click()
        expect(scope).to_have_value("reserve")
        expect(search).to_have_value("礼服＋手包")
        expect(heading).to_contain_text("更多参考 2 张")
        scope.select_option("focus")
        expect(heading).to_contain_text("精选 4 张")
        # Blurring a long title must not move the next row between mouse down and up.
        marks = p.locator(".pick-card [data-mark=hide]")
        assert marks.count() > 2
        shifted = marks.evaluate_all(
            """buttons => {
              const tops = () => buttons.map(b => b.getBoundingClientRect().top)
              const before = tops()
              for (const b of buttons) {
                b.focus({ preventScroll: true })
                if (tops().some((y, i) => Math.abs(y - before[i]) > 0.5)) return b.dataset.id
              }
              return null
            }"""
        )
        assert shifted is None, (width, "focus moved photo controls", shifted)
        check = p.locator("[data-pick-quality]")
        check.select_option("无提示")
        expect(heading).to_contain_text("精选 3 张")
        check.select_option("R18")
        expect(heading).to_contain_text("精选 0 张")
        expect(p.locator(".pk-results")).to_contain_text("分级证据")
        check.select_option("四肢齐全")
        p.locator("[data-widen]").click()
        expect(p.locator("#rp-pack-search")).to_have_value("四肢齐全")
        expect(heading).to_contain_text("53 张")
        p.locator('[data-wall="picks"]').click()
        p.locator(".pick-card [data-mark=hide]").first.click()
        expect(heading).to_contain_text("精选 3 张")
        p.locator('[data-wall="hide"]').click()
        p.locator(".pick-card [data-mark=hide]").first.click()
        p.locator('[data-wall="picks"]').click()
        expect(heading).to_contain_text("精选 4 张")
        p.goto(URL.split("#")[0])
        p.reload()
        p.goto(URL.split("#")[0]+"#plan=06B")
        gate = p.locator('[data-act^="enter:"]')
        if gate.count():
            gate.first.click()
        expect(p.locator('.sp-paper canvas')).to_be_visible(timeout=20000)
        expect(p.locator('[data-sp-pick][aria-pressed=true]')).to_have_attribute("data-sp-pick", "6")
        expect(p.locator('[data-sp-cam][aria-pressed=true]')).to_have_attribute("data-sp-cam", "1")
        for label in ["骨架", "深度", "3D 构图"]:
            p.locator(".sp-modes").get_by_role("button", name=label).click()
            expect(p.locator(".sp-paper canvas")).to_be_visible(timeout=15000)
        p.locator("[data-sp=apply]").click()
        expect(p.locator("#modal")).to_be_hidden()
        assert not requests, requests
        assert not errors, errors[:5]
        p.close()
    print("OK reversible curation, local filters, control previews, crop and device widths")


def handoff(b):
    p = start(b)
    sent = []
    p.on("request", lambda r: sent.append(r.url) if r.method == "POST" else None)
    click(p, "export")
    click(p, "agent")
    snap(p, "token-plan")
    p.set_viewport_size({"width": 320, "height": 640})
    p.locator("details summary:visible").first.click()
    assert p.locator("#modal section").evaluate("(e)=>e.scrollWidth<=e.clientWidth+1")
    initial = p.locator("#payload").input_value()
    assert "开衫" in initial
    select(p, "engine", "wan2.7-image")
    select(p, "resolution", "1728*2304")
    select(p, "envName", "QWEN_TOKEN_PLAN_APIKEY")

    def saved(id):
        with p.expect_download() as info:
            p.locator("#" + id).click()
        return json.loads(Path(info.value.path()).read_text())

    assert saved("saveTask") == dict(
        model="wan2.7-image", size="1728*2304", prompt=initial
    )
    merge = saved("merge")
    assert "security" not in merge and "model" not in merge
    assert merge["modelProviders"]["openai"][0]["envKey"] == "QWEN_TOKEN_PLAN_APIKEY"
    assert saved("config")["security"]["auth"]["selectedType"] == "openai"
    p.locator("#payload").fill("API_KEY=example")
    p.locator("#saveTask").click()
    expect(p.locator("#snack")).to_contain_text("密钥")
    p.locator("#payload").fill("海边散步")
    p.context.grant_permissions(["clipboard-read", "clipboard-write"])
    select(p, "client", "codex")
    p.locator("#copyTask").click()
    expect(p.locator("#snack")).to_contain_text("剪贴板")
    assert p.evaluate("navigator.clipboard.readText()").startswith("$framecue-image ")
    select(p, "client", "qwen")
    p.locator("#copyTask").click()
    p.wait_for_function(
        "async()=> (await navigator.clipboard.readText()).includes('image_gen')"
    )
    assert not sent and not errors, (sent, errors)
    print("OK Token Plan transfers, credentials warning and zero POSTs")
    p.close()


def writer(b):
    p = start(b)
    if not URL.startswith(("http://127.0.0.1:", "http://localhost:")):
        p.close()
        return
    calls = []

    def respond(route):
        data = route.request.post_data_json
        calls.append(data)
        if len(calls) == 2:
            p.locator("#positive").fill("新输入的内容")
        result = (
            "罗纹针织部分，针目随受力方向拉开，袖口与领口的收边保持形状。"
            if len(calls) == 1
            else "手肘外侧针织纹呈扇形。"
        )
        route.fulfill(json={"fields": {"wardrobe": result}})

    p.route("**/api/writer/run", respond)
    click(p, "edit")
    select(p, "enhance", "wardrobe")
    prompt = p.locator("#positive")
    initial = prompt.input_value()
    click(p, "writer")
    expect(p.locator("#snack")).to_contain_text("没有找到新的细节")
    assert prompt.input_value() == initial
    assert calls[0]["base"] in initial and len(calls[0]["base"]) < len(initial)
    assert calls[0]["keys"] == ["wardrobe"]
    click(p, "writer")
    expect(p.locator("#snack")).to_contain_text("已保留你的改动")
    assert prompt.input_value() == "新输入的内容"
    click(p, "writer")
    expect(prompt).to_have_value("新输入的内容\n\n手肘外侧针织纹呈扇形。")
    assert calls[2]["base"] == "新输入的内容"
    assert not errors, errors
    print(
        "OK focused prompt, duplicate rejection and stale response during manual editing"
    )
    p.close()


def responsive(b):
    p = start(b)
    bad = []
    for w, h in [
        (1920, 1080),
        (1440, 900),
        (1366, 768),
        (1280, 720),
        (1180, 760),
        (1024, 640),
        (981, 690),
        (960, 640),
        (820, 1024),
        (720, 1120),
        (680, 780),
        (430, 932),
        (390, 844),
        (375, 812),
        (360, 800),
        (320, 640),
        (844, 390),
    ]:
        p.set_viewport_size({"width": w, "height": h})
        for action in [
            "zone:face",
            "zone:outfit",
            "sub:piece",
            "zone:pose",
            "zone:scene",
        ]:
            click(p, action)
            try:
                sized(p)
            except AssertionError as e:
                bad.append(str(e))
        if w <= 700:
            click(p, "pane:prompt")
            click(p, "pane:choose")
        if w in (1280, 390):
            click(p, "zone:face")
            snap(p, "width" + str(w))
    print("responsive errors", len(bad), bad[:12])
    assert not bad
    assert not errors, errors
    p.close()


with sync_playwright() as q:
    browser = q.chromium.launch(
        executable_path=os.environ.get("CHROME", "/usr/bin/chromium"),
        args=["--disable-dev-shm-usage"],
    )
    try:
        for key, test in [
            ("flows", run),
            ("layout", responsive),
            ("references", references),
            ("gallery", gallery),
            ("curation", curation),
            ("handoff", handoff),
            ("writer", writer),
        ]:
            if len(argv) <= 2 or key in argv[2:]:
                test(browser)
    except Exception:
        print("browser errors", errors[:5])
        for context in browser.contexts:
            for p in context.pages:
                snap(p, "failed")
                print("error message", p.locator("#snack").text_content())
        raise
    finally:
        browser.close()
