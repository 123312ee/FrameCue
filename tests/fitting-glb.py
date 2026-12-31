"""Exercise the real #001 GLB adapter, using only the distributable QA fixture.
Usage from repository root: python tests/fitting-glb.py URL EMPTY_DIRECTORY [--smoke] [--no-webgl]
Pass a loopback HTTP URL, or point at either offline file URI. Use --firefox with a local Playwright Firefox.
"""

from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlparse
import os, sys, json, hashlib, subprocess
from playwright.sync_api import sync_playwright, expect

base, folder = sys.argv[1:3]
out = Path(folder)
out.mkdir(exist_ok=True, parents=True)
smoke = "--smoke" in sys.argv
nocontext = "--no-webgl" in sys.argv
record = {"external": [], "errors": [], "webgl": not nocontext, "snapshots": {}, "checks": []}


def signal(name):
    record["checks"].append(name)
    print("ok", name, flush=True)


def act(p, name):
    p.locator(f'[data-act="{name}"]:visible').first.click()


def draw(p, fn):
    p.evaluate('window.oldCanvas=document.querySelector("#image canvas")')
    fn()
    p.wait_for_function(
        'document.querySelector("#image canvas") && document.querySelector("#image canvas")!==window.oldCanvas'
    )


def capture(p, name):
    p.mouse.move(4, 4)
    p.evaluate("document.fonts.ready")
    p.wait_for_timeout(160)
    p.screenshot(path=out / (name + ".jpg"), quality=93, animations="disabled")
    record["snapshots"][name] = p.locator("#label").inner_text()


def control(p, key):
    act(p, "export")
    with p.expect_download(timeout=65000) as dl:
        act(p, "download:" + key)
    digest = hashlib.sha256(Path(dl.value.path()).read_bytes()).hexdigest()
    if p.locator("dialog:visible").count():
        act(p, "close")
    return digest


def room(p):
    act(p, "fitting")
    expect(p.locator("[data-fit-id]")).to_have_count(18)


def upload(p, path):
    p.locator(".fit-upload summary").click() if not p.locator("#fitRights").is_visible() else None
    f = p.locator("#fitFile")
    expect(f).to_be_disabled()
    p.locator("#fitRights").check()
    f.set_input_files(path)


def avatar(p):
    p.locator('#image canvas[data-viewer="fixture"]').wait_for(timeout=31000)


