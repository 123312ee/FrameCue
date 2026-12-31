"""Offline 2.0 → 2.1 update tests using only tiny synthetic files and the public scripts."""

import hashlib
import importlib.util
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from zipfile import ZipFile

SOURCE = Path(__file__).resolve().parents[1]
HTML = b'<link href="./app.css"><script src="./app.js"></script>'
JS = b'const path = "./assets/portraits/"'
PREFIX = "service/dist/core/portraits/"


def sha(data):
    return hashlib.sha256(data).hexdigest()


def put(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)


class PortableUpgrade(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        folder = Path(tmp.name).resolve()
        spec = importlib.util.spec_from_file_location(
            "portable", SOURCE / "desktop/build-portable.py"
        )
        app = self.app = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(app)
        self.base = folder / "旧版 2.0"
        self.zip = folder / "upgrade.zip"
        root = app.ROOT = folder / "fixture"
        dist = self.dist = root / "dist"
        app.browser_bundle = lambda: JS
        for name in (
            "desktop/launch.mjs",
            "tools/serve.mjs",
            "tools/writer.mjs",
            "tools/comfy-server.mjs",
            "tools/comfy-flow.mjs",
            "tools/gpu-monitor.mjs",
            "LICENSE",
            "NOTICE.md",
            "licenses/Apache-2.0.txt",
            "licenses/Lucide.txt",
            "licenses/Fflate.txt",
            "licenses/Three.txt",
        ):
            put(root / name, (SOURCE / name).read_bytes())
        for name in (
            "Full.cmd",
            "Start.cmd",
            "runtime/node.exe",
            "components.mjs",
            "binaries.json",
            "service/dist/index.html",
            "service/dist/app.js",
            "service/dist/app.css",
            "service/tools/collection-files.mjs",
            "service/renderer/models.lock.json",
            "service/dist/assets/portraits/index.jsonl",
            "service/collection/local.jpg",
            "weights/local.gguf",
            ".env",
        ):
            put(self.base / name, b"old installation")
        put(root / "src/index.html", HTML)
        put(dist / "index.html", HTML)
        put(root / "src/style.css", b"style")
        put(dist / "app.css", b"style")
        put(dist / "app.js", JS)
        for stem in app.CORE_ART:
            for directory in (root, dist):
                put(directory / "assets" / (stem + ".webp"), stem.encode())
        put(dist / "vision/matte.tflite", b"matte")
        app.MATTE = sha(b"matte")
        photos = dist / "assets/portraits"
        put(photos / "ATTRIBUTION.md", b"per-file credits")
        app.PORTRAIT_CREDITS = sha(b"per-file credits")
        index = []
        files = {
            "original": "original.jpg",
            "action": "action_zh.txt",
            "keypoints": "keypoints.json",
            "cutout": "cutout.png",
            "skeleton": "skeleton.png",
        }
        for n in range(24):
            row = {"status": "accepted", "files": {}, "checksums": {}, "bytes": {}}
            for key, name in files.items():
                path = f"series/FC{n:02d}/{name}"
                put(photos / path, path.encode())
                row["files"][key] = path
                row["checksums"][key] = sha(path.encode())
                row["bytes"][key] = len(path)
            index.append(json.dumps(row) + "\n")
        data = "".join(index).encode()
        put(photos / "index.jsonl", data)
        app.PORTRAIT_INDEX = sha(data)

    def test_only_new_public_files_and_reproducible_bytes(self):
        for name in (
            ".env",
            "assets/fig-user.webp",
            "assets/evening-private.webp",
            "assets/secret-core.webp",
            "assets/portraits/candidates.csv",
            "assets/portraits/series/FC00/my-note.txt",
            "weights/model.gguf",
            "vision/extra.tflite",
            "private/secret.png",
        ):
            put(self.dist / name, b"not for distribution")
        old = {p: p.read_bytes() for p in self.base.rglob("*") if p.is_file()}
        self.app.core_zip(self.zip, self.base)
        other = self.zip.with_name("second.zip")
        os.utime(self.dist / "app.js", (1700000000, 1700000000))
        self.app.core_zip(other)
        self.assertEqual(self.zip.read_bytes(), other.read_bytes())
        with ZipFile(self.zip) as archive:
            names = archive.namelist()
            self.assertIsNone(archive.testzip())
            self.assertEqual(len(names), len(set(n.casefold() for n in names)))
            three = "service/dist/core/licenses/Three.txt"
            self.assertEqual(len([name for name in names if name != three]), 170)
            self.assertEqual(archive.read(three), (SOURCE / "licenses/Three.txt").read_bytes())
            self.assertIn("service/tools/gpu-monitor-core.mjs", names)
            for command in ("Monitor-GPU", "Compare-GPU"):
                body = archive.read(f"Core-{command}.cmd")
                self.assertIn(b"gpu-monitor-core.mjs", body)
                self.assertEqual(b"--join" in body, command == "Compare-GPU")
            self.assertIn(b'"launch-core.mjs" verify --core\r\n', archive.read("Core-Verify.cmd"))
            self.assertEqual(sum(n.startswith(PREFIX) for n in names), 122)
            self.assertEqual(sum(n.endswith(".webp") for n in names), 24)
            self.assertEqual(
                archive.read(PREFIX + "ATTRIBUTION.md"), b"per-file credits"
            )
            self.assertIn(
                b"core/portraits/ATTRIBUTION.md",
                archive.read("service/dist/Core-NOTICE.md"),
            )
            self.assertIn(
                b"Apache License",
                archive.read("service/dist/core/licenses/Apache-2.0.txt"),
            )
            self.assertIn(b"./core.js", archive.read("service/dist/core.html"))
            self.assertIn(b"./core.css", archive.read("service/dist/core.html"))
            self.assertIn(b"./core/portraits/", archive.read("service/dist/core.js"))
            self.assertIn(
                b"./comfy-server-core.mjs", archive.read("service/tools/serve-core.mjs")
            )
            self.assertIn(
                b"./comfy-flow-core.mjs",
                archive.read("service/tools/comfy-server-core.mjs"),
            )
            self.assertIn(
                b"./writer-core.mjs", archive.read("service/tools/serve-core.mjs")
            )
            self.assertIn(
                b'"launch-core.mjs" studio --core\r\n', archive.read("Core-Start.cmd")
            )
            for name in names:
                self.assertFalse((self.base / name).exists())
                self.assertNotIn(b"not for distribution", archive.read(name))
            archive.extractall(self.base)
        self.assertEqual(old, {p: p.read_bytes() for p in old})

    def test_refuse_modified_or_private_build_without_leaving_a_partial_zip(self):
        for name in (
            "index.html",
            "app.js",
            "app.css",
            "vision/matte.tflite",
            "assets/evening-looks.webp",
            "assets/portraits/index.jsonl",
            "assets/portraits/ATTRIBUTION.md",
            "assets/portraits/series/FC23/action_zh.txt",
            "assets/portraits/series/FC23/original.jpg",
        ):
            with self.subTest(name=name):
                path = self.dist / name
                before = path.read_bytes()
                path.write_bytes(before + b"private content")
                with self.assertRaises(ValueError):
                    self.app.core_zip(self.zip)
                self.assertFalse(self.zip.exists())
                path.write_bytes(before)
        put(self.dist / "photo-credits.txt", b"private")
        with self.assertRaises(ValueError):
            self.app.core_zip(self.zip)
        self.assertFalse(self.zip.exists())

    def test_never_replace_an_archive_or_old_installation(self):
        existing = self.base / "Core-Start.cmd"
        put(existing, b"my customization")
        with self.assertRaisesRegex(ValueError, "overwrite"):
            self.app.core_zip(self.zip, self.base)
        self.assertFalse(self.zip.exists())
        self.assertEqual(existing.read_bytes(), b"my customization")
        with self.assertRaisesRegex(ValueError, "prerequisite"):
            self.app.core_zip(self.zip, self.base / "runtime")
        put(self.base / "service/dist/app.js", b"")
        with self.assertRaisesRegex(ValueError, "prerequisite"):
            self.app.core_zip(self.zip, self.base)
        put(self.zip, b"previous release")
        with self.assertRaises(FileExistsError):
            self.app.core_zip(self.zip)
        self.assertEqual(self.zip.read_bytes(), b"previous release")

    def test_refuse_linked_includes_even_if_contents_match(self):
        file = self.dist / "assets/portraits/series/FC00/original.jpg"
        moved = self.base / "not-public.jpg"
        file.rename(moved)
        try:
            file.symlink_to(moved)
        except OSError:
            self.skipTest("Symlinks are unavailable on this system")
        with self.assertRaisesRegex(ValueError, "ordinary public build file"):
            self.app.core_zip(self.zip)
        self.assertFalse(self.zip.exists())
        target = self.base / "missing.zip"
        self.zip.symlink_to(target)
        with self.assertRaises(FileExistsError):
            self.app.core_zip(self.zip)
        self.assertFalse(target.exists())


if __name__ == "__main__":
    unittest.main()
