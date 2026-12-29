"""Optional Chromium test. An output prefix saves three contact sheets."""
import shutil
import subprocess
import sys
from playwright.sync_api import sync_playwright

source = subprocess.check_output(["node", "tests/photo-browser.mjs"]).decode()
with sync_playwright() as runner:
    browser = runner.chromium.launch(
        executable_path=shutil.which("chromium"), args=["--disable-dev-shm-usage"]
    )
    page = browser.new_page(viewport={"width": 1220, "height": 1100})
    page.context.set_offline(True)
    page.set_default_timeout(60000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda msg: errors.append(msg.text[:180]) if msg.type == "error" else None)
    page.set_content('<meta charset="utf-8"><body></body>')
    page.add_script_tag(content=source)
    assert page.evaluate("checkAlbum()") == 300
    assert page.locator("canvas").count() == 300
    assert not errors, errors[:5]
    if len(sys.argv) > 1:
        for i, category in enumerate(["light", "camera", "style"]):
            page.screenshot(
                path=sys.argv[1] + "-" + category + ".png",
                full_page=True,
                clip={"x": 0, "y": i * 1100, "width": 1220, "height": 1100},
            )
    print("Rendered 300 unique offline thumbnails through XML, Blob and canvas PNG export.")
    browser.close()
