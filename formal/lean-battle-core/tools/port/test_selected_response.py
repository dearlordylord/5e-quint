"""The same selected-target contract is emitted for both Horde timings and Cleave."""
import copy
import unittest

import content
import core
import port


class SelectedResponseTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        core.load_mappers()
        cls.records = content.records()
        cls.ids = port.id_table(cls.records)

    def translate(self, record_id, change=None):
        records = copy.deepcopy(self.records)
        if change:
            change(records[record_id]["mechanics"])
        return port.translate(records[record_id], self.ids,
                              core.load("ignore.json"), core.load("gaps.json"), records)

    def test_both_horde_timings_share_selection_and_cost(self):
        record, module = self.translate("ranger_hunters_prey")
        self.assertEqual(record.missing, {})
        text = module.text()
        declaration = "responseTargeting := some { targeting := .creatures 1 (others := true), except := [.target] }"
        self.assertEqual(text.count(declaration), 2)
        self.assertIn("def horde : ReactionSpec", text)
        self.assertIn("def hordeAfterMiss : ReactionSpec", text)
        self.assertEqual(text.count("most := some 1"), 2)
        self.assertIn("not-attacked-this-turn are caller eligibility facts", record.ignored["follow_up_attack.target"])

    def test_cleave_uses_the_same_contract(self):
        record, module = self.translate("mastery_cleave")
        self.assertEqual(record.missing, {})
        self.assertIn("responseTargeting := some { targeting := .creatures 1 (others := true), except := [.target] }", module.text())
        self.assertIn("geometry is a caller eligibility fact", record.ignored["follow_up_attack.target"])

    def test_unrecognized_horde_geometry_does_not_silently_translate(self):
        def change(mechanics):
            mechanics["options"][1]["followUpAttack"]["target"]["withinFeetOfFirstTarget"] = 10
        record, module = self.translate("ranger_hunters_prey", change)
        self.assertTrue(record.missing)

    def test_unrecognized_cleave_history_does_not_silently_translate(self):
        def change(mechanics):
            mechanics["effect"]["target"]["notAttackedThisTurn"] = True
        record, module = self.translate("mastery_cleave", change)
        self.assertTrue(record.missing)


if __name__ == "__main__":
    unittest.main()
