"""Run from the project root with Python Playwright and a local Chromium.
Pass an optional destination to save a contact sheet of all illustration cards.
"""
import shutil
import subprocess
import sys
from playwright.sync_api import sync_playwright

source = subprocess.check_output(["node", "tests/places-browser.mjs"]).decode()
with sync_playwright() as runner:
    browser = runner.chromium.launch(
        executable_path=shutil.which("chromium"), args=["--disable-dev-shm-usage"]
    )
    page = browser.new_page(viewport={"width": 1100, "height": 1008})
    page.set_default_timeout(60000)
    page.context.set_offline(True)
    page.set_content('<meta charset="utf-8"><body></body>')
    page.add_script_tag(content=source)
    assert page.evaluate("decodePlates()") == 180
    assert page.locator("canvas").count() == 180
    if len(sys.argv) > 1:
        page.screenshot(path=sys.argv[1], full_page=True)
    print("Rendered all 180 original scenes offline through sceneCard and canvas PNG export.")
    browser.close()
