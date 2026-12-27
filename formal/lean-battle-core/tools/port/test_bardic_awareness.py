"""F80: translate necessary awareness admission, not contextual see-or-hear."""
import json
import unittest
from pathlib import Path

from core import load, load_mappers
from port import translate


class BardicAwarenessTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        load_mappers()
        path = Path(__file__).resolve().parents[4] / "packages/surface/content/bard_bardic_inspiration.json"
        cls.raw = json.loads(path.read_text())

    def translated(self):
        record, module = translate(self.raw, load("ids.json"), load("ignore.json"), {}, {})
        self.assertEqual(record.missing, {})
        self.assertEqual(len(module.rules), 1)
        return module.rules[0], module.text()

    def test_authored_grant_requires_awareness(self):
        rule, text = self.translated()
        self.assertIn(".hasNot .unconscious", rule.target_requires,
                      "F80: a target unaware through Unconscious cannot receive inspiration")
        self.assertIn("targetRequires := [.lacksEffect", text)
        self.assertIn(".hasNot .unconscious]", text)
        self.assertTrue(rule.others)

    def test_awareness_gate_does_not_prohibit_other_conditions(self):
        rule, _ = self.translated()
        # These are not Unconscious. Sight/hearing are a separate contextual gate;
        # this test does not claim that a deafblind target can receive inspiration.
        for condition in ("blinded", "deafened", "incapacitated", "stunned", "paralyzed"):
            with self.subTest(condition=condition):
                self.assertNotIn(f".hasNot .{condition}", rule.target_requires)
        self.assertEqual(rule.target_requires, [".lacksEffect §0§.id", ".hasNot .unconscious"])


if __name__ == "__main__":
    unittest.main()