def app(b, model, broken, external, tex, torn):
    p = b.new_page(
        viewport={"width": 1440, "height": 900}, device_scale_factor=1, accept_downloads=True
    )
    p.set_default_timeout(40000)
    p.on("pageerror", lambda exc: record["errors"].append(str(exc)))

    def route(r):
        u = urlparse(r.request.url)
        if (
            u.scheme in ("data", "blob")
            or u.scheme == urlparse(base).scheme
            and u.netloc == urlparse(base).netloc
        ):
            return r.continue_()
        record["external"].append(r.request.url[:60])
        r.abort()

    p.route("**/*", route)
    # Observe actual GPU resources without adding a production debug API.
    p.add_init_script("""(()=>{
   window.contexts=[]
   window.madeTextures=[]
   window.releasedURLs=[]
   const create=URL.createObjectURL.bind(URL)
   const revoke=URL.revokeObjectURL.bind(URL)
   URL.createObjectURL=(v)=>{const url=create(v);if(v.type==='image/png')madeTextures.push(url);return url}
   URL.revokeObjectURL=(url)=>{releasedURLs.push(url);revoke(url)}
   const open=HTMLCanvasElement.prototype.getContext
   HTMLCanvasElement.prototype.getContext=function(type,...attrs){
     const ctx=open.call(this,type,...attrs)
     if(type==='webgl2'&&ctx&&!contexts.includes(ctx))contexts.push(ctx)
     return ctx
   }
 })()""")
    try:
        p.goto(base)
        p.locator("#image canvas").wait_for()
        assert p.evaluate("contexts.length") == 0
        signal("no context or GLB loaded on startup")
        if not smoke and not nocontext:
            record["before"] = {k: control(p, k) for k in ("joints", "depth", "png")}
        room(p)
        if not smoke:
            p.locator("#fitChoices canvas").first.wait_for()
            with p.expect_download() as saved:
                p.locator("#fitExport").click()
            path = out / "plan.json"
            saved.value.save_as(path)
            obj = json.loads(path.read_text())
            assert len(obj["items"]) == len(set(i["title"] for i in obj["items"])) == 18
            assert not any(i.get("private") for i in obj["items"])
            signal("18 distinct portable plan entries")
            p.locator("#fitChoices canvas").nth(5).wait_for()
            capture(p, "001-plan")
        upload(p, model)
        if nocontext:
            expect(p.locator("#fitState")).to_contain_text("WebGL", timeout=17000)
            act(p, "close")
            draw(p, lambda: act(p, "mode:model"))
            expect(p.locator("#label")).to_contain_text("构图预览")
            capture(p, "001-no-webgl")
            signal("no WebGL fallback")
            return
        avatar(p)
        expect(p.locator("#label")).to_contain_text("工程夹具")
        record["renderer"] = p.evaluate(
            """()=>{const gl=contexts.at(-1);const info=gl.getExtension("WEBGL_debug_renderer_info");return info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)}"""
        )
        capture(p, "001-glb")
        signal("genuine GLB in main view")
        if not smoke:
            record["after"] = {k: control(p, k) for k in ("joints", "depth", "png")}
            assert record["before"] == record["after"]
            signal("joints, depth, composition PNG unchanged after loading")
            for key, val in [("close", "3"), ("full", "1")]:
                draw(p, lambda: p.locator('[data-key="part:frame"]:visible').first.select_option(val))
                avatar(p)
                capture(p, "001-glb-" + key)
            for angle in (-45, 45, 180, 0):
                act(p, "camera")
                p.locator("[data-lens=yaw]").evaluate(
                    '(e,v)=>{e.value=v; e.dispatchEvent(new Event("input",{bubbles:true}))}', angle
                )
                draw(p, lambda: act(p, "lens"))
                avatar(p)
                capture(p, "001-glb-yaw" + str(angle))
            signal("close, full, left, right, back and front follow same canvas controls")
            r = p.locator("#paper").bounding_box()
            x, y = r["x"] + r["width"] * 0.57, r["y"] + r["height"] * 0.6
            p.mouse.move(x, y)
            p.mouse.down()
            draw(p, lambda: p.mouse.move(x - 45, y + 10, steps=3))
            avatar(p)
            small = p.eval_on_selector("#image canvas", "el=>el.height")
            draw(p, lambda: p.mouse.up())
            avatar(p)
            large = p.eval_on_selector("#image canvas", "el=>el.height")
            assert large > small, (small, large)
            signal("drag LOD and static detail restored")
            for k in ["001-B-AA01-L0", "001-B-AA01-L4", "001-C-BM08-L4", "001-A-BM00-L0"]:
                room(p)
                draw(p, lambda: p.locator('[data-fit-id="' + k + '"]').click())
                avatar(p)
                capture(p, k)
            signal("A/B/C and both lights")
            room(p)
            p.locator("#fitBlink").click()
            avatar(p)
            p.wait_for_timeout(850)
            draw(p, lambda: act(p, "mode:bones"))
            expect(p.locator("#label")).to_contain_text("骨架")
            p.mouse.move(x, y)
            p.mouse.down()
            draw(p, lambda: p.mouse.move(x + 44, y + 6))
            assert not p.locator("#image [data-viewer]").count()
            draw(p, lambda: p.mouse.up())
            expect(p.locator("#label")).to_contain_text("骨架")
            signal("manual skeleton mode retained during drag with local GLB")
            act(p, "mode:model")
            avatar(p)
            p.evaluate("contexts.at(-1).getExtension('WEBGL_lose_context').loseContext()")
            expect(p.locator("#label")).to_contain_text("丢失", timeout=10000)
            p.locator("#image canvas:not([data-viewer])").wait_for()
            capture(p, "001-lost")
            signal("context loss returns to construction preview")
            room(p)
            upload(p, broken)
            expect(p.locator("#fitState")).to_contain_text("GLB")
            act(p, "close")
            room(p)
            upload(p, external)
            expect(p.locator("#fitState")).to_contain_text("外部地址")
            act(p, "close")
            signal("bad file and remote dependency rejected")
            p.evaluate("madeTextures.length=0")
            room(p)
            upload(p, torn)
            expect(p.locator("#fitState")).to_contain_text("贴图解码失败", timeout=15000)
            act(p, "close")
            assert p.evaluate(
                "madeTextures.length>0&&madeTextures.every(url=>releasedURLs.includes(url))"
            )
            signal("broken embedded texture rejected and URLs revoked")
            # A slow read which was abandoned must never take over a later shot.
            p.evaluate("""()=>{
       const old = File.prototype.arrayBuffer
       File.prototype.arrayBuffer = async function(){
           File.prototype.arrayBuffer=old
           const buf=await old.call(this)
           return new Promise(accept=>{window.resumeGlb=()=>accept(buf)})
       }
   }""")
            before = p.evaluate("contexts.length")
            room(p)
            upload(p, model)
            p.wait_for_function('typeof window.resumeGlb==="function"')
            draw(p, lambda: p.locator('[data-fit-id="001-C-AA01-L4"]').click())
            p.evaluate("async()=>{resumeGlb();await new Promise(requestAnimationFrame)}")
            assert p.evaluate("contexts.length") == before
            assert not p.locator("#image [data-viewer]").count()
            draw(p, lambda: act(p, "undo"))
            signal("replacing a plan while GLB loads does not restore the stale model")
            room(p)
            upload(p, model)
            avatar(p)
            act(p, "zone:face")
            draw(p, lambda: act(p, "pick:2"))
            expect(p.locator("#label")).to_contain_text("构图预览")
            assert p.locator("#image [data-viewer]").count() == 0
            draw(p, lambda: act(p, "undo"))
            avatar(p)
            signal("unsupported look and undo restore the same local avatar")
            # A returned driver code is a fault injection, not a real exhausted card.
            p.evaluate("""()=>{
     const gl=contexts.at(-1)
     const old=gl.getError
     gl.getError = function(){ gl.getError=old; return gl.OUT_OF_MEMORY }
   }""")
            draw(p, lambda: act(p, "mode:model"))
            expect(p.locator("#label")).to_contain_text("内存不足")
            assert not p.locator("#image [data-viewer]").count()
            p.wait_for_function("contexts.every(gl=>gl.isContextLost())")
            signal("simulated OUT_OF_MEMORY falls back and releases the WebGL context")
            p.evaluate("madeTextures.length=0")
            room(p)
            upload(p, tex)
            avatar(p)
            assert p.evaluate(
                "madeTextures.length>0&&madeTextures.every(url=>releasedURLs.includes(url))"
            )
            signal("embedded PNG decoded locally and object URLs released")
        room(p)
        p.locator(".fit-upload summary").click()
        p.locator("#fitRemove").click()
        act(p, "close")
        p.locator("#image canvas:not([data-viewer])").wait_for()
        p.wait_for_function("contexts.every(gl=>gl.isContextLost())")
        signal("all contexts released on unload")
        if not smoke:
            room(p)
            upload(p, model)
            avatar(p)
            act(p, "gate")
            act(p, "enter")
            p.wait_for_function("contexts.every(gl=>gl.isContextLost())")
            assert not p.locator("#image [data-viewer]").count()
            assert not p.evaluate("JSON.stringify(localStorage).includes('fc-rig-test')")
            signal("no model stored or carried into private workspace")
    finally:
        if not p.is_closed():
            if sys.exc_info()[0] is not None:
                p.screenshot(path=out / "error.jpg", quality=88)
                print(
                    "label",
                    p.locator("#label").text_content(),
                    "status",
                    p.locator("#fitState").all_text_contents(),
                    flush=True,
                )
            p.close()


