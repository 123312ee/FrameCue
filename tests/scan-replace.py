"""Exercise local photo replacement, failure and cancellation with the bundled examples."""
import argparse
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('--url', default='http://127.0.0.1:3000/')
parser.add_argument('--chromium', help='Optional executable path, e.g. /usr/bin/chromium')
args = parser.parse_args()
if urlparse(args.url).hostname not in ('127.0.0.1', 'localhost', '::1'):
    parser.error('Use a local FrameCue test server.')


def run(browser):
    page = browser.new_page(viewport={'width': 1360, 'height': 890}, locale='zh-CN')
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('**/*', lambda route: route.continue_()
               if route.request.url.startswith((args.url, 'blob:', 'data:')) else route.abort())
    page.goto(args.url, wait_until='domcontentloaded')
    field = page.locator

    def click(action):
        field(f'button[data-do="{action}"]:visible').last.click()

    def choose(name, mime):
        with page.expect_file_chooser() as event:
            click('choose')
        event.value.set_files({'name': name, 'mimeType': mime, 'buffer': b'not an image'})

    def preserved():
        assert page.evaluate('document.querySelector(".uploaded canvas") === window.original')
        expect(field('.file-header strong')).to_have_text('窗边咖啡')
        expect(field('[data-name="0"]')).to_have_value('自定义名称')
        expect(field('#draw-pose')).not_to_be_checked()
        expect(field('#use-color')).not_to_be_checked()
        expect(field('#movement')).to_have_value('\n自定义动作')
        expect(field('#additional')).to_have_value('\n补充细节')
        expect(field('#caption')).to_have_value('\n手动修改后的文字')
        click('plan/open')
        expect(field('#plan-text')).to_have_value('仅用于这张图的指令草稿')
        click('close')

    click('page/scan')
    alert = field('.scan-page [role=alert]')
    choose('invalid.jpg', 'image/jpeg')
    expect(alert).to_contain_text('无法解码')
    expect(alert).not_to_contain_text('已保留')
    click('sample/1')
    field('#caption').wait_for(timeout=75000)
    page.evaluate('window.original = document.querySelector(".uploaded canvas")')
    field('[data-name="0"]').fill('自定义名称')
    field('#draw-pose').uncheck()
    field('#use-color').uncheck()
    field('#movement').fill('\n自定义动作')
    field('#additional').fill('\n补充细节')
    field('#caption').fill('\n手动修改后的文字')
    click('plan/open')
    field('#plan-text').fill('仅用于这张图的指令草稿')
    click('close')

    for name, mime, reason in [
        ('note.txt', 'text/plain', '请选择 JPG'),
        ('broken.jpg', 'image/jpeg', '无法解码'),
    ]:
        choose(name, mime)
        expect(alert).to_contain_text(reason)
        expect(alert).to_contain_text('已保留')
        preserved()

    # Fail the local analysis after a successful decode, without modifying the source image.
    page.evaluate("""() => {
        const proto = CanvasRenderingContext2D.prototype
        const read = proto.getImageData
        proto.getImageData = function (...args) {
            if (this.canvas.matches('.uploaded canvas')) {
                proto.getImageData = read
                throw new Error('simulated canvas read failure')
            }
            return read.apply(this, args)
        }
    }""")
    click('sample/3')
    expect(alert).to_contain_text('本机解析失败')
    expect(alert).to_contain_text('已保留')
    preserved()
    click('dismiss-photo')
    expect(alert).to_have_count(0)
    preserved()
    print('Unsupported file, corrupt image and failed analysis preserved the old scan and drafts')

    # Cancel while the model is already busy, then immediately request a different sample.
    page.evaluate("""() => {
        const watcher = new MutationObserver(() => {
            if (!document.querySelector('#progress')?.textContent.includes('定位')) return
            watcher.disconnect()
            document.querySelector('[data-do="clear-scan"]').click()
            window.restored = document.querySelector('#caption')?.value
            document.querySelector('[data-do="sample/6"]').click()
        })
        watcher.observe(document.querySelector('#app'), {subtree:true,childList:true})
    }""")
    click('sample/3')
    expect(field('.file-header strong')).to_have_text('桌面静物')
    field('#caption').wait_for(timeout=75000)
    assert page.evaluate('window.restored') == '\n手动修改后的文字'
    assert page.evaluate('document.querySelector(".uploaded canvas") !== window.original')
    expect(alert).to_have_count(0)
    expect(field('#additional')).to_have_value('')
    assert '橙子' in field('#caption').input_value()
    field('#caption').fill('\n手动修改后的文字')
    click('plan/open')
    assert field('#plan-text').input_value().strip() == '手动修改后的文字'
    click('close')

    # A cancelled decoder's late rejection must not undo an explicit clear.
    page.evaluate("""() => {
        const proto = HTMLImageElement.prototype
        const decode = proto.decode
        proto.decode = function () {
            proto.decode = decode
            return new Promise((_, reject) => { window.failDecode = reject })
        }
    }""")
    choose('delayed.jpg', 'image/jpeg')
    expect(field('[data-do="clear-scan"]')).to_have_text('取消换图')
    click('clear-scan')
    expect(field('#caption')).to_have_value('\n手动修改后的文字')
    click('clear-scan')
    page.evaluate('window.failDecode(new Error("cancelled"))')
    expect(field('#caption, .uploaded, .scan-page [role=alert]')).to_have_count(0)
    expect(field('[data-do="choose"]')).to_be_enabled()
    print('Cancellation, immediate retry, draft reset on success and explicit clear passed')

    # Do not infer holding from a canopy alone. Respect confirmation or exclusion,
    # including the select's native input-before-change ordering in Chromium.
    click('sample/2')
    field('#caption').wait_for(timeout=75000)
    assert '画面左侧手靠近雨伞' in field('#movement').input_value()
    menu = field('#scan-prop')
    expect(menu).to_have_value('-1')
    umbrella = menu.locator('option').filter(has_text='雨伞')
    expect(umbrella).to_contain_text('画面左腕')
    index = umbrella.get_attribute('value')
    menu.select_option(index)
    expect(menu).to_have_value(index)
    field('#use-color').uncheck()
    expect(menu).to_have_value(index)
    click('transfer')
    prompt = field('.desk .paragraphs')
    expect(prompt).to_contain_text('画面左侧手在肩旁握住伞柄')
    expect(prompt).not_to_contain_text('近景拍到上胸')
    click('page/scan')
    expect(menu).to_have_value(index)
    click('sample/1')
    field('#caption').wait_for(timeout=75000)
    expect(menu).not_to_have_value('-1')
    menu.select_option('-1')
    expect(menu).to_have_value('-1')
    click('transfer')
    expect(prompt).not_to_contain_text('杯')
    expect(prompt).not_to_contain_text('雨伞')
    print('Umbrella side, explicit inclusion, effective framing and cup exclusion passed')

    # The public contact sheet includes more than one detectable subject.
    click('page/scan')
    with page.expect_file_chooser() as event:
        click('choose')
    event.value.set_files(Path(__file__).resolve().parents[1] / 'assets' / 'stories.png')
    subject = field('#person')
    subject.wait_for(timeout=75000)
    field('#movement').fill('第一位的动作')
    subject.select_option('1')
    field('#movement').fill('第二位的动作')
    subject.select_option('0')
    expect(field('#movement')).to_have_value('第一位的动作')
    assert '第一位的动作' in field('#caption').input_value()
    subject.select_option('1')
    expect(field('#movement')).to_have_value('第二位的动作')
    assert '第二位的动作' in field('#caption').input_value()
    assert not errors, errors
    print('Switching people retained independent movement descriptions')


if __name__ == '__main__':
    with sync_playwright() as pw:
        chromium = pw.chromium.launch(executable_path=args.chromium,
                                      args=['--disable-dev-shm-usage', '--enable-unsafe-swiftshader'])
        run(chromium)
        chromium.close()
