"""Check the built app and local ComfyUI bridge against fixtures, or an explicit live test port."""

from json import loads
import os
from pathlib import Path
from shutil import which
from subprocess import PIPE, Popen
from sys import argv
from time import monotonic
from zipfile import ZipFile
from playwright.sync_api import sync_playwright, expect


ROOT = Path(__file__).resolve().parents[1]
live = len(argv) > 1
out = Path(os.environ.get("FRAMECUE_TEST_DIR", "/tmp"))
server = (
    None
    if live
    else Popen(["node", "tests/comfy-browser.mjs"], cwd=ROOT, stdout=PIPE, text=True)
)
origin = argv[1].rstrip("/") if live else server.stdout.readline().strip()
assert origin.startswith("http://127.0.0.1:")


def png_size(bits):
    assert bits.startswith(b"\x89PNG\r\n\x1a\n")
    return [int.from_bytes(bits[i : i + 4], "big") for i in (16, 20)]


try:
    with sync_playwright() as w:
        b = w.chromium.launch(
            executable_path=which("chromium"), args=["--disable-dev-shm-usage"]
        )
        p = b.new_page(viewport={"width": 1366, "height": 768}, accept_downloads=True)
        p.set_default_timeout(15000)
        errors = []
        p.on("pageerror", lambda e: errors.append(str(e)))
        p.on(
            "request",
            lambda r: (
                errors.append("external request")
                if r.url.startswith("http") and not r.url.startswith(origin + "/")
                else None
            ),
        )
        p.goto(origin)
        p.locator("#image canvas").wait_for()

        def click(k):
            p.locator(f'[data-act="{k}"]:visible').first.click()

        def field(k):
            return p.locator(f'#config [data-key="{k}"]')

        def export():
            with p.expect_download(timeout=13000) as event:
                p.locator("#flow").click()
            return Path(event.value.path())

        def check_bundle(expected):
            with ZipFile(export()) as z:
                assert z.testzip() is None
                graph = loads(z.read("workflow.json"))
                if live and "input/framecue-source.png" in expected:
                    (out / "core-guide.png").write_bytes(
                        z.read("input/framecue-source.png")
                    )
                assert graph["13"]["inputs"]["sampler_name"] == "lcm"
                assert all(png_size(z.read(f)) == [480, 640] for f in expected)
                assert set(z.namelist()) == set(expected) | {"workflow.json"}
                names = {
                    "input/" + v["inputs"]["image"]
                    for v in graph.values()
                    if v["class_type"] == "LoadImage"
                }
                assert names == set(expected)
                print("workflow inputs", sorted(names))
                return graph

        def run():
            with p.expect_response(lambda r: r.url.endswith("/api/comfy/run")) as res:
                p.locator("#create").click()
            assert res.value.ok, res.value.text()
            expect(p.locator("#stop")).to_be_enabled()
            click("close")
            click("local")
            expect(p.locator("#progress")).to_be_visible()

        try:
            click("local")
            p.locator("#config").wait_for()
            assert "Realistic_Vision" in field("checkpoint").input_value()
            assert all(field(name).input_value() for name in ("vae", "lora", "control"))
            assert field("steps").input_value() == "6"
            assert field("cfg").input_value() == "1.5"
            assert p.locator("#pos").input_value()
            p.locator("#config summary").click()
            field("seed").fill("741925")
            p.locator("#config summary").click()
            assert field("source").input_value() == "image"
            check_bundle(["input/framecue-source.png", "input/framecue-guide.png"])
            field("source").select_option("text")
            control = field("control").input_value()
            field("control").select_option("")
            plain = loads(export().read_text())
            assert not any(node["class_type"] == "LoadImage" for node in plain.values())
            field("control").select_option(control)
            graph = check_bundle(["input/framecue-guide.png"])
            assert graph["13"]["inputs"]["seed"] == 741925
            if not live:
                field("checkpoint").select_option("sdxl_mock.safetensors")
                assert not any(
                    field(x).input_value() for x in ("control", "lora", "vae")
                )
                field("checkpoint").select_option(
                    "Realistic_Vision_V6.0_NV_B1_fp16.safetensors"
                )
                run()
                p.locator("#stop").click()
                expect(p.locator("#progress")).to_contain_text("取消")
                click("close")
                click("local")
                p.locator("#config").wait_for()
            if live and "image" in argv[2:]:
                field("source").select_option("image")
            started = monotonic()
            run()
            if not live:
                assert len(p.request.get(origin + "/submitted").json()) == 2
                p.request.get(origin + "/finish")
            p.wait_for_function(
                "() => document.querySelector('img.result')?.complete || document.querySelector('#stop')?.hidden",
                timeout=480000,
            )
            assert p.locator("img.result").count(), p.locator("#modal").inner_text()[
                :200
            ]
            with p.expect_download() as result:
                p.locator("#modal a[download]").click()
            output = Path(result.value.path()).read_bytes()
            assert png_size(output) == [480, 640]
            if live:
                (out / "core-live.png").write_bytes(output)
            print(
                "ComfyUI via built client",
                "live" if live else "transport fixture",
                len(output),
                "bytes",
                round(monotonic() - started, 1),
                "s",
            )
            assert not errors, errors
        except Exception:
            print(
                "client diagnostics",
                p.locator("#modal").inner_text()[:250],
                p.locator("#snack").text_content()[:120],
                errors,
            )
            p.screenshot(path=out / "test-comfy-error.png")
            raise
        finally:
            b.close()
finally:
    if server:
        server.terminate()
        server.wait(timeout=8)
