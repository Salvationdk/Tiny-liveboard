import unittest
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path

path = Path(__file__).parents[1] / "custom_components/tiny_liveboard/control_switch.py"
spec = spec_from_file_location("control_switch", path)
module = module_from_spec(spec)
spec.loader.exec_module(module)
validate_switch = module.validate_switch

class ControlSwitchTests(unittest.TestCase):
    def check(self, **changes):
        args = dict(admin=True, registered=True, online=True, editing=False,
                    current_profile="A", expected_profile="A", target_profile="B",
                    allowed_profiles={"A", "B"})
        args.update(changes)
        return validate_switch(**args)

    def test_allowed(self):
        self.assertIsNone(self.check())

    def test_denials(self):
        for changes, error in [
            (dict(admin=False), "unauthorized"),
            (dict(registered=False), "not_found"),
            (dict(online=False), "offline"),
            (dict(editing=True), "busy"),
            (dict(expected_profile="old"), "conflict"),
            (dict(allowed_profiles={"A"}), "unauthorized"),
            (dict(target_profile=""), "unauthorized"),
        ]:
            with self.subTest(changes=changes):
                self.assertEqual(self.check(**changes), error)
