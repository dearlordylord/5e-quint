"""F83: preserve spell attachment when its procedure chooses a weapon victim."""
import json
import copy
import unittest
from types import SimpleNamespace
from unittest.mock import patch
from pathlib import Path

from core import load, load_mappers
from port import translate


class CastTargetingTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        load_mappers()
        cls.content = Path(__file__).resolve().parents[4] / "packages/surface/content"

    def translated(self, name):
        raw = json.loads((self.content / (name + ".json")).read_text())
        record, module = translate(raw, load("ids.json"), load("ignore.json"), {}, {})
        self.assertEqual(record.missing, {}, "fixture must translate before checking targeting")
        return raw, module.text()

    def test_self_weapon_cast_preserves_attachment_and_weapon_victim(self):
        raw, text = self.translated("true_strike")
        self.assertEqual(raw["mechanics"]["phases"][0]["attachment"]["kind"], "self")
        self.assertIn("targeting := .creatures 1 (others := true)", text)
        self.assertIn("op := .attackRoll (.weaponWith a)", text)
        self.assertIn("castTargeting := some .self", text,
                      "F83: authored Self must survive weapon-victim substitution")

    def test_creature_cantrip_keeps_ordinary_targeting(self):
        _, text = self.translated("fire_bolt")
        self.assertIn("targeting := .creatures", text)
        self.assertNotIn("castTargeting := some .self", text)

    def test_self_range_area_is_not_reclassified_as_self_attachment(self):
        raw, text = self.translated("thunderwave")
        self.assertEqual(raw["mechanics"]["range"]["kind"], "self")
        self.assertIn("targeting := .creatures", text)
        self.assertNotIn("castTargeting := some .self", text)

    def test_conflicting_direct_attachment_is_rejected(self):
        raw = json.loads((self.content / "true_strike.json").read_text())
        other = copy.deepcopy(raw["mechanics"]["phases"][0])
        other["attachment"] = {"kind": "area"}
        raw["mechanics"]["phases"].append(other)
        record, _ = translate(raw, load("ids.json"), load("ignore.json"), {}, {})
        self.assertIn("cast:conflicting-attachment", str(record.missing))

    def test_ordinary_mixed_direct_attachments_need_no_override(self):
        from kinds.phase_direct import direct
        record = SimpleNamespace(map=lambda kind, node, rule: node if kind == "attachment" else None)
        class Phase(dict):
            pass
        rule = SimpleNamespace(reaction=None, cast_targeting=None,
                               direct_cast_attachments=[], hit=False)
        place = SimpleNamespace(close=lambda: ([], None, []))
        with patch("kinds.phase_direct.Place", return_value=place):
            for attachment in (".self", ".creatures 1"):
                node = Phase(attachment=attachment, effects=[SimpleNamespace(kind="ordinary")])
                node.record = record
                self.assertEqual(direct(node, rule), (attachment, [], []))
        self.assertIsNone(rule.cast_targeting)


if __name__ == "__main__":
    unittest.main()