def texture_probe(source, target, *, damage=False):
    # One white texel on the synthetic mannequin verifies blob disposal and
    # sampling. Its embedded PNG header alone never proves decodability.
    from struct import unpack_from, pack
    from zlib import crc32, compress

    buf = source.read_bytes()
    n = unpack_from("<I", buf, 12)[0]
    obj = json.loads(buf[20 : 20 + n].decode())
    binary = bytearray(buf[28 + n :])

    def put(chunk):
        k = len(obj["bufferViews"])
        obj["bufferViews"].append({"buffer": 0, "byteOffset": len(binary), "byteLength": len(chunk)})
        binary.extend(chunk)
        binary.extend(bytes((-len(binary)) % 4))
        return k

    prim = obj["meshes"][0]["primitives"][0]
    count = obj["accessors"][prim["attributes"]["POSITION"]]["count"]
    prim["attributes"]["TEXCOORD_0"] = len(obj["accessors"])
    obj["accessors"].append(
        {"bufferView": put(bytes(8 * count)), "componentType": 5126, "count": count, "type": "VEC2"}
    )

    def chunk(t, data):
        return pack(">I", len(data)) + t + data + pack(">I", crc32(t + data))

    pixel = bytes([137, 80, 78, 71, 13, 10, 26, 10]) + chunk(
        b"IHDR", pack(">IIBBBBB", 1, 1, 8, 6, 0, 0, 0)
    )
    if not damage:
        pixel += chunk(b"IDAT", compress(bytes([0, 255, 255, 255, 255]))) + chunk(b"IEND", b"")
    obj["images"] = [{"bufferView": put(pixel), "mimeType": "image/png"}]
    obj["textures"] = [{"source": 0}]
    obj["materials"][prim["material"]]["pbrMetallicRoughness"]["baseColorTexture"] = {"index": 0}
    size = obj["buffers"][0]["byteLength"] = len(binary)
    data = json.dumps(obj).encode("utf-8")
    data += b" " * ((-len(data)) % 4)
    target.write_bytes(
        buf[:8]
        + pack("<II", 28 + len(data) + size, len(data))
        + buf[16:20]
        + data
        + pack("<I", size)
        + b"BIN\0"
        + binary
    )


