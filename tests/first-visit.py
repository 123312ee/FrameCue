"""One visit without prior state. Run against the unmodified, loopback public site."""
import argparse
import json
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


def action(page, name):
    return page.get_by_role('button', name=name, exact=True).filter(visible=True).first


def fresh(browser, url, width, height, touch=False):
    context = browser.new_context(
        viewport={'width': width, 'height': height}, has_touch=touch, locale='zh-CN',
        service_workers='block')
    errors = []
    page = context.new_page()
    page.set_default_timeout(6500)
    page.on('pageerror', lambda e: errors.append(str(e)))
    origin = urlsplit(url)

    def local(route):
        target = urlsplit(route.request.url)
        # WebKit reports a user-selected local photo as a same-origin blob request.
        image = target.scheme == 'blob' and urlsplit(target.path)[:2] == origin[:2]
        if (route.request.method == 'GET' and (image or
                (target[:2] == origin[:2] and not target.path.startswith('/api/')))):
            route.continue_()
        else:
            errors.append('unexpected request ' + target.netloc)
            route.abort()

    page.route('**/*', local)
    page.add_init_script("""Object.defineProperty(navigator,'clipboard',{configurable:true,
        value:{writeText:async text=>{window.copied=text}}})""")
    page.goto(url, wait_until='domcontentloaded')
    expect(action(page, '搭配册')).to_be_visible()
    return page, errors


def fit(page):
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert page.evaluate("""() => [...document.querySelectorAll('.topline button')].every(el=>{
      const r=el.getBoundingClientRect()
      // The optional style shortcut lives in Settings on compact layouts.
      // Keep checking every original toolbar action at every width.
      if (el.dataset.do === 'find-tool' &&
          (innerWidth <= 1150 || document.documentElement.dataset.surface !== 'glass'))
        return !el.getClientRects().length
      if (el.hasAttribute('data-surface-toggle') &&
          (innerWidth <= 1150 || document.documentElement.dataset.surfaceTrial !== 'true'))
        return !el.getClientRects().length
      return r.left>=-0.5 && r.right<=innerWidth+.5 && r.width>=25
        && el.scrollWidth<=el.clientWidth+1 && el.scrollHeight<=el.clientHeight+1
    })"""), 'Toolbar text must fit at this width'
    expect(action(page, '保存方案')).to_contain_text('保存')


