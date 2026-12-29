"""Run standalone: python tests/comfy-browser.py. No model server or GPU required."""
from json import loads
from pathlib import Path
from shutil import which
from subprocess import PIPE, Popen
from zipfile import ZipFile
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
server = Popen(["node", "tests/comfy-browser.mjs"], cwd=ROOT, stdout=PIPE, text=True)
try:
    origin = server.stdout.readline().strip()
    assert origin.startswith("http://127.0.0.1:")
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=which("chromium"))
        page = browser.new_page(viewport={"width": 1366, "height": 768})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.set_default_timeout(12000)
        page.goto(origin)
        action = lambda key: page.locator(f'[data-fcg="{key}"]').first
        field = lambda key: page.locator(f'dialog.fcg [name="{key}"]')
        area = lambda key: page.locator(f'[data-section="{key}"]')
        graphs = lambda: page.request.get(origin + "/submitted").json()

        page.click("#entry")
        expect(area("status")).to_have_attribute("data-ready", "yes")
        expect(area("view").locator("canvas")).to_be_visible()
        assert "Realistic_Vision" in field("checkpoint").input_value()
        assert field("quality").input_value() == "lcm"
        assert field("lora").input_value() == "FrameCue-LCM15.safetensors"
        assert field("vae").input_value() == "FrameCue-VAE.safetensors"
        assert field("sampler").input_value() == "lcm"
        assert field("cfg").input_value() == "1.5"
        assert field("steps").input_value() == "6"
        assert field("width").input_value() == "480"
        assert field("height").input_value() == "640"
        # Matching the current composition is explicit and never starts a job.
        action("follow").click()
        expect(action("image")).to_have_attribute("aria-pressed","true")
        assert field("denoise").input_value()=="0.72"
        action("keep-shape").click()
        assert field("denoise").input_value()=="0.56"
        expect(action("keep-shape")).to_have_attribute("aria-pressed","true")
        action("more-change").click()
        assert field("denoise").input_value()=="0.72"
        assert field("control").input_value()=="FrameCue-OpenPose.safetensors"
        assert field("guide").input_value()=="pose"
        assert not graphs()
        action("clear-source").click()
        action("text").click()
        field("checkpoint").select_option("sdxl_mock.safetensors")
        assert not field("control").input_value()
        assert field("quality").input_value() == "normal"
        assert not field("lora").input_value()
        assert not field("vae").input_value()
        assert not graphs()
        field("quality").select_option("draft")
        field("positive").fill("a photograph of the ocean at sunrise")
        action("pro").click()
        field("seed").fill("0")
        with page.expect_download() as dl:
            action("export").click()
        first = dl.value.path()
        graph = loads(first.read_text())
        assert graph["4"]["inputs"]["text"].endswith("sunrise")
        assert graph["9"]["inputs"] == {"width": 576, "height": 768, "batch_size": 1}
        assert graph["13"]["inputs"]["seed"] == 0
        assert not graphs()

        # A draft is local to this open page and this exact input.
        action("close").click()
        expect(page.locator("dialog.fcg")).to_have_count(0)
        page.click("#entry")
        expect(area("status")).to_have_attribute("data-ready", "yes")
        assert field("positive").input_value().endswith("sunrise")
        assert field("seed").input_value() == "0"
        assert field("quality").input_value() == "draft"
        field("count").select_option("2")
        action("generate").click()
        action("pause").click()
        expect(action("download")).to_be_visible()
        assert len(graphs()) == 1
        expect(action("pause")).to_have_text("继续队列")
        action("pause").click()
        expect(area("jobs").locator("img")).to_have_count(2)
        assert [g["13"]["inputs"]["seed"] for g in graphs()] == [0, 1]
        assert all(g["9"]["inputs"]["batch_size"] == 1 for g in graphs())
        with page.expect_download() as dl:
            action("download").click()
        result = dl.value.path().read_bytes()
        assert result.startswith(b"\x89PNG") and b"metadata" not in result

        # IndexedDB retention, restore, composited mask, pose guidance and full package.
        page.reload()
        page.click("#entry")
        expect(area("jobs").locator("img")).to_have_count(2)
        action("job-0").click()
        action("retouch").click()
        expect(page.locator("canvas.fcg-brush")).to_be_visible()
        action("generate").click()
        expect(area("message")).to_contain_text("涂抹")
        assert len(graphs()) == 2
        box = page.locator("canvas.fcg-brush").bounding_box()
        x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x + 20, y + 20, steps=8)
        page.mouse.up()
        expect(action("undo-brush")).to_be_enabled()
        area("control-box").locator("summary").click()
        field("control").select_option("pose.safetensors")
        expect(area("view").locator("canvas")).to_be_visible()
        field("lora").select_option(index=1)
        field("upscale").select_option(index=1)
        action("generate").click()
        expect(action("download")).to_be_visible()
        expect(area("jobs").locator("img")).to_have_count(3)
        g = graphs()[-1]
        assert g["2"]["class_type"] == "LoraLoader"
        assert g["8"]["class_type"] == "ControlNetApplyAdvanced"
        assert g["12"]["class_type"] == "VAEEncodeForInpaint"
        assert g["15"]["class_type"] == "ImageCompositeMasked"
        assert g["17"]["class_type"] == "ImageUpscaleWithModel"
        with page.expect_download() as dl:
            action("recipe").click()
        package = dl.value.path()
        with ZipFile(package) as f:
            assert not f.testzip()
            assert "input/framecue-guide.png" in f.namelist()
            assert "input/framecue-source.png" in f.namelist()
            manifest = loads(f.read("framecue.json"))
            assert manifest["shot"]["mode"] == "inpaint"

        action("text").click()
        field("workflow").set_input_files(
            {"name": "test.zip", "mimeType": "application/zip", "buffer": package.read_bytes()}
        )
        expect(area("message")).to_contain_text("配方已载入")
        expect(action("inpaint")).to_have_attribute("aria-pressed", "true")
        action("generate").click()
        expect(area("jobs").locator("img")).to_have_count(4)
        assert len(graphs()) == 4
        action("forget").click()
        expect(area("jobs").locator("img")).to_have_count(3)
        field("workflow").set_input_files(
            {"name": "restore.json", "mimeType": "application/json", "buffer": first.read_bytes()}
        )
        expect(area("message")).to_contain_text("已提取参数")
        expect(action("text")).to_have_attribute("aria-pressed", "true")
        assert not field("control").input_value()
        assert len(graphs()) == 4
        for width, height in [(1440, 900), (1280, 720), (840, 670), (390, 844), (340, 720)]:
            page.set_viewport_size({"width": width, "height": height})
            overflow = page.evaluate("""() => [...document.querySelectorAll(
             '.fcg, .fcg-pane, .fcg-main, .fcg-head, .fcg-foot, .fcg-viewport, .fcg-view-head'
            )].filter(el=>el.scrollWidth > el.clientWidth + 1).map(el=>el.className)""")
            assert not overflow, (width, height, overflow)
        action("close").click()
        expect(page.locator("dialog.fcg")).to_have_count(0)
        assert not errors, errors
        browser.close()
        print("Comfy transport fixture + desktop queue, inpainting, guide and archive roundtrip verified.")
finally:
    server.terminate()
    server.wait(timeout=5)
