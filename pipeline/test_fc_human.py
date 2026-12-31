"""Offline checks. Run python -m unittest -v test_fc_human.py after fetch_human.py."""
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

import numpy as np

from fc_human import JOINT, NAMES, PARENTS, SOURCE, fit_asset, load_human, target_delta, top4
from fetch_human import INDEX, prepare


class AdultKit(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.h = load_human(height=1.66)

    def test_manifest(self):
        for item in INDEX["files"]:
            with self.subTest(item["path"]):
                self.assertEqual(prepare(item, SOURCE, True, None), "verified")

    def test_existing_files_protected(self):
        item = next(i for i in INDEX["files"] if i["path"] == "base.obj")
        with TemporaryDirectory() as d:
            p = Path(d).resolve() / "base.obj"
            p.write_bytes(b"local file")
            with self.assertRaises(ValueError):
                prepare(item, p.parent, False, None)
            self.assertEqual(p.read_bytes(), b"local file")

    def test_topology(self):
        h, b = self.h, self.h.body
        self.assertEqual(h.points.shape, (19158, 3))
        self.assertEqual(b.v.shape, (13380, 3))
        self.assertTrue(np.shares_memory(h.points, b.v))
        self.assertTrue(np.shares_memory(h.weights, b.w))
        self.assertEqual(b.f.shape, (26756, 3))
        self.assertEqual(b.q.shape, (13378, 4))
        self.assertEqual(b.qt.shape, b.q.shape)
        self.assertEqual(b.ft.shape, b.f.shape)
        self.assertLess(b.ft.max(), len(b.uv))
        self.assertEqual(len(np.unique(b.ft)), 14517)
        self.assertEqual(len(np.unique(b.f)), len(b.v))
        np.testing.assert_allclose([b.v[:, 1].min(), b.v[:, 1].max()], [0.0, 1.66])

    def test_joint_tree(self):
        h = self.h
        self.assertEqual(len(NAMES), 53)
        self.assertEqual(len(set(NAMES)), len(NAMES))
        self.assertEqual(h.joints.shape, (53, 3))
        self.assertEqual(NAMES[0], "Hips")
        self.assertIsNone(PARENTS["Hips"])
        for i, name in enumerate(NAMES):
            self.assertEqual(JOINT[name], i)
            if i:
                prev = JOINT[PARENTS[name]]
                self.assertLess(prev, i)
                self.assertGreater(np.linalg.norm(h.joints[i] - h.joints[prev]), 0.001)
            if name.startswith("Left"):
                self.assertGreater(h.joints[i, 0], 0)
                right = JOINT[name.replace("Left", "Right")]
                np.testing.assert_allclose(h.joints[i], h.joints[right] * [-1, 1, 1], atol=1e-6)
        np.testing.assert_allclose(h.joints[JOINT["LeftHand"]],
                                   [0.43897906, 1.01146666, 0.16562554], atol=1e-7)
        self.assertGreater(h.joints[JOINT["LeftToes"], 2], h.joints[JOINT["LeftFoot"], 2])

    def check_weights(self, weights):
        self.assertTrue(np.isfinite(weights).all() and weights.min() >= 0)
        np.testing.assert_allclose(weights.sum(axis=1), 1.0, atol=1e-10)
        idx, w = top4(weights)
        self.assertEqual(idx.shape, (len(weights), 4))
        self.assertTrue(idx.max() < 53)
        self.assertEqual(w.dtype, np.float32)
        np.testing.assert_allclose(w.sum(axis=1), 1.0, atol=2e-7)
        self.assertTrue((np.diff(w, axis=1) <= 0).all())

    def test_skin_weights(self):
        w = self.h.weights
        self.check_weights(w)
        self.assertEqual(np.count_nonzero(w.sum(axis=0)), 53)
        lost = np.sort(w, axis=1)[:, :-4].sum(axis=1)
        # Early compression of hair wrapping helpers can discard 24% of
        # their mass. Keep all 53 influences until after fitting.
        self.assertLess(lost[self.h.groups["body"]].max(), 0.028)
        self.assertLess(lost[self.h.groups["helper-tights"]].max(), 0.026)
        self.assertGreater(lost[self.h.groups["helper-hair"]].max(), 0.20)
        with self.assertRaises(ValueError):
            top4(np.zeros((1, 53)))

    def test_accessories_and_clothes(self):
        expected = {
            "female_casualsuit01": (2197, 4236),
            "long01": (3239, 4108),
            "high-poly": (1064, 2040),
            "eyebrow001": (124, 192),
            "eyelashes01": (250, 368),
        }
        for p in sorted(SOURCE.rglob("*.mhclo")):
            if p.stem not in expected:
                continue
            m = fit_asset(self.h, p)
            self.assertEqual((len(m.v), len(m.f)), expected.pop(p.stem))
            self.assertEqual(m.ft.shape, m.f.shape)
            self.assertEqual(m.qt.shape, m.q.shape)
            self.assertTrue(np.isfinite(m.v).all())
            self.assertLess(m.f.max(), len(m.v))
            self.assertLess(m.ft.max(), len(m.uv))
            self.assertTrue(m.material.is_file())
            self.check_weights(m.w)
            if p.stem == "female_casualsuit01":
                self.assertEqual(len(m.hide), 2746)
                self.assertLess(max(m.hide), len(self.h.body.v))
            if p.stem == "high-poly":
                for name, side in [("LeftEye", 1), ("RightEye", -1)]:
                    ids = np.flatnonzero(m.v[:, 0] * side > 0)
                    self.assertEqual(len(ids), 532)
                    self.assertTrue((m.w[ids, JOINT[name]] == 1).all())
                    self.assertLess(np.linalg.norm(m.v[ids].mean(0) - self.h.joints[JOINT[name]]), .01)
        self.assertFalse(expected)

    def test_facial_units(self):
        lashes = fit_asset(self.h, SOURCE / "eyelashes/eyelashes01/eyelashes01.mhclo")
        for m in (self.h.body, lashes):
            for side, sign in [("Left", 1), ("Right", -1)]:
                blink = m.morphs["Blink" + side]
                self.assertEqual(blink.shape, m.v.shape)
                self.assertLess(blink[:, 1].min(), -0.005)
                self.assertEqual(np.abs(blink[m.v[:, 0] * sign < 0]).max(), 0)
        self.assertGreater(self.h.body.morphs["Smile"][:, 1].max(), 0.01)

    def test_target_application(self):
        p = SOURCE / "shape/head-oval.target.gz"
        h = load_human(extra_targets={p: 0.25})
        plain = load_human()
        self.assertAlmostEqual(plain.body.v[:, 1].max(), 1.49392)
        np.testing.assert_allclose(h.points - plain.points, target_delta(p) * 0.25, atol=1e-12)
        for shape in (SOURCE / "shape").glob("*.gz"):
            self.assertGreater(np.linalg.norm(target_delta(shape)), 0.0)

    def test_signed_barycentric_and_scaling(self):
        with TemporaryDirectory() as folder:
            p = Path(folder)
            (p / "wrap.obj").write_text(
                "v 0 0 0\nv 1 0 0\nv 0 1 0\n"
                "vt 0 0\nvt 1 0\nvt 0 1\ng collar\nf -3/-3 -2/-2 -1/-1\n",
                encoding="utf-8",
            )
            mapping = p / "wrap.mhclo"
            mapping.write_text(
                "obj_file wrap.obj\nbasemesh hm08\nx_scale 5399 11998 2.0\n"
                "verts 0\nmaterial wrap.mhmat\n12\n15\n"
                "0 1 2 -0.1 0.6 0.5 0.01 0.0 0.0\n\ndelete_verts\n8 - 10 40\n",
                encoding="utf-8",
            )
            m = fit_asset(self.h, mapping)
            self.assertEqual(m.groups.tolist(), ["collar"])
            self.assertEqual(m.hide, {8, 9, 10, 40})
            self.assertIsNone(m.q)
            np.testing.assert_array_equal(m.v[:2], self.h.points[[12, 15]])
            x = self.h.points
            scale = abs(x[5399, 0] - x[11998, 0]) / 2
            expected = -0.1 * x[0] + 0.6 * x[1] + 0.5 * x[2] + np.array([0.01 * scale, 0, 0])
            np.testing.assert_allclose(m.v[2], expected)
            mapping.write_text("obj_file ../outside.obj\nverts 0\n0\n1\n2\n", encoding="utf-8")
            with self.assertRaises(ValueError):
                fit_asset(self.h, mapping)


if __name__ == "__main__":
    unittest.main()