def mobile(browser, url):
    page, errors = fresh(browser, url, 390, 844, True)

    def tap(name):
        action(page, name).tap()

    # The trial strip can be wider than the viewport. Preserve the selected
    # thumbnail and the scroll position through a change of preview mode.
    expect(page.locator('.shots .shot')).to_have_count(12)
    tap('查看更多样片')
    row = page.locator('.shots')
    expect(action(page, '查看前面的样片')).to_be_visible()
    assert row.evaluate('el => el.scrollLeft') > 0
    page.locator('.shots [data-do="preset/5"]').tap()
    end = row.evaluate('el => el.scrollLeft')
    expect(page.locator('.shots [data-do="preset/5"]')).to_have_attribute('aria-pressed', 'true')
    tap('构图')
    assert end > 0 and abs(row.evaluate('el => el.scrollLeft') - end) < 2
    tap('查看前面的样片')
    expect(action(page, '查看更多样片')).to_be_visible()
    assert row.evaluate('el => el.scrollLeft') == 0
    # Traverse from both ends. No thumbnail may be skipped or only
    # visible behind an arrow, even when three pages are needed.
    for width in (320, 390, 1024, 1366):
        page.set_viewport_size({"width": width, "height": 844})
        for forward in (True, False):
            button = action(page, '查看更多样片' if forward else '查看前面的样片')
            seen = set()
            for _ in range(5):
                row.evaluate("r => r.dispatchEvent(new Event('scroll'))")
                seen.update(row.evaluate('''r => {
                    const b=r.getBoundingClientRect()
                    const lo=b.left+(r.scrollLeft>0 ? 23 : 0)
                    const hi=b.right-(r.scrollLeft+r.clientWidth<r.scrollWidth ? 23 : 0)
                    return Array.from(r.children).flatMap((tile,i) => {
                        const p=tile.getBoundingClientRect()
                        return p.left>=lo-.5 && p.right<=hi+.5 ? [i] : []
                    })
                }'''))
                if not button.is_visible():
                    break
                button.tap()
            assert len(seen)==12 and not button.is_visible(), (width, forward, seen)
    page.set_viewport_size({"width":390, "height":844})
    tap('上手指南')
    expect(page.get_by_text('先试一套搭配', exact=True)).to_be_visible()
    tap('关闭弹窗')
    tap('素材库')
    page.get_by_label('搜索图卡').fill('第 7 组')
    expect(page.locator('.focus-look')).to_contain_text('松石双排扣西装')
    expect(page.locator('.look-pieces button')).to_have_count(3)
    expect(page.get_by_text('没有找到匹配的图卡')).to_have_count(0)
    tap('查看搭配')
    tap('采用搭配')
    expect(page.locator('.variant-label')).to_contain_text('#007')
    expect(page.locator('.stage .plate.photo')).to_have_count(1)
    expect(page.locator('.stage .photo-caption')).to_contain_text('18527')
    expect(page.locator('#snack')).to_contain_text('已采用')
    tap('动作')
    expect(page.locator('#snack')).to_be_hidden()
    expect(page.get_by_text('全身动作', exact=True).first).to_be_in_viewport()
    tap('全部')
    tap('查看手机')
    tap('查看当前组合大图')
    expect(page.get_by_role('heading', name='实时构图示意')).to_be_visible()
    tap('回到预览区')
    tap('无样片')
    expect(page.locator('.stage .plate.sketch')).to_have_count(1)
    expect(page.locator('.stage .plate.photo')).to_have_count(0)
    tap('外形')
    tap('锁定发型，用于随机和智能搭配')
    page.locator('.mobile-bar [data-do=open-prompt]').tap()
    tap('English')
    tap('关闭弹窗')
    tap('复制英文')
    original = page.evaluate('window.copied')
    assert 'woman' in original
    tap('保存方案')
    page.get_by_label('方案名称').fill('测试作品')
    tap('保存到我的方案')
    # Intentionally do not wait for the Web Lock or success notification.
    page.reload(wait_until='domcontentloaded')
    tap('我的方案')
    page.get_by_label('搜索我的方案').fill('＃００７')
    expect(page.locator('.saved-item')).to_have_count(1)
    expect(page.locator('.saved-item')).to_contain_text('锁定 1 项')
    page.get_by_text('测试作品', exact=True).tap()
    tap('复制英文')
    assert page.evaluate('window.copied') == original
    expect(action(page, '解锁发型，用于随机和智能搭配')).to_be_visible()
    tap('搭配册')
    tap('有样片 · 10')
    expect(page.locator('.mix-item')).to_have_count(6)
    expect(page.locator('.mix-item .plate.photo')).to_have_count(6)
    page.locator('[data-do="book-page/1"]').click()
    expect(page.locator('.mix-item .plate.photo')).to_have_count(4)
    expect(page.locator('.mix-item').nth(0)).to_contain_text('松石双排扣西装')
    expect(page.locator('.mix-item').nth(1)).to_contain_text('乌梅金扇鱼尾裙')
    expect(page.locator('.mix-item').nth(2)).to_contain_text('榛子格露肩裙')
    expect(page.locator('.mix-item').nth(3)).to_contain_text('薄荷花瓣袖短裙')
    page.get_by_label('搜索搭配册').fill('＃００７')
    expect(page.locator('.mix-item')).to_have_count(1)
    tap('关闭弹窗')
    page.goto(url + '#look=007')
    page.reload(wait_until='domcontentloaded')
    expect(page.locator('dialog h2')).to_contain_text('松石双排扣西装')
    page.goto(url + '#look=095')
    page.reload(wait_until='domcontentloaded')
    tap('采用搭配')
    tap('画面')
    tap('全身')
    expect(page.locator('.frame-hint')).to_contain_text('构图和提示词都按半身取景')
    tap('改用半身')
    expect(page.locator('.frame-hint')).to_have_count(0)
    expect(action(page, '半身')).to_have_attribute('aria-pressed', 'true')
    tap('七分身')
    tap('换动作')
    expect(action(page, '动作')).to_have_attribute('aria-pressed', 'true')
    assert not errors, errors
    page.context.close()
    print('Exact number, gallery shortcuts, changed pose, mobile lock and English reload passed')


