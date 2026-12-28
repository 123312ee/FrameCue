"""Offline renderer checks. Run from the project root with python tests/renderer_test.py."""

import contextlib
import hashlib
import io
import json
from pathlib import Path
import re
import struct
import sys
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch

if __name__ == "__main__" and not __package__:
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from renderer import fetch, train
from renderer.detail import face_window
from renderer.focus import ranges
from renderer import prompt as camera

BOOK = camera.phrases()
RANGES = camera.CAMERA["ranges"]
SUBJECT = "adult East Asian woman aged 22"


def job(**parts):
    return {
        "cards": {
            "face": "A01",
            "hair": "H02",
            "outfit": "T29",
            "pose": None,
            "scene": "R03",
        },
        "parts": {**dict.fromkeys(RANGES, 0), **parts},
        "ratio": 0,
        "pass": "quick",
        "seed": 42,
        "view": "front",
        "headEdit": False,
        "adapt": False,
        "joints": None,
    }


def tokenizer(text, *, verbose, add_special_tokens):
    # Deliberately has no truncation option. This deterministic stand-in tests
    # window boundaries and phrase retention, not the vocabulary of a CLIP model.
    if verbose or add_special_tokens:
        raise AssertionError("Expected raw content tokens")
    return SimpleNamespace(input_ids=re.findall(r"[A-Za-z]+|\d|[^\w\s]", text))


def plan(request, book=BOOK):
    return camera.prompt(request, book, tokenizer)


def ids(prefix, count):
    return {f"{prefix}{n:02d}" for n in range(1, count + 1)}


TRAINING_GARMENTS = ids("W", 48) | ids("T", 48) | ids("V", 32) | ids("L", 16)
REFERENCES = json.loads(
    (camera.ART.parent / "licenses" / "Shisei.json").read_text("utf-8")
)["groups"]


