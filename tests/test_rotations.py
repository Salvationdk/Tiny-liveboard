import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location("rotations", Path(__file__).parents[1] / "custom_components/tiny_liveboard/rotations.py")
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)

class RotationTests(unittest.TestCase):
    def test_valid(self):
        plan = {"enabled": True, "entries": [{"boardId": "a", "seconds": 5}, {"boardId": "b", "seconds": 3600}]}
        self.assertEqual(mod.validate_plan(plan, {"a", "b"}), plan)
    def test_invalid(self):
        for seconds in (True, 4, 3601, 5.5):
            with self.assertRaises(ValueError):
                mod.validate_plan({"enabled": False, "entries": [{"boardId": "a", "seconds": seconds}]}, {"a"})
    def test_revoked(self):
        key = "a" * 32
        config = {"rotations": {key: {"enabled": True, "entries": [{"boardId": "a", "seconds": 5}, {"boardId": "b", "seconds": 5}]}}}
        self.assertEqual(mod.filtered_plans(config, {"a"}, key), {key: {"enabled": False, "entries": [{"boardId": "a", "seconds": 5}]}})
    def test_legacy(self):
        self.assertEqual(mod.filtered_plans({}, {"a"}), {})
    def test_device_scope(self):
        self.assertEqual(mod.filtered_plans({"rotations": {"a"*32: {"enabled": False, "entries": []}}}, set(), "b"*32), {})
    def test_duplicate(self):
        with self.assertRaises(ValueError):
            mod.validate_plan({"enabled": True, "entries": [{"boardId": "a", "seconds": 5}]*2}, {"a"})

if __name__ == "__main__":
    unittest.main()