def drafts(browser, url):
    page, errors = fresh(browser, url, 1366, 800)

    def hit(name):
        action(page, name).click()

    hit('编辑')
    text = '\n第一行\n第二行 </textarea> & <b>保留符号</b>'
    negative = '\n相同的花纹，失焦'
    page.get_by_label('正向提示词', exact=True).fill(text)
    page.get_by_label('负面提示词', exact=True).fill(negative)
    page.get_by_label('手改稿名称').fill('临时作品')
    page.mouse.click(3, 3)
    expect(page.locator('.editing')).to_have_count(0)
    hit('保存方案')
    expect(page.locator('.draft-alert')).to_be_visible()
    hit('查看改稿')
    expect(page.locator('#edited-prompt')).to_have_value(text)
    page.keyboard.press('Escape')
    page.reload(wait_until='domcontentloaded')
    hit('我的方案')
    page.locator('dialog').get_by_text('继续编辑', exact=True).click()
    expect(page.locator('#edited-prompt')).to_have_value(text)
    expect(page.locator('#edited-negative')).to_have_value(negative)
    expect(page.locator('#edited-name')).to_have_value('临时作品')
    expect(page.locator('.editing b')).to_have_count(0)
    page.evaluate("""() => {
       navigator.clipboard.writeText = () => Promise.reject(Error('clipboard unavailable'))
       document.execCommand=()=>false
    }""")
    hit('复制正向和负面词')
    fallback = page.locator('#manual-copy')
    expect(fallback).to_be_visible()
    assert text in fallback.input_value() and negative in fallback.input_value()
    page.get_by_role('dialog', name='手动复制').get_by_text('返回').click()
    expect(page.locator('#edited-name')).to_have_value('临时作品')
    expect(page.locator('#edited-negative')).to_have_value(negative)
    hit('应用到当前')
    expect(page.locator('.paragraphs')).to_contain_text('第一行')
    hit('撤销')
    expect(page.locator('.paragraphs')).not_to_contain_text('第一行')
    hit('重做')
    expect(page.locator('.paragraphs')).to_contain_text('第一行')
    page.reload(wait_until='domcontentloaded')
    hit('我的方案')
    expect(page.locator('.draft-entry')).to_contain_text('已应用')
    page.locator('dialog').get_by_text('继续编辑',exact=True).click()
    expect(page.locator('#edited-prompt')).to_have_value(text)
    expect(page.locator('#edited-negative')).to_have_value(negative)
    page.get_by_label('手改稿名称').fill('原样保存')
    hit('另存手改稿')
    expect(page.locator('.editing')).to_have_count(0)
    hit('English')
    hit('保存方案')
    page.get_by_label('方案名称').fill('自动英文')
    hit('保存到我的方案')
    expect(page.locator('form[data-form=save]')).to_have_count(0)
    page.reload(wait_until='domcontentloaded')
    hit('我的方案')
    expect(page.locator('.draft-pill')).to_have_count(0)
    page.get_by_text('自动英文', exact=True).click()
    hit('复制英文')
    assert '第一行' not in page.evaluate('window.copied')
    hit('我的方案')
    page.locator('.saved-item').filter(has_text='原样保存').get_by_text('与当前对比').click()
    expect(page.locator('.duo')).to_contain_text('第一行')
    expect(page.locator('.duo')).to_contain_text('相同的花纹')
    hit('换回 A')
    hit('复制中文')
    assert page.evaluate('window.copied') == text
    assert not errors, errors
    page.context.close()
    print('Backdrop, Escape, reload, denied clipboard, two-language comparison and undo passed')