class PublicVocabulary(unittest.TestCase):
    def test_full_public_catalog_and_crop_variants(self):
        # The reference IDs are sparse. Use the source manifest, independent of
        # the caption files, so a missing entry cannot be masked by a duplicate.
        imported = {}
        for prefix, count in (("WC", 238), ("SE", 64), ("QP", 69), ("QU", 27)):
            imported[prefix] = {code for code in REFERENCES if code.startswith(prefix)}
            self.assertEqual(len(imported[prefix]), count, prefix)
        expected = {
            "face": ids("A", 12),
            "hair": ids("H", 12),
            "outfit": TRAINING_GARMENTS | ids("N", 48) | imported["WC"],
            "scene": ids("R", 12) | ids("SC", 40) | imported["SE"],
            "pose": (
                ids("M", 60)
                | ids("I", 36)
                | {f"BM{n:02d}" for n in range(24)}
                | imported["QP"]
                | imported["QU"]
            ),
        }
        for key, prefix in zip(
            ("face", "hair", "outfit", "scene"), ("BF", "BH", "BW", "BS")
        ):
            expected[key].update(f"{prefix}{n}" for n in range(6))
        catalog = json.loads((camera.ART / "studio.json").read_text("utf-8"))["entries"]
        self.assertEqual(len(catalog), sum(map(len, expected.values())))
        for kind, codes in expected.items():
            self.assertEqual({c["code"] for c in catalog if c["kind"] == kind}, codes)
            self.assertEqual(set(BOOK[kind]), codes, kind)
        self.assertEqual(BOOK["outfit"].keys(), BOOK["cuts"].keys())
        self.assertEqual(BOOK["pose"].keys(), BOOK["views"].keys())
        self.assertEqual(
            camera.BACKS.keys(), ids("T", 48) | ids("N", 48) | imported["WC"]
        )
        for code, views in BOOK["views"].items():
            # Only the close gesture may be out of frame.
            self.assertTrue(all(views[:4]), code)
        for kind, options in BOOK.items():
            for code, value in options.items():
                text = value if isinstance(value, str) else " ".join(value)
                self.assertNotRegex(
                    text.lower(),
                    r"\b(?:child|teenager|schoolgirl|underage)\b",
                    f"{kind}/{code}",
                )

    def test_accents_match_the_source_manifest_and_render_in_their_own_slots(self):
        public = json.loads((camera.ART / "accents.json").read_text("utf-8"))
        self.assertEqual(len(public), len(camera.ACCENTS))
        self.assertEqual(
            camera.ACCENTS.keys(), {code for code in REFERENCES if code.startswith("X")}
        )
        for kind, prefix, count in (
            ("accessory", "XC", 43),
            ("light", "XL", 50),
            ("furniture", "XF", 41),
            ("prop", "XT", 32),
        ):
            entries = [r for r in public if r["kind"] == kind]
            self.assertEqual(len(entries), count, kind)
            for row in entries:
                code, cue = row["code"], row["cue"]
                with self.subTest(code=code):
                    self.assertTrue(code.startswith(prefix))
                    self.assertTrue(cue.isascii() and cue.isprintable() and cue.strip())
                    if kind == "light":
                        self.assertIn(row["ambient"], range(RANGES["light"]))
                    if kind in ("furniture", "prop"):
                        self.assertTrue(row["hideClose"])
                    request = {**job(frame=1), "accents": {kind: code}}
                    result = plan(request)
                    self.assertIn(cue, result["text"])
                    self.assertTrue(any(cue in s for s in result["segments"]))
                    portrait = camera.portrait_prompt(request, BOOK)
                    self.assertEqual(
                        cue in portrait,
                        kind in ("light", "accessory") and not row.get("hideClose"),
                    )
                    if kind == "light":
                        self.assertNotIn(camera.LIGHT[0], result["text"])
                    request["parts"]["frame"] = 3
                    self.assertEqual(
                        cue in plan(request)["text"], not row.get("hideClose")
                    )

    def test_translucent_fabrics_retain_a_lining_in_real_garment_descriptions(self):
        translucent = re.compile(
            r"\b(?:mesh|lace|chiffon|tulle|organza|voile|gauze|sheer|transparent|translucent)\b",
            re.I,
        )
        for code, text in BOOK["outfit"].items():
            base, upper, changed_upper = BOOK["cuts"][code]
            rear = camera.BACKS.get(code, [])
            for line in (text, base, upper, changed_upper, *rear):
                if translucent.search(line):
                    self.assertRegex(line, r"\b(?:lined|opaque)\b", code)
            for line in (upper, changed_upper, *rear[1:]):
                self.assertNotRegex(
                    line, r"\b(?:jeans|skirt|trousers|shorts|shoes|pants)\b", code
                )

    def test_optional_dictionary_requires_unambiguous_printable_records(self):
        def load(extra):
            source = Mock()
            source.read_text.return_value = json.dumps(extra)
            return camera.phrases(source)

        for extra in (
            [],
            {"face": None},
            {"hair": []},
            {"unknown": {}},
            {"face": {"A01": "duplicate"}},
            {"hair": {"a" * 43: "long code"}},
            {"scene": {"bad code": "bad"}},
            {"face": {"X": "new\nline"}},
            {"hair": {"X": ""}},
            {"hair": {"X": "   "}},
            {"outfit": {"X": "x" * 141}},
            {"pose": {"X": "missing close crop"}},
            {"views": {"X": ["one", "two"]}},
            {"views": {"X": ["one", "two", "three", "four", " "]}},
            {"cuts": {"X": ["one", None, "three"]}},
        ):
            with self.subTest(extra=extra), self.assertRaises(ValueError):
                load(extra)
        for i in range(5):
            row = ["waist", "medium", "gaze", "full", "close"]
            row[i] = ""
            extra = {"pose": {"Y": ["gesture", "wave"]}, "views": {"Y": row}}
            if i == 4:
                self.assertEqual(load(extra)["views"]["Y"], row)
            else:
                with self.subTest(blank=i), self.assertRaises(ValueError):
                    load(extra)
        book = load(
            {
                "pose": {"X-1": ["folding a scarf", "waving"]},
                "outfit": {"X_2": "linen coat"},
            }
        )
        request = job(frame=1)
        request["cards"].update(pose="X-1", outfit="X_2")
        self.assertFalse(camera.valid(request, BOOK))
        self.assertIn("folding a scarf", plan(request, book)["text"])
        request["parts"]["frame"] = 3
        request["headEdit"] = True
        text = plan(request, book)["text"]
        self.assertIn("waving", text)
        self.assertIn("linen coat", text)
        self.assertIn("looking at camera", text)
        self.assertNotIn("folding a scarf", text)


