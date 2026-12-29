"""Run against a clean public build. Tests use only the UI, no inference service required."""
import argparse
import json
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import expect, sync_playwright

def exercise(p, url, folder=None):
    failures=[]
    p.on("pageerror", lambda e:failures.append(str(e)))
    def network(req):
        if req.url.startswith(("http://","https://")):
            local_check=(req.method=="POST" and urlsplit(req.url).path=="/api/comfy/config" and json.loads(req.post_data or "{}")=={})
            if urlsplit(req.url).netloc!=urlsplit(url).netloc or not (req.method=="GET" or local_check):
                failures.append(req.method+" "+req.url)
    p.on("request",network)
    p.set_default_timeout(15000)
    def action(k,attr="do"):
        return p.locator(f'[data-{attr}="{k}"]:visible').last
    def fc(k):return action(k,"fc").click()
    def style(k):return action(k,"style").click()
    def w(k):return action(k,"w").click()
    def page_text():return p.locator(".desk .paragraphs").inner_text()
    def steps(key):return action(key).click()
    def screenshot(name):
        if folder:
            p.wait_for_timeout(500)
            p.screenshot(path=folder/(name+".png"))
    def measure():
        p.wait_for_timeout(85)
        bad=p.evaluate("""()=>[document.documentElement,...document.querySelectorAll(
              'dialog[open],.fc-cap,.fsa-browse,.fc-presets,.fw-grid,.fw-editor,.fw-bottom,.fc-form,.fc-actions,.fc-output-row,.fc-writer-open'
             )].filter(e=>e.clientWidth && e.scrollWidth>e.clientWidth+2).map(e=>[e.className,e.scrollWidth,e.clientWidth])""")
        assert not bad,(p.viewport_size,bad)
    def screens(tag):
        for width,height in [(1440,900),(1920,1080),(1280,720),(1366,768),(1024,840),(390,844),(320,648)]:
            p.set_viewport_size(dict(width=width,height=height))
            measure()
            if width in (1440,1280,390):screenshot(tag+"-"+str(width))
        p.set_viewport_size(dict(width=1440,height=900))
    p.goto(url,wait_until="networkidle")
    first=page_text()
    screens("desk")
    steps("style-gallery/makeup")
    expect(p.locator(".fsa-count")).to_contain_text("80 / 80")
    style("pick/MU001")
    style("star/MU001")
    style("fav")
    expect(p.locator(".fsa-count")).to_contain_text("1 / 80")
    style("fav")
    style("tab/mood")
    style("pick/FCM002")
    style("tab/build")
    style("pick/FCB003")
    style("tab/light")
    style("pick/LT001")
    expect(p.locator(".fsa-info")).to_contain_text("户外")
    style("tab/camera")
    style("pick/CA002")
    style("tab/style")
    style("pick/ST001")
    expect(p.locator(".fsa-tags button")).to_have_count(6)
    screens("gallery")
    style("undo")
    expect(p.locator(".fsa-tags button")).to_have_count(5)
    style("apply")
    assert "小雀斑" in page_text() and "北窗" in page_text()
    steps("undo")
    assert first==page_text()
    steps("redo")
    previous=page_text()
    p.reload(wait_until="networkidle")
    assert previous==page_text(),(previous,page_text())
    steps("portrait")
    p.locator("select[data-age]").select_option("23")
    p.locator('[data-opt="eye"]').select_option("2")
    fc("save")
    fc("tab/3")
    screenshot("character")
    fc("apply")
    assert "23 岁" in page_text()
    p.locator("#fc-idea").fill("海边散步，白色针织衫、浅蓝牛仔裤，白鞋，手机全身照")
    p.locator("#fc-idea").press("Enter")
    expect(p.locator(".fc-match")).to_contain_text("迈步")
    expect(p.locator(".fc-match")).to_contain_text("牛仔")
    fc("vary/wear")
    expect(p.locator('[data-fc^="apply/"]')).to_have_count(5)  # starting point plus four variations
    screenshot("variants")
    fc("match")
    fc("apply/0")
    assert "牛仔" in page_text() and "23 岁" in page_text()
    p.keyboard.press("Control+Enter")
    expect(p.locator(".fw-output")).to_be_visible()
    expect(p.locator(".fw-status")).to_contain_text("未连接")
    screens("workshop")
    w("mode/modify")
    p.locator(".fw-idea").fill("将鞋子换成黑色高跟鞋")
    w("run")
    expect(p.locator(".fw-result")).to_contain_text("素材生成")
    w("discard/wardrobe")
    editor=p.locator('[data-text="wardrobe"]')
    manual="白色棉衬衫，袖口有两颗蓝色纽扣，高腰直筒牛仔裤。"
    editor.fill(manual)
    expect(p.locator(".fw-output")).to_contain_text("两颗蓝色纽扣")
    selector=p.locator(".fw-model select")
    assert selector.locator("option").count()==12
    selector.select_option("qwen")
    assert editor.input_value()==manual
    selector.select_option("sd15")
    expect(p.locator(".fw-output")).to_contain_text("woman")
    selector.select_option("natural")
    assert editor.input_value()==manual
    p.keyboard.press("Escape")
    expect(p.locator(".fc-writer")).to_have_count(0)
    p.reload(wait_until="networkidle")
    steps("writer")
    expect(p.locator(".fw-resume")).to_contain_text("未应用")
    assert "两颗蓝色纽扣" not in p.locator(".fw-output").inner_text()
    w("recover")
    assert editor.input_value()==manual
    assert "base64" not in json.dumps(p.evaluate("({...sessionStorage})"))
    w("apply")
    assert "两颗蓝色纽扣" in page_text()
    p.reload(wait_until="networkidle")
    assert "两颗蓝色纽扣" in page_text()
    steps("preferences")
    fc("dark")
    p.locator('[data-size="left"]').press('End')
    fc("done")
    assert p.locator("html").get_attribute("data-theme")=="dark"
    steps("writer")
    expect(p.locator(".fw-resume")).not_to_be_visible()
    screenshot("workshop-dark")
    w("exit")
    p.reload(wait_until="networkidle")
    measure()
    assert p.locator("html").get_attribute("data-theme")=="dark"
    assert not failures,failures
    assert "base64" not in json.dumps(p.evaluate("({...localStorage})"))
    print("Desk, presets, variants, per-section edit restoration, layout, autosave and local-only network OK")

if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url",default="http://127.0.0.1:3000/")
    parser.add_argument("--chromium",default=None)
    parser.add_argument("--screenshots",type=Path)
    args=parser.parse_args()
    if args.screenshots:args.screenshots.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as api:
        browser=api.chromium.launch(executable_path=args.chromium)
        try:
            page=browser.new_page(viewport=dict(width=1440,height=900))
            exercise(page,args.url,args.screenshots)
        finally:browser.close()
