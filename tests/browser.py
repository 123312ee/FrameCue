"""Browser smoke tests. Run against a local server, never production or a user profile."""
import argparse
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright
from standalone import single_file

parser = argparse.ArgumentParser()
parser.add_argument('--url', default='http://127.0.0.1:3000/')
parser.add_argument('--offline', type=Path)
parser.add_argument('--chromium', help='Optional executable path, e.g. /usr/bin/chromium')
parser.add_argument('--screenshots', type=Path)
parser.add_argument('--skip-models', action='store_true')
args = parser.parse_args()


def run():
    errors, requests = [], []
    if args.screenshots:
        args.screenshots.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw, TemporaryDirectory() as tmp:
        browser = pw.chromium.launch(
            executable_path=args.chromium, args=['--disable-dev-shm-usage', '--enable-unsafe-swiftshader'])
        page = browser.new_page(viewport={'width': 1440, 'height': 940},
                                accept_downloads=True, locale='zh-CN')
        page.set_default_timeout(8000)
        page.on('pageerror', lambda exc: errors.append(str(exc)[:200]))
        page.on('request', lambda req: requests.append(req.url) if req.url.startswith('http') else None)
        page.on('response', lambda r: errors.append(str(r.status)+': '+r.url[:90]) if r.status >= 400 else None)

        def screen(name):
            if args.screenshots:
                page.wait_for_timeout(200)
                page.screenshot(path=args.screenshots/(name+'.png'))

        def button(name):
            return page.locator(f'button[data-do="{name}"]:visible').last

        def click(name):
            button(name).click()

        def has_text(text):
            return text in page.locator('.desk .paragraphs').inner_text()

        def fits():
            w = page.evaluate('document.documentElement.scrollWidth - innerWidth')
            assert w <= 1, (page.viewport_size, w)

        if args.offline:
            with single_file(args.offline) as url:
                page.goto(url, wait_until='networkidle', timeout=90000)
        else:
            page.goto(args.url, wait_until='networkidle')
        assert page.title().startswith('FrameCue')
        assert page.locator('.choice-grid .choice').count() == 6
        assert not page.locator('.desk .stage .fashion').count()
        assert has_text('浅蓝高腰')
        screen('studio')
        click('selection')
        assert page.locator('dialog .selection-item').count() == 4
        click('close')
        for width, height in [(320, 640), (390, 844), (720, 950), (768, 1024), (1001, 720), (1280, 768), (1440, 940)]:
            page.set_viewport_size({'width': width, 'height': height})
            fits()
            if width == 390:
                screen('mobile')
                click('open-prompt')
                click('lang/en')
                assert 'adult Asian woman' in page.locator('dialog').inner_text()
                click('lang/zh')
                click('close')
        print('responsive views OK')
        assert has_text('栗棕齐颌短发')
        click('set/hair/3')
        assert has_text('高马尾')
        click('extras/face')
        assert page.locator('dialog .default-card').count() == 6
        click('builtin/face/3')
        page.locator('.stage .sketch canvas.fc-surface').wait_for()
        click('projection/flat')
        assert page.locator('.stage .fashion').count() == 1
        assert has_text('高马尾')
        click('lock/face')
        click('random')
        assert has_text('颧骨略高')
        click('undo')
        assert has_text('高马尾')
        click('redo')
        click('clearlocks')
        click('preset/0')
        page.locator('[data-ratio]').select_option('0')
        click('compare')
        click('section/1')
        click('set/outfit/1')
        click('set/prop/1')
        click('section/2')
        click('filter/1')
        click('pose/1')
        assert has_text('托住杯底')
        assert has_text('白瓷杯')
        click('section/3')
        click('set/scene/4')
        click('section/2')
        page.locator('[data-field=legs]').select_option('2')
        assert '建议' in page.locator('.checks summary').inner_text()
        page.locator('.checks summary').click()
        click('fix/0')
        assert has_text('从头到脚')
        page.locator('[data-field=legs]').select_option('5')
        click('bones')
        with page.expect_download() as coords:
            click('bones-json')
        data = json.loads(Path(coords.value.path()).read_text())
        assert len(data['people'][0]['pose_keypoints_2d']) == 54
        with page.expect_download() as skeleton:
            click('bones-png')
        assert Path(skeleton.value.path()).read_bytes()[:4] == b'\x89PNG'
        click('close')
        if args.screenshots:
            page.wait_for_timeout(3100)
            page.locator('.checks summary').click()
            page.locator('.text-body').last.evaluate('el => el.scrollTop=0')
        screen('motion')
        click('compare')
        page.locator('dialog .duo .fc-lit canvas.fc-surface').nth(1).wait_for(timeout=20000)
        assert page.locator('dialog .duo .fashion').count() == 2
        screen('compare')
        click('close')
        click('section/4')
        click('ratio/1')
        click('set/style/5')
        click('grid')
        assert page.locator('.desk .thirds').count() == 1
        click('grid')
        click('lang/en')
        assert has_text('one white ceramic mug')
        click('lang/sd')
        assert has_text('aspect ratio')
        click('lang/zh')
        click('full')
        assert page.locator('dialog .fashion').count() == 1
        click('close')
        page.locator('#note').fill('保留杯子上的小红花 <img src=x onerror=alert(1)>')
        click('expand-prompt')
        assert '小红花' in page.locator('#edited-prompt').input_value()
        assert page.locator('dialog img').count() == 0
        click('close')
        click('save')
        page.locator('form [name=name]').fill('试验 <b>ABC</b>')
        page.locator('form button[type=submit]').click()
        click('library')
        assert '试验 <b>ABC</b>' in page.locator('.saved-title').inner_text()
        assert page.locator('.saved-title b').count() == 0
        with page.expect_download() as export:
            click('export')
        path = Path(tmp)/'recipe.json'
        export.value.save_as(path)
        data = json.loads(path.read_text())
        assert data['items'][0]['recipe']['parts']['prop'] == 1
        assert 'assets/' not in path.read_text()
        click('remove/0')
        click('confirm-delete/0')
        with page.expect_file_chooser() as chooser:
            click('import')
        chooser.value.set_files(path)
        button('load/0').wait_for()
        click('load/0')
        assert '小红花' in page.locator('#note').input_value()
        with page.expect_download() as export:
            click('download')
        assert export.value.suggested_filename.endswith('.txt')
        if not args.offline:
            page.context.grant_permissions(['clipboard-read', 'clipboard-write'])
            click('copy')
            assert '小红花' in page.evaluate('navigator.clipboard.readText()')
            page.reload(wait_until='networkidle')
            click('library')
            assert page.locator('.saved-item').count() == 1
            click('close')
        print('controls, pose exports, checks, compare, storage and transfer OK')
        click('page/scan')
        screen('reference')
        if not args.skip_models:
            def analyze(i):
                click('sample/'+str(i))
                page.locator('#caption').wait_for(timeout=60000)
                return page.locator('#caption').input_value()

            caption = analyze(6)
            assert all(x in caption for x in ['杯子', '花瓶', '橙子', '书本']), caption
            assert '人物' not in caption and '女性' not in caption
            assert not page.locator('.transfer').count()
            screen('still-life')
            page.locator('[data-name="0"]').fill('手剥甜橙')
            assert '手剥甜橙' in page.locator('#caption').input_value()
            page.locator('[data-box="0"]').uncheck()
            assert '手剥甜橙' not in page.locator('#caption').input_value()
            assert '鸟' not in analyze(5)
            caption = analyze(3)
            assert '网球拍' in caption and '双脚分开' in caption, caption
            assert '脸朝画面右侧' in caption
            screen('analysis')
            click('bones')
            assert page.locator('dialog canvas').count() == 1
            click('close')
            click('transfer')
            assert has_text('网球拍')
            click('page/scan')
            click('clear-scan')
            with page.expect_file_chooser() as chooser:
                click('choose')
            chooser.value.set_files('assets/coast.png')
            page.locator('#caption').wait_for(timeout=40000)
            assert '脸侧' in page.locator('#caption').input_value()
            page.set_viewport_size({'width': 390, 'height': 844})
            fits()
            screen('mobile-scan')
            click('page/studio')
            page.evaluate('scrollTo(0,600)')
            button('full').wait_for()
            assert page.locator('.mini-follow').is_visible()
            click('full')
            assert page.locator('dialog .plate').is_visible()
            click('close')
            print('local detection, upload, edits and transfer OK')
        if args.offline:
            assert requests == [url], [u[:70] for u in requests]
        else:
            assert all(u.startswith(args.url) for u in requests), [u[:70] for u in requests]
        assert not errors, errors
        browser.close()
        print('no unexpected network traffic or page errors')


if __name__ == '__main__':
    run()