class RequestContract(unittest.TestCase):
    def test_optional_accents_accept_only_known_ids_of_the_matching_kind(self):
        for choices in (
            None,
            {},
            ["XL001"],
            {"light": None},
            {"light": []},
            {"light": 1},
            {"light": "free text"},
            {"light": "A01"},
            {"light": "XT001"},
            {"light": "XL001", "other": "XC405"},
            {"light": "XL001", "prop": "XT999"},
        ):
            with self.subTest(choices=choices), self.assertRaises(ValueError):
                plan({**job(), "accents": choices})

    def test_exact_fields_and_known_card_kind(self):
        for field in (None, "cards", "parts"):
            request = job()
            target = request if field is None else request[field]
            for key in list(target):
                item = target.pop(key)
                self.assertFalse(camera.valid(request, BOOK), (field, key))
                target[key] = item
            target["note"] = "unrecognized"
            self.assertFalse(camera.valid(request, BOOK))
        for field in job()["cards"]:
            for code in ("unknown", [], None, 1):
                request = job()
                request["cards"][field] = code
                self.assertEqual(
                    camera.valid(request, BOOK), field == "pose" and code is None
                )
        for patch_data in (
            {"cards": []},
            {"parts": None},
            {"view": "left"},
            {"pass": "medium"},
            {"pass": []},
            {"ratio": True},
            {"ratio": -1},
            {"ratio": len(camera.CAMERA["crops"])},
            {"headEdit": 0},
            {"adapt": 1},
            {"seed": True},
            {"seed": 1.0},
            {"seed": -1},
            {"seed": 2**31},
        ):
            with self.subTest(patch=patch_data), self.assertRaises(ValueError):
                plan({**job(), **patch_data})

    def test_index_and_seed_bounds_exclude_boolean_values(self):
        for key, limit in RANGES.items():
            for value in (0, limit - 1):
                self.assertTrue(camera.valid(job(**{key: value}), BOOK))
            for value in (-1, limit, 0.5, False, "1", None):
                self.assertFalse(camera.valid(job(**{key: value}), BOOK), (key, value))
        for seed in (0, 2**31 - 1):
            self.assertTrue(camera.valid({**job(), "seed": seed, "adapt": True}, BOOK))

    def test_manual_joint_count_visibility_and_coordinate_range(self):
        points = [[0, 10000], [4321, 5000], [10000, 0]] + [None] * 15
        guided = {**job(), "joints": points}
        self.assertTrue(camera.valid(guided, BOOK))
        self.assertEqual(plan(guided), plan(job()))
        for invalid in [points[:-1], points + [None], [None] + points[1:]]:
            self.assertFalse(camera.valid({**job(), "joints": invalid}, BOOK))
        for pair in (
            [True, 0],
            [1, 2, 3],
            [1],
            [1.0, 2],
            [-1, 0],
            [1, 10001],
            "xy",
            [],
        ):
            self.assertFalse(
                camera.valid({**job(), "joints": [pair] + points[1:]}, BOOK), pair
            )


