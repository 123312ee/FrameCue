"""The record named in a dialog stays pinned while a Web Lock is pending."""
import argparse
import json
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


def verify(browser, url):
    context = browser.new_context(viewport={'width': 1280, 'height': 880}, locale='zh-CN',
                                  service_workers='block')
    errors = []

    def route_local(route):
        dest = urlsplit(route.request.url)
        if (dest[:2] == urlsplit(url)[:2] and route.request.method == 'GET'
                and not dest.path.startswith('/api/')):
            route.continue_()
        else:
            errors.append(dest.netloc)
            route.abort()

    context.route('**/*', route_local)
    page, other = context.new_page(), context.new_page()
    for tab in (page, other):
        tab.set_default_timeout(8000)
        tab.on('pageerror', lambda e: errors.append(str(e)))
        tab.goto(url, wait_until='domcontentloaded')

    def lock():
        other.evaluate("""() => new Promise(held => navigator.locks.request('framecue.saved.1',
              () => new Promise(release => {window.release=release; held()})))""")

    def unlock():
        other.evaluate('window.release()')
        page.wait_for_function("!sessionStorage.getItem('framecue.saving.1')")

    def click(code):
        page.locator(f'button[data-do="{code}"]:visible').last.click()

    def submit(name):
        click('save')
        page.locator('[data-form=save] input').fill(name)
        page.locator('[data-form=save] button[type=submit]').click()

    def draft(name):
        click('expand-prompt')
        page.locator('#edited-name').fill(name)
        page.locator('#edited-prompt').fill(name + '正文')
        page.locator('#edited-negative').fill(name + '负面词')

    def stored():
        return page.evaluate('JSON.parse(localStorage.getItem("framecue.saved.1")).items')

    def pending():
        return page.evaluate('JSON.parse(sessionStorage.getItem("framecue.drafts.1")||"[]")')

    submit('原方案')
    expect(page.locator('.my-work b')).to_have_text('1')
    lock()
    submit('排队中的方案')
    click('close')
    click('library')
    click('remove/0')
    expect(page.locator('dialog .pop-text p')).to_contain_text('原方案')
    unlock()
    assert [i['title'] for i in stored()] == ['排队中的方案', '原方案']
    expect(page.locator('dialog .pop-text p')).to_contain_text('原方案')
    click('confirm-delete/0')
    expect(page.locator('.saved-title strong')).to_have_text('排队中的方案')
    assert [i['title'] for i in stored()] == ['排队中的方案']
    click('close')
    print('Confirmation removed only the displayed recipe after another save completed')

    draft('保留的草稿')
    click('close')
    click('preset/2')
    draft('恢复的草稿')
    lock()
    click('save-edit')
    page.wait_for_function("!!sessionStorage.getItem('framecue.saving.1')")
    page.reload(wait_until='domcontentloaded')
    click('library')
    expect(page.locator('.draft-entry strong')).to_have_text(['恢复的草稿','保留的草稿'])
    click('trash-draft/0')
    expect(page.locator('dialog .pop-text p')).to_contain_text('恢复的草稿')
    unlock()
    assert [i['title'] for i in pending()] == ['保留的草稿']
    click('discard-draft/0')
    expect(page.locator('.draft-entry strong')).to_have_text('保留的草稿')
    assert stored()[0]['title'] == '恢复的草稿'
    click('close')
    print('Recovery could not retarget a pending draft deletion')

    # Simulate a full persistent store without blocking temporary storage.
    page.evaluate("""() => {
        const save=Storage.prototype.setItem
        Storage.prototype.setItem=function(k,v) {
           if(this===localStorage)throw new DOMException('full','QuotaExceededError')
           return save.call(this,k,v)
        }
    }""")
    click('preset/1')
    draft('容量不足')
    click('save-edit')
    expect(page.locator('#snack')).to_contain_text('暂存')
    assert any(i['title'] == '容量不足' for i in pending())
    assert all(i['title'] != '容量不足' for i in stored())
    page.reload(wait_until='domcontentloaded')
    page.wait_for_function("!sessionStorage.getItem('framecue.saving.1')")
    assert [i['title'] for i in pending()] == ['保留的草稿']
    assert sum(i['title'] == '容量不足' for i in stored()) == 1
    print('Temporary save survived quota exhaustion and recovered exactly once')

    sample = stored()[0]
    sample['recipe']['note'] = 'api_key=' + 'synthetic-test-value'
    sample['title'] = '不应导入的记录'
    value = {'format':'framecue/1','items':[sample]}
    click('library')
    with page.expect_file_chooser() as choice:
        click('import')
    choice.value.set_files({'name':'test.json','mimeType':'application/json',
                            'buffer':json.dumps(value).encode()})
    expect(page.locator('dialog #snack')).to_contain_text('未导入')
    assert 'synthetic-test-value' not in json.dumps(stored())
    assert not errors, errors
    print('Import refused a simulated credential hidden behind edited text')
    context.close()


if __name__ == '__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--url',default='http://127.0.0.1:3000/')
    parser.add_argument('--chromium')
    args=parser.parse_args()
    origin=urlsplit(args.url)
    if origin.scheme!='http' or origin.hostname not in ('127.0.0.1','localhost','::1'):
        parser.error('Run with a loopback test server.')
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=args.chromium)
        verify(browser, args.url)
        browser.close()
