"""Local-only end-to-end checks for saving and reopening a Token Plan draft."""
import argparse
import json
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


def run(page, url):
    origin = urlsplit(url)
    assert origin.scheme == 'http' and origin.hostname in ('127.0.0.1', 'localhost', '::1')
    errors, blocked = [], []

    def local_only(route):
        req = route.request
        target = urlsplit(req.url)
        if req.method == 'GET' and target[:2] == origin[:2] and not target.path.startswith('/api/'):
            route.continue_()
        else:
            blocked.append((req.method, urlsplit(req.url).netloc))
            route.abort()

    def button(action):
        return page.locator(f'button[data-do="{action}"]:visible').last

    def download(action):
        with page.expect_download() as data:
            button(action).click()
        return json.loads(Path(data.value.path()).read_bytes())

    def fit():
        for w in (320, 360, 375, 390, 430, 480, 481, 768, 1024, 1366):
            page.set_viewport_size({'width': w, 'height': 740})
            overflow = page.locator('.plan-window, .plan-fields, .plan-foot, .plan-naming form, '
                                    '.plan-naming .row, .plan-foot button').evaluate_all(
                '(els) => els.filter(e => e.scrollWidth > e.clientWidth + 2).map(e => e.className)')
            assert not overflow, (w, overflow)

    page.route('**/*', local_only)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url, wait_until='networkidle')
    button('lang/en').click()
    button('save').click()
    ordinary = page.locator('form[data-form="save"] input[name="name"]')
    ordinary.fill('普通搭配')
    ordinary.press('Enter')
    expect(ordinary).to_have_count(0)
    button('plan/open').click()
    fit()
    text = page.locator('#plan-text')
    original = text.input_value()
    text.fill('api_key=placeholder')
    expect(button('plan/save')).to_be_disabled()
    text.fill('花' * 4001)
    expect(button('plan/save')).to_be_disabled()
    positive = '\nRainy street. 🎏\n  One lantern & green bamboo.  '
    text.fill(positive)
    expect(page.locator('#plan-status')).to_contain_text('仅在本页')
    button('plan/codex').click()
    page.locator('#plan-model').select_option('wan2.7-image-pro')
    page.locator('#plan-quality').select_option('1')
    page.locator('#plan-negative').check()
    before = page.locator('#plan-payload').text_content()
    assert before.startswith('$framecue-image ')
    task = json.loads(before.split(' ', 1)[1])
    assert task['prompt'].startswith(positive.strip() + '\nAvoid ')
    assert task['size'] == '1728*2304'
    button('plan/save').click()
    fit()
    button('plan/draft').click()
    expect(text).to_have_value(positive)
    button('plan/save').click()
    title = page.locator('#plan-title')
    title.fill('api_key=placeholder')
    title.press('Enter')
    expect(title).to_be_visible()
    title.fill('雨夜街灯与绿竹')
    # Simulate two submits before the asynchronous local storage lock resolves.
    page.locator('form[data-form="plan"]').evaluate('(f) => { f.requestSubmit(); f.requestSubmit() }')
    expect(page.locator('#plan-status')).to_have_text('已存方案')
    expect(page.locator('dialog #snack')).to_be_visible()
    button('plan/save').click()
    title.press('Enter')
    expect(page.locator('#plan-status')).to_have_text('已存方案')
    expect(page.locator('dialog #snack')).to_contain_text('已经保存')
    button('close').click()
    button('library').click()
    expect(page.locator('button[data-do^="load/"]')).to_have_count(2)
    entry = download('export-one/0')['items'][0]
    assert entry['language'] == 'en' and entry['title'] == '雨夜街灯与绿竹'
    assert entry['plan'] == {'model': 'wan2.7-image-pro', 'size': '1728*2304',
                             'include': True, 'client': 'codex'}
    edit = entry['recipe']['edit']
    assert edit['lang'] == 'en' and edit['positive'] == positive
    assert task['prompt'] == positive.strip() + '\nAvoid ' + edit['negative'].strip()
    assert 'placeholder' not in json.dumps(entry)
    page.reload(wait_until='networkidle')
    button('library').click()
    button('load/0').click()
    expect(text).to_have_value(positive)
    expect(page.locator('#plan-negative')).to_be_checked()
    assert page.locator('#plan-payload').text_content() == before
    assert download('plan/task') == task
    text.fill('A temporary change.')
    button('plan/restore').click()
    assert page.locator('#plan-payload').text_content() == before
    text.fill('Another temporary change.')
    button('close').click()
    button('library').click()
    button('load/1').click()
    expect(page.locator('.plan-window')).to_have_count(0)
    button('plan/open').click()
    expect(text).to_have_value(original)
    expect(page.locator('#plan-negative')).not_to_be_checked()
    button('close').click()
    # Changing to a saved comparison must restore its generator settings.
    button('library').click()
    button('compare-saved/0').click()
    expect(page.locator('.comparison')).to_contain_text('千问设置')
    button('use-a').click()
    button('plan/open').click()
    assert page.locator('#plan-payload').text_content() == before
    expect(page.locator('#plan-status')).to_have_text('已存方案')
    button('close').click()
    button('library').click()
    button('remove/0').click()
    button('confirm-delete/0').click()
    expect(page.locator('.saved-item')).to_have_count(1)
    button('close').click()
    button('plan/open').click()
    expect(page.locator('#plan-status')).not_to_contain_text('已存方案')
    button('close').click()
    button('page/scan').click()
    button('plan/open').click()
    expect(page.locator('[data-do="plan/save"]')).to_have_count(0)
    text.fill('灯笼旁的一丛绿竹')
    assert set(download('plan/task')) == {'model', 'prompt', 'size'}
    fit()
    button('close').click()
    button('page/studio').click()

    # When persistent storage is unavailable, the warning must stay above
    # the modal and the temporary copy must still be available for export.
    page.evaluate('''() => {
      Storage.prototype.setItem = () => { throw new DOMException('Test quota', 'QuotaExceededError') }
    }''')
    button('plan/open').click()
    text.fill('Only a temporary copy is available.')
    button('plan/save').click()
    title.fill('临时保存')
    title.press('Enter')
    expect(page.locator('dialog #snack')).to_contain_text('暂存')
    expect(page.locator('#plan-status')).to_have_text('暂存在本页')
    expect(text).to_be_visible()
    button('close').click()
    button('library').click()
    assert download('export-one/0')['items'][0]['title'] == '临时保存'
    assert not errors and not blocked, (errors, blocked)
    print('Plan save, exact reload, scan, mobile layouts and storage warnings passed.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--url', default='http://127.0.0.1:3000/')
    parser.add_argument('--chromium')
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.chromium)
        run(browser.new_page(viewport={'width': 1366, 'height': 768}, locale='zh-CN',
                             service_workers='block'), args.url)
        browser.close()
