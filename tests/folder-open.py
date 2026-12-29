"""Open a local public folder build. Exercise incomplete extraction, retry and deep links."""

import argparse
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from urllib.parse import urlsplit
from zipfile import ZipFile

from playwright.sync_api import expect, sync_playwright


class Silent(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


@contextmanager
def entry(folder, loopback):
    if not loopback:
        yield (folder / "FrameCue.html").as_uri()
        return
    handler = partial(Silent, directory=str(folder))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f"http://127.0.0.1:{server.server_port}/FrameCue.html"
        finally:
            server.shutdown()
            thread.join()


def exercise(browser, url, missing):
    page = browser.new_page(viewport={"width": 320, "height": 640}, locale="zh-CN")
    page.set_default_timeout(25000)
    violations = []
    page.on("pageerror", lambda exc: violations.append(str(exc)[:120]))

    def block_outside(route):
        dest = urlsplit(route.request.url)
        if route.request.method == "GET" and dest[:2] == urlsplit(url)[:2]:
            route.continue_()
        else:
            violations.append(dest.netloc)
            route.abort()

    for scheme in ("http", "https"):
        page.route(scheme + "://**/*", block_outside)
    moved = missing.with_suffix(".absent")
    missing.rename(moved)
    page.goto(url + "#look=007", wait_until="domcontentloaded")
    expect(page.locator("#folder-message")).to_contain_text("完整解压", timeout=15000)
    expect(page.locator("#folder-progress")).to_be_hidden()
    expect(page.locator("#app #top")).to_have_count(0)
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    moved.rename(missing)
    page.get_by_role("button", name="重新读取").click()
    expect(page.locator("dialog h2")).to_contain_text("松石双排扣西装", timeout=30000)
    page.get_by_role("button", name="采用搭配").click()
    expect(page.locator("#label")).to_contain_text("参考样片")
    page.locator("#image canvas").wait_for()
    page.locator("[data-act=save]").click()
    assert "#007" in page.locator("#title").input_value()
    page.locator("[data-act=close]").click()
    page.locator("[data-act=gate]").click()
    page.locator("[data-act=enter]").click()
    expect(page.locator("#promptBody")).to_contain_text("文胸")
    expect(page.locator("#label")).to_contain_text("3D")
    page.wait_for_function("() => document.querySelector('#image canvas')?.width > 0")
    assert not violations, violations
    page.context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument(
        "--browser", default="firefox", choices=("firefox", "chromium", "webkit")
    )
    parser.add_argument("--executable")
    parser.add_argument("--loopback", action="store_true")
    args = parser.parse_args()
    with (
        TemporaryDirectory(prefix="镜语 检查 ") as tmp,
        ZipFile(args.archive) as archive,
    ):
        assert all(
            path.startswith("FrameCue-Quick/") and ".." not in path and "\\" not in path
            for path in archive.namelist()
        )
        archive.extractall(tmp)
        folder = Path(tmp) / "FrameCue-Quick"
        missing = next((folder / "FrameCue-data").glob("part-1-*.js"))
        with sync_playwright() as pw, entry(folder, args.loopback) as url:
            browser = getattr(pw, args.browser).launch(executable_path=args.executable)
            try:
                exercise(browser, url, missing)
                print(
                    args.browser,
                    "Missing part, recovery, exact selection and offline boundaries OK",
                )
            finally:
                browser.close()


if __name__ == "__main__":
    main()
