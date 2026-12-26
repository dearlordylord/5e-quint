"""Giant Ancestry admission uses the authored payload, not just boon IDs."""
import copy
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import content
from core import load, load_mappers
from port import generated, status, translate


class GiantAncestryTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        load_mappers()
        cls.raw = json.loads((Path(content.CONTENT) / "species_goliath_giant_ancestry.json").read_text())
        cls.ids, cls.ignore, cls.gaps = load("ids.json"), load("ignore.json"), load("gaps.json")

    def translated(self, raw=None):
        raw = copy.deepcopy(self.raw if raw is None else raw)
        return translate(raw, self.ids, self.ignore, self.gaps, {raw["id"]: raw})

    def test_real_record_is_admitted_with_unchanged_grants_and_rules(self):
        record, module = self.translated()
        self.assertEqual(status(record, module), "ported", record.missing)
        self.assertEqual({word for word, _ in module.grants}, {
            "srd-species-goliath-giant-ancestry/" + option["id"].replace("_", "-")
            for option in self.raw["mechanics"]["options"]
        })
        text = module.text()
        for term in (
            "trigger := .struck", "occasions := [[.didDamage]]", "aim := .target",
            "dice := .dice (.flat 1) 10, type := .fixed .fire",
            "dice := .dice (.flat 1) 6, type := .fixed .cold",
            "expiry := .startOfSource 1", "speed := { plus := -2 }",
            "targetRequires := [.sizeUpTo .large]", "op := .applyEffect prone .target",
            "trigger := .wouldTake", "role := .target",
            "op := .adjust .soften (.dice (.flat 1) 12) [.ability .con]",
            "budget := { reactions := 1 }", "profBonus c.level",
        ):
            with self.subTest(term=term):
                self.assertIn(term, text)
        files = generated({record.id: (record, module, status(record, module))})
        registry = next(value for path, value in files.items() if path.endswith("/Registry.lean"))
        self.assertIn("import Dnd.Content.SpeciesGoliathGiantAncestry", registry)
        self.assertIn("SpeciesGoliathGiantAncestry.module", registry)
        self.assertTrue(any(path.endswith("/SpeciesGoliathGiantAncestry.lean") for path in files))

    def test_changed_payload_leaves_are_rejected(self):
        changes = {
            1: [("trigger", "weapon_hit"), ("damage.damageType", "cold"),
                ("damage.dice.dice", 2), ("damage.dice.dieSize", 8)],
            2: [("trigger", "weapon_hit"), ("damage.damageType", "fire"),
                ("damage.dice.dice", 2), ("damage.dice.dieSize", 8),
                ("speed.change.kind", "increase"), ("speed.change.feet", 15),
                ("speed.expires", "end_of_your_next_turn")],
            3: [("trigger", "weapon_hit"), ("condition.condition", "stunned"),
                ("condition.targetSizeAtMost", "huge")],
            4: [("trigger", "when_you_hit"), ("reduction.abilityModifier", "str"),
                ("reduction.dice.dice", 2), ("reduction.dice.dieSize", 10)],
        }
        for index, leaves in changes.items():
            field = "damageTaken" if index == 4 else "afterHit"
            for path, replacement in leaves:
                with self.subTest(option=index, field=field, leaf=path):
                    raw = copy.deepcopy(self.raw)
                    node = raw["mechanics"]["options"][index][field]
                    *parents, leaf = path.split(".")
                    for parent in parents:
                        node = node[parent]
                    node[leaf] = replacement
                    record, module = self.translated(raw)
                    self.assertEqual(status(record, module), "blocked")
                    self.assertTrue(any(key.startswith("value:") for key in record.missing), record.missing)

    def test_missing_payloads_are_rejected(self):
        for index in (1, 2, 3, 4):
            with self.subTest(option=index):
                raw = copy.deepcopy(self.raw)
                del raw["mechanics"]["options"][index]["damageTaken" if index == 4 else "afterHit"]
                record, module = self.translated(raw)
                self.assertEqual(status(record, module), "blocked")
                self.assertTrue(any(key.startswith("absent:") for key in record.missing), record.missing)

    def test_unknown_fields_remain_blocked_at_every_payload_object(self):
        def objects(value, path=()):
            if isinstance(value, dict):
                yield path
                for key, child in value.items():
                    yield from objects(child, (*path, key))

        for index in (1, 2, 3, 4):
            field = "damageTaken" if index == 4 else "afterHit"
            payload = self.raw["mechanics"]["options"][index][field]
            for path in objects(payload):
                with self.subTest(option=index, field=field, path=path):
                    raw = copy.deepcopy(self.raw)
                    node = raw["mechanics"]["options"][index][field]
                    for key in path:
                        node = node[key]
                    node["untranslated"] = True
                    record, module = self.translated(raw)
                    self.assertEqual(status(record, module), "blocked")
                    self.assertTrue(any("untranslated" in key for key in record.missing), record.missing)


if __name__ == "__main__":
    unittest.main()
