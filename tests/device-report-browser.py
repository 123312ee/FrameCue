"""Smoke test the offline reporter with a real local reference and synthetic GPU reports."""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--chromium")
parser.add_argument("--output", type=Path, help="Optional screenshot folder")
parser.add_argument("--report", type=Path, help="Optional real FrameCue device report")
options = parser.parse_args()
page_file = Path(__file__).resolve().parents[1] / "docs/device-check.html"

with sync_playwright() as p:
    browser = p.chromium.launch(
        executable_path=options.chromium,
        args=["--disable-dev-shm-usage"],
    )
    tab = browser.new_page(viewport={"width": 1440, "height": 900})
    tab.set_default_timeout(5000)
    errors = []
    requests = []
    tab.on("pageerror", lambda error: errors.append(str(error)))
    tab.on("request", lambda req: requests.append(req.url))
    tab.set_content(page_file.read_text(encoding="utf-8"), wait_until="load")

    def capture(name):
        if options.output:
            options.output.mkdir(exist_ok=True, parents=True)
            tab.screenshot(path=options.output / (name + ".png"), full_page=True)

    def responsive(key):
        for width in [1440, 1030, 850, 841, 840, 748, 640, 414, 390, 360, 320]:
            tab.set_viewport_size({"width": width, "height": 900})
            if width in (1440, 390):
                capture(key + "-" + str(width))
            assert tab.evaluate("document.documentElement.scrollWidth") == width, (key, width)
        tab.set_viewport_size({"width": 1440, "height": 900})

    def report(obj, name="Test-GPU-result.json"):
        content = obj if isinstance(obj, bytes) else json.dumps(obj).encode("utf-8")
        tab.locator("#file").set_input_files({"name": name, "mimeType": "application/json", "buffer": content})
        tab.locator('#detail:not([hidden]), #error:not([hidden])').first.wait_for(state='visible')

    def close():
        tab.locator("#back").click()
        assert tab.locator("#start").is_visible()
        assert tab.locator("#rows tr").count() == 0

    responsive("welcome")
    tab.locator("#sample").click()
    assert tab.locator("#columns button").count() == 20
    assert "108.61" in tab.locator("#metrics").inner_text()
    assert tab.locator("#tabs").is_hidden()
    assert "CPU" in tab.locator("#state").inner_text()
    responsive("reference")
    close()

    for item in [b'not a report', {}, {"format": "framecue-device-check/1", "runs": []},
                 {"format": "framecue-device-check/1", "requested": 1, "runs": [], "ok": True}]:
        report(item)
        assert tab.locator("#error").is_visible()
        assert not tab.locator("#detail").is_visible()
    invalid = {"format": "framecue-device-check/1", "requested": 1, "ok": False, "runs": [],
               "error": "CUDA out of memory <img src=x onerror=alert(1)>"}
    report(invalid)
    tab.wait_for_selector("#detail")
    assert tab.locator("#fault img").count() == 0
    assert "Low-VRAM.cmd" in tab.locator("#advice").inner_text()
    assert not tab.locator("#timeline").is_visible()
    close()
    success = {
        "format": "framecue-device-check/1", "requested": 20, "ok": True,
        "engine": {"device": "Synthetic <img src=x>", "deviceType": "cuda", "gpuMiB": 8192,
                   "ramMiB": 32768, "comfy": "0.50.0"},
        "preset": {"width": 480, "height": 640, "steps": 6},
        "runs": [{"index": i + 1, "durationMs": 60000 if i == 0 else (i + 4) * 1000,
                  "minSampledGpuFreeMiB": 1500 - 70 * i, "gpuFreeMiB": 3350, "bytes": 450000,
                  "seed": 111 + i} for i in range(20)],
    }
    report(success)
    assert tab.locator("#device img").count() == 0
    assert "14.00" in tab.locator("#metrics").inner_text()
    assert "170 MiB" in tab.locator("#metrics").inner_text()
    tab.locator("#memory").click()
    tab.locator("#columns button").last.click()
    tab.locator("#columns button").last.press("ArrowLeft")
    assert "第 19 张" in tab.locator("#row").inner_text()
    tab.locator("#time").click()
    assert tab.locator("#columns [aria-pressed=true]").get_attribute("aria-label").startswith("第 19")
    tab.locator("#numbers summary").click()
    assert tab.locator("#rows tr").count() == 20
    responsive("synthetic")
    close()
    success["runs"] = success["runs"][:1]
    success["requested"] = 1
    report(success)
    assert "Test-GPU-20.cmd" in tab.locator("#advice").inner_text()
    close()
    success["runs"][0]["minSampledGpuFreeMiB"] = 0
    success["ok"] = False
    success["requested"] = 20
    report(success)
    assert "1 / 20" in tab.locator("#metrics").inner_text()
    assert "0 MiB" in tab.locator("#metrics").inner_text()
    close()
    if options.report:
        report(options.report.read_bytes())
        assert tab.locator("#detail").is_visible()
        responsive("actual")
    assert not requests, requests
    assert not errors, errors
    print("Offline CPU example, GPU timing and memory, partial and invalid reports, keyboard and 11 widths passed")
    browser.close()