def lock_and_layout(browser, url):
    page, errors = fresh(browser, url, 1280, 800)
    # Deterministically interrupt the write after submit, before the Web Lock.
    page.evaluate("""() => Object.defineProperty(navigator,'locks',{configurable:true,
       value:{request:()=>new Promise(()=>{})}})""")
    action(page,'保存方案').click()
    page.get_by_label('方案名称').fill('保存时刷新')
    action(page, '保存到我的方案').click()
    assert page.evaluate('!!sessionStorage.getItem("framecue.saving.1")')
    page.reload(wait_until='domcontentloaded')
    page.wait_for_function('!sessionStorage.getItem("framecue.saving.1")')
    assert page.evaluate('JSON.parse(localStorage.getItem("framecue.saved.1")).items[0].title') == '保存时刷新'
    for width in (320, 355, 360, 375, 390, 412, 447, 540, 760, 761, 820, 876, 912, 981,
                  1001, 1024, 1151, 1280, 1440):
        page.set_viewport_size({'width': width, 'height': 790})
        try:
            fit(page)
        except AssertionError as exc:
            raise AssertionError(f'Layout at {width}px: {exc}') from exc
    assert not errors, errors
    page.context.close()
    print('Interrupted write and 19 toolbar widths passed')


def visible_keyboard_focus(browser, url):
    page, errors = fresh(browser, url, 375, 550)
    for width, height in ((375, 550), (320, 568), (780, 525)):
        page.set_viewport_size({'width': width, 'height': height})
        # Open with the keyboard so Escape returns focus to the trigger in all engines.
        page.locator('.mobile-bar [data-do=open-prompt]').focus()
        page.keyboard.press('Enter')
        expect(page.locator('dialog[open]')).to_be_visible()
        page.keyboard.press('Escape')
        expect(page.locator('dialog[open]')).to_have_count(0)
        for command in ('compare', 'mix', 'random'):
            page.keyboard.press('Shift+Tab')
            page.wait_for_function("""cmd => {
              const el = document.activeElement
              if (el?.getAttribute('data-do') !== cmd) return false
              const rect = el.getBoundingClientRect()
              const bar = document.querySelector('.mobile-bar').getBoundingClientRect()
              return rect.top >= 0 && rect.bottom <= bar.top
                && el.contains(document.elementFromPoint(rect.x + rect.width/2, rect.y + rect.height/2))
            }""", arg=command)
        page.evaluate('scrollTo(0, 0)')
    assert not errors, errors
    page.context.close()
    print('Keyboard navigation clears the overlapping prompt bar')