class Composition(unittest.TestCase):
    def test_set_dressing_and_bags_stay_out_of_the_face_detail_pass(self):
        request = job(frame=1)
        request["accents"] = {
            "accessory": "XC445",
            "light": "XL001",
            "prop": "XT001",
            "furniture": "XF001",
        }
        result = plan(request)
        portrait = camera.portrait_prompt(request, BOOK)
        for kind, code in request["accents"].items():
            cue = camera.ACCENTS[code]["cue"]
            self.assertIn(cue, result["text"])
            self.assertEqual(cue in portrait, kind == "light")
        self.assertNotIn(camera.LIGHT[0], portrait)
        request["accents"]["accessory"] = "XC405"
        self.assertIn(
            camera.ACCENTS["XC405"]["cue"], camera.portrait_prompt(request, BOOK)
        )

    def test_camera_sizes_pass_steps_and_adult_subject(self):
        for name, mode in camera.CAMERA["passes"].items():
            self.assertEqual(len(mode["sizes"]), len(camera.CAMERA["crops"]))
            for index, ratio in enumerate(camera.CAMERA["crops"]):
                result = plan({**job(), "ratio": index, "pass": name})
                w, h = result["width"], result["height"]
                x, y = map(int, ratio.split(":"))
                self.assertEqual(w * y, h * x)
                self.assertEqual([w, h], mode["sizes"][index])
                self.assertEqual((w % 8, h % 8), (0, 0))
                self.assertEqual(result["steps"], mode["steps"])
        for style in range(RANGES["style"]):
            result = plan(job(style=style))
            self.assertIn(camera.STYLES[style], result["text"])
            self.assertIn(SUBJECT, result["text"])
            for excluded in ("nudity", "child", "teenager"):
                self.assertIn(excluded, result["negative"])
            self.assertEqual("illustration" in result["negative"], style != 4)

    def test_all_public_poses_select_the_visible_gesture_and_preserve_the_gaze(self):
        for code, views in BOOK["views"].items():
            for frame, index in enumerate((0, 3, 1, 4, 1)):
                request = job(frame=frame)
                request["cards"]["pose"] = code
                text = plan(request)["text"]
                if views[index]:
                    self.assertIn(views[index], text, (code, frame))
                else:
                    self.assertNotIn(views[3], text, code)
                self.assertIn(views[2], text, (code, frame))

    def test_head_edit_replaces_closed_gaze_without_discarding_visible_gesture(self):
        request = job(frame=3, head=6, mood=2)
        request["cards"]["pose"] = "M54"
        request["view"] = "hidden"
        original = plan(request)["text"]
        self.assertIn("eyes closed", original)
        self.assertNotIn("laughing", original)
        request.update(headEdit=True, view="front")
        changed = plan(request)["text"]
        self.assertIn("looking left", changed)
        self.assertIn("laughing", changed)
        self.assertNotIn("eyes closed", changed)
        for text in (original, changed):
            self.assertIn("covering both ears", text)

    def test_hidden_close_portrait_omits_gaze_and_face_but_retains_hand_pose(self):
        request = job(frame=3, angle=3, head=6)
        request["cards"]["pose"] = "QU001"
        request.update(view="obscured", headEdit=True)
        hidden = plan(request)["text"]
        self.assertIn(BOOK["views"]["QU001"][4], hidden)
        self.assertIn(BOOK["hair"]["H02"], hidden)
        self.assertNotIn(BOOK["face"]["A01"], hidden)
        self.assertNotIn("looking left", hidden)
        request["parts"]["frame"] = 1
        self.assertFalse(camera.valid(request, BOOK))
        request["parts"]["frame"] = 3
        request["cards"]["pose"] = "QU025"
        request.update(view="hidden", headEdit=False)
        self.assertIn(BOOK["face"]["A01"], plan(request)["text"])
        request.update(headEdit=True)
        request["cards"]["pose"] = "QP049"
        request.update(view="front")
        visible = plan(request)["text"]
        self.assertIn(BOOK["face"]["A01"], visible)
        self.assertIn("looking left", visible)

    def test_back_view_retains_hair_but_omits_face_gaze_and_front_neckline(self):
        request = job(frame=1, head=2, build=3)
        request["cards"].update(pose="M04", outfit="T01")
        request.update(view="back", headEdit=True)
        text = plan(request)["text"]
        self.assertIn("rear view", text)
        self.assertIn(camera.BACKS["T01"][0], text)
        self.assertIn(BOOK["hair"]["H02"], text)
        self.assertNotIn(BOOK["face"]["A01"], text)
        self.assertNotRegex(text, r"looking|smile|V-neck|full bust")
        self.assertIn("rounded hips", text)
        request["cards"]["pose"] = None
        self.assertNotIn("looking right", plan(request)["text"])

    def test_turning_shows_rear_cut_without_losing_the_face(self):
        for frame, index in [(1, 0), (0, 1), (3, 1)]:
            request = job(frame=frame, torso=5)
            request["cards"].update(pose="M19", outfit="T09")
            text = plan(request)["text"]
            self.assertIn(camera.BACKS["T09"][index], text)
            self.assertIn(BOOK["face"]["A01"], text)
            self.assertIn("looking back over shoulder", text)
        fallback = camera.outfit_line(BOOK, "BW0", job(frame=3)["parts"], True)
        self.assertNotIn("scoop", fallback)

    def test_atelier_rear_pairs_and_fallbacks_do_not_end_in_stray_prepositions(self):
        for code in sorted(ids("T", 48)):
            full, upper = camera.BACKS[code]
            for frame, expected in [
                (1, full),
                (2, full),
                (4, full),
                (0, upper),
                (3, upper),
            ]:
                p = job(frame=frame)["parts"]
                front = camera.outfit_line(BOOK, code, p, False)
                self.assertTrue(expected.strip(), code)
                self.assertNotEqual(front, expected, code)
                self.assertEqual(
                    camera.outfit_line(BOOK, code, p, True), expected, code
                )
        # Fallback text may lose a front-only neckline. Don't leave "with" or
        # another connective hanging at the end of a clause.
        dangling = r"\b(?:with|and|over|under|of|the|at|in|beneath|on|from|above|to|a|an)\s*(?:[,;.]|$)"
        for code in BOOK["outfit"]:
            for frame in (1, 3):
                for fabric in (0, 3):
                    p = job(frame=frame, fabric=fabric)["parts"]
                    text = camera.outfit_line(BOOK, code, p, True).lower()
                    self.assertNotRegex(text, dangling, code)
                    self.assertNotRegex(
                        text,
                        r"\b(?:front|sweetheart|plunging|bustier|cowl|v-neck(?:line)?)\b",
                        code,
                    )

    def test_manual_hands_and_props(self):
        def pose(**p):
            return camera.manual_pose(job(**p)["parts"])

        both = pose(left=6, right=7, prop=1)
        self.assertIn("both hands", both)
        self.assertEqual(both.count("white mug"), 1)
        self.assertIn("offering", pose(left=14, prop=1))
        self.assertIn("holding", pose(right=6, prop=8))
        self.assertNotIn("holding", pose(right=6))
        self.assertIn("hand behind back", pose(left=8))
        self.assertIn("hands behind back", pose(left=8, right=8))
        for idx, phrase in [
            (9, "both arms raised"),
            (10, "both arms extended"),
            (11, "hands on knees"),
        ]:
            self.assertIn(phrase, pose(frame=1, left=idx, right=idx))
        for idx in (1, 4, 12, 13):
            close = pose(frame=3, left=idx, right=6, prop=1, legs=8, torso=2)
            self.assertIn(camera.ARMS[idx], close)
            self.assertNotRegex(close, "mug|jogging|leaning")
        for frame in (0, 4):
            self.assertNotIn("knee", pose(frame=frame, left=11))
            self.assertIn("both forearms lowered", pose(frame=frame, left=11, right=11))
        self.assertIn("hand on knee", pose(frame=2, right=11))
        self.assertIn("jogging", pose(frame=1, legs=8))
        self.assertNotIn("jogging", pose(frame=0, legs=8))
        self.assertIn("seated", pose(frame=0, legs=5))

    def test_crop_appropriate_body_footwear_and_hosiery(self):
        for frame in range(RANGES["frame"]):
            text = plan(job(frame=frame, build=3, shoes=1, hosiery=1))["text"]
            self.assertEqual("white sneakers" in text, frame == 1)
            self.assertEqual("black tights" in text, frame in (1, 2))
            self.assertEqual("slim legs" in text, frame == 1)
            self.assertEqual("full bust" in text, frame != 3)
            for build in range(RANGES["build"]):
                p = job(frame=frame, build=build)["parts"]
                for rear in (True, False):
                    body = camera.build_line(p, rear)
                    self.assertEqual(bool(body), frame != 3)
                    if rear:
                        self.assertNotIn("bust", body)
                    if frame != 1:
                        self.assertNotRegex(body, r"legs|hips")
        for hosiery in (8, 9, 10):
            label = camera.SOCKS[hosiery]
            self.assertIn(label, plan(job(frame=1, hosiery=hosiery, shoes=1))["text"])
            for frame, shoes in [(2, 1), (1, 8)]:
                self.assertNotIn(
                    label, plan(job(frame=frame, hosiery=hosiery, shoes=shoes))["text"]
                )

    def test_teal_trial_assigns_colors_per_piece_without_rewriting_training_data(self):
        request = job(frame=1)
        request["cards"].update(outfit="W09", scene="SC05", pose="M01")
        text = plan(request)["text"]
        self.assertIn("teal green blazer, white blouse, matching teal trousers", text)
        self.assertIn("modern atrium, bright glass ceiling, glass railings", text)
        self.assertIn("dark teal pinstriped pantsuit", BOOK["outfit"]["W09"])
        request["parts"]["frame"] = 3
        self.assertNotIn("teal trousers", plan(request)["text"])

    def test_changed_fabric_selects_a_cut_without_stale_material(self):
        for code, original in BOOK["outfit"].items():
            changed, upper, changed_upper = BOOK["cuts"][code]
            for frame in range(RANGES["frame"]):
                cropped = frame in (0, 3)
                for fabric, expected in [
                    (0, upper if cropped else original),
                    (4, changed_upper if cropped else changed),
                ]:
                    p = job(frame=frame, fabric=fabric)["parts"]
                    self.assertEqual(
                        camera.outfit_line(BOOK, code, p, False),
                        expected,
                        (code, frame),
                    )

    def test_each_material_keeps_coverage_when_the_panel_leaves_the_frame(self):
        for frame in range(RANGES["frame"]):
            for fabric in range(RANGES["fabric"]):
                for panel in range(RANGES["panel"]):
                    for cover in range(RANGES["cover"]):
                        p = job(frame=frame, fabric=fabric, panel=panel, cover=cover)[
                            "parts"
                        ]
                        line = camera.material(p, frame in (0, 3))
                        if not (fabric or panel or cover):
                            self.assertEqual(line, "")
                            continue
                        self.assertRegex(line, r"\b(?:lined|opaque)\b", p)
                        if fabric:
                            self.assertIn(camera.FABRIC[fabric], line, p)
                        if frame == 3:
                            self.assertNotIn("side panels", line)
                        if frame in (0, 3):
                            self.assertNotIn("hem", line)
        waist = plan(job(frame=0, fabric=5, panel=2, cover=3))["text"]
        self.assertIn("mesh side panels", waist)
        self.assertIn("opaque", waist)


