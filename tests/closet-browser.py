"""Run after npm run build, e.g. python tests/closet-browser.py --executable /usr/bin/chromium."""
import argparse
import json
import subprocess
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def verify(page, url, output):
    issues = []
    page.on("pageerror", lambda exc: issues.append(str(exc)))
    page.set_default_timeout(10000)
    page.goto(url, wait_until="networkidle")

    def do(key):
        page.locator(f'[data-do="{key}"]:visible').last.click()

    def cm(key):
        return page.locator(f'dialog.cc20[open] [data-cc="{key}"]:visible').first

    def cc(key):
        cm(key).click()

    def set_attr(key, value):
        page.locator(f'dialog.cc20[open] [data-attr="{key}"]').select_option(value)

    def check_layout():
        assert page.evaluate("""()=>{
          return [...document.querySelectorAll('.cc-head,.cc-left,.cc-main,.cc-right,.cc-center,.cc-scroll,.cc-detail,.cc-foot')]
           .every(x=>x.scrollWidth<=x.clientWidth+1)
        }""")

    do("section/1")
    do("closet")
    check_layout()
    expect(cm("apply")).to_be_disabled()
    if output:
        page.screenshot(path=output / "mixer.png")
    cc("tab/top")
    cc("choose/t02")
    cc("tint/#782435")
    set_attr("fabric", "chiffon")
    set_attr("neck", "square")
    set_attr("fit", "relaxed")
    set_attr("pattern", "stars")
    page.locator('#cc-alpha').press("ArrowLeft")
    expect(page.locator("#cc-meter")).to_contain_text("95%")
    page.locator('[data-attr="note"]').fill("肩线留一圈明线")
    cc("lock/top")
    cc("random")
    expect(cm("choose/t02")).to_have_attribute("aria-pressed", "true")
    cc("undo")
    cc("tab/bottom")
    cc("choose/b21")
    cc("tab/shoes")
    cc("choose/f04")
    cc("tab/accessory")
    cc("choose/n01")
    cc("acc/bag")
    cc("choose/g02")
    cc("acc/earrings")
    cc("choose/e03")
    cc("acc/hat")
    cc("choose/h04")
    cc("acc/belt")
    cc("choose/l05")
    cc("inspect/stack")
    for key in ["bag", "earrings", "hat", "belt", "accessory"]:
        expect(page.locator('[data-stack="'+key+'"]')).to_be_visible()
    expect(page.locator('[data-stack="top"]')).to_be_visible()
    expect(cm("up/top")).to_be_disabled()
    cc("up/bottom")
    cc("undo")
    cc("redo")
    cc("inspect/text")
    text = page.locator("[data-clip]")
    for cue in ["酒红", "雪纺", "方领", "95%", "肩线留一圈明线"]:
        assert cue in text.input_value()
    cc("lang/en")
    for cue in ["wine red", "chiffon", "square neck"]:
        assert cue in text.input_value()
    cc("lang/zh")
    cc("save")
    page.locator('[data-prop="title"]').fill("浏览器验证")
    cc("ok")
    cc("tab/mine")
    expect(cm("choose/saved:0")).to_be_visible()
    cc("apply")
    expect(page.locator("dialog.cc20[open]")).to_have_count(0)
    do("closet/top")
    expect(cm("choose/t02")).to_have_attribute("aria-pressed", "true")
    expect(page.locator('[data-attr="note"]')).to_have_value("肩线留一圈明线")
    expect(cm("random-one")).to_be_disabled()
    cc("save-one")
    page.locator('[data-prop="title"]').fill("已锁定的上衣")
    cc("ok")
    cc("lock/top")
    cc("tint/#21232b")
    cc("tab/mine")
    cc("choose/saved:0")
    expect(page.locator('[data-tone]')).to_contain_text("酒红")
    cc("delete/0")
    cc("ok")
    cc("tab/outer")
    cc("custom")
    title = page.locator('[data-prop="title"]')
    title.fill("jiake")
    title.evaluate("""el=>el.dispatchEvent(new KeyboardEvent('keydown',
      {key:'Enter',bubbles:true,isComposing:true}))""")
    expect(title).to_be_visible()
    title.fill('我的夹克 <img onerror="unexpected()">')
    page.locator('[data-prop="en"]').fill("My jacket")
    cc("ok")
    expect(page.locator(".cc-selection h3")).to_contain_text("我的夹克")
    expect(page.locator("dialog.cc20 img")).to_have_count(0)
    cc("save-one")
    cc("ok")
    cc("tab/mine")
    expect(cm("choose/saved:0")).to_contain_text("我的夹克")
    cc("delete/0")
    cc("ok")
    expect(cm("choose/saved:0")).to_contain_text("浏览器验证")
    cc("tab/dress")
    cc("choose/d01")
    cc("tab/socks")
    cc("choose/s01")
    cc("tab/shoes")
    cm("choose/f05").drag_to(page.locator(".cc-preview"))
    expect(cm("choose/f05")).to_have_attribute("aria-pressed", "true")
    cc("tab/shoes")
    cc("star/f04")
    cc("tab/mine")
    expect(cm("choose/f04")).to_be_visible()
    cc("tab/set")
    page.locator('.cc-query input').fill("W02")
    cc("choose/look:W02")
    cc("tab/top")
    # Do not search intermediate pinyin while a Chinese IME is open.
    query = page.locator('.cc-query input')
    query.evaluate("""el=>{el.value='chenshan'
      el.dispatchEvent(new InputEvent('input',{bubbles:true,isComposing:true}))}""")
    expect(cm("choose/t01")).to_be_visible()
    query.evaluate("""el=>{el.value='衬衫'
      el.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true}))}""")
    expect(cm("choose/t01")).to_have_count(0)
    assert page.locator(".cc-card").count() > 0
    page.locator('.cc-query input').fill("")
    scroller = page.locator(".cc-scroll")
    scroller.evaluate("(el)=>{el.scrollTop=el.scrollHeight}")
    expect(page.locator(".cc-card").nth(59)).to_be_attached()
    cm("more").dispatch_event("click")
    assert page.locator(".cc-card").count() >= 90
    for w, h in [(1600, 950), (1280, 800), (1024, 700), (825, 700), (700, 730), (414, 896), (320, 610)]:
        page.set_viewport_size({"width": w, "height": h})
        check_layout()
    page.set_viewport_size({"width": 1366, "height": 800})
    cc("close")
    cc("ok")
    do("closet/top")
    expect(cm("choose/t02")).to_have_attribute("aria-pressed", "true")
    cc("close")
    assert not issues, issues