def manual_photo(browser, url):
    page, errors = fresh(browser, url, 375, 700)
    # Simulate an unavailable model and a browser without accelerated graphics.
    page.route('**/vision/objects.tflite', lambda route: route.fulfill(status=503))
    page.evaluate("""() => {
      const context = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function(mode, ...rest) {
        return mode.startsWith('webgl') ? null : context.call(this, mode, ...rest)
      }
    }""")

    def hit(cmd):
        page.locator(f'button[data-do="{cmd}"]:visible').first.click()

    hit('page/scan')
    hit('sample/6')
    alert = page.locator('.scan-page [role=alert]')
    expect(alert).to_contain_text('WebGL', timeout=15000)
    expect(page.locator('#caption')).to_have_count(0)
    hit('manual-photo')
    expect(page.locator('.file-header')).to_contain_text('桌面静物')
    expect(page.locator('.hues i').first).to_be_visible()
    assert '桌面静物' not in page.locator('#caption').input_value()
    assert not page.locator('.bbox, #draw-pose, [data-do="transfer"], [data-do="bones"]').count()
    page.locator('#additional').fill('书右侧放着一只白瓷杯')
    page.locator('#movement').fill('右手扶着杯把')
    text = page.locator('#caption').input_value()
    assert all(word in text for word in ['书右侧', '右手扶着杯把', '主要色调'])
    hit('copy-scan')
    assert page.evaluate('window.copied') == text
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    with page.expect_file_chooser() as choose:
        hit('choose')
    choose.value.set_files(Path(__file__).resolve().parents[1] / 'assets/sc05.jpg')
    expect(alert).to_contain_text('已保留')
    expect(page.locator('#caption')).to_have_value(text)
    hit('dismiss-photo')
    expect(alert).to_have_count(0)
    expect(page.locator('#caption')).to_have_value(text)
    # No access to pixels on the replacement image. Do not invent colors.
    page.evaluate("""() => {
      const read = CanvasRenderingContext2D.prototype.getImageData
      CanvasRenderingContext2D.prototype.getImageData = function(...args) {
        if (this.canvas.matches('.uploaded canvas')) throw Error('read unavailable')
        return read.apply(this, args)
      }
    }""")
    with page.expect_file_chooser() as choose:
        hit('choose')
    choose.value.set_files(Path(__file__).resolve().parents[1] / 'assets/sc05.jpg')
    expect(alert).to_contain_text('已保留')
    hit('manual-photo')
    expect(page.locator('#use-color, .hues')).to_have_count(0)
    assert '白瓷杯' not in page.locator('#caption').input_value()
    assert '主要色调' not in page.locator('#caption').input_value()
    expect(page.locator('#movement')).to_have_value('')
    hit('clear-scan')
    expect(page.locator('#caption, .uploaded, .manual-offer')).to_have_count(0)
    assert not errors, errors
    page.context.close()
    print('Manual photo notes work without WebGL, models or pixel reads')


def delayed_book(browser, url):
    page, errors = fresh(browser,url,390,844)
    held = []

    def html(route):
        source=route.fetch()
        head='<meta name="framecue-collection" content="enabled">'
        route.fulfill(response=source,body=source.text().replace('</head>',head+'</head>'))

    page.route(url,html)
    page.route('**/collection/manifest.json', lambda route: held.append(route))
    page.reload(wait_until='domcontentloaded')
    action(page, '搭配册').click()
    search=page.get_by_label('搜索搭配册')
    search.fill('007')
    expect(page.locator('[data-wait-book]')).to_be_visible()
    expect(page.locator('.mix-item')).to_have_count(0)
    held.pop().fulfill(status=503,body='offline')
    action(page,'重试').click()
    expect(page.locator('[data-wait-book]')).to_be_visible()
    search.fill('第 7 组')
    example=json.loads((Path(__file__).resolve().parents[1]/'art'/'studio.json').read_text())['entries'][0]
    example.update(code='EXTRA',name='等待载入的图卡')
    held.pop().fulfill(json={'format':'framecue-pack/1','entries':[example]})
    expect(search).to_have_value('第 7 组')
    expect(page.locator('.focus-look')).to_contain_text('松石双排扣西装')
    expect(search).to_be_focused()
    action(page,'关闭弹窗').click()
    action(page,'素材库').click()
    page.get_by_label('搜索图卡').fill('等待载入的图卡')
    expect(page.locator('.gallery-box .pack-choice')).to_have_count(1)
    assert not errors, errors
    page.context.close()
    print('Delayed book, failed request, retry and search focus passed')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--url', default='http://127.0.0.1:3000/')
    engines = parser.add_mutually_exclusive_group()
    engines.add_argument('--chromium')
    engines.add_argument('--firefox', action='store_true')
    engines.add_argument('--webkit', nargs='?', const='')
    args = parser.parse_args()
    location = urlsplit(args.url)
    if location.scheme != 'http' or location.hostname not in ('127.0.0.1','localhost','::1'):
        parser.error('Use a public-edition test server on loopback.')
    with sync_playwright() as pw:
        if args.webkit is not None:
            browser = pw.webkit.launch(executable_path=args.webkit or None)
        elif args.firefox:
            browser = pw.firefox.launch()
        else:
            browser = pw.chromium.launch(executable_path=args.chromium)
        for run in (mobile, drafts, lock_and_layout, visible_keyboard_focus, manual_photo, delayed_book):
            run(browser,args.url)
        browser.close()
