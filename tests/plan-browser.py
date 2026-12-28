"""Local UI checks only. No account, API, agent or actual credentials."""
import argparse
import json
from io import BytesIO
from pathlib import Path
from zipfile import ZipFile

from playwright.sync_api import sync_playwright
from standalone import single_file

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('--url', default='http://127.0.0.1:3000/')
parser.add_argument('--offline', type=Path)
parser.add_argument('--screenshots', type=Path)
parser.add_argument('--scan', action='store_true')
which = parser.add_mutually_exclusive_group()
which.add_argument('--firefox', nargs='?', const='')
which.add_argument('--webkit', nargs='?', const='')
which.add_argument('--chromium')
args = parser.parse_args()
if args.screenshots:
    args.screenshots.mkdir(parents=True, exist_ok=True)


def run(b):
    p = b.new_page(viewport={'width': 1366, 'height': 864}, locale='zh-CN', accept_downloads=True)
    p.set_default_timeout(14000)
    errors, traffic = [], []
    p.on('pageerror', lambda error: errors.append(str(error)[:160]))
    p.on('response', lambda response: errors.append(response.status) if response.status >= 400 else None)
    p.on('request', lambda req: traffic.append((req.method, req.url)) if req.url.startswith('http') else None)
    p.add_init_script("""Object.defineProperty(navigator, "clipboard", {configurable:true,
      value:{writeText:async t=>{window.copied=t}}});""")
    if args.offline:
        with single_file(args.offline) as url:
            p.goto(url, wait_until='networkidle', timeout=105000)
    else:
        p.goto(args.url, wait_until='networkidle')

    def hit(action):
        p.locator('button[data-do="' + action + '"]:visible').last.click()

    def download(action):
        with p.expect_download() as d:
            hit(action)
        return Path(d.value.path())

    def snap(name):
        if args.screenshots:
            p.mouse.move(2, 2)
            p.wait_for_timeout(260)
            p.screenshot(path=args.screenshots / (name+'.png'))

    def resize(width, height):
        p.set_viewport_size({'width': width, 'height': height})
        overflow = p.evaluate("""() => Array.from(document.querySelectorAll(
            'html, header, .topline, nav, .plan-scroll, .plan-fields, .plan-compose, .plan-setup, .plan-foot, .plan-history, .plan-results'
         )).filter(el=>el.clientWidth>0 && el.scrollWidth>el.clientWidth+2)
         .map(el=>[el.tagName,el.className,el.clientWidth,el.scrollWidth])""")
        assert not overflow, (width, overflow)

    def picture(path):
        with p.expect_file_chooser() as f:
            hit('plan/image')
        f.value.set_files(path)
        p.locator('.plan-output').wait_for()

    def paste_image(name):
        # Supply a file as the browser would. No clipboard or network access.
        import base64
        enc = base64.b64encode((root/'assets'/name).read_bytes()).decode()
        p.evaluate("""v=>{
          const f=new File([Uint8Array.from(atob(v),c=>c.charCodeAt(0))],'photo.png',{type:'image/png'})
          const e=new Event('paste',{bubbles:true,cancelable:true})
          Object.defineProperty(e,'clipboardData',{value:{files:[f]}})
          document.dispatchEvent(e)
        }""", enc)
        p.locator('.plan-compare .plan-output').wait_for()

    settings = p.locator('#plan-model')
    draft = p.locator('#plan-text')
    hit('plan/open')
    original = draft.input_value()
    assert '22 岁' in original and '960' in p.locator('#plan-quality option:checked').text_content()
    snap('token-plan')
    for w in [320, 352, 360, 371, 372, 390, 430, 760, 761, 768, 820, 881, 970, 1024, 1280]:
        resize(w, 715)
    resize(390, 844)
    snap('token-plan-mobile')
    for model in ['qwen-image-3.0-pro', 'wan2.7-image', 'wan2.7-image-pro']:
        settings.select_option(model)
        hit('plan/setup')
        resize(320, 650)
        c = json.loads(download('plan/get-config').read_bytes())
        routes = c['modelProviders']['openai']
        assert len(routes) == 4 and routes[1]['id'] == model
        assert c['imageModel'] == 'openai:' + model + '\0' + routes[1]['baseUrl']
        assert all('sk-' not in x and 'apiKey' not in x for x in map(json.dumps, routes))
        assert all(r['envKey'] == 'QWEN_TOKEN_PLAN_API_KEY' for r in routes)
        env = p.locator('#plan-env')
        env.select_option('QWEN_TOKEN_PLAN_APIKEY')
        alias = json.loads(p.locator('.plan-setup details pre').text_content())
        assert all(r['envKey'] == 'QWEN_TOKEN_PLAN_APIKEY' for r in alias['modelProviders']['openai'])
        if model == 'qwen-image-3.0-pro':
            assert json.loads(download('plan/get-config').read_bytes()) == alias
        hit('plan/merge')
        assert env.input_value() == 'QWEN_TOKEN_PLAN_APIKEY'
        partial = json.loads(p.locator('.plan-setup details pre').text_content())
        assert partial['modelProviders']['openai'] == alias['modelProviders']['openai'][1:2]
        env.select_option('QWEN_TOKEN_PLAN_API_KEY')
        fragment = json.loads(download('plan/get-config').read_bytes())
        assert fragment['modelProviders']['openai'] == routes[1:2] and 'security' not in fragment
        hit('plan/starter')
        hit('plan/draft')
        assert settings.input_value() == model and original == draft.input_value()
    hit('plan/codex')
    hit('plan/setup')
    with ZipFile(download('plan/get-config')) as z:
        assert len(z.namelist()) == 2
        for name in ('framecue-image/SKILL.md', 'framecue-image/agents/openai.yaml'):
            assert z.read(name) == (root/'integrations'/name).read_bytes()
    hit('plan/draft')
    p.locator('#plan-quality').select_option('1')
    p.locator('#plan-negative').check()
    sent = json.loads(download('plan/task').read_bytes())
    assert set(sent) == {'model', 'size', 'prompt'}
    assert sent['size'] == '1728*2304' and sent['model'] == model
    assert sent['prompt'] == original + '\n请避免' + sent['prompt'].split('\n请避免')[-1]
    hit('plan/copy')
    assert p.evaluate('window.copied') == p.locator('#plan-payload').text_content()
    assert json.loads(p.evaluate('window.copied').removeprefix('$framecue-image ')) == sent
    hit('plan/restore')
    hit('plan/qwen')
    assert draft.input_value() == original
    hostile = '茶具 🌈\n@file $item !{sample} "</textarea><img src=x>"'
    draft.fill(hostile)
    hit('plan/copy')
    payload = p.evaluate('window.copied')
    assert 'image_gen' in payload and '@file' not in payload and '\n' not in payload
    assert json.loads(payload[payload.index('{'):])['prompt'] == hostile
    assert p.locator('img[src="x"]').count() == 0
    draft.fill('sk-' + 'sp-' + 'placeholder')
    assert p.locator('[data-do="plan/copy"]').is_disabled()
    assert p.locator('[data-do="plan/task"]').is_disabled()
    assert 'placeholder' not in p.locator('#plan-payload').text_content()
    hit('close')
    hit('plan/open')
    assert draft.input_value() == original
    draft.fill('花'*4010)
    assert p.locator('[data-do="plan/copy"]').is_disabled()
    hit('close')
    hit('plan/open')
    assert len(draft.input_value()) == 4010
    print('Settings, skill, clipboard, sensitive and long drafts passed')

    a, v = '窗旁的浅色花瓶 A', '木桌上的白色碟子 B'
    draft.fill(a)
    hit('plan/copy')
    hit('plan/compare')
    resize(390, 844)
    picture(root/'assets'/'trial-garnet.png')
    first = p.locator('.plan-output').get_attribute('src')
    assert p.locator('.plan-results pre').text_content() == a
    hit('plan/draft')
    draft.fill(v)
    hit('plan/compare')
    assert not p.locator('.plan-output').count() and p.locator('#plan-previous').input_value() == '-1'
    hit('plan/draft')
    paste_image('trial-sunset.png')
    second = p.locator('.plan-output').get_attribute('src')
    assert second != first and p.locator('.plan-results pre').text_content() == v
    resize(320, 640)
    p.locator('#plan-previous').select_option('1')
    assert p.locator('.plan-output').get_attribute('src') == first
    assert p.locator('.plan-results pre').text_content() == a
    hit('plan/zoom')
    hit('plan/compare')
    assert p.locator('.plan-output').get_attribute('src') == first
    hit('plan/remove')
    assert p.locator('.plan-output').get_attribute('src') == second
    hit('plan/draft')
    for i in range(5):
        draft.fill('新稿 '+str(i))
        hit('plan/copy')
    hit('plan/compare')
    assert p.locator('#plan-previous option').count() == 4
    hit('plan/draft')
    hit('plan/restore')
    hit('close')
    hit('plan/open')
    p.evaluate("""() => {
       navigator.clipboard.writeText=()=>new Promise((_,no)=>window.fail=()=>no(new Error()))
       document.execCommand=()=>false
    }""")
    draft.fill('private draft')
    hit('plan/copy')
    hit('close')
    hit('help')
    p.evaluate('window.fail()')
    assert '使用 FrameCue' in p.locator('dialog h2').inner_text()
    assert not p.locator('#manual-copy').count()
    hit('close')
    print('Snapshot binding, local file return, history and delayed clipboard failure passed')
    if args.scan:
        resize(1350, 860)
        hit('page/scan')
        hit('sample/6')
        p.evaluate("""document.querySelector('nav [data-do="plan/open"]').click()""")
        assert not p.locator('.plan-window').count()
        caption = p.locator('#caption')
        caption.wait_for(timeout=75000)
        caption.fill('相同标题')
        hit('plan/open')
        assert draft.input_value() == '相同标题'
        draft.fill('首张图的手改内容')
        download('plan/task')
        hit('plan/compare')
        assert p.locator('.plan-placeholder canvas').count() == 1
        hit('close')
        hit('clear-scan')
        hit('sample/4')
        caption.wait_for(timeout=75000)
        caption.fill('相同标题')
        hit('plan/open')
        assert draft.input_value() == '相同标题'
        hit('plan/compare')
        assert p.locator('.plan-placeholder canvas').count() == 1
        p.locator('#plan-previous').select_option('0')
        assert p.locator('.plan-placeholder canvas').count() == 0
        assert p.locator('.plan-results pre').text_content() == '首张图的手改内容'
        hit('close')
        print('Scan readiness and source changes passed')
    # Stand in two public sample files for an imported reference/result pair.
    # This only verifies the binding and never generates or uploads a picture.
    resize(1300, 830)
    hit('library')
    hit('book')
    recipe = json.loads(download('book-export').read_bytes())['items'][0]['recipe']
    recipe['ratio'] = 0
    recipe['parts']['prop'] = 1
    recipe['propName'] = '红色水杯'
    pos = '桌上有一个红色水杯。'
    recipe['edit'] = {'lang': 'zh', 'positive':pos, 'negative':''}
    sent = {'model': 'qwen-image-3.0-pro', 'size':'960*1280', 'prompt':pos}
    card = {'kind':'outfit', 'code':'TEST', 'name':'红毛衣', 'zh':'红色毛衣', 'file':'ref.png', 'base':0}
    example = {'title':'样片测试', 'file':'ref.png', 'recipe':recipe, 'aspect':0.75,
               'comparison':dict(sent, file='result.png')}
    data = {'format':'framecue-pack/1', 'title':'导入测试', 'entries':[card], 'examples':[example]}
    buf = BytesIO()
    png = (root/'assets/trial-sunset.png').read_bytes()
    with ZipFile(buf, 'w') as z:
        z.writestr('manifest.json',json.dumps(data))
        z.writestr('result.png', png)
        z.writestr('ref.png',(root/'assets/trial-garnet.png').read_bytes())
    hit('close')
    hit('library')
    with p.expect_file_chooser() as picker:
        hit('choose-pack')
    picker.value.set_files({'name':'pair.zip','mimeType':'application/zip','buffer':buf.getvalue()})
    p.locator('dialog .pack-scenes button').first.click()
    hit('plan/example')
    resize(320, 650)
    p.locator('.plan-output').wait_for()
    with p.expect_download() as result:
        hit('plan/save-example')
    assert result.value.suggested_filename.endswith('.png')
    assert Path(result.value.path()).read_bytes()==png
    hit('plan/zoom')
    hit('plan/compare')
    hit('plan/use-example')
    assert draft.input_value() == pos
    draft.fill('改稿')
    hit('close')
    hit('plan/open')
    assert draft.input_value()=='改稿'
    hit('plan/compare')
    assert p.locator('.plan-output').count()==0
    hit('plan/draft')
    hit('plan/restore')
    assert json.loads(download('plan/task').read_bytes())==sent
    hit('plan/compare')
    p.locator('.plan-output').wait_for()
    hit('close')
    print('Packaged comparison, manual edit, restore, zoom and original download passed')
    assert not errors, errors[:4]
    if args.offline:
        assert traffic == [('GET', url)], traffic[:4]
    else:
        assert all(method == 'GET' and u.startswith(args.url) for method, u in traffic)
    print('No API calls, no outgoing image requests')
    p.close()


with sync_playwright() as pw:
    if args.webkit is not None:
        browser = pw.webkit.launch(executable_path=args.webkit or None)
    elif args.firefox is not None:
        browser = pw.firefox.launch(executable_path=args.firefox or None)
    else:
        browser = pw.chromium.launch(executable_path=args.chromium, args=['--disable-dev-shm-usage',
                                                                         '--enable-unsafe-swiftshader'])
    run(browser)
    browser.close()