def verify_previews(page):
    """Geometry uses real browser SVG metrics, including user-edited shapes."""
    source = """
import {piecePreview} from './src/closet-art.ts'
import {closetPieces,pieceFor,pieceOptions} from './src/closet.ts'
const pick=(key,n,list=Object.keys(pieceOptions[key]))=>list[n%list.length]
const samples=closetPieces.flatMap((d,n)=>{
 const preview=(p,suffix='')=>({id:d.id+suffix,svg:piecePreview(p)})
 const result=[preview(pieceFor(d.id))]
 if(!['top','bottom','dress','outer'].includes(d.slot))return result
 for(const x of [n,n+7]){
   const p={...pieceFor(d.id),hem:pick('hem',x),fit:pick('fit',x),pattern:pick('pattern',x)}
   const lengths=Object.keys(pieceOptions.length)
   p.length=pick('length',x,d.slot==='top'?lengths.slice(0,3):d.slot==='outer'?lengths.slice(0,7):lengths.slice(2))
   if(d.slot!=='bottom'){p.neck=pick('neck',x);p.sleeve=pick('sleeve',x)}
   if(d.slot==='top'||d.slot==='outer')p.wear=pick('wear',x,d.slot==='outer'?['open','closed','drape']:['tucked','half','loose','side'])
   result.push(preview(p,'_'+p.length+'_'+p.hem))
 }
 return result
})
process.stdout.write(JSON.stringify(samples))
"""
    samples = json.loads(subprocess.check_output(
        ["node", "--experimental-strip-types", "--input-type=module", "-e", source],
        cwd=Path(__file__).resolve().parent.parent,
    ))
    issues = []
    page.on("console", lambda item: issues.append(item.text[:240]) if item.type == "error" else None)
    for start in range(0, len(samples), 50):
        batch = samples[start:start + 50]
        page.set_content("".join(f'<div data-id="{row["id"]}">{row["svg"]}</div>' for row in batch))
        assert page.locator("svg").count() == len(batch)
        clipped = page.evaluate("""()=>[...document.querySelectorAll('svg')].flatMap(s=>{
          const b=s.getBBox(),v=s.viewBox.baseVal
          const spill=Math.max(v.x-b.x,v.y-b.y,b.x+b.width-v.x-v.width,b.y+b.height-v.y-v.height)
          return spill>1||!b.width||!b.height?[s.parentElement.dataset.id]:[]
        })""")
        assert not clipped, clipped
    assert not issues, issues[:10]
    print(f"Browser checked {len(samples)} original and edited SVG previews.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", type=Path, default=Path("dist"))
    parser.add_argument("--executable")
    parser.add_argument("--screenshots", type=Path)
    parser.add_argument("--verify-svgs", action="store_true")
    args = parser.parse_args()
    if args.screenshots:
        args.screenshots.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=args.root))
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=args.executable, headless=True, args=["--disable-dev-shm-usage"])
            tab = browser.new_page(viewport={"width": 1366, "height": 800}, reduced_motion="reduce")
            verify(tab, f"http://127.0.0.1:{server.server_port}/", args.screenshots)
            if args.verify_svgs:
                tab.close()
                verify_previews(browser.new_page())
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
    print("Closet browser checks passed.")