def words(word, count):
    return " ".join([word] * count)


class CaptionWindows(unittest.TestCase):
    def assert_windows(self, slots, count):
        text, chunks, lengths = camera.segments(slots, tokenizer)
        self.assertEqual(text, ", ".join(filter(bool, slots.values())))
        self.assertEqual(len(chunks), count)
        self.assertEqual(
            lengths,
            [
                len(tokenizer(c, verbose=False, add_special_tokens=False).input_ids)
                for c in chunks
            ],
        )
        self.assertTrue(all(0 < n <= 75 for n in lengths))
        for key, value in slots.items():
            self.assertTrue(any(value in c for c in chunks), key)
            if key in ("style", "subject", "frame", "outfit"):
                self.assertTrue(all(value in c for c in chunks), key)
        return chunks

    def test_exact_75_token_budget_and_first_overflow(self):
        slots = {"face": words("oval", 37), "scene": words("garden", 37)}
        self.assert_windows(slots, 1)
        slots["scene"] += " fence"
        self.assert_windows(slots, 2)

    def test_long_pose_moves_whole_to_the_window_with_room(self):
        pose = words("gesture", 24)
        for slot, kept in (("face", 1), ("scene", 0)):
            slots = {"subject": SUBJECT, slot: words("descriptor", 50), "pose": pose}
            chunks = self.assert_windows(slots, 2)
            self.assertIn(pose, chunks[kept])
            self.assertNotIn("gesture", chunks[1 - kept])

    def test_three_windows_preserve_complete_phrases_or_reject_excess(self):
        slots = {
            "subject": SUBJECT,
            "frame": "full body",
            "style": "phone photo",
            "outfit": "linen coat",
            "face": words("shape", 36),
            "hair": words("waves", 36),
            "scene": words("tree", 36),
        }
        self.assert_windows(slots, 3)
        for extra in ({"light": words("bright", 36)}, {"scene": words("tree", 76)}):
            with self.assertRaises(ValueError):
                camera.segments({**slots, **extra}, tokenizer)

    def test_dense_real_selection_keeps_subject_clothes_pose_and_light(self):
        request = job(
            frame=1,
            style=1,
            head=6,
            build=3,
            left=6,
            right=7,
            prop=1,
            legs=6,
            torso=2,
            hosiery=5,
            shoes=9,
            fabric=4,
            cover=1,
            panel=1,
            light=2,
            angle=1,
        )
        result = plan(request)
        chunks = result["segments"]
        self.assertGreater(len(chunks), 1)
        self.assertEqual(result["omitted"], [])
        self.assertEqual(result["tokens"], sum(result["lengths"]))
        self.assertTrue(all(n <= 75 for n in result["lengths"]))
        for chunk in chunks:
            self.assertIn(SUBJECT, chunk)
            self.assertIn("full body", chunk)
            self.assertIn(BOOK["cuts"]["T29"][0], chunk)
        for phrase in (
            "both hands",
            "white mug",
            "looking left",
            "full bust",
            "polka dot tights",
            "strappy sandals",
            "lined organza sleeves",
            "warm rim light",
            "slightly elevated camera",
        ):
            self.assertIn(phrase, result["text"])
            self.assertTrue(any(phrase in c for c in chunks), phrase)


