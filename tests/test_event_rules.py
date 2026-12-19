import unittest
import importlib.util
from pathlib import Path

spec = importlib.util.spec_from_file_location('event_rules', Path(__file__).resolve().parents[1] / 'custom_components/tiny_liveboard/event_rules.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
validate_rules, filter_rules = module.validate_rules, module.filter_rules

RULE = dict(id='door', enabled=True, entityId='binary_sensor.door', toState='on', boardId='a', priority=1, holdMs=5000)

class EventRulesTest(unittest.TestCase):
    def validate(self, rules):
        return validate_rules(rules, {'a'}, {'binary_sensor.door'})

    def test_valid(self):
        self.assertEqual(self.validate([RULE]), [RULE])
        self.assertIsNot(self.validate([RULE])[0], RULE)

    def test_access(self):
        for change in (dict(boardId='b'), dict(entityId='sensor.private')):
            with self.assertRaises(ValueError):
                self.validate([dict(RULE, **change)])

    def test_bounds(self):
        for change in (dict(holdMs=True), dict(holdMs=999), dict(priority=101), dict(enabled=1), dict(toState='unavailable')):
            with self.assertRaises(ValueError):
                self.validate([dict(RULE, **change)])

    def test_duplicate(self):
        with self.assertRaises(ValueError):
            self.validate([RULE, RULE])

    def test_filter(self):
        self.assertEqual(filter_rules([None, dict(RULE, boardId='b'), RULE, RULE], {'a'}, {'binary_sensor.door'}), [RULE])
        self.assertEqual(filter_rules([RULE], {'a'}, set()), [])

if __name__ == '__main__':
    unittest.main()
