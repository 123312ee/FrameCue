"""Exercise both layouts on a local public build, with no models or saved material."""
import argparse
from urllib.parse import urlsplit, urlunsplit
from playwright.sync_api import expect, sync_playwright


def check(browser, base):
    page = browser.new_page(viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda ex: errors.append(str(ex)))
    page.set_default_timeout(6000)
    page.add_init_script("""Object.defineProperty(navigator,'clipboard',
      {configurable:true, value:{writeText:async v=>{window.output=v}}})""")

    def button(cmd):
        return page.locator(f'[data-do="{cmd}"]:visible').first

    def do(cmd):
        button(cmd).click()

    def switch():
        page.locator('[data-surface-toggle]').click()

    def box():
        return page.locator('.view-mat > .plate').bounding_box()

    def find(q):
        page.keyboard.press("Control+k")
        expect(search).to_be_focused()
        search.fill(q)

    def expect_surface(name):
        expect(page.locator('html')).to_have_attribute('data-surface', name)

    def setting(key):
        page.locator(f'.fc-settings [data-fc="{key}"]').click()

    search = page.get_by_role("combobox", name="查找工具")
    strip = page.locator("[data-strip-toggle]")
    paragraph = page.locator("#fc-copy-0")
    fold = page.locator('.inspector [data-fold="0"]')
    page.goto(base, wait_until="networkidle")
    expect_surface("classic")
    expect(page.locator('.surface-toggle')).to_be_hidden()
    original = box()
    do("preferences")
    setting("glass")
    setting("done")
    expect_surface("glass")
    expect(page.locator('.surface-toggle')).to_be_visible()
    glass = box()
    assert glass["height"] > original["height"] + 25, (original, glass)
    strip.click()
    expect(page.locator("#fc-samples")).to_be_hidden()
    assert box()["height"] > glass["height"] + 30
    print("Preview areas at 1440 × 900", [(round(x["width"]), round(x["height"]))
                                         for x in (original, glass, box())])
    do("copy")
    full = page.evaluate('window.output')
    assert full and paragraph.text_content()[:10] in full
    fold.press("Enter")
    expect(paragraph).to_be_hidden()
    expect(fold).to_have_attribute("aria-expanded", "false")
    do("copy")
    assert page.evaluate('window.output') == full
    do("lock/face")
    do("set/hair/1")
    expect(paragraph).to_be_hidden()
    expect(button("lock/face")).to_have_class("icon lock locked")
    note = "还未试搭的想法"
    page.locator("#fc-idea").fill(note)
    switch()
    expect_surface("classic")
    expect(paragraph).to_be_visible()
    expect(page.locator("#fc-samples")).to_be_visible()
    expect(fold).to_be_hidden()
    expect(page.locator("#fc-idea")).to_have_value(note)
    expect(button("set/hair/1")).to_have_attribute("aria-pressed", "true")
    do("undo")
    expect(button("set/hair/0")).to_have_attribute("aria-pressed", "true")
    switch()
    expect_surface("glass")
    do("redo")
    expect(button("set/hair/1")).to_have_attribute("aria-pressed", "true")
    expect(button("lock/face")).to_have_class("icon lock locked")
    expect(paragraph).to_be_hidden()
    expect(page.locator("#fc-idea")).to_have_value(note)
    fold.press("Space")
    expect(paragraph).to_be_visible()
    do("section/3")
    current = page.locator('.passage.is-current')
    expect(current).to_contain_text("环境")
    region = page.locator(".inspector .text-body").bounding_box()
    assert region["y"] - 1 <= current.bounding_box()["y"] < region["y"] + region["height"]
    do('preferences')
    setting('dark')
    setting('done')
    switch()
    expect(page.locator('html')).to_have_attribute("data-theme", "light")
    switch()
    page.reload(wait_until="networkidle")
    expect_surface("glass")
    expect(page.locator('html')).to_have_attribute("data-theme", "dark")
    expect(page.locator("#fc-samples")).to_be_hidden()
    strip.click()
    expect(page.locator("#fc-samples")).to_be_visible()
    print("Switch, copy parity, unsent idea, locks, undo/redo, linked sections and saved preferences passed")

    # Ctrl+K leaves typing shortcuts alone. IME composition cannot activate a tool.
    page.locator("#fc-idea").focus()
    page.keyboard.press("Control+k")
    expect(search).to_have_count(0)
    do('find-tool')
    expect(search).to_be_focused()
    search.press("ArrowUp")
    expect(search).to_have_attribute("aria-activedescendant", "tool-choice-20")
    search.press("ArrowDown")
    expect(search).to_have_attribute("aria-activedescendant", "tool-choice-0")
    search.fill("找不到的工具<script>")
    search.press("Enter")
    expect(search).to_be_visible()
    expect(page.get_by_text("没有匹配的工具")).to_be_visible()
    search.fill("换鞋")
    search.evaluate("""el=>el.dispatchEvent(new KeyboardEvent('keydown',
        {key:'Enter', isComposing:true, bubbles:true, cancelable:true}))""")
    expect(search).to_be_visible()
    expect(page.locator("dialog.cc20")).to_have_count(0)
    search.press("Enter")
    expect(page.locator('[data-cc="tab/shoes"]')).to_have_attribute("aria-pressed", "true")
    page.keyboard.press("Escape")
    find("调手势")
    page.get_by_role("option", name="调整关节 动作").click()
    expect(page.locator('.pose-panel [data-rig="edit"]')).to_have_attribute("aria-pressed", "true")
    page.keyboard.press("Escape")
    find("反推")
    search.press("Enter")
    expect(page.locator('[data-w="mode/caption"]')).to_have_attribute("aria-pressed", "true")
    page.keyboard.press("Escape")
    print("Keyboard palette, pointer navigation, IME composition guard and deep links passed")

    page.goto(base + "?t=kept&ui=classic#test", wait_until="networkidle")
    expect_surface("classic")
    switch()
    assert page.url.endswith("?t=kept&ui=glass#test")
    page.reload(wait_until="networkidle")
    expect_surface("glass")
    for w, h in [(320, 640),(390, 844),(768, 1024),(1024,768),(1151,720),(1280,720),
                 (1366,768),(1440,900),(1920,1080),(2560,1440)]:
        page.set_viewport_size({"width":w,"height":h})
        assert page.evaluate("""()=>[document.documentElement,...document.querySelectorAll(
            '.desk,.stage,.stage-ops,.stage-top,.inspector,.parts-nav,.fc-presets,.copy-area,.topline,.tools'
        )].every(el=> !el.clientWidth||el.scrollWidth<=el.clientWidth+2)"""), (w,h)
        assert page.locator('.tool-finder').is_visible() == (w > 1150)
    page.set_viewport_size({"width":375,"height":812})
    normal_height = box()["height"]
    strip.click()
    assert box()["height"] > normal_height + 30
    do("open-prompt")
    mobile = page.locator("#mobile-ins")
    toggle = mobile.locator('[data-fold="0"]')
    expect(toggle).to_have_attribute("aria-controls","fc-mobile-copy-0")
    toggle.click()
    expect(mobile.locator("#fc-mobile-copy-0")).to_be_hidden()
    page.keyboard.press("Escape")
    page.set_viewport_size({"width":1440,"height":900})
    expect(fold).to_have_attribute("aria-expanded", "false")
    expect(paragraph).to_be_hidden()
    fold.click()
    expect(paragraph).to_be_visible()
    page.set_viewport_size({"width":375,"height":812})
    do("preferences")
    setting("classic")
    setting("done")
    expect_surface("classic")
    assert not errors, errors
    print("Trial URL, reload, layout extremes and compact switch passed")
    page.close()


if __name__ == "__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url",default="http://127.0.0.1:3000/")
    parser.add_argument("--chromium")
    args=parser.parse_args()
    p=urlsplit(args.url)
    if p.scheme!="http" or p.hostname not in ("127.0.0.1","localhost","::1"):
        parser.error("Use a public edition served on loopback.")
    with sync_playwright() as api:
        b=api.chromium.launch(executable_path=args.chromium)
        try:
            check(b,urlunsplit((p.scheme,p.netloc,p.path,"","")))
        finally:
            b.close()