def make_external(source, target):
    from struct import unpack_from, pack

    buf = source.read_bytes()
    n = unpack_from("<I", buf, 12)[0]
    obj = json.loads(buf[20 : 20 + n].decode())
    obj["images"] = [{"uri": "https://invalid.local/x.png"}]
    data = json.dumps(obj).encode("utf-8")
    data += b" " * ((-len(data)) % 4)
    target.write_bytes(
        buf[:8] + pack("<II", len(buf) + len(data) - n, len(data)) + buf[16:20] + data + buf[20 + n :]
    )


with TemporaryDirectory() as td, sync_playwright() as pw:
    model = Path(td) / "rig.glb"
    broken = Path(td) / "broken.glb"
    external = Path(td) / "external.glb"
    subprocess.run(["node", "tools/fitting-fixture.mjs", str(model)], check=True)
    broken.write_bytes(b"broken")
    make_external(model, external)
    args = ["--disable-dev-shm-usage"] + (
        ["--disable-webgl"] if nocontext else ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"]
    )
    if "--firefox" in sys.argv:
        b = pw.firefox.launch(firefox_user_prefs={"webgl.disabled": nocontext})
    else:
        b = pw.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/chromium"), args=args)
    try:
        record["browser"] = b.version
        record["engine"] = b.browser_type.name
        tex = Path(td) / "tex.glb"
        torn = Path(td) / "torn.glb"
        texture_probe(model, tex)
        texture_probe(model, torn, damage=True)
        app(b, model, broken, external, tex, torn)
        assert not record["external"] and not record["errors"], record
        record["pass"] = True
    finally:
        b.close()
        (out / "checks.json").write_text(json.dumps(record, ensure_ascii=False, indent=2))
