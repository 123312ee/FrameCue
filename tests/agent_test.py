"""Offline contract checks for the optional, explicitly invoked Codex skill.

Run from the repository root. The submission step is fully mocked. No real credential,
API request, downloaded file, or user home directory is used.
"""

from contextlib import redirect_stdout
from io import BytesIO, StringIO
import json
import os
from pathlib import Path
import struct
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
import zlib

ROOT = Path(__file__).resolve().parents[1]
source = (ROOT / "integrations/framecue-image/SKILL.md").read_text(encoding="utf-8")
snippet = source.split(chr(96) * 3 + "python\n", 1)[1].split(chr(96) * 3, 1)[0]
definitions, split, body = snippet.partition('\nphase = "')
assert split
run_once = compile(split + body, "<offline-skill-test>", "exec")
task = {"model": "qwen-image-3.0-pro", "size": "960*1280", "prompt": "海边的白帆。"}
url = "https://dashscope-result-bj.oss-cn-beijing.aliyuncs.com/example.png?Expires=0&Signature=dummy"
dummy = "sk-" + "sp-" + "offline_fixture"


def png():
    def chunk(name, payload):
        return (
            struct.pack(">I", len(payload))
            + name
            + payload
            + struct.pack(">I", zlib.crc32(name + payload))
        )

    header = struct.pack(">IIBBBBB", 960, 1280, 8, 0, 0, 0, 0)
    packed = zlib.compress(bytes(961 * 1280))
    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", header)
        + chunk(b"IDAT", packed)
        + chunk(b"IEND", b"")
    )


def reply(address=url, reason="stop"):
    return json.dumps(
        {
            "output": {
                "choices": [
                    {
                        "finish_reason": reason,
                        "message": {"content": [{"image": address}]},
                    }
                ]
            }
        }
    ).encode()


class AgentContract(unittest.TestCase):
    def setUp(self):
        self.scope = {}
        exec(compile(definitions, "<offline-skill-defs>", "exec"), self.scope)

    def test_one_text_only_request(self):
        content = self.scope["validate"](BytesIO(json.dumps(task).encode()))
        self.assertEqual(
            json.loads(content),
            {
                "model": task["model"],
                "parameters": {"n": 1, "size": task["size"]},
                "input": {
                    "messages": [
                        {"role": "user", "content": [{"text": task["prompt"]}]}
                    ]
                },
            },
        )
        self.assertEqual(self.scope["API"], "token-plan.cn-beijing.maas.aliyuncs.com")
        self.assertEqual(
            self.scope["PATH"], "/api/v1/services/aigc/multimodal-generation/generation"
        )

    def test_reject_unapproved_input(self):
        for obj in (
            [task],
            {**task, "count": 2},
            {**task, "prompt": dummy},
            {**task, "size": "1*1"},
            {**task, "model": "other"},
            {**task, "prompt": "\u202e"},
            {**task, "prompt": "a" * 4001},
        ):
            with self.assertRaises(ValueError):
                self.scope["validate"](BytesIO(json.dumps(obj).encode()))
        with self.assertRaises(ValueError):
            self.scope["validate"](BytesIO(b'{"model":"x","model":"x"}'))

    def test_refuse_untrusted_or_filtered_result(self):
        def unexpected_request(*args, **kwargs):
            self.fail("Invalid reply must not reach the download step")

        self.scope["request"] = unexpected_request
        for data in [
            reply(reason="content_filter"),
            reply("http://localhost/"),
            reply(url.replace("aliyuncs.com", "aliyuncs.com.invalid")),
            reply(url.replace("https://", "https://user@")),
        ]:
            with self.assertRaises(ValueError):
                self.scope["download"](data)

    def test_local_png_checks(self):
        picture = png()
        self.assertEqual(self.scope["png_size"](picture), (960, 1280))
        for data in (
            picture[:-4],
            picture + b"extra",
            picture[:42] + b"X" + picture[43:],
        ):
            with self.assertRaises((ValueError, struct.error)):
                self.scope["png_size"](data)

    @unittest.skipUnless(
        os.name == "posix", "The optional skill uses POSIX directory permissions."
    )
    def test_variable_names_isolation_and_one_submission(self):
        original = os.fdopen
        payload = json.dumps(task).encode()

        def fake_open(fd, mode):
            if fd == 3 and mode == "rb":
                return BytesIO(payload)
            return original(fd, mode)

        primary, alias = "QWEN_TOKEN_PLAN_API_KEY", "QWEN_TOKEN_PLAN_APIKEY"
        for bindings, ok in [
            ({primary: dummy}, True),
            ({alias: dummy}, True),
            ({primary: dummy, alias: dummy}, True),
            ({primary: dummy, alias: dummy + "2"}, False),
            ({alias: "ordinary-key"}, False),
            ({}, False),
        ]:
            with (
                self.subTest(names=list(bindings), success=ok),
                TemporaryDirectory() as d,
            ):
                calls, out = [], StringIO()

                def fake_request(host, path, content=None, token=None):
                    calls.append((host, path, content is not None, token))
                    return reply() if content else png()

                code = {}
                # Re-bind download in this execution scope so both transport
                # steps are mocked, even on a machine with an active plan.
                exec(compile(definitions, "<offline-skill>", "exec"), code)
                code.update(
                    request=fake_request,
                    destination=lambda: os.open(d, os.O_RDONLY | os.O_DIRECTORY),
                )
                with (
                    patch.dict(os.environ, bindings, clear=True),
                    patch.object(os, "fdopen", fake_open),
                    patch(
                        "socket.getaddrinfo", side_effect=AssertionError("no network")
                    ),
                    redirect_stdout(out),
                ):
                    if ok:
                        exec(run_once, code)
                    else:
                        with self.assertRaises(SystemExit) as stop:
                            exec(run_once, code)
                        self.assertNotIn(dummy, str(stop.exception))
                self.assertNotIn(dummy, out.getvalue())
                self.assertNotIn("Signature", out.getvalue())
                files = list(Path(d).iterdir())
                self.assertEqual(len(files), int(ok))
                self.assertEqual(len(calls), 2 if ok else 0)
                if ok:
                    self.assertEqual(calls[0], (code["API"], code["PATH"], True, dummy))
                    self.assertEqual(calls[1][2:], (False, None))
                    self.assertEqual(files[0].read_bytes(), png())
                    self.assertEqual(files[0].stat().st_mode & 0o777, 0o600)


if __name__ == "__main__":
    unittest.main()
