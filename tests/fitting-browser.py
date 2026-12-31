"""Chromium acceptance for the editing path. Pass a local site and an empty QA directory.
Use --baseline on the pre-fix build to collect expected failures without changing it.
"""

from pathlib import Path
import hashlib
import json
import math
import os
import platform
import sys
import zipfile
from playwright.sync_api import sync_playwright, expect

base, folder = sys.argv[1:3]
out = Path(folder)
old = "--baseline" in sys.argv
out.mkdir(exist_ok=True, parents=True)
errors, external = [], []
findings = {}


def save():
    (out / "checks.json").write_text(
        json.dumps(dict(findings, errors=errors, external=external), indent=2, ensure_ascii=False)
    )


def start(b, link="", mobile=False):
    p = b.new_page(
        viewport={"width": 390, "height": 844} if mobile else {"width": 1440, "height": 900},
        device_scale_factor=1,
        is_mobile=mobile,
        has_touch=mobile,
        accept_downloads=True,
    )
    p.on("pageerror", lambda exc: errors.append(str(exc)))
    p.on(
        "request",
        lambda r: external.append(r.url)
        if r.url.startswith(("http://", "https://"))
        and not r.url.startswith(base.split("#")[0].rstrip("/"))
        else None,
    )
    p.set_default_timeout(25000)
    p.goto(base + link)
    p.locator("#image canvas").wait_for()
    return p


def act(p, name):
    p.locator(f'[data-act="{name}"]:visible').first.click()


def gallery(p, key):
    p.locator(f'[data-t="{key}"]:visible').first.click()


def form(p, key, v):
    p.locator(f'[data-key="{key}"]:visible').first.select_option(str(v))


def state(p):
    return json.loads(p.evaluate("localStorage.getItem('framecue.core.v1.draft')"))["items"][0]


def snap(p, name):
    p.mouse.move(4, 4)
    p.evaluate("document.fonts.ready")
    p.wait_for_timeout(350)
    p.screenshot(path=out / (name + ".jpg"), quality=94, animations="disabled")


def draw(p, fn):
    p.evaluate('window.oldCanvas=document.querySelector("#image canvas")')
    fn()
    p.wait_for_function(
        'document.querySelector("#image canvas") && document.querySelector("#image canvas")!==window.oldCanvas'
    )


def camera(p, **new):
    act(p, "camera")
    vals = p.locator("[data-lens]").evaluate_all(
        "(xs)=>Object.fromEntries(xs.map(n=>[n.dataset.lens, +n.value]))"
    )
    if new:
        for k, x in new.items():
            p.locator(f'[data-lens="{k}"]').evaluate(
                '(input,x)=>{input.value=x; input.dispatchEvent(new Event("input",{bubbles:true}))}', x
            )
        draw(p, lambda: act(p, "lens"))
    else:
        act(p, "close")
    return vals


def controls(p, key="joints"):
    act(p, "export")
    with p.expect_download(timeout=45000) as dl:
        act(p, "download:" + key)
    buf = Path(dl.value.path()).read_bytes()
    if p.locator("dialog:visible").count():
        act(p, "close")
    return json.loads(buf) if key in ["recipe", "joints"] else buf


def compare_pose(doc):
    raw = doc["people"][0]["pose_keypoints_2d"]
    res = {}
    for name, k in zip(["RShoulder", "RWrist", "LShoulder", "LWrist"], [2, 4, 5, 7]):
        u, v, c = raw[3 * k : 3 * k + 3]
        res[name] = (
            [round(u / doc["canvas_width"], 6), round(v / doc["canvas_height"], 6), c]
            if c
            else [None, None, 0]
        )
    return res


def delta(a, b):
    scores = []
    for key in a:
        x, y, c = a[key]
        i, j, f = b[key]
        if bool(c) != bool(f):
            return 1
        if c:
            scores.append(math.hypot(x - i, y - j))
    assert scores
    return max(scores)


def rendered_hashes(p):
    return {k: hashlib.sha256(controls(p, k)).hexdigest() for k in ("depth", "png")}


