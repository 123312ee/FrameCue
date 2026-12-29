"""Serve only the unchanged single HTML file, on an ephemeral loopback port."""

from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from shutil import copyfileobj
from threading import Thread


@contextmanager
def single_file(path):
    class FileOnly(BaseHTTPRequestHandler):
        def do_GET(self):
            if self.path != "/":
                self.send_error(404)
                return
            with path.open("rb") as source:
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(path.stat().st_size))
                self.end_headers()
                copyfileobj(source, self.wfile)

        def log_message(self, *_):
            pass

    with ThreadingHTTPServer(("127.0.0.1", 0), FileOnly) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f"http://127.0.0.1:{server.server_port}/"
        finally:
            server.shutdown()
            thread.join()


def check(page, url):
    page.set_default_timeout(30000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)[:130]))
    page.on(
        "request",
        lambda r: (
            errors.append(r.url[:100])
            if r.url.startswith("http") and r.url != url
            else None
        ),
    )
    page.goto(url)
    page.locator("#image canvas").wait_for()
    assert "22 岁" in page.locator("#promptBody").inner_text()
    page.locator('#tabs [data-act="zone:outfit"]').click()
    page.locator('[data-act="pick:0"]').click()
    assert "码头翻边" in page.locator("#promptBody").inner_text()
    page.locator('#tabs [data-act="zone:pose"]').click()
    page.locator("[data-key=target]").select_option("multi")
    page.locator('[data-act="region:face"]').click()
    page.locator('[data-act="pick:1"]').click()
    assert page.locator(".region-picks [aria-pressed=true]").count() == 3
    page.locator('[data-act="gate"]').click()
    page.locator('[data-act="enter"]').click()
    page.wait_for_function("() => document.querySelector('#image canvas')?.width > 0")
    assert "文胸" in page.locator("#promptBody").inner_text()
    page.locator('[data-act="gate"]').click()
    page.locator('[data-act="import"]').click()
    with page.expect_file_chooser() as pick:
        page.locator('[data-act="file:image"]').click()
    pick.value.set_files(str(Path(__file__).resolve().parents[1] / "assets/coast.png"))
    page.locator("#observed").wait_for()
    if page.evaluate("!!document.createElement('canvas').getContext('webgl2')"):
        assert "个关节" in page.locator("#comparison").inner_text()
    else:
        assert "已提取画幅和色调" in page.locator("#modal").inner_text()
        assert "主要色调" in page.locator("#observed").input_value()
    page.locator("#observed").fill("测试画面的天空与水面")
    page.locator("[data-act=applyPhoto]").click()
    assert "天空与水面" in page.locator("#promptBody").inner_text()
    assert not errors, errors
    page.close()


if __name__ == "__main__":
    from pathlib import Path
    from shutil import which
    import sys
    from playwright.sync_api import sync_playwright

    path = Path(sys.argv[1] if len(sys.argv) > 1 else "FrameCue.html").resolve()
    with sync_playwright() as w, single_file(path) as origin:
        b = (
            w.firefox.launch()
            if "--firefox" in sys.argv
            else w.chromium.launch(
                executable_path=which("chromium"), args=["--disable-dev-shm-usage"]
            )
        )
        for addr in [origin] if "--loopback" in sys.argv else [path.as_uri(), origin]:
            check(b.new_page(viewport={"width": 1280, "height": 800}), addr)
            print(
                "Standalone clothing, multi, gate, local analysis OK",
                addr.split(":")[0],
            )
        b.close()
