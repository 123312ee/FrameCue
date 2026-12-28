"""Backups, multi-tab edits, stale deletion, collection search and SD de-duplication."""
import argparse
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright, expect

parser = argparse.ArgumentParser()
parser.add_argument('--url', default='http://127.0.0.1:3000/')
browser_choice = parser.add_mutually_exclusive_group()
browser_choice.add_argument('--chromium')
browser_choice.add_argument('--firefox', action='store_true')
browser_choice.add_argument('--webkit', nargs='?', const='')
args = parser.parse_args()


def open_tab(context):
    page = context.new_page()
    page.set_default_timeout(18000)
    page.goto(args.url, wait_until='networkidle', timeout=60000)
    return page


def hit(page, name):
    page.locator(f'button[data-do="{name}"]:visible').last.click()


def edit(page, name):
    hit(page, 'expand-prompt')
    page.locator('#edited-name').fill(name)
    page.locator('#edited-prompt').fill(name+' · 胶片质感')
    hit(page, 'save-edit')
    expect(page.locator('dialog')).not_to_be_visible()


def export(page, name='export'):
    with page.expect_download() as event:
        hit(page, name)
    return json.loads(Path(event.value.path()).read_text())


def restore(page, path):
    with page.expect_file_chooser() as event:
        hit(page, 'import')
    event.value.set_files(path)
    expect(page.locator('#search-saved')).to_be_visible()


def check(browser):
    context = browser.new_context(viewport={'width': 1360, 'height': 870}, locale='zh-CN')
    a = open_tab(context)
    b = open_tab(context)
    edit(a, '海边')
    edit(b, '林间')
    hit(a, 'library')
    pair = export(a)
    assert [row['title'] for row in pair['items']] == ['林间', '海边']
    hit(a, 'remove/0')
    edit(b, '星光')
    hit(a, 'confirm-delete/0')
    expect(a.locator('.saved-title strong').first).to_have_text('星光')
    assert [row['title'] for row in export(a)['items']] == ['星光', '海边']
    hit(a, 'close')
    print('two tabs, independent edits and stale delete OK')
    hit(a, 'lang/sd')
    hit(a, 'expand-prompt')
    area = a.locator('#edited-prompt')
    area.fill('city park, double bench, city park, sunlight, sunlight')
    hit(a, 'read-tags')
    hit(a, 'tag-toggle/0')
    hit(a, 'tag-inc/2')
    hit(a, 'tag-dedupe')
    assert area.input_value() == 'double bench, (city park:1.1), sunlight'
    hit(a, 'close')
    for page, code in [(a, 'L01'), (b, 'V12')]:
        hit(page, 'extras/all')
        hit(page, 'extras-tab/outfit')
        page.locator('#search-pack').fill(code)
        page.locator('.heart-btn').first.click()
        expect(page.locator('.heart-btn').first).to_have_attribute('aria-pressed', 'true')
        hit(page, 'close')
    a.reload(wait_until='networkidle')
    hit(a, 'extras/all')
    hit(a, 'shelf/favorite')
    expect(a.locator('.gallery-grid .pack-choice')).to_have_count(2)
    print('cross-tab favorites and weighted tag de-duplication OK')
    context.close()

    with TemporaryDirectory() as folder:
        backup = Path(folder)/'backup.json'
        recipe = pair['items'][0]['recipe']
        recipe['edit']['positive'] = '蓝天与海风'*504
        batch = {'format': 'framecue/1', 'items': [
            {'title': f'方案 {i+1:03}', 'recipe': recipe} for i in range(261)]}
        backup.write_text(json.dumps(batch, ensure_ascii=False))
        assert backup.stat().st_size > 2*1024*1024
        for turn in range(2):
            context = browser.new_context(viewport={'width': 390 if turn else 1280, 'height': 820})
            page = open_tab(context)
            hit(page, 'library')
            restore(page, backup)
            expect(page.locator('.saved-item')).to_have_count(12)
            hit(page, 'saved-page/1')
            expect(page.locator('.saved-title strong').first).to_have_text('方案 013')
            search = page.locator('#search-saved')
            search.fill('261 海风')
            expect(page.locator('.saved-item')).to_have_count(1)
            expect(page.locator('.saved-title strong')).to_have_text('方案 261')
            assert export(page, 'export-one/260')['items'] == batch['items'][-1:]
            assert page.locator('dialog').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
            page.reload(wait_until='networkidle')
            hit(page, 'library')
            result = export(page)
            assert result == batch
            backup.write_text(json.dumps(result, ensure_ascii=False, indent=2))
            context.close()
        print('261 drafts, mobile search, more than 2 MiB, full export and reimport OK')


with sync_playwright() as pw:
    if args.webkit is not None:
        browser = pw.webkit.launch(executable_path=args.webkit or None)
    elif args.firefox:
        browser = pw.firefox.launch()
    else:
        browser = pw.chromium.launch(executable_path=args.chromium, args=['--disable-dev-shm-usage'])
    check(browser)
    browser.close()
