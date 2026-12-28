"""End-to-end catalog, fitting, variation and editing tests for an isolated local build."""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
from standalone import single_file

parser = argparse.ArgumentParser()
parser.add_argument('--url', default='http://127.0.0.1:3000/')
parser.add_argument('--offline', type=Path)
browser_type = parser.add_mutually_exclusive_group()
browser_type.add_argument('--chromium')
browser_type.add_argument('--firefox', action='store_true')
browser_type.add_argument('--webkit', nargs='?', const='', help='WebKit, optionally with a MiniBrowser path')
parser.add_argument('--screenshots', type=Path)
args = parser.parse_args()
if args.screenshots:
    args.screenshots.mkdir(parents=True, exist_ok=True)


def run(browser):
    page = browser.new_page(viewport={'width': 1440, 'height': 940}, locale='zh-CN', accept_downloads=True)
    page.set_default_timeout(12000)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('response', lambda resp: errors.append([resp.status, resp.url]) if resp.status >= 400 else None)
    requests = []
    page.on('request', lambda req: requests.append(req.url) if req.url.startswith('http') else None)
    if args.offline:
        with single_file(args.offline) as url:
            page.goto(url, wait_until='networkidle', timeout=90000)
    else:
        page.goto(args.url, wait_until='networkidle')

    def target(action):
        return page.locator(f'button[data-do="{action}"]:visible').last

    def click(action):
        target(action).click()

    def capture(name):
        if args.screenshots:
            page.mouse.move(1, 1)
            page.wait_for_timeout(350)
            page.screenshot(path=args.screenshots/(name+'.png'))

    def resize(w, h):
        page.set_viewport_size({'width': w, 'height': h})

    def output(action, as_json=True):
        with page.expect_download() as download:
            click(action)
        raw = Path(download.value.path()).read_text()
        return json.loads(raw) if as_json else raw

    def check_layout():
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        bad = page.evaluate("""() => Array.from(document.querySelectorAll(
            'nav, .stage-top,.stage-ops,dialog[open] .dialog-foot,dialog[open] .gallery-kinds,dialog[open] .fit-main,dialog[open] .pop-text'
            )).filter(x=>x.clientWidth>0 && x.scrollWidth>x.clientWidth+2)
             .map(x=>[x.className,x.clientWidth,x.scrollWidth])""")
        assert not bad, (page.viewport_size, bad)

    def gallery(query, kind):
        click('extras/all')
        click('extras-tab/'+kind)
        page.locator('#search-pack').fill(query)
        assert page.locator('#search-pack').evaluate('el => document.activeElement === el')
        return page.locator('.gallery-box .pack-choice')

    def select(code, kind, group=False):
        choices = gallery(code, kind)
        assert choices.count() == 1, (code, choices.all_text_contents())
        choices.first.click()
        page.locator('[data-do^="apply-'+('look' if group else 'entry')+'/"]').first.click()

    click('library')
    click('book')
    assert '460 / 460' in page.locator('.book-head small').inner_text()
    assert len(output('book-export')['items']) == 460
    click('book-page/1')
    click('book-view/6')
    click('book-back')
    assert '2 / 77' in page.locator('.book-dialog .pagers').inner_text()
    page.locator('#search-book').fill('V12 I01')
    assert page.locator('.mix-item').count() == 1
    assert '浅藤黄' in page.locator('.mix-item strong').inner_text()
    page.locator('#search-book').fill('蕾丝')
    page.locator('#search-book').blur()
    capture('lookbook')
    click('close')
    print('lookbook, title and full-text search, export and return to page OK')

    # Search should combine terms, not include an entire group on a single word.
    cards = gallery('吊带 短裙', 'outfit')
    assert cards.count() >= 3
    assert 'V22' not in page.locator('.gallery-grid').inner_text()
    page.locator('#search-pack').fill('深 V')
    assert cards.count() >= 6
    for code in ['V06', 'W06', 'W13', 'W31']:
        assert code not in page.locator('.gallery-grid').inner_text()
    page.locator('#search-pack').fill('')
    page.locator('#search-pack').blur()
    capture('gallery')
    check_layout()
    for group in range(1, 8):
        click('gallery-page/'+str(group))
        assert str(group+1)+' / 8' in page.locator('.results-bar').inner_text()
        assert cards.count() == (16 if group == 7 else 60)
    page.locator('#search-pack').fill('V12')
    page.locator('.heart-btn').first.click()
    click('shelf/favorite')
    assert cards.count() == 1
    click('close')
    if not args.offline:
        page.reload(wait_until='networkidle')
        click('extras/all')
        click('shelf/favorite')
        assert 'V12' in page.locator('.gallery-grid').inner_text()
        click('close')

    select('V12', 'outfit', True)
    click('section/1')
    base = page.locator('.desk .paragraphs').inner_text()
    click('style-panel/fabric')
    click('finish/cover/3')
    click('finish/fabric/5')
    preview = page.locator('.fit-wording').inner_text()
    assert '网纱' in preview and '裆部' in preview and '完整不透色内衬' not in preview
    click('close')
    assert base == page.locator('.desk .paragraphs').inner_text()
    click('style-panel/fabric')
    click('finish/cover/2')
    click('finish/fabric/3')
    click('finish/panel/2')
    capture('material')
    click('fit-lock/fabric')
    click('fit-tab/shoes')
    click('finish/hosiery/5')
    click('finish/shoes/2')
    capture('shoes')
    click('apply-style')
    edited = page.locator('.desk .paragraphs').inner_text()
    assert all(x in edited for x in ['蕾丝', '侧腰', '细小织点', '玛丽珍', '从头到脚'])
    click('undo')
    assert base == page.locator('.desk .paragraphs').inner_text()
    click('redo')
    assert edited == page.locator('.desk .paragraphs').inner_text()
    click('clearlocks')
    click('mode/board')
    assert page.locator('.desk .board-piece').count() == 4
    assert page.locator('.desk .trim').count() >= 3
    page.wait_for_function('document.getElementById("snack").hidden')
    page.locator('.controls').evaluate('el => el.scrollTop=0')
    capture('board')
    click('full')
    assert page.locator('dialog .board-piece').count() == 4
    click('close')
    click('mode/diagram')
    page.locator('.controls').evaluate('el=>el.scrollTop=el.scrollHeight')
    capture('props')
    print('search, favorites, translucent fabrics, shoes, board and undo OK')


    select('I21', 'pose', True)
    click('mix')
    capture('ideas')
    click('mix-mode/scene')
    page.locator('#seed').fill('173821')
    page.locator('#seed').press('Enter')
    data = output('mix-json')
    assert len(data['items']) == 5
    assert {item['recipe']['custom']['scene']['code'] for item in data['items']} == {
        'R10', 'SE001', 'SE002', 'SE003', 'SE025',
    }
    click('mix-mode/pose')
    assert len({x['title'] for x in output('mix-json')['items']}) == 6
    before = output('mix-txt', False)
    click('mix-page/1')
    assert before != output('mix-txt', False)
    click('mix-page/0')
    assert before == output('mix-txt', False)
    click('mix-view/0')
    click('mix-back')
    click('mix-use/0')
    click('lang/sd')
    click('expand-prompt')
    field = page.locator('#edited-prompt')
    field.fill(r'linen, (satin, lace:1.2), blue\, sky, linen')
    click('read-tags')
    assert page.locator('.token-row').count() == 4
    click('tag-dedupe')
    click('tag-inc/0')
    assert field.input_value() == r'(linen:1.1), (satin, lace:1.2), blue\, sky'
    page.locator('#edited-name').fill('手改版 <a>1</a>')
    page.locator('#edited-negative').fill('missing sleeve')
    capture('editor')
    click('save-edit')
    assert 'missing sleeve' in output('download', False)
    page.locator('[data-ratio]').select_option('1')
    assert 'missing sleeve' not in output('download', False)
    click('library')
    assert page.locator('.saved-title a').count() == 0
    click('load/0')
    assert 'missing sleeve' in output('download', False)
    click('revert-edits')
    click('lang/zh')
    click('preset/0')
    page.locator('#note').fill('必须出现全身和两只鞋')
    assert '脚部' in page.locator('.desk .checks').text_content()
    page.locator('#note').fill('')
    assert '脚部' not in page.locator('.desk .checks').text_content()
    print('seed, scene requirements, export, SD tags and edited versions OK')
    for i, seed in enumerate([271814, 28471, 18527]):
        click('example/'+str(i))
        assert str(seed) in page.locator('.desk .photo-caption').inner_text()
        assert page.locator('.desk .shots .trial-mark').count() == 3
        assert page.locator('.desk .stage-main .plate.photo').count()==1
        click('mode/diagram')
        assert page.locator('.desk .stage-main .plate.sketch').count()==1
    click('preset/0')
    print('built-in trial samples and paired compositions OK')

    for width, height in [(1280, 740), (1024, 768), (768, 960), (390, 844), (320, 640), (844, 390)]:
        resize(width, height)
        click('library')
        click('book')
        check_layout()
        if width == 390:
            capture('mobile-book')
        click('close')
        click('section/1')
        check_layout()
        nav = page.locator('nav [data-do="page/scan"]')
        assert nav.evaluate('e=>e.scrollHeight<=e.clientHeight+5')
        click('style-panel/fabric')
        click('finish/fabric/1')
        click('finish/cover/3')
        check_layout()
        if width == 390:
            capture('mobile-fabric')
        click('fit-tab/shoes')
        check_layout()
        click('close')
        click('mix')
        click('mix-mode/scene')
        rect = target('mix-mode/scene').bounding_box()
        assert rect['x'] + rect['width'] <= width+1
        check_layout()
        click('close')
        gallery('私房', 'outfit')
        check_layout()
        if width == 390:
            capture('mobile-gallery')
        click('close')
        page.evaluate('window.scrollTo(0,0)')
        if width <= 390:
            click('mode/board')
            capture('board-'+str(width))
            click('mode/diagram')
        print('layout', width, height, 'OK')
    if args.offline:
        assert requests == [url], requests[:8]
    else:
        assert all(u.startswith(args.url) for u in requests), requests[:8]
    assert not errors, errors[:8]
    page.close()


with sync_playwright() as pw:
    if args.webkit is not None:
        browser = pw.webkit.launch(executable_path=args.webkit or None)
    elif args.firefox:
        browser = pw.firefox.launch()
    else:
        browser = pw.chromium.launch(executable_path=args.chromium,
                                     args=['--disable-dev-shm-usage', '--enable-unsafe-swiftshader'])
    run(browser)
    browser.close()
