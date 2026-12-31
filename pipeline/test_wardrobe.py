"""Offline topology and skin smoke tests on the licensed #001 source collection."""
import json
from pathlib import Path
import unittest

import numpy as np
from fc_human import fit_asset, load_human, top4

ROOT = Path(__file__).resolve().parents[1] / "wardrobe"


class Wardrobe(unittest.TestCase):
    def test_all_bindings(self):
        human = load_human(height=1.66)
        catalog = json.loads((ROOT / "wardrobe.lock.json").read_text(encoding="utf-8"))
        paths = [a["mhclo"] for a in catalog["assets"] if "mhclo" in a]
        self.assertEqual(len(paths), 75)
        for name in paths:
            with self.subTest(name=name):
                path = (ROOT / name).resolve()
                self.assertTrue(path.is_relative_to(ROOT))
                m = fit_asset(human, path)
                self.assertTrue(np.isfinite(m.v).all() and np.isfinite(m.uv).all())
                self.assertEqual(m.f.shape[1], 3)
                self.assertGreater(len(m.f), 0)
                self.assertGreaterEqual(m.f.min(), 0)
                self.assertLess(m.f.max(), len(m.v))
                self.assertGreaterEqual(m.ft.min(), 0)
                self.assertLess(m.ft.max(), len(m.uv))
                self.assertGreaterEqual(m.w.min(), 0)
                np.testing.assert_allclose(m.w.sum(axis=1), 1, atol=1e-6)
                ix, wt = top4(m.w)
                self.assertEqual(wt.shape, (len(m.v), 4))
                self.assertGreaterEqual(ix.min(), 0)
                self.assertLess(ix.max(), 53)
                np.testing.assert_allclose(wt.sum(axis=1), 1, atol=1e-6)


if __name__ == "__main__":
    unittest.main()