def shot413(b):
    p = start(b)
    act(p, "book")
    p.locator("#find").fill("#413")
    draw(p, lambda: act(p, "look:412"))
    snap(p, "413-reference")
    before = camera(p)
    snap(p, "413-model")
    xyz = controls(p)
    initial = rendered_hashes(p)
    act(p, "mode:photo")
    p.wait_for_timeout(180)
    act(p, "edit")
    val = p.locator("#positive").input_value()
    draw(p, lambda: act(p, "applyText"))
    snap(p, "413-save")
    label = p.locator("#label").inner_text()
    same = camera(p)
    xyz2 = controls(p)
    snap(p, "413-after")
    saved = rendered_hashes(p)
    act(p, "undo")
    act(p, "edit")
    p.locator("#positive").fill(val + "！")
    draw(p, lambda: act(p, "applyText"))
    punct = camera(p)
    snap(p, "413-punctuation")
    punct_hashes = rendered_hashes(p)
    xyz3 = controls(p)
    assert state(p)["recipe"]["edit"]["positive"] == val + "！"
    draw(p, lambda: act(p, "undo"))
    undo = camera(p)
    draw(p, lambda: act(p, "redo"))
    redo = camera(p)
    act(p, "save")
    p.locator("#title").fill("复核 413")
    act(p, "saveNow")
    p.reload()
    p.locator("#image canvas").wait_for()
    load = camera(p)
    act(p, "saved")
    act(p, "open:0")
    reopen = camera(p)
    act(p, "zone:outfit")
    act(p, "sub:piece")
    draw(p, lambda: act(p, "pick:0"))
    change = camera(p)
    camera(p, yaw=27, pitch=-3, zoom=118)
    custom = camera(p)
    act(p, "edit")
    draw(p, lambda: act(p, "applyText"))
    kept = camera(p)
    findings["413"] = dict(
        before=before,
        save=same,
        after=punct,
        undo=undo,
        redo=redo,
        reload=load,
        reopen=reopen,
        change=change,
        custom=custom,
        kept=kept,
        sameJoints=xyz == xyz2 == xyz3,
        hashes=dict(initial=initial, saved=saved, punctuation=punct_hashes),
        label=label,
    )
    print("413", findings["413"], flush=True)
    save()
    if not old:
        assert before["yaw"] == -38 and before["pitch"] == 5
        assert (
            same == before == punct == undo == redo == load == reopen == change
            and custom == kept
            and xyz == xyz2 == xyz3
            and initial == saved == punct_hashes
        )
    p.close()


def templates(b):
    for n in ["D0001", "N0011"]:
        p = start(b, "#template=" + n)
        if n[0] == "N":
            p.locator('[data-act^="enter:"]').first.click()
        expect(p.locator(".tkicker")).to_contain_text(n, timeout=20000)
        p.locator(".tdiagram canvas").wait_for()
        snap(p, n + "-list")
        with p.expect_download(timeout=25000) as dl:
            gallery(p, "posezip")
        with zipfile.ZipFile(dl.value.path()) as z:
            reference = json.loads(z.read("openpose.json"))
        draw(p, lambda: gallery(p, "all"))
        snap(p, n + "-applied")
        act(p, "mode:bones")
        after = controls(p)
        snap(p, n + "-bones")
        act(p, "save")
        act(p, "saveNow")
        act(p, "saved")
        act(p, "open:0")
        replay = controls(p)
        s, t, u = map(compare_pose, [reference, after, replay])
        findings[n] = dict(guide=s, applied=t, saved=u, delta=delta(s, t))
        print(n, findings[n], flush=True)
        save()
        if not old:
            assert delta(s, t) <= 0.005 and u == t
        p.close()


def looks(b):
    p = start(b)
    snap(p, "001-first")
    act(p, "lock:face")
    draw(p, lambda: act(p, "mode:model"))
    snap(p, "001-half")
    draw(p, lambda: form(p, "part:frame", 3))
    snap(p, "001-close")
    draw(p, lambda: act(p, "undo"))
    act(p, "zone:outfit")
    act(p, "sub:piece")
    draw(p, lambda: act(p, "pick:2"))
    snap(p, "001-top")
    recipe = state(p)["recipe"]
    act(p, "zone:pose")
    draw(p, lambda: act(p, "pick:1"))
    snap(p, "001-pose")
    pose = state(p)["recipe"]
    assert pose["closet"] == recipe["closet"]
    if not old:
        assert pose["parts"]["frame"] == recipe["parts"]["frame"]
        assert pose["parts"]["angle"] == recipe["parts"]["angle"]
        # A new pose no longer jumps from half to full. For the photograph
        # pair explicitly set the old full-length crop before rotating.
        draw(p, lambda: form(p, "part:frame", 1))
    camera(p, yaw=58, pitch=4)
    snap(p, "001-turn")
    findings["001"] = dict(
        top=recipe["closet"]["pieces"]["top"]["id"],
        face=recipe["parts"]["face"],
        pose=pose["custom"].get("pose", {}).get("code"),
        lens=camera(p),
    )
    assert state(p)["recipe"]["parts"]["face"] == recipe["parts"]["face"]
    act(p, "undo")
    act(p, "save")
    act(p, "saveNow")
    p.close()
    p = start(b, mobile=True)
    act(p, "focus")
    snap(p, "mobile-zoom")
    p.close()
    save()


if __name__ == "__main__":
    with sync_playwright() as pw:
        b = pw.chromium.launch(
            executable_path=os.environ.get("CHROME", "/usr/bin/chromium"),
            args=["--disable-dev-shm-usage"],
        )
        findings.update(
            browser=b.version, system=platform.platform(), viewport="1440×900, 390×844 DPR 1"
        )
        try:
            for key, fn in [("413", shot413), ("templates", templates), ("looks", looks)]:
                if len(sys.argv) < 5 or key in sys.argv[4:]:
                    fn(b)
            assert not errors and not external
        finally:
            for ctx in b.contexts:
                for page in ctx.pages:
                    page.screenshot(path=out / "error.jpg")
            save()
            b.close()