class OfflineManifests(unittest.TestCase):
    def test_wrong_adapter_files_fail_before_a_pipeline_is_allocated(self):
        from renderer.adapter import FORMAT, check_adapter

        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "garments.safetensors"
            header = json.dumps({"__metadata__": {"format": FORMAT}}).encode()
            good = len(header).to_bytes(8, "little") + header + b"1234"
            path.write_bytes(good)
            check_adapter(path)
            extra = path.with_suffix(".json")
            extra.write_bytes(good)
            with self.assertRaises(ValueError):
                check_adapter(extra)
            for blob in (
                b"",
                good[:-4],
                b"no header" * 30,
                good.replace(FORMAT.encode(), b"wrong".ljust(len(FORMAT))),
                good + bytes(3 * 1024 * 1024),
            ):
                path.write_bytes(blob)
                with self.assertRaises(ValueError):
                    check_adapter(path)

    def test_public_training_sheets_match_locked_hash_dimensions_and_captions(self):
        files = json.loads((fetch.ROOT / "garments.lock.json").read_text("utf-8"))
        expected = {
            "wardrobe.png": "W",
            "evening.png": "V",
            "lounge.png": "L",
            "atelier.png": "T",
        }
        self.assertEqual(
            {name: meta["prefix"] for name, meta in files.items()}, expected
        )
        codes = set()
        for name, meta in files.items():
            with (fetch.ROOT.parent / "assets" / name).open("rb") as sheet:
                header = sheet.read(24)
                self.assertEqual(header[:8], b"\x89PNG\r\n\x1a\n")
                self.assertEqual(
                    struct.unpack(">II", header[16:]), (8 * 360, meta["rows"] * 480)
                )
                sheet.seek(0)
                self.assertEqual(
                    hashlib.file_digest(sheet, "sha256").hexdigest(),
                    meta["sha256"],
                    name,
                )
            codes.update(ids(meta["prefix"], meta["rows"] * 8))
        self.assertEqual(len(codes), 144)
        # The locked adapter corpus stays at the four original sheets. The
        # prompt catalog also includes built-ins, editorial looks and CC0 art.
        self.assertEqual(codes, TRAINING_GARMENTS)
        self.assertTrue(codes <= BOOK["outfit"].keys())

    def test_installer_pins_revisions_and_keeps_both_guards_without_pose(self):
        root = Path("offline")
        core = {p.relative_to(root).as_posix() for p, _, _ in fetch.items(root)}
        all_paths = set()
        for repo in fetch.INDEX:
            self.assertTrue(repo["license"].strip())
            self.assertRegex(repo["revision"], r"^[a-f0-9]{40}$")
        for path, url, meta in fetch.items(root, pose=True):
            self.assertRegex(
                url,
                r"^https://huggingface\.co/[^/]+/[^/]+/resolve/[a-f0-9]{40}/"
                + re.escape(meta["name"])
                + "$",
            )
            self.assertRegex(meta["sha256"], r"^[a-f0-9]{64}$")
            self.assertGreater(meta["size"], 0)
            name = path.relative_to(root).as_posix()
            self.assertNotIn("..", path.parts)
            self.assertNotIn(name, all_paths)
            self.assertTrue(name.endswith((".txt", ".json", ".safetensors")))
            all_paths.add(name)
        self.assertEqual(
            all_paths - core,
            {"control/config.json", "control/diffusion_pytorch_model.fp16.safetensors"},
        )
        self.assertTrue(
            {
                "lcm/safety_checker/model.safetensors",
                "lcm/feature_extractor/preprocessor_config.json",
                "lcm/tokenizer/vocab.json",
                "lcm/tokenizer/merges.txt",
                "lcm/model_index.json",
                "rv/Realistic_Vision_V6.0_NV_B1_fp16.safetensors",
                "vae/diffusion_pytorch_model.safetensors",
                "lcmlora/pytorch_lora_weights.safetensors",
                "taesd/diffusion_pytorch_model.safetensors",
                "guard/model.safetensors",
                "guard/preprocessor_config.json",
            }
            <= core
        )

    def test_failed_downloads_leave_no_partial_file_and_verified_cache_skips_download(
        self,
    ):
        content = b"complete"
        entry = {
            "name": "sample.json",
            "size": len(content),
            "sha256": hashlib.sha256(content).hexdigest(),
        }
        records = [
            {
                "repo": "example/offline",
                "revision": "0" * 40,
                "folder": "sample",
                "files": [entry],
            }
        ]
        with (
            tempfile.TemporaryDirectory() as tmp,
            patch.object(fetch, "INDEX", records),
            patch.object(fetch.urllib.request, "urlopen") as download,
            patch.object(fetch.ssl, "create_default_context"),
            contextlib.redirect_stdout(io.StringIO()),
        ):
            directory = Path(tmp)
            target = directory / "sample" / "sample.json"
            target.parent.mkdir()
            target.write_bytes(b"previous")
            with self.assertRaises(RuntimeError):
                fetch.verify(directory)
            for body in [b"missing", b"damaged!", b"oversized", content]:
                stream = io.BytesIO(body)
                stream.geturl = lambda: "https://example.test/sample.json"
                download.return_value = stream
                if body != content:
                    with self.assertRaises(RuntimeError):
                        fetch.install(directory)
                    self.assertEqual(target.read_bytes(), b"previous")
                else:
                    fetch.install(directory)
                    self.assertEqual(target.read_bytes(), content)
                self.assertEqual(list(target.parent.iterdir()), [target])
            download.reset_mock()
            fetch.verify(directory)
            fetch.install(directory)
            download.assert_not_called()


