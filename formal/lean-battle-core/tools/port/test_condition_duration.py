"""Condition lifetime in the Lean text translated from authored records."""
import copy
import re
import unittest

import content
import port
from core import load, load_mappers


class ConditionDurationTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        load_mappers()
        cls.records = content.records()
        cls.ids = load("ids.json")
        cls.ignore = load("ignore.json")
        cls.gaps = load("gaps.json")

    def translate(self, rid, raw=None):
        raw = raw or self.records[rid]
        ids = {**self.ids, raw["id"]: self.ids[rid]}
        record, module = port.translate(raw, ids,
                                        self.ignore, self.gaps, self.records)
        self.assertEqual(record.missing, {})
        return module.text()

    def test_hideous_laughter_prone_ends_with_spell_effect(self):
        text = self.translate("hideous_laughter")
        effect = re.search(r"def effect .*?: EffectKind where\n(.*?)(?=\n\ndef)", text, re.S)[1]
        self.assertEqual(set(re.search(r"conditions := \[([^\]]*)\]", effect)[1].split(", ")),
                         {".prone", ".incapacitated"})
        self.assertIn("expiry := .startOfSource 10", effect)
        self.assertIn("concentration := true", effect)
        self.assertIn("bars := [.standing]", effect)
        self.assertNotIn(".applyEffect prone", text)
        self.assertEqual(text.count(".endEffect (.kind (effect v a).id) .target, guard := .saved"), 2)

    def test_condition_order_does_not_change_duration_binding(self):
        raw = copy.deepcopy(self.records["hideous_laughter"])
        raw["mechanics"]["phases"][0]["onFail"]["effects"].reverse()
        text = self.translate("hideous_laughter", raw)
        self.assertIn("conditions := [.incapacitated, .prone]", text)
        self.assertNotIn(".applyEffect prone", text)

    def test_duration_binding_does_not_depend_on_spell_identity(self):
        raw = copy.deepcopy(self.records["hideous_laughter"])
        raw["id"] = "duration_bound_prone_probe"
        raw["name"] = "Duration-bound Prone probe"
        text = self.translate("hideous_laughter", raw)
        self.assertIn("conditions := [.incapacitated, .prone]", text)
        self.assertNotIn(".applyEffect prone", text)

    def test_standing_restriction_does_not_apply_prone_on_its_own(self):
        raw = copy.deepcopy(self.records["hideous_laughter"])
        effects = raw["mechanics"]["phases"][0]["onFail"]["effects"]
        effects[:] = effects[1:]
        text = self.translate("hideous_laughter", raw)
        self.assertIn("bars := [.standing]", text)
        self.assertNotIn(".prone", text)

    def test_prone_without_suppressed_self_end_is_independent(self):
        raw = copy.deepcopy(self.records["hideous_laughter"])
        effects = raw["mechanics"]["phases"][0]["onFail"]["effects"]
        effects[:] = [effect for effect in effects if effect["kind"] != "suppress_condition_self_end"]
        text = self.translate("hideous_laughter", raw)
        self.assertIn("conditions := [.incapacitated]", text)
        self.assertIn(".applyEffect prone .target, guard := .notSaved", text)

    def test_knockdowns_remain_independent_of_spell_duration(self):
        for rid in ("grease", "sleet_storm", "mastery_topple"):
            with self.subTest(record=rid):
                text = self.translate(rid)
                self.assertIn(".applyEffect prone .target", text)
                self.assertNotRegex(text, r"conditions := \[[^\]]*\.prone")

    def test_earthquake_knockdown_is_independent(self):
        raw = copy.deepcopy(self.records["hideous_laughter"])
        knockdown = self.records["earthquake"]["mechanics"]["initialPhase"]["onFail"]["effects"][0]
        self.assertEqual(knockdown, {"kind": "apply_condition", "condition": "prone"})
        effects = raw["mechanics"]["phases"][0]["onFail"]["effects"]
        effects[:] = [copy.deepcopy(knockdown), effects[1]]
        del raw["mechanics"]["phases"][0]["repeatSaves"]
        text = self.translate("hideous_laughter", raw)
        self.assertIn(".applyEffect prone .target, guard := .notSaved", text)
        self.assertNotRegex(text, r"conditions := \[[^\]]*\.prone")

    def test_sleep_leaves_independent_prone_after_unconscious_ends(self):
        text = self.translate("sleep")
        self.assertIn("conditions := [.unconscious]", text)
        self.assertIn(".applyEffect prone .target, guard := .if_ [.target (.has .unconscious)]", text)
        self.assertNotRegex(text, r"conditions := \[[^\]]*\.prone")


if __name__ == "__main__":
    unittest.main()