class RegionalRendering(unittest.TestCase):
    def test_accessories_and_clothes_get_separate_token_ranges(self):
        request = job(frame=1, shoes=4, hosiery=1, cover=3, panel=1, fabric=5, build=3)
        request["cards"].update(outfit="T01", pose="M11")
        result = plan(request)
        spans = ranges(result, request, BOOK, tokenizer)
        windows = result["segments"]
        self.assertIn("deep red", result["text"])
        self.assertTrue(spans["socks"] and spans["shoes"])
        self.assertEqual(len(spans["clothes"]), len(windows))
        for name, expected in [
            ("socks", "black tights"),
            ("clothes", "deep red plunging wrap dress"),
            ("shoes", "pointed heels"),
        ]:
            for start, end in spans[name]:
                block = start // 77
                self.assertLessEqual(end, 77 * block + 76)
                tokens = tokenizer(
                    windows[block], verbose=False, add_special_tokens=False
                ).input_ids
                actual = " ".join(tokens[start - 77 * block - 1 : end - 77 * block - 1])
                self.assertIn(expected.replace("-", " - "), actual)
        request["parts"].update(shoes=8, hosiery=8)
        self.assertFalse(ranges(plan(request), request, BOOK, tokenizer)["socks"])

    def test_requested_face_tile_must_have_an_in_frame_guide(self):
        points = [None] * 18
        self.assertIsNone(face_window(points, 384, 512))
        points[0], points[1], points[14], points[15] = (
            [5020, 1500],
            [5000, 2430],
            [4770, 1340],
            [5310, 1380],
        )
        for mode in camera.CAMERA["passes"].values():
            for w, h in mode["sizes"]:
                tile = face_window(points, w, h)
                if tile:
                    x, y, size, cx, cy, _ = tile
                    self.assertGreaterEqual(min(x, y), 0)
                    self.assertLessEqual(max((x + size) * 8 / w, (y + size) * 8 / h), 1)
                    self.assertTrue(0 < cx < size * 8 and 0 < cy < size * 8)
        self.assertTrue(face_window(points, 384, 512))
        points[14] = points[15]
        self.assertIsNone(face_window(points, 384, 512))

    def test_training_inputs_are_versioned_and_existing_outputs_are_safe(self):
        with tempfile.TemporaryDirectory() as tmp:
            directory = Path(tmp)
            self.assertEqual(train.output_directory(directory), directory.resolve())
            (directory / "already-here").write_text("keep")
            with self.assertRaises(ValueError):
                train.output_directory(directory)
            self.assertEqual((directory / "already-here").read_text(), "keep")
        with self.assertRaises(ValueError):
            train.output_directory(fetch.ROOT.parent / "dist" / "weights")
        baseline = json.loads(
            (fetch.ROOT.parent / "docs" / "garment-evaluation.json").read_text(
                encoding="utf-8"
            )
        )
        self.assertEqual(train.training_inputs(), baseline["inputs"])
        self.assertEqual(len(baseline["holdout"]), 24)
        means = [sum(s["perItem"]) / len(s["perItem"]) for s in baseline["scores"]]
        self.assertEqual(means.index(min(means)), baseline["bestEpoch"])


if __name__ == "__main__":
    unittest.main()
